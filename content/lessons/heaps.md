A **heap** always gives you its smallest item (a min-heap) or its largest (a max-heap) in O(1), and adds or removes items in O(log n). It is the standard way to build a **priority queue**: hospital triage, job scheduling, "the top 10 scores", and Dijkstra's shortest-path algorithm. Watch items bubble up and sink down in **Playgrounds → Heap**.

## The problem it solves

In a hospital, not the first in the queue is treated first, but the most urgent one. New patients arrive all the time. If you sorted the whole list after each arrival, you would do far too much: you only ever need to know *who is next*.

A **heap** does exactly this. It is only half tidy: the smallest element is always at the top, and the rest is roughly in order. This laziness makes it fast.

**An analogy.** Think of a company in which every boss is older than the people below them. You know at once who is the oldest of all. Whether the person in the third office is older than somebody in another department, you do not know, and you do not need to. If the boss leaves, a few people move up, and not the whole company is reorganised.

## The heap rule

A binary heap is a complete binary tree where every parent is smaller than (or equal to) its children. It is stored in a plain array, level by level, with no pointers:

- The children of index `i` are at `2*i + 1` and `2*i + 2`.
- The parent of index `i` is at `(i - 1) / 2`, rounded down.

```text
        1              list: [1, 3, 2, 7, 4, 5]
      /   \            index:  0  1  2  3  4  5
     3     2
    / \   /
   7   4 5
```

**Push:** put the new item at the end, then **sift up**: swap it with its parent while it is smaller.
**Pop:** take the root, move the last item to the root, then **sift down**: swap it with its smaller child while it is bigger. Each sift travels at most the height of the tree, log₂(n).

## container/heap

The `container/heap` package works with any type that implements five methods: `Len`, `Less` and `Swap` (the `sort.Interface`), plus `Push` and `Pop`, which add or remove at the end of your slice. The package does the sifting. Flip `Less` to `>` for a max-heap.

```go
package main

import (
    "container/heap"
    "fmt"
)

// IntHeap implements heap.Interface: Len, Less, Swap, Push and Pop.
type IntHeap []int

func (h IntHeap) Len() int           { return len(h) }
func (h IntHeap) Less(i, j int) bool { return h[i] < h[j] } // > here makes a max-heap
func (h IntHeap) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }
func (h *IntHeap) Push(x any)        { *h = append(*h, x.(int)) }
func (h *IntHeap) Pop() any {
    old := *h
    n := len(old)
    x := old[n-1]
    *h = old[:n-1]
    return x
}

func main() {
    h := &IntHeap{5, 1, 8}
    heap.Init(h)          // O(n)
    heap.Push(h, 3)       // O(log n)
    heap.Push(h, 2)
    fmt.Println((*h)[0])  // peek: 1
    for h.Len() > 0 {
        fmt.Print(heap.Pop(h), " ") // 1 2 3 5 8
    }
    fmt.Println()
}
```

## Build one yourself

```go
package main

import "fmt"

type MinHeap struct{ a []int }

func (h *MinHeap) Push(x int) {
    h.a = append(h.a, x)
    i := len(h.a) - 1
    for i > 0 && h.a[(i-1)/2] > h.a[i] { // sift up
        p := (i - 1) / 2
        h.a[i], h.a[p] = h.a[p], h.a[i]
        i = p
    }
}

func (h *MinHeap) Pop() int {
    top := h.a[0]
    last := len(h.a) - 1
    h.a[0] = h.a[last]
    h.a = h.a[:last]
    i := 0
    for { // sift down
        l, r, m := 2*i+1, 2*i+2, i
        if l < len(h.a) && h.a[l] < h.a[m] {
            m = l
        }
        if r < len(h.a) && h.a[r] < h.a[m] {
            m = r
        }
        if m == i {
            break
        }
        h.a[i], h.a[m] = h.a[m], h.a[i]
        i = m
    }
    return top
}

func main() {
    var h MinHeap
    for _, x := range []int{5, 1, 8, 3, 2} {
        h.Push(x)
    }
    for len(h.a) > 0 {
        fmt.Print(h.Pop(), " ")
    }
    fmt.Println()
}
```

## Classic problem: the k largest items

Keep a min-heap of size k. Each new item that beats the smallest of your k replaces it: O(n log k).

```go
package main

import (
    "container/heap"
    "fmt"
)

type IntHeap []int

func (h IntHeap) Len() int           { return len(h) }
func (h IntHeap) Less(i, j int) bool { return h[i] < h[j] }
func (h IntHeap) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }
func (h *IntHeap) Push(x any)        { *h = append(*h, x.(int)) }
func (h *IntHeap) Pop() any {
    old := *h
    x := old[len(old)-1]
    *h = old[:len(old)-1]
    return x
}

func kLargest(nums []int, k int) []int {
    h := &IntHeap{}
    for _, x := range nums {
        heap.Push(h, x)
        if h.Len() > k {
            heap.Pop(h) // drop the smallest
        }
    }
    return *h
}

func main() {
    fmt.Println(kLargest([]int{3, 1, 9, 7, 5, 8}, 3)) // 7, 8 and 9 in heap order
}
```

