A **prefix sum** array stores running totals: `prefix[i]` is the sum of the first `i` items. Once it is built in O(n), the sum of any range `[l, r)` is `prefix[r] - prefix[l]`, in O(1). Combined with a hash map, prefix sums also count subarrays with a given sum in O(n).

```text
nums:    [ 3,  1,  4,  1,  5]
prefix:  [0, 3,  4,  8,  9, 14]
sum of nums[1:4] = prefix[4] - prefix[1] = 9 - 3 = 6   (1 + 4 + 1)
```

The extra 0 at the start means the sum from the beginning needs no special case.

::: python
## Range sums

```python
from itertools import accumulate

nums = [3, 1, 4, 1, 5]
prefix = [0] + list(accumulate(nums))      # [0, 3, 4, 8, 9, 14]

def range_sum(l, r):                       # sum of nums[l:r]
    return prefix[r] - prefix[l]

print(prefix, range_sum(1, 4), range_sum(0, 5))
```

## Count subarrays that sum to k

If `prefix[j] - prefix[i] == k`, the items between i and j sum to k. Walk once, and for each running total ask how many earlier totals equal `total - k`.

```python
from collections import defaultdict

def subarray_sum(nums, k):
    seen = defaultdict(int)
    seen[0] = 1                    # the empty prefix
    total = count = 0
    for x in nums:
        total += x
        count += seen[total - k]
        seen[total] += 1
    return count

print(subarray_sum([1, 1, 1], 2), subarray_sum([3, 4, 7, 2, -3, 1, 4, 2], 7))   # 2 4
```

## 2D prefix sums

The same idea answers "sum of any rectangle" in a grid in O(1).

```python
grid = [[1, 2, 3],
        [4, 5, 6],
        [7, 8, 9]]
R, C = len(grid), len(grid[0])
P = [[0] * (C + 1) for _ in range(R + 1)]
for r in range(R):
    for c in range(C):
        P[r + 1][c + 1] = grid[r][c] + P[r][c + 1] + P[r + 1][c] - P[r][c]

def rect(r1, c1, r2, c2):          # inclusive corners
    return P[r2 + 1][c2 + 1] - P[r1][c2 + 1] - P[r2 + 1][c1] + P[r1][c1]

print(rect(1, 1, 2, 2))             # 5 + 6 + 8 + 9 = 28
```

```quiz-python
[
  {"q": "With prefix = [0] + running totals, the sum of nums[l:r] is...", "options": ["prefix[r] - prefix[l]", "prefix[r] - prefix[l - 1]", "prefix[r + 1] - prefix[l]"], "answer": 0, "why": "The leading 0 makes the formula uniform."},
  {"q": "Why set seen[0] = 1 in subarray_sum?", "options": ["To avoid KeyError", "So subarrays starting at index 0 are counted", "It is not needed"], "answer": 1, "why": "The empty prefix lets a total equal to k count."},
  {"q": "What does itertools.accumulate([1, 2, 3]) produce?", "options": ["1, 3, 6", "6", "1, 2, 3"], "answer": 0, "why": "It yields running totals."}
]
```
:::

::: go
## Range sums

```go
package main

import "fmt"

func main() {
    nums := []int{3, 1, 4, 1, 5}
    prefix := make([]int, len(nums)+1)
    for i, x := range nums {
        prefix[i+1] = prefix[i] + x
    }
    rangeSum := func(l, r int) int { return prefix[r] - prefix[l] } // sum of nums[l:r]
    fmt.Println(prefix, rangeSum(1, 4), rangeSum(0, 5))
}
```

## Count subarrays that sum to k

```go
package main

import "fmt"

func subarraySum(nums []int, k int) int {
    seen := map[int]int{0: 1} // the empty prefix
    total, count := 0, 0
    for _, x := range nums {
        total += x
        count += seen[total-k]
        seen[total]++
    }
    return count
}

func main() {
    fmt.Println(subarraySum([]int{1, 1, 1}, 2), subarraySum([]int{3, 4, 7, 2, -3, 1, 4, 2}, 7))
}
```

## 2D prefix sums

```go
package main

import "fmt"

func main() {
    grid := [][]int{{1, 2, 3}, {4, 5, 6}, {7, 8, 9}}
    R, C := len(grid), len(grid[0])
    P := make([][]int, R+1)
    for i := range P {
        P[i] = make([]int, C+1)
    }
    for r := 0; r < R; r++ {
        for c := 0; c < C; c++ {
            P[r+1][c+1] = grid[r][c] + P[r][c+1] + P[r+1][c] - P[r][c]
        }
    }
    rect := func(r1, c1, r2, c2 int) int {
        return P[r2+1][c2+1] - P[r1][c2+1] - P[r2+1][c1] + P[r1][c1]
    }
    fmt.Println(rect(1, 1, 2, 2)) // 28
}
```

```quiz-go
[
  {"q": "How long does building a prefix array take?", "options": ["O(1)", "O(n)", "O(n²)"], "answer": 1, "why": "One pass over the input."},
  {"q": "What does seen[total-k] return when the key is missing?", "options": ["A panic", "0", "-1"], "answer": 1, "why": "Missing map keys read as the zero value."},
  {"q": "After building it, a range sum query costs...", "options": ["O(1)", "O(log n)", "O(n)"], "answer": 0, "why": "One subtraction."}
]
```
:::

## Practice

1. Find the index where the sum of items to the left equals the sum to the right (pivot index).
2. Product of the array except self, without division (prefix and suffix products).
3. Count subarrays whose sum is divisible by k.
4. Answer many "how many 1s in this rectangle?" queries on a grid.

## Interview questions

<details><summary>Why does subarray-sum-equals-k need a hash map rather than a sliding window?</summary>

With negative numbers, growing the window can decrease the sum, so the window rule "shrink when too big" breaks. Prefix sums with a map work for any integers.
</details>
