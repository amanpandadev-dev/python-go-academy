A **heap** always gives you its smallest item (a min-heap) or its largest (a max-heap) in O(1), and adds or removes items in O(log n). It is the standard way to build a **priority queue**: hospital triage, job scheduling, "the top 10 scores", and Dijkstra's shortest-path algorithm. Watch items bubble up and sink down in **Playgrounds → Heap**.

## The problem it solves

In a hospital, not the first in the queue is treated first, but the most urgent one. New patients arrive all the time. If you sorted the whole list after each arrival, you would do far too much: you only ever need to know *who is next*.

A **heap** does exactly this. It is only half tidy: the smallest element is always at the top, and the rest is roughly in order. This laziness makes it fast.

**An analogy.** Think of a company in which everybody earns less than their boss. (In our heap, the *smallest* is at the top, but the idea is the same.) You know at once who is at the top. Whether the person in the third office on the left earns more than somebody in another department, you do not know, and you do not need to. If the boss leaves, a few people move up, and not the whole company is reorganised.

## The heap rule

A binary heap is a complete binary tree where every parent is smaller than (or equal to) its children. It is stored in a plain array, level by level, with no pointers:

- The children of index `i` are at `2*i + 1` and `2*i + 2`.
- The parent of index `i` is at `(i - 1) / 2`, rounded down.

```text
        1              list: [1, 3, 2, 7, 4, 5]
      /   \            index:  0  1  2  3  4  5
     3     2
    / \   /
   7   4 5
```

**Push:** put the new item at the end, then **sift up**: swap it with its parent while it is smaller.
**Pop:** take the root, move the last item to the root, then **sift down**: swap it with its smaller child while it is bigger. Each sift travels at most the height of the tree, log₂(n).

## heapq

The `heapq` module turns a plain list into a min-heap. For a max-heap, push negated values. Tuples compare by their first item, which makes `(priority, task)` a simple priority queue.

```python
import heapq

h = []
for x in [5, 1, 8, 3, 2]:
    heapq.heappush(h, x)          # O(log n)
print(h[0])                       # peek at the smallest: 1
print(heapq.heappop(h))           # remove the smallest: 1
print(heapq.heappop(h))           # 2

nums = [9, 4, 7, 1]
heapq.heapify(nums)               # turn a list into a heap in O(n)
print(heapq.nsmallest(2, [9, 4, 7, 1]), heapq.nlargest(2, [9, 4, 7, 1]))

# Max-heap trick: store negatives
mx = []
for x in [5, 1, 8]:
    heapq.heappush(mx, -x)
print(-mx[0])                     # 8

# Priority queue of (priority, task); smaller number = more urgent
tasks = []
heapq.heappush(tasks, (2, "write report"))
heapq.heappush(tasks, (1, "fix outage"))
print(heapq.heappop(tasks))       # (1, 'fix outage')
```

## Build one yourself

```python
class MinHeap:
    def __init__(self):
        self.a = []

    def push(self, x):
        a = self.a
        a.append(x)
        i = len(a) - 1
        while i > 0 and a[(i - 1) // 2] > a[i]:          # sift up
            p = (i - 1) // 2
            a[i], a[p] = a[p], a[i]
            i = p

    def pop(self):
        a = self.a
        top = a[0]
        last = a.pop()
        if a:
            a[0] = last
            i = 0
            while True:                                   # sift down
                l, r, m = 2 * i + 1, 2 * i + 2, i
                if l < len(a) and a[l] < a[m]: m = l
                if r < len(a) and a[r] < a[m]: m = r
                if m == i:
                    break
                a[i], a[m] = a[m], a[i]
                i = m
        return top

h = MinHeap()
for x in [5, 1, 8, 3, 2]:
    h.push(x)
print([h.pop() for _ in range(5)])    # [1, 2, 3, 5, 8]
```

## Classic problem: the k largest items

Keep a min-heap of size k. Each new item that beats the smallest of your k replaces it: O(n log k).

```python
import heapq

def k_largest(nums, k):
    h = []
    for x in nums:
        heapq.heappush(h, x)
        if len(h) > k:
            heapq.heappop(h)          # drop the smallest
    return sorted(h, reverse=True)

print(k_largest([3, 1, 9, 7, 5, 8], 3))   # [9, 8, 7]
```

## The tree that lies in a list

