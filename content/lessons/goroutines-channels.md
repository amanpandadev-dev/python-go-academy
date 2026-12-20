Concurrency is Go's signature feature. A **goroutine** is a function running concurrently with the rest of the program; starting one costs a few kilobytes, so programs routinely run thousands. **Channels** let goroutines pass values to each other safely. Go's motto: *"Do not communicate by sharing memory; share memory by communicating."*

## Starting goroutines

Put `go` before a function call to run it concurrently. `main` does not wait for goroutines, so use a `sync.WaitGroup` to wait for them to finish.

```go
package main

import (
    "fmt"
    "sync"
    "time"
)

func worker(id int, wg *sync.WaitGroup) {
    defer wg.Done() // tell the WaitGroup this worker finished
    time.Sleep(time.Duration(id) * 10 * time.Millisecond)
    fmt.Println("worker", id, "done")
}

func main() {
    var wg sync.WaitGroup
    for i := 1; i <= 3; i++ {
        wg.Add(1)
        go worker(i, &wg)
    }
    wg.Wait() // block until every Done has been called
    fmt.Println("all workers finished")
}
```

The Go runtime schedules goroutines onto a small pool of operating-system threads, so they can run in parallel on several CPU cores.

## Channels

A channel is a typed pipe. `ch <- v` sends; `v := <-ch` receives. On an **unbuffered** channel, a send waits until another goroutine receives, which also synchronises the two.

```go
package main

import "fmt"

func square(n int, out chan<- int) { // chan<- means send-only
    out <- n * n
}

func main() {
    results := make(chan int)
    for i := 1; i <= 3; i++ {
        go square(i, results)
    }
    total := 0
    for i := 0; i < 3; i++ {
        total += <-results // receive three values, in whatever order they arrive
    }
    fmt.Println("sum of squares:", total)
}
```

## Buffered channels, close and range

A **buffered** channel holds up to its capacity without waiting. The sender **closes** a channel when there is nothing more to send; `for v := range ch` then stops after the last value.

```go
package main

import "fmt"

func produce(n int, out chan<- int) {
    for i := 1; i <= n; i++ {
        out <- i
    }
    close(out) // only the sender closes
}

func main() {
    ch := make(chan int, 2) // buffered: room for 2 values
    go produce(5, ch)
    for v := range ch { // ends when ch is closed and empty
        fmt.Print(v, " ")
    }
    fmt.Println()
    v, ok := <-ch // receiving from a closed channel gives the zero value and ok=false
    fmt.Println(v, ok)
}
```

## The worker-pool pattern

A fixed number of workers take jobs from one channel and send results to another. This caps how much work runs at once.

```go
package main

import (
    "fmt"
    "sync"
)

func main() {
    jobs := make(chan int)
    results := make(chan string)
    var wg sync.WaitGroup

    for w := 1; w <= 3; w++ { // 3 workers
        wg.Add(1)
        go func(id int) {
            defer wg.Done()
            for j := range jobs {
                results <- fmt.Sprintf("worker %d squared %d = %d", id, j, j*j)
            }
        }(w)
    }

    go func() { // send jobs, then close
        for j := 1; j <= 6; j++ {
            jobs <- j
        }
        close(jobs)
    }()

    go func() { // close results once every worker has finished
        wg.Wait()
        close(results)
    }()

    count := 0
    for r := range results {
        _ = r
        count++
    }
    fmt.Println(count, "jobs done")
}
```

## Pipelines

Stages connected by channels, each a goroutine, process a stream of values step by step:

```go
package main

import "fmt"

func gen(nums ...int) <-chan int {
    out := make(chan int)
    go func() {
        for _, n := range nums {
            out <- n
        }
        close(out)
    }()
    return out
}

func sq(in <-chan int) <-chan int {
    out := make(chan int)
    go func() {
        for n := range in {
            out <- n * n
        }
        close(out)
    }()
    return out
}

func main() {
    for v := range sq(sq(gen(1, 2, 3))) { // n to the fourth power
        fmt.Println(v)
    }
}
```

## Common mistakes

- `main` returning before goroutines finish. Wait with a `WaitGroup` or channels.
- **Deadlock:** sending on an unbuffered channel with no receiver, or ranging over a channel nobody closes. Go reports "all goroutines are asleep - deadlock!".
- Closing a channel twice, or sending on a closed channel: both panic.
- **Goroutine leaks:** a goroutine blocked forever on a channel nobody will use. Give every goroutine a way to finish.
- Calling `wg.Add` inside the goroutine instead of before starting it.

## Practice

1. Start 10 goroutines that each compute the sum of a slice segment, and combine the results with a channel.
2. Build a three-stage pipeline: generate numbers, keep the even ones, print them.
3. Write a worker pool that "downloads" a list of URLs (simulate with `time.Sleep`) with at most 3 at once.
4. Run `go run -race` on a program where two goroutines increment one counter, and read the report.

## Interview questions

<details><summary>What is the difference between a goroutine and an OS thread?</summary>

A goroutine is managed by the Go runtime, starts with a tiny stack (a few KB) that grows as needed, and is multiplexed onto a few OS threads by Go's scheduler. Creating and switching goroutines is far cheaper than threads, so programs can run hundreds of thousands.
</details>

<details><summary>Buffered or unbuffered channel?</summary>

Unbuffered channels synchronise sender and receiver: the hand-off happens at the same moment. Buffered channels decouple them up to the capacity, which smooths bursts. Start unbuffered; add a buffer when you have a measured reason.
</details>

```quiz
[
  {"q": "What does the go keyword do?", "options": ["Compiles the function", "Runs the call concurrently in a new goroutine", "Exits the program"], "answer": 1, "why": "go f() starts f and continues immediately."},
  {"q": "Who should close a channel?", "options": ["The receiver", "The sender", "Either"], "answer": 1, "why": "Sending on a closed channel panics, so the sender closes when done."},
  {"q": "What does for v := range ch do when ch is closed and empty?", "options": ["Blocks forever", "Ends the loop", "Panics"], "answer": 1, "why": "range stops after the last value of a closed channel."}
]
```
