You can now receive events safely. One dangerous gap remains, and it is on the *sending* side. Your service must do two things: store the order in the database and publish the event. What if it crashes exactly between them? The **outbox pattern** closes this gap. It is one of the most useful patterns in the whole field, and a favourite topic in interviews.

## The problem it solves

Look at this harmless code and find the fault:

```go
// env: docs
func placeOrder(ctx context.Context, o Order) error {
	if err := store.Save(ctx, o); err != nil {
		return err
	}
	return publisher.Publish(ctx, "order.placed", o) // what if we crash right before this line?
}
```

The order is stored, but nobody learns about it: no mail, no parcel. The customer has paid and waits for ever. Turning the lines around does not help. Then the event is sent, the database refuses the order, and the warehouse sends a parcel for an order that does not exist.

This is the **dual write problem**. Two systems, no common transaction. It happens rarely, and that is what makes it so nasty: once in a hundred thousand orders, without any error message.

**An analogy.** An office worker must file a contract and post a copy to the partner. If the phone rings in between, the letter is forgotten. So the office has a rule: file the contract *and* put the letter into the tray "outgoing mail" on the same desk, in one movement. A messenger empties the tray every few minutes. If he is ill today, the letters wait in the tray until tomorrow. Nothing is forgotten.

## The tray is a table

The trick is that the event is *also written into the database*, in the same transaction as the order:

```sql
-- file: schema.sql
DROP TABLE IF EXISTS outbox, shop_orders;
CREATE TABLE shop_orders (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, item text NOT NULL);
CREATE TABLE outbox (
    id      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    topic   text        NOT NULL,
    payload jsonb       NOT NULL,
    created timestamptz NOT NULL DEFAULT now()
);
```

```go
// file: outbox/outbox.go
package outbox

import (
	"context"
	"encoding/json"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Add puts an event into the outbox. It takes a transaction, so it cannot be used without one.
func Add(ctx context.Context, tx pgx.Tx, topic string, event any) error {
	raw, err := json.Marshal(event)
	if err != nil {
		return err
	}
	_, err = tx.Exec(ctx, `INSERT INTO outbox (topic, payload) VALUES ($1, $2)`, topic, raw)
	return err
}

type Send func(ctx context.Context, topic string, id int64, payload []byte) error

// Relay sends up to n waiting events and returns how many. Several relays may run at the same time.
func Relay(ctx context.Context, db *pgxpool.Pool, n int, send Send) (int, error) {
	sent := 0
	err := pgx.BeginFunc(ctx, db, func(tx pgx.Tx) error {
		rows, _ := tx.Query(ctx, `
			SELECT id, topic, payload FROM outbox
			ORDER BY id LIMIT $1
			FOR UPDATE SKIP LOCKED`, n) // rows that another relay holds are skipped, not waited for
		type row struct {
			ID      int64
			Topic   string
			Payload []byte
		}
		batch, err := pgx.CollectRows(rows, pgx.RowToStructByPos[row])
		if err != nil {
			return err
		}
		for _, r := range batch {
			if err := send(ctx, r.Topic, r.ID, r.Payload); err != nil {
				return err // nothing is deleted, everything comes again later
			}
			if _, err := tx.Exec(ctx, `DELETE FROM outbox WHERE id = $1`, r.ID); err != nil {
				return err
			}
			sent++
		}
		return nil
	})
	if err != nil {
		return 0, err
	}
	return sent, nil
}
```

`Add` demands a `pgx.Tx` as a parameter. This is a small piece of good design: nobody can call it without a transaction by mistake, because the compiler forbids it.

`FOR UPDATE SKIP LOCKED` is the second jewel. Each relay locks the rows it works on, and others *skip* locked rows instead of waiting for them. So you can run three relays, and each takes different events. This single line turns PostgreSQL into a perfectly usable work queue. For many small systems, that is all you need, without any broker.

## Break it on purpose

Now we simulate the bad cases: an order that is refused, and a messenger that dies in the middle of his work.

