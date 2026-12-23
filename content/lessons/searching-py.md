Searching finds an item, or the position where it belongs. **Linear search** checks every item: O(n), and works on anything. **Binary search** needs sorted data and halves the search range each step: O(log n), so a million items need only 20 checks. Watch it in **Playgrounds → Sorting and binary search**.

## The problem it solves

You are looking for one entry among many. If the data is in no order, you have to look at everything. If it is **sorted**, you can do something much better, and it is one of the most useful ideas in programming.

**An analogy.** "I am thinking of a number between 1 and 100." You do not guess 1, 2, 3. You say 50. "Higher." 75. "Lower." 62. After at most seven questions, you have it, because each answer throws away *half*. For a million, it takes 20 questions, for a billion 30.

This is **binary search**. The idea takes one minute to explain, and still most people get it wrong at the first attempt. The difficult part is not the halving, but the edges: is the middle still possible, or is it already excluded?

## Binary search, step by step

Keep `lo` and `hi`, the range that could still contain the target. Look at the middle: if it is too small, the target must be to the right; if too big, to the left. Stop when found, or when the range is empty.

The off-by-one details are where bugs hide. Use one consistent template: here, an inclusive range `lo..hi` and the loop `while lo <= hi`.

## Linear and binary search

```python
def linear_search(items, target):
    for i, x in enumerate(items):
        if x == target:
            return i
    return -1

def binary_search(arr, target):
    lo, hi = 0, len(arr) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if arr[mid] == target:
            return mid
        if arr[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1

nums = [2, 5, 8, 12, 16, 23, 38]
print(linear_search(nums, 16), binary_search(nums, 23), binary_search(nums, 7))
```

## The bisect module

`bisect_left` returns the first position where a value could be inserted to keep the list sorted (C++ `lower_bound`); `bisect_right` returns the position after any equal values.

```python
import bisect

a = [1, 3, 3, 3, 7]
print(bisect.bisect_left(a, 3), bisect.bisect_right(a, 3))   # 1 4
print(bisect.bisect_right(a, 3) - bisect.bisect_left(a, 3))  # count of 3s: 3
bisect.insort(a, 5)                                           # insert keeping order
print(a)
```

## Binary search on the answer

Many problems ask for the smallest value that satisfies a condition, where the condition is false up to some point and true after it. Binary search the **answer** instead of an array.

```python
def min_capacity(weights, days):
    """Smallest ship capacity that ships all packages within `days` days."""
    def fits(cap):
        need, load = 1, 0
        for w in weights:
            if load + w > cap:
                need, load = need + 1, 0
            load += w
        return need <= days

    lo, hi = max(weights), sum(weights)
    while lo < hi:                      # find the first capacity where fits() is True
        mid = (lo + hi) // 2
        if fits(mid):
            hi = mid
        else:
            lo = mid + 1
    return lo

print(min_capacity([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5))   # 15
```

## Watch the window shrink

```python
def search(items, target):
    low, high = 0, len(items) - 1
    while low <= high:
        mid = (low + high) // 2
        row = [f"[{x}]" if i == mid else f" {x} " if low <= i <= high else " . " for i, x in enumerate(items)]
        print("".join(f"{r:>5}" for r in row))
        if items[mid] == target:
            return mid
        if items[mid] < target:
            low = mid + 1        # mid is too small: it is out
        else:
            high = mid - 1       # mid is too large: it is out
    return -1

print("place", search([2, 5, 8, 12, 16, 23, 38, 56, 72], 23))
print("place", search([2, 5, 8, 12, 16, 23, 38, 56, 72], 9))
```

```text
   2    5    8   12  [16]  23   38   56   72
   .    .    .    .    .   23  [38]  56   72
   .    .    .    .    .  [23]   .    .    .
place 5
   2    5    8   12  [16]  23   38   56   72
   2   [5]   8   12    .    .    .    .    .
   .    .   [8]  12    .    .    .    .    .
   .    .    .  [12]   .    .    .    .    .
place -1
```

