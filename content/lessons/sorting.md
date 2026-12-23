Sorting puts items in order, and it makes many other problems easy: binary search, finding duplicates, merging, scheduling. In real code you call the built-in sort. If you want to understand it, you must know how the main algorithms work and what they cost. Watch them run in **Playgrounds → Sorting and binary search**.

| Algorithm | Best | Average | Worst | Extra space | Stable |
| --- | --- | --- | --- | --- | --- |
| Bubble sort | O(n) | O(n²) | O(n²) | O(1) | Yes |
| Selection sort | O(n²) | O(n²) | O(n²) | O(1) | No |
| Insertion sort | O(n) | O(n²) | O(n²) | O(1) | Yes |
| Merge sort | O(n log n) | O(n log n) | O(n log n) | O(n) | Yes |
| Quick sort | O(n log n) | O(n log n) | O(n²) | O(log n) | No |
| Heap sort | O(n log n) | O(n log n) | O(n log n) | O(1) | No |
| Counting sort | O(n + k) | O(n + k) | O(n + k) | O(k) | Yes |

**Stable** means equal items keep their original order, which matters when you sort by one field after another.

- **Insertion sort** is fast on small or nearly sorted data, so real libraries use it for short runs.
- **Merge sort** splits in half, sorts each half, and merges: always O(n log n), but needs O(n) extra memory.
- **Quick sort** picks a pivot, puts smaller items left and larger right, and recurses. Fast in practice; a bad pivot gives O(n²).
- **Counting sort** beats O(n log n) when values are small integers in a known range k.

## The problem it solves

A list of prices, from cheap to expensive. The newest order at the top. The five best hits. Order is what people want to see, and it also makes other tasks easier: duplicates lie next to each other, the middle is the median, and searching becomes lightning fast.

**An analogy.** How do you sort the cards in your hand? You take one after the other, and push it into the right place. That is *insertion sort*. With 7 cards, it is perfect. With 700 exam papers, you would make small piles, sort each one, and then lay two sorted piles together, always taking the smaller of the two top sheets. That is *merge sort*.

In daily work, you call `slices.Sort`. You learn the algorithms because their ideas, *divide* and *merge*, are everywhere.

## The built-in sort

`slices.Sort` (Go 1.21+) sorts any ordered type with **pdqsort**, a fast quick sort variant: O(n log n), not stable. `slices.SortStableFunc` keeps equal items in order.

```go
package main

import (
    "cmp"
    "fmt"
    "slices"
    "strings"
)

type Student struct {
    Name  string
    Score int
}

func main() {
    nums := []int{5, 2, 9, 1}
    slices.Sort(nums)
    fmt.Println(nums)

    students := []Student{{"Ria", 88}, {"Om", 92}, {"Al", 88}}
    slices.SortStableFunc(students, func(a, b Student) int {
        if c := cmp.Compare(b.Score, a.Score); c != 0 { // score descending
            return c
        }
        return cmp.Compare(a.Name, b.Name) // then name ascending
    })
    fmt.Println(students)

    words := []string{"banana", "Apple", "cherry"}
    slices.SortFunc(words, func(a, b string) int { return cmp.Compare(strings.ToLower(a), strings.ToLower(b)) })
    fmt.Println(words)
}
```

## Writing them yourself

```go
package main

import "fmt"

func insertionSort(a []int) {
    for i := 1; i < len(a); i++ {
        key, j := a[i], i-1
        for j >= 0 && a[j] > key {
            a[j+1] = a[j]
            j--
        }
        a[j+1] = key
    }
}

func mergeSort(a []int) []int {
    if len(a) <= 1 {
        return a
    }
    mid := len(a) / 2
    left, right := mergeSort(a[:mid]), mergeSort(a[mid:])
    out := make([]int, 0, len(a))
    i, j := 0, 0
    for i < len(left) && j < len(right) {
        if left[i] <= right[j] {
            out = append(out, left[i])
            i++
        } else {
            out = append(out, right[j])
            j++
        }
    }
    out = append(out, left[i:]...)
    return append(out, right[j:]...)
}

func quickSort(a []int, lo, hi int) {
    if lo >= hi {
        return
    }
    pivot, i := a[hi], lo
    for j := lo; j < hi; j++ {
        if a[j] < pivot {
            a[i], a[j] = a[j], a[i]
            i++
        }
    }
    a[i], a[hi] = a[hi], a[i]
    quickSort(a, lo, i-1)
    quickSort(a, i+1, hi)
}

func main() {
    data := []int{38, 27, 43, 3, 9, 82, 10}
    a := append([]int(nil), data...)
    insertionSort(a)
    b := append([]int(nil), data...)
    quickSort(b, 0, len(b)-1)
    fmt.Println(a, mergeSort(data), b)
}
```