A heap is a tree, but it needs no nodes and no arrows. It lies in a normal list, and the positions follow a simple rule: the children of place `i` are at `2i + 1` and `2i + 2`.

```python
import heapq

heap = []
for x in [5, 9, 1, 7, 3]:
    heapq.heappush(heap, x)
    print(f"push {x}: {heap}")
while heap:
    x = heapq.heappop(heap)
    print(f"pop  {x}: {heap}")
```

```text
push 5: [5]
push 9: [5, 9]
push 1: [1, 9, 5]
push 7: [1, 7, 5, 9]
push 3: [1, 3, 5, 9, 7]
pop  1: [3, 7, 5, 9]
pop  3: [5, 7, 9]
pop  5: [7, 9]
pop  7: [9]
pop  9: []
```

Look at the lists. They are *not* sorted. Only the first place can be relied on. That is why `heap[1]` is not "the second smallest", and why you must never use `append` or `sort` on a heap in between.

## The largest first, and what comes with it

`heapq` puts the smallest first. For the largest, store negative numbers. Usually, more belongs to an entry than a number. Then use a tuple:

```python
import heapq
from itertools import count

order = count()                      # 0, 1, 2 ... breaks ties
heap = []
def add(priority, job):
    heapq.heappush(heap, (-priority, next(order), job))

add(1, {"name": "newsletter"})
add(9, {"name": "server down"})
add(5, {"name": "invoice"})
add(9, {"name": "database full"})
while heap:
    p, _, job = heapq.heappop(heap)
    print(-p, job["name"])
```

```text
9 server down
9 database full
5 invoice
1 newsletter
```

The counter in the middle has two tasks. If two priorities are the same, the earlier one wins. And Python never has to compare the dictionaries, which would be a `TypeError`. This error often appears only after weeks, when two priorities happen to be equal for the first time. (Since Python 3.14, there are also `heappush_max` and `heappop_max`.)

## The best ten of a million

A classic question. The surprising answer: for the ten *largest*, you need a heap of the ten best so far, with the *smallest* of them at the top. It is the one that has to go when somebody better comes:

```python
import heapq, random

def top_k(stream, k):
    heap = []
    for x in stream:
        if len(heap) < k:
            heapq.heappush(heap, x)
        elif x > heap[0]:                 # better than the weakest of the best?
            heapq.heapreplace(heap, x)
    return sorted(heap, reverse=True)

random.seed(1)
data = [random.randrange(10**6) for _ in range(100_000)]
print(top_k(data, 3) == sorted(data, reverse=True)[:3] == heapq.nlargest(3, data))
```

```text
True
```

Only `k` values are in memory, no matter how long the stream is. It also works with data that comes from a file or the network, which you could not sort as a whole. For daily use, `heapq.nlargest` is enough. Vector databases do the same when they return the five most similar documents.

## What should I take when?

| Task | Take |
| --- | --- |
| Smallest or largest, once | `min`, `max` |
| Everything in order, once | `sorted` |
| The best k of many | `heapq.nlargest`, `nsmallest` |
| Always the next one, while new ones arrive | a heap |

## Real-world use: a scheduler

What must be done next? Sort by *time*, and each job can put itself back into the heap:

```python
import heapq

jobs = [(0, "check stock", 30), (0, "send mails", 20), (5, "backup", 60)]
heapq.heapify(jobs)
while jobs and jobs[0][0] <= 60:
    at, name, every = heapq.heappop(jobs)
    print(f"minute {at:>2}: {name}")
    heapq.heappush(jobs, (at + every, name, every))
```

```text
minute  0: check stock
minute  0: send mails
minute  5: backup
minute 20: send mails
minute 30: check stock
minute 40: send mails
minute 60: check stock
minute 60: send mails
```

`heapify` turns a list into a heap in one go. The event loop of `asyncio` keeps its timers in just this way: at the top is always the one that rings next.

## Common mistakes

- `heapq` only makes min-heaps. Push negated numbers for a max-heap.
- Tuples whose first values tie and whose second values cannot be compared (such as dicts) raise `TypeError`. Add a counter as a tie-breaker: `(priority, count, item)`.
- Expecting the heap list to be fully sorted. Only `h[0]` is guaranteed to be the smallest.

## Exercises

