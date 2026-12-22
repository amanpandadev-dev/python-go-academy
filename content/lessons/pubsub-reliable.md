Message systems promise to deliver **at least once**. Read these words slowly. They do not say *exactly* once. Networks fail, workers crash, and then a message comes a second time. If that means a second invoice, you have a problem. In this lesson, you make your workers safe against repetitions, against broken messages, and against a wrong order.

## The problem it solves

A worker receives "order 42 paid", creates the invoice, and then loses its connection just before the ack. The broker cannot know whether the work was done. It has two choices: throw the message away and risk that the invoice is missing, or send it again and risk that there are two. It sends it again. That is the right decision, and it makes the duplicate *your* task.

**An analogy.** You tell a friend on the phone: "Meet me at eight", and the line breaks. Did he hear it? You call again and say the same thing. For the friend this is no problem: hearing "at eight" twice does not mean that he comes twice. The message is harmless when repeated. But if you had said "bring one more chair", he might stand at your door with two.

## Idempotent: twice is the same as once

An operation is **idempotent** if doing it twice has the same effect as doing it once:

| Idempotent | Not idempotent |
| --- | --- |
| Set the status to "paid" | Add 100 to the balance |
| Write the file `invoice-42.pdf` | Create a new invoice with the next number |
| Delete the entry 42 | Send a mail |

Whenever you can, turn the right column into the left one. Instead of "reduce the stock by 2", write "the stock change for order 42 is -2", with the order number as a unique key.

## Remember what was done

For everything else, write down which events have been processed, **in the same transaction as the work itself**:

```sql
-- file: schema.sql
DROP TABLE IF EXISTS processed_events, invoices;
CREATE TABLE processed_events (
    consumer text NOT NULL,          -- each service has its own list
    event_id text NOT NULL,
    at       timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (consumer, event_id)
);
CREATE TABLE invoices (number bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, order_id int NOT NULL, total int NOT NULL);
```

```go
// file: inbox/inbox.go
package inbox

import (
	"context"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Once runs work for an event exactly one time per consumer, however often the event arrives.
// It returns false if the event was already processed.
func Once(ctx context.Context, db *pgxpool.Pool, consumer, eventID string, work func(pgx.Tx) error) (bool, error) {
	fresh := false
	err := pgx.BeginFunc(ctx, db, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `INSERT INTO processed_events (consumer, event_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, consumer, eventID)
		if err != nil {
			return err
		}
		if tag.RowsAffected() == 0 {
			return nil // seen before: nothing to do, and the message gets its ack
		}
		fresh = true
		return work(tx) // an error here also removes the note, so the next delivery tries again
	})
	return fresh && err == nil, err
}
```

Why must the note and the work be in one transaction? Think through the alternatives. If you write the note first and crash, the work is never done. If you do the work first and crash, it is done again. Together, there is only "both" or "nothing".

Two workers may even get the same event at the same moment. Both try to insert the same key. The second one waits for the first, and then sees the conflict. The database is the referee.

Let us send every event three times, to twenty workers:

```go
// file: main.go
package main

