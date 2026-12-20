An ordered collection is the workhorse of every program: a list of scores, names or tasks that you can index, grow, shrink, search and sort.

::: python
## Creating and reading

A Python **list** grows and shrinks as you need, and can hold values of any type. Indexing works like strings, including negative indexes.

```python
nums = [5, 2, 8]
mixed = [1, "two", 3.0]       # allowed in Python
empty = []
print(nums[0], nums[-1], len(nums), mixed, empty)
```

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

## Slicing makes a copy

A slice `[start:end:step]` creates a **new** list, so changing it leaves the original alone. Assigning `b = a`, on the other hand, does not copy at all.

```python
a = [0, 1, 2, 3, 4, 5]
print(a[1:4], a[:2], a[3:], a[::2], a[::-1])
b = a[1:4]
b[0] = 99
print(a)          # unchanged: a Python slice is a COPY
```

> Open "Names point to objects" in the Code Lab and press Debug to see two names pointing at one list.

## Searching and sorting

`sorted()` returns a new sorted list; `.sort()` sorts in place and returns `None`. Both accept `key=` and `reverse=True`.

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

## List comprehensions

A comprehension builds a list in one readable line: `[expression for item in iterable if condition]`.

```python
squares = [n * n for n in range(6)]
evens = [n for n in range(10) if n % 2 == 0]
grid = [[0] * 3 for _ in range(2)]      # a 2 x 3 grid of zeros
print(squares, evens, grid)
```

## How a list works inside

A list is an array of references with spare room at the end. `append` writes into the spare room; when it runs out, Python allocates a bigger array and copies. That is why `append` is O(1) on average, while inserting at the front must shift every item.

| Operation | Cost |
| --- | --- |
| Read or write by index | O(1) |
| `append`, `pop()` from the end | O(1) amortised |
| `insert(0, x)`, `pop(0)`, `remove(x)` | O(n) |
| `x in list`, `index(x)` | O(n) |
| Slice of length k | O(k) |
| Sort | O(n log n) |

## Common mistakes

- `grid = [[0] * 3] * 2` makes two references to the SAME row. Use `[[0] * 3 for _ in range(2)]`.
- `b = a` does not copy. Use `a.copy()`, `list(a)` or `a[:]`; `copy.deepcopy` for nested lists.
- `nums = nums.sort()` sets `nums` to `None`.
- Removing items while looping over the same list skips items.

## Practice

1. Remove duplicates from a list while keeping the original order.
2. Rotate a list to the right by k places.
3. Merge two sorted lists into one sorted list without calling sort.
4. Find the second largest number in one pass.
5. Flatten `[[1, 2], [3], [4, 5]]` with a comprehension.

## Interview questions

<details><summary>Why is appending to a list O(1) "amortised"?</summary>

Most appends write into spare capacity in O(1). Occasionally the array is full and everything is copied into a bigger one, which costs O(n). Because capacity grows by a constant factor, those copies are rare enough that the average cost per append stays constant.
</details>

<details><summary>What is the difference between a shallow and a deep copy?</summary>

A shallow copy (`a.copy()`) makes a new outer list holding the same inner objects. A deep copy (`copy.deepcopy(a)`) copies the inner objects too, so changing a nested list in the copy leaves the original alone.
</details>

```quiz-python
[
  {"q": "What is the cost of list.pop(0) on a Python list of n items?", "options": ["O(1)", "O(log n)", "O(n)"], "answer": 2, "why": "Every remaining item shifts left one place. Use collections.deque for fast pops from the front."},
  {"q": "After b = a[1:3]; b[0] = 99, does a change?", "options": ["Yes", "No, a Python slice is a copy", "It raises an error"], "answer": 1, "why": "Slicing a list creates a new list."},
  {"q": "What does nums.sort() return?", "options": ["The sorted list", "None", "A new list"], "answer": 1, "why": "sort() sorts in place and returns None; sorted() returns a new list."}
]
```
:::

::: go
## Arrays and slices

Go has fixed-size **arrays**, whose length is part of the type (`[3]int`), and **slices** (`[]int`), which grow. You will almost always use slices. `make([]int, length, capacity)` creates one with room to grow.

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

## Adding and removing

`append` returns the new slice, which may point to a new array, so always assign the result back. The `slices` package (Go 1.21+) adds `Insert`, `Delete`, `Index`, `Contains` and more.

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

## Slicing shares memory

`a[1:4]` does **not** copy: the new slice points into the same array. Changing it changes `a`. Copy explicitly when you need an independent slice.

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

> Open "Slices share memory" in the Code Lab and press Debug to see it step by step.

## Length, capacity and append

A slice is a small header: a **pointer** to an array, a **length** and a **capacity**. `append` writes into spare capacity if there is any; when the array is full it allocates a bigger one (roughly double) and copies. Two slices that share an array can therefore overwrite each other:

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

## Searching and sorting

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

## Building slices

Go has no comprehensions; write a loop. Pre-size with `make(..., 0, n)` when you know the final length.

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

| Operation | Cost |
| --- | --- |
| Read or write by index | O(1) |
| `append` at the end | O(1) amortised |
| Remove from the end: `s = s[:len(s)-1]` | O(1) |
| Insert or delete at the front or middle | O(n) |
| `slices.Contains`, `slices.Index` | O(n) |
| Substring or sub-slice | O(1) (shares) |
| `slices.Sort`, `sort.Slice` | O(n log n) |

## Common mistakes

- `append(nums, 4)` without `nums = ...` loses the result.
- Two slices sharing one array, then an `append` on one overwriting the other's data.
- Indexing past the length panics, even when capacity is larger.
- A nil slice and an empty slice both have length 0; prefer `len(s) == 0` to `s == nil`.

## Practice

1. Remove duplicates from a slice while keeping the original order.
2. Rotate a slice to the right by k places.
3. Merge two sorted slices into one sorted slice without calling sort.
4. Find the second largest number in one pass.
5. Print `len` and `cap` while appending 20 items to an empty slice and describe the growth pattern.

## Interview questions

<details><summary>What is the difference between an array and a slice?</summary>

An array has a fixed length that is part of its type (`[3]int` and `[4]int` are different types) and is copied when assigned. A slice is a view onto an array with a length and capacity; assigning it copies only the header, so both slices share data.
</details>

<details><summary>Why is append O(1) "amortised"?</summary>

Most appends write into spare capacity in O(1). Occasionally the array is full and everything is copied into a bigger one, which costs O(n). Because capacity grows by a constant factor, those copies are rare, so the average stays constant.
</details>

```quiz-go
[
  {"q": "After b := a[0:2]; b[0] = 9 in Go, what is a[0]?", "options": ["Unchanged", "9", "A compile error"], "answer": 1, "why": "Slices share the underlying array, so the change shows through a."},
  {"q": "Which Go line correctly adds 4 to nums?", "options": ["append(nums, 4)", "nums = append(nums, 4)", "nums.append(4)"], "answer": 1, "why": "append returns the new slice, which may point to a new array, so you must keep the result."},
  {"q": "What does make([]int, 3, 10) create?", "options": ["Length 10, capacity 3", "Length 3 of zeros, capacity 10", "An array of 3"], "answer": 1, "why": "make takes the length, then the capacity."}
]
```
:::

::: compare
| | Python list | Go slice |
| --- | --- | --- |
| Create | `[5, 2, 8]` | `[]int{5, 2, 8}` |
| Append | `nums.append(4)` | `nums = append(nums, 4)` |
| Last item | `nums[-1]` | `nums[len(nums)-1]` |
| Slice `a[1:3]` | A copy | Shares the array |
| Mixed types | Allowed | One element type |
:::
