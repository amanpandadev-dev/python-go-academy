The last ten problems cover dynamic programming, greedy choices and backtracking. For DP, state what `dp[i]` means before writing any code.

### 41. Climbing stairs

You climb 1 or 2 steps at a time. How many ways to reach step n? n = 5 → 8.

**Idea:** ways(n) = ways(n − 1) + ways(n − 2), the Fibonacci numbers. Keep only the last two values. **Time** O(n), **space** O(1).

::: python
```python
def climb_stairs(n):
    a, b = 1, 1
    for _ in range(n - 1):
        a, b = b, a + b
    return b

print([climb_stairs(n) for n in range(1, 8)])
```
:::

::: go
```go
func climbStairs(n int) int {
    a, b := 1, 1
    for i := 0; i < n-1; i++ {
        a, b = b, a+b
    }
    return b
}

func main() {
    for n := 1; n <= 7; n++ {
        fmt.Print(climbStairs(n), " ")
    }
    fmt.Println()
}
```
:::

### 42. House robber

You cannot rob two adjacent houses. Maximise the loot. `[2, 7, 9, 3, 1]` → 12 (2 + 9 + 1).

**Idea:** best(i) = max(best(i − 1), best(i − 2) + house[i]). **Time** O(n), **space** O(1).

::: python
```python
def rob(houses):
    skip, take = 0, 0                 # best so far without / with the previous house
    for h in houses:
        skip, take = max(skip, take), skip + h
    return max(skip, take)

print(rob([2, 7, 9, 3, 1]), rob([1, 2, 3, 1]))
```
:::

::: go
```go
func rob(houses []int) int {
    skip, take := 0, 0
    for _, h := range houses {
        skip, take = max(skip, take), skip+h
    }
    return max(skip, take)
}

func main() {
    fmt.Println(rob([]int{2, 7, 9, 3, 1}), rob([]int{1, 2, 3, 1}))
}
```
:::

### 43. Coin change

Fewest coins that make an amount, or -1. `coins = [1, 2, 5], amount = 11` → 3 (5 + 5 + 1).

**Idea:** dp[a] = 1 + min(dp[a − c]) over coins c ≤ a. **Time** O(amount × coins).

::: python
```python
def coin_change(coins, amount):
    dp = [0] + [float("inf")] * amount
    for a in range(1, amount + 1):
        for c in coins:
            if c <= a:
                dp[a] = min(dp[a], dp[a - c] + 1)
    return dp[amount] if dp[amount] != float("inf") else -1

print(coin_change([1, 2, 5], 11), coin_change([2], 3), coin_change([1, 3, 4], 6))
```
:::

::: go
```go
func coinChange(coins []int, amount int) int {
    dp := make([]int, amount+1)
    for a := 1; a <= amount; a++ {
        dp[a] = amount + 1 // larger than any real answer
        for _, c := range coins {
            if c <= a {
                dp[a] = min(dp[a], dp[a-c]+1)
            }
        }
    }
    if dp[amount] > amount {
        return -1
    }
    return dp[amount]
}

func main() {
    fmt.Println(coinChange([]int{1, 2, 5}, 11), coinChange([]int{2}, 3), coinChange([]int{1, 3, 4}, 6))
}
```
:::

### 44. Longest increasing subsequence

`[10, 9, 2, 5, 3, 7, 101, 18]` → 4 (for example 2, 3, 7, 18).

**Idea (O(n log n)):** keep `tails`, where `tails[i]` is the smallest possible last value of an increasing subsequence of length i + 1. For each number, binary search its position in `tails` and replace (or append). The length of `tails` is the answer.

::: python
```python
import bisect

def length_of_lis(nums):
    tails = []
    for x in nums:
        i = bisect.bisect_left(tails, x)
        if i == len(tails):
            tails.append(x)
        else:
            tails[i] = x
    return len(tails)

print(length_of_lis([10, 9, 2, 5, 3, 7, 101, 18]), length_of_lis([7, 7, 7]))
```
:::