import (
	"context"
	"fmt"
	"os"
	"sync"
	"sync/atomic"

	"example.com/orders/inbox"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

func main() {
	ctx := context.Background()
	db, err := pgxpool.New(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		panic(err)
	}
	defer db.Close()

	type event struct {
		id    string
		order int
	}
	queue := make(chan event, 300)
	for range 3 { // the network has a bad day: everything arrives three times
		for i := range 100 {
			queue <- event{fmt.Sprint("evt-", i), i}
		}
	}
	close(queue)

	var skipped atomic.Int64
	var wg sync.WaitGroup
	for range 20 {
		wg.Go(func() {
			for e := range queue {
				fresh, err := inbox.Once(ctx, db, "billing", e.id, func(tx pgx.Tx) error {
					_, err := tx.Exec(ctx, `INSERT INTO invoices (order_id, total) VALUES ($1, 499)`, e.order)
					return err
				})
				if err != nil {
					panic(err)
				}
				if !fresh {
					skipped.Add(1)
				}
			}
		})
	}
	wg.Wait()
	var invoices int
	db.QueryRow(ctx, `SELECT count(*) FROM invoices`).Scan(&invoices)
	fmt.Printf("300 deliveries, %d invoices, %d repetitions skipped\n", invoices, skipped.Load())
}
```

```bash
psql "$DATABASE_URL" -q -f schema.sql 2>/dev/null
go run .
```

```text
300 deliveries, 100 invoices, 200 repetitions skipped
```

The list grows, so delete entries that are older than the time a message can live, for example after 14 days.

And work *outside* your database, such as a payment or a mail? You cannot put it into your transaction. Most payment services therefore accept an **idempotency key**. Send your event id along, and they recognise the second call. For a mail, there is no perfect solution. Accept that once in a hundred thousand times, somebody gets it twice. That is better than never.

## When a message fails again and again

An immediate Nack brings the message straight back. If the mail server is down for ten minutes, one message is tried thousands of times. You want two things: **growing pauses**, and **an end**. Both are settings of the subscription:

```go
// file: cmd/retry/main.go
package main

import (
	"context"
	"fmt"
	"log"
	"sync"
	"sync/atomic"
	"time"

	"cloud.google.com/go/pubsub/v2"
	"cloud.google.com/go/pubsub/v2/apiv1/pubsubpb"
	"google.golang.org/protobuf/types/known/durationpb"
)

func main() {
	ctx := context.Background()
	c, err := pubsub.NewClient(ctx, "demo")
	if err != nil {
		log.Fatal(err)
	}
	defer c.Close()
	name := func(kind, n string) string { return "projects/demo/" + kind + "/" + n }
	run := fmt.Sprint(time.Now().UnixNano()) // fresh names for each start
	topic, dead := "orders-"+run, "orders-dead-"+run
	for _, t := range []string{topic, dead} {
		if _, err := c.TopicAdminClient.CreateTopic(ctx, &pubsubpb.Topic{Name: name("topics", t)}); err != nil {
			log.Fatal(err)
		}
	}
	for _, s := range []*pubsubpb.Subscription{
		{Name: name("subscriptions", "mail-"+run), Topic: name("topics", topic),
			RetryPolicy:      &pubsubpb.RetryPolicy{MinimumBackoff: durationpb.New(10 * time.Second), MaximumBackoff: durationpb.New(10 * time.Minute)},
			DeadLetterPolicy: &pubsubpb.DeadLetterPolicy{DeadLetterTopic: name("topics", dead), MaxDeliveryAttempts: 5}},
		{Name: name("subscriptions", "dead-"+run), Topic: name("topics", dead)}, // without it, dead letters would vanish
	} {
		if _, err := c.SubscriptionAdminClient.CreateSubscription(ctx, s); err != nil {
			log.Fatal(err)
		}
	}

	rctx, stop := context.WithTimeout(ctx, 5*time.Second)
	defer stop()
	var good, bad atomic.Int64
	var wg sync.WaitGroup
	wg.Go(func() {
		c.Subscriber("mail-"+run).Receive(rctx, func(_ context.Context, m *pubsub.Message) {
			if string(m.Data) == "broken" {
				bad.Add(1)
				m.Nack()
				return
			}
			good.Add(1)
			m.Ack()
		})
	})
	wg.Go(func() {
		c.Subscriber("dead-"+run).Receive(rctx, func(_ context.Context, m *pubsub.Message) {
			fmt.Printf("%d good messages processed\n%q failed %d times and is now in the dead letter queue\n", good.Load(), m.Data, bad.Load())
			m.Ack()
			stop()
		})
	})
	p := c.Publisher(topic)
	for _, d := range []string{"a", "broken", "b", "c"} {
		p.Publish(ctx, &pubsub.Message{Data: []byte(d)}).Get(ctx)
	}
	p.Stop()
	wg.Wait()
}
```

```bash
go run ./cmd/retry
```

```text
3 good messages processed
"broken" failed 5 times and is now in the dead letter queue
```

The good messages were not disturbed by the broken one. After five attempts, it moved to the **dead letter queue**. The stand-in does not wait between the attempts; the real service does, as `RetryPolicy` demands.

A dead letter queue is not a rubbish bin. It is a hospital. It needs three things: an alarm as soon as something is in it, a person who looks at the reason, and a small tool that sends messages back after the fault was repaired. A dead letter queue that nobody watches is only a slower way of losing data.

## Which error deserves which answer?

| Kind of error | Example | Answer |
| --- | --- | --- |
| **Will pass** | Network, database busy, status 503 | Nack; it comes back later |
| **Will never pass** | Unreadable JSON, unknown order | Do not try five times: write it to a table or the dead letter topic at once, then ack |
| **Bug in your code** | Panic, wrong calculation | Nack; it lands in the dead letter queue and can be sent again after the repair |

## Order

Messages can overtake each other. "Order cancelled" may arrive before "order placed". There are three ways to live with it, and the first is the best:

1. **Make the order unimportant.** Put a version or time into the event, and ignore whatever is older than what you already know:

```go
package main

import "fmt"

type Stock struct {
	Item    string
	Amount  int
	Version int
}

var known = map[string]Stock{}

func apply(s Stock) string {
	if old, ok := known[s.Item]; ok && s.Version <= old.Version {
		return fmt.Sprintf("version %d ignored, already at %d", s.Version, old.Version)
	}
	known[s.Item] = s
	return fmt.Sprintf("version %d stored, amount %d", s.Version, s.Amount)
}

func main() {
	fmt.Println(apply(Stock{"lamp", 9, 1}))
	fmt.Println(apply(Stock{"lamp", 7, 3})) // 3 arrives before 2
	fmt.Println(apply(Stock{"lamp", 8, 2}))
	fmt.Println(apply(Stock{"lamp", 7, 3})) // and once more
}
```

```text
version 1 stored, amount 9
version 3 stored, amount 7
version 2 ignored, already at 3
version 3 ignored, already at 3
```

This works when the event contains the *new state* ("amount is 7") and not the change ("minus 1"). As a gift, repetitions are harmless as well.

2. **Ordering keys.** Pub/Sub can keep the order for all messages with the same key, for example the order number. Different keys still run at the same time. The price: if one message of a key fails, all later ones of this key wait.
3. **One single worker.** Correct, slow, and a dead end as soon as you grow.

Before you choose, ask the people who know the business. Very often the order does not matter at all: whether the mail for order 7 or 8 goes out first interests nobody. Only messages about the *same* thing must be in order.

## And "exactly once"?

Pub/Sub offers a setting called *exactly-once delivery*. It guarantees that a message is not delivered again after a successful ack, within one region. That reduces duplicates. But it cannot know whether your *work* was done when your program crashed before the ack. And a publisher can still send the same event twice. So you need `inbox.Once` in any case. Remember this sentence: **exactly-once delivery does not exist in general, but exactly-once effect does, and you are the one who builds it.**

## Watch the age, not the length

Which number shows that your workers cannot keep up? Many people watch how many messages are waiting. But 10,000 may be nothing or a disaster, depending on your speed. Better is the **age of the oldest message**. "The oldest order has been waiting for 12 minutes" can be understood by everyone, and you can set a clear limit for the alarm. In Google Cloud, this metric is called `oldest_unacked_message_age`.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| "Duplicates never happen to us" | They happen on the day with the most traffic |
| Note and work in two transactions | One transaction |
| Endless Nack | Growing pauses and a dead letter topic |
| Dead letter topic without a subscription | Messages to it are lost; create one |
| Time of the server decides about new and old | Clocks differ; use a version from the database |

## Exercises

1. Make this idempotent: "On `order.paid`, add 10 bonus points to the customer".
2. A worker needs 3 seconds per message, and 50 messages arrive per second. How many must be processed at the same time?
3. Why does the inbox table contain the name of the consumer?

<details><summary>Solution to exercise 1</summary>

Do not change a number, but add a row: `INSERT INTO points (order_id, customer, points) VALUES (42, 'asha', 10) ON CONFLICT (order_id) DO NOTHING`. The balance is the sum of the rows. A repeated event hits the same `order_id` and changes nothing. You also get a history for free, so you can explain each point to the customer.
</details>

<details><summary>Solution to exercise 2</summary>

Arrivals times duration: 50 × 3 = 150. With 10 at the same time per worker, you need at least 15 workers. Take 20, so that a waiting line can also shrink again. Check first, whether the database and the other services can bear 150 at once.
</details>

<details><summary>Solution to exercise 3</summary>

If billing and mail share a database, both get the same event with the same id. Without the name, the first one would write the note, and the other would think that the work was already done. The mail would never be sent.
</details>

```questions
[B] What does at-least-once delivery mean?
Every message arrives, but some can arrive more than once, for example when an ack gets lost.
[B] What does idempotent mean?
Doing something twice has the same effect as doing it once.
[B] What is a dead letter queue?
A place for messages that failed too often, so that they do not block others and can be examined and sent again.
[I] How do you make a consumer safe against duplicates?
Store the event id with a unique key in the same transaction as the effect. If the id already exists, skip the work and ack.
[I] Why do retries need growing pauses?
Immediate repetition loads a system that already has trouble. Pauses give it time to recover, and a random part prevents all from returning together.
[I] Which metric shows best that consumers fall behind?
The age of the oldest unacknowledged message, because it says directly how long somebody has been waiting.
[A] How do you handle events that arrive in the wrong order?
Prefer events with the full state and a version, and ignore older ones. Otherwise use ordering keys per entity, or store early events until the missing one arrives. A single worker is the last choice.
[A] What does exactly-once delivery guarantee and what not?
Within its limits, a successfully acknowledged message is not redelivered. It does not make your side effects happen once, because a crash between effect and ack or a second publish still leads to a repetition.
```

```quiz
[
  {"q": "Which operation is idempotent?", "options": ["Add 5 to the balance", "Set the status to paid", "Send a mail"], "answer": 1, "why": "Setting it twice changes nothing more."},
  {"q": "Where do you store the id of a processed event?", "options": ["In memory", "In the same transaction as the work", "In the log"], "answer": 1, "why": "Then both exist or neither."},
  {"q": "A message contains broken JSON. How often should it be tried?", "options": ["For ever", "Not again: put it aside at once", "100 times"], "answer": 1, "why": "Repetition does not repair it."}
]
```