Note `+ 1` and `- 1`. The middle has been checked, so it must leave the window. If you forget this, the window can stop shrinking, and the loop runs forever. That is the most frequent mistake.

## Not only "found or not"

In practice, you usually ask something else: *where would it belong?* Or: *how many are smaller?* For this, Python has `bisect`. It returns a position, and the two variants differ only for equal elements:

```python
from bisect import bisect_left, bisect_right

marks = [40, 55, 55, 55, 70, 90]
print(bisect_left(marks, 55), bisect_right(marks, 55))
print("55 occurs", bisect_right(marks, 55) - bisect_left(marks, 55), "times")
print("below 60:", bisect_left(marks, 60), "| from 55 to 90:", bisect_right(marks, 90) - bisect_left(marks, 55))

def grade(points):
    return "FDCBA"[bisect_right([50, 60, 75, 90], points)]

print([grade(p) for p in [49, 50, 74, 75, 100]])
```

```text
1 4
55 occurs 3 times
below 60: 4 | from 55 to 90: 5
['F', 'D', 'C', 'B', 'A']
```

The last function replaces a chain of `if` by a table. If the limits change, you change the data and not the code.

If you have objects, `bisect_left(rows, 5, key=lambda r: r.id)` searches by an attribute.

## Searching for an answer

Here comes the idea that makes binary search really powerful. You do not need a list at all. You need a *question* whose answer changes exactly **once**, from no to yes:

```text
speed:     1   2   3   4   5   6   7   8
in time?   no  no  no  yes yes yes yes yes
                       ^ this one we want
```

A task: parcels must be packed in this order, and shipped within `days`. How much must the van carry at least?

```python
def min_capacity(weights, days):
    def possible(capacity):
        needed, load = 1, 0
        for w in weights:
            if load + w > capacity:
                needed, load = needed + 1, 0
            load += w
        return needed <= days

    low, high = max(weights), sum(weights)
    while low < high:
        mid = (low + high) // 2
        if possible(mid):
            high = mid            # it works: mid could be the answer, keep it
        else:
            low = mid + 1         # it does not: mid is out
    return low

print(min_capacity([3, 2, 2, 4, 1, 4], days=3))
```

```text
6
```

Here the loop is `low < high`, and `high = mid` *without* minus one, because `mid` may be the answer itself. At the end, both point to the first yes. Learn this second form, it solves a whole family of tasks.

## Is sorting worth it?

Sorting costs O(n log n), and a simple search O(n). For *one* question, it is not worth sorting. For a thousand questions, it is. And if you only ever ask "is it in there?", a set beats both. Binary search has its strength where a set gives up: for *ranges* and for the *nearest* neighbour.

```python
from bisect import bisect_left

def nearest(items, x):
    i = bisect_left(items, x)
    return min(items[max(0, i - 1):i + 1], key=lambda v: abs(v - x))

print(nearest([10, 20, 40, 80], 27), nearest([10, 20, 40, 80], 99))
```

```text
20 80
```

## Real-world use: which change broke it?

Yesterday, everything worked. Since then, there have been 500 commits, and now the tests fail. Testing them one after the other would take a day. `git bisect` halves the history: you say "good" or "bad", and after nine steps you have the guilty one. It works because the question "is it broken?" changes only once from no to yes.

The index of a database is the same idea on a disk: sorted keys, and at every level a large part is excluded.

## Common mistakes

- Running binary search on unsorted data: it returns wrong answers silently.
- Mixing templates: `while lo < hi` with `hi = mid - 1`, which skips answers or loops forever.
- Forgetting the empty input case (`hi = -1`).

## Exercises

1. Find the first and last position of a target in a sorted array with duplicates.
2. Search a sorted array that has been rotated (`[4, 5, 6, 7, 0, 1, 2]`).
3. Find the integer square root of n with binary search.
4. Find a peak element (bigger than its neighbours) in O(log n).

