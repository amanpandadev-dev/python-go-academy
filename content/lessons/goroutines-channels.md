Concurrency is Go's signature feature. A **goroutine** is a function running concurrently with the rest of the program; starting one costs a few kilobytes, so programs routinely run thousands. **Channels** let goroutines pass values to each other safely. Go's motto: *"Do not communicate by sharing memory; share memory by communicating."*

## The problem it solves

Your program asks three other services, and each needs one second to answer. One after the other, that is three seconds, and for nearly all of that time the computer does nothing but wait. If you ask all three at the same time, it takes one second.

**An analogy.** One waiter, ten tables. He does not stand next to table 1 until they have finished eating. He takes the order, goes to the next table, and comes back when the kitchen rings. That is **concurrency**: dealing with many things, by using the waiting time. If you hire a second waiter, two really work at the same moment. That is **parallelism**. In Go, you write the first, and the runtime does the second by itself when there are enough processor cores.

A goroutine is one such task. A channel is the hatch between the kitchen and the dining room: one side puts something in, the other takes it out, and they do not have to run into each other.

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

## See the gain

```go
package main

import (
    "fmt"
    "sync"
    "time"
)

func ask(service string) string {
    time.Sleep(50 * time.Millisecond) // waiting for an answer
    return service + ": ok"
}

func main() {
    services := []string{"stock", "price", "delivery"}
    start := time.Now()
    for _, s := range services {
        ask(s)
    }
    one := time.Since(start)

    start = time.Now()
    answers := make([]string, len(services))
    var wg sync.WaitGroup
    for i, s := range services {
        wg.Go(func() { answers[i] = ask(s) }) // each one writes to its own place
    }
    wg.Wait()
    all := time.Since(start)

    fmt.Println(answers)
    fmt.Println("together at least twice as fast:", all*2 < one)
}
```

```text
[stock: ok price: ok delivery: ok]
together at least twice as fast: true
```

`wg.Go`, new in Go 1.25, combines `Add`, `go` and `Done`. You will still see the long form in most code. Because every goroutine writes to its *own* element of the slice, no lock is needed. The results are in the right order too, no matter who finished first.

## A send waits, and that is useful

An unbuffered channel is a handover from hand to hand. Follow the order here:

```go
package main

import "fmt"

func main() {
    ch := make(chan string)
    done := make(chan bool)
    go func() {
        for msg := range ch {
            fmt.Println("  got", msg)
        }
        done <- true
    }()
    for _, m := range []string{"a", "b"} {
        ch <- m // waits until the other side takes it
    }
    close(ch)
    <-done
    fmt.Println("finished")
}
```

```text
  got a
  got b
finished
```

The sender cannot run ahead of the receiver. If the kitchen is slower than the waiter, the waiter automatically has to wait. This is called **backpressure**, and it keeps a program from drowning in work.

A buffer of 10 means: ten plates fit into the hatch. It smooths short rushes. It does *not* help if the receiver is always slower. Then it only takes a little longer until everything stands still.

## Read a deadlock

```go
package main

import "fmt"

func main() {
    ch := make(chan int)
    ch <- 1 // nobody is there to receive
    fmt.Println("never printed")
}
```
```text
fatal error: all goroutines are asleep - deadlock!
```

`main` waits for somebody who takes the 1, but there is no one else. Go notices that *all* goroutines are asleep, and stops with a clear message. Unfortunately, it only notices when really all of them are asleep. In a server, where something is always running, a forgotten goroutine just hangs quietly.

## Results together with errors

A goroutine cannot return anything. If something can fail, send a struct that holds both:

```go
package main

import (
    "errors"
    "fmt"
)

type result struct {
    id   int
    text string
    err  error
}

func load(id int) (string, error) {
    if id == 2 {
        return "", errors.New("not found")
    }
    return fmt.Sprint("page ", id), nil
}

func main() {
    ids := []int{1, 2, 3}
    ch := make(chan result, len(ids)) // room for all: nobody can get stuck
    for _, id := range ids {
        go func() {
            text, err := load(id)
            ch <- result{id, text, err}
        }()
    }
    good := 0
    for range ids {
        r := <-ch
        if r.err != nil {
            fmt.Println("problem with", r.id, "-", r.err)
            continue
        }
        good++
    }
    fmt.Println(good, "loaded")
}
```

```text
problem with 2 - not found
2 loaded
```

The buffer has a purpose here. Even if the receiver gave up early, every goroutine could hand in its result and end.

## Three questions before every go

1. **How does it end?** If you cannot answer this, you have a leak.
2. **Who waits for it?** Otherwise the program may be over before it is finished.
3. **What happens to its errors?** A panic in a goroutine takes down the *whole* program.

## Real-world use: a limited number at a time

A thousand pictures must be made smaller. A thousand goroutines at once would fill the memory. A channel with a buffer can work as a set of permits:

```go
package main

import (
    "fmt"
    "sync"
    "sync/atomic"
    "time"
)

func main() {
    permits := make(chan struct{}, 3)
    var running, most atomic.Int32
    var wg sync.WaitGroup
    for range 20 {
        permits <- struct{}{} // take one, or wait
        wg.Go(func() {
            defer func() { <-permits }() // give it back
            now := running.Add(1)
            for m := most.Load(); now > m && !most.CompareAndSwap(m, now); m = most.Load() {
            }
            time.Sleep(2 * time.Millisecond)
            running.Add(-1)
        })
    }
    wg.Wait()
    fmt.Println("20 pictures done, at most 3 at once:", most.Load() <= 3)
}
```

