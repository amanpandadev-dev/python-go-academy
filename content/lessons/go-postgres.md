Until now, all orders disappear when the program stops. Real services keep their data in a database, and for most of them **PostgreSQL** is the best first choice: free, reliable, and good at nearly everything. In this lesson you connect Go with PostgreSQL in the way it is done in production.

## The problem it solves

A file or a map works until two people write at the same time, the power fails in the middle of a write, or somebody asks: "Which customers ordered more than three times in November?" A database has solved these three problems for decades. It handles many writers, it survives crashes, and it answers questions that you did not think of when you stored the data.

**An analogy.** A map in memory is a pile of notes on your desk. A database is an archive with a professional archivist. She files each paper in the right place, never loses one, lets twenty people work at the same time, and finds everything in seconds.

## A database for practice

With Docker, one command is enough:

```bash
docker run -d --name orders-db -p 5432:5432 \
  -e POSTGRES_USER=app -e POSTGRES_PASSWORD=secret -e POSTGRES_DB=orders postgres:18
export DATABASE_URL="postgres://app:secret@localhost:5432/orders"
```

For the connection, we use **pgx**, the most common PostgreSQL driver for Go:

```bash
go get github.com/jackc/pgx/v5
```

## The table

```sql
-- file: schema.sql
DROP TABLE IF EXISTS orders CASCADE;
CREATE TABLE orders (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer   text        NOT NULL CHECK (customer <> ''),
    item       text        NOT NULL,
    amount     integer     NOT NULL CHECK (amount > 0),
    status     text        NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'paid', 'sent')),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_by_customer ON orders (customer, id DESC);
```

Look at the rules inside the table: `NOT NULL`, `CHECK`. Your Go code already validates. Why again? Because your Go code is not the only one that writes. There will be a script, a colleague with a SQL console, and a second service. **Rules in the database hold for everybody and for ever.**

Always use `timestamptz` for times. It stores a moment, while `timestamp` stores only the hands of a clock without a place on earth.

## Connecting: the pool

Opening a connection takes several milliseconds, and PostgreSQL needs memory for each one. So a **pool** keeps some open and lends them out:

```go
// file: store/store.go
package store

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Order struct {
	ID        int64
	Customer  string
	Item      string
	Amount    int
	Status    string
	CreatedAt time.Time
}

var ErrNotFound = errors.New("order not found")

type Store struct{ db *pgxpool.Pool }

func Open(ctx context.Context, url string) (*Store, error) {
	cfg, err := pgxpool.ParseConfig(url)
	if err != nil {
		return nil, fmt.Errorf("database address: %w", err)
	}
	cfg.MaxConns = 10
	cfg.MaxConnLifetime = 30 * time.Minute
	db, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return nil, err
	}
	if err := db.Ping(ctx); err != nil { // fail at the start and not at the first customer
		db.Close()
		return nil, fmt.Errorf("database not reachable: %w", err)
	}
	return &Store{db}, nil
}

func (s *Store) Close() { s.db.Close() }

func (s *Store) Create(ctx context.Context, customer, item string, amount int) (Order, error) {
	o := Order{Customer: customer, Item: item, Amount: amount}
	err := s.db.QueryRow(ctx,
		`INSERT INTO orders (customer, item, amount) VALUES ($1, $2, $3) RETURNING id, status, created_at`,
		customer, item, amount).Scan(&o.ID, &o.Status, &o.CreatedAt)
	if err != nil {
		return Order{}, fmt.Errorf("create order: %w", err)
	}
	return o, nil
}

func (s *Store) Get(ctx context.Context, id int64) (Order, error) {
	rows, _ := s.db.Query(ctx, `SELECT id, customer, item, amount, status, created_at FROM orders WHERE id = $1`, id)
	o, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[Order])
	if errors.Is(err, pgx.ErrNoRows) {
		return Order{}, ErrNotFound
	}
	return o, err
}

// List returns the newest orders of a customer. before is the last id of the page before, or 0.
func (s *Store) List(ctx context.Context, customer string, before int64, limit int) ([]Order, error) {
	rows, _ := s.db.Query(ctx, `
		SELECT id, customer, item, amount, status, created_at FROM orders
		WHERE customer = $1 AND ($2 = 0 OR id < $2)
		ORDER BY id DESC LIMIT $3`, customer, before, min(limit, 100))
	return pgx.CollectRows(rows, pgx.RowToStructByName[Order])
}
```

How large should the pool be? Smaller than most people think. A database with 4 processor cores can work on a handful of queries at the same time. More connections only wait inside the database instead of outside. Ten per copy of your service is a good start. And multiply: 20 copies with 10 connections are 200, while PostgreSQL allows 100 by default.

