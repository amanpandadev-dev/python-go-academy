**Dynamic programming (DP)** solves a problem by breaking it into overlapping sub-problems, solving each sub-problem **once**, and storing its answer. It turns many exponential brute-force solutions into polynomial ones. It has a reputation for being difficult, and it becomes approachable once you follow a fixed recipe.

## The problem it solves

A greedy algorithm decides quickly, but sometimes wrongly. Trying everything is right, but takes forever. **Dynamic programming** is the way in between: it looks at *all* choices, but solves each small task only *once*, and writes the answer down.

**An analogy.** Write "1+1+1+1+1" on a sheet and ask a child for the result. It counts: five. Now write another "+1" behind it. The child says "six" at once. Why so quickly? It did not count again. It *remembered* the five. That is the whole of dynamic programming: remember what you already know, and only add the new part.

The name, by the way, has no deep meaning. Its inventor chose it because it sounded impressive.

## When to use DP

Look for both properties:

1. **Optimal substructure:** the best answer is built from best answers to smaller problems.
2. **Overlapping sub-problems:** the same smaller problems come up again and again.

Clue words: "number of ways", "minimum cost", "maximum profit", "longest", "can you reach".

## The recipe

1. **State:** what does `dp[i]` (or `dp[i][j]`) mean, in one sentence?
2. **Transition:** how is `dp[i]` computed from smaller states?
3. **Base cases:** the smallest states, answered directly.
4. **Order:** compute states so their dependencies are ready (or use memoised recursion).
5. **Answer:** which state holds the final result?

**Top-down** (recursion + memo) is often easier to write. **Bottom-up** (a loop filling a table) avoids recursion limits and can often be squeezed into less memory.

## Classic problems

| Problem | State | Transition |
| --- | --- | --- |
| Climbing stairs (1 or 2 steps) | ways to reach step i | `dp[i] = dp[i-1] + dp[i-2]` |
| Coin change (fewest coins) | fewest coins for amount a | `dp[a] = min(dp[a-c] + 1)` over coins c |
| House robber | best loot from the first i houses | `dp[i] = max(dp[i-1], dp[i-2] + house[i])` |
| Longest common subsequence | LCS of a[:i] and b[:j] | equal: `dp[i-1][j-1] + 1`, else `max(dp[i-1][j], dp[i][j-1])` |
| 0/1 knapsack | best value with capacity w | `dp[w] = max(dp[w], dp[w-weight] + value)`, w going down |

## Top-down and bottom-up

```go
package main

import "fmt"

func main() {
    memo := map[int]int{}
    var climb func(n int) int // top-down
    climb = func(n int) int {
        if n <= 1 {
            return 1
        }
        if v, ok := memo[n]; ok {
            return v
        }
        memo[n] = climb(n-1) + climb(n-2)
        return memo[n]
    }

    climbTable := func(n int) int { // bottom-up, O(1) space
        a, b := 1, 1
        for i := 0; i < n-1; i++ {
            a, b = b, a+b
        }
        return b
    }
    fmt.Println(climb(30), climbTable(30))
}
```

## Coin change, house robber, LCS and knapsack

```go
package main

import (
    "fmt"
    "math"
)

func coinChange(coins []int, amount int) int {
    dp := make([]int, amount+1)
    for a := 1; a <= amount; a++ {
        dp[a] = math.MaxInt32
        for _, c := range coins {
            if c <= a && dp[a-c] != math.MaxInt32 && dp[a-c]+1 < dp[a] {
                dp[a] = dp[a-c] + 1
            }
        }
    }
    if dp[amount] == math.MaxInt32 {
        return -1
    }
    return dp[amount]
}

func rob(houses []int) int {
    prev, cur := 0, 0
    for _, h := range houses {
        prev, cur = cur, max(cur, prev+h)
    }
    return cur
}

func lcs(a, b string) int {
    dp := make([][]int, len(a)+1)
    for i := range dp {
        dp[i] = make([]int, len(b)+1)
    }
    for i := 1; i <= len(a); i++ {
        for j := 1; j <= len(b); j++ {
            if a[i-1] == b[j-1] {
                dp[i][j] = dp[i-1][j-1] + 1
            } else {
                dp[i][j] = max(dp[i-1][j], dp[i][j-1])
            }
        }
    }
    return dp[len(a)][len(b)]
}

func knapsack(items [][2]int, capacity int) int { // items: weight, value
    dp := make([]int, capacity+1)
    for _, it := range items {
        w, v := it[0], it[1]
        for c := capacity; c >= w; c-- {
            dp[c] = max(dp[c], dp[c-w]+v)
        }
    }
    return dp[capacity]
}

func main() {
    fmt.Println(coinChange([]int{1, 3, 4}, 6), rob([]int{2, 7, 9, 3, 1}), lcs("abcde", "ace"),
        knapsack([][2]int{{1, 1}, {3, 4}, {4, 5}, {5, 7}}, 7))
}
```

