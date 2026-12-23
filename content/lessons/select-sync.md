Channels are not the only tool. `select` lets a goroutine wait on several channels at once, with timeouts. The `sync` package provides mutexes and friends for the times when sharing memory directly is simpler.

## The problem it solves

As soon as several goroutines run, there are two new questions. *How do I wait for several things at once?* And *how do two of them use the same data without breaking it?* The first is answered by `select`, the second by a **mutex**.

**An analogy.** For `select`, imagine that you are waiting for a parcel, a phone call and the kettle at the same time. You do not stare at the door for an hour and miss the phone. You react to whatever comes first. For the mutex, think of the only toilet in a small café, with one key at the counter. Whoever has the key goes in, and the others wait. It is not elegant, but nobody ever meets inside. The important thing is that everybody gives the key back, and that nobody takes it home.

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

## What a data race really does

`n++` looks like one step. It is three: read, add one, write. If two goroutines read the same 5, both write 6, and one count is lost:

```go
package main

import (
    "fmt"
    "sync"
)

func main() {
    n := 5
    a := n // goroutine 1 reads
    b := n // goroutine 2 reads the same value
    n = a + 1
    n = b + 1
    fmt.Println("two increments, result", n)

    var mu sync.Mutex
    total := 0
    var wg sync.WaitGroup
    for range 100 {
        wg.Go(func() {
            for range 100 {
                mu.Lock()
                total++
                mu.Unlock()
            }
        })
    }
    wg.Wait()
    fmt.Println("with a mutex:", total)
}
```

```text
two increments, result 6
with a mutex: 10000
```

The first half plays through the accident by hand. The lock makes the three steps one, because nobody else can come in between.

## Check and act belong under one lock

This is the most frequent mistake even with experienced people. Each step is protected, but the whole is not:

```go
package main

import (
    "fmt"
    "sync"
    "sync/atomic"
)

type Seats struct {
    mu   sync.Mutex
    free int
}

func (s *Seats) Free() int { s.mu.Lock(); defer s.mu.Unlock(); return s.free }
func (s *Seats) Take()     { s.mu.Lock(); defer s.mu.Unlock(); s.free-- }

// wrong: if s.Free() > 0 { s.Take() }   somebody can come in between

func (s *Seats) Book() bool { // right: ask and act in one go
    s.mu.Lock()
    defer s.mu.Unlock()
    if s.free == 0 {
        return false
    }
    s.free--
    return true
}

func main() {
    s := &Seats{free: 10}
    var booked atomic.Int32
    var wg sync.WaitGroup
    for range 50 {
        wg.Go(func() {
            if s.Book() {
                booked.Add(1)
            }
        })
    }
    wg.Wait()
    fmt.Println("booked", booked.Load(), "left", s.Free())
}
```

```text
booked 10 left 0
```

The race detector does *not* find the wrong version, because every single access is locked. You have to see it yourself. So offer methods that do the *complete* task.

## select with a time limit

```go
package main

import (
    "fmt"
    "time"
)

func main() {
    answer := make(chan string, 1)
    go func() {
        time.Sleep(60 * time.Millisecond)
        answer <- "42"
    }()
    for tries := 1; ; tries++ {
        select {
        case a := <-answer:
            fmt.Println("answer after waiting:", a, tries > 1)
            return
        case <-time.After(20 * time.Millisecond):
            fmt.Println("still waiting ...")
            if tries == 10 {
                return
            }
        }
    }
}
```

```text
still waiting ...
still waiting ...
answer after waiting: 42 true
```

Each round, `select` waits for *whichever comes first*. If you add a `default`, it does not wait at all: "take it if something is there, otherwise go on". Do not put such a `default` into an endless loop without a pause. It would keep one processor core at 100 percent for nothing.

## The other tools

| Tool | For |
| --- | --- |
| `sync.RWMutex` | Many read, few write |
| `sync.Once`, `sync.OnceValue` | Do something exactly once, at the first use |
| `atomic.Int64` | A single counter or flag |
| `sync.Map` | Special cases, such as caches that only grow |

```go
package main

import (
    "fmt"
    "sync"
)

func main() {
    load := sync.OnceValue(func() string {
        fmt.Println("reading the settings ...")
        return "dark mode"
    })
    var wg sync.WaitGroup
    for range 5 {
        wg.Go(func() { load() })
    }
    wg.Wait()
    fmt.Println(load())
}
```

```text
reading the settings ...
dark mode
```

Five goroutines ask at the same time, and the work is done once. The others wait until it is finished.

## Rules that save you a night

1. Write the mutex directly above the fields that it protects.
2. `defer mu.Unlock()` in the next line, always.
3. Do nothing slow while you hold the lock: no network, no file.
4. Never copy a struct with a mutex. Use pointers. `go vet` warns you.
5. If you need two locks, always take them in the same order. Otherwise each one holds what the other needs, and both wait forever.

## Real-world use: only one goes to the database

A popular page falls out of the cache, and 500 requests ask the database for the same thing at the same moment. Let one of them go, and let the others wait for its result:

```go
package main

import (
    "fmt"
    "sync"
    "sync/atomic"
    "time"
)

type Loader struct {
    mu    sync.Mutex
    calls map[string]func() string
}

func (l *Loader) Get(key string, load func() string) string {
    l.mu.Lock()
    once, ok := l.calls[key]
    if !ok {
        once = sync.OnceValue(load)
        l.calls[key] = once
    }
    l.mu.Unlock() // released before the slow part
    return once()
}

func main() {
    l := &Loader{calls: map[string]func() string{}}
    var loads atomic.Int32
    var wg sync.WaitGroup
    for range 500 {
        wg.Go(func() {
            l.Get("page", func() string {
                loads.Add(1)
                time.Sleep(5 * time.Millisecond)
                return "<html>"
            })
        })
    }
    wg.Wait()
    fmt.Println("500 requests,", loads.Load(), "query")
}
```

