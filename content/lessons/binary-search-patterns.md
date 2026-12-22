Everybody knows binary search, and most people still get it wrong under pressure. This lesson gives you one template that is always right, and shows the version that interviewers really like: searching not in a list but in the **space of possible answers**.

## The problem it solves

If you check a billion possibilities one by one, it takes a billion steps. If each check removes half of what is left, it takes 30.

**An analogy.** You guess a number between 1 and 100 and hear "higher" or "lower". Nobody starts at 1 and counts. You say 50, then 25 or 75. The method works because the answers are **one-directional**: if 50 is too low, so is everything below it. That property is all binary search needs. A sorted list is only the most familiar case of it.

## How to spot it

- The input is **sorted**, or sorted and then rotated
- "In **O(log n)**"
- "The **smallest** value that is **enough**", "the largest that still fits", "minimise the maximum"
- The number range is huge, such as up to 10⁹
- You can write a function `ok(x)` whose answers look like `False False False True True True`

## One template for everything

Most bugs come from the borders: `<` or `<=`, `mid` or `mid + 1`. So use a single version and turn every problem into its form: **find the first position where a condition becomes true.**

```python
def first_true(lo, hi, ok):
    """The smallest x in lo..hi with ok(x). Returns hi if there is none below hi."""
    while lo < hi:
        mid = (lo + hi) // 2
        if ok(mid):
            hi = mid                          # mid may be the answer: keep it
        else:
            lo = mid + 1                      # mid is not: exclude it
    return lo

nums = [2, 3, 5, 8, 8, 8, 13]
print("first >= 8:", first_true(0, len(nums), lambda i: nums[i] >= 8))
print("first >  8:", first_true(0, len(nums), lambda i: nums[i] > 8))
print("first >= 99:", first_true(0, len(nums), lambda i: nums[i] >= 99))
```

```text
first >= 8: 3
first >  8: 6
first >= 99: 7
```

Why it is right:

- **The answer is always in lo..hi.** If `mid` works, we keep it with `hi = mid`. If it does not, the answer is to the right, so `lo = mid + 1` loses nothing.
- **It always ends.** `mid` is smaller than `hi`, because we round down. So both branches make the range smaller.
- **There is no special case for "not found".** `lo` becomes `len(nums)`.

From two calls you get everything. The number of 8s is the second result minus the first, so 6 − 3 = 3. The last 8 is at the second result minus 1. Python has this built in: `bisect_left(nums, 8)` and `bisect_right(nums, 8)`. Use them in real code, and know how to write your own.

## Searching the answer

Here is the powerful form. The question asks for a *number*, not for a position. You cannot compute it directly, but you **can check** a given number easily.

> *Split a list of tasks, in order, among 3 workers so that the busiest worker has as little as possible.*

Guess a limit. Can 3 workers do it if nobody gets more than that? If a limit works, every higher one works too. So the checks look like `False ... True`, and the template applies:

```python
def smallest_limit(tasks, workers):
    def ok(limit):                            # can we do it with nobody above the limit?
        used, load = 1, 0
        for t in tasks:
            if load + t > limit:
                used, load = used + 1, 0      # the next worker takes over
            load += t
        return used <= workers

    lo, hi = max(tasks), sum(tasks)           # the smallest and largest limits that make sense
    while lo < hi:
        mid = (lo + hi) // 2
        good = ok(mid)
        print(f"limit {mid:2} -> {'works' if good else 'too low'}")
        if good:
            hi = mid
        else:
            lo = mid + 1
    return lo

print("answer:", smallest_limit([7, 2, 5, 10, 8], 3))
```

```text
limit 21 -> works
limit 15 -> works
limit 12 -> too low
limit 14 -> works
limit 13 -> too low
answer: 14
```

To solve such a problem, answer four questions aloud:

1. **What am I searching for?** The limit.
2. **What are the lowest and highest sensible values?** The largest single task, and all tasks together.
3. **How do I check one value?** Fill the workers one after another, in O(n).
4. **Is it one-directional?** Yes, more room never hurts.

