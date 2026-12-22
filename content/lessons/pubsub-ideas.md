When a customer orders, five things should happen: reduce the stock, send a mail, write an invoice, inform the warehouse, update the statistics. If the order service calls all five one after the other, it is slow, and it fails whenever one of them fails. **Pub/sub** (*publish and subscribe*) turns this around. The order service only announces "an order was placed". Who listens is none of its business.

This part of the course is the backbone of everything that follows. You build a small broker by hand here, then use a real one, make it reliable, and finally run it on Kubernetes with Terraform.

## The problem it solves

Look at the direct way:

```go
// env: docs
func placeOrder(o Order) error {
	save(o)
	if err := mail.Send(o); err != nil { // the mail server is down: is the order invalid now?
		return err
	}
	if err := warehouse.Notify(o); err != nil { // the mail was already sent...
		return err
	}
	return statistics.Add(o) // takes 3 seconds on Mondays
}
```

The order service must know all partners, wait for all of them, and decide what to do about every single failure. If the marketing team wants to know about orders as well, *you* have to change and release *your* service. This is called **tight coupling**.

**An analogy.** Think of a village with a notice board. The baker does not run from house to house to tell everybody that there is fresh bread. He pins a note to the board. Whoever is interested reads it, now or in an hour. If a new family moves in, the baker does not even know about them. The board is the **broker**, the note is a **message**, and the headline "Bakery" is the **topic**.

## The words

| Word | Meaning |
| --- | --- |
| **Event** | Something that has happened: `order.placed` |
| **Topic** | The channel for one kind of event |
| **Publisher** | Sends messages to a topic |
| **Subscription** | A queue of its own for one group of readers |
| **Subscriber, worker** | A program that reads from a subscription |
| **Ack** | "I am done, you can delete it" |

The most important word is **subscription**. The topic copies each message into *every* subscription. So mail and warehouse each get all orders. Within *one* subscription, several workers share the messages. Each message goes to one of them. These two rules give you both abilities:

```tree
                              +-> subscription "mail"      -> worker 1, worker 2      (share the work)
order service -> topic orders +
                              +-> subscription "warehouse" -> worker 3                (gets everything too)
```

## Build a broker

A small broker needs about fifty lines. It really helps to have written one, because afterwards no term in the real systems is a mystery:

```go
package main

import (
	"fmt"
	"slices"
	"sync"
	"time"
)

type Message struct {
	ID      int
	Data    string
	Attempt int
}

type subscription struct{ queue chan Message }

type Broker struct {
	mu     sync.RWMutex
	topics map[string]map[string]*subscription
	lastID int
}

func NewBroker() *Broker { return &Broker{topics: map[string]map[string]*subscription{}} }

func (b *Broker) Subscribe(topic, name string) *subscription {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.topics[topic] == nil {
		b.topics[topic] = map[string]*subscription{}
	}
	if b.topics[topic][name] == nil {
		b.topics[topic][name] = &subscription{queue: make(chan Message, 100)}
	}
	return b.topics[topic][name] // the same name gets the same queue: the workers share it
}

func (b *Broker) Publish(topic, data string) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.lastID++
	for _, s := range b.topics[topic] { // a copy for every subscription
		s.queue <- Message{ID: b.lastID, Data: data, Attempt: 1}
	}
}

// Receive calls work for each message. If work returns an error, the message comes back, up to 3 times.
func (s *subscription) Receive(work func(Message) error) {
	for m := range s.queue {
		if err := work(m); err != nil && m.Attempt < 3 {
			m.Attempt++
			s.queue <- m
		}
	}
}

func main() {
	b := NewBroker()
	var mu sync.Mutex
	var log []string
	note := func(format string, a ...any) { mu.Lock(); log = append(log, fmt.Sprintf(format, a...)); mu.Unlock() }

	mail, stock := b.Subscribe("orders", "mail"), b.Subscribe("orders", "warehouse")
	for range 2 { // two mail workers share one subscription
		go mail.Receive(func(m Message) error {
			if m.Data == "lamp" && m.Attempt == 1 {
				note("mail       %d %s: mail server busy, again later", m.ID, m.Data)
				return fmt.Errorf("busy")
			}
			note("mail       %d %s: sent (attempt %d)", m.ID, m.Data, m.Attempt)
			return nil
		})
	}
	go stock.Receive(func(m Message) error { note("warehouse  %d %s: packed", m.ID, m.Data); return nil })

	for _, item := range []string{"book", "lamp", "pen"} {
		b.Publish("orders", item)
	}
	time.Sleep(100 * time.Millisecond)
	mu.Lock()
	slices.Sort(log)
	for _, l := range log {
		fmt.Println(l)
	}
}
```

