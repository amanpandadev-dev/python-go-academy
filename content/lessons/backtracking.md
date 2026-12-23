**Backtracking** explores every possible solution by building it one choice at a time, and undoing a choice ("backtracking") as soon as it leads nowhere. It solves "generate all..." problems: subsets, permutations, combinations, N-Queens, Sudoku and word searches.

## The problem it solves

"Show me all possible combinations." "Is there any way at all to fill this plan?" Sometimes there is no clever formula, and you really have to try. The question is only how to do it *systematically*, without forgetting anything and without trying what is hopeless.

**An analogy.** You are in a maze. At every fork, you take the first path and hold on to a thread. If you reach a dead end, you follow the thread back to the last fork, and take the next path. You never go the same way twice, and you find the exit if there is one. The thread is the recursion. Going back is the **undo**. And if you can see from far away that a path is blocked by a wall, you do not even walk in. This is called **pruning**, and it decides between a second and a year.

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

## See the tree

```go
package main

import (
    "fmt"
    "strings"
)

func main() {
    items := []string{"a", "b", "c"}
    var path []string
    var walk func(i int)
    walk = func(i int) {
        fmt.Printf("%s%v\n", strings.Repeat("  ", len(path)), path)
        for j := i; j < len(items); j++ {
            path = append(path, items[j]) // choose
            walk(j + 1)                   // explore
            path = path[:len(path)-1]     // undo
        }
    }
    walk(0)
}
```

```text
[]
  [a]
    [a b]
      [a b c]
    [a c]
  [b]
    [b c]
  [c]
```

The indentation shows how deep you are. After each branch, `path` is exactly as it was before. If you forget the undo, choices from the last branch stay in the next one, and the results become longer and longer. That is the most frequent mistake.

The second most frequent one is specific to Go: `result = append(result, path)` stores a slice that points to the *same* array. All the results change later. Always store `slices.Clone(path)`.

## Pruning, counted

Which selection of parcels weighs exactly 60 kilos? Count how many situations are looked at, with and without thinking:

```go
package main

import "fmt"

func solve(w []int, target int, prune bool) (found, visited int) {
    rest := make([]int, len(w)+1) // the weight of everything from i on
    for i := len(w) - 1; i >= 0; i-- {
        rest[i] = rest[i+1] + w[i]
    }
    var walk func(i, left int)
    walk = func(i, left int) {
        visited++
        if left == 0 && (prune || i == len(w)) {
            found++
            return
        }
        if i == len(w) || prune && (left < 0 || left > rest[i]) {
            return // too much already, or not reachable any more
        }
        walk(i+1, left-w[i]) // take it
        walk(i+1, left)      // leave it
    }
    walk(0, target)
    return found, visited
}

func main() {
    w := []int{23, 21, 19, 17, 15, 14, 13, 12, 11, 9, 8, 7, 6, 5, 4, 3}
    f1, v1 := solve(w, 60, false)
    f2, v2 := solve(w, 60, true)
    fmt.Println(f1, "solutions,", v1, "situations")
    fmt.Println(f2, "solutions,", v2, "situations")
}
```

```text
461 solutions, 131071 situations
461 solutions, 7273 situations
```

The same solutions with far fewer steps. Two thoughts were enough. "It is already too heavy", and "even everything that is left would not be enough". Sorting the heavy ones to the front helps too, because dead ends then show up earlier.

## All of them, or just one?

If one solution is enough, return a `bool`, and stop everything as soon as it is true. If you want to give them out one after the other, an iterator is elegant. The caller decides when it is enough:

```go
package main

import (
    "fmt"
    "iter"
    "slices"
)

func Permutations[T any](a []T) iter.Seq[[]T] {
    return func(yield func([]T) bool) {
        a := slices.Clone(a)
        var walk func(i int) bool
        walk = func(i int) bool {
            if i == len(a) {
                return yield(slices.Clone(a))
            }
            for j := i; j < len(a); j++ {
                a[i], a[j] = a[j], a[i]
                if !walk(i + 1) {
                    return false // the caller has had enough
                }
                a[i], a[j] = a[j], a[i]
            }
            return true
        }
        walk(0)
    }
}

func main() {
    n := 0
    for p := range Permutations([]int{1, 2, 3}) {
        fmt.Print(p, " ")
        if n++; n == 4 {
            break
        }
    }
    fmt.Println()
}
```

```text
[1 2 3] [1 3 2] [2 1 3] [2 3 1]
```

With 20 elements, there are more permutations than you could ever list. The first four still come at once.

## Real-world use: patterns that explode

A regular expression engine with backtracking tries all the possibilities of `(a+)+b`. With thirty letters "a" and no "b", it needs minutes. Attackers use this to paralyse servers with a single request. The attack is called **ReDoS**. Go's package `regexp` works differently and never goes back. It guarantees a time that only grows linearly with the length of the text. The price: some features, such as back references, do not exist:

```go
package main

import (
    "fmt"
    "regexp"
    "strings"
    "time"
)

func main() {
    text := strings.Repeat("a", 5000)
    start := time.Now()
    fmt.Println(regexp.MustCompile(`^(a+)+b$`).MatchString(text))
    fmt.Println("finished within a second:", time.Since(start) < time.Second)
}
```

```text
false
finished within a second: true
```

Solvers for timetables, the selection of versions in package managers, and the planning of routes use backtracking with very clever pruning.

## Exercises

