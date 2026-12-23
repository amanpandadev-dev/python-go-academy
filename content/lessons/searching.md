Searching finds an item, or the position where it belongs. **Linear search** checks every item: O(n), and works on anything. **Binary search** needs sorted data and halves the search range each step: O(log n), so a million items need only 20 checks. Watch it in **Playgrounds → Sorting and binary search**.

## The problem it solves

You are looking for one entry among many. If the data is in no order, you have to look at everything. If it is **sorted**, you can do something much better.

**An analogy.** "I am thinking of a number between 1 and 100." You do not guess 1, 2, 3. You say 50. "Higher." 75. "Lower." 62. After at most seven questions, you have it, because each answer throws away *half*. For a million it takes 20 questions, for a billion 30.

This is **binary search**. The idea takes one minute to explain, and still most people get it wrong at the first attempt. The difficult part is not the halving, but the edges: is the middle still possible, or is it already excluded?

## Binary search, step by step

Keep `lo` and `hi`, the range that could still contain the target. Look at the middle: if it is too small, the target must be to the right; if too big, to the left. Stop when found, or when the range is empty.

The off-by-one details are where bugs hide. Use one consistent template: here, an inclusive range `lo..hi` and the loop `while lo <= hi`.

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

## Watch the window shrink

```go
package main

import "fmt"

func search(a []int, x int) int {
    lo, hi := 0, len(a) // x is somewhere in a[lo:hi]
    for lo < hi {
        mid := lo + (hi-lo)/2
        fmt.Printf("%v  middle %d\n", a[lo:hi], a[mid])
        if a[mid] < x {
            lo = mid + 1 // mid is too small: it is out
        } else {
            hi = mid // mid could be the answer: keep it
        }
    }
    if lo < len(a) && a[lo] == x {
        return lo
    }
    return -1
}

func main() {
    a := []int{2, 5, 8, 12, 16, 23, 38, 56, 72}
    fmt.Println(search(a, 23))
    fmt.Println(search(a, 9))
}
```

```text
[2 5 8 12 16 23 38 56 72]  middle 16
[23 38 56 72]  middle 56
[23 38]  middle 38
[23]  middle 23
5
[2 5 8 12 16 23 38 56 72]  middle 16
[2 5 8 12]  middle 8
[12]  middle 12
-1
```

This form finds the *first* place where the element is not smaller than x. Learn exactly this one, because it answers more than "found or not": it also says where x *would belong*. `lo + (hi-lo)/2` instead of `(lo+hi)/2` avoids an overflow with gigantic numbers.

## Let the library do it

```go
package main

import (
    "cmp"
    "fmt"
    "slices"
)

type Order struct {
    ID, Total int
}

func main() {
    marks := []int{40, 55, 55, 55, 70, 90}
    i, found := slices.BinarySearch(marks, 55)
    fmt.Println(i, found)
    j, found := slices.BinarySearch(marks, 60)
    fmt.Println(j, found, "-> 60 would belong here, so", j, "marks are smaller")

    orders := []Order{{3, 100}, {7, 50}, {9, 80}}
    k, ok := slices.BinarySearchFunc(orders, 7, func(o Order, id int) int { return cmp.Compare(o.ID, id) })
    fmt.Println(orders[k], ok)
}
```

```text
1 true
4 false -> 60 would belong here, so 4 marks are smaller
{7 50} true
```

Check `found` before you use the position. If the element is missing, the position can even be behind the end. And the slice *must* be sorted. If it is not, you get no error, just wrong answers.

## Searching for an answer

You do not even need a list. You need a *question* whose answer changes exactly **once**, from no to yes. "Is a van with this capacity enough?" is such a question: if 6 is enough, 7 is too.

```go
package main

import (
    "fmt"
    "slices"
    "sort"
)

func minCapacity(weights []int, days int) int {
    enough := func(capacity int) bool {
        needed, load := 1, 0
        for _, w := range weights {
            if load+w > capacity {
                needed, load = needed+1, 0
            }
            load += w
        }
        return needed <= days
    }
    lo, hi := slices.Max(weights), 0
    for _, w := range weights {
        hi += w
    }
    return lo + sort.Search(hi-lo, func(i int) bool { return enough(lo + i) })
}

func main() {
    fmt.Println(minCapacity([]int{3, 2, 2, 4, 1, 4}, 3))
}
```

```text
6
```

`sort.Search(n, f)` returns the smallest i from 0 to n for which `f(i)` is true. The two edges are thought about once: it must carry at least the heaviest parcel, and it never needs more than all together.

## Real-world use: which change broke it?

Yesterday, everything worked. Since then, there have been 500 commits. `git bisect` halves the history: you say "good" or "bad", and after nine steps you have the guilty one. With a script, it even runs by itself:

```bash
git bisect start HEAD v1.4.0
git bisect run go test ./internal/price
```

In the same way, you find out how much load your service can bear: test 100, 200, 400 requests per second until it fails, and then halve the gap. And every index of a database is binary search on a disk.

## Common mistakes

- Running binary search on unsorted data: it returns wrong answers silently.
- Mixing templates: `while lo < hi` with `hi = mid - 1`, which skips answers or loops forever.
- Forgetting the empty input case (`hi = -1`).

## Exercises

1. Find the first and last position of a target in a sorted array with duplicates.
2. Search a sorted array that has been rotated (`[4, 5, 6, 7, 0, 1, 2]`).
3. Find the integer square root of n with binary search.
4. Find a peak element (bigger than its neighbours) in O(log n).

<details><summary>Solution to exercise 1</summary>

```go
package main

import (
    "fmt"
    "slices"
)

func positions(a []int, x int) (first, last int, ok bool) {
    first, ok = slices.BinarySearch(a, x)
    if !ok {
        return 0, 0, false
    }
    next, _ := slices.BinarySearch(a, x+1)
    return first, next - 1, true
}

func main() {
    fmt.Println(positions([]int{5, 7, 7, 8, 8, 8, 10}, 8))
    fmt.Println(positions([]int{5, 7}, 6))
}
```

```text
3 5 true
0 0 false
```

The last 8 is directly before the place where a 9 would belong.

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import "fmt"

func rotated(a []int, x int) int {
    lo, hi := 0, len(a)-1
    for lo <= hi {
        mid := lo + (hi-lo)/2
        switch {
        case a[mid] == x:
            return mid
        case a[lo] <= a[mid]: // the left half is sorted
            if a[lo] <= x && x < a[mid] {
                hi = mid - 1
            } else {
                lo = mid + 1
            }
        default: // the right half is sorted
            if a[mid] < x && x <= a[hi] {
                lo = mid + 1
            } else {
                hi = mid - 1
            }
        }
    }
    return -1
}

func main() {
    a := []int{4, 5, 6, 7, 0, 1, 2}
    fmt.Println(rotated(a, 0), rotated(a, 3))
}
```

```text
4 -1
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import (
    "fmt"
    "sort"
)

func intSqrt(n int) int {
    return sort.Search(n+1, func(i int) bool { return i > 0 && i > n/i }) - 1
}

func main() { fmt.Println(intSqrt(0), intSqrt(8), intSqrt(9), intSqrt(1_000_000_000_000)) }
```

```text
0 2 3 1000000
```

`i > n/i` asks the same as `i*i > n`, but cannot overflow.

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import (
    "fmt"
    "sort"
)

func peak(a []int) int {
    return sort.Search(len(a)-1, func(i int) bool { return a[i] > a[i+1] })
}

func main() { fmt.Println(peak([]int{1, 3, 5, 4, 2, 6, 1})) }
```

```text
2
```

It walks uphill: if the right neighbour is larger, there must be a peak on the right. The slice is not even sorted.

</details>

```questions
[B] What does binary search require?
Sorted data, or more generally a question whose answer changes only once from no to yes.
[B] What does slices.BinarySearch return?
The position, and whether the element was found. If not, the position is the place where it would belong.
[I] Why lo + (hi-lo)/2 instead of (lo+hi)/2?
The sum of two large integers can overflow. The first form cannot.
[I] When is a map better than binary search?
For the plain question whether a key exists. Binary search is better for ranges, neighbours and counting smaller values, and it needs no additional memory.
[I] What does sort.Search do?
It finds the smallest index for which a condition is true, provided the condition stays true from there on.
[I] What happens with binary search on unsorted data?
It returns a wrong answer without any error. Nothing checks the order for you.
[I] How do you avoid off-by-one errors in binary search?
Pick one invariant and stick to it, for example "the answer is always in [lo, hi]". Then the loop condition (`lo <= hi`) and the updates (`mid + 1`, `mid - 1`) follow from it. Test on arrays of length 0, 1 and 2.
[A] How does git bisect find a faulty commit among 1,000?
It tests the middle, drops the half that cannot contain the first faulty one, and repeats this. About ten tests are enough.
```

```quiz
[
  {"q": "What does slices.BinarySearch return?", "options": ["Only the index", "The index and whether it was found", "A bool only"], "answer": 1, "why": "The index is where the target is or would be inserted."},
  {"q": "What does sort.Search(n, f) find?", "options": ["The first index where f is true", "Every index where f is true", "The last index"], "answer": 0, "why": "f must be false and then true across the range."},
  {"q": "Why write lo + (hi-lo)/2?", "options": ["It is faster", "It avoids overflow of lo + hi", "Go requires it"], "answer": 1, "why": "A safe habit carried over from 32-bit arithmetic."}
]
```
