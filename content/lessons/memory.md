Go manages memory for you: you create values, and a **garbage collector** frees the ones nothing refers to any more. Knowing roughly how this works explains surprising bugs (shared data, leaks) and slow programs (too many allocations).

## The problem it solves

In C, the programmer has to return every piece of memory by hand. If you forget it, the program grows until it dies. If you do it too early, it reads rubbish. A large part of all security holes in the history of computers comes from this. Go does the tidying up itself, with the **garbage collector**.

**An analogy.** Picture two places in an office. Your desk is the **stack**: you put things down, and when you go home, it is cleared in one sweep. The archive in the basement is the **heap**: things there stay for as long as somebody has a note with the shelf number. At night, a caretaker goes through it, and throws away everything for which no note exists any more. The desk costs nothing. The archive means walking for you, and work for the caretaker.

You will hardly ever have to think about it while writing. But when a service needs 4 GB instead of 200 MB, you will be glad to know the picture.

## Stack and heap

- The **stack** holds each function call's local variables. It is fast, and it is cleared automatically when the function returns.
- The **heap** holds values that must outlive the function that created them, or whose size is not known in advance. The garbage collector cleans it.

## Garbage collection

A value is **reachable** if your program can still get to it through some variable. Everything unreachable is garbage and can be freed. You do not call `free`; you just stop referring to things.

## Values, pointers and escape analysis

Go variables hold **values**; a pointer holds the **address** of a value. The compiler decides whether each value lives on the stack or the heap with **escape analysis**: if a value's address outlives the function (for example you return a pointer to it), it "escapes" to the heap. Returning a pointer to a local variable is completely safe in Go.

```go
package main

import "fmt"

type Point struct{ X, Y int }

func newPoint(x, y int) *Point {
    p := Point{x, y} // escapes to the heap because its address is returned
    return &p
}

func double(p *Point) { // changes the caller's value through the pointer
    p.X *= 2
    p.Y *= 2
}

func main() {
    p := newPoint(1, 2)
    double(p)
    fmt.Println(*p, p.X)

    var nothing *Point
    fmt.Println(nothing == nil) // the zero value of a pointer is nil
}
```

See the compiler's decisions with `go build -gcflags=-m`.

## new and make

- `new(T)` allocates a zeroed `T` and returns a `*T`. `&T{}` is more common.
- `make` creates slices, maps and channels with their internal structures ready.

```go
package main

import "fmt"

func main() {
    n := new(int)          // *int pointing to 0
    *n = 42
    s := make([]int, 0, 8) // slice with room for 8
    m := make(map[string]int)
    ch := make(chan int, 1)
    fmt.Println(*n, len(s), cap(s), len(m), cap(ch))
}
```

## The garbage collector

Go uses a **concurrent mark-and-sweep** collector: it marks everything reachable while your program keeps running, then frees the rest, with pauses usually well under a millisecond. You can tune how often it runs with `GOGC` and set a soft memory limit with `GOMEMLIMIT`.

```go
package main

import (
    "fmt"
    "runtime"
)

func main() {
    var m runtime.MemStats
    data := make([][]byte, 0)
    for i := 0; i < 100; i++ {
        data = append(data, make([]byte, 10_000))
    }
    runtime.ReadMemStats(&m)
    fmt.Println("heap in use (KB) > 900:", m.HeapAlloc/1024 > 900)
    data = nil   // nothing refers to the buffers any more
    runtime.GC() // normally you never call this yourself
    runtime.ReadMemStats(&m)
    fmt.Println("GC cycles so far > 0:", m.NumGC > 0)
}
```

## Memory-friendly habits

- Pre-size slices and maps with `make(..., n)` when you know the size.
- Reuse buffers (`bytes.Buffer`, `sync.Pool`) in hot paths.
- A small sub-slice keeps its whole backing array alive; copy it if the original is huge.
- Goroutines that never finish are a memory leak; give each one a way to exit.
- Profile with `go test -memprofile` and `go tool pprof` before optimising.

## Counting trips to the basement