In `Get`, the error from `Query` is ignored on purpose. pgx keeps it in `rows`, and `CollectExactlyOneRow` returns it. `RowToStructByName` fits columns to fields by their names, so a new column cannot silently move into the wrong field.

And we translate `pgx.ErrNoRows` into our own `ErrNotFound`. The handler should not need to know which database is behind the store.

The package `store` has one more advantage. All SQL of the service is in one place. The handlers call `Create` and `List` and contain no SQL at all. If a query is slow, you know where to look. And if you want to test a handler without a database, you define a small interface with the methods that this handler needs, and pass a stand-in. Do not invent such interfaces in advance. In Go, they are written by the code that *uses* something, on the day it is needed.

## Using it

```go
// file: cmd/try/main.go
package main

import (
	"context"
	"errors"
	"fmt"
	"log"
	"os"
	"time"

	"example.com/orders/store"
)

func main() {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	s, err := store.Open(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		log.Fatal(err)
	}
	defer s.Close()

	for i, item := range []string{"book", "pen", "lamp", "chair", "cup"} {
		if _, err := s.Create(ctx, "asha", item, i+1); err != nil {
			log.Fatal(err)
		}
	}
	page, _ := s.List(ctx, "asha", 0, 2)
	for page != nil && len(page) > 0 {
		for _, o := range page {
			fmt.Print(o.ID, ":", o.Item, "  ")
		}
		fmt.Println()
		page, err = s.List(ctx, "asha", page[len(page)-1].ID, 2)
	}

	_, err = s.Get(ctx, 999)
	fmt.Println("order 999:", err, errors.Is(err, store.ErrNotFound))
	_, err = s.Create(ctx, "asha", "nothing", 0)
	fmt.Println("amount 0:", err)
}
```

```bash
psql "$DATABASE_URL" -q -f schema.sql 2>/dev/null
go run ./cmd/try
```

```text
5:cup  4:chair  
3:lamp  2:pen  
1:book  
order 999: order not found true
amount 0: create order: ERROR: new row for relation "orders" violates check constraint "orders_amount_check" (SQLSTATE 23514)
```

The last line proves the point about rules. The `CHECK` in the table refused the amount, although `Create` contains no check at all.

## SQL injection

`$1` is a **placeholder**. The query and the values travel separately to the database, so a value can never become part of the command. Compare it with glued text:

```go
// env: local
package main

import (
	"context"
	"fmt"
	"os"

	"github.com/jackc/pgx/v5"
)

func main() {
	ctx := context.Background()
	db, err := pgx.Connect(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		panic(err)
	}
	defer db.Close(ctx)

	input := "nobody' OR '1'='1" // typed by a visitor into a search field
	var bad, good int
	db.QueryRow(ctx, "SELECT count(*) FROM orders WHERE customer = '"+input+"'").Scan(&bad)
	db.QueryRow(ctx, "SELECT count(*) FROM orders WHERE customer = $1", input).Scan(&good)
	fmt.Println("glued text finds", bad, "orders, placeholder finds", good)
}
```

```text
glued text finds 5 orders, placeholder finds 0
```

With glued text, the visitor changed the question and got the orders of *everybody*. There is no situation in which you should build SQL from values with `+` or `Sprintf`. Only names of tables and columns cannot be placeholders. If a user may choose the column to sort by, compare the choice with a fixed list.

## Pages: why not OFFSET?

`List` asks for "ids smaller than the last one I saw". The better known way is `OFFSET 10000 LIMIT 50`. It has two problems. The database must walk through 10,000 rows only to throw them away, so later pages get slower and slower. And if a new order arrives while somebody turns the page, one row appears twice. The way with the last id uses the index, is equally fast on every page, and does not jump.

## Contexts and time limits

Every method takes a `ctx` as its first parameter. If the customer closes the browser, the context of the request is cancelled, and pgx stops the running query. You save work that nobody needs any more.

Add a limit as well. A query that normally takes 5 milliseconds should not be allowed to run for 5 minutes:

```go
// env: docs
ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
defer cancel()
order, err := s.store.Get(ctx, id)
```

Without limits, one slow query is enough for a small disaster. All requests wait for a connection, the pool is empty, and even the fast pages stop working.

One detail that surprises beginners: the rows of a query keep their connection until they are closed. `CollectRows` closes them for you. If you loop by hand with `rows.Next()`, write `defer rows.Close()` right after the query, and check `rows.Err()` after the loop. Forgetting it gives back no connection, and after ten such requests your service hangs without any error message.

