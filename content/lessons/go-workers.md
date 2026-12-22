Goroutines are so cheap that beginners start one for everything. That works until 50,000 uploads arrive and the program needs 20 GB of memory. In production, the question is not "how do I do things at the same time?" but "**how do I limit it?**". This lesson gives you the three patterns that you will use again and again.

## The problem it solves

For each order, you must create an invoice, and each one takes half a second. One after the other, 1,000 invoices take eight minutes. With 1,000 goroutines at once, the invoice server collapses, or your memory is full. The right answer lies in between: ten at a time.

**An analogy.** A supermarket does not open one checkout per customer. It opens six, and people queue. If the queue gets too long, a sign at the entrance says "please come back later". The six checkouts are the **workers**, the queue is a **channel**, and the sign is **backpressure**.

## Pattern 1: a worker pool

A fixed number of goroutines take jobs from a channel until it is closed:

```go
package main

import (
	"fmt"
	"sync"
	"time"
)

type Result struct {
	Order   int
	Invoice string
}

func invoice(order int) Result {
	time.Sleep(20 * time.Millisecond) // slow work
	return Result{order, fmt.Sprintf("INV-%04d", order)}
}

func process(orders []int, workers int) []Result {
	jobs, results := make(chan int), make(chan Result)
	var wg sync.WaitGroup
	for range workers {
		wg.Go(func() {
			for o := range jobs { // ends when jobs is closed and empty
				results <- invoice(o)
			}
		})
	}
	go func() {
		for _, o := range orders {
			jobs <- o
		}
		close(jobs) // no more work
		wg.Wait()
		close(results) // no more results
	}()
	var out []Result
	for r := range results {
		out = append(out, r)
	}
	return out
}

func main() {
	orders := make([]int, 40)
	for i := range orders {
		orders[i] = i + 1
	}
	for _, workers := range []int{1, 10} {
		start := time.Now()
		n := len(process(orders, workers))
		fmt.Printf("%2d workers: %d invoices in about %d ms\n", workers, n, time.Since(start).Round(100*time.Millisecond).Milliseconds())
	}
}
```

```text
 1 workers: 40 invoices in about 800 ms
10 workers: 40 invoices in about 100 ms
```

Follow the closing of the channels, because this is where most mistakes happen. **The one who sends closes.** The goroutine that fills `jobs` closes it. Then the workers finish, `wg.Wait()` returns, and only then is `results` closed, since nobody will send any more. If you closed `results` earlier, a worker would panic with "send on closed channel".

The results arrive in any order. If the order matters, put the position into the result, or write directly into a slice at a fixed index, as in the next example.

Ten workers were not exactly ten times as fast on your screen, perhaps. Starting goroutines and handing over jobs takes a little time as well. With 20 milliseconds per job, nobody notices this. With jobs that take one microsecond, the handing over would cost more than the work, and a simple loop would win. So measure before you add workers. Parallel code is harder to read, and it must earn that price.

The two channels here have no buffer. A worker that has finished must wait until somebody takes its result. This is fine, because the main function reads them all the time. A buffer would hide small differences in speed, but it would not make anything faster in the long run: the slowest station decides the speed of the whole line.

## Pattern 2: errgroup, when something can fail

Real work fails. Then you usually want to stop the rest and return the first error. The package `errgroup` does this, and it can also limit the number at the same time:

```go
// env: local
package main

import (
	"context"
	"errors"
	"fmt"
	"time"

	"golang.org/x/sync/errgroup"
)

func price(ctx context.Context, item string) (int, error) {
	select {
	case <-time.After(30 * time.Millisecond): // a call to another service
	case <-ctx.Done():
		return 0, ctx.Err() // somebody else failed: stop at once
	}
	if item == "unknown" {
		return 0, errors.New("no price for " + item)
	}
	return len(item) * 10, nil
}

func prices(ctx context.Context, items []string) ([]int, error) {
	out := make([]int, len(items))
	g, ctx := errgroup.WithContext(ctx)
	g.SetLimit(4) // at most 4 calls at the same time
	for i, item := range items {
		g.Go(func() error {
			p, err := price(ctx, item)
			out[i] = p // every goroutine writes only its own place, so no mutex is needed
			return err
		})
	}
	return out, g.Wait() // waits for all, returns the first error
}

func main() {
	fmt.Println(prices(context.Background(), []string{"pen", "book", "chair"}))
	_, err := prices(context.Background(), []string{"pen", "unknown", "chair"})
	fmt.Println("error:", err)
}
```

