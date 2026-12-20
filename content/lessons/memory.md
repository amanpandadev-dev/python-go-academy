Both languages manage memory for you: you create values, and a **garbage collector** frees the ones nothing refers to any more. Knowing roughly how this works explains surprising bugs (shared data, leaks) and slow programs (too many allocations).

## Stack and heap

- The **stack** holds each function call's local variables. It is fast, and it is cleared automatically when the function returns.
- The **heap** holds values that must outlive the function that created them, or whose size is not known in advance. The garbage collector cleans it.

## Garbage collection

A value is **reachable** if your program can still get to it through some variable. Everything unreachable is garbage and can be freed. You do not call `free`; you just stop referring to things.

::: python
## Everything is an object on the heap

In Python every value is an object, and variables are references to objects. `id(x)` shows an object's identity.

```python
a = [1, 2, 3]
b = a                        # a second reference to the same list
print(id(a) == id(b))
b = None                     # one reference fewer; the list is still alive through a
```

## Reference counting plus a cycle collector

CPython keeps a **reference count** on every object and frees it the moment the count drops to zero. Objects that refer to each other in a cycle never reach zero, so a separate **cycle collector** (the `gc` module) finds and frees them.

```python
import sys, gc

x = []
print(sys.getrefcount(x))    # at least 2: x, plus the temporary argument

class Node:
    def __init__(self):
        self.other = None

a, b = Node(), Node()
a.other, b.other = b, a      # a reference cycle
del a, b                     # unreachable, but the counts are not zero
print("collected:", gc.collect() >= 2)
```

## Memory-friendly habits

```python
import sys

print(sys.getsizeof([0] * 1000), sys.getsizeof(range(1000)))   # list vs lazy range

class PointSlots:
    __slots__ = ("x", "y")   # no per-object __dict__: much smaller for millions of objects
    def __init__(self, x, y):
        self.x, self.y = x, y

class Point:
    def __init__(self, x, y):
        self.x, self.y = x, y

print(hasattr(PointSlots(1, 2), "__dict__"), hasattr(Point(1, 2), "__dict__"))
```

- Use generators instead of building huge lists.
- Use `__slots__` for classes with millions of instances.
- Watch for caches and global lists that keep growing: memory "leaks" in Python are usually references you forgot about.
- `tracemalloc` (standard library) shows which lines allocate the most memory.

## Common mistakes

- Assuming `b = a` copies a list or object.
- Unbounded caches (`@cache` on a function called with ever-new arguments).
- Relying on `__del__` for cleanup; use `with` and context managers instead.

```quiz-python
[
  {"q": "When does CPython free an object without cycles?", "options": ["At program exit", "When its reference count reaches zero", "Every 10 seconds"], "answer": 1, "why": "Reference counting frees it immediately."},
  {"q": "What does the gc module's cycle collector handle?", "options": ["Objects that refer to each other in a cycle", "Integers", "Files"], "answer": 0, "why": "Cycles keep reference counts above zero."},
  {"q": "What does __slots__ save?", "options": ["CPU time only", "The per-object __dict__", "Disk space"], "answer": 1, "why": "Attributes are stored in fixed slots."}
]
```
:::

::: go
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

## Common mistakes

- Dereferencing a nil pointer: a panic.
- Holding a slice of a huge array, keeping all of it in memory.
- Leaking goroutines blocked forever on channels.

```quiz-go
[
  {"q": "Is it safe to return a pointer to a local variable in Go?", "options": ["No, it is a dangling pointer", "Yes; escape analysis moves it to the heap", "Only with new()"], "answer": 1, "why": "The compiler keeps the value alive as long as it is referenced."},
  {"q": "Which built-in creates a map ready to use?", "options": ["new", "make", "alloc"], "answer": 1, "why": "make initialises slices, maps and channels."},
  {"q": "Which setting gives the Go GC a soft memory limit?", "options": ["GOGC", "GOMEMLIMIT", "GOMAXPROCS"], "answer": 1, "why": "GOMEMLIMIT was added in Go 1.19."}
]
```
:::

## Interview questions

<details><summary>How does garbage collection decide what to free?</summary>

It starts from the "roots" (global variables and every goroutine's or thread's stack), follows all references, and marks what it reaches. Anything not marked is unreachable and its memory can be reused. CPython additionally frees objects immediately when their reference count reaches zero.
</details>

<details><summary>Can a garbage-collected program leak memory?</summary>

Yes: if it keeps references it no longer needs, such as an ever-growing cache, a global list, a sub-slice pinning a huge array, or a goroutine blocked forever, the collector must keep that memory.
</details>

::: compare
| | Python (CPython) | Go |
| --- | --- | --- |
| Main strategy | Reference counting + cycle collector | Concurrent mark and sweep |
| Pointers | Every variable is a reference | Explicit `*T`, no arithmetic |
| Stack or heap | Objects always on the heap | Compiler decides (escape analysis) |
| Tuning | `gc` module | `GOGC`, `GOMEMLIMIT` |
:::