```text
mail       1 book: sent (attempt 1)
mail       2 lamp: mail server busy, again later
mail       2 lamp: sent (attempt 2)
mail       3 pen: sent (attempt 1)
warehouse  1 book: packed
warehouse  2 lamp: packed
warehouse  3 pen: packed
```

Read the output. All three orders appear in *mail* and in *warehouse*: each subscription got its own copy. The two mail workers shared the three mails, and no mail was sent twice. The mail for the lamp failed once and came again, without the order service or the warehouse noticing anything. That is **loose coupling**, on your own screen.

What does our broker lack? The messages are in memory and disappear with the program. If a worker dies in the middle of a message, that message is lost, since it was already taken out of the queue. Real brokers write messages to disk, usually on several machines, and delete one only after the **ack**.

## Events and commands

Two kinds of messages look alike and are different in meaning:

- An **event** tells what *has happened*: `order.placed`, `payment.failed`. The past tense is on purpose. The sender does not care who reacts, and there can be zero or ten readers.
- A **command** asks for something: `send.invoice`. Exactly one receiver should do it.

Prefer events. "Order placed" can be used by programs that nobody has thought of today. With the command "send mail to customer", the order service is again deciding what others have to do.

What belongs into an event? Enough that most readers do not have to ask back, and not more than is good for you. An envelope with the same fields for all events helps a lot:

```go
package main

import (
	"encoding/json"
	"fmt"
	"time"
)

type Event struct {
	ID      string          `json:"id"`      // unique, to recognise repeated messages
	Type    string          `json:"type"`    // what has happened
	Version int             `json:"version"` // of the format of data
	Time    time.Time       `json:"time"`
	Data    json.RawMessage `json:"data"` // depends on the type
}

type OrderPlaced struct {
	OrderID int    `json:"order_id"`
	Item    string `json:"item"`
	Amount  int    `json:"amount"`
}

func main() {
	data, _ := json.Marshal(OrderPlaced{42, "book", 2})
	raw, _ := json.Marshal(Event{"evt-7f3a", "order.placed", 1, time.Date(2026, 12, 23, 10, 0, 0, 0, time.UTC), data})
	fmt.Println(string(raw))

	var e Event
	json.Unmarshal(raw, &e)
	if e.Type == "order.placed" { // look at the envelope first, then open the right content
		var o OrderPlaced
		json.Unmarshal(e.Data, &o)
		fmt.Println("order", o.OrderID, "needs", o.Amount, "x", o.Item)
	}
}
```

```text
{"id":"evt-7f3a","type":"order.placed","version":1,"time":"2026-12-23T10:00:00Z","data":{"order_id":42,"item":"book","amount":2}}
order 42 needs 2 x book
```

Other teams will depend on this format, like on an API. So the same rule applies: add new fields whenever you like, but never rename or remove one. If you must, publish a version 2 next to it for a while.

Do not put secrets or more personal data than necessary into events. They are copied to many places, and it is hard to get them back.

## The price

Pub/sub is not free of charge, and honest engineers name the price:

- **Things happen a little later.** Right after the order, the statistics still show the old number. This is **eventual consistency**: everything will be right, but not at the same moment. If your page shows "order confirmed" and the list of orders is still empty, people get nervous. So show the state clearly: "is being processed".
- **Finding faults is harder.** There is no longer one call stack. Give every message the trace id of the request, as you learned in the last lesson.
- **Messages can come twice** or in another order. You need code for that, and you will write it in two lessons.
- **One more system** that must run, be watched and be paid.

So do not use it for everything. If the customer needs the answer *now*, such as the price or "is this name free?", a direct call is right. A good test question is: *must the sender know the result before it can continue?* If yes, call directly. If no, publish an event.

## Which broker?

