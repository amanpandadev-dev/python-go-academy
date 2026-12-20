Ten problems where a hash map or two pointers turns a slow brute force into a single pass.

### 11. Two Sum

Return the indexes of the two numbers that add up to the target. `[2, 7, 11, 15], 9` → `[0, 1]`.

**Idea:** for each number, check whether its complement (target − number) was seen already; store number → index. **Time** O(n), **space** O(n).

::: python
```python
def two_sum(nums, target):
    seen = {}
    for i, x in enumerate(nums):
        if target - x in seen:
            return [seen[target - x], i]
        seen[x] = i
    return []

print(two_sum([2, 7, 11, 15], 9), two_sum([3, 2, 4], 6))
```
:::

::: go
```go
func twoSum(nums []int, target int) []int {
    seen := map[int]int{}
    for i, x := range nums {
        if j, ok := seen[target-x]; ok {
            return []int{j, i}
        }
        seen[x] = i
    }
    return nil
}

func main() {
    fmt.Println(twoSum([]int{2, 7, 11, 15}, 9), twoSum([]int{3, 2, 4}, 6))
}
```
:::

### 12. Group anagrams

Group words that are anagrams of each other. `["eat", "tea", "tan", "ate", "nat", "bat"]` → `[["eat", "tea", "ate"], ["tan", "nat"], ["bat"]]`.

**Idea:** anagrams share the same sorted letters, so use that as the map key. **Time** O(n · k log k) for n words of length k.

::: python
```python
from collections import defaultdict

def group_anagrams(words):
    groups = defaultdict(list)
    for w in words:
        groups["".join(sorted(w))].append(w)
    return list(groups.values())

print(group_anagrams(["eat", "tea", "tan", "ate", "nat", "bat"]))
```
:::

::: go
```go
func groupAnagrams(words []string) [][]string {
    groups := map[string][]string{}
    var order []string // remember first-seen order for stable output
    for _, w := range words {
        r := []rune(w)
        slices.Sort(r)
        key := string(r)
        if _, ok := groups[key]; !ok {
            order = append(order, key)
        }
        groups[key] = append(groups[key], w)
    }
    out := make([][]string, 0, len(order))
    for _, k := range order {
        out = append(out, groups[k])
    }
    return out
}

func main() {
    fmt.Println(groupAnagrams([]string{"eat", "tea", "tan", "ate", "nat", "bat"}))
}
```
:::

### 13. Longest consecutive sequence

Length of the longest run of consecutive integers, in O(n). `[100, 4, 200, 1, 3, 2]` → 4.

**Idea:** put everything in a set; only start counting from numbers whose predecessor is missing (the start of a run). Each number is visited at most twice. **Time** O(n).

::: python
```python
def longest_consecutive(nums):
    s = set(nums)
    best = 0
    for x in s:
        if x - 1 not in s:              # x starts a run
            length = 1
            while x + length in s:
                length += 1
            best = max(best, length)
    return best

print(longest_consecutive([100, 4, 200, 1, 3, 2]), longest_consecutive([0, 3, 7, 2, 5, 8, 4, 6, 0, 1]))
```
:::

::: go
```go
func longestConsecutive(nums []int) int {
    s := map[int]bool{}
    for _, x := range nums {
        s[x] = true
    }
    best := 0
    for x := range s {
        if !s[x-1] {
            length := 1
            for s[x+length] {
                length++
            }
            best = max(best, length)
        }
    }
    return best
}

func main() {
    fmt.Println(longestConsecutive([]int{100, 4, 200, 1, 3, 2}), longestConsecutive([]int{0, 3, 7, 2, 5, 8, 4, 6, 0, 1}))
}
```
:::

### 14. Top k frequent elements

Return the k most frequent numbers. `[1, 1, 1, 2, 2, 3], k = 2` → `[1, 2]`.

**Idea:** count with a map, then **bucket sort** by frequency: bucket i holds numbers seen i times. Read buckets from the top. **Time** O(n).

::: python
```python
from collections import Counter

def top_k_frequent(nums, k):
    counts = Counter(nums)
    buckets = [[] for _ in range(len(nums) + 1)]
    for num, c in counts.items():
        buckets[c].append(num)
    out = []
    for c in range(len(buckets) - 1, 0, -1):
        for num in buckets[c]:
            out.append(num)
            if len(out) == k:
                return out
    return out

print(top_k_frequent([1, 1, 1, 2, 2, 3], 2), Counter([1, 1, 1, 2, 2, 3]).most_common(2))
```
:::

