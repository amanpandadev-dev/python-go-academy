Here everything comes together: API, PostgreSQL, outbox, Pub/Sub, inbox, graceful shutdown, containers, Kubernetes and Terraform. You build a small but complete system, and then you try to break it. At the end you have a project that you can show and explain, line by line.

## What you build

A customer sends an order. The API stores it together with an event. A relay sends the event to Pub/Sub. A worker creates exactly one invoice for it. No matter what crashes in between, at the end there is *one* invoice for *every* order.

```tree
curl -> API -> PostgreSQL (orders + outbox)
                  |
                relay -> topic "orders" -> subscription "billing" -> worker -> PostgreSQL (inbox + invoices)
```

```tree
order-system/
  schema.sql
  internal/db/db.go          transaction, outbox, inbox
  internal/bus/bus.go        publish and receive
  cmd/api/main.go            HTTP and relay
  cmd/worker/main.go         billing
  cmd/setup/main.go          topic and subscription for the laptop
  e2e.sh                     the test that kills the worker
  Dockerfile, k8s/, infra/   from the lessons before
```

## The problem it solves

You know all the parts, and each of them worked on its own. Real systems break *between* the parts: the order is stored, but its event is lost. The event arrives twice, and so does the invoice. The program is stopped while a message is half done. No single lesson can show you that. You have to connect everything, and then pull the plug.

Think of a relay race. Four good runners do not make a good team. Races are lost while the baton is handed over, and that is what a team trains. Here are the four handovers of our system, and what protects each of them:

| Handover | What can go wrong | Protection |
| --- | --- | --- |
| Customer to API | The answer is lost, the customer sends again | Idempotency key |
| API to message | Crash between storing and sending | Outbox in the same transaction |
| Broker to worker | The worker dies while it works | Ack only after the work |
| Worker to invoice | The message comes a second time | Inbox in the same transaction |

## How to work on it

Do not copy everything at once. Build one part, let it run, and only then go on. First only the API with the database. Then the relay, with a `Println` instead of Pub/Sub. Then the real Pub/Sub. Then the worker without the inbox: look at the double invoices with your own eyes. Only then the inbox. In this way, you see for each part *what it is there for*, and you can explain what happens without it.

## The tables

```sql
-- file: schema.sql
DROP TABLE IF EXISTS orders, outbox, processed, invoices CASCADE;
CREATE TABLE orders (
    id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    key      text   NOT NULL UNIQUE,                       -- idempotency key from the client
    customer text   NOT NULL,
    item     text   NOT NULL,
    price    bigint NOT NULL CHECK (price > 0),            -- in paise
    created  timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE outbox (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, payload jsonb NOT NULL);
CREATE TABLE processed (consumer text, event_id text, PRIMARY KEY (consumer, event_id));
CREATE TABLE invoices (number bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, order_id bigint NOT NULL, total bigint NOT NULL);
```

`invoices.order_id` has *no* unique rule on purpose. In real life you would add one, as a second safety net. Here it would hide mistakes in our own code, and we want to see them.

## The database part

