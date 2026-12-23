Two pointers and sliding windows turn many O(n²) "check every pair or every subarray" problems into O(n) single passes.

## The problem it solves

"Find two numbers that add up to 100." The obvious way is to compare each one with each other one. With 100,000 numbers, that is five billion pairs. Often you can see from *one* comparison that thousands of others are pointless too. **Two pointers** use this knowledge.

**An analogy.** Two people look for the best place for a tent on a long beach. One starts on the left, the other on the right, and they walk towards each other. Each of them only goes on when their own place cannot be the best any more. Nobody ever goes back, and so the beach has been searched after a single walk.

The **sliding window** is the sister of this idea. Imagine a frame that you push along a row. It becomes wider in front, and narrower at the back. You never calculate the content anew. You only add what comes in, and subtract what goes out.

## Two pointers

Keep two indexes and move them toward each other (or in the same direction) according to a rule, so each item is looked at a constant number of times.

- **Opposite ends:** pair sums in a sorted array, palindromes, container with most water.
- **Same direction (fast and slow):** removing duplicates in place, partitioning.

## Sliding window

Keep a window `[left, right]` over the array. Move `right` to grow it; move `left` to shrink it when the window breaks a rule. Track the answer as the window moves. Each index enters and leaves once: O(n).

- **Fixed size k:** maximum sum of k consecutive items.
- **Variable size:** longest substring without repeating characters, smallest subarray with sum ≥ target.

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

## How to recognise them

| Clue in the question | Pattern |
| --- | --- |
| Sorted array, find a pair or triple | Two pointers from both ends |
| Remove or move items in place | Fast and slow pointers |
| "Contiguous subarray" or "substring" with a max/min/longest | Sliding window |
| "At most k distinct" or "without repeating" | Variable window with a hash map |

## Why it is allowed to skip

```go
package main

import "fmt"

func pair(sorted []int, target int) (int, int, bool) {
    i, j := 0, len(sorted)-1
    for i < j {
        sum := sorted[i] + sorted[j]
        fmt.Println(sorted[i], "+", sorted[j], "=", sum)
        switch {
        case sum == target:
            return sorted[i], sorted[j], true
        case sum < target:
            i++
        default:
            j--
        }
    }
    return 0, 0, false
}

func main() { fmt.Println(pair([]int{1, 3, 4, 8, 11}, 15)) }
```

```text
1 + 11 = 12
3 + 11 = 14
4 + 11 = 15
4 11 true
```

If 1 + 11 is too small, then 1 plus *anything* is too small, because 11 is already the largest partner. So the 1 is out, together with all its pairs. This argument is the heart of the method. If you cannot make it, two pointers do not work, for example when the slice is not sorted.

## A window that breathes

"The longest stretch without a repetition" is the classic example:

```go
package main

import "fmt"

func longest(s string) (best string) {
    last := map[rune]int{} // where did I see this letter last?
    r := []rune(s)
    start := 0
    for end, c := range r {
        if p, ok := last[c]; ok && p >= start {
            start = p + 1 // jump behind the first of the two
        }
        last[c] = end
        if end-start+1 > len([]rune(best)) {
            best = string(r[start : end+1])
        }
    }
    return best
}

func main() { fmt.Println(longest("abcabcbb"), longest("tea"), longest("aaa")) }
```

```text
abc tea a
```

Every window has the same three parts: the front moves on, the back catches up as long as something is not allowed, and then you note the result. Although there may be a loop in a loop, it is O(n). Both edges only move forward, so together they take at most 2n steps.

When does a window *not* work? If making it longer does not go in one direction only. "Sum is exactly 10" with negative numbers is such a case: a longer window can have a smaller sum. Then you need prefix sums, the next lesson.

## Real-world use: too many requests?

"At most 5 requests per minute" is a sliding window over time. The front is now, and the back is a minute ago:

```go
package main

import (
    "fmt"
    "time"
)

type Limiter struct {
    max    int
    window time.Duration
    seen   []time.Time
}

func (l *Limiter) Allow(now time.Time) bool {
    for len(l.seen) > 0 && now.Sub(l.seen[0]) >= l.window {
        l.seen = l.seen[1:] // too old: falls out at the back
    }
    if len(l.seen) == l.max {
        return false
    }
    l.seen = append(l.seen, now)
    return true
}

func main() {
    l := &Limiter{max: 3, window: time.Minute}
    start := time.Date(2026, 1, 5, 12, 0, 0, 0, time.UTC)
    for _, s := range []int{0, 10, 20, 30, 59, 61, 65} {
        fmt.Print(s, "s:", l.Allow(start.Add(time.Duration(s)*time.Second)), "  ")
    }
    fmt.Println()
}
```

