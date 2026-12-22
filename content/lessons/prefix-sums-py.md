A prefix sum is a running total. Once you have it, the sum of *any* part of a list takes one subtraction, however long the part is. With a hash table beside it, the same idea finds parts with a given sum, also when there are negative numbers.

## The problem it solves

A dashboard shows sales between any two dates. With a year of data and thousands of users moving the sliders, adding up the days again for each request is waste. Each question costs O(n), and the same days are added over and over.

**An analogy.** Kilometre stones stand beside a road. To find the distance between two towns you do not measure the road. You subtract one stone from the other. A prefix sum puts a stone after every element.

## How to spot it

- **Many questions** about sums of ranges on data that does not change
- "How many **subarrays** have the sum k", or the longest one, with **negative numbers** allowed
- "Divisible by k", "equal numbers of 0 and 1"
- A choice at each position that depends on what lies to the left **and** to the right

## The basic form

Let `P[i]` be the sum of the first `i` elements. `P[0]` is 0, the stone at the start of the road. Then the sum from position `a` up to but not including `b` is `P[b] - P[a]`.

```python
from itertools import accumulate

sales = [5, 3, 8, 0, 2, 6]
P = [0, *accumulate(sales)]
print("P =", P)

def total(a, b):                              # positions a to b, both included
    return P[b + 1] - P[a]

print(total(1, 3), sum(sales[1:4]))
print(total(0, 5), sum(sales))
```

```text
P = [0, 5, 8, 16, 16, 18, 24]
11 11
24 24
```

Building `P` costs O(n) once. After that each question costs O(1). The leading 0 looks like a small detail, but it is what makes ranges that begin at position 0 work without a special case.

## Prefix sums and a hash table

Now the most useful trick in this lesson. **Count the subarrays whose sum is k.** Any subarray is the difference of two prefix sums. So at each position, with the running total `prefix`, you need the number of earlier totals equal to `prefix - k`. A hash table answers that at once.

```python
def count_with_sum(nums, k, show=False):
    seen, prefix, count = {0: 1}, 0, 0        # one empty prefix with the sum 0
    for x in nums:
        prefix += x
        found = seen.get(prefix - k, 0)
        count += found
        seen[prefix] = seen.get(prefix, 0) + 1
        if show:
            print(f"x={x:2} prefix={prefix:2} need={prefix - k:2} found={found}")
    return count

print(count_with_sum([3, 4, -7, 7, 1], 7, show=True))
```

```text
x= 3 prefix= 3 need=-4 found=0
x= 4 prefix= 7 need= 0 found=1
x=-7 prefix= 0 need=-7 found=0
x= 7 prefix= 7 need= 0 found=2
x= 1 prefix= 8 need= 1 found=0
3
```

Look at the second line. The total is 7 and we need an earlier total of 0. The starting entry `{0: 1}` provides it, and that is the subarray `[3, 4]` from the very beginning. Without this entry you would miss every subarray that starts at position 0. It is the most common mistake in this pattern.

The order inside the loop matters too. Look first, store afterwards. If you store first and k is 0, every element would match itself.

## The longest one instead of the count

To find the *longest* subarray, store the **first** position of each prefix and never overwrite it, since the earliest start gives the longest run. A classic example is the longest part with equally many 0s and 1s. The trick is to count each 0 as −1. Then "equally many" means "the sum is 0":

```python
def longest_balanced(bits):
    first, prefix, best = {0: -1}, 0, 0       # the empty prefix ends before position 0
    for i, b in enumerate(bits):
        prefix += 1 if b else -1
        if prefix in first:
            best = max(best, i - first[prefix])
        else:
            first[prefix] = i
    return best

print(longest_balanced([0, 1, 1, 1, 0, 0, 1, 1, 1]))
```

```text
6
```

Turning a condition into "the sum equals something" is a skill of its own. Whenever you must compare two amounts, try +1 and −1.

## From the left and from the right