::: go
```go
func topKFrequent(nums []int, k int) []int {
    counts := map[int]int{}
    for _, x := range nums {
        counts[x]++
    }
    buckets := make([][]int, len(nums)+1)
    for num, c := range counts {
        buckets[c] = append(buckets[c], num)
    }
    var out []int
    for c := len(buckets) - 1; c > 0 && len(out) < k; c-- {
        slices.Sort(buckets[c]) // deterministic order for equal counts
        for _, num := range buckets[c] {
            if len(out) < k {
                out = append(out, num)
            }
        }
    }
    return out
}

func main() {
    fmt.Println(topKFrequent([]int{1, 1, 1, 2, 2, 3}, 2))
}
```
:::

### 15. Contains duplicate within distance k

Are there two equal numbers whose indexes differ by at most k? `[1, 2, 3, 1], k = 3` → true; `[1, 2, 3, 1, 2, 3], k = 2` → false.

**Idea:** remember the last index of each value. **Time** O(n).

::: python
```python
def near_duplicate(nums, k):
    last = {}
    for i, x in enumerate(nums):
        if x in last and i - last[x] <= k:
            return True
        last[x] = i
    return False

print(near_duplicate([1, 2, 3, 1], 3), near_duplicate([1, 2, 3, 1, 2, 3], 2))
```
:::

::: go
```go
func nearDuplicate(nums []int, k int) bool {
    last := map[int]int{}
    for i, x := range nums {
        if j, ok := last[x]; ok && i-j <= k {
            return true
        }
        last[x] = i
    }
    return false
}

func main() {
    fmt.Println(nearDuplicate([]int{1, 2, 3, 1}, 3), nearDuplicate([]int{1, 2, 3, 1, 2, 3}, 2))
}
```
:::

### 16. Three Sum

Find all unique triples that sum to zero. `[-1, 0, 1, 2, -1, -4]` → `[[-1, -1, 2], [-1, 0, 1]]`.

**Idea:** sort; fix each number in turn and find pairs for the rest with two pointers. Skip equal neighbours to avoid duplicates. **Time** O(n²).

::: python
```python
def three_sum(nums):
    nums.sort()
    out = []
    for i in range(len(nums) - 2):
        if i > 0 and nums[i] == nums[i - 1]:
            continue
        l, r = i + 1, len(nums) - 1
        while l < r:
            s = nums[i] + nums[l] + nums[r]
            if s < 0:
                l += 1
            elif s > 0:
                r -= 1
            else:
                out.append([nums[i], nums[l], nums[r]])
                while l < r and nums[l] == nums[l + 1]:
                    l += 1
                l, r = l + 1, r - 1
    return out

print(three_sum([-1, 0, 1, 2, -1, -4]))
```
:::

::: go
```go
func threeSum(nums []int) [][]int {
    slices.Sort(nums)
    var out [][]int
    for i := 0; i < len(nums)-2; i++ {
        if i > 0 && nums[i] == nums[i-1] {
            continue
        }
        l, r := i+1, len(nums)-1
        for l < r {
            s := nums[i] + nums[l] + nums[r]
            switch {
            case s < 0:
                l++
            case s > 0:
                r--
            default:
                out = append(out, []int{nums[i], nums[l], nums[r]})
                for l < r && nums[l] == nums[l+1] {
                    l++
                }
                l, r = l+1, r-1
            }
        }
    }
    return out
}

func main() {
    fmt.Println(threeSum([]int{-1, 0, 1, 2, -1, -4}))
}
```
:::

### 17. Container with most water

Lines of heights `h` stand at each index; pick two that hold the most water. `[1, 8, 6, 2, 5, 4, 8, 3, 7]` → 49.

**Idea:** start with the widest pair; always move the **shorter** line inwards, because moving the taller one can never help. **Time** O(n).

::: python
```python
def max_area(h):
    l, r, best = 0, len(h) - 1, 0
    while l < r:
        best = max(best, (r - l) * min(h[l], h[r]))
        if h[l] < h[r]:
            l += 1
        else:
            r -= 1
    return best

print(max_area([1, 8, 6, 2, 5, 4, 8, 3, 7]))
```
:::

