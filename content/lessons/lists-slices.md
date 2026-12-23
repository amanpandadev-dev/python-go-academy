An ordered collection is the workhorse of every program: a list of scores, names or tasks that you can index, grow, shrink, search and sort.

## The problem it solves

One variable for one student is fine. For 500 students, you do not want `student1`, `student2` and so on. You want *one* name for the whole row, and a number for the place. In Go, this is a **slice**, and it is the type that you will use most.

**An analogy.** Imagine a long shelf with numbered places. That is the **array**: its length is fixed when it is built. A slice is a cardboard frame that you hold in front of the shelf. It shows places 3 to 7, for example. You can move the frame, make it wider, or give a friend a second frame for the same shelf. If he exchanges a book, you see it through your frame too.

Almost everything that is surprising about slices follows from this picture: the frame is small and is copied, the shelf is shared.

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

## What a slice really is

A slice consists of three numbers: where it starts, how many elements you see (`len`), and how many places there are up to the end of the shelf (`cap`).

```go
package main

import "fmt"

func main() {
    shelf := [6]string{"a", "b", "c", "d", "e", "f"}
    s := shelf[1:3]
    fmt.Println(s, len(s), cap(s))
    s = append(s, "X") // there is room: writes onto the shelf
    fmt.Println(s, shelf)
    s = append(s, "Y", "Z", "!") // no room: a new, larger shelf
    s[0] = "new"
    fmt.Println(s, shelf)
}
```

```text
[b c] 2 5
[b c X] [a b c X e f]
[new c X Y Z !] [a b c X e f]
```

The first `append` overwrites `d` on the original shelf. The second needs more places than there are. So Go builds a new shelf, copies everything, and from now on the two are independent. **Whether an `append` changes the original depends on the free space.** That is why you should never rely on it.

There are two remedies. Limit the capacity with a third number, or make a real copy:

```go
package main

import (
    "fmt"
    "slices"
)

func main() {
    shelf := []int{1, 2, 3, 4, 5}
    safe := shelf[1:3:3] // len 2, cap 2: the next append has to copy
    safe = append(safe, 99)
    fmt.Println(safe, shelf)

    own := slices.Clone(shelf)
    own[0] = 100
    fmt.Println(own, shelf)
}
```

```text
[2 3 99] [1 2 3 4 5]
[100 2 3 4 5] [1 2 3 4 5]
```

## Handing a slice to a function

```go
package main

import "fmt"

func raise(prices []int) {
    for i := range prices {
        prices[i] += 10 // visible outside
    }
}

func addWrong(prices []int)       { prices = append(prices, 1) } // lost
func addRight(prices []int) []int { return append(prices, 1) }

func main() {
    p := []int{100, 200}
    raise(p)
    addWrong(p)
    fmt.Println(p)
    p = addRight(p)
    fmt.Println(p)
}
```

```text
[110 210]
[110 210 1]
```

The function gets a copy of the *frame*. It can write on the shelf, but if it makes its frame larger, yours stays the same. This is why `append` always looks like this: `s = append(s, x)`.

## Growing costs something

If you know how many elements are coming, say so. Then Go builds one shelf of the right size, instead of moving again and again:

```go
package main

import "fmt"

func main() {
    moves := func(s []int) (n int) {
        for i := range 10000 {
            before := cap(s)
            s = append(s, i)
            if cap(s) != before {
                n++
            }
        }
        return n
    }
    fmt.Println("without a hint:", moves(nil), "new shelves")
    fmt.Println("with make:     ", moves(make([]int, 0, 10000)))
}
```

```text
without a hint: 17 new shelves
with make:      0
```

Pay attention to the two numbers in `make([]int, 0, 10000)`: length 0, capacity 10000. If you write `make([]int, 10000)` and then `append`, you get 10,000 zeros first.

## A table: a slice of slices

```go
package main

import (
    "fmt"
    "strings"
)

func main() {
    grid := make([][]string, 3)
    for r := range grid {
        grid[r] = []string{".", ".", "."}
    }
    grid[1][2] = "X"
    for _, row := range grid {
        fmt.Println(strings.Join(row, " "))
    }
}
```

```text
. . .
. . X
. . .
```

Each row is a slice of its own, and has to be created. A frequent mistake is to make one row and put it into the table three times. Then all three rows share the same shelf.

## Real-world use: in packages of a hundred

Many interfaces accept at most 100 entries per call. So you have to split a long list. The package `slices` does it for you:

```go
package main

import (
    "fmt"
    "slices"
)

func main() {
    ids := []int{1, 2, 3, 4, 5, 6, 7}
    for part := range slices.Chunk(ids, 3) {
        fmt.Println("send", part)
    }
    fmt.Println(slices.Max(ids), slices.Contains(ids, 9), slices.Index(ids, 4))
}
```

```text
send [1 2 3]
send [4 5 6]
send [7]
7 false 3
```

Take a look at the documentation of `slices` before you write a loop. Sorting, searching, comparing, deleting and inserting are all there, tested and fast.

## Common mistakes

- `append(nums, 4)` without `nums = ...` loses the result.
- Two slices sharing one array, then an `append` on one overwriting the other's data.
- Indexing past the length panics, even when capacity is larger.
- A nil slice and an empty slice both have length 0; prefer `len(s) == 0` to `s == nil`.

## Exercises

