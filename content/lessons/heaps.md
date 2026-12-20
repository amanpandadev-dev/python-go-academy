A **heap** always gives you its smallest item (a min-heap) or its largest (a max-heap) in O(1), and adds or removes items in O(log n). It is the standard way to build a **priority queue**: hospital triage, job scheduling, "the top 10 scores", and Dijkstra's shortest-path algorithm. Watch items bubble up and sink down in **Playgrounds → Heap**.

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

::: python
## heapq

The `heapq` module turns a plain list into a min-heap. For a max-heap, push negated values. Tuples compare by their first item, which makes `(priority, task)` a simple priority queue.

```python
import heapq

h = []
for x in [5, 1, 8, 3, 2]:
    heapq.heappush(h, x)          # O(log n)
print(h[0])                       # peek at the smallest: 1
print(heapq.heappop(h))           # remove the smallest: 1
print(heapq.heappop(h))           # 2

nums = [9, 4, 7, 1]
heapq.heapify(nums)               # turn a list into a heap in O(n)
print(heapq.nsmallest(2, [9, 4, 7, 1]), heapq.nlargest(2, [9, 4, 7, 1]))

# Max-heap trick: store negatives
mx = []
for x in [5, 1, 8]:
    heapq.heappush(mx, -x)
print(-mx[0])                     # 8

# Priority queue of (priority, task); smaller number = more urgent
tasks = []
heapq.heappush(tasks, (2, "write report"))
heapq.heappush(tasks, (1, "fix outage"))
print(heapq.heappop(tasks))       # (1, 'fix outage')
```

## Build one yourself

```python
class MinHeap:
    def __init__(self):
        self.a = []

    def push(self, x):
        a = self.a
        a.append(x)
        i = len(a) - 1
        while i > 0 and a[(i - 1) // 2] > a[i]:          # sift up
            p = (i - 1) // 2
            a[i], a[p] = a[p], a[i]
            i = p

    def pop(self):
        a = self.a
        top = a[0]
        last = a.pop()
        if a:
            a[0] = last
            i = 0
            while True:                                   # sift down
                l, r, m = 2 * i + 1, 2 * i + 2, i
                if l < len(a) and a[l] < a[m]: m = l
                if r < len(a) and a[r] < a[m]: m = r
                if m == i:
                    break
                a[i], a[m] = a[m], a[i]
                i = m
        return top

h = MinHeap()
for x in [5, 1, 8, 3, 2]:
    h.push(x)
print([h.pop() for _ in range(5)])    # [1, 2, 3, 5, 8]
```

## Classic problem: the k largest items

Keep a min-heap of size k. Each new item that beats the smallest of your k replaces it: O(n log k).

```python
import heapq

def k_largest(nums, k):
    h = []
    for x in nums:
        heapq.heappush(h, x)
        if len(h) > k:
            heapq.heappop(h)          # drop the smallest
    return sorted(h, reverse=True)

print(k_largest([3, 1, 9, 7, 5, 8], 3))   # [9, 8, 7]
```

## Common mistakes

- `heapq` only makes min-heaps. Push negated numbers for a max-heap.
- Tuples whose first values tie and whose second values cannot be compared (such as dicts) raise `TypeError`. Add a counter as a tie-breaker: `(priority, count, item)`.
- Expecting the heap list to be fully sorted. Only `h[0]` is guaranteed to be the smallest.

## Practice

1. Merge k sorted lists into one sorted list with a heap (`heapq.merge` exists; write it yourself).
2. Find the k most frequent words in a text.
3. Keep a running median of a stream of numbers with two heaps.
4. Write heap sort: heapify, then pop every item.

## Interview questions

<details><summary>Why is heapify O(n) rather than O(n log n)?</summary>

It sifts down from the last parent backwards. Most nodes are near the bottom and sift only a step or two; only a few near the top travel far. The total work adds up to a constant times n.
</details>

```quiz-python
[
  {"q": "In a min-heap stored in a list, where is the smallest item?", "options": ["At index 0", "At the last index", "Anywhere"], "answer": 0, "why": "The root, index 0, is always the minimum."},
  {"q": "What are the children of index 3 in a list-based heap?", "options": ["4 and 5", "6 and 7", "7 and 8"], "answer": 2, "why": "2*3+1 = 7 and 2*3+2 = 8."},
  {"q": "How do you make a max-heap with Python's heapq?", "options": ["heapq.maxheap()", "Push negated values", "Sort the list in reverse"], "answer": 1, "why": "heapq only provides min-heaps, so store -x and negate when you pop."}
]
```
:::

::: go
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

## Common mistakes

- Calling `h.Push(x)` (your method) instead of `heap.Push(h, x)` (the package function) skips the sifting.
- Forgetting `heap.Init(h)` after filling the slice by hand.
- Expecting the slice to be fully sorted. Only index 0 is guaranteed to be the smallest.

## Practice

1. Merge k sorted slices into one sorted slice with a heap.
2. Build a priority queue of structs `{Name string; Priority int}`.
3. Keep a running median of a stream of numbers with two heaps.
4. Write heap sort.

## Interview questions

<details><summary>Heap or balanced BST for a priority queue?</summary>

A heap: O(1) access to the minimum, a simpler array layout, and better memory locality. A BST is better when you also need to search for arbitrary items or walk them in order.
</details>

```quiz-go
[
  {"q": "In a min-heap stored in a list, where is the smallest item?", "options": ["At index 0", "At the last index", "Anywhere"], "answer": 0, "why": "The root, index 0, is always the minimum."},
  {"q": "What are the children of index 3 in a list-based heap?", "options": ["4 and 5", "6 and 7", "7 and 8"], "answer": 2, "why": "2*3+1 = 7 and 2*3+2 = 8."},
  {"q": "Which call adds x to a container/heap h correctly?", "options": ["h.Push(x)", "heap.Push(h, x)", "append(h, x)"], "answer": 1, "why": "heap.Push calls your Push and then sifts the item into place."}
]
```
:::