Some answers at position i depend on everything before it and everything after it. Make one pass in each direction. Suppose you may close one shop in a street and want the two remaining parts to be as equal as possible:

```python
def best_split(nums):
    total, left = sum(nums), 0
    best = None
    for i, x in enumerate(nums):
        right = total - left - x              # no second array is needed for sums
        gap = abs(left - right)
        if best is None or gap < best[0]:
            best = (gap, i)
        left += x
    return best

print(best_split([4, 1, 6, 2, 5]))
```

```text
(2, 2)
```

For sums, the right part is the total minus the left part. For products or maximum values you cannot subtract, so you need a real second pass from the right. **Product of array except self** works like that.

## Two dimensions

The same idea works on a grid. `P[r][c]` holds the sum of the rectangle from the top left corner. To get any rectangle, take the big one, subtract the part above and the part on the left, and add back the corner, which was subtracted twice.

```python
def build(grid):
    rows, cols = len(grid), len(grid[0])
    P = [[0] * (cols + 1) for _ in range(rows + 1)]
    for r in range(rows):
        for c in range(cols):
            P[r + 1][c + 1] = grid[r][c] + P[r][c + 1] + P[r + 1][c] - P[r][c]
    return P

P = build([[1, 2, 3], [4, 5, 6], [7, 8, 9]])
r1, c1, r2, c2 = 1, 0, 2, 1                   # rows 1-2, columns 0-1: 4 + 5 + 7 + 8
print(P[r2 + 1][c2 + 1] - P[r1][c2 + 1] - P[r2 + 1][c1] + P[r1][c1])
```

```text
24
```

In computer vision this table is called an **integral image**. It made face detection fast enough for cameras long before neural networks did it.

## The reverse: difference arrays

What if the questions change ranges instead of reading them? "Add 5 to all days from 2 to 6", thousands of times, and then print the result once. Write `+5` where the range starts and `-5` just after it ends. One prefix sum at the end produces the final values:

```python
from itertools import accumulate

def apply(n, updates):
    diff = [0] * (n + 1)
    for start, end, amount in updates:        # both ends included
        diff[start] += amount
        diff[end + 1] -= amount
    return list(accumulate(diff[:n]))

print(apply(8, [(2, 6, 5), (0, 3, 1), (6, 7, 2)]))
```

```text
[1, 1, 6, 6, 5, 5, 7, 2]
```

Each update costs O(1) instead of O(length). Bus bookings between stops, or the number of guests in a hotel each night, are the same problem: +1 at arrival, −1 at departure.

## A real use

Analytics systems store **cumulative** counters for exactly this reason. Prometheus, the monitoring tool, records the total number of requests since the start. The rate over the last five minutes is the difference of two readings divided by the time. If one reading is lost, the later totals are still right. In machine learning, the same table gives fast sums over patches of an image, and cumulative sums of probabilities are used to draw a random sample.

If the data changes between questions, a plain prefix array must be rebuilt in O(n). A **Fenwick tree** or a **segment tree** then gives O(log n) for both reading and changing. It is enough to know the names and when you would need them.

## In the interview: how it sounds

The question is *Count subarrays with the sum k*.

**You:** "Subarray means neighbours. May the numbers be negative?" **Interviewer:** "Yes." *This answer decides everything.*

**You:** "Then a sliding window does not work, because making it longer may lower the sum. The simple way is to start at each position and add up, which is O(n²)."

**You:** "Every subarray sum is the difference of two running totals. If my total is now 12 and k is 5, I need to know how often the total was 7 before. A hash table can tell me that."

**Interviewer:** "What does the table contain at the start?"

**You:** "Zero, once. That is the total before the first element. Without it I would miss subarrays that begin at the front, for example `[5]` with k = 5."

*Then the code, a test with `[1, -1, 0]` and k = 0, and the costs: O(n) time and O(n) memory.*