::: go
```go
func lengthOfLIS(nums []int) int {
    var tails []int
    for _, x := range nums {
        i := sort.SearchInts(tails, x) // first index with tails[i] >= x
        if i == len(tails) {
            tails = append(tails, x)
        } else {
            tails[i] = x
        }
    }
    return len(tails)
}

func main() {
    fmt.Println(lengthOfLIS([]int{10, 9, 2, 5, 3, 7, 101, 18}), lengthOfLIS([]int{7, 7, 7}))
}
```
:::

### 45. Unique paths in a grid

Moving only right or down, how many paths cross an m × n grid? 3 × 7 → 28.

**Idea:** paths into a cell = paths from above + paths from the left. One row of memory is enough. **Time** O(m × n).

::: python
```python
def unique_paths(m, n):
    row = [1] * n
    for _ in range(1, m):
        for c in range(1, n):
            row[c] += row[c - 1]
    return row[-1]

print(unique_paths(3, 7), unique_paths(3, 2))
```
:::

::: go
```go
func uniquePaths(m, n int) int {
    row := make([]int, n)
    for i := range row {
        row[i] = 1
    }
    for r := 1; r < m; r++ {
        for c := 1; c < n; c++ {
            row[c] += row[c-1]
        }
    }
    return row[n-1]
}

func main() {
    fmt.Println(uniquePaths(3, 7), uniquePaths(3, 2))
}
```
:::

### 46. Word break

Can the string be split into dictionary words? `"leetcode"`, `["leet", "code"]` → true.

**Idea:** ok[i] is true if some word ends at i and ok[i − len(word)] is true. **Time** O(n × words × word length).

::: python
```python
def word_break(s, words):
    ok = [True] + [False] * len(s)
    for i in range(1, len(s) + 1):
        ok[i] = any(ok[i - len(w)] and s[i - len(w):i] == w for w in words if len(w) <= i)
    return ok[-1]

print(word_break("leetcode", ["leet", "code"]), word_break("catsandog", ["cats", "dog", "sand", "and", "cat"]))
```
:::

::: go
```go
func wordBreak(s string, words []string) bool {
    ok := make([]bool, len(s)+1)
    ok[0] = true
    for i := 1; i <= len(s); i++ {
        for _, w := range words {
            if len(w) <= i && ok[i-len(w)] && s[i-len(w):i] == w {
                ok[i] = true
                break
            }
        }
    }
    return ok[len(s)]
}

func main() {
    fmt.Println(wordBreak("leetcode", []string{"leet", "code"}), wordBreak("catsandog", []string{"cats", "dog", "sand", "and", "cat"}))
}
```
:::

### 47. Edit distance

The fewest single-character inserts, deletes or replacements turning one word into another. `"horse"` → `"ros"` = 3.

**Idea:** dp[i][j] = edits for the first i letters of a and the first j letters of b. Equal letters cost nothing; otherwise 1 + min(insert, delete, replace). **Time** O(m × n).

::: python
```python
def edit_distance(a, b):
    m, n = len(a), len(b)
    dp = [[0] * (n + 1) for _ in range(m + 1)]
    for i in range(m + 1):
        dp[i][0] = i
    for j in range(n + 1):
        dp[0][j] = j
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            if a[i - 1] == b[j - 1]:
                dp[i][j] = dp[i - 1][j - 1]
            else:
                dp[i][j] = 1 + min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
    return dp[m][n]

print(edit_distance("horse", "ros"), edit_distance("intention", "execution"))
```
:::

::: go
```go
func editDistance(a, b string) int {
    m, n := len(a), len(b)
    dp := make([][]int, m+1)
    for i := range dp {
        dp[i] = make([]int, n+1)
        dp[i][0] = i
    }
    for j := 0; j <= n; j++ {
        dp[0][j] = j
    }
    for i := 1; i <= m; i++ {
        for j := 1; j <= n; j++ {
            if a[i-1] == b[j-1] {
                dp[i][j] = dp[i-1][j-1]
            } else {
                dp[i][j] = 1 + min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1])
            }
        }
    }
    return dp[m][n]
}

func main() {
    fmt.Println(editDistance("horse", "ros"), editDistance("intention", "execution"))
}
```
:::

### 48. Jump game II (greedy)

`nums[i]` is the farthest jump from index i. Fewest jumps to reach the end? `[2, 3, 1, 1, 4]` → 2.

