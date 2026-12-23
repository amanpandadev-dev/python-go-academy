A set holds unique values with no order. Checking whether something is in a set takes O(1) time.

## The problem it solves

Sometimes you do not care how often or in which order something appears, only *whether* it is there. Has this user already voted? Which addresses are in both lists? A **set** holds every value exactly once, and answers "is it in there?" at once.

**An analogy.** Think of the guest list at the door of a party. The question is always the same: "Are you on the list?" Nobody asks for your place on it, and your name is not there twice, even if two friends invited you. And if you want to know who was at *both* parties, you lay the two lists next to each other. For sets, this is a single character.

## Creating and using a set

`set` is built in. Adding something already there changes nothing.

```python
seen = {"apple", "kiwi"}
seen.add("mango")
seen.add("apple")              # already there: nothing changes
seen.discard("grape")          # no error if missing (remove() would raise)
print("kiwi" in seen, len(seen))
empty = set()                  # {} would make an empty DICT
unique = set([3, 1, 3, 2, 1])  # quick way to drop duplicates
print(sorted(unique), empty)
```

## Set operations

```python
a = {1, 2, 3, 4}
b = {3, 4, 5}
print(a | b)     # union: in either        {1, 2, 3, 4, 5}
print(a & b)     # intersection: in both   {3, 4}
print(a - b)     # difference: in a only   {1, 2}
print(a ^ b)     # symmetric: in one only  {1, 2, 5}
print({1, 2} <= a)   # subset: True
```

| Operation | Symbol | Method |
| --- | --- | --- |
| Union: in either | `a \| b` | `a.union(b)` |
| Intersection: in both | `a & b` | `a.intersection(b)` |
| Difference: in a only | `a - b` | `a.difference(b)` |
| Symmetric difference: in exactly one | `a ^ b` | `a.symmetric_difference(b)` |
| Subset | `a <= b` | `a.issubset(b)` |

## When to use a set

- **Fast membership:** "have I seen this before?" in O(1) instead of O(n) with a list.
- **Removing duplicates:** `list(set(items))` (order is lost; `list(dict.fromkeys(items))` keeps it).
- **Comparing groups:** who is in both clubs, who is in only one.

```python
def has_duplicates(nums):
    return len(set(nums)) != len(nums)

def first_repeat(nums):
    seen = set()
    for n in nums:
        if n in seen:
            return n
        seen.add(n)
    return None

print(has_duplicates([1, 2, 3, 1]), first_repeat([5, 3, 4, 3, 5]))
```

## Frozen sets

A `frozenset` cannot change, so it can be a dictionary key or live inside another set:

```python
pairs = {frozenset({"a", "b"}), frozenset({"b", "a"})}
print(len(pairs))   # 1: the order inside does not matter
```

## The four questions

```python
web = {"asha", "ravi", "meera"}
app = {"ravi", "sam"}

print(sorted(web & app))     # in both
print(sorted(web | app))     # in at least one
print(sorted(web - app))     # only in the first
print(sorted(web ^ app))     # in exactly one
print({"ravi"} <= app, web.isdisjoint({"joe"}))
```

```text
['ravi']
['asha', 'meera', 'ravi', 'sam']
['asha', 'meera']
['asha', 'meera', 'sam']
True True
```

These replace whole loops. Read `-` as "without": web *without* app. The order matters there: `app - web` is something else.

The examples sort the results, since a set has no order. For texts, it can even differ from one start of the program to the next. Never rely on it, and never print a set in a test.

## How much faster?

```python
import random, time

random.seed(1)
blocked = [f"user{i}" for i in range(20_000)]
visitors = [f"user{random.randrange(40_000)}" for _ in range(1000)]

t = time.perf_counter()
a = sum(v in blocked for v in visitors)
slow = time.perf_counter() - t

blocked_set = set(blocked)
t = time.perf_counter()
b = sum(v in blocked_set for v in visitors)
fast = time.perf_counter() - t

print(a == b, "- the set is at least 100 times faster:", slow > 100 * fast)
```

```text
True - the set is at least 100 times faster: True
```

The change is one word: `set(...)`. It is one of the most effective improvements in Python programs. Create the set once *before* the loop. `v in set(blocked)` inside the loop would build it again each time, and be slower than the list.

## Traps

```python
empty = {}
print(type(empty), type(set()))       # {} is a dictionary

s = {1, 2}
s.add("abc")                          # one element
s.update("abc")                       # three elements: a, b, c
print(len(s))

s.discard("not there")                # no error
print({1, 1.0, True})                 # equal values count as one
s.add([1, 2])
```
```text
<class 'dict'> <class 'set'>
6
{1}
TypeError: unhashable type: 'list'
```

A list cannot be an element, because it can change. Use a tuple instead, or a `frozenset` if you want a set of sets.

## Real-world use: what do I still have to do?

