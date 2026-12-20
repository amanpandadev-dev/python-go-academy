Sorting puts items in order, and it makes many other problems easy: binary search, finding duplicates, merging, scheduling. In real code you call the built-in sort. In interviews you must know how the main algorithms work and what they cost. Watch them run in **Playgrounds → Sorting and binary search**.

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

::: python
## The built-in sort

Python's `sorted()` and `list.sort()` use **Timsort** (a merge and insertion sort hybrid): O(n log n), stable, and very fast on partly sorted data.

```python
students = [("Ria", 88), ("Om", 92), ("Al", 88)]
print(sorted(students, key=lambda s: s[1], reverse=True))   # by score, high first
print(sorted(students, key=lambda s: (-s[1], s[0])))         # score desc, then name
words = ["banana", "Apple", "cherry"]
print(sorted(words, key=str.lower))
```

## Writing them yourself

```python
def insertion_sort(a):
    for i in range(1, len(a)):
        key, j = a[i], i - 1
        while j >= 0 and a[j] > key:
            a[j + 1] = a[j]               # shift right
            j -= 1
        a[j + 1] = key
    return a

def merge_sort(a):
    if len(a) <= 1:
        return a
    mid = len(a) // 2
    left, right = merge_sort(a[:mid]), merge_sort(a[mid:])
    out, i, j = [], 0, 0
    while i < len(left) and j < len(right):
        if left[i] <= right[j]:           # <= keeps it stable
            out.append(left[i]); i += 1
        else:
            out.append(right[j]); j += 1
    return out + left[i:] + right[j:]

def quick_sort(a, lo=0, hi=None):
    if hi is None:
        hi = len(a) - 1
    if lo < hi:
        pivot, i = a[hi], lo
        for j in range(lo, hi):
            if a[j] < pivot:
                a[i], a[j] = a[j], a[i]
                i += 1
        a[i], a[hi] = a[hi], a[i]          # pivot into its final place
        quick_sort(a, lo, i - 1)
        quick_sort(a, i + 1, hi)
    return a

def counting_sort(a, max_value):
    counts = [0] * (max_value + 1)
    for x in a:
        counts[x] += 1
    return [v for v, c in enumerate(counts) for _ in range(c)]

data = [38, 27, 43, 3, 9, 82, 10]
print(insertion_sort(data[:]), merge_sort(data), quick_sort(data[:]), counting_sort(data, 82))
```

```quiz-python
[
  {"q": "Which algorithm does Python's sorted() use?", "options": ["Quick sort", "Timsort", "Bubble sort"], "answer": 1, "why": "Timsort is a stable merge/insertion hybrid."},
  {"q": "How do you sort by score descending, then name ascending?", "options": ["key=lambda s: (-s[1], s[0])", "key=lambda s: (s[1], s[0]), reverse=True", "Two calls to reverse()"], "answer": 0, "why": "Negating the number flips its order while names stay ascending."},
  {"q": "What does list.sort() return?", "options": ["The sorted list", "None", "A copy"], "answer": 1, "why": "It sorts in place."}
]
```
:::

::: go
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

```quiz-go
[
  {"q": "Is slices.Sort stable?", "options": ["Yes", "No; use slices.SortStableFunc", "Only for strings"], "answer": 1, "why": "pdqsort does not keep equal items in order."},
  {"q": "What should a SortFunc comparison return when a should come first?", "options": ["true", "A negative number", "0"], "answer": 1, "why": "Negative means a < b, zero equal, positive a > b."},
  {"q": "Why copy data before calling quickSort in the example?", "options": ["quickSort sorts in place", "Go requires it", "To make it stable"], "answer": 0, "why": "In-place sorting would change the original slice."}
]
```
:::

## Common mistakes

- Writing your own sort in production code. Use the built-in one.
- Assuming a sort is stable when sorting by several fields in turn.
- Quick sort on already sorted data with "last element" pivots: O(n²). Real libraries choose pivots more carefully.

## Practice

1. Implement selection sort and count its swaps.
2. Sort a list of intervals by start time and merge the overlapping ones.
3. Sort an array of 0s, 1s and 2s in one pass (the Dutch national flag problem).
4. Find the k-th smallest element with quick select in average O(n).

## Interview questions

<details><summary>Merge sort or quick sort?</summary>

Merge sort guarantees O(n log n) and is stable but needs O(n) extra space; it suits linked lists and external sorting. Quick sort is in-place and usually faster thanks to cache-friendly access, but has an O(n²) worst case unless the pivot is chosen well.
</details>

<details><summary>Can comparison sorting beat O(n log n)?</summary>

No: any comparison-based sort needs Ω(n log n) comparisons in the worst case. Counting sort and radix sort go faster by not comparing, which only works for keys like small integers.
</details>