**Idea:** BFS in levels without a queue: track the farthest index reachable with the current number of jumps; when you pass the current level's end, take another jump. **Time** O(n).

::: python
```python
def min_jumps(nums):
    jumps = level_end = farthest = 0
    for i in range(len(nums) - 1):
        farthest = max(farthest, i + nums[i])
        if i == level_end:
            jumps += 1
            level_end = farthest
    return jumps

print(min_jumps([2, 3, 1, 1, 4]), min_jumps([2, 3, 0, 1, 4]))
```
:::

::: go
```go
func minJumps(nums []int) int {
    jumps, levelEnd, farthest := 0, 0, 0
    for i := 0; i < len(nums)-1; i++ {
        farthest = max(farthest, i+nums[i])
        if i == levelEnd {
            jumps++
            levelEnd = farthest
        }
    }
    return jumps
}

func main() {
    fmt.Println(minJumps([]int{2, 3, 1, 1, 4}), minJumps([]int{2, 3, 0, 1, 4}))
}
```
:::

### 49. Generate parentheses (backtracking)

All valid combinations of n pairs of brackets. n = 3 → `((()))`, `(()())`, `(())()`, `()(())`, `()()()`.

**Idea:** add `(` while fewer than n are open; add `)` only while it would not close more than were opened. These two rules prune every invalid string. **Time** proportional to the number of answers (Catalan numbers).

::: python
```python
def generate_parens(n):
    out = []
    def build(s, opened, closed):
        if len(s) == 2 * n:
            out.append(s)
            return
        if opened < n:
            build(s + "(", opened + 1, closed)
        if closed < opened:
            build(s + ")", opened, closed + 1)
    build("", 0, 0)
    return out

print(generate_parens(3))
```
:::

::: go
```go
func generateParens(n int) []string {
    var out []string
    var build func(s string, opened, closed int)
    build = func(s string, opened, closed int) {
        if len(s) == 2*n {
            out = append(out, s)
            return
        }
        if opened < n {
            build(s+"(", opened+1, closed)
        }
        if closed < opened {
            build(s+")", opened, closed+1)
        }
    }
    build("", 0, 0)
    return out
}

func main() {
    fmt.Println(generateParens(3))
}
```
:::

### 50. Word search (backtracking on a grid)

Can the word be traced through adjacent letters without reusing a cell?

**Idea:** start a DFS from every cell; mark the cell as used while exploring from it and restore it afterwards (backtrack). **Time** O(cells × 3^length).

::: python
```python
def exist(board, word):
    rows, cols = len(board), len(board[0])
    def dfs(r, c, i):
        if i == len(word):
            return True
        if not (0 <= r < rows and 0 <= c < cols) or board[r][c] != word[i]:
            return False
        saved, board[r][c] = board[r][c], "#"          # mark as used
        found = any(dfs(r + dr, c + dc, i + 1) for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        board[r][c] = saved                             # undo
        return found
    return any(dfs(r, c, 0) for r in range(rows) for c in range(cols))

board = [list("ABCE"), list("SFCS"), list("ADEE")]
print(exist(board, "ABCCED"), exist(board, "SEE"), exist(board, "ABCB"))
```
:::

::: go
```go
func exist(board [][]byte, word string) bool {
    rows, cols := len(board), len(board[0])
    var dfs func(r, c, i int) bool
    dfs = func(r, c, i int) bool {
        if i == len(word) {
            return true
        }
        if r < 0 || c < 0 || r >= rows || c >= cols || board[r][c] != word[i] {
            return false
        }
        saved := board[r][c]
        board[r][c] = '#' // mark as used
        found := dfs(r+1, c, i+1) || dfs(r-1, c, i+1) || dfs(r, c+1, i+1) || dfs(r, c-1, i+1)
        board[r][c] = saved // undo
        return found
    }
    for r := 0; r < rows; r++ {
        for c := 0; c < cols; c++ {
            if dfs(r, c, 0) {
                return true
            }
        }
    }
    return false
}

func main() {
    board := [][]byte{[]byte("ABCE"), []byte("SFCS"), []byte("ADEE")}
    fmt.Println(exist(board, "ABCCED"), exist(board, "SEE"), exist(board, "ABCB"))
}
```
:::