1. Remove duplicates from a slice while keeping the original order.
2. Rotate a slice to the right by k places.
3. Merge two sorted slices into one sorted slice without calling sort.
4. Find the second largest number in one pass.
5. Print `len` and `cap` while appending 20 items to an empty slice and describe the growth pattern.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

func unique(nums []int) []int {
    seen := map[int]bool{}
    var out []int
    for _, n := range nums {
        if !seen[n] {
            seen[n] = true
            out = append(out, n)
        }
    }
    return out
}

func main() {
    fmt.Println(unique([]int{3, 1, 3, 2, 1}))
}
```

```text
[3 1 2]
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "fmt"
    "slices"
)

func rotate(nums []int, k int) []int {
    if len(nums) == 0 {
        return nums
    }
    k %= len(nums)
    cut := len(nums) - k
    return slices.Concat(nums[cut:], nums[:cut])
}

func main() {
    fmt.Println(rotate([]int{1, 2, 3, 4, 5}, 2))
    fmt.Println(rotate([]int{1, 2, 3}, 7))
}
```

```text
[4 5 1 2 3]
[3 1 2]
```

`k %= len(nums)` handles turns that are larger than the slice: 7 places in a row of 3 are the same as 1.

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

func merge(a, b []int) []int {
    out := make([]int, 0, len(a)+len(b))
    i, j := 0, 0
    for i < len(a) && j < len(b) {
        if a[i] <= b[j] {
            out = append(out, a[i])
            i++
        } else {
            out = append(out, b[j])
            j++
        }
    }
    out = append(out, a[i:]...)
    return append(out, b[j:]...)
}

func main() {
    fmt.Println(merge([]int{1, 4, 9}, []int{2, 3, 10, 11}))
}
```

```text
[1 2 3 4 9 10 11]
```

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import (
    "fmt"
    "math"
)

func second(nums []int) (int, bool) {
    best, next, found := math.MinInt, math.MinInt, false
    for _, n := range nums {
        if n > best {
            best, next = n, best
            found = found || next != math.MinInt
        } else if n > next && n < best {
            next, found = n, true
        }
    }
    return next, found
}

func main() {
    fmt.Println(second([]int{5, 9, 9, 7}))
    _, ok := second([]int{4, 4})
    fmt.Println(ok)
}
```

```text
7 true
false
```

Think of the case that all numbers are equal. Then there is no second largest, and the function must be able to say so.

</details>

<details><summary>Solution to exercise 5</summary>

```go
package main

import "fmt"

func main() {
    var s []int
    last := -1
    for i := range 20 {
        s = append(s, i)
        if cap(s) != last {
            last = cap(s)
            fmt.Printf("len %d cap %d\n", len(s), cap(s))
        }
    }
}
```

```text
len 1 cap 4
len 5 cap 8
len 9 cap 16
len 17 cap 32
```

The capacity doubles while the slice is small. For large ones, it grows by about a quarter. The exact numbers can change between Go versions, so never build on them.

</details>

```questions
[B] How do you add an element to a slice?
`s = append(s, x)`. The result has to be stored, because `append` may return a new slice.
[B] What is the difference between len and cap?
`len` is the number of elements that you see. `cap` is the number that fit before new memory is needed.
[B] What is a nil slice, and can you use it?
A slice that was declared without a value. Its length is 0, you can range over it and append to it. In JSON it becomes `null`, while an empty slice becomes `[]`.
[B] What is the difference between an array and a slice?
An array has a fixed length that is part of its type (`[3]int` and `[4]int` are different types) and is copied when assigned. A slice is a view onto an array with a length and capacity; assigning it copies only the header, so both slices share data.
[B] Why is append O(1) "amortised"?
Most appends write into spare capacity in O(1). Occasionally the array is full and everything is copied into a bigger one, which costs O(n). Because capacity grows by a constant factor, those copies are rare, so the average stays constant.
[I] Two slices share an array. When does an append on one change the other?
When there is still free capacity: then it writes into the shared array. If there is none, it copies into a new array and the two are separated.
[I] What is the difference between make([]int, 5) and make([]int, 0, 5)?
The first has five zeros in it. The second is empty and has room for five. An `append` puts the element at position 5 or at position 0.
[A] What does s[a:b:c] do?
It sets the capacity to `c-a`. The next append beyond `b` has to copy, so it can never overwrite elements of the original.
```

```quiz
[
  {"q": "After b := a[0:2]; b[0] = 9 in Go, what is a[0]?", "options": ["Unchanged", "9", "A compile error"], "answer": 1, "why": "Slices share the underlying array, so the change shows through a."},
  {"q": "Which Go line correctly adds 4 to nums?", "options": ["append(nums, 4)", "nums = append(nums, 4)", "nums.append(4)"], "answer": 1, "why": "append returns the new slice, which may point to a new array, so you must keep the result."},
  {"q": "What does make([]int, 3, 10) create?", "options": ["Length 10, capacity 3", "Length 3 of zeros, capacity 10", "An array of 3"], "answer": 1, "why": "make takes the length, then the capacity."}
]
```

::: compare
| | Python list | Go slice |
| --- | --- | --- |
| Create | `[5, 2, 8]` | `[]int{5, 2, 8}` |
| Append | `nums.append(4)` | `nums = append(nums, 4)` |
| Last item | `nums[-1]` | `nums[len(nums)-1]` |
| Slice `a[1:3]` | A copy | Shares the array |
| Mixed types | Allowed | One element type |
:::
