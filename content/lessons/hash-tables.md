Dictionaries, maps and sets are all **hash tables**. Knowing how they work explains why lookups are O(1), why keys must be hashable, and what can make them slow. Try **Playgrounds → Hash table** alongside this lesson.

## The problem it solves

`m["asha"]` is as fast with ten entries as with ten million. How can Go know where something is, without searching? The answer is one of the best ideas in computer science, and you can build it in fifty lines.

**An analogy.** Imagine a post office with 100 numbered pigeonholes. Nobody writes down where a letter is. There is a *rule* instead: "Add up the letters of the name, and take the last two digits." The rule always gives the same number for the same name. If you bring a letter, you calculate. If you collect it, you calculate again and look in the same place. Nobody searches. Everybody *calculates*.

The rule is the **hash function**. If two names get the same number, that is a **collision**: two letters lie in one pigeonhole, and you read both envelopes.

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

## Go's map inside

Since Go 1.24, the built-in `map` is a **Swiss table**: open addressing in groups of eight places, with one byte per place that tells quickly which of them could fit. It grows in small parts. Its hash function is seeded randomly per map, which is one reason iteration order is random.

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

## A good and a bad rule

```go
package main

import "fmt"

func sum(s string) (h uint32) {
    for _, b := range []byte(s) {
        h += uint32(b)
    }
    return h
}

func fnv1a(s string) uint32 {
    h := uint32(2166136261)
    for _, b := range []byte(s) {
        h = (h ^ uint32(b)) * 16777619
    }
    return h
}

func main() {
    fmt.Println("ravi and vira:", sum("ravi")%8, sum("vira")%8, "|", fnv1a("ravi")%8, fnv1a("vira")%8)
    places := func(hash func(string) uint32) int {
        used := map[uint32]bool{}
        for i := range 1000 {
            used[hash(fmt.Sprintf("user-%03d", i))%1024] = true
        }
        return len(used)
    }
    fmt.Println("1000 names use", places(sum), "places with sum and", places(fnv1a), "with fnv")
}
```

```text
ravi and vira: 2 2 | 5 5
1000 names use 28 places with sum and 530 with fnv
```

The simple sum ignores the order of the letters, so similar names pile up in a few places. FNV multiplies after each letter, which mixes the position in. A good hash function always gives the same result for the same input, is fast, and spreads evenly.

## Why it becomes slow when it is full

```go
package main

import (
    "fmt"
    "hash/fnv"
)

func main() {
    for _, items := range []int{500, 1000, 5000, 20000} {
        table := make([]int, 1000)
        looks := 0
        for i := range items {
            h := fnv.New32a()
            fmt.Fprint(h, "key", i)
            p := h.Sum32() % 1000
            table[p]++
            looks += table[p] // the n-th one in a place needs n looks
        }
        fmt.Printf("%6d items in 1000 places: %.1f looks\n", items, float64(looks)/float64(items))
    }
}
```

```text
   500 items in 1000 places: 1.4 looks
  1000 items in 1000 places: 1.5 looks
  5000 items in 1000 places: 3.6 looks
 20000 items in 1000 places: 11.0 looks
```

The ratio of items to places is the **load factor**. If the table never grew, it would become a list again. So it doubles in good time. If you know the number of entries, tell Go: `make(map[string]int, 100_000)` saves all the moving.

## Hash functions for other purposes

| Purpose | Take |
| --- | --- |
| A map | The built-in one, you never see it |
| Distributing over servers, always the same | `hash/fnv`, or a library such as xxhash |
| A fingerprint of content, checksums | `crypto/sha256` |
| Passwords | bcrypt or argon2, never a fast hash |

A fast hash for passwords is a gift for attackers: a graphics card tries billions per second. Password functions are slow *on purpose*.

## Real-world use: which server is responsible?

You have three servers, and each customer should always land on the same one. `hash(customer) % 3` does that, until you add a fourth. Look how many customers have to move:

```go
package main

import (
    "fmt"
    "hash/fnv"
)

func h(s string) uint32 {
    f := fnv.New32a()
    f.Write([]byte(s))
    x := f.Sum32() // mix once more, so that similar keys spread well
    x ^= x >> 16
    x *= 0x45d9f3b
    return x ^ x>>16
}

func modulo(key string, servers int) int { return int(h(key) % uint32(servers)) }

func rendezvous(key string, servers int) (best int) { // highest score wins
    var top uint32
    for s := range servers {
        if score := h(fmt.Sprint(key, "@", s)); score >= top {
            top, best = score, s
        }
    }
    return best
}

func main() {
    for i, pick := range []func(string, int) int{modulo, rendezvous} {
        moved := 0
        for c := range 10000 {
            k := fmt.Sprint("customer-", c)
            if pick(k, 3) != pick(k, 4) {
                moved++
            }
        }
        fmt.Printf("%-10s %d%% have to move\n", []string{"modulo", "rendezvous"}[i], (moved+50)/100)
    }
}
```

