An ordered collection is the workhorse of every program: a list of scores, names or tasks that you can index, grow, shrink, search and sort.

## The problem it solves

One variable for one student is fine. For 500, you do not want `student1`, `student2` and so on. You want *one* name for the whole row, and a number for the place. In Python, this is a **list**. It keeps the order, grows as needed, and may contain anything.

**An analogy.** A list is like a train. The carriages have numbers, beginning with 0. Adding one at the end is quick: hook it on, done. If you want to insert one at the *front*, all the others have to move back by one place. And if two people have a ticket for the same train, they travel in the *same* train. If one of them paints a carriage red, the other one sees it red too.

This last picture explains most of the surprises with lists.

## Creating and reading

A Python **list** grows and shrinks as you need, and can hold values of any type. Indexing works like strings, including negative indexes.

```python
nums = [5, 2, 8]
mixed = [1, "two", 3.0]       # allowed in Python
empty = []
print(nums[0], nums[-1], len(nums), mixed, empty)
```

## Adding and removing

```python
nums = [5, 2, 8]
nums.append(1)          # add at the end          O(1)
nums.insert(0, 9)       # add at a position       O(n)
nums.extend([4, 4])     # add many
last = nums.pop()       # remove from the end     O(1)
first = nums.pop(0)     # remove from the front   O(n)
nums.remove(8)          # remove first 8 by value O(n)
print(nums, last, first)
```

## Slicing makes a copy

A slice `[start:end:step]` creates a **new** list, so changing it leaves the original alone. Assigning `b = a`, on the other hand, does not copy at all.

```python
a = [0, 1, 2, 3, 4, 5]
print(a[1:4], a[:2], a[3:], a[::2], a[::-1])
b = a[1:4]
b[0] = 99
print(a)          # unchanged: a Python slice is a COPY
```

> Open "Names point to objects" in the Code Lab and press Debug to see two names pointing at one list.

## Searching and sorting

`sorted()` returns a new sorted list; `.sort()` sorts in place and returns `None`. Both accept `key=` and `reverse=True`.

```python
nums = [5, 2, 8, 2]
print(8 in nums, nums.index(2), nums.count(2))
print(sorted(nums), nums)          # sorted() returns a new list
nums.sort(reverse=True)            # sort() changes the list
print(nums, min(nums), max(nums), sum(nums))
words = ["kiwi", "fig", "banana"]
words.sort(key=len)                # sort by a key
print(words)
```

## List comprehensions

A comprehension builds a list in one readable line: `[expression for item in iterable if condition]`.

```python
squares = [n * n for n in range(6)]
evens = [n for n in range(10) if n % 2 == 0]
grid = [[0] * 3 for _ in range(2)]      # a 2 x 3 grid of zeros
print(squares, evens, grid)
```

## How a list works inside

A list is an array of references with spare room at the end. `append` writes into the spare room; when it runs out, Python allocates a bigger array and copies. That is why `append` is O(1) on average, while inserting at the front must shift every item.

| Operation | Cost |
| --- | --- |
| Read or write by index | O(1) |
| `append`, `pop()` from the end | O(1) amortised |
| `insert(0, x)`, `pop(0)`, `remove(x)` | O(n) |
| `x in list`, `index(x)` | O(n) |
| Slice of length k | O(k) |
| Sort | O(n log n) |

## Two names, one list

```python
a = [1, 2, 3]
b = a                # a second ticket, not a second train
b.append(4)
print(a)

c = a.copy()         # a real copy, a[:] does the same
c.append(5)
print(a, c)

table = [[0] * 3] * 2          # the same row twice
table[0][0] = 9
print(table)
table = [[0] * 3 for _ in range(2)]   # two rows
table[0][0] = 9
print(table)
```

```text
[1, 2, 3, 4]
[1, 2, 3, 4] [1, 2, 3, 4, 5]
[[9, 0, 0], [9, 0, 0]]
[[9, 0, 0], [0, 0, 0]]
```

`=` never copies. The table is the famous version of this mistake: `* 2` repeats the *reference* to one row. With a comprehension, each row is created anew.

## Methods that change, functions that return

