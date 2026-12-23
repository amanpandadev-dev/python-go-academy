Big-O notation describes how the running time (or memory) of an algorithm **grows** as the input gets bigger. It ignores constant factors and small inputs and asks one question: if the data doubles, what happens to the work?

## The problem it solves

Your program runs through 100 test entries in a blink. In production there are a million, and it needs a whole day. Nobody made a mistake, nothing crashed. It simply does not *grow* well. **Big-O** lets you see this before you write it, with a pencil and a minute of thinking.

**An analogy.** You are looking for a name in a phone book with 1,000 pages. Method one: read from the first page on, up to 1,000 pages. Method two: open it in the middle, decide "before or after", and throw one half away. That is 10 steps. Now the book becomes ten times as thick. Method one needs 10,000 steps. Method two needs *three or four more*. Big-O does not ask how fast something is. It asks: **what happens when there is ten times as much?**

## The common classes

| Big-O | Name | n = 1,000 | n = 1,000,000 | Example |
| --- | --- | --- | --- | --- |
| O(1) | Constant | 1 | 1 | Index a list, dict lookup |
| O(log n) | Logarithmic | 10 | 20 | Binary search |
| O(n) | Linear | 1,000 | 1,000,000 | One loop over the data |
| O(n log n) | Linearithmic | 10,000 | 20,000,000 | Good sorting |
| O(n²) | Quadratic | 1,000,000 | 10¹² | Loop inside a loop |
| O(2ⁿ) | Exponential | astronomical | astronomical | Trying every subset |

A computer does roughly 10⁸ simple steps per second. An O(n²) algorithm on a million items needs about 10¹² steps, hours of work, while O(n log n) finishes in well under a second.

## Rules for working it out

1. **Count loops over the input.** One loop is O(n); a loop inside a loop is O(n²).
2. **Drop constants.** Two separate loops are O(2n) = O(n).
3. **Keep the biggest term.** O(n² + n) = O(n²).
4. **Different inputs get different letters.** Looping over list A then list B is O(a + b); nested, it is O(a × b).
5. **Halving each step gives log n.** Binary search, balanced trees.
6. **Know the cost of built-in operations.** `x in list` is O(n) on its own, so inside a loop it makes O(n²).

## Space complexity

Memory counts too. A new list the size of the input is O(n) space. Recursion uses stack space: a recursion depth of n is O(n) space even if you store nothing else.

## Best, average and worst case

Quick sort is O(n log n) on average but O(n²) in the worst case. Hash lookups are O(1) on average and O(n) in the worst case. **Amortised** O(1), as for appending to a list or slice, means occasional expensive steps average out to constant time.

## Same task, three costs

Does a list contain a duplicate?

```python
import time

def has_dup_quadratic(nums):          # O(n²) time, O(1) space
    for i in range(len(nums)):
        for j in range(i + 1, len(nums)):
            if nums[i] == nums[j]:
                return True
    return False

def has_dup_sort(nums):               # O(n log n) time, O(n) space for the sorted copy
    s = sorted(nums)
    return any(s[i] == s[i + 1] for i in range(len(s) - 1))

def has_dup_set(nums):                # O(n) time, O(n) space
    seen = set()
    for n in nums:
        if n in seen:
            return True
        seen.add(n)
    return False

data = list(range(1000))
for f in (has_dup_quadratic, has_dup_sort, has_dup_set):
    t = time.perf_counter()
    f(data)
    print(f"{f.__name__:20} {time.perf_counter() - t:.4f}s")
```

## Hidden costs in Python

| Looks cheap | Actually |
| --- | --- |
| `x in my_list` | O(n) |
| `my_list.pop(0)`, `insert(0, x)` | O(n) |
| `s += piece` in a loop | O(n²) total |
| `my_list[a:b]` | O(b - a) copy |
| `sorted(x)` | O(n log n) |

## Measure it yourself: double the input

You do not have to believe the theory. Double the input, and see by which factor the work grows:

