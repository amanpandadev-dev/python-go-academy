You know the parts now: APIs, databases, caches, pub/sub, Kubernetes, Terraform. Designing a system means choosing the *few* that a task really needs, and being able to say why. This lesson gives you a method, the numbers you should know, and two complete designs, a small one and a larger one.

## The problem it solves

There are two classic ways to fail. The first: one program without any limits, which falls over at the first success. The second is just as frequent today: fourteen services, Kafka and three databases for a shop with 200 orders a day. The team spends its time with the machinery and not with the shop. Good design lies between these two, and arithmetic shows you where.

**An analogy.** For a bicycle you need no motorway bridge, and for lorries no wooden plank. An engineer first asks: how many cross every day, how heavy are they, and what happens if it breaks? Only then does she choose the material.

## Five questions before you draw

1. **What must it do?** Three sentences. What is explicitly *not* part of it?
2. **How much?** Requests per second at peak, size of the data after three years.
3. **How fast, how safe?** What does the user notice? What is worse: slow, or wrong?
4. **What must never happen?** Paying twice, losing an order, showing the data of others.
5. **Who will run it?** Three people cannot look after twelve systems.

## Numbers to remember

| What | About |
| --- | --- |
| One simple Go service, one core | several thousand small requests per second |
| PostgreSQL on a normal machine | several thousand simple transactions per second |
| Redis | 100,000 operations per second |
| Reading by index | below 1 ms, plus the way through the network |
| Network within a region | 0.5 to 2 ms |
| India to Europe and back | 120 to 180 ms |
| 1 million per day | 12 per second on average |

They are orders of magnitude. Measure your own. But they show at once when something is absurd.

```go
package main

import "fmt"

func main() {
	const day = 86_400.0
	users, ordersPerUser := 2_000_000.0, 0.05
	orders := users * ordersPerUser
	avg := orders / day
	peak := avg * 10 // a sale
	fmt.Printf("orders:  %.0f per day, %.1f per second, %.0f at the peak\n", orders, avg, peak)

	reads := peak * 100 // people look a hundred times before they buy
	fmt.Printf("reads:   %.0f per second at the peak\n", reads)

	bytesPerOrder := 2_000.0
	fmt.Printf("storage: %.0f GB after three years\n", orders*365*3*bytesPerOrder/1e9)

	events := peak * 5 // five consumers
	fmt.Printf("events:  %.0f deliveries per second at the peak\n", events)
}
```

```text
orders:  100000 per day, 1.2 per second, 12 at the peak
reads:   1157 per second at the peak
storage: 219 GB after three years
events:  58 deliveries per second at the peak
```

What do we learn? Two million users sound enormous. But the orders are a joke for a single PostgreSQL, even during a sale. Only the *reads* need attention, and a cache solves that. The whole history fits on a USB stick. Anyone who proposes a distributed database here has not done this calculation.

## Design 1: start small

```tree
browser -> load balancer -> shop (Go, 3 copies) -> PostgreSQL (one, with a standby)
                               |                       |
                               +-> Redis (cache)       +-> outbox -> Pub/Sub -> worker (mail, invoice)
```

**One** program for everything that belongs together, with clean modules: `catalog`, `orders`, `payments`. **One** database. A cache for the catalogue. Slow and unreliable things such as mail go through the outbox and Pub/Sub. This design carries you much further than most companies ever get. And it can be explained in two minutes to anybody who joins the team.

Why is the worker a program of its own? Because it has another rhythm: it scales with the queue, may go to zero, and a fault in it must not slow down the shop. That is a real reason. "Microservices are modern" is none.

## Design 2: when it grows

After two years, there are three teams. The search is slow, the payment needs special security checks, and the releases get in each other's way. *Now* you cut, and you cut where it hurts:

```tree
                    +-> catalog service -> PostgreSQL -> events -> search index
browser -> gateway -+-> order service   -> PostgreSQL -> outbox -> topic "orders"
                    +-> payment service -> PostgreSQL <- topic "orders"
                                                              |
                                            workers: mail, invoice, warehouse, statistics
```

The rules for a good cut:

- **Along the business**, not along the technology. "Payment" is a service. "The database access" is not.
- **Each service owns its data.** Nobody else reads its tables. Whoever does so has two services that can never again be changed separately.
- **Between services, prefer events.** A chain of five direct calls is only as reliable as all five together:

```go
package main

import (
	"fmt"
	"math"
)

func main() {
	for _, n := range []int{1, 3, 5, 10} {
		all := math.Pow(0.999, float64(n))
		fmt.Printf("%2d services in a row, each 99.9 %% available: %.2f %%, that is %.1f hours of failure per month\n", n, all*100, (1-all)*30*24)
	}
}
```

```text
 1 services in a row, each 99.9 % available: 99.90 %, that is 0.7 hours of failure per month
 3 services in a row, each 99.9 % available: 99.70 %, that is 2.2 hours of failure per month
 5 services in a row, each 99.9 % available: 99.50 %, that is 3.6 hours of failure per month
10 services in a row, each 99.9 % available: 99.00 %, that is 7.2 hours of failure per month
```

With events, the order is accepted even if the mail, the invoice and the statistics are all standing still.

## Reading and writing apart

