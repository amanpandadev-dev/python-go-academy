Now you replace the broker you built by a real one: **Google Cloud Pub/Sub**, with the official Go library. You need no cloud account for this lesson. A stand-in runs on your laptop, and the same code later works in the cloud without a change.

## The problem it solves

Our own broker lost everything when the program ended. A managed service stores each message on several machines in different buildings, keeps it for days until someone has processed it, and grows from one message per hour to a million per second without any work from you. You pay for what you send, and the first 10 GB per month are free at the moment.

**An analogy.** You could carry your letters yourself. But the post office has buildings, cars and people who search for lost letters at night. You put a letter into the box and go home. What remains your job is to write the address correctly and to open the door when a letter arrives.

## A stand-in on your laptop

The library brings a small server for tests that behaves like the real one. Ten lines start it:

```go
// file: cmd/standin/main.go
package main

import (
	"fmt"

	"cloud.google.com/go/pubsub/v2/pstest"
)

func main() {
	srv := pstest.NewServerWithPort(8085)
	defer srv.Close()
	fmt.Println("Pub/Sub stand-in on", srv.Addr, "- stop with Ctrl+C")
	select {} // run until it is stopped
}
```

```bash
go get cloud.google.com/go/pubsub/v2
go run ./cmd/standin                          # terminal 1
export PUBSUB_EMULATOR_HOST=localhost:8085    # terminal 2: from now on, the library talks to the stand-in
```

`PUBSUB_EMULATOR_HOST` is the whole trick. If it is set, the library talks to this address without any login. If it is not, it talks to Google. Your code does not know the difference. There is also an official emulator in the `gcloud` tool, which works in the same way.

Can you trust results from a stand-in? For the logic of your program, yes: topics, copies per subscription, acks, repeated delivery, dead letters. It does not show you speed, access rights and the rare strange things of a large distributed system. So use it for development and for tests in CI, where it starts in milliseconds and needs no secret keys. Before the first release, test once in a real project in the cloud.

## Creating topic and subscription

In production, Terraform will create these things. For practice we do it in Go. The names are longer than in our own broker, because they contain the project:

```go
// file: events/setup.go
package events

import (
	"context"

	"cloud.google.com/go/pubsub/v2"
	"cloud.google.com/go/pubsub/v2/apiv1/pubsubpb"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

func ignoreExisting(err error) error {
	if status.Code(err) == codes.AlreadyExists {
		return nil
	}
	return err
}

// Setup creates a topic and its subscriptions if they do not exist yet. For development only.
func Setup(ctx context.Context, c *pubsub.Client, topic string, subs ...string) error {
	topicName := "projects/" + c.Project() + "/topics/" + topic
	_, err := c.TopicAdminClient.CreateTopic(ctx, &pubsubpb.Topic{Name: topicName})
	if err := ignoreExisting(err); err != nil {
		return err
	}
	for _, s := range subs {
		_, err := c.SubscriptionAdminClient.CreateSubscription(ctx, &pubsubpb.Subscription{
			Name:               "projects/" + c.Project() + "/subscriptions/" + s,
			Topic:              topicName,
			AckDeadlineSeconds: 20,
		})
		if err := ignoreExisting(err); err != nil {
			return err
		}
	}
	return nil
}
```

## Publishing

```go
// file: events/publish.go
package events

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"fmt"
	"time"

	"cloud.google.com/go/pubsub/v2"
)

type Event struct {
	ID      string          `json:"id"`
	Type    string          `json:"type"`
	Version int             `json:"version"`
	Time    time.Time       `json:"time"`
	Data    json.RawMessage `json:"data"`
}

type Publisher struct{ p *pubsub.Publisher }

func NewPublisher(c *pubsub.Client, topic string) *Publisher { return &Publisher{c.Publisher(topic)} }

// Publish sends one event and waits until the broker has stored it.
func (p *Publisher) Publish(ctx context.Context, typ string, data any) (string, error) {
	raw, err := json.Marshal(data)
	if err != nil {
		return "", err
	}
	e := Event{ID: rand.Text(), Type: typ, Version: 1, Time: time.Now().UTC(), Data: raw}
	body, err := json.Marshal(e)
	if err != nil {
		return "", err
	}
	res := p.p.Publish(ctx, &pubsub.Message{
		Data:       body,
		Attributes: map[string]string{"type": typ}, // readable without opening the message, used for filters
	})
	if _, err := res.Get(ctx); err != nil { // Publish returns at once; Get waits for the confirmation
		return "", fmt.Errorf("publish %s: %w", typ, err)
	}
	return e.ID, nil
}

// Stop sends what is still waiting. Call it in the graceful shutdown.
func (p *Publisher) Stop() { p.p.Stop() }
```

The most important line is `res.Get(ctx)`. `Publish` only puts the message into a small buffer inside your program, since the library collects messages and sends them in packets. Only when `Get` returns without an error does the broker have the message. If you ignore the result, a message can be lost without any trace.

For large amounts, do not wait after each single message. Send a hundred, keep the results in a slice, and then wait for all of them. That is many times faster.