```text
0s:true  10s:true  20s:true  30s:false  59s:false  61s:true  65s:false
```

The time is handed in, so you can test a minute in no time at all. A simple counter "per calendar minute" would allow twice the amount: five at 12:00:59 and five more at 12:01:00. This version does not. It has to store one time per request, which is fine for small limits.

## Exercises

1. Find all unique triples that sum to zero (3Sum).
2. Container with most water.
3. Longest substring with at most k distinct characters.
4. Check whether a string contains a permutation of another string.

<details><summary>Solution to exercise 1</summary>

```go
package main

import (
    "fmt"
    "slices"
)

func threeSum(a []int) (out [][3]int) {
    slices.Sort(a)
    for i := range a {
        if i > 0 && a[i] == a[i-1] {
            continue // the same first number again
        }
        for l, r := i+1, len(a)-1; l < r; {
            switch s := a[i] + a[l] + a[r]; {
            case s < 0:
                l++
            case s > 0:
                r--
            default:
                out = append(out, [3]int{a[i], a[l], a[r]})
                for l++; l < r && a[l] == a[l-1]; l++ {
                }
                r--
            }
        }
    }
    return out
}

func main() { fmt.Println(threeSum([]int{-1, 0, 1, 2, -1, -4})) }
```

```text
[[-1 -1 2] [-1 0 1]]
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import "fmt"

func maxWater(h []int) (best int) {
    for l, r := 0, len(h)-1; l < r; {
        best = max(best, (r-l)*min(h[l], h[r]))
        if h[l] < h[r] { // the lower wall limits: only moving it can help
            l++
        } else {
            r--
        }
    }
    return best
}

func main() { fmt.Println(maxWater([]int{1, 8, 6, 2, 5, 4, 8, 3, 7})) }
```

```text
49
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

func atMostK(s string, k int) (best int) {
    count := map[byte]int{}
    start := 0
    for end := range len(s) {
        count[s[end]]++
        for len(count) > k {
            count[s[start]]--
            if count[s[start]] == 0 {
                delete(count, s[start]) // otherwise len counts it still
            }
            start++
        }
        best = max(best, end-start+1)
    }
    return best
}

func main() { fmt.Println(atMostK("eceba", 2), atMostK("aa", 1)) }
```

```text
3 2
```

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import "fmt"

func containsPermutation(s, p string) bool {
    if len(p) > len(s) {
        return false
    }
    var want, have [256]int
    for i := range len(p) {
        want[p[i]]++
        have[s[i]]++
    }
    for i := len(p); ; i++ {
        if have == want { // arrays can be compared in Go
            return true
        }
        if i == len(s) {
            return false
        }
        have[s[i]]++
        have[s[i-len(p)]]--
    }
}

func main() {
    fmt.Println(containsPermutation("eidbaooo", "ab"), containsPermutation("eidboaoo", "ab"))
}
```

```text
true false
```

</details>

```questions
[B] What does the two-pointer method for a pair sum need?
A sorted slice. Only then does a sum that is too small prove that the left number can be dropped.
[B] What is a sliding window?
A section with a start and an end that moves along the data. New elements are added and old ones are removed, instead of calculating everything anew.
[I] When does a sliding window not work?
When making the window longer does not change the result in only one direction, for example sums with negative numbers.
[I] What is the difference between a fixed and a flexible window?
A fixed one always has the same length. A flexible one grows, and shrinks as long as a condition is violated.
[I] What is the weakness of a rate limit per calendar minute?
At the change of the minute, twice the allowed number can get through in a short time. A sliding window avoids it.
[I] How much memory do these methods need?
Two pointers need O(1). A window needs as much as it has to count, for example one entry per different letter.
[I] Why is a sliding window O(n) even with a nested while loop?
The inner loop only moves `left` forward, and `left` can never pass `right` or move back. Across the whole run, `left` moves at most n times in total, so both pointers together do O(n) work.
[A] How do you count windows with exactly k different elements?
Count those with at most k, and subtract those with at most k-1. "Exactly" alone does not move in one direction, but "at most" does.
```

```quiz
[
  {"q": "Why convert the string to []rune in longestUnique?", "options": ["Speed", "So indexes count characters, not bytes", "Maps need runes"], "answer": 1, "why": "Ranging a string gives byte offsets; []rune gives character indexes."},
  {"q": "What is the time complexity of a sliding window over n items?", "options": ["O(n)", "O(n log n)", "O(n²)"], "answer": 0, "why": "Each index enters and leaves the window once."},
  {"q": "Which built-ins return the larger and smaller of two values since Go 1.21?", "options": ["math.Max and math.Min only", "max and min", "There are none"], "answer": 1, "why": "max and min are built in for ordered types."}
]
```