::: go
```go
func maxArea(h []int) int {
    l, r, best := 0, len(h)-1, 0
    for l < r {
        best = max(best, (r-l)*min(h[l], h[r]))
        if h[l] < h[r] {
            l++
        } else {
            r--
        }
    }
    return best
}

func main() {
    fmt.Println(maxArea([]int{1, 8, 6, 2, 5, 4, 8, 3, 7}))
}
```
:::

### 18. Longest substring without repeating characters

`"abcabcbb"` → 3 (`"abc"`); `"pwwkew"` → 3 (`"wke"`).

**Idea:** sliding window plus a map of each character's last index; when a repeat appears inside the window, jump the left edge past it. **Time** O(n).

::: python
```python
def length_of_longest(s):
    last, left, best = {}, 0, 0
    for right, ch in enumerate(s):
        if last.get(ch, -1) >= left:
            left = last[ch] + 1
        last[ch] = right
        best = max(best, right - left + 1)
    return best

print(length_of_longest("abcabcbb"), length_of_longest("pwwkew"), length_of_longest(""))
```
:::

::: go
```go
func lengthOfLongest(s string) int {
    last := map[rune]int{}
    left, best := 0, 0
    for right, ch := range []rune(s) {
        if i, ok := last[ch]; ok && i >= left {
            left = i + 1
        }
        last[ch] = right
        best = max(best, right-left+1)
    }
    return best
}

func main() {
    fmt.Println(lengthOfLongest("abcabcbb"), lengthOfLongest("pwwkew"), lengthOfLongest(""))
}
```
:::

### 19. Trapping rain water

Given bar heights, how much water is trapped after rain? `[0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]` → 6.

**Idea:** water above a bar = min(highest bar to its left, highest to its right) − its height. Two pointers keep both maxima and always process the side with the lower maximum. **Time** O(n), **space** O(1).

::: python
```python
def trap(h):
    l, r = 0, len(h) - 1
    left_max = right_max = water = 0
    while l < r:
        if h[l] < h[r]:
            left_max = max(left_max, h[l])
            water += left_max - h[l]
            l += 1
        else:
            right_max = max(right_max, h[r])
            water += right_max - h[r]
            r -= 1
    return water

print(trap([0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]), trap([4, 2, 0, 3, 2, 5]))
```
:::

::: go
```go
func trap(h []int) int {
    l, r := 0, len(h)-1
    leftMax, rightMax, water := 0, 0, 0
    for l < r {
        if h[l] < h[r] {
            leftMax = max(leftMax, h[l])
            water += leftMax - h[l]
            l++
        } else {
            rightMax = max(rightMax, h[r])
            water += rightMax - h[r]
            r--
        }
    }
    return water
}

func main() {
    fmt.Println(trap([]int{0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1}), trap([]int{4, 2, 0, 3, 2, 5}))
}
```
:::

### 20. Valid palindrome

Ignoring case and non-alphanumeric characters, is the string a palindrome? `"A man, a plan, a canal: Panama"` → true.

**Idea:** two pointers from both ends, skipping characters that do not count. **Time** O(n), **space** O(1).

::: python
```python
def is_palindrome(s):
    l, r = 0, len(s) - 1
    while l < r:
        if not s[l].isalnum():
            l += 1
        elif not s[r].isalnum():
            r -= 1
        elif s[l].lower() != s[r].lower():
            return False
        else:
            l, r = l + 1, r - 1
    return True

print(is_palindrome("A man, a plan, a canal: Panama"), is_palindrome("race a car"))
```
:::

::: go
```go
func isPalindrome(s string) bool {
    r := []rune(s)
    i, j := 0, len(r)-1
    ok := func(c rune) bool { return unicode.IsLetter(c) || unicode.IsDigit(c) }
    for i < j {
        switch {
        case !ok(r[i]):
            i++
        case !ok(r[j]):
            j--
        case unicode.ToLower(r[i]) != unicode.ToLower(r[j]):
            return false
        default:
            i, j = i+1, j-1
        }
    }
    return true
}

func main() {
    fmt.Println(isPalindrome("A man, a plan, a canal: Panama"), isPalindrome("race a car"))
}
```
:::