1. Generate all valid combinations of n pairs of brackets.
2. Find all words from a list that can be traced on a letter grid (word search).
3. Solve a Sudoku.
4. Partition a string into palindromes in every possible way.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

func brackets(n int) (out []string) {
    var walk func(s string, open, closed int)
    walk = func(s string, open, closed int) {
        if len(s) == 2*n {
            out = append(out, s)
            return
        }
        if open < n {
            walk(s+"(", open+1, closed)
        }
        if closed < open { // never more closing than opening ones
            walk(s+")", open, closed+1)
        }
    }
    walk("", 0, 0)
    return out
}

func main() { fmt.Println(brackets(3)) }
```

```text
[((())) (()()) (())() ()(()) ()()()]
```

Strings are copied when they are extended, so no undo is needed here.

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import "fmt"

func find(grid []string, words []string) (out []string) {
    g := make([][]byte, len(grid))
    for i := range grid {
        g[i] = []byte(grid[i])
    }
    var walk func(r, c int, w string) bool
    walk = func(r, c int, w string) bool {
        if w == "" {
            return true
        }
        if r < 0 || c < 0 || r >= len(g) || c >= len(g[0]) || g[r][c] != w[0] {
            return false
        }
        g[r][c] = 0 // used
        ok := walk(r+1, c, w[1:]) || walk(r-1, c, w[1:]) || walk(r, c+1, w[1:]) || walk(r, c-1, w[1:])
        g[r][c] = w[0] // undo
        return ok
    }
    for _, w := range words {
        found := false
        for r := range g {
            for c := range g[0] {
                found = found || walk(r, c, w)
            }
        }
        if found {
            out = append(out, w)
        }
    }
    return out
}

func main() {
    fmt.Println(find([]string{"tea", "ric", "xoe"}, []string{"tea", "rice", "tree", "tric"}))
}
```

```text
[tea rice tric]
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import (
    "fmt"
    "strings"
)

type Board [9][9]byte

func (b *Board) ok(r, c int, d byte) bool {
    for i := range 9 {
        if b[r][i] == d || b[i][c] == d || b[r/3*3+i/3][c/3*3+i%3] == d {
            return false
        }
    }
    return true
}

func (b *Board) Solve() bool {
    for r := range 9 {
        for c := range 9 {
            if b[r][c] != '.' {
                continue
            }
            for d := byte('1'); d <= '9'; d++ {
                if b.ok(r, c, d) {
                    b[r][c] = d
                    if b.Solve() {
                        return true
                    }
                }
            }
            b[r][c] = '.' // nothing fits: an earlier choice was wrong
            return false
        }
    }
    return true
}

func main() {
    var b Board
    for r, row := range strings.Fields("53..7.... 6..195... .98....6. 8...6...3 4..8.3..1 7...2...6 .6....28. ...419..5 ....8..79") {
        copy(b[r][:], row)
    }
    fmt.Println(b.Solve())
    fmt.Println(string(b[0][:]), string(b[8][:]))
}
```

```text
true
534678912 345286179
```

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import (
    "fmt"
    "slices"
)

func isPal(s string) bool {
    for i := range len(s) / 2 {
        if s[i] != s[len(s)-1-i] {
            return false
        }
    }
    return true
}

func partitions(s string) (out [][]string) {
    var path []string
    var walk func(rest string)
    walk = func(rest string) {
        if rest == "" {
            out = append(out, slices.Clone(path))
            return
        }
        for i := 1; i <= len(rest); i++ {
            if isPal(rest[:i]) {
                path = append(path, rest[:i])
                walk(rest[i:])
                path = path[:len(path)-1]
            }
        }
    }
    walk(s)
    return out
}

func main() { fmt.Println(partitions("aab")) }
```

```text
[[a a b] [aa b]]
```

</details>

```questions
[B] What is backtracking?
Building a solution step by step, and taking the last step back as soon as it leads nowhere.
[B] What are the three steps in the loop?
Choose, explore, undo. After the undo, the state is exactly as it was before the choice.
[I] Why do you store slices.Clone(path) and not path?
All results would share the same array, and later choices would overwrite the ones already stored.
[I] What is pruning?
Leaving out branches that cannot lead to a solution, for example because a limit is already exceeded.
[I] How do you stop as soon as one solution is found?
Return a bool from the recursive function, and return true immediately at every level.
[I] How many subsets and permutations of n elements are there?
2 to the power of n subsets and n! permutations. For 20 elements, that is about a million and about 2.4 billion billion.
[I] Backtracking or dynamic programming?
Backtracking when you must list every solution, or the search space can be pruned heavily. Dynamic programming when you only need a count or an optimum and the same sub-problems repeat, so their answers can be reused.
[A] What is ReDoS, and why is Go's regexp package safe from it?
An input that makes a backtracking regular expression engine run for an exponential time. Go uses an automaton whose time grows linearly with the length of the text.
```

```quiz
[
  {"q": "Why store slices.Clone(path) instead of path?", "options": ["Style", "path shares its array and will change", "Clone sorts it"], "answer": 1, "why": "Without a copy, stored results would be overwritten."},
  {"q": "How many permutations do 5 distinct items have?", "options": ["25", "120", "32"], "answer": 1, "why": "5! = 120."},
  {"q": "How do you undo the last choice on path?", "options": ["path = path[:len(path)-1]", "path.pop()", "delete(path)"], "answer": 0, "why": "Re-slice to drop the last element."}
]
```
