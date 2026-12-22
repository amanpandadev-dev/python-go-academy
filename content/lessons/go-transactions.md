A customer pays, and in the middle of it the server stops. Was the stock reduced? Is the order paid? **Transactions** make sure that such questions have a clear answer. **Indexes** make sure that the answer comes quickly. And **migrations** let you change the tables of a running system without a heart attack.

## The problem it solves

Placing an order needs two changes: reduce the stock, and insert the order. If the program crashes between them, you have sold something that nobody ordered. If two customers buy the last lamp at the same moment, both may see "1 left", and both get it.

**An analogy.** You buy a house. Money and keys must change hands together. If only one of the two happens, somebody is in serious trouble. So a notary keeps both until everything is there, and then exchanges them in one moment. Or nothing happens, and everybody goes home with what they had. A transaction is the notary.

## All or nothing

```sql
-- file: schema.sql
DROP TABLE IF EXISTS stock, sales;
CREATE TABLE stock (item text PRIMARY KEY, amount integer NOT NULL CHECK (amount >= 0));
CREATE TABLE sales (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, customer text NOT NULL, item text NOT NULL REFERENCES stock);
INSERT INTO stock VALUES ('lamp', 3), ('chair', 10);
```

pgx has a helper that does the right thing at the end. If your function returns an error or panics, it rolls back. Otherwise it commits:

```go
// file: shop/shop.go
package shop

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrSoldOut = errors.New("sold out")

// Buy reduces the stock and records the sale, or does nothing at all.
func Buy(ctx context.Context, db *pgxpool.Pool, customer, item string) error {
	return pgx.BeginFunc(ctx, db, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `UPDATE stock SET amount = amount - 1 WHERE item = $1 AND amount > 0`, item)
		if err != nil {
			return err
		}
		if tag.RowsAffected() == 0 {
			return ErrSoldOut
		}
		_, err = tx.Exec(ctx, `INSERT INTO sales (customer, item) VALUES ($1, $2)`, customer, item)
		return err
	})
}

// BuyBroken reads first, then decides in Go, then writes. It looks fine and is wrong.
func BuyBroken(ctx context.Context, db *pgxpool.Pool, customer, item string) error {
	return pgx.BeginFunc(ctx, db, func(tx pgx.Tx) error {
		var left int
		if err := tx.QueryRow(ctx, `SELECT amount FROM stock WHERE item = $1`, item).Scan(&left); err != nil {
			return err
		}
		if left < 1 {
			return ErrSoldOut
		}
		if _, err := tx.Exec(ctx, `UPDATE stock SET amount = $2 WHERE item = $1`, item, left-1); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `INSERT INTO sales (customer, item) VALUES ($1, $2)`, customer, item)
		return err
	})
}
```

Inside the function, use only `tx` and never `db`. A query on `db` would take another connection and run outside of the transaction. That is a fault that no test finds easily.

Now 50 customers want one of 3 lamps, all at the same time:

```go
// file: main.go
package main

import (
	"context"
	"fmt"
	"os"
	"sync"

	"example.com/orders/shop"
	"github.com/jackc/pgx/v5/pgxpool"
)

func main() {
	ctx := context.Background()
	db, err := pgxpool.New(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		panic(err)
	}
	defer db.Close()

	try := func(buy func(context.Context, *pgxpool.Pool, string, string) error) (sold, left int) {
		db.Exec(ctx, `TRUNCATE sales`)
		db.Exec(ctx, `UPDATE stock SET amount = 3 WHERE item = 'lamp'`)
		var wg sync.WaitGroup
		for i := range 50 {
			wg.Go(func() { buy(ctx, db, fmt.Sprint("customer ", i), "lamp") })
		}
		wg.Wait()
		db.QueryRow(ctx, `SELECT (SELECT count(*) FROM sales), (SELECT amount FROM stock WHERE item = 'lamp')`).Scan(&sold, &left)
		return
	}
	sold, left := try(shop.Buy)
	fmt.Printf("Buy:       sold %d of 3, stock now %d\n", sold, left)
	sold, _ = try(shop.BuyBroken)
	fmt.Println("BuyBroken: sold more than 3:", sold > 3)
}
```

```bash
psql "$DATABASE_URL" -q -f schema.sql 2>/dev/null
go run .
```

```text
Buy:       sold 3 of 3, stock now 0
BuyBroken: sold more than 3: true
```

`BuyBroken` runs in a transaction and is wrong all the same. **A transaction alone does not protect you from others.** Several customers read "3" at the same moment and each calculates with that old number. This fault is called a *lost update*.

`Buy` is right, because check and change are *one* statement. While one UPDATE works on the row, the others wait for it, and then look at the new value.

Why did nobody notice this fault while developing? Because on your own computer, you click once and wait. The fault needs two people in the same few milliseconds. In a shop with ten orders a day, it may appear once a year, and nobody can explain it. On the day of the big sale, it appears a hundred times. So write a test like the one above, with many goroutines, for each place where people compete for the same thing: the last seat, a voucher that may be used once, a user name.

