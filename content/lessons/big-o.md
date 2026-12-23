Big-O notation describes how the running time (or memory) of an algorithm **grows** as the input gets bigger. It ignores constant factors and small inputs and asks one question: if the data doubles, what happens to the work?

## The problem it solves

Your service answers in 20 milliseconds with 100 test entries. In production there are a million, and it needs a minute. Nobody made a mistake, nothing crashed. It simply does not *grow* well. **Big-O** lets you see this before you write it.

**An analogy.** You are looking for a name in a phone book with 1,000 pages. Method one: read from the first page on, up to 1,000 pages. Method two: open it in the middle, decide "before or after", and throw one half away. That is 10 steps. Now the book becomes ten times as thick. Method one needs 10,000 steps. Method two needs *three or four more*. Big-O does not ask how fast something is, but: **what happens when there is ten times as much?**

## The common classes

| Big-O | Name | n = 1,000 | n = 1,000,000 | Example |
| --- | --- | --- | --- | --- |
| O(1) | Constant | 1 | 1 | Index a list, dict lookup |
| O(log n) | Logarithmic | 10 | 20 | Binary search |
| O(n) | Linear | 1,000 | 1,000,000 | One loop over the data |
| O(n log n) | Linearithmic | 10,000 | 20,000,000 | Good sorting |
| O(n²) | Quadratic | 1,000,000 | 10¹² | Loop inside a loop |
| O(2ⁿ) | Exponential | astronomical | astronomical | Trying every subset |

A computer does roughly 10⁸ simple steps per second. An O(n²) algorithm on a million items needs about 10¹² steps, hours of work, while O(n log n) finishes in well under a second.

## Rules for working it out

1. **Count loops over the input.** One loop is O(n); a loop inside a loop is O(n²).
2. **Drop constants.** Two separate loops are O(2n) = O(n).
3. **Keep the biggest term.** O(n² + n) = O(n²).
4. **Different inputs get different letters.** Looping over list A then list B is O(a + b); nested, it is O(a × b).
5. **Halving each step gives log n.** Binary search, balanced trees.
6. **Know the cost of built-in operations.** `x in list` is O(n) on its own, so inside a loop it makes O(n²).

## Space complexity

Memory counts too. A new list the size of the input is O(n) space. Recursion uses stack space: a recursion depth of n is O(n) space even if you store nothing else.

## Best, average and worst case

Quick sort is O(n log n) on average but O(n²) in the worst case. Hash lookups are O(1) on average and O(n) in the worst case. **Amortised** O(1), as for appending to a list or slice, means occasional expensive steps average out to constant time.

## Same task, three costs

```go
package main

import (
    "fmt"
    "slices"
    "time"
)

func hasDupQuadratic(nums []int) bool { // O(n²) time, O(1) space
    for i := range nums {
        for j := i + 1; j < len(nums); j++ {
            if nums[i] == nums[j] {
                return true
            }
        }
    }
    return false
}

func hasDupSort(nums []int) bool { // O(n log n) time, O(n) space for the copy
    s := slices.Clone(nums)
    slices.Sort(s)
    for i := 1; i < len(s); i++ {
        if s[i] == s[i-1] {
            return true
        }
    }
    return false
}

func hasDupSet(nums []int) bool { // O(n) time, O(n) space
    seen := make(map[int]bool, len(nums))
    for _, n := range nums {
        if seen[n] {
            return true
        }
        seen[n] = true
    }
    return false
}

func main() {
    data := make([]int, 20000)
    for i := range data {
        data[i] = i
    }
    for _, f := range []struct {
        name string
        fn   func([]int) bool
    }{{"quadratic", hasDupQuadratic}, {"sort", hasDupSort}, {"set", hasDupSet}} {
        start := time.Now()
        f.fn(data)
        fmt.Printf("%-10s %v\n", f.name, time.Since(start))
    }
}
```

## Hidden costs in Go

