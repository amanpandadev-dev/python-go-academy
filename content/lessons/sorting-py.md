Sorting puts items in order, and it makes many other problems easy: binary search, finding duplicates, merging, scheduling. In real code you call the built-in sort. In interviews you must know how the main algorithms work and what they cost. Watch them run in **Playgrounds → Sorting and binary search**.

| Algorithm | Best | Average | Worst | Extra space | Stable |
| --- | --- | --- | --- | --- | --- |
| Bubble sort | O(n) | O(n²) | O(n²) | O(1) | Yes |
| Selection sort | O(n²) | O(n²) | O(n²) | O(1) | No |
| Insertion sort | O(n) | O(n²) | O(n²) | O(1) | Yes |
| Merge sort | O(n log n) | O(n log n) | O(n log n) | O(n) | Yes |
| Quick sort | O(n log n) | O(n log n) | O(n²) | O(log n) | No |
| Heap sort | O(n log n) | O(n log n) | O(n log n) | O(1) | No |
| Counting sort | O(n + k) | O(n + k) | O(n + k) | O(k) | Yes |

**Stable** means equal items keep their original order, which matters when you sort by one field after another.

- **Insertion sort** is fast on small or nearly sorted data, so real libraries use it for short runs.
- **Merge sort** splits in half, sorts each half, and merges: always O(n log n), but needs O(n) extra memory.
- **Quick sort** picks a pivot, puts smaller items left and larger right, and recurses. Fast in practice; a bad pivot gives O(n²).
- **Counting sort** beats O(n log n) when values are small integers in a known range k.

## The problem it solves

A list of prices, from cheap to expensive. The newest message at the top. The five best hits. Order is what people want to see, and it also makes many other tasks easier: duplicates lie next to each other, the middle is the median, and searching becomes lightning fast.

**An analogy.** How do you sort the cards in your hand? You probably take one after the other, and push it into the right place. That is *insertion sort*. With 7 cards, it is perfect. With 700 exam papers, you would do something else. You would make small piles, sort each one, and then lay two sorted piles together, always taking the smaller of the two top sheets. That is *merge sort*.

In daily work, you will use `sorted`. You learn the algorithms because their ideas, *divide* and *merge*, are everywhere.

## The built-in sort

Python's `sorted()` and `list.sort()` use **Timsort** (a merge and insertion sort hybrid): O(n log n), stable, and very fast on partly sorted data.

```python
students = [("Ria", 88), ("Om", 92), ("Al", 88)]
print(sorted(students, key=lambda s: s[1], reverse=True))   # by score, high first
print(sorted(students, key=lambda s: (-s[1], s[0])))         # score desc, then name
words = ["banana", "Apple", "cherry"]
print(sorted(words, key=str.lower))
```

## Writing them yourself

```python
def insertion_sort(a):
    for i in range(1, len(a)):
        key, j = a[i], i - 1
        while j >= 0 and a[j] > key:
            a[j + 1] = a[j]               # shift right
            j -= 1
        a[j + 1] = key
    return a

def merge_sort(a):
    if len(a) <= 1:
        return a
    mid = len(a) // 2
    left, right = merge_sort(a[:mid]), merge_sort(a[mid:])
    out, i, j = [], 0, 0
    while i < len(left) and j < len(right):
        if left[i] <= right[j]:           # <= keeps it stable
            out.append(left[i]); i += 1
        else:
            out.append(right[j]); j += 1
    return out + left[i:] + right[j:]

def quick_sort(a, lo=0, hi=None):
    if hi is None:
        hi = len(a) - 1
    if lo < hi:
        pivot, i = a[hi], lo
        for j in range(lo, hi):
            if a[j] < pivot:
                a[i], a[j] = a[j], a[i]
                i += 1
        a[i], a[hi] = a[hi], a[i]          # pivot into its final place
        quick_sort(a, lo, i - 1)
        quick_sort(a, i + 1, hi)
    return a

def counting_sort(a, max_value):
    counts = [0] * (max_value + 1)
    for x in a:
        counts[x] += 1
    return [v for v, c in enumerate(counts) for _ in range(c)]

data = [38, 27, 43, 3, 9, 82, 10]
print(insertion_sort(data[:]), merge_sort(data), quick_sort(data[:]), counting_sort(data, 82))
```

## Sorting by anything: the key

`sorted` can do more than most people use. The `key` is a function that says *what* to look at:

```python
people = [("Asha", 30, "Pune"), ("ravi", 25, "Agra"), ("Meera", 30, "Agra")]

print(sorted(people, key=lambda p: p[1]))
print([p[0] for p in sorted(people, key=lambda p: p[0].lower())])
print([p[0] for p in sorted(people, key=lambda p: (-p[1], p[0]))])
```

