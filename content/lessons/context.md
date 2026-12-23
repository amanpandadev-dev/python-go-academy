A `context.Context` carries a **deadline**, a **cancellation signal** and request-scoped values across function calls and goroutines. Every Go server and client library uses it: when a user closes their browser or a timeout passes, the context tells all the work started for that request to stop.

## The problem it solves

A customer opens a page. Your server asks the database, another service and a cache. After one second, the customer closes the browser. Who tells the three helpers that nobody is waiting any more? Without an answer, they go on working for nothing, and under heavy load, a server can be busy with work whose results nobody wants.

**An analogy.** You send three colleagues out to get offers for a kitchen. Before they leave, you give each of them the same radio: "If you hear *stop*, come back, no matter how far you are. And at five o'clock you stop in any case." If one of them sends a helper of his own, he hands him a radio on the same channel. That is a **context**: a stop signal, with an optional deadline, that is passed on from hand to hand.

One thing matters: the radio does not force anybody. Each one has to listen to it. A function that ignores the context simply goes on working.

## The four ways to make a context

| Function | Gives |
| --- | --- |
| `context.Background()` | The root context, for `main` and tests |
| `context.WithCancel(parent)` | A child you cancel by calling `cancel()` |
| `context.WithTimeout(parent, d)` | A child cancelled automatically after duration d |
| `context.WithValue(parent, key, v)` | A child carrying one request-scoped value |

Cancelling a parent cancels all its children. Always call the `cancel` function you get back (usually with `defer`) to free resources.

## Stopping slow work with a timeout

A function that may take long accepts a `ctx` as its **first parameter** and watches `ctx.Done()`.

```go
package main

import (
    "context"
    "errors"
    "fmt"
    "time"
)

func slowQuery(ctx context.Context, d time.Duration) (string, error) {
    select {
    case <-time.After(d): // pretend this is a database call
        return "rows", nil
    case <-ctx.Done(): // cancelled or timed out
        return "", ctx.Err()
    }
}

func main() {
    ctx, cancel := context.WithTimeout(context.Background(), 100*time.Millisecond)
    defer cancel()

    fmt.Println(slowQuery(ctx, 20*time.Millisecond))  // finishes in time
    _, err := slowQuery(ctx, 500*time.Millisecond)     // too slow
    fmt.Println(err, errors.Is(err, context.DeadlineExceeded))
}
```

## Cancelling goroutines

```go
package main

import (
    "context"
    "fmt"
    "time"
)

func ticker(ctx context.Context, out chan<- int) {
    defer close(out)
    for i := 1; ; i++ {
        select {
        case <-ctx.Done():
            return // stop cleanly: no goroutine leak
        case out <- i:
            time.Sleep(10 * time.Millisecond)
        }
    }
}

func main() {
    ctx, cancel := context.WithCancel(context.Background())
    ch := make(chan int)
    go ticker(ctx, ch)
    for v := range ch {
        fmt.Print(v, " ")
        if v == 5 {
            cancel() // tell the ticker to stop
            break
        }
    }
    fmt.Println("\nstopped")
}
```

## Request-scoped values

`WithValue` is for data that belongs to one request, such as a request ID or the logged-in user, not for passing ordinary function arguments. Use an unexported key type so packages cannot clash.

```go
package main

import (
    "context"
    "fmt"
)

type ctxKey string

const requestIDKey ctxKey = "requestID"

func handle(ctx context.Context) {
    id, _ := ctx.Value(requestIDKey).(string)
    fmt.Println("handling request", id)
}

func main() {
    ctx := context.WithValue(context.Background(), requestIDKey, "req-42")
    handle(ctx)
}
```

## Rules of thumb

1. Pass `ctx` as the first parameter, named `ctx`. Do not store it in a struct.
2. Never pass a `nil` context; use `context.Background()` or `context.TODO()`.
3. Always `defer cancel()` after `WithCancel` or `WithTimeout`.
4. Check `ctx.Done()` inside long loops and blocking selects.
5. Use `WithValue` sparingly, only for request-scoped data.

## The signal goes down, never up

```go
package main

import (
    "context"
    "fmt"
    "time"
)

func main() {
    root, stopAll := context.WithCancel(context.Background())
    a, stopA := context.WithCancel(root)
    b, stopB := context.WithTimeout(root, time.Hour)
    defer stopB()

    stopA()
    fmt.Println("a:", a.Err(), "| b:", b.Err(), "| root:", root.Err())
    stopAll()
    fmt.Println("b:", b.Err())
}
```

