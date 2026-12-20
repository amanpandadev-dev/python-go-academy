Ten classic array and string problems. For each: read the problem, try it yourself for 15–20 minutes, then compare with the solution. Every solution runs in the Code Lab.

### 1. Best time to buy and sell a stock

Given daily prices, find the biggest profit from one buy followed by one later sell (0 if none). `[7, 1, 5, 3, 6, 4]` → 5.

**Idea:** walk once, remembering the cheapest price so far; each day's best sale is today's price minus that minimum. **Time** O(n), **space** O(1).

::: python
```python
def max_profit(prices):
    lowest, best = float("inf"), 0
    for p in prices:
        lowest = min(lowest, p)
        best = max(best, p - lowest)
    return best

print(max_profit([7, 1, 5, 3, 6, 4]), max_profit([7, 6, 4, 3, 1]))
```
:::

::: go
```go
func maxProfit(prices []int) int {
    lowest, best := prices[0], 0
    for _, p := range prices {
        lowest = min(lowest, p)
        best = max(best, p-lowest)
    }
    return best
}

func main() {
    fmt.Println(maxProfit([]int{7, 1, 5, 3, 6, 4}), maxProfit([]int{7, 6, 4, 3, 1}))
}
```
:::

### 2. Maximum subarray sum (Kadane's algorithm)

Find the largest sum of a contiguous subarray. `[-2, 1, -3, 4, -1, 2, 1, -5, 4]` → 6 (`[4, -1, 2, 1]`).

**Idea:** at each position, either extend the previous run or start fresh, whichever is bigger. **Time** O(n), **space** O(1).

::: python
```python
def max_subarray(nums):
    best = cur = nums[0]
    for x in nums[1:]:
        cur = max(x, cur + x)
        best = max(best, cur)
    return best

print(max_subarray([-2, 1, -3, 4, -1, 2, 1, -5, 4]), max_subarray([-3, -1, -2]))
```
:::

::: go
```go
func maxSubarray(nums []int) int {
    best, cur := nums[0], nums[0]
    for _, x := range nums[1:] {
        cur = max(x, cur+x)
        best = max(best, cur)
    }
    return best
}

func main() {
    fmt.Println(maxSubarray([]int{-2, 1, -3, 4, -1, 2, 1, -5, 4}), maxSubarray([]int{-3, -1, -2}))
}
```
:::

### 3. Product of array except self

Return an array where each item is the product of all the other items, without using division. `[1, 2, 3, 4]` → `[24, 12, 8, 6]`.

**Idea:** the answer at i is (product of everything left of i) × (product of everything right of i). One pass forward, one backward. **Time** O(n), **space** O(1) besides the output.

::: python
```python
def product_except_self(nums):
    n = len(nums)
    out = [1] * n
    left = 1
    for i in range(n):
        out[i] = left
        left *= nums[i]
    right = 1
    for i in range(n - 1, -1, -1):
        out[i] *= right
        right *= nums[i]
    return out

print(product_except_self([1, 2, 3, 4]))
```
:::

::: go
```go
func productExceptSelf(nums []int) []int {
    n := len(nums)
    out := make([]int, n)
    left := 1
    for i := 0; i < n; i++ {
        out[i] = left
        left *= nums[i]
    }
    right := 1
    for i := n - 1; i >= 0; i-- {
        out[i] *= right
        right *= nums[i]
    }
    return out
}

func main() {
    fmt.Println(productExceptSelf([]int{1, 2, 3, 4}))
}
```
:::

### 4. Rotate an array

Rotate an array right by k steps in place. `[1, 2, 3, 4, 5, 6, 7], k = 3` → `[5, 6, 7, 1, 2, 3, 4]`.

**Idea:** reverse the whole array, then reverse the first k items and the rest separately. **Time** O(n), **space** O(1).

::: python
```python
def rotate(nums, k):
    k %= len(nums)
    def rev(i, j):
        while i < j:
            nums[i], nums[j] = nums[j], nums[i]
            i, j = i + 1, j - 1
    rev(0, len(nums) - 1)
    rev(0, k - 1)
    rev(k, len(nums) - 1)
    return nums

print(rotate([1, 2, 3, 4, 5, 6, 7], 3))
```
:::

::: go
```go
func rotate(nums []int, k int) {
    k %= len(nums)
    rev := func(i, j int) {
        for i < j {
            nums[i], nums[j] = nums[j], nums[i]
            i, j = i+1, j-1
        }
    }
    rev(0, len(nums)-1)
    rev(0, k-1)
    rev(k, len(nums)-1)
}

func main() {
    a := []int{1, 2, 3, 4, 5, 6, 7}
    rotate(a, 3)
    fmt.Println(a)
}
```
:::

### 5. Move zeroes

Move all zeros to the end while keeping the order of the other items, in place. `[0, 1, 0, 3, 12]` → `[1, 3, 12, 0, 0]`.

**Idea:** a write pointer copies each non-zero item forward; fill the rest with zeros. **Time** O(n), **space** O(1).

::: python
```python
def move_zeroes(nums):
    w = 0
    for x in nums:
        if x != 0:
            nums[w] = x
            w += 1
    for i in range(w, len(nums)):
        nums[i] = 0
    return nums

print(move_zeroes([0, 1, 0, 3, 12]))
```
:::

::: go
```go
func moveZeroes(nums []int) {
    w := 0
    for _, x := range nums {
        if x != 0 {
            nums[w] = x
            w++
        }
    }
    for i := w; i < len(nums); i++ {
        nums[i] = 0
    }
}

func main() {
    a := []int{0, 1, 0, 3, 12}
    moveZeroes(a)
    fmt.Println(a)
}
```
:::