## When one statement is not enough

Sometimes you must read, decide with complicated rules in Go, and then write. There are three honest ways:

1. **Lock the row**: `SELECT ... FOR UPDATE`. Others that want the same row wait until your transaction ends. Simple and reliable. Keep the transaction short.
2. **Version number**: read the row with its version, and write with `WHERE version = $old`. If no row was changed, somebody was faster, and you begin again. Good when conflicts are rare, or a person thinks for minutes between reading and writing.
3. **Serializable**: the strictest level. PostgreSQL behaves as if all transactions ran one after the other, and stops one of them with error `40001` if that is impossible. You must repeat it then.

Two locks can also block each other: A holds the lamp and wants the chair, B holds the chair and wants the lamp. This is a **deadlock**. PostgreSQL notices it after a second and stops one of them. You avoid it by always locking in the same order, for example sorted by the name of the item.

And one rule without exception: **never call another service inside a transaction.** If the payment provider needs 20 seconds, your locks are held for 20 seconds, and the whole shop waits. How to do it properly is the topic of the pub/sub part.

## Indexes

An index is the sorted list at the end of a book. Without it, you read every page to find a word. Let the database tell you what it does, with `EXPLAIN ANALYZE`:

```go
// env: local
package main

import (
	"context"
	"fmt"
	"os"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

func main() {
	ctx := context.Background()
	db, err := pgx.Connect(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		panic(err)
	}
	defer db.Close(ctx)
	db.Exec(ctx, `DROP TABLE IF EXISTS big`)
	db.Exec(ctx, `CREATE TABLE big AS SELECT g AS id, 'c' || (g % 50000) AS customer, now() - g * interval '1 minute' AS created FROM generate_series(1, 500000) g`)
	db.Exec(ctx, `ANALYZE big`)

	ask := func(label string) time.Duration {
		rows, _ := db.Query(ctx, `EXPLAIN ANALYZE SELECT * FROM big WHERE customer = 'c42' ORDER BY created DESC LIMIT 5`)
		plan, _ := pgx.CollectRows(rows, pgx.RowTo[string])
		kind := "reads the whole table"
		if strings.Contains(strings.Join(plan, "\n"), "Index") {
			kind = "uses the index"
		}
		best := time.Hour
		for range 5 {
			start := time.Now()
			db.Exec(ctx, `SELECT * FROM big WHERE customer = 'c42' ORDER BY created DESC LIMIT 5`)
			best = min(best, time.Since(start))
		}
		fmt.Println(label, kind)
		return best
	}
	before := ask("without index:")
	db.Exec(ctx, `CREATE INDEX ON big (customer, created DESC)`)
	after := ask("with index:   ")
	fmt.Println("at least 20 times faster:", before > 20*after)
	db.Exec(ctx, `DROP TABLE big`)
}
```

```text
without index: reads the whole table
with index:    uses the index
at least 20 times faster: true
```

The order of the columns counts. An index on `(customer, created)` is like a phone book sorted by last name and then first name. You can find all people called *Rao*, or *Rao, Asha*. But for "everybody called Asha" it is useless.

Do not create an index for every column. Each one costs space and must be updated with every write. Create them for the questions that your service really asks: the columns in `WHERE`, then the one in `ORDER BY`. Columns with a foreign key deserve one as well, because PostgreSQL does not create it for you.

And be careful with functions in a condition. `WHERE lower(email) = 'asha@example.com'` cannot use an index on `email`, because the index contains the original spelling. Create the index on the expression, `(lower(email))`, or store the address in small letters from the beginning.

## Changing tables: migrations

Your tables will change. A **migration** is a numbered SQL file with one step. The database remembers which steps are done, so each one runs exactly once, on your laptop, in the tests and in production. The idea fits into a few lines:

```go
// env: local
package main

import (
	"context"
	"fmt"
	"os"

	"github.com/jackc/pgx/v5"
)

var steps = []string{ // in a real project: files in migrations/, loaded with go:embed
	`CREATE TABLE parcels (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, city text NOT NULL)`,
	`ALTER TABLE parcels ADD COLUMN weight_g integer`,
}

func migrate(ctx context.Context, db *pgx.Conn) (int, error) {
	done := 0
	err := pgx.BeginFunc(ctx, db, func(tx pgx.Tx) error {
		tx.Exec(ctx, `SELECT pg_advisory_xact_lock(4711)`) // only one copy of the service migrates at a time
		if _, err := tx.Exec(ctx, `CREATE TABLE IF NOT EXISTS schema_version (n int PRIMARY KEY)`); err != nil {
			return err
		}
		var at int
		if err := tx.QueryRow(ctx, `SELECT coalesce(max(n), 0) FROM schema_version`).Scan(&at); err != nil {
			return err
		}
		for i := at; i < len(steps); i++ {
			if _, err := tx.Exec(ctx, steps[i]); err != nil {
				return fmt.Errorf("step %d: %w", i+1, err)
			}
			if _, err := tx.Exec(ctx, `INSERT INTO schema_version VALUES ($1)`, i+1); err != nil {
				return err
			}
			done++
		}
		return nil
	})
	return done, err
}

func main() {
	ctx := context.Background()
	db, err := pgx.Connect(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		panic(err)
	}
	defer db.Close(ctx)
	db.Exec(ctx, `DROP TABLE IF EXISTS parcels, schema_version`)
	fmt.Println(migrate(ctx, db))
	fmt.Println(migrate(ctx, db))
}
```