## A tree without pointers

A heap lies in an ordinary slice. The children of place `i` are at `2i+1` and `2i+2`. A push lets the new element rise, as long as it is smaller than its boss:

```go
package main

import "fmt"

func push(h []int, x int) []int {
    h = append(h, x)
    for i := len(h) - 1; i > 0; {
        boss := (i - 1) / 2
        if h[boss] <= h[i] {
            break
        }
        h[boss], h[i] = h[i], h[boss]
        i = boss
    }
    return h
}

func main() {
    var h []int
    for _, x := range []int{5, 9, 1, 7, 3} {
        h = push(h, x)
        fmt.Println("push", x, h)
    }
}
```

```text
push 5 [5]
push 9 [5 9]
push 1 [1 9 5]
push 7 [1 7 5 9]
push 3 [1 3 5 9 7]
```

Look at the slices: they are *not* sorted. Only the first place can be relied on.

## A generic wrapper

`container/heap` is powerful but wordy, since it was written before generics existed. Write this wrapper once, and you never have to think about it again:

```go
package main

import (
    "container/heap"
    "fmt"
)

type inner[T any] struct {
    items []T
    less  func(a, b T) bool
}

func (h inner[T]) Len() int           { return len(h.items) }
func (h inner[T]) Less(i, j int) bool { return h.less(h.items[i], h.items[j]) }
func (h inner[T]) Swap(i, j int)      { h.items[i], h.items[j] = h.items[j], h.items[i] }
func (h *inner[T]) Push(x any)        { h.items = append(h.items, x.(T)) }
func (h *inner[T]) Pop() any {
    last := len(h.items) - 1
    x := h.items[last]
    h.items = h.items[:last]
    return x
}

type PQ[T any] struct{ h inner[T] }

func NewPQ[T any](less func(a, b T) bool) *PQ[T] { return &PQ[T]{inner[T]{less: less}} }
func (q *PQ[T]) Push(x T)                        { heap.Push(&q.h, x) }
func (q *PQ[T]) Pop() T                          { return heap.Pop(&q.h).(T) }
func (q *PQ[T]) Len() int                        { return q.h.Len() }

type Job struct {
    Name     string
    Priority int
}

func main() {
    q := NewPQ(func(a, b Job) bool { return a.Priority > b.Priority }) // largest first
    q.Push(Job{"newsletter", 1})
    q.Push(Job{"server down", 9})
    q.Push(Job{"invoice", 5})
    for q.Len() > 0 {
        fmt.Println(q.Pop().Name)
    }
}
```

```text
server down
invoice
newsletter
```

A trap for newcomers: call `heap.Push(h, x)`, not `h.Push(x)`. The method only appends, and the function also puts things in order.

## The best three of a million

For the three *largest*, you need a small heap with the *smallest* of them at the top. It is the one that has to go when somebody better comes:

```go
package main

import (
    "container/heap"
    "fmt"
    "math/rand/v2"
    "slices"
)

type ints []int

func (h ints) Len() int           { return len(h) }
func (h ints) Less(i, j int) bool { return h[i] < h[j] }
func (h ints) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }
func (h *ints) Push(x any)        { *h = append(*h, x.(int)) }
func (h *ints) Pop() any          { o := *h; x := o[len(o)-1]; *h = o[:len(o)-1]; return x }

func main() {
    r := rand.New(rand.NewPCG(1, 1))
    best := &ints{}
    all := make([]int, 0, 100_000)
    for range 100_000 {
        x := r.IntN(1_000_000)
        all = append(all, x)
        if best.Len() < 3 {
            heap.Push(best, x)
        } else if x > (*best)[0] {
            (*best)[0] = x
            heap.Fix(best, 0) // cheaper than Pop and Push
        }
    }
    slices.Sort(all)
    slices.Sort(*best)
    fmt.Println(slices.Equal(*best, all[len(all)-3:]))
}
```

```text
true
```

Only three values are in the heap, no matter how long the stream is.

## Real-world use: timers

What must be done next? The Go runtime itself keeps all your timers and `time.After` calls in heaps, sorted by time. A small scheduler works in the same way: take out the earliest, do it, and put it back with its next time. In a service with several copies, use the database or a cloud scheduler instead, otherwise each copy sends the same mail.

## Common mistakes

- Calling `h.Push(x)` (your method) instead of `heap.Push(h, x)` (the package function) skips the sifting.
- Forgetting `heap.Init(h)` after filling the slice by hand.
- Expecting the slice to be fully sorted. Only index 0 is guaranteed to be the smallest.

## Exercises

1. Merge k sorted slices into one sorted slice with a heap.
2. Build a priority queue of structs `{Name string; Priority int}`.
3. Keep a running median of a stream of numbers with two heaps.
4. Write heap sort.

<details><summary>Solution to exercise 1</summary>

