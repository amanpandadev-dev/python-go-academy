Channels are not the only tool. `select` lets a goroutine wait on several channels at once, with timeouts. The `sync` package provides mutexes and friends for the times when sharing memory directly is simpler.

## select

`select` waits until one of its cases can proceed, then runs that case. A `default` case makes it non-blocking.

```go
package main

import (
    "fmt"
    "time"
)

func main() {
    fast := make(chan string)
    slow := make(chan string)
    go func() { time.Sleep(20 * time.Millisecond); fast <- "fast result" }()
    go func() { time.Sleep(200 * time.Millisecond); slow <- "slow result" }()

    for i := 0; i < 2; i++ {
        select {
        case msg := <-fast:
            fmt.Println(msg)
        case msg := <-slow:
            fmt.Println(msg)
        case <-time.After(100 * time.Millisecond): // a timeout
            fmt.Println("timed out waiting")
        }
    }

    ch := make(chan int)
    select {
    case v := <-ch:
        fmt.Println(v)
    default: // nothing ready: do not block
        fmt.Println("no value ready")
    }
}
```

## Data races

A **data race** happens when two goroutines access the same variable at the same time and at least one writes. The result is unpredictable. Build or test with `-race` to detect races.

```go
package main

import (
    "fmt"
    "sync"
)

func main() {
    var mu sync.Mutex
    var wg sync.WaitGroup
    count := 0
    for i := 0; i < 1000; i++ {
        wg.Add(1)
        go func() {
            defer wg.Done()
            mu.Lock()   // only one goroutine at a time past this line
            count++
            mu.Unlock()
        }()
    }
    wg.Wait()
    fmt.Println(count) // always 1000; without the mutex it could be less
}
```

## A safe counter type

Keep the mutex next to the data it protects, and hold the lock with `defer` so every return path unlocks. `RWMutex` lets many readers in at once.

```go
package main

import (
    "fmt"
    "sync"
)

type SafeCounter struct {
    mu     sync.RWMutex
    counts map[string]int
}

func (c *SafeCounter) Inc(key string) {
    c.mu.Lock()
    defer c.mu.Unlock()
    c.counts[key]++
}

func (c *SafeCounter) Get(key string) int {
    c.mu.RLock() // many readers can hold the read lock together
    defer c.mu.RUnlock()
    return c.counts[key]
}

func main() {
    c := SafeCounter{counts: map[string]int{}}
    var wg sync.WaitGroup
    for i := 0; i < 50; i++ {
        wg.Add(1)
        go func() { defer wg.Done(); c.Inc("visits") }()
    }
    wg.Wait()
    fmt.Println(c.Get("visits"))
}
```

## Other sync tools

| Tool | Use |
| --- | --- |
| `sync.WaitGroup` | Wait for a group of goroutines |
| `sync.Mutex`, `sync.RWMutex` | Protect shared data |
| `sync.Once` | Run setup exactly once, even from many goroutines |
| `sync/atomic` | Lock-free counters and flags: `atomic.Int64` |
| `sync.Map` | A concurrent map for read-heavy caches |
| `golang.org/x/sync/errgroup` | Like WaitGroup, but collects the first error |

```go
package main

import (
    "fmt"
    "sync"
    "sync/atomic"
)

func main() {
    var once sync.Once
    var hits atomic.Int64
    var wg sync.WaitGroup
    for i := 0; i < 5; i++ {
        wg.Add(1)
        go func() {
            defer wg.Done()
            once.Do(func() { fmt.Println("setup runs once") })
            hits.Add(1)
        }()
    }
    wg.Wait()
    fmt.Println("hits:", hits.Load())
}
```

## Channels or mutexes?

- **Channels** for passing ownership of data, distributing work, and signalling events.
- **Mutexes** for protecting a piece of shared state such as a cache or counter.

## Common mistakes

- Forgetting to unlock on an early return. Use `defer mu.Unlock()`.
- Copying a struct that contains a mutex (a value receiver, or passing it by value). `go vet` warns about it.
- Locking the same `Mutex` twice in one goroutine: it deadlocks; Go mutexes are not re-entrant.
- `time.After` inside a hot loop creates a new timer every time; reuse a `time.Timer` or use `context`.

## Practice

1. Fetch from two simulated services and use `select` to take whichever answers first.
2. Make a thread-safe in-memory cache with `Get`, `Set` and an `RWMutex`.
3. Count words across 10 text chunks concurrently, merging counts safely.
4. Write a program with a data race and find it with `go run -race`.

## Interview questions

<details><summary>What is a data race and how do you find one?</summary>

Two goroutines accessing the same memory concurrently, at least one writing, without synchronisation. The race detector (`go test -race`, `go run -race`) instruments memory accesses and reports races it observes at run time.
</details>

<details><summary>What does select do when several cases are ready?</summary>

It picks one of the ready cases at random, which prevents one busy channel from starving the others.
</details>

```quiz
[
  {"q": "What does a default case in select do?", "options": ["Runs when every channel is closed", "Runs immediately if no other case is ready", "Runs after a timeout"], "answer": 1, "why": "It makes the select non-blocking."},
  {"q": "Which tool lets many readers in at once but only one writer?", "options": ["sync.Mutex", "sync.RWMutex", "sync.Once"], "answer": 1, "why": "RLock allows concurrent readers."},
  {"q": "What finds data races?", "options": ["go vet", "The -race flag", "gofmt"], "answer": 1, "why": "The race detector runs with go run/test/build -race."}
]
```