## Sorting by several rules

The comparison function returns a negative number, zero or a positive number, for "a first", "equal" and "b first". `cmp.Or` takes the first result that is not zero:

```go
package main

import (
    "cmp"
    "fmt"
    "slices"
    "strings"
)

type Order struct {
    City  string
    Total int
}

func main() {
    o := []Order{{"Pune", 50}, {"Agra", 20}, {"Pune", 90}, {"Agra", 70}}
    slices.SortFunc(o, func(a, b Order) int {
        return cmp.Or(
            strings.Compare(a.City, b.City), // city: A to Z
            cmp.Compare(b.Total, a.Total),   // total: largest first, so b before a
        )
    })
    fmt.Println(o)
}
```

```text
[{Agra 70} {Agra 20} {Pune 90} {Pune 50}]
```

Do not write `return a.Total - b.Total`. With very large and very negative numbers, the subtraction overflows, and the order is wrong. `cmp.Compare` is just as short and always right.

`SortFunc` does not promise to keep the order of equal elements. If you need that, take `slices.SortStableFunc`. A stable sort matters for example if a list was already sorted by date, and you now group it by city.

## Merging: the part you will really need

Two sorted lists become one, in a single pass:

```go
package main

import (
    "fmt"
    "strings"
)

func merge(a, b []int) []int {
    out := make([]int, 0, len(a)+len(b))
    for len(a) > 0 && len(b) > 0 {
        if a[0] <= b[0] {
            out, a = append(out, a[0]), a[1:]
        } else {
            out, b = append(out, b[0]), b[1:]
        }
    }
    return append(append(out, a...), b...)
}

func sortAll(x []int, depth int) []int {
    if len(x) < 2 {
        return x
    }
    l, r := sortAll(x[:len(x)/2], depth+1), sortAll(x[len(x)/2:], depth+1)
    out := merge(l, r)
    fmt.Printf("%s%v + %v -> %v\n", strings.Repeat("  ", depth), l, r, out)
    return out
}

func main() { sortAll([]int{5, 2, 9, 1, 7}, 0) }
```

```text
  [5] + [2] -> [2 5]
    [1] + [7] -> [1 7]
  [9] + [1 7] -> [1 7 9]
[2 5] + [1 7 9] -> [1 2 5 7 9]
```

Halving gives log n levels, and on each level every element is touched once: O(n log n). No algorithm that only compares can do better.

You need the merging when data is larger than the memory. Sort pieces, write each one to the disk, and then merge the files, reading only one line of each at a time. This is called **external sorting**, and databases do it when `ORDER BY` does not fit into their working memory.

## Without comparing, it is faster

If you know that all values lie in a small range, count them instead:

```go
package main

import "fmt"

func countingSort(a []uint8) {
    var count [256]int
    for _, x := range a {
        count[x]++
    }
    i := 0
    for v, n := range count {
        for range n {
            a[i] = uint8(v)
            i++
        }
    }
}

func main() {
    a := []uint8{200, 3, 7, 3, 0, 255}
    countingSort(a)
    fmt.Println(a)
}
```

```text
[0 3 3 7 200 255]
```

## Should you sort in Go or in the database?

In the database, nearly always. It has an index in which the rows are already in order, and it only has to send the first 20 over the network. If you load 100,000 rows to sort them in Go and show 20, you have done everything wrong that is possible. Sort in Go when the data comes from several sources, or when the rule cannot be expressed in SQL.

And never let a user's text get into `ORDER BY` directly. Placeholders such as `$1` do not work for column names. Use a list of what is allowed:

```go
package main

import "fmt"

func orderBy(wanted string) string {
    allowed := map[string]string{"price": "price ASC, id", "newest": "created DESC, id"}
    if s, ok := allowed[wanted]; ok {
        return s
    }
    return "id"
}

func main() {
    fmt.Println(orderBy("newest"), "|", orderBy("id; DROP TABLE orders"))
}
```

```text
created DESC, id | id
```

The `id` at the end makes the order unambiguous. Without it, rows with the same price can swap places between two pages, and customers see one article twice and another never.

## Common mistakes

- Writing your own sort in production code. Use the built-in one.
- Assuming a sort is stable when sorting by several fields in turn.
- Quick sort on already sorted data with "last element" pivots: O(n²). Real libraries choose pivots more carefully.

## Exercises

1. Implement selection sort and count its swaps.
2. Sort a list of intervals by start time and merge the overlapping ones.
3. Sort an array of 0s, 1s and 2s in one pass (the Dutch national flag problem).
4. Find the k-th smallest element with quick select in average O(n).

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

