A sliding window is a part of a list or text between two positions that both move to the right. It answers questions about the *longest*, *shortest* or *best* run of neighbours in a single pass.

## The problem it solves

A list with n elements has about n²/2 runs of neighbours. Computing the sum of each one from scratch costs O(n³). But two runs that overlap share most of their elements, so nearly all of that work is repeated.

**An analogy.** You look out of a train window. When the train moves a little, you do not see a completely new landscape. Something new appears on one side and something disappears on the other. A sliding window works like that: add what comes in, remove what goes out, and leave the rest alone.

## How to spot it

- The words **subarray**, **substring**, **consecutive** or **in a row**
- **Longest**, **shortest**, **largest sum** or "at most k ..."
- And this condition: when the window grows, it can only move in **one direction**, towards breaking the rule or towards meeting it

The last point decides whether the pattern is valid. With positive numbers, a longer window always has a larger sum. With negative numbers that is not true, and you need prefix sums.

## Template 1: fixed size

```python
def best_week(sales, k):
    total = best = sum(sales[:k])             # the first window
    for right in range(k, len(sales)):
        total += sales[right]                 # enters
        total -= sales[right - k]             # leaves
        best = max(best, total)
    return best

print(best_week([3, 1, 4, 1, 5, 9, 2, 6], 3))
```

```text
17
```

The window that ends at `right` starts at `right - k + 1`, so the element that leaves is at `right - k`. Being off by one here is the most common error. Check it with the first step: for k = 3 and `right` = 3, position 0 leaves. Correct.

## Template 2: the longest window that obeys a rule

Grow on the right. When the rule is broken, shrink on the left **until it holds again**. Then record the length.

```python
def longest_with_two_kinds(items):            # at most 2 different kinds
    count, left, best = {}, 0, 0
    for right, x in enumerate(items):
        count[x] = count.get(x, 0) + 1        # 1. add the new element
        while len(count) > 2:                 # 2. repair the window
            gone = items[left]
            count[gone] -= 1
            if count[gone] == 0:
                del count[gone]
            left += 1
        best = max(best, right - left + 1)    # 3. the window is valid here
    return best

print(longest_with_two_kinds("AABACCCA"))
```

```text
5
```

`del` is necessary. A key with the count 0 would still be counted by `len(count)`.

**Why is this O(n) although there is a loop inside a loop?** Count the moves instead of the loops. `right` moves n times. `left` also only moves right, so it can move at most n times *in total*, over the whole run. That makes 2n moves. Interviewers ask this almost every time.

## Template 3: the shortest window that reaches a goal

Now the goal is met when the window is large enough. Record the result **while** it holds, and shrink to find something shorter:

```python
def shortest_reaching(nums, goal):            # positive numbers
    left = total = 0
    best = float("inf")
    for right, x in enumerate(nums):
        total += x
        while total >= goal:                  # valid: record, then try a shorter one
            best = min(best, right - left + 1)
            total -= nums[left]
            left += 1
    return best if best < float("inf") else 0

print(shortest_reaching([2, 3, 1, 2, 4, 3], 7), shortest_reaching([1, 1], 5))
```

```text
2 0
```

Compare the two templates. For the **longest**, shrink while the window is *broken* and record *after* the inner loop. For the **shortest**, shrink while it is *valid* and record *inside* the inner loop. If you remember one thing from this lesson, let it be this.

## Choosing what to keep in the window

The two pointers are always the same. What changes from problem to problem is the small summary that you keep about the window. Choose it so that adding and removing one element is cheap:

- **A number**, such as a sum or a count of zeroes. Both updates take O(1).
- **A table of counts**, for "at most k different" or "contains all letters of". Both updates take O(1).
- **A count of unmet needs** beside the table, so that you never compare whole tables. *Minimum window substring* depends on this.
- **A deque** for the maximum or minimum, since a plain variable cannot tell you the next largest value when the largest one leaves. The monotonic stack lesson shows how.