Look at the envelope again. The type is there twice, once in the body and once as an **attribute**. Attributes are like the address on an envelope: everyone can read them without opening the letter. A subscription can have a filter such as `attributes.type = "order.placed"`. Messages with other types are then thrown away for this subscription before they reach your worker.

And why do we create our own `ID`, although Pub/Sub gives each message one? Because the two mean different things. If your program publishes the same event a second time after a network error, Pub/Sub sees a new message with a new id. Your own `ID` stays the same, so the receiver can notice the repetition. In the next lesson, this field will save you.

## Receiving

```go
// file: events/receive.go
package events

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"

	"cloud.google.com/go/pubsub/v2"
)

// ErrPoison marks a message that can never be processed, for example broken JSON.
var ErrPoison = errors.New("message can never be processed")

type Handler func(ctx context.Context, e Event) error

// Receive runs until ctx is cancelled and then waits for the running handlers.
func Receive(ctx context.Context, c *pubsub.Client, subscription string, parallel int, h Handler) error {
	sub := c.Subscriber(subscription)
	sub.ReceiveSettings.MaxOutstandingMessages = parallel // the size of our worker pool
	return sub.Receive(ctx, func(ctx context.Context, m *pubsub.Message) {
		var e Event
		if err := json.Unmarshal(m.Data, &e); err != nil {
			slog.Error("unreadable message dropped", "message", m.ID, "err", err)
			m.Ack() // coming back would not make it readable
			return
		}
		switch err := h(ctx, e); {
		case err == nil:
			m.Ack() // done: the broker may delete it
		case errors.Is(err, ErrPoison):
			slog.Error("impossible event dropped", "event", e.ID, "err", err)
			m.Ack()
		default:
			slog.Warn("will be delivered again", "event", e.ID, "err", err)
			m.Nack() // not done: please again
		}
	})
}
```

`Receive` calls your function for many messages at the same time, each in its own goroutine. `MaxOutstandingMessages` limits that. The default is 1,000, which is far too much if each message opens a database connection. Set it as you learned in the lesson on worker pools.

**Ack** and **Nack** are the heart of it. The broker keeps a message until it gets an ack. If the worker crashes, no ack comes. After the *ack deadline*, the broker gives the message to another worker. The library extends the deadline by itself while your function is running.

So ack *after* the work and never before. If you ack first and then crash, the message is gone and the work was not done.

## The complete example

```go
// file: main.go
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"slices"
	"sync"
	"time"

	"cloud.google.com/go/pubsub/v2"
	"example.com/orders/events"
)

type OrderPlaced struct {
	OrderID int    `json:"order_id"`
	Item    string `json:"item"`
}

func main() {
	ctx := context.Background()
	c, err := pubsub.NewClient(ctx, "demo")
	if err != nil {
		log.Fatal(err)
	}
	defer c.Close()
	if err := events.Setup(ctx, c, "orders", "mail", "warehouse"); err != nil {
		log.Fatal(err)
	}

	var mu sync.Mutex
	var out []string
	worker := func(name string) events.Handler {
		return func(ctx context.Context, e events.Event) error {
			var o OrderPlaced
			if err := json.Unmarshal(e.Data, &o); err != nil {
				return fmt.Errorf("%w: %v", events.ErrPoison, err)
			}
			mu.Lock()
			defer mu.Unlock()
			out = append(out, fmt.Sprintf("%-10s order %d: %s", name, o.OrderID, o.Item))
			return nil
		}
	}

	rctx, stop := context.WithCancel(ctx)
	var wg sync.WaitGroup
	for _, name := range []string{"mail", "warehouse"} {
		wg.Go(func() {
			if err := events.Receive(rctx, c, name, 10, worker(name)); err != nil {
				log.Println(name, err)
			}
		})
	}

	p := events.NewPublisher(c, "orders")
	for i, item := range []string{"book", "lamp", "pen"} {
		if _, err := p.Publish(ctx, "order.placed", OrderPlaced{i + 1, item}); err != nil {
			log.Fatal(err)
		}
	}
	p.Stop()

	time.Sleep(time.Second) // a real service runs until SIGTERM
	stop()
	wg.Wait() // Receive returns when all running handlers have finished
	slices.Sort(out)
	for _, l := range out {
		fmt.Println(l)
	}
}
```

```bash
go run .
```

```text
mail       order 1: book
mail       order 2: lamp
mail       order 3: pen
warehouse  order 1: book
warehouse  order 2: lamp
warehouse  order 3: pen
```

Exactly the behaviour of your own broker, but now between any number of programs on any number of machines.

Try to break it. Stop the program with Ctrl+C before the second of waiting is over. Start it again: the messages that were not finished arrive now. Change the name of a subscription and see that the new one only gets messages that were published *after* it was created. A subscription is like a newspaper subscription in this respect: you do not get the issues of last year. So in production, the subscriptions must exist *before* the first event is sent, and that is one good reason to create them with Terraform.

## In your service

Two things from the lesson on shutdown fit perfectly here. `Receive` takes a context. Pass the one from `signal.NotifyContext`. When Kubernetes sends SIGTERM, `Receive` takes no new messages, waits for the running ones, and returns. Then close the database. A worker therefore needs only a few lines more than an API:

```go
// env: docs
ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
defer stop()
err := events.Receive(ctx, client, cfg.Subscription, cfg.Workers, handler) // blocks until SIGTERM
```

Build API and worker as two small programs in one repository: `cmd/api` and `cmd/worker`. They share the packages for the database and the events, but they can be started, scaled and released separately. When a thousand mails are waiting, you start five more workers and not five more APIs.

## Push or pull?

Our workers *pull*: they fetch messages themselves. Pub/Sub can also *push*, which means it calls an HTTPS address of your service for each message. A status 2xx counts as the ack. Push is practical for platforms such as Cloud Run that sleep when nothing happens. On Kubernetes, pull is the usual way, since your service then needs no address on the internet, and it decides itself how much it can take.

## What does it cost, and what is the limit?

You pay for the amount of data, both when publishing and for each subscription that receives it. Every request counts as at least 1 KB, which is one more reason why the library sends messages in packets. A million small messages are a few GB at most, so they cost next to nothing. Look at the current price list before you plan, since prices change. A single message may have at most 10 MB. If you ever get close to that, you are using the wrong tool: put the file into object storage and send only its address.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| The result of `Publish` is ignored | `Get(ctx)` tells you whether it was stored |
| Ack at the beginning | Ack after the work |
| `os.Exit` without `Stop` | Messages in the buffer are lost |
| Broken messages get a Nack | They come back for ever; ack them and log, or use a dead letter topic |
| A new client for every message | One client for the whole program |

## Exercises

1. Start the example twice at the same time in two terminals. How are the messages divided, and why?
2. Publish 200 messages without waiting for each one, and check all results at the end.
3. Why does `Receive` drop an unreadable message instead of sending a Nack?

<details><summary>Solution to exercise 1</summary>

Both programs use the same subscriptions `mail` and `warehouse`, so they share the messages. Together they show each order once per subscription, and which program gets which one is chance. With an own subscription for the second program, it would get a complete copy.
</details>

<details><summary>Solution to exercise 2</summary>

```go
// env: local
package main

import (
	"context"
	"fmt"
	"log"

	"cloud.google.com/go/pubsub/v2"
	"cloud.google.com/go/pubsub/v2/apiv1/pubsubpb"
)

func main() {
	ctx := context.Background()
	c, err := pubsub.NewClient(ctx, "demo")
	if err != nil {
		log.Fatal(err)
	}
	defer c.Close()
	c.TopicAdminClient.CreateTopic(ctx, &pubsubpb.Topic{Name: "projects/demo/topics/bulk"})

	p := c.Publisher("bulk")
	var results []*pubsub.PublishResult
	for i := range 200 {
		results = append(results, p.Publish(ctx, &pubsub.Message{Data: fmt.Appendf(nil, "message %d", i)}))
	}
	failed := 0
	for _, r := range results {
		if _, err := r.Get(ctx); err != nil {
			failed++
		}
	}
	fmt.Println(len(results), "sent,", failed, "failed")
}
```
</details>

<details><summary>Solution to exercise 3</summary>

A Nack means "please deliver again". The message would come back at once, be unreadable again, and so on, thousands of times per hour. Such a message is called a **poison message**. Dropping it with a log line is the simplest answer. A better one is a dead letter topic, where it is kept for a person to look at. That is part of the next lesson.
</details>

```questions
[B] What do Ack and Nack mean?
Ack: the message is processed and may be deleted. Nack: it was not processed and should be delivered again.
[B] When do you send the Ack?
After the work is completely done, so that nothing is lost if the worker crashes in between.
[B] What is the ack deadline?
The time a worker has before the broker assumes that it failed and gives the message to another one.
[I] Why must you check the result of Publish?
The call only puts the message into a local buffer. Only the result tells you whether the broker has stored it.
[I] What does MaxOutstandingMessages control?
How many messages one program processes at the same time, which protects memory, the database and other services.
[I] What is the difference between push and pull delivery?
With pull, workers fetch messages and control the speed. With push, the broker calls an HTTPS address for each message.
[A] How do you publish at a high rate without losing messages?
Send asynchronously in batches, collect the results and check them, limit the buffer with flow control, call Stop at shutdown, and store events first in the database if they must never be lost.
[A] A worker holds messages for 15 minutes each. What can go wrong?
Lease extension has a maximum, a crash repeats 15 minutes of work, and a release waits that long. Split the work into steps, store progress, or let the message only start a job whose state is in the database.
```

```quiz
[
  {"q": "A worker crashes before the ack. What happens to the message?", "options": ["It is lost", "It is delivered again", "It returns to the publisher"], "answer": 1, "why": "The broker deletes only after an ack."},
  {"q": "What changes in the code between laptop and cloud?", "options": ["Everything", "Only an environment variable", "The library"], "answer": 1, "why": "PUBSUB_EMULATOR_HOST decides where the library connects."},
  {"q": "Default for messages at the same time is 1,000. Your database pool has 10. What do you do?", "options": ["Set a lower limit", "Nothing", "Use more topics"], "answer": 0, "why": "Otherwise 990 handlers wait for a connection."}
]
```
