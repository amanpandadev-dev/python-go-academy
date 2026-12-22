A heap keeps the smallest element ready at any time, while others come and go. When you need "the best one so far" again and again, or only the top few out of many, a heap beats sorting.

## The problem it solves

A hospital's emergency room does not treat people in order of arrival, and it does not sort the whole waiting room each time somebody comes in. It only needs to know **who is next**. Sorting answers far more than was asked.

**An analogy.** Think of a knockout tournament. The winner is known at the top, although nobody has ranked the players in places 5 to 32. If the winner leaves, only the matches along one path must be played again. A heap is that tournament. Finding the best costs nothing, and repairing after a removal takes only as many steps as there are rounds: log n.

## How to spot it

- "The **k** largest, smallest, closest, most frequent"
- Data that **keeps arriving**, with questions in between
- **Merging** several sorted lists
- Repeatedly take the smallest, do something, and put something back
- "**Median**" of a stream

## Python's heapq in one minute

A heap is a normal list in which each parent is not larger than its children. `heapq` offers a **min-heap** only.

```python
import heapq

h = [5, 1, 8, 3]
heapq.heapify(h)                              # O(n), changes the list itself
heapq.heappush(h, 2)                          # O(log n)
print("smallest:", h[0], "  removed:", heapq.heappop(h), "  then:", h[0])
print("the list is not sorted:", h)

max_heap = [-x for x in (5, 1, 8, 3)]         # for the largest, store negative numbers
heapq.heapify(max_heap)
print("largest:", -max_heap[0])

tasks = []
for number, (priority, name) in enumerate([(2, "email"), (1, "fix bug"), (1, "call")]):
    heapq.heappush(tasks, (priority, number, name))   # the number breaks ties by arrival
print([heapq.heappop(tasks)[2] for _ in range(3)])
```

```text
smallest: 1   removed: 1   then: 2
the list is not sorted: [2, 3, 8, 5]
largest: 8
['fix bug', 'call', 'email']
```

The tie-breaking number matters. Without it, Python compares the third part when priorities are equal, and that raises an error for objects that cannot be compared.

## Pattern 1: top k

For the k **largest** elements, keep a **min**-heap of size k. That sounds the wrong way round, so think it through. The heap holds the best k so far. The smallest of them is the weakest member, the one that a newcomer has to beat. A min-heap keeps exactly that one on top.

```python
import heapq

def k_largest(stream, k):
    club = []                                 # at most k members, the weakest on top
    for x in stream:
        if len(club) < k:
            heapq.heappush(club, x)
        elif x > club[0]:
            out = heapq.heapreplace(club, x)  # pop the weakest and push x in one step
            print(f"{x} replaces {out}")
    return sorted(club, reverse=True)

print(k_largest([4, 9, 2, 7, 5, 10], 3))
```

```text
7 replaces 2
5 replaces 4
10 replaces 5
[10, 9, 7]
```

Time O(n log k), memory O(k). For the 10 largest of a billion numbers, you store 10 numbers. Sorting would need all of them in memory.

| Method | Time | Memory | Use it when |
| --- | --- | --- | --- |
| Sort | O(n log n) | O(n) | k is close to n, or the data is small |
| Heap of size k | O(n log k) | O(k) | k is small, or it is a stream |
| Quickselect | O(n) on average | O(1) | All data is in memory and order inside the top k does not matter |

In everyday Python, use `heapq.nlargest(k, items, key=...)`.

## Pattern 2: merge k sorted lists

The next smallest value must be at the front of one of the lists. Keep one entry per list in the heap:

```python
import heapq

def merge(lists):
    heap = [(lst[0], i, 0) for i, lst in enumerate(lists) if lst]
    heapq.heapify(heap)
    while heap:
        value, i, pos = heapq.heappop(heap)
        yield value
        if pos + 1 < len(lists[i]):
            heapq.heappush(heap, (lists[i][pos + 1], i, pos + 1))

print(list(merge([[1, 5, 9], [2, 3], [], [4, 8]])))
```