func selection(a []int) (swaps int) {
    for i := range a {
        low := i
        for j := i + 1; j < len(a); j++ {
            if a[j] < a[low] {
                low = j
            }
        }
        if low != i {
            a[i], a[low] = a[low], a[i]
            swaps++
        }
    }
    return swaps
}

func main() {
    a := []int{5, 2, 9, 1, 7}
    fmt.Println(selection(a), a)
}
```

```text
3 [1 2 5 7 9]
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "cmp"
    "fmt"
    "slices"
)

type Span struct{ From, To int }

func merge(s []Span) (out []Span) {
    slices.SortFunc(s, func(a, b Span) int { return cmp.Compare(a.From, b.From) })
    for _, x := range s {
        if n := len(out); n > 0 && x.From <= out[n-1].To {
            out[n-1].To = max(out[n-1].To, x.To)
        } else {
            out = append(out, x)
        }
    }
    return out
}

func main() { fmt.Println(merge([]Span{{8, 10}, {1, 3}, {2, 6}, {15, 18}})) }
```

```text
[{1 6} {8 10} {15 18}]
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

func colours(a []int) {
    lo, i, hi := 0, 0, len(a)-1
    for i <= hi {
        switch a[i] {
        case 0:
            a[lo], a[i] = a[i], a[lo]
            lo++
            i++
        case 2:
            a[hi], a[i] = a[i], a[hi]
            hi-- // do not move i: the new value is unknown
        default:
            i++
        }
    }
}

func main() {
    a := []int{2, 0, 2, 1, 1, 0}
    colours(a)
    fmt.Println(a)
}
```

```text
[0 0 1 1 2 2]
```

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import (
    "fmt"
    "math/rand/v2"
)

func kth(a []int, k int) int {
    p := a[rand.IntN(len(a))]
    var small, large []int
    equal := 0
    for _, x := range a {
        switch {
        case x < p:
            small = append(small, x)
        case x > p:
            large = append(large, x)
        default:
            equal++
        }
    }
    switch {
    case k <= len(small):
        return kth(small, k)
    case k <= len(small)+equal:
        return p
    }
    return kth(large, k-len(small)-equal)
}

func main() { fmt.Println(kth([]int{7, 1, 5, 3, 9}, 2), kth([]int{7, 1, 5, 3, 9}, 5)) }
```

```text
3 9
```

Only one of the two parts is followed: n + n/2 + n/4 + ... is about 2n on average.

</details>

```questions
[B] How do you sort a slice of numbers in Go?
With `slices.Sort(nums)`. It changes the slice itself.
[B] How do you sort a slice of structs?
With `slices.SortFunc` and a function that compares two elements and returns a negative number, zero or a positive number.
[I] What does stable mean?
Equal elements keep their order. In Go, `SortStableFunc` guarantees it, `SortFunc` does not.
[I] Why not write return a - b as a comparison?
The subtraction can overflow and then gives the wrong sign. Use `cmp.Compare`.
[I] What is external sorting?
Sorting data that does not fit into memory: sort pieces, store them on the disk, and merge them.
[I] Why does a list with pages need a unique last sort column?
Otherwise rows with equal values have no fixed order, and can appear on two pages or on none.
[I] Merge sort or quick sort?
Merge sort guarantees O(n log n) and is stable but needs O(n) extra space; it suits linked lists and external sorting. Quick sort is in-place and usually faster thanks to cache-friendly access, but has an O(n²) worst case unless the pivot is chosen well.
[I] Can comparison sorting beat O(n log n)?
No: any comparison-based sort needs Ω(n log n) comparisons in the worst case. Counting sort and radix sort go faster by not comparing, which only works for keys like small integers.
[A] Which algorithm does slices.Sort use?
Pattern-defeating quicksort: quick sort that recognises patterns such as sorted input, uses insertion sort for small parts, and switches to heap sort in bad cases, so that O(n log n) is guaranteed.
```

```quiz
[
  {"q": "Is slices.Sort stable?", "options": ["Yes", "No; use slices.SortStableFunc", "Only for strings"], "answer": 1, "why": "pdqsort does not keep equal items in order."},
  {"q": "What should a SortFunc comparison return when a should come first?", "options": ["true", "A negative number", "0"], "answer": 1, "why": "Negative means a < b, zero equal, positive a > b."},
  {"q": "Why copy data before calling quickSort in the example?", "options": ["quickSort sorts in place", "Go requires it", "To make it stable"], "answer": 0, "why": "In-place sorting would change the original slice."}
]
```
