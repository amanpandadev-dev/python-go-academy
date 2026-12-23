Dictionaries, maps and sets are all **hash tables**. Knowing how they work explains why lookups are O(1), why keys must be hashable, and what can make them slow. Try **Playgrounds → Hash table** alongside this lesson.

## The problem it solves

`"asha" in my_dict` is as fast with ten entries as with ten million. That sounds like magic. How can Python know where something is, without searching? The answer is one of the best ideas in computer science, and you can build it yourself in thirty lines.

**An analogy.** Imagine a post office with 100 numbered pigeonholes. Nobody writes down where a letter is. There is a *rule* instead: "Add up the letters of the name, and take the last two digits." For every name, the rule always gives the same number. If you bring a letter for Asha, you calculate, and put it there. If somebody wants to collect it, you calculate again and look in the same place. Nobody searches. Everybody *calculates*.

The rule is the **hash function**. Two names can get the same number, that is a **collision**. Then two letters lie in one pigeonhole, and you read both envelopes.

## The idea

1. Keep an array of **buckets**.
2. A **hash function** turns any key into a big number.
3. `hash % number_of_buckets` picks a bucket. Store the key and value there.
4. To look a key up, hash it again and go straight to the same bucket.

No searching through the whole table, so lookups cost O(1) on average.

## Collisions

Two different keys can land in the same bucket. There are two classic fixes:

- **Chaining:** each bucket holds a small list of entries.
- **Open addressing:** if a bucket is taken, probe for the next free one.

A good hash function spreads keys evenly so collisions stay rare.

## Load factor and resizing

The **load factor** is items ÷ buckets. As it rises, collisions increase and lookups slow down. Real hash tables grow (usually doubling) when it passes a limit, then **rehash** every key into the bigger array. That step is O(n), but it happens rarely, so inserts stay O(1) amortised.

## Python's hash()

`hash()` gives any hashable object's hash. Python randomises string hashes each time it starts, so your numbers differ between runs; that stops attackers from choosing keys that all collide. Python's `dict` uses open addressing.

```python
print(hash("mango"), hash(42), hash((1, 2)))
print(hash("mango") % 8)       # which of 8 buckets "mango" would use
# hash([1, 2]) raises TypeError: lists can change, so they cannot be hashed
```

## Build one yourself

A hash table with chaining and resizing:

```python
class HashTable:
    def __init__(self, size=8):
        self.buckets = [[] for _ in range(size)]
        self.count = 0

    def _bucket(self, key):
        return self.buckets[hash(key) % len(self.buckets)]

    def put(self, key, value):
        b = self._bucket(key)
        for pair in b:
            if pair[0] == key:
                pair[1] = value              # key exists: replace
                return
        b.append([key, value])
        self.count += 1
        if self.count / len(self.buckets) > 0.75:
            self._grow()                     # keep chains short

    def get(self, key, default=None):
        for k, v in self._bucket(key):
            if k == key:
                return v
        return default

    def _grow(self):
        old = [p for b in self.buckets for p in b]
        self.buckets = [[] for _ in range(len(self.buckets) * 2)]
        self.count = 0
        for k, v in old:
            self.put(k, v)

t = HashTable()
for i, fruit in enumerate(["apple", "kiwi", "mango", "fig", "lime", "pear", "plum"]):
    t.put(fruit, i * 10)
print(t.get("mango"), t.get("grape", "missing"), len(t.buckets))
```

## Making your own objects hashable

Equal objects must have equal hashes. Define `__eq__` and `__hash__` together, using the same fields:

```python
class Point:
    def __init__(self, x, y):
        self.x, self.y = x, y
    def __eq__(self, other):
        return (self.x, self.y) == (other.x, other.y)
    def __hash__(self):
        return hash((self.x, self.y))   # hash the same fields used by ==

visited = {Point(1, 2)}
print(Point(1, 2) in visited)           # True
```

## Watch the calculation

```python
def simple_hash(text, size):
    return sum(ord(ch) for ch in text) % size

for name in ["asha", "ravi", "meera", "vira"]:
    print(name, sum(map(ord, name)), "->", simple_hash(name, 8))
```