```text
[('ravi', 25, 'Agra'), ('Asha', 30, 'Pune'), ('Meera', 30, 'Agra')]
['Asha', 'Meera', 'ravi']
['Asha', 'Meera', 'ravi']
```

The last line sorts by age, the oldest first, and by name if the age is the same. A tuple is compared from the left to the right, just like words in a dictionary. The minus sign turns the order around, but only for numbers.

## Stable, and what you can do with it

Python's sort is **stable**: what is equal keeps its old order. So you can sort in several steps, with the *least* important rule first:

```python
rows = [("Pune", 3), ("Agra", 1), ("Pune", 1), ("Agra", 2)]
rows.sort(key=lambda r: r[1], reverse=True)    # 2nd rule: large numbers first
rows.sort(key=lambda r: r[0])                  # 1st rule: city
print(rows)
```

```text
[('Agra', 2), ('Agra', 1), ('Pune', 3), ('Pune', 1)]
```

This is the way out when you want to sort texts backwards in one column and forwards in the other, where the trick with the minus sign does not work.

Two traps from daily life:

```python
print(sorted(["10", "9", "2"]), sorted(["10", "9", "2"], key=int))
data = [3, None, 1]
print(sorted(data, key=lambda x: (x is None, x or 0)))      # None at the end
print(sorted(data))
```
```text
['10', '2', '9'] ['2', '9', '10']
[1, 3, None]
TypeError: '<' not supported between instances of 'NoneType' and 'int'
```

## Merging: the best part of merge sort

Two sorted lists become one, in a single pass. You will need this step far more often than the whole algorithm:

```python
def merge(a, b):
    out, i, j = [], 0, 0
    while i < len(a) and j < len(b):
        if a[i] <= b[j]:                 # <= keeps the sort stable
            out.append(a[i]); i += 1
        else:
            out.append(b[j]); j += 1
    return out + a[i:] + b[j:]

def merge_sort(items, depth=0):
    if len(items) < 2:
        return items
    mid = len(items) // 2
    left, right = merge_sort(items[:mid], depth + 1), merge_sort(items[mid:], depth + 1)
    result = merge(left, right)
    print("  " * depth + f"{left} + {right} -> {result}")
    return result

merge_sort([5, 2, 9, 1, 7])
```

```text
  [5] + [2] -> [2, 5]
    [1] + [7] -> [1, 7]
  [9] + [1, 7] -> [1, 7, 9]
[2, 5] + [1, 7, 9] -> [1, 2, 5, 7, 9]
```

Halving gives log n levels, and on each level every element is touched once. That gives O(n log n). In a famous proof, it is shown that no algorithm that only *compares* can do better.

## Without comparing, it is faster

If you know something about the data, you do not have to compare. Marks lie between 0 and 100. So count how often each one occurs:

```python
import random

def counting_sort(nums, top):
    count = [0] * (top + 1)
    for n in nums:
        count[n] += 1
    return [value for value, times in enumerate(count) for _ in range(times)]

random.seed(1)
marks = [random.randint(0, 100) for _ in range(10_000)]
print(counting_sort(marks, 100) == sorted(marks))
```

```text
True
```

That is O(n + 101). It only works for whole numbers in a small range. For numbers up to a billion, the list of counters would be far too long.

## Which one when?

| Situation | Take |
| --- | --- |
| Nearly always | `sorted` / `list.sort` |
| Only the best k | `heapq.nlargest` |
| Always sorted, with new ones coming in | `bisect.insort`, for large amounts `sortedcontainers` |
| Larger than the memory | Sort parts on the disk, then `heapq.merge` |
| Numbers in arrays | `numpy.sort`, `argsort` |

## Real-world use: joining two rankings

A search system asks two methods: one for keywords, one for meaning. Their scores cannot be compared with each other. The *places*, however, can. **Reciprocal rank fusion** gives points for the place, and sorts by the sum:

```python
def fuse(*rankings, k=60):
    points = {}
    for ranking in rankings:
        for place, doc in enumerate(ranking, 1):
            points[doc] = points.get(doc, 0) + 1 / (k + place)
    return sorted(points, key=points.get, reverse=True)

keywords = ["d3", "d1", "d7"]
meaning = ["d1", "d5", "d3"]
print(fuse(keywords, meaning))
```

```text
['d1', 'd3', 'd5', 'd7']
```

`d1` wins, because it is near the top in both lists. This tiny function is part of nearly every hybrid search, also in large databases.

## Common mistakes

- Writing your own sort in production code. Use the built-in one.
- Assuming a sort is stable when sorting by several fields in turn.
- Quick sort on already sorted data with "last element" pivots: O(n²). Real libraries choose pivots more carefully.