## Fill the table by hand

The best way to understand it is to look at the table. The fewest coins for each amount, with coins of 1, 3 and 4:

```go
package main

import (
    "fmt"
    "math"
)

func main() {
    coins := []int{1, 3, 4}
    const amount = 10
    need := make([]int, amount+1)
    last := make([]int, amount+1) // which coin was the last one?
    for a := 1; a <= amount; a++ {
        need[a] = math.MaxInt
        for _, c := range coins {
            if c <= a && need[a-c]+1 < need[a] {
                need[a], last[a] = need[a-c]+1, c
            }
        }
    }
    fmt.Println("amount", []int{0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10})
    fmt.Println("coins ", need)
    for a := amount; a > 0; a -= last[a] { // follow the notes backwards
        fmt.Print(last[a], " ")
    }
    fmt.Println()
}
```

```text
amount [0 1 2 3 4 5 6 7 8 9 10]
coins  [0 1 2 1 1 2 2 2 2 3 3]
3 3 4
```

Take the amount 6. The last coin was a 1, a 3 or a 4. So look at 5, 3 and 2, whose answers are already there: 2, 1 and 2. The best is 1, plus this one coin: 2. You never have to know *how* the 3 was paid.

The second array answers the question that comes next: "And *which* coins?" Store the decision, and go backwards from the end.

## From recursion to a table

If you do not see the table, write the recursion first. It is only the definition of the task. Then a memory makes it fast. For two texts: what is the least number of changes that turns one into the other?

```go
package main

import (
    "fmt"
    "math"
)

func distance(a, b string) int {
    type key struct{ i, j int }
    memo := map[key]int{}
    var d func(i, j int) int
    d = func(i, j int) int { // from a[i:] to b[j:]
        if i == len(a) {
            return len(b) - j // insert the rest
        }
        if j == len(b) {
            return len(a) - i // delete the rest
        }
        k := key{i, j}
        if v, ok := memo[k]; ok {
            return v
        }
        best := d(i+1, j+1) // the same letter: free
        if a[i] != b[j] {
            best = 1 + min(best, d(i+1, j), d(i, j+1)) // replace, delete, insert
        }
        memo[k] = best
        return best
    }
    return d(0, 0)
}

func main() {
    fmt.Println(distance("kitten", "sitting"), distance("pune", "pune"), distance("", "tea"))
    best, word := math.MaxInt, ""
    for _, w := range []string{"status", "commit", "checkout"} {
        if d := distance("comit", w); d < best {
            best, word = d, w
        }
    }
    fmt.Println("did you mean", word+"?")
}
```

```text
3 0 3
did you mean commit?
```

The last lines are how command-line tools produce their "did you mean ...?". The function works with bytes, so for names with accents, use `[]rune`.

**State** is the magic word: *what do I have to know to decide about the rest?* Here, it is two positions. How you got there does not matter. If you need more information, the state gets one more dimension, and the table becomes larger. The effort is the number of states times the work per state.

## Saving memory

Often, a row only depends on the one before. Then two rows are enough, or even one. The order becomes important. In the knapsack, each article may be taken once, so you go through the weights *backwards*. Otherwise you would use an article a second time in the same round:

```go
package main

import "fmt"

func pack(weight, value []int, limit int, backwards bool) int {
    best := make([]int, limit+1)
    for i := range weight {
        if backwards {
            for w := limit; w >= weight[i]; w-- {
                best[w] = max(best[w], best[w-weight[i]]+value[i])
            }
        } else {
            for w := weight[i]; w <= limit; w++ {
                best[w] = max(best[w], best[w-weight[i]]+value[i])
            }
        }
    }
    return best[limit]
}

func main() {
    w, v := []int{3, 4, 5}, []int{30, 50, 60}
    fmt.Println("each once:      ", pack(w, v, 8, true))
    fmt.Println("as often as you like:", pack(w, v, 8, false))
}
```

```text
each once:       90
as often as you like: 100
```

The second result is not an error, but the answer to a different question. With an unlimited supply, two pieces of 4 kilos are the best.

## Real-world use: what is worth storing?

You have 8 GB for a cache, and a list of candidates, each with a size and the time it saves per day. This is the knapsack. In the same way, you distribute a budget over advertisements, or choose which tests should run when there are only five minutes. `git diff` compares two files with a close relative of the edit distance. And the planner of PostgreSQL uses dynamic programming to find the best order for a join of up to about a dozen tables. For more, it switches to a method that is only good enough, because the number of states explodes.

In the everyday life of a backend, you will rarely write a table like this yourself. But the core idea, *never calculate the same thing twice*, you will need every day. There, it is called a cache.

## Exercises