```python
nums = [3, 1, 2]
result = nums.sort()       # sorts in place and returns None
print(result, nums)

nums = [3, 1, 2]
print(sorted(nums), nums)  # a new list, the original stays
```

```text
None [1, 2, 3]
[1, 2, 3] [3, 1, 2]
```

`append`, `sort`, `reverse`, `insert` and `remove` change the list and return `None`. So `nums = nums.sort()` destroys your list. `sorted` and `reversed` leave it alone. Decide each time whether somebody else still needs the old order.

## Do not remove while you walk

```python
nums = [2, 4, 6, 7]
for n in nums:
    if n % 2 == 0:
        nums.remove(n)
print(nums, "<- the 4 has been skipped")

nums = [2, 4, 6, 7]
print([n for n in nums if n % 2 != 0])
```

```text
[4, 7] <- the 4 has been skipped
[7]
```

When the 2 is removed, all the others move forward. The loop goes to place 1, where the 6 is now, and the 4 has slipped through. Build a new list with what you want to *keep*.

## What costs how much?

```python
from timeit import timeit

setup = "nums = list(range(100_000))"
end = timeit("nums.append(1); nums.pop()", setup, number=2000)
front = timeit("nums.insert(0, 1); nums.pop(0)", setup, number=2000)
search = timeit("99_999 in nums", setup, number=200) / 200
in_set = timeit("99_999 in s", "s = set(range(100_000))", number=2000) / 2000

print("front is more than 20 times slower than the end:", front > 20 * end)
print("searching is more than 100 times slower than in a set:", search > 100 * in_set)
```

```text
front is more than 20 times slower than the end: True
searching is more than 100 times slower than in a set: True
```

At the end, a list is fast. At the front, everything has to move: take a `deque` there. And `x in list` looks at one element after the other: if you ask often, turn the list into a `set` once.

## Comprehensions, and when to stop

A comprehension reads from the inside: *what* do I want, *from where*, and *under which condition*?

```python
orders = [{"item": "tea", "n": 2, "paid": True}, {"item": "rice", "n": 1, "paid": False}]
print([o["item"].upper() for o in orders if o["paid"]])
print(sum(o["n"] for o in orders))          # no brackets: no list in between
print(any(not o["paid"] for o in orders), all(o["n"] > 0 for o in orders))
```

```text
['TEA']
3
True True
```

As soon as you need two conditions and two loops, write a normal `for`. A comprehension that nobody can read in one go saves nothing.

## Real-world use: in batches

Many services accept at most 100 texts per call, for example when you create embeddings. So a long list has to be cut into pieces:

```python
from itertools import batched

texts = [f"text {i}" for i in range(7)]
for batch in batched(texts, 3):
    print(len(batch), batch[0], "...")

size = 3                                      # the same without a helper
print([len(texts[i:i + size]) for i in range(0, len(texts), size)])
```

```text
3 text 0 ...
3 text 3 ...
1 text 6 ...
[3, 3, 1]
```

Slices never complain when they reach beyond the end. `texts[6:9]` simply gives the one that is left. That makes this pattern so short.

## Common mistakes

- `grid = [[0] * 3] * 2` makes two references to the SAME row. Use `[[0] * 3 for _ in range(2)]`.
- `b = a` does not copy. Use `a.copy()`, `list(a)` or `a[:]`; `copy.deepcopy` for nested lists.
- `nums = nums.sort()` sets `nums` to `None`.
- Removing items while looping over the same list skips items.

## Exercises

1. Remove duplicates from a list while keeping the original order.
2. Rotate a list to the right by k places.
3. Merge two sorted lists into one sorted list without calling sort.
4. Find the second largest number in one pass.
5. Flatten `[[1, 2], [3], [4, 5]]` with a comprehension.

<details><summary>Solution to exercise 1</summary>

```python
def unique(items):
    seen, out = set(), []
    for x in items:
        if x not in seen:
            seen.add(x)
            out.append(x)
    return out

print(unique([3, 1, 3, 2, 1]), list(dict.fromkeys([3, 1, 3, 2, 1])))
```

```text
[3, 1, 2] [3, 1, 2]
```