```text
20 pictures done, at most 3 at once: true
```

In the part about production services, you will build worker pools that also deal with errors and with stopping.

## Common mistakes

- `main` returning before goroutines finish. Wait with a `WaitGroup` or channels.
- **Deadlock:** sending on an unbuffered channel with no receiver, or ranging over a channel nobody closes. Go reports "all goroutines are asleep - deadlock!".
- Closing a channel twice, or sending on a closed channel: both panic.
- **Goroutine leaks:** a goroutine blocked forever on a channel nobody will use. Give every goroutine a way to finish.
- Calling `wg.Add` inside the goroutine instead of before starting it.

## Exercises

1. Start 10 goroutines that each compute the sum of a slice segment, and combine the results with a channel.
2. Build a three-stage pipeline: generate numbers, keep the even ones, print them.
3. Write a worker pool that "downloads" a list of URLs (simulate with `time.Sleep`) with at most 3 at once.
4. Run `go run -race` on a program where two goroutines increment one counter, and read the report.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

func main() {
    nums := make([]int, 1000)
    for i := range nums {
        nums[i] = i + 1
    }
    const parts = 10
    ch := make(chan int)
    size := len(nums) / parts
    for p := range parts {
        go func(part []int) {
            sum := 0
            for _, n := range part {
                sum += n
            }
            ch <- sum
        }(nums[p*size : (p+1)*size])
    }
    total := 0
    for range parts {
        total += <-ch
    }
    fmt.Println(total)
}
```

```text
500500
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import "fmt"

func generate(n int) <-chan int {
    out := make(chan int)
    go func() {
        defer close(out)
        for i := 1; i <= n; i++ {
            out <- i
        }
    }()
    return out
}

func even(in <-chan int) <-chan int {
    out := make(chan int)
    go func() {
        defer close(out)
        for n := range in {
            if n%2 == 0 {
                out <- n
            }
        }
    }()
    return out
}

func main() {
    for n := range even(generate(10)) {
        fmt.Print(n, " ")
    }
    fmt.Println()
}
```

```text
2 4 6 8 10
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import (
    "fmt"
    "sync"
    "time"
)

func main() {
    urls := []string{"/a", "/b", "/c", "/d", "/e"}
    jobs := make(chan int)
    sizes := make([]int, len(urls))
    var wg sync.WaitGroup
    for range 3 {
        wg.Go(func() {
            for i := range jobs {
                time.Sleep(5 * time.Millisecond) // the "download"
                sizes[i] = 100 * (i + 1)
            }
        })
    }
    for i := range urls {
        jobs <- i
    }
    close(jobs)
    wg.Wait()
    fmt.Println(sizes)
}
```

```text
[100 200 300 400 500]
```

The workers get the *position*, so that each result ends up in the right place.

</details>

<details><summary>Solution to exercise 4</summary>

Run this with `go run -race .`:

```go
// env: local
package main

import (
    "fmt"
    "sync"
)

func main() {
    n := 0
    var wg sync.WaitGroup
    for range 2 {
        wg.Go(func() {
            for range 1000 {
                n++ // read, add, write: three steps
            }
        })
    }
    wg.Wait()
    fmt.Println(n)
}
```

The report `WARNING: DATA RACE` names both lines and both goroutines. Without `-race`, you often see 2000, and sometimes less. This is what makes such mistakes so nasty: they pass your test and appear on the busiest day.

</details>

```questions
[B] What does the go keyword do?
It starts a function call as a goroutine and continues immediately with the next line, without waiting for the result.
[B] What happens to running goroutines when main ends?
They are stopped, no matter how far they are. So `main` has to wait, for example with a `WaitGroup`.
[I] What is the difference between concurrency and parallelism?
Concurrency means dealing with several tasks in overlapping time. Parallelism means that several really run at the same moment, on several cores.
[I] What is a goroutine leak?
A goroutine that waits forever, for example on a channel that nobody uses any more. It keeps its memory until the program ends.
[I] What does close do, and is it always necessary?
It tells the receivers that nothing more is coming and ends a `range` loop. If nobody waits for the end, a channel does not have to be closed.
[I] What is the difference between a goroutine and an OS thread?
A goroutine is managed by the Go runtime, starts with a tiny stack (a few KB) that grows as needed, and is multiplexed onto a few OS threads by Go's scheduler. Creating and switching goroutines is far cheaper than threads, so programs can run hundreds of thousands.
[I] Buffered or unbuffered channel?
Unbuffered channels synchronise sender and receiver: the hand-off happens at the same moment. Buffered channels decouple them up to the capacity, which smooths bursts. Start unbuffered; add a buffer when you have a measured reason.
[A] What does the scheduler do when a goroutine makes a blocking system call?
It separates the thread from its processor slot and lets another thread run the remaining goroutines. Network waiting does not even block a thread, since it goes through the network poller.
```

```quiz
[
  {"q": "What does the go keyword do?", "options": ["Compiles the function", "Runs the call concurrently in a new goroutine", "Exits the program"], "answer": 1, "why": "go f() starts f and continues immediately."},
  {"q": "Who should close a channel?", "options": ["The receiver", "The sender", "Either"], "answer": 1, "why": "Sending on a closed channel panics, so the sender closes when done."},
  {"q": "What does for v := range ch do when ch is closed and empty?", "options": ["Blocks forever", "Ends the loop", "Panics"], "answer": 1, "why": "range stops after the last value of a closed channel."}
]
```