```text
[30 40 50] <nil>
error: no price for unknown
```

This is the pattern that you will need most often: *ask five services at the same time, and give up if one fails*. If one failure should not stop the others, use a plain `errgroup.Group` without the context, and store the errors next to the results.

## Pattern 3: a queue with an end

A web handler wants to hand over work and answer at once. A buffered channel is a small queue inside the program. The important part is what happens when it is **full**:

```go
package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"sync"
	"time"
)

var ErrBusy = errors.New("queue is full, please try again later")

type Queue struct {
	jobs chan func(context.Context) error
	wg   sync.WaitGroup
}

func NewQueue(workers, size int) *Queue {
	q := &Queue{jobs: make(chan func(context.Context) error, size)}
	for range workers {
		q.wg.Go(func() {
			for job := range q.jobs {
				run(job)
			}
		})
	}
	return q
}

func run(job func(context.Context) error) {
	defer func() {
		if p := recover(); p != nil { // a panic here would end the whole program
			slog.Error("job panicked", "value", p)
		}
	}()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := job(ctx); err != nil {
		slog.Error("job failed", "err", err)
	}
}

// Add never waits. A full queue is told to the caller.
func (q *Queue) Add(job func(context.Context) error) error {
	select {
	case q.jobs <- job:
		return nil
	default:
		return ErrBusy
	}
}

// Close finishes everything that is already in the queue.
func (q *Queue) Close() { close(q.jobs); q.wg.Wait() }

func main() {
	q := NewQueue(2, 3)
	var mu sync.Mutex
	done, refused := 0, 0
	for range 10 {
		err := q.Add(func(context.Context) error {
			time.Sleep(50 * time.Millisecond)
			mu.Lock()
			defer mu.Unlock()
			done++
			return nil
		})
		if errors.Is(err, ErrBusy) {
			refused++
		}
	}
	q.Close()
	fmt.Println("all accounted for:", done+refused == 10, "| some refused:", refused > 0)
}
```

```text
all accounted for: true | some refused: true
```

A handler turns `ErrBusy` into the status `503 Service Unavailable` with the header `Retry-After: 5`. That feels like failure. But compare the alternatives. Without a limit, the queue grows until the memory is full, and then *all* jobs are lost. With a waiting `Add`, all handlers hang, and the whole site stands still. **Refusing early and clearly is the friendly way to be overloaded.**

This queue has one great weakness: it lives in memory. If the program ends, the waiting jobs are gone. For a cleared cache that is fine. For an invoice it is not. That is exactly why we will soon move the queue out of the program, into a pub/sub system.

## How many workers?

- The work **calculates** (images, encryption): about as many as processor cores. More only gets in each other's way. `runtime.GOMAXPROCS(0)` tells you the number, and since Go 1.25 it respects the CPU limit of a container.
- The work **waits** (network, disk): many more are possible. The limit is then what the *other side* can take. Ask the owner of that service, or measure: raise the number until the answers get slower, and go back one step.

A real story, in many variants: a team raised the number of workers from 10 to 200, because the queue was long. The work was a query to the database, and the database could do about 20 at a time. The other 180 waited inside the database, with open connections and open transactions. Everything got slower, including the shop itself, which used the same database. They went back to 15, and the queue got shorter. **The number of workers is a tap, and the pipe behind it has a certain width.** Opening the tap further does not make the pipe wider.

If you do not know the width, look for it with a small experiment. Run the work with 2, 5, 10, 20 and 40 workers for a minute each, and write down two numbers: finished jobs per second, and time per job. At first, the first number rises and the second stays the same. At some point, the first number stops rising and the second begins to grow. That is the width of your pipe. Stay a little below.

## Finding races

If two goroutines use the same variable and at least one writes, you have a **data race**. The result can be anything, and it appears only sometimes. Go has a tool that finds it: run your tests with `go test -race`. It makes the program slower, so use it in tests and in CI and not in production. A race that it reports is always real.