A frequent follow-up is: "Return the longest one instead of the count." You store the first position in place of the number of times. Another is: "Now the sum must be divisible by k." You store the remainders. If you have understood *what the table remembers and why*, each of these is a change to a single line.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Forgetting the leading 0 or `{0: 1}` | Always start with the empty prefix |
| Storing before looking | Look first, then store |
| Overwriting the first position when you want the longest | Store only if the key is new |
| Using this when the data changes all the time | Fenwick or segment tree |
| Overflow in C++, Java or Go | Use 64-bit totals; Python integers never overflow |

## Exercises

1. Return the length of the longest subarray with the sum `k`, with negative numbers allowed.
2. Given many questions `(a, b)`, return how many vowels a text has between positions a and b.
3. Trains have capacity 50. Given trips `(people, from, to)`, is the train ever too full? People leave before others board.

<details><summary>Solution to exercise 1</summary>

```python
def longest_with_sum(nums, k):
    first, prefix, best = {0: -1}, 0, 0
    for i, x in enumerate(nums):
        prefix += x
        if prefix - k in first:
            best = max(best, i - first[prefix - k])
        first.setdefault(prefix, i)           # keep the earliest position
    return best

print(longest_with_sum([1, -1, 5, -2, 3], 3))
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
from itertools import accumulate

text = "interview questions"
P = [0, *accumulate(ch in "aeiou" for ch in text)]
print([P[b + 1] - P[a] for a, b in [(0, 8), (10, 18)]])
```

Any yes-or-no property becomes 1 or 0, and then it is a sum.
</details>

<details><summary>Solution to exercise 3</summary>

```python
from itertools import accumulate

def too_full(trips, capacity=50):
    change = [0] * (max(t for _, _, t in trips) + 1)
    for people, start, end in trips:
        change[start] += people
        change[end] -= people                 # they leave at `end`, so not end + 1
    return max(accumulate(change)) > capacity

print(too_full([(30, 0, 4), (30, 2, 6)]), too_full([(30, 0, 4), (30, 4, 6)]))
```

</details>

## Problems to practise

```problems
prefix-sums
```

```questions
[B] What is a prefix sum array?
An array in which position i holds the sum of the first i elements. The sum of any range is then the difference of two entries.
[B] What does it cost to build and to use?
O(n) time and memory to build, and O(1) for each range question.
[B] Why does it start with 0?
It stands for the empty prefix, so ranges that begin at the first element need no special case.
[I] How do you count subarrays with the sum k?
Keep a hash table with the number of times each prefix sum has occurred, starting with {0: 1}. At each position add the count of prefix − k, then store the current prefix.
[I] What is a difference array?
The reverse of a prefix sum. You record +x where a range starts and −x after it ends, so each range update is O(1), and one prefix sum at the end gives the values.
[I] When would you use a Fenwick tree instead?
When values change between the questions. It gives O(log n) for both an update and a prefix sum, while a plain prefix array needs O(n) for each update.
[A] How do you find subarrays whose sum is divisible by k?
Two prefixes with the same remainder modulo k differ by a multiple of k. Count prefixes by remainder and add the number of earlier ones in the same group. In languages where % can be negative, correct it first.
[A] How do you find the shortest subarray with a sum of at least k when numbers can be negative?
Use prefix sums with a deque of positions whose prefix values rise. For each new prefix, take positions from the front while the difference is at least k and record the length, then remove positions at the back with a value that is not smaller. That is O(n).
```

```quiz
[
  {"q": "P = [0, 2, 5, 9]. What is the sum of positions 1 to 2?", "options": ["7", "5", "4"], "answer": 0, "why": "P[3] − P[1] = 9 − 2 = 7."},
  {"q": "Why does the table start as {0: 1}?", "options": ["To avoid an error", "For subarrays that start at position 0", "For negative numbers"], "answer": 1, "why": "Their earlier prefix is the empty one, with the sum 0."},
  {"q": "You must add an amount to many ranges and print once. What fits?", "options": ["A prefix sum", "A difference array", "A sliding window"], "answer": 1, "why": "Two changes per range, and one pass at the end."}
]
```
