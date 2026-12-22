A hash table answers "have I seen this before?" in one step on average. It is the most useful structure in interviews, because it turns a search inside a loop into a single lookup, and so O(n²) into O(n).

## The problem it solves

Many slow solutions have the same shape: for each element, search through all the others. The outer loop is necessary. The inner search is not, if you remember what you have already seen in a form that can be asked quickly.

**An analogy.** At a party, 200 coats lie in a heap. Finding yours means looking through all of them. With a cloakroom, you hand over a number and get your coat at once. The cloakroom costs space and a little work when you arrive, and saves a lot when you leave. A hash table is a cloakroom.

## How to spot it

- "Is there a **duplicate**?", "have we **seen** ...", "find the **partner**"
- **Count** or **most frequent**
- **Group** things that belong together
- Look something up **by name** or id
- You wrote `if x in some_list` inside a loop

## Four roles of a hash table

Nearly every use is one of these. Naming the role tells you what to use as the **key** and what as the **value**.

| Role | Key → value | Example |
| --- | --- | --- |
| Seen | element → (nothing), a set | Duplicates |
| Position | element → where it was | Two Sum |
| Count | element → how often | Anagrams, top k |
| Group | shared property → members | Group anagrams |

Say the sentence "a hash table from ... to ..." aloud before you write it. If you cannot name both sides, the idea is not ready yet.

### Role 1 and 2: seen, and where

```python
def first_repeat(items):
    seen = set()
    for x in items:
        if x in seen:                         # O(1) on average; with a list it would be O(n)
            return x
        seen.add(x)
    return None

def pair_with_difference(nums, d):            # positions of two numbers with b - a == d
    where = {}
    for i, x in enumerate(nums):
        for partner in (x - d, x + d):
            if partner in where:
                return where[partner], i
        where[x] = i
    return None

print(first_repeat(["ravi", "asha", "john", "asha"]))
print(pair_with_difference([10, 3, 8, 1], 7))
```

```text
asha
(0, 1)
```

The pattern is always the same: **ask first, then store**. The question "which partner would complete the current element?" turns a search for pairs into a lookup.

### Role 3: count

```python
from collections import Counter

def first_unique(text):
    count = Counter(text)                     # first pass: count
    return next((i for i, ch in enumerate(text) if count[ch] == 1), -1)   # second pass: ask

print(first_unique("swiss"), first_unique("aabb"))
print(Counter("mississippi").most_common(2))
print(Counter("listen") == Counter("silent"))
```

```text
1 -1
[('i', 4), ('s', 4)]
True
```

Two passes are still O(n). People sometimes work hard to fit everything into one pass and gain nothing.

### Role 4: group by a key you design

This is the creative one. You need a key that is **equal for exactly the things that belong together**.

```python
from collections import defaultdict

def group_shifted(words):                     # "abc" and "bcd" have the same steps between letters
    groups = defaultdict(list)
    for w in words:
        key = tuple((ord(b) - ord(a)) % 26 for a, b in zip(w, w[1:]))
        groups[key].append(w)
    return list(groups.values())

print(group_shifted(["abc", "bcd", "xyz", "acf", "az", "ba", "a"]))
```

```text
[['abc', 'bcd', 'xyz'], ['acf'], ['az', 'ba'], ['a']]
```

Some useful keys: sorted letters for anagrams, `(row // 3, col // 3)` for the boxes of a sudoku, `row - col` for a diagonal, a reduced fraction for the slope of a line. The key must not change later, so use a tuple and not a list.

## A set instead of sorting

"Longest run of consecutive values" looks like a sorting problem, which takes O(n log n). A set does it in O(n), with one good idea: start counting only at the beginning of a run.

```python
def runs(nums):
    values = set(nums)
    out = []
    for x in values:
        if x - 1 not in values:               # x starts a run
            end = x
            while end + 1 in values:
                end += 1
            out.append((x, end))
    return sorted(out)

print(runs([100, 4, 200, 1, 3, 2, 101]))
```