```go
// file: main.go
package main

import (
	"context"
	"errors"
	"fmt"
	"os"

	"example.com/orders/outbox"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

func place(ctx context.Context, db *pgxpool.Pool, item string) error {
	return pgx.BeginFunc(ctx, db, func(tx pgx.Tx) error {
		var id int64
		if err := tx.QueryRow(ctx, `INSERT INTO shop_orders (item) VALUES ($1) RETURNING id`, item).Scan(&id); err != nil {
			return err
		}
		if err := outbox.Add(ctx, tx, "orders", map[string]any{"type": "order.placed", "order_id": id, "item": item}); err != nil {
			return err
		}
		if item == "forbidden" {
			return errors.New("refused at the last moment")
		}
		return nil
	})
}

func main() {
	ctx := context.Background()
	db, err := pgxpool.New(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		panic(err)
	}
	defer db.Close()

	for _, item := range []string{"book", "forbidden", "lamp", "pen"} {
		if err := place(ctx, db, item); err != nil {
			fmt.Println(item+":", err)
		}
	}
	var orders, waiting int
	db.QueryRow(ctx, `SELECT (SELECT count(*) FROM shop_orders), (SELECT count(*) FROM outbox)`).Scan(&orders, &waiting)
	fmt.Printf("%d orders stored, %d events waiting\n", orders, waiting)

	arrived := map[int64]int{}
	n, err := outbox.Relay(ctx, db, 10, func(_ context.Context, _ string, id int64, _ []byte) error {
		if len(arrived) == 2 {
			return errors.New("the relay crashed after two events")
		}
		arrived[id]++
		return nil
	})
	fmt.Println("first try: ", n, err)

	n, err = outbox.Relay(ctx, db, 10, func(_ context.Context, _ string, id int64, _ []byte) error { arrived[id]++; return nil })
	fmt.Println("second try:", n, err)
	twice := 0
	for _, count := range arrived {
		if count > 1 {
			twice++
		}
	}
	fmt.Printf("%d different events arrived, none is missing, %d came twice\n", len(arrived), twice)
}
```

```bash
psql "$DATABASE_URL" -q -f schema.sql 2>/dev/null
go run .
```

```text
forbidden: refused at the last moment
3 orders stored, 3 events waiting
first try:  0 the relay crashed after two events
second try: 3 <nil>
3 different events arrived, none is missing, 2 came twice
```

Look at both halves. The refused order left no event behind, since both disappeared with the same rollback. And after the crash, nothing was lost. Two events came twice. That is the *at least once* that you already know, and your consumers are protected by the inbox from the last lesson. **Outbox when sending, inbox when receiving**: together they give you a chain without a gap.

The id of the outbox row travels with the event. It stays the same when it is sent again, so it is a perfect key for the inbox on the other side.

Be aware of what the outbox does *not* promise. It guarantees that the event is sent some day after the order was stored. It does not say when. If your page tells the customer "you will get a mail in a moment", and the relay stands still for an hour, the promise is broken although no data is lost. So the age of the oldest event belongs on your dashboard next to the error rate, with an alarm at a few minutes.

## The relay in production

A relay is a small loop. Where does it run? As a goroutine in the service, or as a program of its own. Both are fine thanks to `SKIP LOCKED`:

```go
// env: docs
func runRelay(ctx context.Context, db *pgxpool.Pool, send outbox.Send) {
	for ctx.Err() == nil {
		n, err := outbox.Relay(ctx, db, 100, send)
		if err != nil {
			slog.Error("relay", "err", err)
		}
		if n == 100 {
			continue // there is probably more: go on at once
		}
		select {
		case <-time.After(500 * time.Millisecond):
		case <-ctx.Done():
		}
	}
}
```

Half a second of delay is no problem for a mail. If you need it faster, PostgreSQL can wake the relay with `LISTEN` and `NOTIFY`. Very large systems read the log of the database directly with a tool such as **Debezium**. This is called *change data capture*. You write no relay at all then, but you have one more system to run.

Two things to watch: the number of rows in the outbox, and the age of the oldest one. If the broker is not reachable, the table grows, and the shop continues to sell. That is exactly what you want. But somebody should know about it.

Notice the promise in `Relay`: the lock is held while events are sent. We said that you should not call other services inside a transaction. Here we break the rule knowingly. Only the rows of the outbox are locked, nobody else needs them, and the group is small. A rule is there to be understood. If you break one, write down why.

## A business process over several services: the saga

An order needs three services: stock, payment and shipping. There is no transaction over all three. Instead, each step has its own transaction and a **compensation**, an action that makes it undone in terms of the business:

```go
package main

import (
	"errors"
	"fmt"
)

type Step struct {
	Name string
	Do   func() error
	Undo func()
}

// Run executes the steps. If one fails, the finished ones are undone in reverse order.
func Run(steps []Step) error {
	for i, s := range steps {
		if err := s.Do(); err != nil {
			fmt.Println("x", s.Name, "failed:", err)
			for j := i - 1; j >= 0; j-- {
				steps[j].Undo()
			}
			return fmt.Errorf("order cancelled because of %s", s.Name)
		}
		fmt.Println("+", s.Name)
	}
	return nil
}

func main() {
	say := func(text string) func() { return func() { fmt.Println("-", text) } }
	ok := func() error { return nil }
	err := Run([]Step{
		{"reserve stock", ok, say("release stock")},
		{"take payment", ok, say("pay the money back")},
		{"book parcel service", func() error { return errors.New("no truck today") }, say("cancel parcel")},
	})
	fmt.Println(err)
}
```