The cost is O(n × log(range)). Question 2 hides a trap. If `lo` were 0, the check would accept a limit that is smaller than a single task and give a wrong answer.

## The largest value that works

Sometimes the pattern is `True True True False`, as in "the largest size that still fits". Do not write a second template. Search for the first value that does **not** work, and subtract one:

```python
def longest_piece(planks, needed):            # equal whole pieces: how long can they be?
    def fails(length):
        return sum(p // length for p in planks) < needed

    lo, hi = 1, max(planks) + 1               # max + 1 certainly fails
    while lo < hi:
        mid = (lo + hi) // 2
        if fails(mid):
            hi = mid
        else:
            lo = mid + 1
    return lo - 1

print(longest_piece([8, 5, 7], 4), longest_piece([2, 2], 9))
```

```text
4 0
```

A result of 0 means that not even length 1 is possible. That comes out correctly, with no extra code.

## Rotated lists and peaks

`[4, 5, 6, 7, 0, 1, 2]` is not sorted, but a comparison with the **last** element still gives a clean yes-or-no pattern. Elements of the first part are larger than the last element, and those of the second part are not:

```python
def rotation_point(nums):                     # position of the smallest value, no repeats
    lo, hi = 0, len(nums) - 1
    while lo < hi:
        mid = (lo + hi) // 2
        if nums[mid] <= nums[-1]:             # already in the second part
            hi = mid
        else:
            lo = mid + 1
    return lo

def peak(nums):                               # some element larger than its neighbours
    lo, hi = 0, len(nums) - 1
    while lo < hi:
        mid = (lo + hi) // 2
        if nums[mid] > nums[mid + 1]:         # going down: there is a peak here or to the left
            hi = mid
        else:
            lo = mid + 1
    return lo

print(rotation_point([4, 5, 6, 7, 0, 1, 2]), rotation_point([1, 2, 3]), peak([1, 3, 2, 5, 6, 4]))
```

```text
4 0 4
```

The peak example is worth a second look. The list is not sorted at all. It is enough that at each step you know a half that **must** contain an answer.

## Decimal numbers

For a square root or an interest rate, the range is continuous and `mid + 1` makes no sense. Run a fixed number of rounds. Each one halves the error, so 60 rounds are more than enough:

```python
def square_root(x):
    lo, hi = 0.0, max(1.0, x)
    for _ in range(60):
        mid = (lo + hi) / 2
        if mid * mid < x:
            lo = mid
        else:
            hi = mid
    return hi

print(round(square_root(2), 6), round(square_root(0.25), 6))
```

```text
1.414214 0.5
```

## A real use

`git bisect` finds the commit that introduced a bug. You name one good and one bad commit, it checks out the middle one, you test it and say good or bad. With 1,000 commits you need about 10 tests. A database index is a wide search tree with the same idea. Load testing uses it to find the highest traffic that a service survives. In machine learning, you use it to find the largest batch size that fits into memory. In each case the check is expensive, and that is exactly when saving checks matters.

## In the interview: how it sounds

The question is *Slowest eating speed* (Koko eating bananas).

**You:** "In one hour I eat from one pile only, even if I finish it early. And the number of hours is at least the number of piles?" *Otherwise there would be no answer.*

**You:** "I could try speed 1, then 2, and so on. The first one that is fast enough is the answer. But piles may hold a billion bananas."

**You:** "If a speed is fast enough, each higher speed is too. So the checks look like no, no, yes, yes, and I can use binary search on the speed."

**You:** "The lowest speed is 1, since 0 never finishes. The highest useful one is the largest pile, because more does not help. Checking one speed takes O(n), so in total it is O(n log(largest pile))."

**Interviewer:** "How do you compute the hours for one pile?"

**You:** "The pile divided by the speed, rounded up. With whole numbers that is `(pile + speed - 1) // speed`, which avoids the rounding errors of decimal numbers."

The candidate never said "this reminds me of a problem I know". They showed the property that makes the method valid. If you say only one sentence about binary search on the answer, let it be this one: *"if x works, everything above x works too."*

## Common mistakes