```text
[1, 2, 3, 4, 5, 8, 9]
```

The heap never holds more than k entries, so n values cost O(n log k). A more hidden case is "the k-th smallest value in a grid with sorted rows". Each row is a sorted list, so it is the same problem.

## Pattern 3: two heaps

For the median you need the middle, and one heap only shows an end. Use two and let them meet there. `low` holds the smaller half with its **largest** on top. `high` holds the larger half with its **smallest** on top.

```python
import heapq

low, high = [], []                            # low stores negative numbers (max-heap)

def add(x):
    heapq.heappush(low, -x)
    heapq.heappush(high, -heapq.heappop(low)) # the largest of the lower half moves up
    if len(high) > len(low):
        heapq.heappush(low, -heapq.heappop(high))

def median():
    return -low[0] if len(low) > len(high) else (high[0] - low[0]) / 2

for x in (5, 15, 1, 3):
    add(x)
    print(f"added {x:2}  low={sorted(-v for v in low)}  high={sorted(high)}  median={median()}")
```

```text
added  5  low=[5]  high=[]  median=5
added 15  low=[5]  high=[15]  median=10.0
added  1  low=[1, 5]  high=[15]  median=5
added  3  low=[1, 3]  high=[5, 15]  median=4.0
```

Passing every number through `low` first looks like extra work, but it removes all special cases. Whatever x is, the right element ends up in `high`.

## Pattern 4: take the smallest, put something back

Many simulations and greedy algorithms have this loop: remove the best item, use it, and perhaps add new ones. Dijkstra's algorithm, joining ropes, task schedulers and event simulations all look like this:

```python
import heapq

def finish_time(jobs, machines):              # each job goes to the machine that is free first
    free_at = [0] * machines                  # already a valid heap: all values are equal
    for duration in jobs:
        start = heapq.heappop(free_at)
        heapq.heappush(free_at, start + duration)
    return max(free_at)

print(finish_time([5, 3, 8, 2, 4], 2))
```

```text
11
```

## Deleting something in the middle

A heap cannot find or remove an arbitrary element quickly. The usual solution is **lazy deletion**. Leave the old entry where it is, note that it is no longer valid, and skip it when it reaches the top. Dijkstra's `if node in done: continue` is an example of it.

## How it works inside

The heap is a complete binary tree stored in a list. The children of position `i` are at `2i + 1` and `2i + 2`, so no links are needed. A push adds the element at the end and lets it rise while it is smaller than its parent. A pop moves the last element to the top and lets it sink. Both follow a single path, which has about log₂ n steps: 20 for a million elements.

Why is `heapify` O(n) and not O(n log n)? Because most nodes are near the bottom and have only a short way to sink. Half of them are leaves and do not move at all.

## In the interview: how it sounds

The question is *Top k frequent elements*.

**You:** "Is the order among the k results important? And how are ties handled?"

**You:** "First I count with a hash table, O(n). Then I need the k largest counts. Sorting all different values is O(m log m) for m values. With a heap of size k it is O(m log k), which is better when k is small."

**Interviewer:** "Can you do it in O(n)?"

**You:** "Yes. A count is at most n, so I can use the count as a position: bucket c holds the values that occur c times. I read the buckets from the top until I have k."

**Interviewer:** "And if the data does not fit into memory?"

**You:** "Then I split the values by hash over several machines, count on each, take the top k of each, and merge. This is exact, because all copies of one value go to the same machine."

There were three solutions, and each has a situation in which it is the right one. That comparison is the answer the interviewer is looking for.

## A real use