A job processes documents and crashes after half of them. At the next start, it should not begin from zero. With a set of finished ids, that is one line:

```python
all_ids = [f"doc-{i}" for i in range(6)]
done = {"doc-0", "doc-1", "doc-4"}         # read from a file or a database

todo = [d for d in all_ids if d not in done]   # keeps the order
print(todo)

old, new = {"a.txt", "b.txt"}, {"b.txt", "c.txt"}
print("add:", new - old, "remove:", old - new)
```

```text
['doc-2', 'doc-3', 'doc-5']
add: {'c.txt'} remove: {'a.txt'}
```

The last line is the heart of every synchronisation: comparing what you *want* with what *exists*. That is how you keep a vector database in step with a folder of documents, without building everything again.

## A set for comparing texts

How similar are two sentences? A simple measure is the share of common words, called **Jaccard similarity**:

```python
def similarity(a, b):
    a, b = set(a.lower().split()), set(b.lower().split())
    return len(a & b) / len(a | b) if a | b else 1.0

print(round(similarity("How do I return an item", "How can I return my item"), 2))
print(round(similarity("How do I return an item", "Where is my parcel"), 2))
```

```text
0.5
0.0
```

It does not understand meaning, "return" and "send back" have nothing in common for it. But it is fast, and good enough to find near duplicates in a collection of texts.

## Common mistakes

- `{}` is an empty dict. Use `set()`.
- Sets have no order and no indexes: `s[0]` raises `TypeError`.
- A list inside a set raises `TypeError: unhashable type`.
- `remove(x)` raises `KeyError` if `x` is missing; `discard(x)` does not.

## Exercises

1. Find the common items of three lists.
2. Check whether a sentence uses every letter of the alphabet (a pangram).
3. Find the length of the longest run of consecutive numbers in an unsorted list in O(n): `[100, 4, 200, 1, 3, 2]` → 4.

<details><summary>Solution to exercise 1</summary>

```python
a, b, c = [1, 2, 2, 3], [2, 3, 4], [3, 2, 9]
print(sorted(set(a).intersection(b, c)))
```

```text
[2, 3]
```

`intersection` accepts any number of lists, and only the first one has to be a set.

</details>

<details><summary>Solution to exercise 2</summary>

```python
import string

def pangram(s):
    return set(string.ascii_lowercase) <= set(s.lower())

print(pangram("The quick brown fox jumps over the lazy dog"), pangram("hello"))
```

```text
True False
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
def longest_run(nums):
    s, best = set(nums), 0
    for n in s:
        if n - 1 not in s:                 # only at the beginning of a run
            length = 1
            while n + length in s:
                length += 1
            best = max(best, length)
    return best

print(longest_run([100, 4, 200, 1, 3, 2]))
```

```text
4
```

Because the counting only begins at the start of a run, every number is visited at most twice.

</details>

```questions
[B] How do you create an empty set?
With `set()`. `{}` creates an empty dictionary.
[B] What is the difference between remove and discard?
`remove` raises a `KeyError` if the element is missing. `discard` does nothing in this case.
[B] What do &, | and - mean for sets?
Common elements, all elements together, and the elements of the first without those of the second.
[B] How do you remove duplicates from a list but keep the order?
`list(dict.fromkeys(items))`. Dictionaries keep insertion order and ignore repeated keys. `list(set(items))` also removes duplicates but loses the order.
[I] Why is x in a_set faster than x in a_list?
The set calculates the place from the hash value and looks there. The list compares one element after the other.
[I] What is a frozenset?
A set that cannot be changed. It is hashable, so it can be a key of a dictionary or an element of another set.
[I] Why must elements be hashable?
Their place is calculated from the value. If the value changed later, the element would be in the wrong place and could not be found.
[A] What would you use if a set of a billion ids does not fit into memory?
A Bloom filter if a small error rate is acceptable, or a database with an index. Splitting the data by hash and working on one part after the other is a third way.
```

```quiz
[
  {"q": "What does {1, 2, 3} & {2, 3, 4} give in Python?", "options": ["{1, 2, 3, 4}", "{2, 3}", "{1, 4}"], "answer": 1, "why": "& is intersection: the items in both sets."},
  {"q": "What is type({}) in Python?", "options": ["set", "dict", "tuple"], "answer": 1, "why": "Empty braces make a dict. Use set() for an empty set."},
  {"q": "What is the cost of x in s for a set s?", "options": ["O(1) on average", "O(n)", "O(log n)"], "answer": 0, "why": "Sets are hash tables."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| Type | `set` | `map[T]bool` or `map[T]struct{}` |
| Add | `s.add(x)` | `s[x] = true` |
| Check | `x in s` | `s[x]` |
| Remove | `s.discard(x)` | `delete(s, x)` |
| Union, intersection | `a \| b`, `a & b` | Write a loop |
:::