In the examples above, we avoided races in three ways. `prices` gives every goroutine its own place in the slice. `process` sends results through a channel, so that only one goroutine touches the slice. The last example uses a mutex. Choose in this order: first try to share nothing, then a channel for handing over, then a mutex for a small shared state.

## Goroutines that never end

A goroutine that waits for ever on a channel stays in memory for ever. This is a **leak**. Ten per minute are not noticed, and after two weeks the service is stopped by the system. Before each `go`, answer one question: *when and how does this goroutine end?* If you have no answer, do not start it. Watch the number of goroutines as a metric, as you will learn two lessons from now. In a healthy service it goes up and down. If it only goes up, you have a leak.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| One goroutine for each of 100,000 items | A pool, or `SetLimit` |
| The receiver closes the channel | The sender closes |
| `wg.Add` inside the goroutine | `wg.Go`, or `Add` before starting |
| Panic in a goroutine | It ends the *whole* program; recover in the worker |
| Endless queue | A size, and a plan for "full" |

## Exercises

1. Change `process` so that the results have the same order as the orders.
2. Why does `Add` use `select` with `default` and not simply `q.jobs <- job`?
3. A job in the queue fails because the mail server is down for a minute. What do you do with it?

<details><summary>Solution to exercise 1</summary>

```go
package main

import (
	"fmt"
	"sync"
	"time"
)

func inOrder(orders []int, workers int) []string {
	out, next := make([]string, len(orders)), make(chan int)
	var wg sync.WaitGroup
	for range workers {
		wg.Go(func() {
			for i := range next {
				time.Sleep(time.Millisecond)
				out[i] = fmt.Sprintf("INV-%d", orders[i]) // the index decides the place
			}
		})
	}
	for i := range orders {
		next <- i
	}
	close(next)
	wg.Wait()
	return out
}

func main() { fmt.Println(inOrder([]int{7, 3, 9, 1}, 3)) }
```

Send the index instead of the value. The version with `errgroup` from above does the same.
</details>

<details><summary>Solution to exercise 2</summary>

A plain send waits until there is room. The handler would hang, the customer would see nothing, and with many waiting handlers the memory fills up. With `default`, we find out at once that the queue is full and can say so.
</details>

<details><summary>Solution to exercise 3</summary>

Try again, but not at once and not for ever: after 1, 2, 4, 8 seconds, each with a small random part. If it still fails, write it to a place where a person sees it, such as a table "failed jobs". Doing that well in memory is difficult, because the program may restart in between. A message system has all of it built in: repeated delivery with growing pauses, and a dead letter queue at the end.
</details>

```questions
[B] What is a worker pool?
A fixed number of goroutines that take jobs from a shared channel, so that the amount of parallel work is limited.
[B] Who closes a channel?
The sender, when nothing more will be sent. Sending on a closed channel panics.
[B] What is a data race?
Two goroutines access the same memory at the same time, at least one writes, and nothing coordinates them. go test -race finds it.
[I] What does errgroup do for you?
It starts goroutines, waits for all, returns the first error, can cancel the others through a context, and limits how many run at once.
[I] What is backpressure?
A signal to the producer that the consumer cannot keep up, for example a full queue that answers with "try again later", instead of taking in more work until the memory is full.
[I] What happens if a goroutine panics?
If the panic is not recovered in the same goroutine, the whole program ends, not only that goroutine.
[A] How do you find and fix a goroutine leak?
Watch runtime.NumGoroutine, look at the goroutine profile of pprof to see where they wait, and give each one a way to end, usually a context or a closed channel.
[A] How do you choose the number of workers for calls to another service?
Its limits decide. Use Little's law for a first value, calls per second times duration, then measure latency and errors while raising it, and lower it automatically when the service returns 429 or gets slower.
```

```quiz
[
  {"q": "The queue is full. What is the friendly reaction?", "options": ["Accept and hope", "Refuse at once with a clear message", "Wait for ever"], "answer": 1, "why": "The client can then try again later."},
  {"q": "The work only calculates. How many workers on 4 cores?", "options": ["4", "400", "1"], "answer": 0, "why": "More workers cannot create more cores."},
  {"q": "What do you ask before each go statement?", "options": ["Is it fast?", "When does this goroutine end?", "Is it Tuesday?"], "answer": 1, "why": "Otherwise it may stay for ever."}
]
```
