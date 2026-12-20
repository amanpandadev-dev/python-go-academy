Searching finds an item, or the position where it belongs. **Linear search** checks every item: O(n), and works on anything. **Binary search** needs sorted data and halves the search range each step: O(log n), so a million items need only 20 checks. Watch it in **Playgrounds → Sorting and binary search**.

## Binary search, step by step

Keep `lo` and `hi`, the range that could still contain the target. Look at the middle: if it is too small, the target must be to the right; if too big, to the left. Stop when found, or when the range is empty.

The off-by-one details are where bugs hide. Use one consistent template: here, an inclusive range `lo..hi` and the loop `while lo <= hi`.

::: python
## Linear and binary search

```python
def linear_search(items, target):
    for i, x in enumerate(items):
        if x == target:
            return i
    return -1

def binary_search(arr, target):
    lo, hi = 0, len(arr) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if arr[mid] == target:
            return mid
        if arr[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1

nums = [2, 5, 8, 12, 16, 23, 38]
print(linear_search(nums, 16), binary_search(nums, 23), binary_search(nums, 7))
```

## The bisect module

`bisect_left` returns the first position where a value could be inserted to keep the list sorted (C++ `lower_bound`); `bisect_right` returns the position after any equal values.

```python
import bisect

a = [1, 3, 3, 3, 7]
print(bisect.bisect_left(a, 3), bisect.bisect_right(a, 3))   # 1 4
print(bisect.bisect_right(a, 3) - bisect.bisect_left(a, 3))  # count of 3s: 3
bisect.insort(a, 5)                                           # insert keeping order
print(a)
```

## Binary search on the answer

Many problems ask for the smallest value that satisfies a condition, where the condition is false up to some point and true after it. Binary search the **answer** instead of an array.

```python
def min_capacity(weights, days):
    """Smallest ship capacity that ships all packages within `days` days."""
    def fits(cap):
        need, load = 1, 0
        for w in weights:
            if load + w > cap:
                need, load = need + 1, 0
            load += w
        return need <= days

    lo, hi = max(weights), sum(weights)
    while lo < hi:                      # find the first capacity where fits() is True
        mid = (lo + hi) // 2
        if fits(mid):
            hi = mid
        else:
            lo = mid + 1
    return lo

print(min_capacity([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5))   # 15
```

```quiz-python
[
  {"q": "What does bisect.bisect_left([1, 3, 3, 7], 3) return?", "options": ["1", "2", "3"], "answer": 0, "why": "The first index where 3 could be inserted is before the existing 3s."},
  {"q": "What must be true of the data for binary search?", "options": ["It must be sorted", "It must have no duplicates", "It must be a set"], "answer": 0, "why": "Halving relies on order."},
  {"q": "How many steps does binary search need for 1,000,000 items?", "options": ["About 20", "About 1,000", "About 500,000"], "answer": 0, "why": "log₂(10⁶) ≈ 20."}
]
```
:::

::: go
## Linear and binary search

`lo + (hi-lo)/2` avoids integer overflow on huge ranges; in Go ints are 64-bit, but it is a good habit.

```go
package main

import "fmt"

func linearSearch(items []int, target int) int {
    for i, x := range items {
        if x == target {
            return i
        }
    }
    return -1
}

func binarySearch(arr []int, target int) int {
    lo, hi := 0, len(arr)-1
    for lo <= hi {
        mid := lo + (hi-lo)/2
        switch {
        case arr[mid] == target:
            return mid
        case arr[mid] < target:
            lo = mid + 1
        default:
            hi = mid - 1
        }
    }
    return -1
}

func main() {
    nums := []int{2, 5, 8, 12, 16, 23, 38}
    fmt.Println(linearSearch(nums, 16), binarySearch(nums, 23), binarySearch(nums, 7))
}
```

## slices.BinarySearch and sort.Search

`slices.BinarySearch` returns the position where the target is or would be, and whether it was found. `sort.Search(n, f)` finds the first index where `f` becomes true, which is the "binary search on a condition" tool.

```go
package main

import (
    "fmt"
    "slices"
    "sort"
)

func main() {
    a := []int{1, 3, 3, 3, 7}
    i, found := slices.BinarySearch(a, 3)
    fmt.Println(i, found) // 1 true: the first 3
    j := sort.Search(len(a), func(k int) bool { return a[k] > 3 })
    fmt.Println(j) // 4: first value greater than 3
}
```

## Binary search on the answer

```go
package main

import "fmt"

func minCapacity(weights []int, days int) int {
    fits := func(capacity int) bool {
        need, load := 1, 0
        for _, w := range weights {
            if load+w > capacity {
                need, load = need+1, 0
            }
            load += w
        }
        return need <= days
    }
    lo, hi := 0, 0
    for _, w := range weights {
        lo = max(lo, w)
        hi += w
    }
    for lo < hi { // first capacity where fits is true
        mid := lo + (hi-lo)/2
        if fits(mid) {
            hi = mid
        } else {
            lo = mid + 1
        }
    }
    return lo
}

func main() {
    fmt.Println(minCapacity([]int{1, 2, 3, 4, 5, 6, 7, 8, 9, 10}, 5)) // 15
}
```

```quiz-go
[
  {"q": "What does slices.BinarySearch return?", "options": ["Only the index", "The index and whether it was found", "A bool only"], "answer": 1, "why": "The index is where the target is or would be inserted."},
  {"q": "What does sort.Search(n, f) find?", "options": ["The first index where f is true", "Every index where f is true", "The last index"], "answer": 0, "why": "f must be false and then true across the range."},
  {"q": "Why write lo + (hi-lo)/2?", "options": ["It is faster", "It avoids overflow of lo + hi", "Go requires it"], "answer": 1, "why": "A safe habit carried over from 32-bit arithmetic."}
]
```
:::

## Common mistakes

- Running binary search on unsorted data: it returns wrong answers silently.
- Mixing templates: `while lo < hi` with `hi = mid - 1`, which skips answers or loops forever.
- Forgetting the empty input case (`hi = -1`).

## Practice

1. Find the first and last position of a target in a sorted array with duplicates.
2. Search a sorted array that has been rotated (`[4, 5, 6, 7, 0, 1, 2]`).
3. Find the integer square root of n with binary search.
4. Find a peak element (bigger than its neighbours) in O(log n).

## Interview questions

<details><summary>How do you avoid off-by-one errors in binary search?</summary>

Pick one invariant and stick to it, for example "the answer is always in [lo, hi]". Then the loop condition (`lo <= hi`) and the updates (`mid + 1`, `mid - 1`) follow from it. Test on arrays of length 0, 1 and 2.
</details>