1. Merge k sorted lists into one sorted list with a heap (`heapq.merge` exists; write it yourself).
2. Find the k most frequent words in a text.
3. Keep a running median of a stream of numbers with two heaps.
4. Write heap sort: heapify, then pop every item.

<details><summary>Solution to exercise 1</summary>

```python
import heapq

def merge(lists):
    heap = [(lst[0], i, 0) for i, lst in enumerate(lists) if lst]
    heapq.heapify(heap)
    out = []
    while heap:
        value, i, pos = heapq.heappop(heap)
        out.append(value)
        if pos + 1 < len(lists[i]):
            heapq.heappush(heap, (lists[i][pos + 1], i, pos + 1))
    return out

print(merge([[1, 5, 9], [2, 3], [], [4, 10]]))
```

```text
[1, 2, 3, 4, 5, 9, 10]
```

The heap holds only one element per list, so files that are much larger than the memory can be merged too.

</details>

<details><summary>Solution to exercise 2</summary>

```python
import heapq
from collections import Counter

text = "tea rice tea oil rice tea milk"
count = Counter(text.split())
print(heapq.nlargest(2, count.items(), key=lambda p: p[1]))
```

```text
[('tea', 3), ('rice', 2)]
```

`Counter.most_common(2)` does the same, and uses `heapq` inside.

</details>

<details><summary>Solution to exercise 3</summary>

```python
import heapq

class Median:
    def __init__(self):
        self.low, self.high = [], []        # low: the smaller half, stored negative

    def add(self, x):
        heapq.heappush(self.low, -x)
        heapq.heappush(self.high, -heapq.heappop(self.low))
        if len(self.high) > len(self.low):
            heapq.heappush(self.low, -heapq.heappop(self.high))

    def value(self):
        if len(self.low) > len(self.high):
            return -self.low[0]
        return (-self.low[0] + self.high[0]) / 2

m = Median()
for x in [5, 2, 9, 1]:
    m.add(x)
    print(x, "->", m.value())
```

```text
5 -> 5
2 -> 3.5
9 -> 5
1 -> 3.5
```

The top of each heap touches the middle: the largest of the small ones, and the smallest of the large ones.

</details>

<details><summary>Solution to exercise 4</summary>

```python
import heapq

def heap_sort(items):
    heap = list(items)
    heapq.heapify(heap)
    return [heapq.heappop(heap) for _ in range(len(heap))]

print(heap_sort([5, 2, 9, 1]))
```

```text
[1, 2, 5, 9]
```

</details>

```questions
[B] What is always true in a min-heap?
Every element is smaller than or equal to its children. So the smallest one is at the top.
[B] What do push and pop cost?
O(log n) each, because the element moves at most through one path of the tree. Looking at the smallest is O(1).
[B] Is a heap sorted?
No. Only the first element is certain. To get a sorted order, you have to pop one after the other.
[I] How do you get a max-heap in Python?
Store negated numbers, or tuples with a negated priority. Python 3.14 and later also offer functions such as `heappush_max`.
[I] Why do heap entries often contain a counter?
It decides between entries of the same priority, keeps the order of arrival, and prevents Python from comparing the payload.
[I] How do you find the k largest elements of a stream?
Keep a min-heap of size k. Replace its top whenever a larger value comes. This needs O(n log k) time and O(k) memory.
[I] Why is heapify O(n) rather than O(n log n)?
It sifts down from the last parent backwards. Most nodes are near the bottom and sift only a step or two; only a few near the top travel far. The total work adds up to a constant times n.
[A] How do you change the priority of an entry in heapq?
There is no direct way. Usually you push a new entry and mark the old one as invalid, so that it is skipped when it is popped.
```

```quiz
[
  {"q": "In a min-heap stored in a list, where is the smallest item?", "options": ["At index 0", "At the last index", "Anywhere"], "answer": 0, "why": "The root, index 0, is always the minimum."},
  {"q": "What are the children of index 3 in a list-based heap?", "options": ["4 and 5", "6 and 7", "7 and 8"], "answer": 2, "why": "2*3+1 = 7 and 2*3+2 = 8."},
  {"q": "How do you make a max-heap with Python's heapq?", "options": ["heapq.maxheap()", "Push negated values", "Sort the list in reverse"], "answer": 1, "why": "heapq only provides min-heaps, so store -x and negate when you pop."}
]
```