| Looks cheap | Actually |
| --- | --- |
| `slices.Contains(s, x)` | O(n) |
| `append` to a full slice | O(n) copy (amortised O(1)) |
| `s += piece` in a loop | O(n²) total |
| `[]rune(s)` | O(n) |
| `slices.Sort` | O(n log n) |

## Double the input and count

```go
package main

import "fmt"

func main() {
    linear := func(n int) (s int) {
        for range n {
            s++
        }
        return
    }
    pairs := func(n int) (s int) {
        for i := range n {
            for j := i + 1; j < n; j++ {
                s++
            }
        }
        return
    }
    halving := func(n int) (s int) {
        for ; n > 1; n /= 2 {
            s++
        }
        return
    }
    for _, f := range []struct {
        name string
        run  func(int) int
    }{{"one loop", linear}, {"all pairs", pairs}, {"halving", halving}} {
        a, b := f.run(1000), f.run(2000)
        fmt.Printf("%-10s %8d %8d  factor %.2f\n", f.name, a, b, float64(b)/float64(a))
    }
}
```

```text
one loop       1000     2000  factor 2.00
all pairs    499500  1999000  factor 4.00
halving           9       10  factor 1.11
```

| When you double the input, the work ... | Class |
| --- | --- |
| stays the same | O(1) |
| grows by one step | O(log n) |
| doubles | O(n) |
| slightly more than doubles | O(n log n) |
| becomes four times as much | O(n²) |

This works with a stopwatch too, and it is the quickest way to examine the code of somebody else.

## Read it off the code

1. **One after the other: add**, and only the largest counts.
2. **One inside the other: multiply.**
3. **Halving each time: log n.**

The second rule has a trap: the inner loop is often hidden in a function call. `slices.Contains`, `slices.Index`, `slices.Insert`, `slices.Delete` and `strings.Contains` go through everything:

```go
package main

import (
    "fmt"
    "slices"
)

func main() {
    const n = 5000
    compared := 0
    var list []int
    for id := range n {
        if !slices.ContainsFunc(list, func(x int) bool { compared++; return x == id }) { // a hidden loop
            list = append(list, id)
        }
    }
    seen, lookups := map[int]bool{}, 0
    for id := range n {
        lookups++
        seen[id] = true
    }
    fmt.Println("slice:", compared, "comparisons, map:", lookups, "lookups")
}
```

```text
slice: 12497500 comparisons, map: 5000 lookups
```

## Two sizes, two letters

If you compare every customer with every order, that is O(c · o), not O(n²). With a map of customers it becomes O(c + o). Use a separate letter for each input. In a backend there is often a third size that nobody writes down: the number of *queries*. One query per row in a loop, the famous **N+1 problem**, is O(n) trips over the network, at half a millisecond each. That hurts far more than any loop in memory.

## How much can I afford?

A Go program does very roughly a billion simple steps per second. So you can calculate before you write:

| n | n log n | n² |
| --- | --- | --- |
| 1,000 | 10 µs | 1 ms |
| 100,000 | 2 ms | 10 s |
| 10,000,000 | 0.2 s | more than a day |

With 1,000 entries, everything is fine, and the simplest code wins. With ten million, no faster computer will save an n².

## What Big-O does not tell you

It hides the constants. A slice with 20 elements is searched faster than a map, although the map is "better". Memory requests and scattered data can cost more than the steps themselves. So: think first with Big-O, then measure with `go test -bench`.

## Real-world use: limits belong to the interface

An endpoint `GET /orders` that returns *everything* is O(n) for the database, for the memory, for the network and for the browser. It is perfect on the first day, and broken after a year. That is why you gave your list a `limit` in the lesson about APIs, and pages by a key instead of `OFFSET`: `OFFSET 100000` reads and throws away 100,000 rows each time.

## Exercises