### 6. Valid anagram

Do two strings contain exactly the same letters? `"listen"`, `"silent"` → true.

**Idea:** count letters up for one string and down for the other; every count must end at zero. **Time** O(n), **space** O(alphabet).

::: python
```python
from collections import Counter

def is_anagram(a, b):
    return Counter(a) == Counter(b)

print(is_anagram("listen", "silent"), is_anagram("rat", "car"))
```
:::

::: go
```go
func isAnagram(a, b string) bool {
    count := map[rune]int{}
    for _, r := range a {
        count[r]++
    }
    for _, r := range b {
        count[r]--
    }
    for _, c := range count {
        if c != 0 {
            return false
        }
    }
    return true
}

func main() {
    fmt.Println(isAnagram("listen", "silent"), isAnagram("rat", "car"))
}
```
:::

### 7. Longest common prefix

Find the longest prefix shared by all strings. `["flower", "flow", "flight"]` → `"fl"`.

**Idea:** shrink a candidate prefix until every word starts with it. **Time** O(total characters).

::: python
```python
def longest_common_prefix(words):
    prefix = words[0]
    for w in words[1:]:
        while not w.startswith(prefix):
            prefix = prefix[:-1]
    return prefix

print(repr(longest_common_prefix(["flower", "flow", "flight"])), repr(longest_common_prefix(["dog", "car"])))
```
:::

::: go
```go
func longestCommonPrefix(words []string) string {
    prefix := words[0]
    for _, w := range words[1:] {
        for !strings.HasPrefix(w, prefix) {
            prefix = prefix[:len(prefix)-1]
        }
    }
    return prefix
}

func main() {
    fmt.Printf("%q %q\n", longestCommonPrefix([]string{"flower", "flow", "flight"}), longestCommonPrefix([]string{"dog", "car"}))
}
```
:::

### 8. Reverse the words in a sentence

`"  the sky   is blue "` → `"blue is sky the"`, with single spaces.

**Idea:** split on whitespace (which drops extra spaces), reverse the list, join. **Time** O(n).

::: python
```python
def reverse_words(s):
    return " ".join(reversed(s.split()))

print(repr(reverse_words("  the sky   is blue ")))
```
:::

::: go
```go
func reverseWords(s string) string {
    words := strings.Fields(s)
    slices.Reverse(words)
    return strings.Join(words, " ")
}

func main() {
    fmt.Printf("%q\n", reverseWords("  the sky   is blue "))
}
```
:::

### 9. Spiral matrix

Return the items of a matrix in spiral order. `[[1, 2, 3], [4, 5, 6], [7, 8, 9]]` → `[1, 2, 3, 6, 9, 8, 7, 4, 5]`.

**Idea:** keep four boundaries (top, bottom, left, right); walk each edge, then move that boundary inwards. **Time** O(rows × cols).

::: python
```python
def spiral(m):
    out = []
    top, bottom, left, right = 0, len(m) - 1, 0, len(m[0]) - 1
    while top <= bottom and left <= right:
        out += [m[top][c] for c in range(left, right + 1)]
        top += 1
        out += [m[r][right] for r in range(top, bottom + 1)]
        right -= 1
        if top <= bottom:
            out += [m[bottom][c] for c in range(right, left - 1, -1)]
            bottom -= 1
        if left <= right:
            out += [m[r][left] for r in range(bottom, top - 1, -1)]
            left += 1
    return out

print(spiral([[1, 2, 3], [4, 5, 6], [7, 8, 9]]), spiral([[1, 2, 3, 4], [5, 6, 7, 8]]))
```
:::

::: go
```go
func spiral(m [][]int) []int {
    var out []int
    top, bottom, left, right := 0, len(m)-1, 0, len(m[0])-1
    for top <= bottom && left <= right {
        for c := left; c <= right; c++ {
            out = append(out, m[top][c])
        }
        top++
        for r := top; r <= bottom; r++ {
            out = append(out, m[r][right])
        }
        right--
        if top <= bottom {
            for c := right; c >= left; c-- {
                out = append(out, m[bottom][c])
            }
            bottom--
        }
        if left <= right {
            for r := bottom; r >= top; r-- {
                out = append(out, m[r][left])
            }
            left++
        }
    }
    return out
}

func main() {
    fmt.Println(spiral([][]int{{1, 2, 3}, {4, 5, 6}, {7, 8, 9}}), spiral([][]int{{1, 2, 3, 4}, {5, 6, 7, 8}}))
}
```
:::

### 10. Missing number

An array holds n distinct numbers from 0 to n with one missing. Find it. `[3, 0, 1]` → 2.

**Idea:** the expected sum of 0..n is n(n + 1)/2; subtract the actual sum. (XOR works too and cannot overflow.) **Time** O(n), **space** O(1).

::: python
```python
def missing_number(nums):
    n = len(nums)
    return n * (n + 1) // 2 - sum(nums)

print(missing_number([3, 0, 1]), missing_number([9, 6, 4, 2, 3, 5, 7, 0, 1]))
```
:::

::: go
```go
func missingNumber(nums []int) int {
    n := len(nums)
    x := n
    for i, v := range nums {
        x ^= i ^ v // every number that is present cancels out
    }
    return x
}

func main() {
    fmt.Println(missingNumber([]int{3, 0, 1}), missingNumber([]int{9, 6, 4, 2, 3, 5, 7, 0, 1}))
}
```
:::
