Big-O notation describes how the running time (or memory) of an algorithm **grows** as the input gets bigger. It ignores constant factors and small inputs and asks one question: if the data doubles, what happens to the work?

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

::: python
## Same task, three costs

Does a list contain a duplicate?

```python
import time

def has_dup_quadratic(nums):          # O(n²) time, O(1) space
    for i in range(len(nums)):
        for j in range(i + 1, len(nums)):
            if nums[i] == nums[j]:
                return True
    return False

def has_dup_sort(nums):               # O(n log n) time, O(n) space for the sorted copy
    s = sorted(nums)
    return any(s[i] == s[i + 1] for i in range(len(s) - 1))

def has_dup_set(nums):                # O(n) time, O(n) space
    seen = set()
    for n in nums:
        if n in seen:
            return True
        seen.add(n)
    return False

data = list(range(3000))
for f in (has_dup_quadratic, has_dup_sort, has_dup_set):
    t = time.perf_counter()
    f(data)
    print(f"{f.__name__:20} {time.perf_counter() - t:.4f}s")
```

## Hidden costs in Python

| Looks cheap | Actually |
| --- | --- |
| `x in my_list` | O(n) |
| `my_list.pop(0)`, `insert(0, x)` | O(n) |
| `s += piece` in a loop | O(n²) total |
| `my_list[a:b]` | O(b - a) copy |
| `sorted(x)` | O(n log n) |
:::

::: go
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
:::

## Practice

1. Give the Big-O of: a loop from 1 to n that doubles `i` each time; two nested loops where the inner runs from `i` to n; a recursive function that calls itself twice on `n - 1`.
2. Rewrite an O(n²) "find a pair that sums to k" into O(n).
3. Time a function on inputs of size 1,000, 10,000 and 100,000 and decide its Big-O from the numbers.

## Interview questions

<details><summary>Why do we drop constants in Big-O?</summary>

Big-O describes growth as n becomes large. A constant factor changes the speed on a particular machine but not the shape of the growth, so O(2n) and O(n) scale the same way. Constants still matter in practice, which is why you measure too.
</details>

<details><summary>What is the time complexity of a recursive Fibonacci without memoisation?</summary>

About O(2ⁿ): each call makes two more, and the same values are recomputed many times. With memoisation it becomes O(n).
</details>

```quiz
[
  {"q": "What is the Big-O of two nested loops over the same n items?", "options": ["O(n)", "O(2n)", "O(n²)"], "answer": 2, "why": "The inner loop runs n times for each of the n outer steps."},
  {"q": "What does O(n² + 5n + 100) simplify to?", "options": ["O(n²)", "O(n² + n)", "O(100)"], "answer": 0, "why": "Keep only the fastest-growing term and drop constants."},
  {"q": "Binary search on a million sorted items needs about how many steps?", "options": ["20", "1,000", "1,000,000"], "answer": 0, "why": "log₂(1,000,000) is about 20."}
]
```