```text
2 <nil>
0 <nil>
```

The second run finds nothing to do. In a project, use a proven tool with the same idea, such as **goose** or **golang-migrate**. Never change a migration that has already run somewhere. Write a new one.

## Changing a running system

During a release, the old and the new version of your service run side by side for some minutes. So each change must fit *both*. Suppose you want to rename `customer` to `customer_email`. A plain rename breaks the old version at once. Do it in steps, over several releases:

1. Add the new column, allowed to be empty.
2. Release a version that writes both columns and still reads the old one.
3. Fill the new column for old rows, in small portions.
4. Release a version that reads the new column.
5. Remove the old column, a week later.

This is called **expand and contract**. It is slower, and nobody notices anything, which is the point. Two more tips for large tables: create indexes with `CREATE INDEX CONCURRENTLY`, otherwise writing stops while the index is built. And set `lock_timeout = '3s'` before an `ALTER TABLE`, so that a waiting change does not block everybody behind it.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Read, calculate in Go, write back | One UPDATE with a condition, or `FOR UPDATE` |
| `db` instead of `tx` inside a transaction | Pass only `tx` into the function |
| HTTP call inside a transaction | Commit first; use the outbox pattern |
| An index on every column | Indexes for real queries, checked with EXPLAIN |
| Rename a column in one step | Expand and contract |

## Exercises

1. Move 500 from account A to account B. Which two UPDATE statements belong into the transaction, and what must be checked?
2. `CHECK (amount >= 0)` exists in the table `stock`. What would happen in `Buy` without the condition `AND amount > 0`?
3. Which index helps for `WHERE status = 'new' ORDER BY created_at` if only 1 % of all orders are new?

<details><summary>Solution to exercise 1</summary>

```go
// env: docs
err := pgx.BeginFunc(ctx, db, func(tx pgx.Tx) error {
	tag, err := tx.Exec(ctx, `UPDATE accounts SET balance = balance - 500 WHERE id = 'A' AND balance >= 500`)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return errors.New("not enough money")
	}
	tag, err = tx.Exec(ctx, `UPDATE accounts SET balance = balance + 500 WHERE id = 'B'`)
	if err == nil && tag.RowsAffected() == 0 {
		return errors.New("account B does not exist") // also rolls back the first step
	}
	return err
})
```

Think of the deadlock as well: somebody may send money from B to A at the same time. Change the account with the smaller id first.
</details>

<details><summary>Solution to exercise 2</summary>

The database would refuse the fourth sale with an error of the CHECK rule. So no wrong data would appear, and that is why the rule is worth having. But your service would answer with status 500 instead of a friendly "sold out". Rule in the table as a safety net, condition in the query for the normal case.
</details>

<details><summary>Solution to exercise 3</summary>

A **partial index**: `CREATE INDEX ON orders (created_at) WHERE status = 'new'`. It contains only the 1 % that you search for, so it is tiny, and it is already sorted in the right way. Orders that are finished cost nothing in it.
</details>

```questions
[B] What is a transaction?
A group of changes that become valid together or not at all.
[B] What does an index do and what does it cost?
It finds rows quickly without reading the whole table. It needs space and makes writing a little slower.
[B] What is a migration?
A numbered, stored step that changes the structure of the database and runs exactly once per database.
[I] What is a lost update?
Two processes read the same value, both calculate a new one and write it back, and one of the changes disappears.
[I] What does SELECT FOR UPDATE do?
It locks the selected rows until the end of the transaction, so that others who want to change them have to wait.
[I] Why should you not call other services inside a transaction?
Locks and connections are held while you wait for the network. One slow partner can block the whole application.
[A] What do the isolation levels Read Committed and Serializable mean in PostgreSQL?
With Read Committed, each statement sees the data committed before it started, so values can change between two statements. Serializable guarantees a result as if all ran one after another, and aborts transactions that would break this, which must then be repeated.
[A] How do you rename a column without downtime?
Add the new column, write both, fill old rows in portions, switch reading, stop writing the old one, and remove it later. Each release works with the state before and after.
```

```quiz
[
  {"q": "Two buyers want the last lamp. What protects you?", "options": ["Any transaction", "One UPDATE with amount > 0", "A faster server"], "answer": 1, "why": "Check and change are then a single step."},
  {"q": "An index on (customer, created). Which search does it help?", "options": ["WHERE created > ...", "WHERE customer = ...", "Both equally"], "answer": 1, "why": "The first column must be known."},
  {"q": "A migration that already ran contains a mistake. What do you do?", "options": ["Edit it", "Write a new one", "Delete it"], "answer": 1, "why": "Databases that already ran it will not run it again."}
]
```