Often the form in which you *store* does not fit the question that you *ask*. The order service stores orders cleanly in five tables. The page "my orders" wants everything in one piece, for thousands of people at the same time. The answer: a worker listens to the events and keeps a finished **view**, in a table of its own or in a search index. This is called **CQRS**. The view is a second old, but it answers in a millisecond.

The same idea keeps the search index of the catalogue up to date. And if the view is ever wrong, delete it and build it again from the source. So never treat a view as the truth.

## Plan for failure

Walk along your drawing and ask at every arrow: *what if this is slow, or gone?*

| Fails | Without a plan | With a plan |
| --- | --- | --- |
| Redis | Everything is slow, or errors | Ask the database, with a limit for requests |
| Mail provider | Orders fail | Queue grows, mails arrive later |
| Payment provider | Customers pay twice | Idempotency key, status "being checked" |
| Database | Everything stands still | Standby takes over in a minute; the catalogue comes from the cache |
| A whole region | Everything is gone | Backup in a second region. How old may it be? How long may the restart take? |

The last two questions have names. **RPO** says how much data you may lose. **RTO** says how long it may take until everything runs again. Ask the business for both numbers *before* you build. "Zero and zero" is possible and costs many times more. And a backup that you have never restored is not a backup. It is a hope.

## Security in the drawing

Mark in your drawing where strangers get in, and where secrets lie. At each border: who checks the identity, who checks the right? Personal data deserves an arrow of its own: where does it go, how long does it stay, how is it deleted on request? If five services keep copies of an address, "please delete my data" becomes a project.

## Writing it down

A design that exists only in a meeting is forgotten after a month. Write one page:

1. The problem, and what is not part of it.
2. The numbers.
3. The drawing.
4. **Decisions with reasons**, and what you rejected and why.
5. What can fail, and how you will notice.
6. Open questions.

The fourth point is worth the most. In a year, someone will ask: "Why did they not use Kafka?" If the answer is written there, they do not have to make the same mistakes again. Many teams write such a note, an **ADR** (*architecture decision record*), for each larger decision, as a small file in Git.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Services from the first day | One program with clear modules |
| Shared database of several services | Each one its own, exchange by events |
| "What if we have a billion users?" | Calculate with the numbers of the next two years |
| Technology first, problem later | The five questions |
| No plan for failure | Ask at every arrow |

## Exercises

1. A service for short links: 50 million new links per month, each is opened 100 times on average. Calculate reads and writes per second, and name the most important part of the design.
2. Your colleague wants a direct call from the order service to the statistics service. What do you say?
3. Which of these belong into one service: basket, order, product description, stock, reviews?

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

func main() {
	month := 30.0 * 86_400
	writes := 50e6 / month
	fmt.Printf("%.0f writes and %.0f reads per second on average\n", writes, writes*100)
}
```

It is a reading problem. So: a very simple table with the short code as the key, and a cache in front of it, since a few links are opened by very many people. The links never change, so the cache is never wrong. This is the friendliest case there is. Counting the clicks goes through events, so that it does not slow down the redirect.
</details>

<details><summary>Solution to exercise 2</summary>

Ask: must the order wait for the statistics? No. So an event. With a direct call, each fault of the statistics would become a fault of the shop, and the order service would have to know a system that is none of its business. The event `order.placed` exists already. The statistics team only needs a subscription.
</details>

<details><summary>Solution to exercise 3</summary>

There is no single right answer, but there are good reasons. Product descriptions and reviews are read very often and changed rarely, and a small delay does not matter. Orders and stock must fit together exactly, so they stay in one service with one transaction, as long as possible. The basket belongs to the order, or is a small part of its own, because losing it is annoying but no disaster. The guiding question is always: *what must change together in one transaction?*
</details>

```questions
[B] What is a modular monolith?
One program with clearly separated modules inside. It is simple to run and can be divided into services later.
[B] What do RPO and RTO mean?
RPO: how much data may be lost at most. RTO: how long the recovery may take at most.
[B] Why should each service own its data?
If others read its tables directly, it can no longer change them, and the services are tied together in a hidden way.
[I] Where do you cut a system into services?
Along business areas that belong to different teams or have different needs for load, security or releases, and not along technical layers.
[I] What happens to availability with chains of direct calls?
The probabilities multiply, so every further service lowers the availability of the whole.
[I] What is CQRS?
Separating the model for writing from one or more views for reading, which are kept up to date by events.
[A] How do you take a service out of a monolith without a big bang?
First separate the module and its tables inside the program, publish its events through an outbox, build the new service beside it, send a part of the traffic to it, compare, switch, and then remove the old code.
[A] How do you design a payment so that nobody pays twice?
One key per payment intention, stored with a unique constraint before calling the provider and sent along. States for started, confirmed, failed and unknown, a regular comparison with the provider for unknown ones, and events only after confirmation.
```

```quiz
[
  {"q": "200 orders per day. What do you recommend?", "options": ["Kafka and ten services", "One program and one database", "A distributed database"], "answer": 1, "why": "Calculate first."},
  {"q": "Two services read the same table. What is the problem?", "options": ["It is too slow", "Neither can change the table alone any more", "It is not allowed in Go"], "answer": 1, "why": "A hidden connection is the worst one."},
  {"q": "A backup has never been restored. What is it worth?", "options": ["Everything", "Nothing certain"], "answer": 1, "why": "Only a tested restore proves that it works."}
]
```