```go
package main

import (
    "container/heap"
    "fmt"
)

type cur struct{ val, list, pos int }
type curs []cur

func (h curs) Len() int           { return len(h) }
func (h curs) Less(i, j int) bool { return h[i].val < h[j].val }
func (h curs) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }
func (h *curs) Push(x any)        { *h = append(*h, x.(cur)) }
func (h *curs) Pop() any          { o := *h; x := o[len(o)-1]; *h = o[:len(o)-1]; return x }

func merge(lists [][]int) (out []int) {
    h := &curs{}
    for i, l := range lists {
        if len(l) > 0 {
            *h = append(*h, cur{l[0], i, 0})
        }
    }
    heap.Init(h)
    for h.Len() > 0 {
        c := heap.Pop(h).(cur)
        out = append(out, c.val)
        if l := lists[c.list]; c.pos+1 < len(l) {
            heap.Push(h, cur{l[c.pos+1], c.list, c.pos + 1})
        }
    }
    return out
}

func main() { fmt.Println(merge([][]int{{1, 5, 9}, {2, 3}, {}, {4, 10}})) }
```

```text
[1 2 3 4 5 9 10]
```

</details>

<details><summary>Solution to exercise 2</summary>

The type `PQ` in the section "A generic wrapper" together with `Job` is the complete solution. If two jobs have the same priority and the earlier one should win, add a counter to `Job`, and compare it second.

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import (
    "container/heap"
    "fmt"
)

type ints []int

func (h ints) Len() int           { return len(h) }
func (h ints) Less(i, j int) bool { return h[i] < h[j] }
func (h ints) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }
func (h *ints) Push(x any)        { *h = append(*h, x.(int)) }
func (h *ints) Pop() any          { o := *h; x := o[len(o)-1]; *h = o[:len(o)-1]; return x }

type Median struct{ low, high ints } // low: the smaller half, stored negative

func (m *Median) Add(x int) {
    heap.Push(&m.low, -x)
    heap.Push(&m.high, -heap.Pop(&m.low).(int))
    if len(m.high) > len(m.low) {
        heap.Push(&m.low, -heap.Pop(&m.high).(int))
    }
}

func (m *Median) Value() float64 {
    if len(m.low) > len(m.high) {
        return float64(-m.low[0])
    }
    return float64(m.high[0]-m.low[0]) / 2
}

func main() {
    var m Median
    for _, x := range []int{5, 2, 9, 1} {
        m.Add(x)
        fmt.Println(x, "->", m.Value())
    }
}
```

```text
5 -> 5
2 -> 3.5
9 -> 5
1 -> 3.5
```

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import "fmt"

func down(a []int, i, n int) {
    for {
        c := 2*i + 1
        if c >= n {
            return
        }
        if c+1 < n && a[c+1] > a[c] {
            c++
        }
        if a[i] >= a[c] {
            return
        }
        a[i], a[c] = a[c], a[i]
        i = c
    }
}

func heapSort(a []int) {
    for i := len(a)/2 - 1; i >= 0; i-- {
        down(a, i, len(a)) // a max-heap
    }
    for n := len(a) - 1; n > 0; n-- {
        a[0], a[n] = a[n], a[0] // the largest to the end
        down(a, 0, n)
    }
}

func main() {
    a := []int{5, 2, 9, 1, 7}
    heapSort(a)
    fmt.Println(a)
}
```

```text
[1 2 5 7 9]
```

It needs no additional memory. Go's own `slices.Sort` falls back to heap sort when its quick sort meets a bad case.

</details>

```questions
[B] What is always true in a min-heap?
Every element is smaller than or equal to its children, so the smallest is at the top.
[B] What do push and pop cost?
O(log n) each. Looking at the first element is O(1).
[I] What is the difference between h.Push(x) and heap.Push(h, x)?
The method only appends to the slice. The function calls it and then restores the order of the heap.
[I] How do you find the k largest elements of a stream?
Keep a min-heap of size k and replace its top whenever a larger value comes. It needs O(n log k) time and O(k) memory.
[I] What does heap.Fix do?
It restores the order after you changed one element in place. That is cheaper than removing and adding it.
[I] What does heap.Init cost?
O(n), which is less than pushing n elements one by one.
[I] Heap or balanced BST for a priority queue?
A heap: O(1) access to the minimum, a simpler array layout, and better memory locality. A BST is better when you also need to search for arbitrary items or walk them in order.
[A] How do you change the priority of an element deep in the heap?
Keep its current index in the element, update it in `Swap`, and call `heap.Fix` or `heap.Remove` with this index.
```

```quiz
[
  {"q": "In a min-heap stored in a list, where is the smallest item?", "options": ["At index 0", "At the last index", "Anywhere"], "answer": 0, "why": "The root, index 0, is always the minimum."},
  {"q": "What are the children of index 3 in a list-based heap?", "options": ["4 and 5", "6 and 7", "7 and 8"], "answer": 2, "why": "2*3+1 = 7 and 2*3+2 = 8."},
  {"q": "Which call adds x to a container/heap h correctly?", "options": ["h.Push(x)", "heap.Push(h, x)", "append(h, x)"], "answer": 1, "why": "heap.Push calls your Push and then sifts the item into place."}
]
```