## Exercises

1. Implement selection sort and count its swaps.
2. Sort a list of intervals by start time and merge the overlapping ones.
3. Sort an array of 0s, 1s and 2s in one pass (the Dutch national flag problem).
4. Find the k-th smallest element with quick select in average O(n).

<details><summary>Solution to exercise 1</summary>

```python
def selection_sort(items):
    items, swaps = list(items), 0
    for i in range(len(items)):
        low = min(range(i, len(items)), key=items.__getitem__)
        if low != i:
            items[i], items[low] = items[low], items[i]
            swaps += 1
    return items, swaps

print(selection_sort([5, 2, 9, 1, 7]))
```

```text
([1, 2, 5, 7, 9], 3)
```

It needs O(n²) comparisons, but never more than n-1 swaps.

</details>

<details><summary>Solution to exercise 2</summary>

```python
def merge_intervals(intervals):
    out = []
    for start, end in sorted(intervals):
        if out and start <= out[-1][1]:
            out[-1][1] = max(out[-1][1], end)
        else:
            out.append([start, end])
    return out

print(merge_intervals([[8, 10], [1, 3], [2, 6], [15, 18]]))
```

```text
[[1, 6], [8, 10], [15, 18]]
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
def sort_colours(a):
    low, i, high = 0, 0, len(a) - 1
    while i <= high:
        if a[i] == 0:
            a[low], a[i] = a[i], a[low]
            low += 1; i += 1
        elif a[i] == 2:
            a[high], a[i] = a[i], a[high]
            high -= 1                     # do not move i: the new value is unknown
        else:
            i += 1
    return a

print(sort_colours([2, 0, 2, 1, 1, 0]))
```

```text
[0, 0, 1, 1, 2, 2]
```

</details>

<details><summary>Solution to exercise 4</summary>

```python
import random

def kth_smallest(items, k):
    pivot = random.choice(items)
    small = [x for x in items if x < pivot]
    equal = items.count(pivot)
    if k <= len(small):
        return kth_smallest(small, k)
    if k <= len(small) + equal:
        return pivot
    return kth_smallest([x for x in items if x > pivot], k - len(small) - equal)

print(kth_smallest([7, 1, 5, 3, 9], 2), kth_smallest([7, 1, 5, 3, 9], 5))
```

```text
3 9
```

As in quick sort, you divide by a pivot. But you follow only *one* of the two parts: n + n/2 + n/4 + ... is about 2n.

</details>

```questions
[B] What is the difference between list.sort and sorted?
`sort` changes the list itself and returns None. `sorted` returns a new list and accepts everything you can loop over.
[B] What does the key parameter do?
It is a function that is called once per element. The results are compared instead of the elements.
[I] What does stable sorting mean, and why does it help?
Equal elements keep their order. So you can sort by several criteria one after the other, beginning with the least important.
[I] How do you sort by one field downwards and by another one upwards?
With a tuple and a minus sign for numbers, `key=lambda x: (-x.age, x.name)`. For texts, sort twice and use the stability.
[I] What is the worst case of quick sort, and how do you avoid it?
O(n²), if the pivot is always the smallest or largest, for example the first element of a sorted list. Choose it at random.
[I] When is counting sort better than a comparison sort?
With whole numbers in a small known range. It needs O(n + range) time.
[I] Merge sort or quick sort?
Merge sort guarantees O(n log n) and is stable but needs O(n) extra space; it suits linked lists and external sorting. Quick sort is in-place and usually faster thanks to cache-friendly access, but has an O(n²) worst case unless the pivot is chosen well.
[I] Can comparison sorting beat O(n log n)?
No: any comparison-based sort needs Ω(n log n) comparisons in the worst case. Counting sort and radix sort go faster by not comparing, which only works for keys like small integers.
[A] What is Timsort?
Python's sorting algorithm. It finds parts that are already sorted, extends short ones with insertion sort, and merges them. Nearly sorted data takes almost linear time.
```

```quiz
[
  {"q": "Which algorithm does Python's sorted() use?", "options": ["Quick sort", "Timsort", "Bubble sort"], "answer": 1, "why": "Timsort is a stable merge/insertion hybrid."},
  {"q": "How do you sort by score descending, then name ascending?", "options": ["key=lambda s: (-s[1], s[0])", "key=lambda s: (s[1], s[0]), reverse=True", "Two calls to reverse()"], "answer": 0, "why": "Negating the number flips its order while names stay ascending."},
  {"q": "What does list.sort() return?", "options": ["The sorted list", "None", "A copy"], "answer": 1, "why": "It sorts in place."}
]
```