```text
asha 413 -> 5
ravi 434 -> 2
meera 522 -> 2
vira 434 -> 2
```

`ravi` and `vira` consist of the same letters, so this rule gives both the same number. A better rule also takes the *position* into account, by multiplying after each letter:

```python
def better_hash(text, size):
    h = 0
    for ch in text:
        h = (h ^ ord(ch)) * 16777619 % 2**32
    return h % size

for name in ["ravi", "vira"]:
    print(name, better_hash(name, 8))

import itertools
words = ["".join(p) for p in itertools.permutations("abcdef")]
simple = len({sum(map(ord, w)) % 1024 for w in words})
better = len({better_hash(w, 1024) for w in words})
print(len(words), "words: simple rule uses", simple, "place, better rule", better)
```

```text
ravi 0
vira 0
720 words: simple rule uses 1 place, better rule 382
```

A good hash function is always the same for the same input, is fast to calculate, and spreads the results evenly. The first rule fails on the third point, dramatically so for words with the same letters.

## Why it becomes slow when it is full

```python
import random

random.seed(3)
def looks(items, places):
    table = [[] for _ in range(places)]
    for x in random.sample(range(10**9), items):
        table[hash(x) % places].append(x)
    return sum((len(b) + 1) / 2 * len(b) for b in table) / items

for items in [500, 1000, 5000, 20000]:
    print(f"{items:>6} items in 1000 places: {looks(items, 1000):5.1f} looks per search")
```

```text
   500 items in 1000 places:   1.3 looks per search
  1000 items in 1000 places:   1.4 looks per search
  5000 items in 1000 places:   3.5 looks per search
 20000 items in 1000 places:  11.0 looks per search
```

The ratio of items to places is the **load factor**. As long as it is small, you need one or two looks. If the table never grew, it would become a list again. So it doubles in good time, and calculates all places anew. This one insertion takes long, but it happens so rarely that it does not matter on average.

Python's own dictionary grows when it is two thirds full. It does not put several entries into one place, by the way. If a place is taken, it tries another one by a fixed rule. This is called **open addressing**, and it is kinder to the processor cache.

## The contract between == and hash

If you use your own objects as keys, two methods have to fit together:

```python
class Bad:
    def __init__(self, name): self.name = name
    def __eq__(self, other): return self.name == other.name
    def __hash__(self): return id(self)          # breaks the contract

class Good:
    def __init__(self, name): self.name = name
    def __eq__(self, other): return isinstance(other, Good) and self.name == other.name
    def __hash__(self): return hash(self.name)

print(Bad("tea") == Bad("tea"), Bad("tea") in {Bad("tea")})
print(Good("tea") == Good("tea"), Good("tea") in {Good("tea")})
```

```text
True False
True True
```

The contract says: **what is equal must have the same hash.** Otherwise Python looks in the wrong pigeonhole. The other way round is not required: different things may have the same hash. That is only a collision.

If you define `__eq__` alone, Python removes the hash completely, and the object cannot be a key any more. The easiest way is `@dataclass(frozen=True)`, which writes both for you.

## Real-world use: noticing changes

Hash functions are useful outside of tables as well. A *cryptographic* one turns any amount of data into a short fingerprint. If one letter changes, everything changes:

```python
import hashlib

def fingerprint(text):
    return hashlib.sha256(text.encode()).hexdigest()[:16]

print(fingerprint("Refunds within 14 days"))
print(fingerprint("Refunds within 15 days"))

stored = {"refund.md": fingerprint("Refunds within 14 days")}
now = {"refund.md": "Refunds within 15 days", "delivery.md": "We deliver on Mondays"}
print([name for name, text in now.items() if stored.get(name) != fingerprint(text)])
```

```text
475978edd6935e91
c5b7032dc2162b09
['refund.md', 'delivery.md']
```

With this, a RAG system calculates new embeddings only for documents that have really changed. Do not use the built-in `hash()` for it: for texts, it gives a different number in every run of the program, on purpose.

## Common mistakes

- Defining `__eq__` without `__hash__` makes objects unhashable.
- Changing an object after using it as a key, so its hash no longer matches.
- Expecting fast "smallest key" or range queries: hash tables have no useful order.

## Exercises

