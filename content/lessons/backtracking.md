**Backtracking** explores every possible solution by building it one choice at a time, and undoing a choice ("backtracking") as soon as it leads nowhere. It solves "generate all..." problems: subsets, permutations, combinations, N-Queens, Sudoku and word searches.

## The template

```text
explore(partial solution):
    if it is complete: record it, return
    for each possible next choice:
        if the choice is allowed:
            make the choice
            explore(the bigger partial solution)
            undo the choice
```

The "undo" step is what makes it backtracking: one shared `path` is reused instead of copying it at every step. **Pruning** (skipping choices that cannot work) is what makes it fast enough.

| Problem | Number of results | Time |
| --- | --- | --- |
| Subsets of n items | 2ⁿ | O(n × 2ⁿ) |
| Permutations of n items | n! | O(n × n!) |
| Combinations of k from n | C(n, k) | O(k × C(n, k)) |

::: python
## Subsets, permutations and combinations

```python
def subsets(nums):
    res, path = [], []
    def explore(i):
        if i == len(nums):
            res.append(path[:])          # copy: path keeps changing
            return
        path.append(nums[i])             # choose nums[i]
        explore(i + 1)
        path.pop()                       # undo
        explore(i + 1)                   # skip nums[i]
    explore(0)
    return res

def permutations(nums):
    res, path, used = [], [], [False] * len(nums)
    def explore():
        if len(path) == len(nums):
            res.append(path[:])
            return
        for i, x in enumerate(nums):
            if not used[i]:
                used[i] = True; path.append(x)
                explore()
                used[i] = False; path.pop()
    explore()
    return res

def combination_sum(cands, target):      # reuse allowed, e.g. coins
    res, path = [], []
    def explore(start, remaining):
        if remaining == 0:
            res.append(path[:]); return
        for i in range(start, len(cands)):
            if cands[i] > remaining:
                break                    # prune: cands is sorted
            path.append(cands[i])
            explore(i, remaining - cands[i])
            path.pop()
    cands.sort()
    explore(0, target)
    return res

print(subsets([1, 2, 3]))
print(permutations([1, 2, 3]))
print(combination_sum([2, 3, 6, 7], 7))
```

`itertools.permutations`, `combinations` and `product` cover the simple cases in real code.

## N-Queens

Place n queens so none attack each other. Track used columns and diagonals in sets so each check is O(1).

```python
def n_queens(n):
    cols, d1, d2, board, count = set(), set(), set(), [], 0
    def place(r):
        nonlocal count
        if r == n:
            count += 1
            return
        for c in range(n):
            if c in cols or r - c in d1 or r + c in d2:
                continue                  # prune
            cols.add(c); d1.add(r - c); d2.add(r + c)
            place(r + 1)
            cols.remove(c); d1.remove(r - c); d2.remove(r + c)
    place(0)
    return count

print([n_queens(n) for n in range(1, 9)])   # [1, 0, 0, 2, 10, 4, 40, 92]
```

```quiz-python
[
  {"q": "Why append path[:] rather than path?", "options": ["Style", "path is changed later, so store a copy", "path[:] is faster"], "answer": 1, "why": "Otherwise every result would be the same list, emptied by the end."},
  {"q": "How many subsets does a set of 4 items have?", "options": ["8", "16", "24"], "answer": 1, "why": "2⁴ = 16, including the empty set."},
  {"q": "What does pruning do?", "options": ["Skips choices that cannot lead to a solution", "Sorts the results", "Removes duplicates at the end"], "answer": 0, "why": "Cutting dead branches early saves huge amounts of work."}
]
```
:::

::: go
## Subsets, permutations and combinations

Appending a copy of `path` matters in Go too: `path` shares its array, so later changes would overwrite stored results.

```go
package main

import (
    "fmt"
    "slices"
    "sort"
)

func subsets(nums []int) [][]int {
    var res [][]int
    var path []int
    var explore func(i int)
    explore = func(i int) {
        if i == len(nums) {
            res = append(res, slices.Clone(path))
            return
        }
        path = append(path, nums[i]) // choose
        explore(i + 1)
        path = path[:len(path)-1] // undo
        explore(i + 1)            // skip
    }
    explore(0)
    return res
}

func permutations(nums []int) [][]int {
    var res [][]int
    var path []int
    used := make([]bool, len(nums))
    var explore func()
    explore = func() {
        if len(path) == len(nums) {
            res = append(res, slices.Clone(path))
            return
        }
        for i, x := range nums {
            if !used[i] {
                used[i] = true
                path = append(path, x)
                explore()
                used[i] = false
                path = path[:len(path)-1]
            }
        }
    }
    explore()
    return res
}

func combinationSum(cands []int, target int) [][]int {
    sort.Ints(cands)
    var res [][]int
    var path []int
    var explore func(start, remaining int)
    explore = func(start, remaining int) {
        if remaining == 0 {
            res = append(res, slices.Clone(path))
            return
        }
        for i := start; i < len(cands) && cands[i] <= remaining; i++ { // prune
            path = append(path, cands[i])
            explore(i, remaining-cands[i])
            path = path[:len(path)-1]
        }
    }
    explore(0, target)
    return res
}

func main() {
    fmt.Println(subsets([]int{1, 2, 3}))
    fmt.Println(permutations([]int{1, 2, 3}))
    fmt.Println(combinationSum([]int{2, 3, 6, 7}, 7))
}
```

## N-Queens

```go
package main

import "fmt"

func nQueens(n int) int {
    cols, d1, d2 := map[int]bool{}, map[int]bool{}, map[int]bool{}
    count := 0
    var place func(r int)
    place = func(r int) {
        if r == n {
            count++
            return
        }
        for c := 0; c < n; c++ {
            if cols[c] || d1[r-c] || d2[r+c] {
                continue
            }
            cols[c], d1[r-c], d2[r+c] = true, true, true
            place(r + 1)
            cols[c], d1[r-c], d2[r+c] = false, false, false
        }
    }
    place(0)
    return count
}

func main() {
    for n := 1; n <= 8; n++ {
        fmt.Print(nQueens(n), " ")
    }
    fmt.Println()
}
```

```quiz-go
[
  {"q": "Why store slices.Clone(path) instead of path?", "options": ["Style", "path shares its array and will change", "Clone sorts it"], "answer": 1, "why": "Without a copy, stored results would be overwritten."},
  {"q": "How many permutations do 5 distinct items have?", "options": ["25", "120", "32"], "answer": 1, "why": "5! = 120."},
  {"q": "How do you undo the last choice on path?", "options": ["path = path[:len(path)-1]", "path.pop()", "delete(path)"], "answer": 0, "why": "Re-slice to drop the last element."}
]
```
:::

## Practice

1. Generate all valid combinations of n pairs of brackets.
2. Find all words from a list that can be traced on a letter grid (word search).
3. Solve a Sudoku.
4. Partition a string into palindromes in every possible way.

## Interview questions

<details><summary>Backtracking or dynamic programming?</summary>

Backtracking when you must list every solution, or the search space can be pruned heavily. Dynamic programming when you only need a count or an optimum and the same sub-problems repeat, so their answers can be reused.
</details>