| Mistake | Fix |
| --- | --- |
| `lo = mid` with `mid` rounded down | It can loop for ever. Use `lo = mid + 1` |
| `hi = len(nums) - 1` when the answer may be the end | Use `len(nums)` |
| Wrong lower limit when searching answers | Ask for the smallest value that makes sense |
| Using it when the check is not one-directional | Test the check on several values first |
| `(lo + hi)` overflow in C++, Java or Go | `lo + (hi - lo) / 2`; not a problem in Python |

## Exercises

1. Return how often a value appears in a sorted list, in O(log n).
2. A book has chapters with known page counts. You read for `days` days, whole chapters, in order. What is the smallest daily maximum of pages?
3. Place `k` stalls at given positions on a line so that the smallest distance between two of them is as large as possible.

<details><summary>Solution to exercise 1</summary>

```python
from bisect import bisect_left, bisect_right
nums = [1, 2, 2, 2, 5]
print(bisect_right(nums, 2) - bisect_left(nums, 2), bisect_right(nums, 3) - bisect_left(nums, 3))
```

</details>

<details><summary>Solution to exercise 2</summary>

It is the same problem as `smallest_limit`: chapters are tasks and days are workers. Seeing that two stories are the same problem is the real skill here. Use `smallest_limit(pages, days)`.
</details>

<details><summary>Solution to exercise 3</summary>

```python
def best_gap(positions, k):
    positions = sorted(positions)

    def fails(gap):                           # can we NOT place k stalls this far apart?
        placed, last = 1, positions[0]
        for p in positions[1:]:
            if p - last >= gap:
                placed, last = placed + 1, p
        return placed < k

    lo, hi = 1, positions[-1] - positions[0] + 1
    while lo < hi:
        mid = (lo + hi) // 2
        if fails(mid):
            hi = mid
        else:
            lo = mid + 1
    return lo - 1

print(best_gap([1, 2, 8, 4, 9], 3))
```

"Maximise the minimum" is a strong hint for this pattern. The check is greedy: place each stall as early as possible.
</details>

## Problems to practise

```problems
binary-search-patterns
```

```questions
[B] What does binary search need in order to work?
A one-directional condition: from some point on, the answer is always yes. A sorted list provides this, but so do many yes-or-no checks on numbers.
[B] What is the cost of binary search?
O(log n) time and O(1) memory for the loop version. A billion elements need about 30 steps.
[B] What is the difference between bisect_left and bisect_right?
bisect_left returns the first position whose value is at least x, bisect_right the first whose value is greater than x. Their difference is the number of times x occurs.
[I] What does "binary search on the answer" mean?
You search the range of possible answers. For each guess, a check says whether it is good enough. It works when every value beyond a good one is also good.
[I] Why can `lo = mid` cause an endless loop?
When hi = lo + 1, mid equals lo, so the range does not shrink. Use lo = mid + 1, or round mid up in that version.
[I] How do you search in a rotated sorted list?
At least one half is sorted. Check whether the target lies in the sorted half and go there, otherwise go to the other half. It stays O(log n) if there are no repeats.
[A] How do you find the median of two sorted lists in O(log(min(n, m)))?
Search for the number of elements taken from the shorter list, and the rest comes from the longer one. The cut is right when the largest element on the left of each list is not greater than the smallest on the right of the other. Then the median is next to the cut.
[A] With repeats, why can search in a rotated list become O(n)?
If the first, middle and last elements are equal, you cannot tell which half is sorted, so you can only drop one element at each end. For a list like [1, 1, 1, 0, 1] this may happen again and again.
```

```quiz
[
  {"q": "ok(mid) is true and you want the first true. What next?", "options": ["hi = mid", "hi = mid - 1", "lo = mid"], "answer": 0, "why": "mid may itself be the answer, so keep it."},
  {"q": "Which phrase suggests searching the answer?", "options": ["List all ways", "Minimise the maximum", "Are the brackets valid?"], "answer": 1, "why": "Guess a maximum, check it, and halve the range."},
  {"q": "How many tests does git bisect need for about 1,000 commits?", "options": ["About 10", "About 100", "About 500"], "answer": 0, "why": "2¹⁰ = 1,024."}
]
```