1. Add a `delete(key)` method to the hash table above.
2. Count how many items land in each bucket for 1,000 random words.
3. Replace the hash function with `len(key)` and measure how many comparisons `get` makes now.

<details><summary>Solution to exercise 1</summary>

```python
class HashTable:
    def __init__(self, size=8):
        self.buckets = [[] for _ in range(size)]

    def _bucket(self, key):
        return self.buckets[hash(key) % len(self.buckets)]

    def set(self, key, value):
        b = self._bucket(key)
        for i, (k, _) in enumerate(b):
            if k == key:
                b[i] = (key, value)
                return
        b.append((key, value))

    def get(self, key):
        for k, v in self._bucket(key):
            if k == key:
                return v
        raise KeyError(key)

    def delete(self, key):
        b = self._bucket(key)
        for i, (k, _) in enumerate(b):
            if k == key:
                del b[i]
                return
        raise KeyError(key)

t = HashTable()
t.set("tea", 20); t.set("rice", 60); t.delete("tea")
print(t.get("rice"))
try:
    t.get("tea")
except KeyError as e:
    print("missing:", e)
```

```text
60
missing: 'tea'
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
import random, string
from collections import Counter
from zlib import crc32

random.seed(1)
words = {"".join(random.choices(string.ascii_lowercase, k=6)) for _ in range(1000)}
count = Counter(crc32(w.encode()) % 16 for w in words)
print(min(count.values()), "to", max(count.values()), "words per bucket, on average", len(words) / 16)
```

```text
53 to 72 words per bucket, on average 62.5
```

`crc32` gives the same numbers in every run, while `hash` does not. The words are spread fairly evenly, but not perfectly, and that is enough.

</details>

<details><summary>Solution to exercise 3</summary>

```python
import random, string

random.seed(1)
words = ["".join(random.choices(string.ascii_lowercase, k=random.randint(3, 8))) for _ in range(1000)]

def comparisons(h):
    table = [[] for _ in range(1024)]
    for w in words:
        table[h(w) % 1024].append(w)
    return sum(table[h(w) % 1024].index(w) + 1 for w in words) / len(words)

print("hash:", round(comparisons(hash)), " len:", round(comparisons(len)))
```

```text
hash: 1  len: 85
```

There are only six different lengths, so all 1000 words end up in six places. The table has become six lists.

</details>

```questions
[B] What is a hash function?
A rule that turns a key into a number. The same key always gives the same number, and different keys are spread as evenly as possible.
[B] What is a collision?
Two different keys get the same place. The table then keeps both, and compares the keys to find the right one.
[I] What is the load factor?
The number of entries divided by the number of places. If it becomes too large, the table grows and all entries are sorted in anew.
[I] What does the contract between __eq__ and __hash__ say?
Objects that are equal must have the same hash. Otherwise a set or dictionary looks in the wrong place and does not find them.
[I] What is the difference between chaining and open addressing?
With chaining, each place holds a small list. With open addressing, the next free place is searched for by a rule. Python's dictionary uses the second.
[I] How does a dict achieve O(1) lookups?
It turns the key into an array index with a hash function, so it reads one slot instead of searching. Resizing keeps the table sparse enough that probes are short on average.
[I] What is the worst-case time for a dict lookup?
O(n), when all keys collide. Randomised string hashing makes this very unlikely in practice.
[A] Why is hash("tea") different in every run of Python?
A random starting value protects web servers from attackers who send thousands of keys with the same place. For stable fingerprints use `hashlib`.
```

```quiz
[
  {"q": "What decides which bucket a key goes into?", "options": ["The order keys were added", "hash(key) % number of buckets", "The length of the value"], "answer": 1, "why": "The hash, reduced to the number of buckets, gives the position."},
  {"q": "Why can't a Python list be a dict key?", "options": ["Lists are too slow", "Lists can change, so they are not hashable", "Only strings can be keys"], "answer": 1, "why": "A key's hash must never change, so mutable lists are refused."},
  {"q": "What happens when a hash table's load factor gets too high?", "options": ["It refuses new keys", "It grows and rehashes every key", "It switches to a list"], "answer": 1, "why": "Growing keeps chains short so lookups stay O(1) on average."}
]
```