```python
def steps_linear(n):
    return sum(1 for _ in range(n))

def steps_pairs(n):
    return sum(1 for i in range(n) for j in range(i + 1, n))

def steps_halving(n):
    count = 0
    while n > 1:
        n //= 2
        count += 1
    return count

for name, f in [("one loop", steps_linear), ("all pairs", steps_pairs), ("halving", steps_halving)]:
    a, b, c = f(200), f(400), f(800)
    print(f"{name:<10} {a:>8} {b:>8} {c:>8}   factor {c / b:.2f}")
```

```text
one loop        200      400      800   factor 2.00
all pairs     19900    79800   319600   factor 4.01
halving           7        8        9   factor 1.12
```

| When you double the input, the work ... | Class |
| --- | --- |
| stays the same | O(1) |
| grows by one step | O(log n) |
| doubles | O(n) |
| slightly more than doubles | O(n log n) |
| becomes four times as much | O(n²) |

This works with a stopwatch too, and it is the quickest way to examine the code of somebody else.

## Read it off the code

Three rules cover nearly everything:

1. **One after the other: add**, and only the largest counts. O(n) + O(n²) is O(n²).
2. **One inside the other: multiply.** A loop of n rounds, with O(n) work in each, is O(n²).
3. **Halving each time: log n.**

The second rule has a trap: the inner loop is often *hidden*:

```python
def duplicates_slow(items):
    seen, out = [], []
    for x in items:              # n rounds
        if x in seen:            # a hidden loop: O(n)
            out.append(x)
        seen.append(x)
    return out

def duplicates_fast(items):
    seen, out = set(), []
    for x in items:              # n rounds
        if x in seen:            # O(1)
            out.append(x)
        seen.add(x)
    return out

import time
data = list(range(4000)) + [7]
t = time.perf_counter(); a = duplicates_slow(data); slow = time.perf_counter() - t
t = time.perf_counter(); b = duplicates_fast(data); fast = time.perf_counter() - t
print(a == b == [7], "| at least 3 times faster:", slow > 3 * fast)
```

```text
True | at least 3 times faster: True
```

Both functions have *one* visible loop. Hidden ones are also in `list.insert(0, ...)`, `list.pop(0)`, `sorted(...)`, `max(...)`, slices and `text += part`.

## Two sizes, two letters

Not everything is called n. If you compare every customer with every order, it is O(k · b), not O(n²). And with a dictionary, it becomes O(k + b). In an interview, a separate letter for each input shows that you know what you are talking about.

## How much can I afford?

A Python program does very roughly ten million simple steps per second. From this, you can calculate which method fits, before you have written a line:

```python
import math

def pretty(seconds):
    for limit, unit, size in [(1, "ms", 1e-3), (60, "s", 1), (3600, "min", 60), (86400, "h", 3600)]:
        if seconds < limit:
            return f"{seconds / size:.3g} {unit}"
    return f"{seconds / 86400:.3g} days"

for n in [1_000, 100_000, 10_000_000]:
    row = {"n": n, "n log n": n * math.log2(n), "n²": n * n}
    print(f"n = {n:>10,}: " + ", ".join(f"{k}: {pretty(v / 1e7)}" for k, v in row.items()))
```

```text
n =      1,000: n: 0.1 ms, n log n: 0.997 ms, n²: 100 ms
n =    100,000: n: 10 ms, n log n: 166 ms, n²: 16.7 min
n = 10,000,000: n: 1 s, n log n: 23.3 s, n²: 116 days
```

With 1,000 entries, everything is fine, and the simplest code wins. With ten million, n² means months, and no faster computer will help you.

## What Big-O does not tell you

It hides the constants. For small amounts, a "bad" simple method can be faster than a "good" complicated one. Python's own sort uses the simple insertion sort for short pieces for this reason. NumPy has the same O(n) as your loop, and is still a hundred times faster. So: think first with Big-O, then measure with real data.

## Real-world use: the search in a RAG system

Comparing a question with a million stored embeddings, one after the other, is O(n · d): n documents with d numbers each. With 1,000 dimensions, that is a billion multiplications *per question*. Vector databases use an index such as HNSW, which jumps through a net of neighbours and looks only at a few hundred. They give up a little accuracy to get from O(n) to about O(log n). You will build both in the part about search.

