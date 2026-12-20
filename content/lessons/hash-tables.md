Python's `dict` and `set` and Go's `map` are all **hash tables**. Knowing how they work explains why lookups are O(1), why keys must be hashable, and what can make them slow. Try the **Playgrounds → Hash table** page alongside this lesson.

## The idea

1. Keep an array of **buckets**.
2. A **hash function** turns any key into a big number: `hash("mango")`.
3. `hash % number_of_buckets` picks a bucket. Store the key and value there.
4. To look a key up, hash it again and go straight to the same bucket.

No searching through the whole table, so lookups cost O(1) on average.

```python
print(hash("mango"), hash(42), hash((1, 2)))
print(hash("mango") % 8)       # which of 8 buckets "mango" would use
# hash([1, 2]) raises TypeError: lists can change, so they cannot be hashed
```

Python randomises string hashes each time it starts, so your numbers will differ from run to run. That stops attackers from choosing keys that all collide.

## Collisions

Two different keys can land in the same bucket. There are two classic fixes:

- **Chaining:** each bucket holds a small list of entries. Go's map works roughly like this, with buckets of 8 entries plus overflow buckets.
- **Open addressing:** if a bucket is taken, probe the next free one. Python's `dict` uses this.

Either way, a good hash function spreads keys evenly so chains stay short.

## Build one yourself

A hash table with chaining, in about 30 lines:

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

```go
package main

import (
    "fmt"
    "hash/fnv"
)

type entry struct {
    key   string
    value int
}

type HashTable struct {
    buckets [][]entry
    count   int
}

func NewHashTable() *HashTable { return &HashTable{buckets: make([][]entry, 8)} }

func (t *HashTable) index(key string) int {
    h := fnv.New32a() // FNV-1a: a simple, well-spread hash function
    h.Write([]byte(key))
    return int(h.Sum32() % uint32(len(t.buckets)))
}

func (t *HashTable) Put(key string, value int) {
    i := t.index(key)
    for j := range t.buckets[i] {
        if t.buckets[i][j].key == key {
            t.buckets[i][j].value = value
            return
        }
    }
    t.buckets[i] = append(t.buckets[i], entry{key, value})
    t.count++
    if float64(t.count)/float64(len(t.buckets)) > 0.75 {
        t.grow()
    }
}

func (t *HashTable) Get(key string) (int, bool) {
    for _, e := range t.buckets[t.index(key)] {
        if e.key == key {
            return e.value, true
        }
    }
    return 0, false
}

func (t *HashTable) grow() {
    old := t.buckets
    t.buckets = make([][]entry, len(old)*2)
    t.count = 0
    for _, b := range old {
        for _, e := range b {
            t.Put(e.key, e.value)
        }
    }
}

func main() {
    t := NewHashTable()
    for i, f := range []string{"apple", "kiwi", "mango", "fig", "lime", "pear", "plum"} {
        t.Put(f, i*10)
    }
    fmt.Println(t.Get("mango"))
    fmt.Println(t.Get("grape"))
    fmt.Println(len(t.buckets))
}
```

## Load factor and resizing

The **load factor** is items ÷ buckets. As it rises, chains get longer and lookups slow down. Real hash tables grow (usually doubling) when it passes a limit, then **rehash** every key into the bigger array. That one step is O(n), but it happens rarely, so inserts stay O(1) amortised, just like appending to a list.

## What makes a good key

| Rule | Why | Python | Go |
| --- | --- | --- | --- |
| Must not change while stored | Its hash would change and it would be lost | Use `str`, `int`, `tuple`, `frozenset` | Keys are copied in |
| Equal keys must have equal hashes | Otherwise lookups miss | Define `__eq__` and `__hash__` together | Built in for comparable types |
| Allowed types | | Any hashable object | Any comparable type: numbers, strings, pointers, arrays, structs of those. Not slices, maps or functions |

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

## When hash tables are slow

- **Many collisions:** a bad hash function, or keys an attacker picked, put everything in one bucket. Lookups become O(n).
- **Ordered questions:** "smallest key" or "keys between 10 and 20" need a full scan. Use a sorted structure (a balanced tree, or a sorted list with binary search).
- **Memory:** hash tables keep spare empty space to stay fast.

## Common mistakes

- **Python:** defining `__eq__` without `__hash__` makes objects unhashable.
- **Python:** changing an object after using it as a key, so its hash no longer matches.
- **Go:** using a slice as a map key does not compile. Convert it to a string or array first.
- **Both:** assuming iteration order means anything. Python keeps insertion order; Go randomises it.

## Practice

1. Add a `delete(key)` method to the hash table above.
2. Count how many items land in each bucket for 1,000 random words. How even is the spread?
3. Replace the hash function in the Python version with `len(key)`. Measure how many comparisons `get` makes now.
4. Use a dict/map of a tuple/struct key to count how often each (x, y) point appears.

## Interview questions

<details><summary>How does a hash map achieve O(1) lookups?</summary>

It turns the key into an array index with a hash function, so it reads one bucket instead of searching. With a good hash and resizing that keeps the load factor low, each bucket holds only a few entries on average.
</details>

<details><summary>What is the worst-case time for a hash map lookup, and when does it happen?</summary>

O(n), when all keys collide into one bucket, because of a poor hash function or deliberately chosen keys. Randomised hashing makes this very unlikely in practice.
</details>

```quiz
[
  {"q": "What decides which bucket a key goes into?", "options": ["The order keys were added", "hash(key) % number of buckets", "The length of the value"], "answer": 1, "why": "The hash, reduced to the number of buckets, gives the position."},
  {"q": "Why can't a Python list be a dict key?", "options": ["Lists are too slow", "Lists can change, so they are not hashable", "Only strings can be keys"], "answer": 1, "why": "A key's hash must never change, so mutable lists are refused."},
  {"q": "What happens when a hash table's load factor gets too high?", "options": ["It refuses new keys", "It grows and rehashes every key", "It switches to a list"], "answer": 1, "why": "Growing keeps chains short so lookups stay O(1) on average."}
]
```