```go
// file: internal/db/db.go
package db

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Order struct {
	ID       int64  `json:"order_id"`
	Customer string `json:"customer"`
	Item     string `json:"item"`
	Price    int64  `json:"price"`
}

type DB struct{ Pool *pgxpool.Pool }

// PlaceOrder stores the order and its event together. A repeated key returns the first order.
func (d DB) PlaceOrder(ctx context.Context, key string, o Order) (Order, bool, error) {
	created := false
	err := pgx.BeginFunc(ctx, d.Pool, func(tx pgx.Tx) error {
		err := tx.QueryRow(ctx, `INSERT INTO orders (key, customer, item, price) VALUES ($1, $2, $3, $4)
			ON CONFLICT (key) DO NOTHING RETURNING id`, key, o.Customer, o.Item, o.Price).Scan(&o.ID)
		if errors.Is(err, pgx.ErrNoRows) { // the client sent it before
			return tx.QueryRow(ctx, `SELECT id, customer, item, price FROM orders WHERE key = $1`, key).
				Scan(&o.ID, &o.Customer, &o.Item, &o.Price)
		}
		if err != nil {
			return err
		}
		created = true
		raw, err := json.Marshal(o)
		if err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `INSERT INTO outbox (payload) VALUES ($1)`, raw)
		return err
	})
	return o, created, err
}

// Relay sends waiting events. It deletes them only after the broker has confirmed them.
func (d DB) Relay(ctx context.Context, n int, send func(ctx context.Context, id string, payload []byte) error) (sent int, err error) {
	err = pgx.BeginFunc(ctx, d.Pool, func(tx pgx.Tx) error {
		rows, _ := tx.Query(ctx, `SELECT id, payload FROM outbox ORDER BY id LIMIT $1 FOR UPDATE SKIP LOCKED`, n)
		type row struct {
			ID      int64
			Payload []byte
		}
		batch, err := pgx.CollectRows(rows, pgx.RowToStructByPos[row])
		if err != nil {
			return err
		}
		var ids []int64
		for _, r := range batch {
			if err := send(ctx, fmt.Sprint("outbox-", r.ID), r.Payload); err != nil {
				return err
			}
			ids = append(ids, r.ID)
		}
		_, err = tx.Exec(ctx, `DELETE FROM outbox WHERE id = ANY($1)`, ids)
		sent = len(ids)
		return err
	})
	return sent, err
}

// Once runs work for an event a single time per consumer.
func (d DB) Once(ctx context.Context, consumer, eventID string, work func(pgx.Tx) error) error {
	return pgx.BeginFunc(ctx, d.Pool, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `INSERT INTO processed VALUES ($1, $2) ON CONFLICT DO NOTHING`, consumer, eventID)
		if err != nil || tag.RowsAffected() == 0 {
			return err
		}
		return work(tx)
	})
}
```

New here is the **idempotency key** on the *outside*. A customer presses "order", the connection breaks, the app tries again. Without a key, there would be two orders. The app creates a random key once per order and sends it with every attempt. The unique rule in the table does the rest.

## The message part

```go
// file: internal/bus/bus.go
package bus

import (
	"context"
	"log/slog"

	"cloud.google.com/go/pubsub/v2"
)

type Bus struct{ Client *pubsub.Client }

func (b Bus) Sender(topic string) (send func(context.Context, string, []byte) error, stop func()) {
	p := b.Client.Publisher(topic)
	return func(ctx context.Context, id string, payload []byte) error {
		_, err := p.Publish(ctx, &pubsub.Message{Data: payload, Attributes: map[string]string{"event_id": id, "type": "order.placed"}}).Get(ctx)
		return err
	}, p.Stop
}

func (b Bus) Receive(ctx context.Context, sub string, parallel int, work func(ctx context.Context, eventID string, data []byte) error) error {
	s := b.Client.Subscriber(sub)
	s.ReceiveSettings.MaxOutstandingMessages = parallel
	return s.Receive(ctx, func(ctx context.Context, m *pubsub.Message) {
		if err := work(ctx, m.Attributes["event_id"], m.Data); err != nil {
			slog.Warn("again later", "event", m.Attributes["event_id"], "err", err)
			m.Nack()
			return
		}
		m.Ack()
	})
}
```

## The API

