An ordered collection is the workhorse of every program. Python has one main type, the **list**: it grows, shrinks and can hold mixed values. Go has fixed-size **arrays** and the far more common **slices**, which grow and hold one type.

## Creating and reading

```python
nums = [5, 2, 8]
mixed = [1, "two", 3.0]       # allowed in Python
empty = []
print(nums[0], nums[-1], len(nums), mixed, empty)
```

```go
package main

import "fmt"

func main() {
    var arr [3]int                // array: size is part of the type, never changes
    arr[0] = 5
    nums := []int{5, 2, 8}        // slice: no size in the brackets
    empty := []int{}
    made := make([]int, 3, 10)    // length 3 (zeros), capacity 10
    fmt.Println(arr, nums[0], nums[len(nums)-1], len(nums), empty, made, cap(made))
}
```

You will almost always use slices in Go. Arrays appear when the size is truly fixed, such as `[32]byte` for a hash.

## Adding and removing

```python
nums = [5, 2, 8]
nums.append(1)          # add at the end          O(1)
nums.insert(0, 9)       # add at a position       O(n)
nums.extend([4, 4])     # add many
last = nums.pop()       # remove from the end     O(1)
first = nums.pop(0)     # remove from the front   O(n)
nums.remove(8)          # remove first 8 by value O(n)
print(nums, last, first)
```

```go
package main

import (
    "fmt"
    "slices"
)

func main() {
    nums := []int{5, 2, 8}
    nums = append(nums, 1)                 // always assign the result back
    nums = slices.Insert(nums, 0, 9)       // O(n)
    nums = append(nums, []int{4, 4}...)
    last := nums[len(nums)-1]
    nums = nums[:len(nums)-1]              // remove from the end
    first := nums[0]
    nums = nums[1:]                        // remove from the front
    i := slices.Index(nums, 8)
    nums = slices.Delete(nums, i, i+1)     // remove by position
    fmt.Println(nums, last, first)
}
```

## Slicing

Both languages take a slice with `[start:end]`, end excluded.

```python
a = [0, 1, 2, 3, 4, 5]
print(a[1:4], a[:2], a[3:], a[::2], a[::-1])
b = a[1:4]
b[0] = 99
print(a)          # unchanged: a Python slice is a COPY
```

```go
package main

import "fmt"

func main() {
    a := []int{0, 1, 2, 3, 4, 5}
    fmt.Println(a[1:4], a[:2], a[3:])
    b := a[1:4]
    b[0] = 99
    fmt.Println(a)    // [0 99 2 3 4 5]: a Go slice SHARES the same array
    c := append([]int(nil), a[1:4]...) // make an independent copy
    c[0] = -1
    fmt.Println(a, c)
}
```

This is the biggest surprise for Python programmers learning Go. Open the "Slices share memory" example in the Code Lab and step through it.

## How a Go slice works

A slice is a small header with three fields: a **pointer** to an underlying array, a **length** and a **capacity**. `append` writes into spare capacity if there is any; when the array is full, it allocates a bigger one (roughly double) and copies.

```go
package main

import "fmt"

func main() {
    s := make([]int, 0, 2)
    for i := 1; i <= 5; i++ {
        s = append(s, i)
        fmt.Printf("len=%d cap=%d %v\n", len(s), cap(s), s)
    }
    a := []int{1, 2, 3, 4}
    b := a[:2]          // len 2, cap 4: shares a's array
    b = append(b, 99)   // fits in capacity, so it OVERWRITES a[2]
    fmt.Println(a)      // [1 2 99 4]
}
```

Python lists work the same way inside (an array of references that over-allocates), which is why `append` is O(1) on average in both languages.

## Searching, sorting and more

```python
nums = [5, 2, 8, 2]
print(8 in nums, nums.index(2), nums.count(2))
print(sorted(nums), nums)          # sorted() returns a new list
nums.sort(reverse=True)            # sort() changes the list
print(nums, min(nums), max(nums), sum(nums))
words = ["kiwi", "fig", "banana"]
words.sort(key=len)                # sort by a key
print(words)
```