The second way is a well-known shortcut: a dictionary has unique keys and keeps their order.

</details>

<details><summary>Solution to exercise 2</summary>

```python
def rotate(nums, k):
    if not nums:
        return []
    k %= len(nums)
    return nums[-k:] + nums[:-k] if k else nums[:]

print(rotate([1, 2, 3, 4, 5], 2), rotate([1, 2, 3], 7), rotate([1, 2], 0))
```

```text
[4, 5, 1, 2, 3] [3, 1, 2] [1, 2]
```

`k = 0` needs its own case, because `nums[-0:]` is the whole list.

</details>

<details><summary>Solution to exercise 3</summary>

```python
def merge(a, b):
    out, i, j = [], 0, 0
    while i < len(a) and j < len(b):
        if a[i] <= b[j]:
            out.append(a[i]); i += 1
        else:
            out.append(b[j]); j += 1
    return out + a[i:] + b[j:]

print(merge([1, 4, 9], [2, 3, 10, 11]))
```

```text
[1, 2, 3, 4, 9, 10, 11]
```

</details>

<details><summary>Solution to exercise 4</summary>

```python
def second_largest(nums):
    best = second = None
    for n in nums:
        if best is None or n > best:
            best, second = n, best
        elif n != best and (second is None or n > second):
            second = n
    return second

print(second_largest([5, 9, 9, 7]), second_largest([4, 4]))
```

```text
7 None
```

</details>

<details><summary>Solution to exercise 5</summary>

```python
nested = [[1, 2], [3], [4, 5]]
print([x for row in nested for x in row])
```

```text
[1, 2, 3, 4, 5]
```

Read the two `for` in the same order in which you would write normal loops: first the row, then the element.

</details>

```questions
[B] What does nums[-1] return?
The last element. Negative numbers count from the end.
[B] What is the difference between append and extend?
`append(x)` adds one element, even if x is a list. `extend(xs)` adds each element of xs.
[B] What is the difference between sort and sorted?
`sort` changes the list and returns None. `sorted` returns a new list and works with everything you can loop over.
[B] Why is appending to a list O(1) "amortised"?
Most appends write into spare capacity in O(1). Occasionally the array is full and everything is copied into a bigger one, which costs O(n). Because capacity grows by a constant factor, those copies are rare enough that the average cost per append stays constant.
[B] What is the difference between a shallow and a deep copy?
A shallow copy (`a.copy()`) makes a new outer list holding the same inner objects. A deep copy (`copy.deepcopy(a)`) copies the inner objects too, so changing a nested list in the copy leaves the original alone.
[I] What does [[0] * 3] * 2 do wrong?
It contains the same inner list twice. Changing one row changes both. Use a comprehension to create separate rows.
[I] Why is insert(0, x) slow?
All elements have to move by one place, so it is O(n). `collections.deque` has a fast `appendleft`.
[I] What does a slice such as nums[1:3] cost?
It copies the elements, so time and memory grow with the length of the slice. The new list is independent, but the elements themselves are shared.
```

```quiz
[
  {"q": "What is the cost of list.pop(0) on a Python list of n items?", "options": ["O(1)", "O(log n)", "O(n)"], "answer": 2, "why": "Every remaining item shifts left one place. Use collections.deque for fast pops from the front."},
  {"q": "After b = a[1:3]; b[0] = 99, does a change?", "options": ["Yes", "No, a Python slice is a copy", "It raises an error"], "answer": 1, "why": "Slicing a list creates a new list."},
  {"q": "What does nums.sort() return?", "options": ["The sorted list", "None", "A new list"], "answer": 1, "why": "sort() sorts in place and returns None; sorted() returns a new list."}
]
```

::: compare
| | Python list | Go slice |
| --- | --- | --- |
| Create | `[5, 2, 8]` | `[]int{5, 2, 8}` |
| Append | `nums.append(4)` | `nums = append(nums, 4)` |
| Last item | `nums[-1]` | `nums[len(nums)-1]` |
| Slice `a[1:3]` | A copy | Shares the array |
| Mixed types | Allowed | One element type |
:::