If you cannot undo the effect of the element that leaves, the window needs a richer summary. Asking "what do I do when this one goes out?" before you code saves you from a dead end.

## Counting windows

"How many subarrays have at most k different values?" has a neat trick. If the window from `left` to `right` is valid, then so is every shorter one that ends at `right`. There are `right - left + 1` of them, so add that number at every step.

And "**exactly** k" is hard to do directly, since growing the window can both make and break it. Subtract instead: exactly k = at most k − at most (k − 1).

```python
def at_most(nums, k):
    count, left, total = {}, 0, 0
    for right, x in enumerate(nums):
        count[x] = count.get(x, 0) + 1
        while len(count) > k:
            count[nums[left]] -= 1
            if count[nums[left]] == 0:
                del count[nums[left]]
            left += 1
        total += right - left + 1             # all windows that end here
    return total

nums = [1, 2, 1, 2, 3]
print("exactly 2 kinds:", at_most(nums, 2) - at_most(nums, 1))
```

```text
exactly 2 kinds: 7
```

## See where it breaks

Look at the sum rule with a negative number. The window algorithm is certain of its answer, and wrong:

```python
def window_longest(nums, limit):              # longest run with sum <= limit
    left = total = best = 0
    for right, x in enumerate(nums):
        total += x
        while total > limit:
            total -= nums[left]
            left += 1
        best = max(best, right - left + 1)
    return best

def check_all(nums, limit):
    n = len(nums)
    return max((j - i for i in range(n) for j in range(i + 1, n + 1) if sum(nums[i:j]) <= limit), default=0)

for nums in ([4, 2, 3], [6, 2, -5]):
    print(nums, "window:", window_longest(nums, 5), " correct:", check_all(nums, 5))
```

```text
[4, 2, 3] window: 2  correct: 2
[6, 2, -5] window: 2  correct: 3
```

For `[6, 2, -5]` the whole list has the sum 3, which is allowed. The window dropped the 6 before it could see the −5 that would have paid for it.

## A real use: rate limiting

An API allows 3 requests in any 10 seconds for each user. Keep the times of recent requests. When a new one arrives, drop those that are too old, then count. That is a window over **time** instead of positions:

```python
from collections import deque

class RateLimiter:
    def __init__(self, limit, seconds):
        self.limit, self.seconds, self.times = limit, seconds, deque()

    def allow(self, now):
        while self.times and self.times[0] <= now - self.seconds:
            self.times.popleft()              # outside the window
        if len(self.times) >= self.limit:
            return False
        self.times.append(now)
        return True

r = RateLimiter(3, 10)
print([(t, r.allow(t)) for t in (0, 1, 2, 3, 11, 12)])
```

```text
[(0, True), (1, True), (2, True), (3, False), (11, True), (12, True)]
```

Moving averages on a dashboard, "errors in the last five minutes" and network flow control use the same idea. In production you would keep the times in Redis, so that all servers share them.

## In the interview: how it sounds

The question is *Longest substring without repeating characters*.

**You:** "Substring means neighbouring characters. Is it only lowercase letters, or any character? And should I return the length or the text?" *Small questions that change the code.*

**You:** "Checking each substring is O(n²) or worse. But if `abca` has a repeat, everything longer that contains it has one too. So growing can only break the rule and shrinking can only repair it. That is the condition for a sliding window."

**You:** "I add characters on the right. When the new one is already inside, I remove from the left until it is gone. Each character enters once and leaves once, so it is O(n)."

**Interviewer:** "Can you avoid removing them one by one?"

**You:** "Yes. If I store the last position of each character, I can jump straight behind it. I must take care not to jump backwards: in `abba`, the last `a` was seen before the current window."

That last sentence is worth a lot. The candidate names the bug **before** it happens, together with a short input that shows it. Collect such inputs for each pattern. For windows they are: an empty text, all characters equal, all different, and one like `abba`, where an old position must be ignored.