1. Give the Big-O of: a loop from 1 to n that doubles `i` each time; two nested loops where the inner runs from `i` to n; a recursive function that calls itself twice on `n - 1`.
2. Rewrite an O(n²) "find a pair that sums to k" into O(n).
3. Time a function on inputs of size 1,000, 10,000 and 100,000 and decide its Big-O from the numbers.

<details><summary>Solution to exercise 1</summary>

1. Doubling: O(log n).
2. n + (n-1) + ... + 1 = n(n+1)/2, so O(n²).
3. Two calls on each of n levels: O(2ⁿ).

```go
package main

import "fmt"

func calls(n int) int {
    if n == 0 {
        return 1
    }
    return 1 + calls(n-1) + calls(n-1)
}

func main() { fmt.Println(calls(1), calls(2), calls(3), calls(10), calls(11)) }
```

```text
3 7 15 2047 4095
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import "fmt"

func hasPair(nums []int, k int) bool {
    seen := map[int]bool{}
    for _, x := range nums {
        if seen[k-x] {
            return true
        }
        seen[x] = true
    }
    return false
}

func main() { fmt.Println(hasPair([]int{4, 9, 1, 7}, 8), hasPair([]int{4, 9, 1, 7}, 9)) }
```

```text
true false
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
// env: local
package main

import (
    "fmt"
    "time"
)

func work(n int) (s int) {
    for i := range n {
        for j := range 50 {
            s += i ^ j
        }
    }
    return s
}

func main() {
    best := func(n int) time.Duration {
        b := time.Hour
        for range 5 {
            t := time.Now()
            work(n)
            b = min(b, time.Since(t))
        }
        return b
    }
    f := float64(best(1_000_000)) / float64(best(100_000))
    fmt.Println("ten times the input, about ten times the time:", f > 4 && f < 25)
}
```

```text
ten times the input, about ten times the time: true
```

The inner loop always has 50 rounds, no matter how large n is. That is a constant, so the function is O(n). Take the best of several measurements, because other programs disturb you. Run this on your own computer: the clock of the Go Playground stands still while a program calculates.

</details>

```questions
[B] What does O(1) mean?
The effort does not depend on the amount of data. It does not necessarily mean fast.
[B] What is the Big-O of two loops, one after the other?
O(n). Constants are dropped.
[B] Which is better for a million entries, O(n log n) or O(n²)?
O(n log n): about 20 million steps against a million million.
[I] What is the N+1 problem?
One query loads a list, and then one more query runs for each row. Load the related data with a join or with `WHERE id = ANY(...)`.
[I] What does amortised O(1) mean for append?
A single append can be O(n) when the array has to grow. This happens so rarely that n appends together cost O(n).
[I] When is O(n²) acceptable?
When n is small and is guaranteed to stay small. Write the limit down in the code.
[I] Why do we drop constants in Big-O?
Big-O describes growth as n becomes large. A constant factor changes the speed on a particular machine but not the shape of the growth, so O(2n) and O(n) scale the same way. Constants still matter in practice, which is why you measure too.
[I] What is the time complexity of a recursive Fibonacci without memoisation?
About O(2ⁿ): each call makes two more, and the same values are recomputed many times. With memoisation it becomes O(n).
[A] Why can a linear search be faster than a map lookup?
For few elements, the slice lies in one block of memory and needs no hash. Big-O only describes growth, not the starting cost.
```

```quiz
[
  {"q": "What is the Big-O of two nested loops over the same n items?", "options": ["O(n)", "O(2n)", "O(n²)"], "answer": 2, "why": "The inner loop runs n times for each of the n outer steps."},
  {"q": "What does O(n² + 5n + 100) simplify to?", "options": ["O(n²)", "O(n² + n)", "O(100)"], "answer": 0, "why": "Keep only the fastest-growing term and drop constants."},
  {"q": "Binary search on a million sorted items needs about how many steps?", "options": ["20", "1,000", "1,000,000"], "answer": 0, "why": "log₂(1,000,000) is about 20."}
]
```