You can measure how many **allocations** a function makes, that is, how often it needs something from the heap:

```go
package main

import (
    "fmt"
    "testing"
)

func allocs(f func()) int { return int(testing.AllocsPerRun(100, f)) }

var keep any // a global: what is stored here must live on the heap

func main() {
    fmt.Println("append without a size:", allocs(func() {
        var s []int
        for i := range 1000 {
            s = append(s, i)
        }
        keep = s
    }) > 5)
    fmt.Println("append with a size:   ", allocs(func() {
        s := make([]int, 0, 1000)
        for i := range 1000 {
            s = append(s, i)
        }
        keep = s
    }) <= 2)
    fmt.Println("a local struct:       ", allocs(func() {
        p := struct{ x, y int }{1, 2}
        p.x += p.y
    }))
}
```

```text
append without a size: true
append with a size:    true
a local struct:        0
```

The local struct lives on the desk and costs nothing. The slice of unknown size moves again and again. One `make` with the right size saves nearly all of it.

## The small piece that holds the large one

You read a file of 100 MB, and remember only the first 10 bytes. Still, all 100 MB remain:

```go
package main

import (
    "bytes"
    "fmt"
    "runtime"
)

func heapMB() uint64 {
    runtime.GC()
    var m runtime.MemStats
    runtime.ReadMemStats(&m)
    return m.HeapAlloc >> 20
}

func main() {
    load := func() []byte { return make([]byte, 50<<20) }

    head := load()[:10] // points into the large array
    fmt.Println("with a sub-slice:", heapMB() >= 50, len(head))
    runtime.KeepAlive(head)

    small := bytes.Clone(load()[:10]) // a copy of its own
    fmt.Println("with a clone:    ", heapMB() >= 50, len(small))
    runtime.KeepAlive(small)
}
```

```text
with a sub-slice: true 10
with a clone:     false 10
```

The caretaker sees a note that points to the shelf, and he cannot throw away half of it. `Clone` copies the ten bytes, and the rest is free.

## Leaks, although somebody tidies up

The garbage collector removes what nobody can *reach*. It cannot know that you do not *need* something any more. The usual suspects:

| Leak | Remedy |
| --- | --- |
| A map used as a cache that only grows | A limit or an expiry time |
| Goroutines that wait forever | A context for each of them |
| Sub-slices of large arrays | `slices.Clone`, `bytes.Clone`, `strings.Clone` |
| Open bodies of web answers | `defer resp.Body.Close()` |

A sign for a leak is a curve that rises for days, and falls only at a restart. If it rises and falls like a saw, everything is fine: that is the caretaker at work.

## Order of the fields

A small curiosity with a real effect. The processor likes to find an `int64` at addresses that are divisible by 8, so Go leaves gaps:

```go
package main

import (
    "fmt"
    "unsafe"
)

type Wasteful struct {
    a bool
    b int64
    c bool
}

type Compact struct {
    b    int64
    a, c bool
}

func main() {
    fmt.Println(unsafe.Sizeof(Wasteful{}), unsafe.Sizeof(Compact{}))
}
```

```text
24 16
```

24 against 16 bytes. For ten values, this is irrelevant. For a hundred million it is 800 MB. Sort by size only where it pays off, otherwise sort for the reader.

## Real-world use: measure first

Never guess what needs the memory. In a running service, `net/http/pprof` shows it to you: `go tool pprof http://localhost:6060/debug/pprof/heap`, then `top`. You get a list of the functions that hold the most. Very often it is one single line, and a different one from what you thought.

In a container, set the limit for the caretaker a little below the limit of the container, for example `GOMEMLIMIT=450MiB` for 512 MiB. Then he works harder when it becomes tight, instead of letting the container be killed. The lessons about metrics and Kubernetes come back to this.

## Common mistakes

- Dereferencing a nil pointer: a panic.
- Holding a slice of a huge array, keeping all of it in memory.
- Leaking goroutines blocked forever on channels.

## Exercises

