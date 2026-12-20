Dictionaries, maps and sets are all **hash tables**. Knowing how they work explains why lookups are O(1), why keys must be hashable, and what can make them slow. Try **Playgrounds → Hash table** alongside this lesson.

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

::: python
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

## Common mistakes

- Defining `__eq__` without `__hash__` makes objects unhashable.
- Changing an object after using it as a key, so its hash no longer matches.
- Expecting fast "smallest key" or range queries: hash tables have no useful order.

## Practice

1. Add a `delete(key)` method to the hash table above.
2. Count how many items land in each bucket for 1,000 random words.
3. Replace the hash function with `len(key)` and measure how many comparisons `get` makes now.

## Interview questions

<details><summary>How does a dict achieve O(1) lookups?</summary>

It turns the key into an array index with a hash function, so it reads one slot instead of searching. Resizing keeps the table sparse enough that probes are short on average.
</details>

<details><summary>What is the worst-case time for a dict lookup?</summary>

O(n), when all keys collide. Randomised string hashing makes this very unlikely in practice.
</details>

```quiz-python
[
  {"q": "What decides which bucket a key goes into?", "options": ["The order keys were added", "hash(key) % number of buckets", "The length of the value"], "answer": 1, "why": "The hash, reduced to the number of buckets, gives the position."},
  {"q": "Why can't a Python list be a dict key?", "options": ["Lists are too slow", "Lists can change, so they are not hashable", "Only strings can be keys"], "answer": 1, "why": "A key's hash must never change, so mutable lists are refused."},
  {"q": "What happens when a hash table's load factor gets too high?", "options": ["It refuses new keys", "It grows and rehashes every key", "It switches to a list"], "answer": 1, "why": "Growing keeps chains short so lookups stay O(1) on average."}
]
```
:::

::: go
## Go's map inside

Go's built-in `map` uses buckets of eight entries plus overflow buckets, and grows incrementally as it fills. Its hash function is seeded randomly per map, which is one reason iteration order is random.

## Build one yourself

A hash table with chaining and resizing, using the FNV-1a hash from `hash/fnv`:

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

## What can be a key

Map keys must be **comparable** with `==`: numbers, strings, booleans, pointers, channels, arrays, and structs made only of those. Slices, maps and functions cannot be keys. Go computes the hash for you; there is nothing to implement.

## Common mistakes

- Using a slice as a map key does not compile. Convert it to a string or an array first.
- Assuming iteration order means anything.
- Writing to a map from several goroutines without a lock.

## Practice

1. Add a `Delete(key string)` method to the hash table above.
2. Count how many items land in each bucket for 1,000 random words.
3. Use a map keyed by a struct `{X, Y int}` to count how often each point appears.

## Interview questions

<details><summary>How does a hash map achieve O(1) lookups?</summary>

It turns the key into an array index with a hash function, so it reads one bucket instead of searching. Resizing keeps the load factor low, so each bucket holds only a few entries on average.
</details>

<details><summary>What is the worst-case time for a map lookup?</summary>

O(n), when all keys collide into one bucket. Go's per-map random hash seed makes this very unlikely.
</details>

```quiz-go
[
  {"q": "What decides which bucket a key goes into?", "options": ["The order keys were added", "hash(key) % number of buckets", "The length of the value"], "answer": 1, "why": "The hash, reduced to the number of buckets, gives the position."},
  {"q": "What happens when a hash table's load factor gets too high?", "options": ["It refuses new keys", "It grows and rehashes every key", "It switches to a list"], "answer": 1, "why": "Growing keeps chains short so lookups stay O(1) on average."},
  {"q": "Which type cannot be a Go map key?", "options": ["string", "[3]int", "[]int"], "answer": 2, "why": "Slices are not comparable, so they cannot be keys."}
]
```
:::