1. Count the unique paths from the top-left to the bottom-right of a grid moving only right or down.
2. Longest increasing subsequence in O(n²), then in O(n log n).
3. Edit distance between two words (insert, delete, replace).
4. Can the list be split into two parts with equal sums? (partition, a knapsack variant)

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

func paths(rows, cols int) int {
    row := make([]int, cols)
    row[0] = 1
    for range rows {
        for c := 1; c < cols; c++ {
            row[c] += row[c-1] // from above (old value) plus from the left
        }
    }
    return row[cols-1]
}

func main() { fmt.Println(paths(3, 7), paths(1, 5)) }
```

```text
28 1
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "fmt"
    "slices"
)

func lisSlow(a []int) (best int) {
    dp := make([]int, len(a)) // the longest one that ends at i
    for i := range a {
        dp[i] = 1
        for j := range i {
            if a[j] < a[i] {
                dp[i] = max(dp[i], dp[j]+1)
            }
        }
        best = max(best, dp[i])
    }
    return best
}

func lisFast(a []int) int {
    var tails []int // the smallest possible end for each length
    for _, x := range a {
        i, _ := slices.BinarySearch(tails, x)
        if i == len(tails) {
            tails = append(tails, x)
        } else {
            tails[i] = x
        }
    }
    return len(tails)
}

func main() {
    a := []int{10, 9, 2, 5, 3, 7, 101, 18}
    fmt.Println(lisSlow(a), lisFast(a))
}
```

```text
4 4
```

The smaller the end of a row, the easier it is to continue it. That is why only the smallest end per length matters.

</details>

<details><summary>Solution to exercise 3</summary>

The function `distance` in the section "From recursion to a table" is the solution from the top down. Here with two rows, from the bottom up:

```go
package main

import "fmt"

func distance(a, b string) int {
    prev := make([]int, len(b)+1)
    for j := range prev {
        prev[j] = j
    }
    for i := range len(a) {
        cur := []int{i + 1}
        for j := range len(b) {
            d := prev[j]
            if a[i] != b[j] {
                d = 1 + min(d, prev[j+1], cur[j])
            }
            cur = append(cur, d)
        }
        prev = cur
    }
    return prev[len(b)]
}

func main() { fmt.Println(distance("kitten", "sitting")) }
```

```text
3
```

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import "fmt"

func canSplit(a []int) bool {
    sum := 0
    for _, x := range a {
        sum += x
    }
    if sum%2 != 0 {
        return false
    }
    can := make([]bool, sum/2+1)
    can[0] = true
    for _, x := range a {
        for s := sum / 2; s >= x; s-- { // backwards: each one only once
            can[s] = can[s] || can[s-x]
        }
    }
    return can[sum/2]
}

func main() { fmt.Println(canSplit([]int{1, 5, 11, 5}), canSplit([]int{1, 2, 3, 5})) }
```

```text
true false
```

</details>

```questions
[B] What is the basic idea of dynamic programming?
Break a problem into smaller ones that overlap, solve each only once, and store the answers.
[B] What is a state?
The information that you need to decide about the rest, for example the remaining amount, or the positions in two texts.
[I] What is the difference between top-down and bottom-up?
Top-down is a recursion with a memory, and calculates only what is needed. Bottom-up fills a table from the smallest case on, without recursion.
[I] Why does the loop over the weight run backwards in the 0/1 knapsack?
So that the values from the round before are used. Forwards, the same article could be taken several times.
[I] How do you find the solution itself and not only its value?
Store for each state which choice was the best, and follow these notes back from the end.
[I] When is greedy enough instead of dynamic programming?
When it can be proven that the best local choice is part of an optimal solution, as with the usual coins.
[I] Memoisation or tabulation?
Memoisation (top-down) computes only the states you need and follows the problem's natural recursion. Tabulation (bottom-up) avoids recursion depth limits and makes it easy to keep only the last row or two, cutting memory.
[I] How do you work out a DP's complexity?
Number of states × work per state. LCS has (m + 1)(n + 1) states with O(1) work each: O(mn). Coin change has amount + 1 states with O(coins) work each: O(amount × coins).
[A] Why is the knapsack solution called pseudo-polynomial?
Its effort is O(n · W) and depends on the size of the number W, not on its number of digits. If W becomes huge, the table does too.
```

```quiz
[
  {"q": "coinChange([]int{1, 3, 4}, 6) returns...", "options": ["3", "2", "-1"], "answer": 1, "why": "3 + 3; DP finds what greedy misses."},
  {"q": "Why check dp[a-c] != math.MaxInt32 before adding 1?", "options": ["To avoid treating 'impossible' as a real count", "Go requires it", "For speed"], "answer": 0, "why": "MaxInt32 marks unreachable amounts."},
  {"q": "Which is bottom-up DP?", "options": ["A memoised recursive closure", "A loop filling a table from small to large", "Trying every combination"], "answer": 1, "why": "Bottom-up computes states in dependency order."}
]
```
