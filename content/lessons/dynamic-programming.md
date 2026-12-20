**Dynamic programming (DP)** solves a problem by breaking it into overlapping sub-problems, solving each sub-problem **once**, and storing its answer. It turns many exponential brute-force solutions into polynomial ones. It is the topic interviewers love most, and it becomes approachable once you follow a fixed recipe.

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

::: python
## Top-down and bottom-up

```python
from functools import cache

@cache
def climb(n):                          # top-down
    return 1 if n <= 1 else climb(n - 1) + climb(n - 2)

def climb_table(n):                    # bottom-up, O(1) space
    a, b = 1, 1
    for _ in range(n - 1):
        a, b = b, a + b
    return b

print(climb(30), climb_table(30))
```

## Coin change, house robber, LCS and knapsack

```python
def coin_change(coins, amount):
    INF = float("inf")
    dp = [0] + [INF] * amount
    for a in range(1, amount + 1):
        for c in coins:
            if c <= a and dp[a - c] + 1 < dp[a]:
                dp[a] = dp[a - c] + 1
    return dp[amount] if dp[amount] != INF else -1

def rob(houses):
    prev, cur = 0, 0
    for h in houses:
        prev, cur = cur, max(cur, prev + h)
    return cur

def lcs(a, b):
    dp = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            if a[i - 1] == b[j - 1]:
                dp[i][j] = dp[i - 1][j - 1] + 1
            else:
                dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])
    return dp[-1][-1]

def knapsack(items, capacity):          # items: (weight, value), each used once
    dp = [0] * (capacity + 1)
    for w, v in items:
        for c in range(capacity, w - 1, -1):    # downwards so each item is used once
            dp[c] = max(dp[c], dp[c - w] + v)
    return dp[capacity]

print(coin_change([1, 3, 4], 6), rob([2, 7, 9, 3, 1]), lcs("abcde", "ace"), knapsack([(1, 1), (3, 4), (4, 5), (5, 7)], 7))
```

```quiz-python
[
  {"q": "coin_change([1, 3, 4], 6) returns...", "options": ["3", "2", "-1"], "answer": 1, "why": "3 + 3; DP finds what greedy misses."},
  {"q": "Why does the knapsack loop go downwards over capacity?", "options": ["Speed", "So each item is used at most once", "To sort the items"], "answer": 1, "why": "Going down reads values from before this item was considered."},
  {"q": "What does @cache turn plain recursion into?", "options": ["Top-down DP", "Bottom-up DP", "Greedy"], "answer": 0, "why": "Memoised recursion is top-down dynamic programming."}
]
```
:::

::: go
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

```quiz-go
[
  {"q": "coinChange([]int{1, 3, 4}, 6) returns...", "options": ["3", "2", "-1"], "answer": 1, "why": "3 + 3; DP finds what greedy misses."},
  {"q": "Why check dp[a-c] != math.MaxInt32 before adding 1?", "options": ["To avoid treating 'impossible' as a real count", "Go requires it", "For speed"], "answer": 0, "why": "MaxInt32 marks unreachable amounts."},
  {"q": "Which is bottom-up DP?", "options": ["A memoised recursive closure", "A loop filling a table from small to large", "Trying every combination"], "answer": 1, "why": "Bottom-up computes states in dependency order."}
]
```
:::

## Practice

1. Count the unique paths from the top-left to the bottom-right of a grid moving only right or down.
2. Longest increasing subsequence in O(n²), then in O(n log n).
3. Edit distance between two words (insert, delete, replace).
4. Can the list be split into two parts with equal sums? (partition, a knapsack variant)

## Interview questions

<details><summary>Memoisation or tabulation?</summary>

Memoisation (top-down) computes only the states you need and follows the problem's natural recursion. Tabulation (bottom-up) avoids recursion depth limits and makes it easy to keep only the last row or two, cutting memory.
</details>

<details><summary>How do you work out a DP's complexity?</summary>

Number of states × work per state. LCS has (m + 1)(n + 1) states with O(1) work each: O(mn). Coin change has amount + 1 states with O(coins) work each: O(amount × coins).
</details>