After the code, walk through `abba` aloud with the values of `left` and `right` at each step. This takes one minute and proves more than any claim.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Using a window for sums with negative numbers | Prefix sums with a hash table |
| `if` instead of `while` when shrinking | One removal may not be enough |
| Recording the length before the window is repaired | Longest: after the loop. Shortest: inside it |
| Leaving zero counts in the table | Delete the key |
| Computing `sum(window)` at each step | Update the total |

## Exercises

1. Return the length of the longest run of 1s in a list of 0s and 1s if you may change at most `k` zeroes.
2. Count the substrings of length 3 without a repeated character.
3. In the first template, what goes wrong when `k` is larger than the list? How would you handle it?

<details><summary>Solution to exercise 1</summary>

```python
def longest_ones(nums, k):
    left = zeros = best = 0
    for right, x in enumerate(nums):
        zeros += x == 0
        while zeros > k:
            zeros -= nums[left] == 0
            left += 1
        best = max(best, right - left + 1)
    return best

print(longest_ones([1, 1, 0, 0, 1, 1, 1, 0, 1], 1))
```

Rephrase it first: "the longest window with at most k zeroes". Then it is template 2.
</details>

<details><summary>Solution to exercise 2</summary>

```python
def good_triples(s):
    return sum(len(set(s[i:i + 3])) == 3 for i in range(len(s) - 2))

print(good_triples("xyzzaz"), good_triples("aababcabc"))
```

The size is fixed and tiny, so checking each window directly is O(n). No cleverness is needed.
</details>

<details><summary>Solution to exercise 3</summary>

`sum(sales[:k])` quietly adds fewer than k values, and the loop never runs, so you get the sum of the whole list as if it were a full window. Ask what the caller expects. Raising a `ValueError` is usually better than a wrong number.
</details>

## Problems to practise

```problems
sliding-window
```

```questions
[B] What is a sliding window?
A range of neighbouring elements whose two ends only move forward. When it moves, you add the new element and remove the old one instead of computing everything again.
[B] What is the difference between a fixed and a variable window?
A fixed window always has k elements. A variable one grows on the right and shrinks on the left to keep or reach a condition.
[B] Which words in a problem suggest a window?
Subarray, substring, consecutive, in a row, together with longest, shortest, at most k or a maximum sum.
[I] Why is a variable window O(n) with two nested loops?
Each end moves at most n times during the whole run, so there are at most 2n moves. The inner loop's work is shared over all outer steps.
[I] Why does a window fail for sums with negative numbers?
Shrinking no longer always lowers the sum, and growing no longer always raises it. So dropping an element can lose the answer. Prefix sums do not have this problem.
[I] When do you record the answer for the longest and for the shortest window?
Longest: after repairing the window, when it is valid again. Shortest: inside the loop, while it is still valid, before each removal.
[A] How do you count subarrays with exactly k different values?
Count those with at most k and subtract those with at most k − 1. At each right end, every start from left to right is valid, which adds right − left + 1.
[A] How would you design a rate limiter for many servers?
Keep a sorted set of request times per user in Redis and, in one atomic script, remove old entries, count and add. To save memory, use a sliding counter that weighs the current and the previous fixed window, which is approximate. Set an expiry on the keys and decide what happens when Redis is down.
```

```quiz
[
  {"q": "For k = 4 and right = 9, which position leaves a fixed window?", "options": ["4", "5", "6"], "answer": 1, "why": "right − k = 5. The window now covers 6 to 9."},
  {"q": "You want the shortest valid window. Where do you record?", "options": ["After the inner loop", "Inside the inner loop, before removing", "Before adding"], "answer": 1, "why": "Each valid size is a candidate while you shrink."},
  {"q": "How many times can the left end move in total?", "options": ["n times", "n² times", "log n times"], "answer": 0, "why": "It only moves right and never passes the end."}
]
```