```text
a: context canceled | b: <nil> | root: <nil>
b: context canceled
```

Contexts form a tree. If you stop `a`, only `a` and everything below it stops. If you stop the root, everything stops. A child can also get a *shorter* deadline than its parent, but never a longer one: with two seconds left for the whole request, nobody gets ten.

## Listening in a loop

A long calculation has no channel that it waits for. So it has to look up now and then:

```go
package main

import (
    "context"
    "fmt"
)

func sum(ctx context.Context, n int) (total, done int, err error) {
    for i := range n {
        if i%1000 == 0 { // not in every round: looking costs a little
            if err := ctx.Err(); err != nil {
                return total, i, err
            }
        }
        total += i
    }
    return total, n, nil
}

func main() {
    _, done, err := sum(context.Background(), 10_000)
    fmt.Println(done, err)

    ctx, cancel := context.WithCancel(context.Background())
    cancel() // stopped before it begins
    _, done, err = sum(ctx, 10_000)
    fmt.Println(done, err)
}
```

```text
10000 <nil>
0 context canceled
```

## Why was it stopped?

`ctx.Err()` knows only two answers: `Canceled` and `DeadlineExceeded`. With a **cause**, you can add your own reason:

```go
package main

import (
    "context"
    "errors"
    "fmt"
    "time"
)

var errShutdown = errors.New("server is shutting down")

func main() {
    ctx, cancel := context.WithCancelCause(context.Background())
    cancel(errShutdown)
    fmt.Println(ctx.Err(), "|", context.Cause(ctx))

    limited, stop := context.WithTimeoutCause(context.Background(), time.Millisecond, errors.New("price service too slow"))
    defer stop()
    <-limited.Done()
    fmt.Println(limited.Err(), "|", context.Cause(limited))
}
```

```text
context canceled | server is shutting down
context deadline exceeded | price service too slow
```

In a log, "price service too slow" is worth much more than "context deadline exceeded", which could mean any of ten calls.

## Dividing the time

You have one second for the whole request. The first call must not use up everything. So give each step its own part:

```go
package main

import (
    "context"
    "fmt"
    "time"
)

func step(ctx context.Context, name string, need time.Duration) error {
    select {
    case <-time.After(need):
        fmt.Println(name, "ok")
        return nil
    case <-ctx.Done():
        return fmt.Errorf("%s: %w", name, ctx.Err())
    }
}

func main() {
    all, cancel := context.WithTimeout(context.Background(), 200*time.Millisecond)
    defer cancel()

    short, stop := context.WithTimeout(all, 30*time.Millisecond)
    if err := step(short, "recommendations", time.Second); err != nil {
        fmt.Println(err, "-> show the page without them")
    }
    stop()
    fmt.Println(step(all, "order", 10*time.Millisecond))
}
```

```text
recommendations: context deadline exceeded -> show the page without them
order ok
<nil>
```

The recommendations are nice to have, so they get little time and may fail. The order is important, and it still has 170 milliseconds.

## Work that should survive

Sometimes something must go on *after* the request is over, such as writing an entry into an audit log. If you pass on the context of the request, it is cancelled in the middle. `context.WithoutCancel(ctx)` keeps the values and removes the stop signal. Give it a time limit of its own, so that it cannot hang forever.

## Real-world use: from the browser to the database

In a web server, you do not create the context yourself. Every request brings one, and it is cancelled when the customer leaves:

```go
package main

import (
    "context"
    "errors"
    "fmt"
    "net/http"
    "net/http/httptest"
    "time"
)

func main() {
    stopped := make(chan string, 1)
    srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        select {
        case <-time.After(5 * time.Second): // a slow query
            fmt.Fprint(w, "result")
        case <-r.Context().Done():
            stopped <- "the server noticed that the customer has left"
        }
    }))
    defer srv.Close()

    ctx, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
    defer cancel()
    req, _ := http.NewRequestWithContext(ctx, "GET", srv.URL, nil)
    _, err := http.DefaultClient.Do(req)
    fmt.Println(errors.Is(err, context.DeadlineExceeded))
    fmt.Println(<-stopped)
}
```

```text
true
the server noticed that the customer has left
```