```text
modulo     75% have to move
rendezvous 26% have to move
```

With the simple rest, three quarters move, and all their cached data is in the wrong place. With **rendezvous hashing**, each server gets points for each key, and the highest number wins. The fourth server only takes over the quarter for which it now has the most points. The better known *consistent hashing* reaches the same goal with a ring.

## Common mistakes

- Using a slice as a map key does not compile. Convert it to a string or an array first.
- Assuming iteration order means anything.
- Writing to a map from several goroutines without a lock.

## Exercises

1. Add a `Delete(key string)` method to the hash table above.
2. Count how many items land in each bucket for 1,000 random words.
3. Use a map keyed by a struct `{X, Y int}` to count how often each point appears.

<details><summary>Solution to exercise 1</summary>

```go
package main

import (
    "fmt"
    "hash/fnv"
    "slices"
)

type entry struct {
    key string
    val int
}

type Table struct{ buckets [8][]entry }

func (t *Table) bucket(k string) *[]entry {
    h := fnv.New32a()
    h.Write([]byte(k))
    return &t.buckets[h.Sum32()%8]
}

func (t *Table) Put(k string, v int) { b := t.bucket(k); *b = append(*b, entry{k, v}) }

func (t *Table) Get(k string) (int, bool) {
    for _, e := range *t.bucket(k) {
        if e.key == k {
            return e.val, true
        }
    }
    return 0, false
}

func (t *Table) Delete(k string) bool {
    b := t.bucket(k)
    for i, e := range *b {
        if e.key == k {
            *b = slices.Delete(*b, i, i+1)
            return true
        }
    }
    return false
}

func main() {
    var t Table
    t.Put("tea", 20)
    t.Put("rice", 60)
    fmt.Println(t.Delete("tea"), t.Delete("tea"))
    fmt.Println(t.Get("tea"))
    fmt.Println(t.Get("rice"))
}
```

```text
true false
0 false
60 true
```

`Put` is shortened here and does not check for an existing key.

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "fmt"
    "hash/fnv"
    "math/rand/v2"
    "slices"
)

func main() {
    r := rand.New(rand.NewPCG(1, 2))
    var count [16]int
    for range 1000 {
        w := make([]byte, 6)
        for i := range w {
            w[i] = 'a' + byte(r.IntN(26))
        }
        h := fnv.New32a()
        h.Write(w)
        count[h.Sum32()%16]++
    }
    fmt.Println(count)
    fmt.Println("smallest", slices.Min(count[:]), "largest", slices.Max(count[:]))
}
```

```text
[59 68 58 72 69 64 75 58 75 68 49 58 55 67 50 55]
smallest 49 largest 75
```

On average, there are 62.5 words per bucket. The spread around it is normal and harmless.

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

type Point struct{ X, Y int }

func main() {
    count := map[Point]int{}
    for _, p := range []Point{{1, 2}, {3, 4}, {1, 2}} {
        count[p]++
    }
    fmt.Println(count[Point{1, 2}], len(count))
}
```

```text
2 2
```

</details>

```questions
[B] What is a hash function?
A rule that turns a key into a number. The same key always gives the same number, and different keys are spread evenly.
[B] What is a collision?
Two different keys get the same place. The table compares the keys to find the right one.
[I] What is the load factor?
Entries divided by places. If it becomes too large, the table grows and the entries are placed again.
[I] Why should you give make(map...) a size?
The map then does not have to grow step by step, which saves allocations and copying.
[I] Why must passwords not be stored with SHA-256?
It is made to be fast, so attackers can try billions of passwords per second. Use bcrypt or argon2, which are slow on purpose and use a salt.
[I] How does a hash map achieve O(1) lookups?
It turns the key into an array index with a hash function, so it reads one bucket instead of searching. Resizing keeps the load factor low, so each bucket holds only a few entries on average.
[I] What is the worst-case time for a map lookup?
O(n), when all keys collide into one bucket. Go's per-map random hash seed makes this very unlikely.
[A] What is the problem with hash(key) % n for distributing over servers?
When n changes, nearly all keys get a different server. Consistent or rendezvous hashing moves only about 1/n of them.
```

```quiz
[
  {"q": "What decides which bucket a key goes into?", "options": ["The order keys were added", "hash(key) % number of buckets", "The length of the value"], "answer": 1, "why": "The hash, reduced to the number of buckets, gives the position."},
  {"q": "What happens when a hash table's load factor gets too high?", "options": ["It refuses new keys", "It grows and rehashes every key", "It switches to a list"], "answer": 1, "why": "Growing keeps chains short so lookups stay O(1) on average."},
  {"q": "Which type cannot be a Go map key?", "options": ["string", "[3]int", "[]int"], "answer": 2, "why": "Slices are not comparable, so they cannot be keys."}
]
```