## Exercises

1. Give the Big-O of: a loop from 1 to n that doubles `i` each time; two nested loops where the inner runs from `i` to n; a recursive function that calls itself twice on `n - 1`.
2. Rewrite an O(n²) "find a pair that sums to k" into O(n).
3. Time a function on inputs of size 1,000, 10,000 and 100,000 and decide its Big-O from the numbers.

<details><summary>Solution to exercise 1</summary>

1. Doubling: O(log n). It takes as many rounds as you can halve n.
2. The inner loop runs n, n-1, ..., 1 times, together n(n+1)/2. That is O(n²), because constants and the smaller term are dropped.
3. Two calls on each level, n levels: O(2ⁿ).

```python
def calls(n):
    return 1 if n == 0 else 1 + calls(n - 1) + calls(n - 1)

print([calls(n) for n in range(1, 7)])
```

```text
[3, 7, 15, 31, 63, 127]
```

Each step doubles the work. With n = 50, you would wait for weeks.

</details>

<details><summary>Solution to exercise 2</summary>

```python
def has_pair(nums, k):
    seen = set()
    for x in nums:
        if k - x in seen:
            return True
        seen.add(x)
    return False

print(has_pair([4, 9, 1, 7], 8), has_pair([4, 9, 1, 7], 9))
```

```text
True False
```

For each number, you do not ask "which other one fits?", but "have I already seen the right one?".

</details>

<details><summary>Solution to exercise 3</summary>

```python
import time

def mystery(n):
    items = list(range(n))
    return sum(x in items[-50:] for x in items)

def seconds(f, n):
    best = 9.0
    for _ in range(3):
        t = time.perf_counter(); f(n); best = min(best, time.perf_counter() - t)
    return best

a, b = seconds(mystery, 10_000), seconds(mystery, 100_000)
print("ten times the input, about ten times the time:", 5 < b / a < 20)
```

```text
ten times the input, about ten times the time: True
```

A factor of about 10 means O(n). With O(n²) it would be about 100. Take the best of several measurements, because other programs disturb you.

</details>

```questions
[B] What does O(1) mean?
The effort does not depend on the amount of data. It does not mean "fast", only "always about the same".
[B] What is the Big-O of two loops, one after the other, over the same list?
O(n). 2n steps grow just like n, and constants are dropped.
[B] Why is searching in a sorted list O(log n)?
Each comparison removes half of what is left. A million elements need about 20 steps.
[I] What is the difference between the worst case and the average case?
The worst case is the largest possible effort for an input of size n, the average is what you can expect with typical data. A dictionary lookup is O(1) on average and O(n) at worst.
[I] What is space complexity?
How much *additional* memory an algorithm needs as the input grows. Many improvements trade memory for time, such as a set for faster lookups.
[I] Can an O(n²) algorithm be the right choice?
Yes, if n is small and stays small. It is often simpler and has small constants.
[I] Why do we drop constants in Big-O?
Big-O describes growth as n becomes large. A constant factor changes the speed on a particular machine but not the shape of the growth, so O(2n) and O(n) scale the same way. Constants still matter in practice, which is why you measure too.
[I] What is the time complexity of a recursive Fibonacci without memoisation?
About O(2ⁿ): each call makes two more, and the same values are recomputed many times. With memoisation it becomes O(n).
[A] What does amortised O(1) mean for list.append?
A single append can cost O(n) when the list has to move. But the capacity grows by a factor, so this happens so rarely that n appends together cost O(n).
```

```quiz
[
  {"q": "What is the Big-O of two nested loops over the same n items?", "options": ["O(n)", "O(2n)", "O(n²)"], "answer": 2, "why": "The inner loop runs n times for each of the n outer steps."},
  {"q": "What does O(n² + 5n + 100) simplify to?", "options": ["O(n²)", "O(n² + n)", "O(100)"], "answer": 0, "why": "Keep only the fastest-growing term and drop constants."},
  {"q": "Binary search on a million sorted items needs about how many steps?", "options": ["20", "1,000", "1,000,000"], "answer": 0, "why": "log₂(1,000,000) is about 20."}
]
```