Task queues such as Celery's scheduler and Python's own `asyncio` keep timers in a heap, so the next one to fire is always on top. Databases use heaps for `ORDER BY ... LIMIT 10`: they do not sort the table but keep the best ten rows. Search engines and vector databases merge the top results of many shards with pattern 2. In language model decoding, beam search keeps the k best partial sentences at each step.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| A max-heap for the k largest | A min-heap of size k: the weakest is on top |
| Expecting the list to be sorted | Only position 0 is guaranteed |
| Forgetting to negate again when reading | Wrap it in a small class or function |
| Comparing objects at equal priority | Add a running number as the second part |
| Changing an entry inside the heap | Push a new one and skip the old one later |

## Exercises

1. Repeatedly take the two heaviest stones. If they differ, the difference goes back. What is left at the end?
2. Sort a list in which each element is at most `k` places away from its sorted position, in O(n log k).
3. Can you find the *smallest* element of a max-heap quickly?

<details><summary>Solution to exercise 1</summary>

```python
import heapq

def last_stone(stones):
    heap = [-s for s in stones]
    heapq.heapify(heap)
    while len(heap) > 1:
        a, b = -heapq.heappop(heap), -heapq.heappop(heap)
        if a != b:
            heapq.heappush(heap, -(a - b))
    return -heap[0] if heap else 0

print(last_stone([2, 7, 4, 1, 8, 1]), last_stone([3, 3]))
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
import heapq

def sort_nearly(nums, k):
    heap, out = nums[:k + 1], []
    heapq.heapify(heap)
    for x in nums[k + 1:]:
        out.append(heapq.heapreplace(heap, x))
    return out + sorted(heap)

print(sort_nearly([2, 6, 3, 12, 56, 8], 3))
```

The smallest value must be among the first k + 1 elements, so a heap of that size is enough.
</details>

<details><summary>Solution to exercise 3</summary>

No. It is one of the leaves, and half of all elements are leaves, so you must check about n/2 of them. If you need both ends, use two heaps with lazy deletion, or a balanced tree.
</details>

## Problems to practise

```problems
heap-patterns
```

```questions
[B] What does a heap guarantee?
That the smallest element (or the largest, in a max-heap) is at the top. The rest is only partly ordered.
[B] What do push, pop and peek cost?
Push and pop take O(log n) and reading the top takes O(1). Building a heap from a list takes O(n).
[B] How do you get a max-heap in Python?
Store negative numbers in heapq and negate them again when you read. For objects, use a tuple with a negative priority.
[I] Why use a min-heap for the k largest elements?
It holds the best k so far with the weakest on top. A new element only has to be compared with that one, which gives O(n log k) time and O(k) memory.
[I] How do you keep the median of a stream?
A max-heap for the lower half and a min-heap for the upper half, with sizes that differ by at most one. The median is at the tops. Adding takes O(log n).
[I] Compare a heap, sorting and quickselect for the k-th largest.
Sorting is O(n log n) and simple. A heap of size k is O(n log k) and works on streams. Quickselect is O(n) on average but O(n²) in the worst case and needs all data in memory.
[A] Why is building a heap O(n)?
Sinking a node costs at most its height. There are n/2 leaves with height 0, n/4 nodes with height 1 and so on, so the sum n × (1/4 + 2/8 + 3/16 + ...) is bounded by n.
[A] How would you keep the median of only the last k numbers?
Use two heaps with lazy deletion: count the numbers that should be gone and drop them when they reach a top, and keep track of the real sizes of both halves. That is O(log n) amortised. A sorted list with bisect takes O(k) per step and is often fast enough for small k.
```

```quiz
[
  {"q": "For the 5 smallest values, which heap of size 5 do you keep?", "options": ["A min-heap", "A max-heap", "Either"], "answer": 1, "why": "The largest of the five is the weakest and must be on top."},
  {"q": "h is a heap. Which statement is always true?", "options": ["h is sorted", "h[0] is the minimum", "h[-1] is the maximum"], "answer": 1, "why": "Only the top is guaranteed."},
  {"q": "What does merging k sorted lists with n values in total cost?", "options": ["O(n log k)", "O(nk)", "O(n log n)"], "answer": 0, "why": "The heap holds only one entry per list."}
]
```