Pass `r.Context()` on to every database call: `db.QueryContext(ctx, ...)`. Then a closed browser tab stops the query in the database too. That costs you one word per call.

## Common mistakes

- Ignoring the context inside a long loop, so cancellation has no effect.
- Forgetting `cancel()`, which keeps timers alive until the parent ends (`go vet` warns).
- Using `context.WithValue` to pass required function parameters.

## Exercises

1. Give a simulated HTTP fetch a 200 ms timeout and print whether it finished.
2. Start 5 worker goroutines and stop them all with one `cancel()`.
3. Add a request ID to a context and log it in three nested function calls.

<details><summary>Solution to exercise 1</summary>

```go
package main

import (
    "context"
    "fmt"
    "time"
)

func fetch(ctx context.Context, d time.Duration) error {
    select {
    case <-time.After(d):
        return nil
    case <-ctx.Done():
        return ctx.Err()
    }
}

func main() {
    for _, d := range []time.Duration{10 * time.Millisecond, 2 * time.Second} {
        ctx, cancel := context.WithTimeout(context.Background(), 200*time.Millisecond)
        if err := fetch(ctx, d); err != nil {
            fmt.Println(d, "stopped:", err)
        } else {
            fmt.Println(d, "finished")
        }
        cancel()
    }
}
```

```text
10ms finished
2s stopped: context deadline exceeded
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "context"
    "fmt"
    "sync"
    "sync/atomic"
)

func main() {
    ctx, cancel := context.WithCancel(context.Background())
    var wg sync.WaitGroup
    var stopped atomic.Int32
    for range 5 {
        wg.Go(func() {
            <-ctx.Done() // a real worker would do something in a loop
            stopped.Add(1)
        })
    }
    cancel()
    wg.Wait()
    fmt.Println(stopped.Load(), "workers stopped")
}
```

```text
5 workers stopped
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import (
    "context"
    "fmt"
)

type key struct{}

func log(ctx context.Context, msg string) {
    id, _ := ctx.Value(key{}).(string)
    fmt.Printf("[%s] %s\n", id, msg)
}

func handle(ctx context.Context)  { log(ctx, "handle"); service(ctx) }
func service(ctx context.Context) { log(ctx, "service"); store(ctx) }
func store(ctx context.Context)   { log(ctx, "store") }

func main() {
    handle(context.WithValue(context.Background(), key{}, "req-42"))
}
```

```text
[req-42] handle
[req-42] service
[req-42] store
```

An empty struct type as the key can never collide with a key of another package.

</details>

```questions
[B] Which parameter is the context, and what is it called?
The first one, and it is called `ctx`. This holds for all functions that wait, call others or run for long.
[B] What is the difference between WithCancel and WithTimeout?
`WithCancel` stops only when you call `cancel`. `WithTimeout` also stops by itself when the time is over.
[I] Does cancel() stop a goroutine by force?
No. It only closes the channel `ctx.Done()`. The goroutine has to look at it and end by itself.
[I] Why defer cancel() even if the work finished in time?
It frees the timer and the entry in the parent context at once. Without it they stay until the timeout or until the parent ends.
[I] What belongs into context values?
Things that accompany a request, such as a request id or the signed-in user. Everything a function needs for its work should be a parameter.
[I] What is context.Context used for?
Propagating cancellation, deadlines and request-scoped values through a call chain and across goroutines, so that work started for a request stops when the request is cancelled or times out.
[I] What does ctx.Err() return?
`nil` while the context is active, `context.Canceled` after `cancel()` was called, and `context.DeadlineExceeded` after a timeout or deadline passed.
[A] Why should a context not be stored in a struct?
It belongs to one call, while a struct usually lives longer. Later calls would use a context that is already cancelled, and nobody could see it from the signature.
```

```quiz
[
  {"q": "Where does a context go in a function's parameters?", "options": ["Last", "First, named ctx", "Inside a struct"], "answer": 1, "why": "That is the standard convention."},
  {"q": "What does cancelling a parent context do to its children?", "options": ["Nothing", "Cancels them too", "Doubles their timeout"], "answer": 1, "why": "Cancellation flows down the tree."},
  {"q": "What does ctx.Err() return after a timeout?", "options": ["nil", "context.Canceled", "context.DeadlineExceeded"], "answer": 2, "why": "Deadlines report DeadlineExceeded."}
]
```