```text
[(1, 4), (100, 101), (200, 200)]
```

The inner `while` looks like O(n²). It is not. A value is counted upwards only inside its own run, and only from the start, so each value is visited at most twice.

## How it works inside, and when it is slow

A hash function turns the key into a number, and that number chooses a slot in an array. Two keys can land in the same slot, which is a **collision**. The table then tries further slots, or keeps a short list per slot. When the table gets too full, it moves to a larger array. That one insertion costs O(n), but it happens so rarely that the average stays O(1). This is called **amortised** cost.

In the worst case, if all keys collide, a lookup takes O(n). Python chooses a random start value for hashing text in each process, so that an attacker cannot easily prepare colliding keys. Say "O(1) **on average**" in interviews. That one word shows that you know the details.

Your own objects can be keys if equal objects have equal hashes:

```python
from dataclasses import dataclass

@dataclass(frozen=True)                       # frozen gives __eq__ and __hash__, and forbids changes
class Point:
    x: int
    y: int

visited = {Point(1, 2)}
print(Point(1, 2) in visited)
try:
    {[1, 2]: "a list as key"}
except TypeError as e:
    print("TypeError:", e)
```

```text
True
TypeError: unhashable type: 'list'
```

## When not to use one

- You need the data **in order**, or "the next larger value": use sorting, a balanced tree or `bisect`.
- The keys are small whole numbers from 0 to n: a plain list is faster and smaller.
- Memory is tight and an approximate answer is enough: a **Bloom filter** says "definitely not" or "probably yes" and uses a few bits for each element.

## A real use: removing duplicate events

Payment systems often receive the same message twice, because the sender repeats it after a timeout. Each message carries an id. The receiver keeps the ids of the last days in a set and ignores repeats. That is role 1, on a large scale:

```python
class Deduplicator:
    def __init__(self, keep_seconds):
        self.keep, self.seen = keep_seconds, {}   # id -> time; a dict keeps insertion order

    def is_new(self, event_id, now):
        while self.seen and next(iter(self.seen.values())) < now - self.keep:
            del self.seen[next(iter(self.seen))]  # forget the oldest
        if event_id in self.seen:
            return False
        self.seen[event_id] = now
        return True

d = Deduplicator(60)
print([d.is_new(e, t) for e, t in [("p1", 0), ("p2", 5), ("p1", 30), ("p1", 100)]])
```

```text
[True, True, False, True]
```

The last answer is `True`, because after 100 seconds the id was forgotten. How long to keep ids is a business decision: long enough to cover the latest possible repeat.

Database indexes, caches, joins between two tables, and the check for a changed file by its hash all rest on the same idea.

## In the interview: how it sounds

The question is *Two Sum*, which is often the first one.

**You:** "I return positions, not values. Is there always exactly one answer, and may I use the same element twice?"

**You:** "The simple way checks all pairs in O(n²) time and O(1) memory. For each number I am really asking whether its partner exists. A hash table answers that in O(1) on average, so I get O(n) time for O(n) memory."

**You:** "I look for the partner before I store the current number. Otherwise, with the target 6, a single 3 would pair with itself."

**Interviewer:** "And if the list is sorted and memory is tight?"

**You:** "Then two pointers: O(n) time and O(1) memory. If it were not sorted, sorting would cost O(n log n), and I would have to carry the original positions along."

An easy question like this is not really about the answer. The interviewer wants to see whether you ask, compare two solutions by **time and memory**, and explain an order of steps. Use the easy ones to show the habits that you will need in the hard ones.

