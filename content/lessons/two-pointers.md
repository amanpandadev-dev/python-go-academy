Two pointers and sliding windows turn many O(n²) "check every pair or every subarray" problems into O(n) single passes. They are among the most common interview patterns.

## Two pointers

Keep two indexes and move them toward each other (or in the same direction) according to a rule, so each item is looked at a constant number of times.

- **Opposite ends:** pair sums in a sorted array, palindromes, container with most water.
- **Same direction (fast and slow):** removing duplicates in place, partitioning.

## Sliding window

Keep a window `[left, right]` over the array. Move `right` to grow it; move `left` to shrink it when the window breaks a rule. Track the answer as the window moves. Each index enters and leaves once: O(n).

- **Fixed size k:** maximum sum of k consecutive items.
- **Variable size:** longest substring without repeating characters, smallest subarray with sum ≥ target.

::: python
## Two pointers: pair with a target sum (sorted input)

```python
def pair_sum(nums, target):
    l, r = 0, len(nums) - 1
    while l < r:
        s = nums[l] + nums[r]
        if s == target:
            return l, r
        if s < target:
            l += 1          # need a bigger sum
        else:
            r -= 1          # need a smaller sum
    return None

def remove_duplicates(nums):  # sorted list, in place; returns the new length
    if not nums:
        return 0
    w = 1                     # write position
    for r in range(1, len(nums)):
        if nums[r] != nums[w - 1]:
            nums[w] = nums[r]
            w += 1
    return w

nums = [1, 1, 2, 3, 3, 4]
k = remove_duplicates(nums)
print(pair_sum([1, 3, 4, 6, 9], 10), nums[:k])
```

## Sliding window: fixed and variable size

```python
def max_sum_k(nums, k):
    window = sum(nums[:k])
    best = window
    for i in range(k, len(nums)):
        window += nums[i] - nums[i - k]      # add the new item, drop the old one
        best = max(best, window)
    return best

def longest_unique(s):
    last = {}                                 # character -> last index seen
    left = best = 0
    for right, ch in enumerate(s):
        if ch in last and last[ch] >= left:
            left = last[ch] + 1               # shrink past the repeat
        last[ch] = right
        best = max(best, right - left + 1)
    return best

def min_len_sum(nums, target):
    left, total, best = 0, 0, float("inf")
    for right, x in enumerate(nums):
        total += x
        while total >= target:                # shrink while still valid
            best = min(best, right - left + 1)
            total -= nums[left]
            left += 1
    return 0 if best == float("inf") else best

print(max_sum_k([2, 1, 5, 1, 3, 2], 3), longest_unique("abcabcbb"), min_len_sum([2, 3, 1, 2, 4, 3], 7))
```

```quiz-python
[
  {"q": "In pair_sum on a sorted list, the current sum is too small. What moves?", "options": ["The right pointer left", "The left pointer right", "Both pointers"], "answer": 1, "why": "Moving left rightwards picks a bigger number."},
  {"q": "What is the time complexity of a sliding window over n items?", "options": ["O(n)", "O(n log n)", "O(n²)"], "answer": 0, "why": "Each index enters and leaves the window once."},
  {"q": "longest_unique(\"abcabcbb\") returns...", "options": ["2", "3", "4"], "answer": 1, "why": "\"abc\" is the longest run without repeats."}
]
```
:::

::: go
## Two pointers: pair with a target sum (sorted input)

```go
package main

import "fmt"

func pairSum(nums []int, target int) (int, int, bool) {
    l, r := 0, len(nums)-1
    for l < r {
        s := nums[l] + nums[r]
        switch {
        case s == target:
            return l, r, true
        case s < target:
            l++
        default:
            r--
        }
    }
    return 0, 0, false
}

func removeDuplicates(nums []int) int { // sorted slice, in place
    if len(nums) == 0 {
        return 0
    }
    w := 1
    for r := 1; r < len(nums); r++ {
        if nums[r] != nums[w-1] {
            nums[w] = nums[r]
            w++
        }
    }
    return w
}

func main() {
    nums := []int{1, 1, 2, 3, 3, 4}
    k := removeDuplicates(nums)
    fmt.Println(pairSum([]int{1, 3, 4, 6, 9}, 10))
    fmt.Println(nums[:k])
}
```

## Sliding window: fixed and variable size

```go
package main

import "fmt"

func maxSumK(nums []int, k int) int {
    window := 0
    for _, x := range nums[:k] {
        window += x
    }
    best := window
    for i := k; i < len(nums); i++ {
        window += nums[i] - nums[i-k]
        best = max(best, window)
    }
    return best
}

func longestUnique(s string) int {
    last := map[rune]int{}
    left, best := 0, 0
    runes := []rune(s)
    for right, ch := range runes {
        if i, ok := last[ch]; ok && i >= left {
            left = i + 1
        }
        last[ch] = right
        best = max(best, right-left+1)
    }
    return best
}

func minLenSum(nums []int, target int) int {
    left, total, best := 0, 0, len(nums)+1
    for right, x := range nums {
        total += x
        for total >= target {
            best = min(best, right-left+1)
            total -= nums[left]
            left++
        }
    }
    if best == len(nums)+1 {
        return 0
    }
    return best
}

func main() {
    fmt.Println(maxSumK([]int{2, 1, 5, 1, 3, 2}, 3), longestUnique("abcabcbb"), minLenSum([]int{2, 3, 1, 2, 4, 3}, 7))
}
```

```quiz-go
[
  {"q": "Why convert the string to []rune in longestUnique?", "options": ["Speed", "So indexes count characters, not bytes", "Maps need runes"], "answer": 1, "why": "Ranging a string gives byte offsets; []rune gives character indexes."},
  {"q": "What is the time complexity of a sliding window over n items?", "options": ["O(n)", "O(n log n)", "O(n²)"], "answer": 0, "why": "Each index enters and leaves the window once."},
  {"q": "Which built-ins return the larger and smaller of two values since Go 1.21?", "options": ["math.Max and math.Min only", "max and min", "There are none"], "answer": 1, "why": "max and min are built in for ordered types."}
]
```
:::

## How to recognise them

| Clue in the question | Pattern |
| --- | --- |
| Sorted array, find a pair or triple | Two pointers from both ends |
| Remove or move items in place | Fast and slow pointers |
| "Contiguous subarray" or "substring" with a max/min/longest | Sliding window |
| "At most k distinct" or "without repeating" | Variable window with a hash map |

## Practice

1. Find all unique triples that sum to zero (3Sum).
2. Container with most water.
3. Longest substring with at most k distinct characters.
4. Check whether a string contains a permutation of another string.

## Interview questions

<details><summary>Why is a sliding window O(n) even with a nested while loop?</summary>

The inner loop only moves `left` forward, and `left` can never pass `right` or move back. Across the whole run, `left` moves at most n times in total, so both pointers together do O(n) work.
</details>