## Testing with a real database

Do not replace the database by a fake in your tests. The faults are in the SQL, and a fake has none. Start a real PostgreSQL in Docker, create the tables, and give each test its own transaction or its own schema. The tests still run in a few seconds. In your CI pipeline, the same container starts as a *service* next to the job.

## Raw SQL, a query builder or an ORM?

- **SQL with pgx**, as here: you see exactly what happens. You write a little more.
- **sqlc**: you write SQL, and a program generates the Go functions with types. Mistakes show up when you compile. Many teams consider this the best mixture.
- **An ORM such as GORM**: quick to begin with. But you still need to know SQL when something is slow, and it hides how many queries are really sent.

Learn SQL in any case. It has been useful for fifty years, and it will survive every Go library.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| `SELECT *` | Name the columns; a new one must not surprise the program |
| New connection for each request | One pool for the whole program |
| Query in a loop: one per order | One query with `WHERE id = ANY($1)` |
| Values glued into the SQL text | Placeholders |
| Rules only in Go | `NOT NULL`, `CHECK`, `UNIQUE` in the table too |

The third one is called the **N+1 problem**. You load 50 orders, and then the customer for each one: 51 queries. On your laptop nobody notices. With 2 milliseconds of network between service and database, it takes a tenth of a second for nothing.

## Exercises

1. Write `Pay(ctx, id)` that changes the status from `new` to `paid`, and returns an error if the order does not exist or is not new.
2. Load the orders with the ids 1, 3 and 5 with a single query.
3. The service has 30 copies with `MaxConns = 20`. The database allows 200 connections. What will happen at a busy time?

<details><summary>Solution to exercise 1</summary>

```go
// env: docs
func (s *Store) Pay(ctx context.Context, id int64) error {
	tag, err := s.db.Exec(ctx, `UPDATE orders SET status = 'paid' WHERE id = $1 AND status = 'new'`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound // or a second error that says "already paid"
	}
	return nil
}
```

The condition `status = 'new'` is part of the UPDATE. So check and change are one step, and two requests at the same time cannot both succeed.
</details>

<details><summary>Solution to exercise 2</summary>

```go
// env: local
package main

import (
	"context"
	"fmt"
	"os"

	"github.com/jackc/pgx/v5"
)

func main() {
	ctx := context.Background()
	db, err := pgx.Connect(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		panic(err)
	}
	defer db.Close(ctx)
	rows, _ := db.Query(ctx, `SELECT item FROM orders WHERE id = ANY($1) ORDER BY id`, []int64{1, 3, 5})
	items, err := pgx.CollectRows(rows, pgx.RowTo[string])
	fmt.Println(items, err)
}
```
</details>

<details><summary>Solution to exercise 3</summary>

The copies may open 600 connections, but the database refuses everything above 200 with "too many clients". So the errors come exactly when the shop is full. Lower `MaxConns` to 5 or 6, or put a connection pooler such as PgBouncer in between.
</details>

```questions
[B] What is a connection pool?
A set of open database connections that are lent to requests and reused, because opening one is slow and each costs memory.
[B] How do you prevent SQL injection?
Send values only as placeholders such as $1, never as glued text.
[B] Why put NOT NULL and CHECK into the table?
Rules in the database hold for all programs and people that write, not only for one service.
[I] What is the N+1 problem?
One query loads a list, and then one more query runs for each element. Load the related data with a join or with ANY in one query.
[I] Why is keyset pagination better than OFFSET?
It continues after the last seen key with the help of an index, so every page is equally fast and new rows do not shift the pages.
[I] Why pass the context to each query?
The query stops when the client goes away or a time limit is reached, so slow queries do not use up all connections.
[A] How do you choose the pool size?
Start from what the database can do at the same time, roughly a small multiple of its cores, divide by the number of copies of the service, stay below max_connections, and measure waiting time in the pool.
[A] How do you find out why a query is slow?
Look at EXPLAIN (ANALYZE, BUFFERS) with real parameters, compare estimated and real rows, check for a missing or unused index, outdated statistics, locks, and too many rows read for a small result.
```

```quiz
[
  {"q": "What does $1 do?", "options": ["It pastes the text into the SQL", "It sends the value separately", "It costs one dollar"], "answer": 1, "why": "So a value can never become a command."},
  {"q": "50 orders, one extra query for each customer. How many queries?", "options": ["1", "50", "51"], "answer": 2, "why": "One for the list and one per order: N+1."},
  {"q": "Which type do you use for times?", "options": ["text", "timestamp", "timestamptz"], "answer": 2, "why": "It stores an exact moment."}
]
```