Another common follow-up is: "What if the numbers arrive one at a time and never end?" The same table works, because the solution never looks ahead. You would then have to say what happens to memory, for instance by keeping only the last hour.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| `x in list` inside a loop | Use a set |
| Storing before asking in Two Sum | Ask first, or an element pairs with itself |
| A list as a key | Use a tuple |
| `d[key] += 1` for a new key | `Counter`, `defaultdict(int)` or `get(key, 0)` |
| Saying "O(1)" without "on average" | Mention collisions |
| Changing a dict while looping over it | Loop over `list(d)` |

## Exercises

1. Return `True` if two texts have the same pattern: "egg" and "add" do, "foo" and "bar" do not.
2. Given two lists, return the values that appear in both, as often as they appear in both.
3. Check whether each row, column and 3 × 3 box of a sudoku has no repeats, using one set.

<details><summary>Solution to exercise 1</summary>

```python
def same_pattern(a, b):
    return len(a) == len(b) and len(set(zip(a, b))) == len(set(a)) == len(set(b))

print(same_pattern("egg", "add"), same_pattern("foo", "bar"), same_pattern("ab", "aa"))
```

Every letter must have exactly one partner in both directions. The third test shows why both directions matter.
</details>

<details><summary>Solution to exercise 2</summary>

```python
from collections import Counter
print(sorted((Counter([1, 2, 2, 1]) & Counter([2, 2, 3])).elements()))
```

`&` takes the smaller count for each key. If one list is much smaller, count that one and stream the other.
</details>

<details><summary>Solution to exercise 3</summary>

```python
def valid_sudoku(board):
    seen = set()
    for r in range(9):
        for c in range(9):
            v = board[r][c]
            if v == ".":
                continue
            keys = {("row", r, v), ("col", c, v), ("box", r // 3, c // 3, v)}
            if keys & seen:
                return False
            seen |= keys
    return True

empty = ["." * 9] * 9
print(valid_sudoku(empty), valid_sudoku(["5.......5"] + empty[1:]))
```

Tuples with a name in front let three kinds of facts share one set.
</details>

## Problems to practise

```problems
hashing
```

```questions
[B] What does a hash table give you?
Insert, find and delete in O(1) on average. It costs extra memory and does not keep values sorted.
[B] What is the difference between a set and a dictionary?
A set stores only keys and answers membership. A dictionary stores a value with every key.
[B] What can be a key in Python?
Anything hashable, which in practice means values that do not change: numbers, text, and tuples of such values. Lists, sets and dictionaries cannot.
[I] What is a collision, and how is it handled?
Two keys lead to the same slot. The table keeps a small list there (chaining) or searches for another slot (open addressing, as in Python). Too many collisions make operations slow, so the table grows before it is full.
[I] Why is the average insertion O(1) although the table sometimes copies everything?
The size grows by a factor, so copies become rarer as the table grows. Spread over all insertions, the copying costs a constant amount each. This is amortised O(1).
[I] How do you choose a key for grouping?
Find a value that is equal exactly for the members of a group, such as the sorted letters for anagrams or the reduced direction for points on a line. It must be unchangeable and cheap to compute.
[A] How does an LRU cache reach O(1) for all operations?
A hash table finds the node of a key, and a doubly linked list keeps the order of use. Moving a node to the front and removing the last one need only a few link changes.
[A] How would you find duplicates in 10 TB of ids?
Split the ids into files by a hash of the id, so that equal ids land in the same file, then check each file with a set in memory. This works in parallel on many machines. If a few false alarms are acceptable, a Bloom filter needs far less memory.
```

```quiz
[
  {"q": "What is the usual order inside the loop for Two Sum?", "options": ["Store, then look", "Look, then store", "It does not matter"], "answer": 1, "why": "Otherwise a number could pair with itself."},
  {"q": "What is a good key for grouping anagrams?", "options": ["The first letter", "The sorted letters", "The length"], "answer": 1, "why": "It is equal for all anagrams and only for them."},
  {"q": "What is the worst case of a lookup?", "options": ["O(1)", "O(n)", "O(log n)"], "answer": 1, "why": "If all keys collide. On average it is O(1)."}
]
```