<details><summary>Solution to exercise 1</summary>

```python
from bisect import bisect_left, bisect_right

def positions(nums, x):
    i = bisect_left(nums, x)
    if i == len(nums) or nums[i] != x:
        return None
    return i, bisect_right(nums, x) - 1

print(positions([5, 7, 7, 8, 8, 8, 10], 8), positions([5, 7], 6))
```

```text
(3, 5) None
```

Always check whether the element at the position is really the one you want.

</details>

<details><summary>Solution to exercise 2</summary>

```python
def search_rotated(nums, x):
    low, high = 0, len(nums) - 1
    while low <= high:
        mid = (low + high) // 2
        if nums[mid] == x:
            return mid
        if nums[low] <= nums[mid]:                # the left half is sorted
            if nums[low] <= x < nums[mid]:
                high = mid - 1
            else:
                low = mid + 1
        elif nums[mid] < x <= nums[high]:         # the right half is sorted
            low = mid + 1
        else:
            high = mid - 1
    return -1

print(search_rotated([4, 5, 6, 7, 0, 1, 2], 0), search_rotated([4, 5, 6, 7, 0, 1, 2], 3))
```

```text
4 -1
```

One of the two halves is always sorted. For this one, you can say whether the number is in it.

</details>

<details><summary>Solution to exercise 3</summary>

```python
def int_sqrt(n):
    low, high = 0, n + 1
    while low + 1 < high:              # low * low <= n < high * high
        mid = (low + high) // 2
        if mid * mid <= n:
            low = mid
        else:
            high = mid
    return low

print([int_sqrt(n) for n in [0, 1, 8, 9, 10**12]])
```

```text
[0, 1, 2, 3, 1000000]
```

</details>

<details><summary>Solution to exercise 4</summary>

```python
def peak(nums):
    low, high = 0, len(nums) - 1
    while low < high:
        mid = (low + high) // 2
        if nums[mid] < nums[mid + 1]:
            low = mid + 1              # it goes uphill to the right
        else:
            high = mid
    return low

print(peak([1, 3, 5, 4, 2, 6, 1]))
```

```text
2
```

Always walk uphill, then you must arrive at some peak. The list is not even sorted.

</details>

```questions
[B] What does binary search require?
The data must be sorted, or more generally, the question must have an answer that changes only once.
[B] How many steps does it need for a million elements?
At most about 20, because 2 to the power of 20 is a little more than a million.
[I] What is the difference between bisect_left and bisect_right?
For equal elements, `bisect_left` returns the position before the first one, and `bisect_right` the position behind the last one.
[I] When is a set better than binary search?
For the plain question "is it in there?". Binary search is better for ranges, neighbours and counting smaller values.
[I] What does "binary search on the answer" mean?
You search through the possible answers instead of a list, and test each with a function that says whether it is enough. It works if larger values never turn a yes back into a no.
[I] How do you avoid off-by-one errors in binary search?
Pick one invariant and stick to it, for example "the answer is always in [lo, hi]". Then the loop condition (`lo <= hi`) and the updates (`mid + 1`, `mid - 1`) follow from it. Test on arrays of length 0, 1 and 2.
[A] Why did many old implementations contain a bug in (low + high) / 2?
With fixed-size integers, the sum can overflow for very large lists. `low + (high - low) / 2` avoids it. In Python, integers have no limit, so it cannot happen.
```

```quiz
[
  {"q": "What does bisect.bisect_left([1, 3, 3, 7], 3) return?", "options": ["1", "2", "3"], "answer": 0, "why": "The first index where 3 could be inserted is before the existing 3s."},
  {"q": "What must be true of the data for binary search?", "options": ["It must be sorted", "It must have no duplicates", "It must be a set"], "answer": 0, "why": "Halving relies on order."},
  {"q": "How many steps does binary search need for 1,000,000 items?", "options": ["About 20", "About 1,000", "About 500,000"], "answer": 0, "why": "log₂(10⁶) ≈ 20."}
]
```