```go
// file: cmd/api/main.go
package main

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"sync"
	"syscall"
	"time"

	"cloud.google.com/go/pubsub/v2"
	"example.com/orders/internal/bus"
	"example.com/orders/internal/db"
	"github.com/jackc/pgx/v5/pgxpool"
)

func main() {
	if err := run(); err != nil {
		slog.Error("api stopped", "err", err)
		os.Exit(1)
	}
}

func run() error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	pool, err := pgxpool.New(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		return err
	}
	defer pool.Close()
	client, err := pubsub.NewClient(ctx, os.Getenv("PROJECT_ID"))
	if err != nil {
		return err
	}
	defer client.Close()
	d := db.DB{Pool: pool}

	send, stopSender := bus.Bus{Client: client}.Sender("orders")
	defer stopSender()
	var wg sync.WaitGroup
	defer wg.Wait()
	wg.Go(func() { relay(ctx, d, send) })

	mux := http.NewServeMux()
	mux.HandleFunc("GET /livez", func(w http.ResponseWriter, r *http.Request) {})
	mux.HandleFunc("GET /readyz", func(w http.ResponseWriter, r *http.Request) {
		if ctx.Err() != nil {
			w.WriteHeader(http.StatusServiceUnavailable)
		}
	})
	mux.HandleFunc("POST /orders", func(w http.ResponseWriter, r *http.Request) { place(w, r, d) })
	srv := &http.Server{Addr: ":8080", Handler: http.MaxBytesHandler(mux, 1<<16), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second}
	failed := make(chan error, 1)
	go func() { failed <- srv.ListenAndServe() }()
	slog.Info("api ready")
	select {
	case err := <-failed:
		return err
	case <-ctx.Done():
	}
	grace, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	return srv.Shutdown(grace)
}

func place(w http.ResponseWriter, r *http.Request, d db.DB) {
	key := r.Header.Get("Idempotency-Key")
	var o db.Order
	if err := json.NewDecoder(r.Body).Decode(&o); err != nil || key == "" || o.Customer == "" || o.Item == "" || o.Price < 1 {
		http.Error(w, `{"error":"customer, item, price and the header Idempotency-Key are needed"}`, http.StatusBadRequest)
		return
	}
	saved, created, err := d.PlaceOrder(r.Context(), key, o)
	if err != nil {
		slog.Error("place order", "err", err)
		http.Error(w, `{"error":"please try again"}`, http.StatusServiceUnavailable)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	if created {
		w.WriteHeader(http.StatusCreated)
	}
	json.NewEncoder(w).Encode(saved)
}

func relay(ctx context.Context, d db.DB, send func(context.Context, string, []byte) error) {
	for ctx.Err() == nil {
		n, err := d.Relay(ctx, 100, send)
		if err != nil && ctx.Err() == nil {
			slog.Error("relay", "err", err)
		}
		if n < 100 {
			select {
			case <-time.After(200 * time.Millisecond):
			case <-ctx.Done():
			}
		}
	}
}
```

Read `run` from the top to the bottom. Everything that is opened gets its `defer` in the next line. So it is closed in the opposite order: first the server stops, then we wait for the relay, then the sender, the client, and finally the database.

## The worker

```go
// file: cmd/worker/main.go
package main

import (
	"context"
	"encoding/json"
	"log/slog"
	"os"
	"os/signal"
	"syscall"
	"time"

	"cloud.google.com/go/pubsub/v2"
	"example.com/orders/internal/bus"
	"example.com/orders/internal/db"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	pool, err := pgxpool.New(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		panic(err)
	}
	defer pool.Close()
	client, err := pubsub.NewClient(ctx, os.Getenv("PROJECT_ID"))
	if err != nil {
		panic(err)
	}
	defer client.Close()
	d := db.DB{Pool: pool}
	slog.Info("worker ready")
	err = bus.Bus{Client: client}.Receive(ctx, "billing", 5, func(ctx context.Context, id string, data []byte) error {
		var o db.Order
		if err := json.Unmarshal(data, &o); err != nil {
			return err // after 5 attempts it is in the dead letter queue
		}
		return d.Once(ctx, "billing", id, func(tx pgx.Tx) error {
			time.Sleep(20 * time.Millisecond) // the work takes a moment, so that a crash can hit it
			_, err := tx.Exec(ctx, `INSERT INTO invoices (order_id, total) VALUES ($1, $2)`, o.ID, o.Price)
			return err
		})
	})
	if err != nil {
		slog.Error("worker stopped", "err", err)
		os.Exit(1)
	}
}
```

```go
// file: cmd/setup/main.go
package main

import (
	"context"

	"cloud.google.com/go/pubsub/v2"
	"cloud.google.com/go/pubsub/v2/apiv1/pubsubpb"
)

func main() { // only for the laptop: in the cloud, Terraform does this
	ctx := context.Background()
	c, err := pubsub.NewClient(ctx, "demo")
	if err != nil {
		panic(err)
	}
	defer c.Close()
	c.SubscriptionAdminClient.DeleteSubscription(ctx, &pubsubpb.DeleteSubscriptionRequest{Subscription: "projects/demo/subscriptions/billing"})
	c.TopicAdminClient.CreateTopic(ctx, &pubsubpb.Topic{Name: "projects/demo/topics/orders"})
	if _, err := c.SubscriptionAdminClient.CreateSubscription(ctx, &pubsubpb.Subscription{
		Name: "projects/demo/subscriptions/billing", Topic: "projects/demo/topics/orders", AckDeadlineSeconds: 10}); err != nil {
		panic(err)
	}
}
```

## Break it

