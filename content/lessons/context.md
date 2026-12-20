A `context.Context` carries a **deadline**, a **cancellation signal** and request-scoped values across function calls and goroutines. Every Go server and client library uses it: when a user closes their browser or a timeout passes, the context tells all the work started for that request to stop.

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

## Common mistakes

- Ignoring the context inside a long loop, so cancellation has no effect.
- Forgetting `cancel()`, which keeps timers alive until the parent ends (`go vet` warns).
- Using `context.WithValue` to pass required function parameters.

## Practice

1. Give a simulated HTTP fetch a 200 ms timeout and print whether it finished.
2. Start 5 worker goroutines and stop them all with one `cancel()`.
3. Add a request ID to a context and log it in three nested function calls.

## Interview questions

<details><summary>What is context.Context used for?</summary>

Propagating cancellation, deadlines and request-scoped values through a call chain and across goroutines, so that work started for a request stops when the request is cancelled or times out.
</details>

<details><summary>What does ctx.Err() return?</summary>

`nil` while the context is active, `context.Canceled` after `cancel()` was called, and `context.DeadlineExceeded` after a timeout or deadline passed.
</details>

```quiz
[
  {"q": "Where does a context go in a function's parameters?", "options": ["Last", "First, named ctx", "Inside a struct"], "answer": 1, "why": "That is the standard convention."},
  {"q": "What does cancelling a parent context do to its children?", "options": ["Nothing", "Cancels them too", "Doubles their timeout"], "answer": 1, "why": "Cancellation flows down the tree."},
  {"q": "What does ctx.Err() return after a timeout?", "options": ["nil", "context.Canceled", "context.DeadlineExceeded"], "answer": 2, "why": "Deadlines report DeadlineExceeded."}
]
```