```go
package main

import (
    "fmt"
    "slices"
    "sort"
)

func main() {
    nums := []int{5, 2, 8, 2}
    fmt.Println(slices.Contains(nums, 8), slices.Index(nums, 2))
    sorted := slices.Clone(nums)
    slices.Sort(sorted)
    fmt.Println(sorted, nums, slices.Min(nums), slices.Max(nums))
    words := []string{"kiwi", "fig", "banana"}
    sort.Slice(words, func(i, j int) bool { return len(words[i]) < len(words[j]) })
    fmt.Println(words)
}
```

## Building lists with comprehensions

```python
squares = [n * n for n in range(6)]
evens = [n for n in range(10) if n % 2 == 0]
grid = [[0] * 3 for _ in range(2)]      # a 2 x 3 grid of zeros
print(squares, evens, grid)
```

```go
package main

import "fmt"

func main() {
    squares := make([]int, 0, 6)
    for n := 0; n < 6; n++ {
        squares = append(squares, n*n)
    }
    var evens []int
    for n := 0; n < 10; n++ {
        if n%2 == 0 {
            evens = append(evens, n)
        }
    }
    grid := make([][]int, 2)
    for i := range grid {
        grid[i] = make([]int, 3)
    }
    fmt.Println(squares, evens, grid)
}
```

## Cost of list and slice operations

| Operation | Python list | Go slice |
| --- | --- | --- |
| Read or write by index | O(1) | O(1) |
| Append at end | O(1) amortised | O(1) amortised |
| Pop from end | O(1) | O(1) (reslice) |
| Insert or delete at front or middle | O(n) | O(n) |
| Search by value | O(n) | O(n) |
| Slice of length k | O(k) (copy) | O(1) (shares) |
| Sort | O(n log n) | O(n log n) |

## Common mistakes

- **Python:** `grid = [[0] * 3] * 2` makes two references to the SAME row. Use a comprehension.
- **Python:** `b = a` does not copy. Use `a.copy()`, `list(a)` or `a[:]`.
- **Go:** `append(nums, 4)` without `nums = ...` loses the result.
- **Go:** two slices sharing one array, then an `append` on one overwriting the other's data.
- **Go:** indexing past the length panics, even when capacity is larger.

## Practice

1. Remove duplicates from a list while keeping the original order.
2. Rotate a list to the right by k places.
3. Merge two sorted lists into one sorted list without calling sort.
4. Find the second largest number in one pass.
5. In Go, print `len` and `cap` while appending 20 items to an empty slice and describe the growth pattern.

## Interview questions

<details><summary>What is the difference between an array and a slice in Go?</summary>

An array has a fixed length that is part of its type (`[3]int` and `[4]int` are different types) and is copied when assigned. A slice is a view onto an array with a length and capacity; assigning it copies only the header, so both slices share data.
</details>

<details><summary>Why is appending O(1) "amortised"?</summary>

Most appends write into spare capacity in O(1). Occasionally the array is full and everything is copied into a bigger one, which costs O(n). Because capacity grows by a constant factor, those copies are rare enough that the average cost per append stays constant.
</details>

```quiz
[
  {"q": "After b := a[0:2]; b[0] = 9 in Go, what is a[0]?", "options": ["Unchanged", "9", "A compile error"], "answer": 1, "why": "Slices share the underlying array, so the change shows through a."},
  {"q": "What is the cost of list.pop(0) on a Python list of n items?", "options": ["O(1)", "O(log n)", "O(n)"], "answer": 2, "why": "Every remaining item shifts left one place. Use collections.deque for fast pops from the front."},
  {"q": "Which Go line correctly adds 4 to nums?", "options": ["append(nums, 4)", "nums = append(nums, 4)", "nums.append(4)"], "answer": 1, "why": "append returns the new slice, which may point to a new array, so you must keep the result."}
]
```