Now the best part. The script sends 300 orders. Every third one is sent *twice*, like an impatient customer. In the middle of the work, it kills the worker with `kill -9`, twice. That is a real crash, without SIGTERM and without tidying up:

```bash
# file: e2e.sh
set -e
export PROJECT_ID=demo
psql "$DATABASE_URL" -q -f schema.sql 2>/dev/null
go run ./cmd/setup
go build -o bin/api ./cmd/api
go build -o bin/worker ./cmd/worker
bin/api 2>api.log & API=$!
bin/worker 2>worker.log & W=$!
until curl -sf localhost:8080/readyz; do sleep 0.1; done

order() { curl -s -o /dev/null -X POST localhost:8080/orders -H "Idempotency-Key: $1" -d '{"customer":"asha","item":"book","price":49900}'; }
for i in $(seq 300); do
  order "key-$i"
  if [ $((i % 3)) = 0 ]; then order "key-$i"; fi          # sent twice
  if [ $i = 100 ] || [ $i = 200 ]; then
    kill -9 $W; echo "worker killed at order $i"
    bin/worker 2>>worker.log & W=$!
  fi
done
for i in $(seq 120); do
  left=$(psql "$DATABASE_URL" -tAc "SELECT (SELECT count(*) FROM orders) - (SELECT count(DISTINCT order_id) FROM invoices)")
  if [ "$left" = 0 ]; then break; fi
  sleep 0.5
done
psql "$DATABASE_URL" -tA -F ' ' -c "SELECT 'orders', count(*) FROM orders UNION ALL SELECT 'invoices', count(*) FROM invoices
  UNION ALL SELECT 'orders without invoice', (SELECT count(*) FROM orders o WHERE NOT EXISTS (SELECT 1 FROM invoices WHERE order_id = o.id))
  UNION ALL SELECT 'orders with two invoices', (SELECT count(*) FROM (SELECT 1 FROM invoices GROUP BY order_id HAVING count(*) > 1) x)"
kill -TERM $API $W; wait $API && echo "api stopped cleanly"
```

```bash
bash e2e.sh
```

```text
worker killed at order 100
worker killed at order 200
orders 300
invoices 300
orders without invoice 0
orders with two invoices 0
api stopped cleanly
```

400 requests, 300 orders, 300 invoices. Not one is missing, and none is there twice, although the worker died twice in the middle of its work. **You did not hope for that. You built it**, out of four small things: a unique key at the entrance, the outbox, acks after the work, and the inbox.

Do the counter-check. Replace `d.Once(...)` in the worker by a direct `INSERT`, and run the script a few times. Sooner or later, you will see "orders with two invoices" above zero. A test that never fails proves nothing, so make sure that yours *can*.

## Follow one order through a crash

Take order 100, during which the worker is killed for the first time:

1. `POST /orders` arrives with the key `key-100`. One transaction writes a row into `orders` and one into `outbox`. Only now does the customer get the answer 201.
2. At most 200 milliseconds later, the relay finds the row, publishes it as `outbox-100`, waits for the confirmation and deletes the row.
3. The worker receives the message and opens a transaction. It writes `billing, outbox-100` into `processed`. Then it is killed.
4. PostgreSQL notices that the connection is gone, and rolls everything back. The row in `processed` disappears again. This is why it has to be in the *same* transaction as the invoice.
5. Pub/Sub never got an ack. When the deadline of 10 seconds is over, it sends the message again, this time to the new worker.
6. The new worker finds nothing in `processed`, writes both rows, commits and sends the ack.

And what if the worker dies *after* the commit, but before the ack? Then step 5 is the same. But in step 6 the row is already in `processed`, the invoice is not written a second time, and the ack follows. Both cases end with one invoice.

(The number in the event id can differ from the number of the order. They are counted separately.)

## Bring it to Kubernetes

Everything for this is in the lessons before:

1. `Dockerfile` with `--build-arg CMD=api` and `CMD=worker`.
2. `k8s/base` with both Deployments, probes, a pause before stopping, the PodDisruptionBudget and the network rules.
3. `infra/2-messaging` with the module `events` from the Terraform lesson. There, `billing` gets its subscription, the dead letter queue and its rights.
4. KEDA scales the worker with the length of the queue.
5. A pipeline that runs `go test -race`, `e2e.sh`, `terraform plan` and the image build.