```text
+ reserve stock
+ take payment
x book parcel service failed: no truck today
- pay the money back
- release stock
order cancelled because of book parcel service
```

A compensation is not a rollback. The payment did happen, and the customer sees two entries on the bank statement: one out, one back. So order the steps wisely: first what is easy to undo (reserving), last what cannot be undone (sending the parcel, the mail).

In a real system, the steps talk through events, and the state of the saga is in a table, so that it survives a restart. There are two styles:

- **Choreography**: each service reacts to the events of the others. Simple with two or three steps. With seven, nobody understands the whole any more.
- **Orchestration**: one service knows the process and tells the others what to do. A little more work, but you can look in one place to see where order 42 is stuck. Tools such as **Temporal** are made for this.

## Do you need all this?

If everything happens in one database, you need neither events nor sagas. A transaction is simpler, stronger and cheaper. This is the best argument for starting with *one* well-ordered program, a **modular monolith**, instead of ten small services. Separate a service when there is a real reason: another team, a very different load, another rhythm of releases. Each border between two services costs you an outbox, an inbox and a saga.

If you start with one program, use the ideas of this lesson inside it as well. Let the modules talk through clear functions and events in memory, and give each module its own tables that no other touches. Then the day on which you cut out a real service is a quiet one. You replace a function call by an outbox and an inbox, and everything else stays as it is.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Save, then publish, and hope | Outbox |
| Outbox without inbox | Repetitions then create double effects |
| Relay deletes before it sends | Send first, then delete |
| Compensation that can fail silently | Repeat it, and alarm a person at the end |
| Ten services on day one | Modules in one program |

## Exercises

1. Why does the relay send first and delete afterwards, and not the other way round?
2. Two relays run at the same time with `LIMIT 10`, and 15 events are waiting. Who takes what?
3. In which order would you put these steps: send the ticket by mail, reserve the seat, take the payment? Name the compensation for each.

<details><summary>Solution to exercise 1</summary>

If it deletes first and crashes, the event is lost for ever. If it sends first and crashes, the event is sent once more. Repetition is a solved problem, loss is not. When in doubt, choose the fault that you can repair.
</details>

<details><summary>Solution to exercise 2</summary>

The first one locks 10 rows. The second one skips them and takes the remaining 5. So the events may arrive in a different order than they were created. If the order per customer matters, use one relay, or put a version into the events.
</details>

<details><summary>Solution to exercise 3</summary>

Reserve the seat (compensation: release it), take the payment (pay it back), send the ticket (cannot be undone; at best a second mail "your ticket is not valid"). What cannot be undone comes last, when everything else has already worked.
</details>

```questions
[B] What is the dual write problem?
A service must change two systems, such as database and broker, without a common transaction. A crash in between leaves them in contradiction.
[B] How does the outbox pattern solve it?
The event is stored in a table in the same transaction as the business data. A separate process sends it to the broker and then deletes it.
[B] What is a saga?
A process over several services in which each step is its own transaction and has a compensation that is run if a later step fails.
[I] What does FOR UPDATE SKIP LOCKED do?
It locks the selected rows and skips those already locked by others, so several workers can take different jobs from one table.
[I] Why do you still need idempotent consumers with an outbox?
The relay can crash after sending and before deleting, and then sends the same event again.
[I] What is the difference between a compensation and a rollback?
A rollback makes a change as if it never happened. A compensation is a new, visible action that balances the first one, such as a refund.
[A] Choreography or orchestration for sagas?
Choreography for a few steps with loose coupling, orchestration when the process is long, has branches and time limits, or must be visible and changeable in one place.
[A] Your outbox table grows to 50 million rows. What happened and what do you do?
The relay or the broker has been failing, or rows are only marked and never deleted. Fix the cause, send in large batches with several relays, watch the age of the oldest row, and use partitions or deletion so that index and vacuum stay fast.
```

```quiz
[
  {"q": "When is the event written into the outbox?", "options": ["After the commit", "In the same transaction as the order", "By the consumer"], "answer": 1, "why": "Then both exist or neither."},
  {"q": "The relay crashes after sending and before deleting. What follows?", "options": ["The event is lost", "The event is sent again", "The order is deleted"], "answer": 1, "why": "At least once, so the consumer needs an inbox."},
  {"q": "Which step comes last in a saga?", "options": ["The one that cannot be undone", "The cheapest", "The fastest"], "answer": 0, "why": "Then nothing after it can fail."}
]
```