| System | Strong when |
| --- | --- |
| **Google Cloud Pub/Sub** | You do not want to run anything yourself; grows without your help |
| **Amazon SNS + SQS, Azure Service Bus** | The same idea in the other clouds |
| **NATS** | Small, very fast, easy to run on your own |
| **RabbitMQ** | Complicated routing, classic work queues |
| **Kafka** | Huge streams that are stored and read again later |

**Kafka** deserves a word, because everybody asks. It is not a queue but a *log*. Messages stay for days, and every group of readers remembers how far it has read. So you can go back and read last week again. For that, you accept more work and more to learn.

We use Google Cloud Pub/Sub in this course. The ideas are the same everywhere, there is nothing to install, and Google provides a stand-in for your laptop, so you can practise without an account.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Two services use the same subscription | Each gets only half of the messages. One subscription per service |
| Commands disguised as events | Name what has happened |
| Pub/sub for questions that need an answer | A direct call |
| Huge messages with pictures | Put the file into object storage and send the address |

The first one happens to everybody once. The warehouse gets only every second order, and nobody understands why. Now you know.

## Exercises

1. The marketing team wants a coupon for every tenth order. What must be changed in the order service?
2. In our broker, `Publish` blocks when a queue is full. Whom does this hurt, and what do real brokers do?
3. Add a filter to `Subscribe`, so that a subscription only gets messages that contain a certain word.

<details><summary>Solution to exercise 1</summary>

Nothing. Marketing creates its own subscription on the topic `orders` and counts for itself. That is the whole point of pub/sub: new readers cost the publisher nothing.
</details>

<details><summary>Solution to exercise 2</summary>

One slow reader stops the publisher, and with it all the other readers. That is coupling again, through the back door. Real brokers store the messages on disk. The queue of the slow reader gets longer and longer, and nobody else notices. You then watch the length of the queue, or the age of its oldest message, and start more workers.
</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import (
	"fmt"
	"strings"
)

type subscription struct {
	queue  chan string
	filter string
}

func publish(subs []*subscription, data string) {
	for _, s := range subs {
		if s.filter == "" || strings.Contains(data, s.filter) {
			s.queue <- data
		}
	}
}

func main() {
	all, books := &subscription{make(chan string, 9), ""}, &subscription{make(chan string, 9), "book"}
	for _, d := range []string{"book", "lamp", "notebook"} {
		publish([]*subscription{all, books}, d)
	}
	fmt.Println(len(all.queue), len(books.queue))
}
```

Google Pub/Sub can filter as well, by the attributes of a message. The messages that do not fit never reach your worker.
</details>

```questions
[B] What is the difference between a topic and a subscription?
A topic receives messages. Each subscription of it gets a copy of every message and is read by one group of workers.
[B] What happens if two workers read from the same subscription?
They share the messages: each message is processed by one of them.
[B] What does loose coupling mean?
The sender does not know who processes its messages, and works even if a receiver is slow or not running.
[I] What is the difference between an event and a command?
An event says that something has happened and can have any number of readers. A command asks one receiver to do something.
[I] What is eventual consistency?
After a change, different systems show different states for a short time, but reach the same state when all messages are processed.
[I] When is a direct call better than a message?
When the sender needs the result to continue, for example a price, a permission or a check.
[A] How do you change the format of an event that many teams use?
Add optional fields only. For a breaking change, publish the new version in parallel with a version number, find out who still reads the old one, and remove it after an agreed time. Checks against a schema protect against accidents.
[A] Queue or log: when do you choose Kafka over a classic broker?
When several consumers read the same stream at their own pace, when messages must be read again after days, or when order per key and very high throughput matter. For work distribution with acks per message, a queue is simpler.
```

```quiz
[
  {"q": "Mail and warehouse both need every order. What do they need?", "options": ["One shared subscription", "One subscription each", "One topic each"], "answer": 1, "why": "Each subscription gets its own copy."},
  {"q": "Which name fits an event?", "options": ["sendMail", "order.placed", "doInvoice"], "answer": 1, "why": "An event tells what has happened."},
  {"q": "A new team wants to read the orders. What changes in the publisher?", "options": ["Nothing", "One more call", "A new release"], "answer": 0, "why": "It only creates a new subscription."}
]
```