For the database, take a managed one, such as Cloud SQL. Running a database on Kubernetes yourself is possible, and it is a job of its own.

You can leave out the cloud completely, and still show everything on `kind`: PostgreSQL and the Pub/Sub stand-in then run as two more Deployments. Say so openly in the README. Nobody expects you to pay for a cluster for your portfolio.

## Go further

- Metrics: orders per second, age of the oldest event in the outbox, invoices per minute. And one page with three panels.
- A trace that begins in the API and ends in the worker. For that, write the trace id into the attributes of the message.
- A second consumer `warehouse`. Notice how *nothing* has to be changed in the API.
- `order.cancelled`, which can arrive before the invoice exists. What does the worker do?
- A load test with `hey` or `k6`. Which part gives in first?

## Tell the story

If you show this project, do not begin with the list of technologies. Begin with the test: "I send 400 requests, kill the worker twice, and at the end there is exactly one invoice per order. May I show you how?" From there, every question leads you deeper into something that you have built yourself.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Everything at once | One part after the other, each one running |
| Only the good case is tested | Kill something in the middle of the work |
| Secrets in the repository | `.env` in `.gitignore`, an example file without values |
| README lists tools | README shows the test and its result |

## Exercises

1. The API is killed with `kill -9` directly after the commit of an order. Follow the event: who sends it, and when?
2. Pub/Sub is away for ten minutes. What do customers notice, and what do you see on the dashboard?
3. Add the consumer `warehouse`. List everything that has to be created or changed.

<details><summary>Solution to exercise 1</summary>

The event is in the outbox, because it was part of the commit. The relay of another copy of the API finds it within 200 milliseconds. If there is no other copy, the restarted one does it after its start. The customer got no answer and tries again with the same key. The API finds the order and returns it, without creating a second one and without a second event.
</details>

<details><summary>Solution to exercise 2</summary>

Customers notice nothing: orders are accepted and stored. The number of rows in the outbox and the age of the oldest one rise, and the relay writes errors into the log. After ten minutes the relay sends everything, and the workers have a full queue for a while. If you raise an alarm on the age of the oldest event, you know about it after a minute.
</details>

<details><summary>Solution to exercise 3</summary>

A new subscription `warehouse` on the same topic, with a dead letter queue and rights: one entry in the Terraform module. A new program `cmd/warehouse` with its own function and the consumer name "warehouse" in `Once`. A Deployment and a service account for it. Changed in the API: nothing. In the billing worker: nothing.
</details>

```questions
[B] What does an idempotency key from the client do?
It marks one intention. If the request is repeated, the server recognises the key and returns the first result instead of doing the work again.
[B] Why does the test kill the worker with kill -9?
Because real crashes do not announce themselves. Only so do you see whether the system is correct without a clean stop.
[B] Why does the API answer 201 only after the commit?
Because the answer is a promise. Before the commit, a crash would lose the order although the customer has been told that it was accepted.
[I] The worker dies after its commit, but before the ack. What happens?
The message is delivered again. The inbox already contains its id, so the work is skipped, and the message is acknowledged.
[I] Why do we check that the test fails without the inbox?
A test that passes with and without the protection does not test the protection. Only a test that can fail proves something.
[I] Which four mechanisms together lead to exactly one invoice per order?
A unique key for incoming requests, the outbox for sending, acks after the work for repeated delivery, and the inbox for recognising repetitions.
[I] Why does the relay run in the API and not in the database?
It has to talk to the broker. Every copy of the API can run one, since SKIP LOCKED divides the work between them.
[A] Where would this design reach its limits first, and what then?
Usually the outbox table and the single database under very high writing load: larger batches, more relays, partitioned tables, change data capture instead of polling, and finally dividing the orders by customer over several databases.
```

```quiz
[
  {"q": "400 requests, 300 orders. Why?", "options": ["100 were lost", "100 were repetitions with the same key", "100 were refused"], "answer": 1, "why": "The unique key recognised them."},
  {"q": "The worker is killed between the row in processed and the invoice. What is in the database afterwards?", "options": ["Only the row in processed", "Neither of the two", "Only the invoice"], "answer": 1, "why": "Both are in one transaction, and it was never committed."},
  {"q": "What has to be changed in the API for a new consumer?", "options": ["Nothing", "One call", "The outbox"], "answer": 0, "why": "It only announces what has happened."}
]
```