1. Predict what this program prints, then run it: two variables `a := []int{1, 2, 3}` and `b := a[:2]`, then `b = append(b, 99)`, and print `a`.
2. Write a function that returns the first line of a very long text without keeping the whole text in memory.
3. Write a cache with a limit of n entries that removes the oldest one when it is full.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

func main() {
    a := []int{1, 2, 3}
    b := a[:2]
    b = append(b, 99)
    fmt.Println(a, b)
}
```

```text
[1 2 99] [1 2 99]
```

There was still room in the array behind `b`, so the `append` overwrote the 3 in `a`.

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "fmt"
    "strings"
)

func firstLine(text string) string {
    line, _, _ := strings.Cut(text, "\n")
    return strings.Clone(line)
}

func main() {
    fmt.Println(firstLine("title\n" + strings.Repeat("long text ", 1000)))
}
```

```text
title
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import (
    "fmt"
    "slices"
)

type Cache struct {
    max   int
    data  map[string]string
    order []string
}

func (c *Cache) Set(k, v string) {
    if _, ok := c.data[k]; !ok {
        if len(c.order) == c.max {
            delete(c.data, c.order[0])
            c.order = slices.Delete(c.order, 0, 1)
        }
        c.order = append(c.order, k)
    }
    c.data[k] = v
}

func main() {
    c := &Cache{max: 2, data: map[string]string{}}
    for _, k := range []string{"a", "b", "c"} {
        c.Set(k, "x")
    }
    fmt.Println(len(c.data), c.order)
}
```

```text
2 [b c]
```

`slices.Delete` moves all other elements, which is fine for small limits. For large ones, take a linked list, as in the appendix.

</details>

```questions
[B] What is the difference between stack and heap?
The stack holds local values of running functions and is cleared automatically. The heap holds values that live longer, and the garbage collector cleans it.
[B] What does the garbage collector do?
It finds values that no variable can reach any more, and frees their memory.
[B] What does & do, and what does * do?
`&x` gives the address of x. `*p` reads or changes the value at the address p.
[I] What is escape analysis?
The compiler checks whether a value is still needed after its function has ended. If so, it goes to the heap, otherwise it stays on the stack.
[I] Is a pointer always faster than a copy?
No. Small structs are copied very quickly, while a pointer often causes an allocation and more work for the garbage collector. Measure before you change something.
[I] How does garbage collection decide what to free?
It starts from the "roots" (global variables and every goroutine's or thread's stack), follows all references, and marks what it reaches. Anything not marked is unreachable and its memory can be reused. In Go, the marking runs at the same time as your program.
[I] Can a garbage-collected program leak memory?
Yes: if it keeps references it no longer needs, such as an ever-growing cache, a global list, a sub-slice pinning a huge array, or a goroutine blocked forever, the collector must keep that memory.
[A] What do GOGC and GOMEMLIMIT control?
`GOGC` sets how much the heap may grow before the next collection, 100 percent by default. `GOMEMLIMIT` is a soft upper limit, near which the collector runs more often.
```

```quiz
[
  {"q": "Is it safe to return a pointer to a local variable in Go?", "options": ["No, it is a dangling pointer", "Yes; escape analysis moves it to the heap", "Only with new()"], "answer": 1, "why": "The compiler keeps the value alive as long as it is referenced."},
  {"q": "Which built-in creates a map ready to use?", "options": ["new", "make", "alloc"], "answer": 1, "why": "make initialises slices, maps and channels."},
  {"q": "Which setting gives the Go GC a soft memory limit?", "options": ["GOGC", "GOMEMLIMIT", "GOMAXPROCS"], "answer": 1, "why": "GOMEMLIMIT was added in Go 1.19."}
]
```

::: compare
| | Python (CPython) | Go |
| --- | --- | --- |
| Main strategy | Reference counting + cycle collector | Concurrent mark and sweep |
| Pointers | Every variable is a reference | Explicit `*T`, no arithmetic |
| Stack or heap | Objects always on the heap | Compiler decides (escape analysis) |
| Tuning | `gc` module | `GOGC`, `GOMEMLIMIT` |
:::