```text
500 requests, 1 query
```

This simple version keeps results forever. The package `golang.org/x/sync/singleflight` offers the same idea for real projects.

## Common mistakes

- Forgetting to unlock on an early return. Use `defer mu.Unlock()`.
- Copying a struct that contains a mutex (a value receiver, or passing it by value). `go vet` warns about it.
- Locking the same `Mutex` twice in one goroutine: it deadlocks; Go mutexes are not re-entrant.
- `time.After` inside a hot loop creates a new timer every time; reuse a `time.Timer` or use `context`.

## Exercises

1. Fetch from two simulated services and use `select` to take whichever answers first.
2. Make a thread-safe in-memory cache with `Get`, `Set` and an `RWMutex`.
3. Count words across 10 text chunks concurrently, merging counts safely.
4. Write a program with a data race and find it with `go run -race`.

<details><summary>Solution to exercise 1</summary>

```go
package main

import (
    "fmt"
    "time"
)

func ask(name string, d time.Duration) <-chan string {
    ch := make(chan string, 1) // room for one: the slower one can still end
    go func() {
        time.Sleep(d)
        ch <- name
    }()
    return ch
}

func main() {
    select {
    case a := <-ask("Pune", 50*time.Millisecond):
        fmt.Println(a)
    case b := <-ask("Mumbai", 5*time.Millisecond):
        fmt.Println(b)
    }
}
```

```text
Mumbai
```

Both calls of `ask` are evaluated before the `select` waits, so both are started.

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "fmt"
    "sync"
)

type Cache struct {
    mu sync.RWMutex
    m  map[string]string
}

func (c *Cache) Get(k string) (string, bool) {
    c.mu.RLock()
    defer c.mu.RUnlock()
    v, ok := c.m[k]
    return v, ok
}

func (c *Cache) Set(k, v string) {
    c.mu.Lock()
    defer c.mu.Unlock()
    if c.m == nil {
        c.m = map[string]string{}
    }
    c.m[k] = v
}

func main() {
    var c Cache
    var wg sync.WaitGroup
    for i := range 100 {
        wg.Go(func() { c.Set(fmt.Sprint(i%10), "x"); c.Get("3") })
    }
    wg.Wait()
    fmt.Println(len(c.m))
}
```

```text
10
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import (
    "fmt"
    "slices"
    "strings"
    "sync"
)

func main() {
    chunks := slices.Repeat([]string{"tea rice tea"}, 10)
    total := map[string]int{}
    var mu sync.Mutex
    var wg sync.WaitGroup
    for _, c := range chunks {
        wg.Go(func() {
            own := map[string]int{} // count without a lock
            for _, w := range strings.Fields(c) {
                own[w]++
            }
            mu.Lock() // merge once
            defer mu.Unlock()
            for w, n := range own {
                total[w] += n
            }
        })
    }
    wg.Wait()
    fmt.Println(total)
}
```

```text
map[rice:10 tea:20]
```

If you took the lock for every single word, the goroutines would mostly wait for each other.

</details>

<details><summary>Solution to exercise 4</summary>

Use the program from exercise 4 of the lesson before, or remove `mu.Lock()` and `mu.Unlock()` from exercise 3. The second case usually even crashes without `-race`: Go recognises simultaneous writing to a map, and stops with `fatal error: concurrent map writes`.

</details>

```questions
[B] What is a mutex?
A lock that only one goroutine can hold at a time. It protects data that several of them use.
[B] What does select do?
It waits for several channel operations and performs the first one that is possible. With `default` it does not wait.
[I] When is an RWMutex worth it?
When there is much more reading than writing and the reading takes some time. For very short sections, a normal mutex is often faster.
[I] What is a deadlock with two locks?
One goroutine holds A and waits for B, the other holds B and waits for A. Prevent it by always taking the locks in the same order.
[I] Why is "check, then act" with two separate locked calls wrong?
Between the two calls, another goroutine can change the state. Do both under one lock, in one method.
[I] What is a data race and how do you find one?
Two goroutines accessing the same memory concurrently, at least one writing, without synchronisation. The race detector (`go test -race`, `go run -race`) instruments memory accesses and reports races it observes at run time.
[I] What does select do when several cases are ready?
It picks one of the ready cases at random, which prevents one busy channel from starving the others.
[A] What does the Go memory model guarantee about two goroutines?
Changes are only guaranteed to be visible to another goroutine if something orders them, such as a channel operation, a mutex or an atomic. Without it, the other side may see old values or changes in a different order.
```

```quiz
[
  {"q": "What does a default case in select do?", "options": ["Runs when every channel is closed", "Runs immediately if no other case is ready", "Runs after a timeout"], "answer": 1, "why": "It makes the select non-blocking."},
  {"q": "Which tool lets many readers in at once but only one writer?", "options": ["sync.Mutex", "sync.RWMutex", "sync.Once"], "answer": 1, "why": "RLock allows concurrent readers."},
  {"q": "What finds data races?", "options": ["go vet", "The -race flag", "gofmt"], "answer": 1, "why": "The race detector runs with go run/test/build -race."}
]
```
