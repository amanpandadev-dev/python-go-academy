A dictionary or map stores **key → value** pairs, such as a word and its meaning, or a product and its price. Looking up a key takes O(1) time on average, however big the collection is, which makes it the most useful data structure in interview problems.

::: python
## Creating and using a dict

`d[key]` raises `KeyError` for a missing key; `d.get(key, default)` does not.

```python
prices = {"apple": 120, "kiwi": 60}
prices["mango"] = 40            # add or update
print(prices["apple"])          # 120
print(prices.get("grape"))      # None: no error for a missing key
print(prices.get("grape", 0))   # 0: your own default
print("kiwi" in prices, len(prices))
del prices["kiwi"]
print(prices)
```

## Looping

Dictionaries remember insertion order (since Python 3.7).

```python
scores = {"Asha": 88, "Om": 92, "Riya": 75}
for name in scores:                     # keys
    print(name)
for name, score in scores.items():      # keys and values
    print(name, score)
for name in sorted(scores):             # sorted by key
    print(name, scores[name])
```

## Counting and grouping

These two patterns solve a huge number of problems. `Counter` counts things; `defaultdict` creates a default value for any missing key.

```python
from collections import Counter, defaultdict

words = "the cat and the hat".split()
counts = {}
for w in words:
    counts[w] = counts.get(w, 0) + 1
print(counts)
print(Counter(words).most_common(1))     # [('the', 2)]

by_letter = defaultdict(list)            # missing keys start as []
for w in words:
    by_letter[w[0]].append(w)
print(dict(by_letter))
```

## Two Sum: the classic dict problem

Find two numbers that add up to a target. Checking every pair is O(n²); remembering what you have seen in a dict makes it O(n).

```python
def two_sum(nums, target):
    seen = {}                         # value -> index
    for i, n in enumerate(nums):
        if target - n in seen:
            return seen[target - n], i
        seen[n] = i
    return None

print(two_sum([2, 7, 11, 15], 9))     # (0, 1)
```

## Nested dictionaries

```python
students = {"Asha": {"age": 21, "city": "Pune"}}
students["Om"] = {"age": 22, "city": "Delhi"}
print(students["Om"]["city"])
```

## Comprehensions and merging

```python
squares = {n: n * n for n in range(5)}
a, b = {"x": 1}, {"y": 2, "x": 9}
print(squares, a | b)       # | merges; the right side wins (Python 3.9+)
```

## Cost of operations

| Operation | Average | Worst case |
| --- | --- | --- |
| `d[k]`, `d[k] = v`, `del d[k]`, `k in d` | O(1) | O(n) when many keys collide |
| Loop over all items | O(n) | O(n) |
| Find a key by its value | O(n) | O(n) |

## Common mistakes

- `d[key]` on a missing key raises `KeyError`. Use `get`, `in` or `defaultdict`.
- A list as a key raises `TypeError: unhashable type`. Use a tuple.
- Adding or removing keys while looping over the same dict raises `RuntimeError`. Loop over `list(d)`.

## Practice

1. Count how often each character appears in a string and print the most common.
2. Group a list of words by their length.
3. Find the items that appear in both of two lists.
4. Find the first non-repeating number in a list in O(n).
5. Invert a dictionary so values become keys (decide what happens to duplicate values).

## Interview questions

<details><summary>Why is a dictionary lookup O(1) on average?</summary>

The key's hash is turned into a position in an internal array, so Python jumps straight to the right place instead of searching. Only when many keys land in the same place does it degrade.
</details>

```quiz-python
[
  {"q": "What does prices.get(\"grape\", 0) return in Python when grape is missing?", "options": ["None", "0", "KeyError"], "answer": 1, "why": "get returns the default you pass when the key is missing."},
  {"q": "What is the time cost of Two Sum using a map?", "options": ["O(n²)", "O(n log n)", "O(n)"], "answer": 2, "why": "One pass over the list, with O(1) map lookups."},
  {"q": "What does Counter(\"aab\") give?", "options": ["{'a': 2, 'b': 1}", "['a', 'a', 'b']", "3"], "answer": 0, "why": "Counter maps each item to how many times it appears."}
]
```
:::

::: go
## Creating and using a map

A missing key returns the **zero value** of the value type, with no error. The "comma ok" form tells you whether the key really exists.

```go
package main

import "fmt"

func main() {
    prices := map[string]int{"apple": 120, "kiwi": 60}
    prices["mango"] = 40           // add or update
    fmt.Println(prices["apple"])   // 120
    fmt.Println(prices["grape"])   // 0: a missing key gives the zero value
    v, ok := prices["grape"]       // the "comma ok" idiom tells you if it exists
    fmt.Println(v, ok)             // 0 false
    delete(prices, "kiwi")
    fmt.Println(len(prices), prices)
}
```

## Looping

Go maps have **no order**; each loop may visit keys differently. Sort the keys when order matters.

```go
package main

import (
    "fmt"
    "slices"
    "maps"
)

func main() {
    scores := map[string]int{"Asha": 88, "Om": 92, "Riya": 75}
    for name, score := range scores { // order is random on purpose
        fmt.Println(name, score)
    }
    names := slices.Sorted(maps.Keys(scores)) // Go 1.23+: sorted keys
    for _, name := range names {
        fmt.Println(name, scores[name])
    }
}
```

## Counting and grouping

Because a missing key reads as the zero value, `counts[w]++` and `append(groups[k], x)` work without any setup.

```go
package main

import (
    "fmt"
    "strings"
)

func main() {
    words := strings.Fields("the cat and the hat")
    counts := map[string]int{}
    for _, w := range words {
        counts[w]++ // missing keys start at 0, so this just works
    }
    fmt.Println(counts)

    byLetter := map[byte][]string{}
    for _, w := range words {
        byLetter[w[0]] = append(byLetter[w[0]], w) // append to a nil slice works
    }
    for k, v := range byLetter {
        fmt.Println(string(k), v)
    }
}
```

## Two Sum: the classic map problem

Checking every pair is O(n²); remembering what you have seen in a map makes it O(n).

```go
package main

import "fmt"

func twoSum(nums []int, target int) (int, int, bool) {
    seen := map[int]int{}
    for i, n := range nums {
        if j, ok := seen[target-n]; ok {
            return j, i, true
        }
        seen[n] = i
    }
    return 0, 0, false
}

func main() {
    fmt.Println(twoSum([]int{2, 7, 11, 15}, 9))
}
```

## Maps of structs

Map values are not addressable, so you cannot change one field in place. Read the struct, change it, write it back, or store pointers (`map[string]*Info`).

```go
package main

import "fmt"

type Info struct {
    Age  int
    City string
}

func main() {
    students := map[string]Info{"Asha": {21, "Pune"}}
    students["Om"] = Info{22, "Delhi"}
    fmt.Println(students["Om"].City)

    // students["Om"].Age = 23 does not compile: map values are not addressable.
    info := students["Om"]
    info.Age = 23
    students["Om"] = info // read, change, write back
    fmt.Println(students["Om"])
}
```

## Cost of operations

| Operation | Average | Worst case |
| --- | --- | --- |
| `m[k]`, `m[k] = v`, `delete(m, k)` | O(1) | O(n) when many keys collide |
| Loop over all items | O(n) | O(n) |
| Find a key by its value | O(n) | O(n) |

## Common mistakes

- Writing to a nil map panics: `var m map[string]int; m["a"] = 1`. Create it with `map[string]int{}` or `make`.
- Relying on map iteration order.
- Using a slice as a key does not compile. Use a string or an array.
- Reading and writing one map from several goroutines without a lock crashes the program. Use `sync.Mutex` or `sync.Map`.

## Practice

1. Count how often each character appears in a string and print the most common.
2. Group a slice of words by their length.
3. Find the items that appear in both of two slices.
4. Find the first non-repeating number in a slice in O(n).
5. Print a map's keys in sorted order.

## Interview questions

<details><summary>What happens if you read a missing key from a Go map?</summary>

You get the zero value of the value type, with no error. Use `v, ok := m[k]` to tell a missing key apart from a stored zero.
</details>

<details><summary>Are Go maps safe for concurrent use?</summary>

No. Concurrent writes, or a write during a read, crash with "concurrent map writes". Protect the map with a `sync.Mutex`/`sync.RWMutex`, or use `sync.Map` for read-heavy caches.
</details>

```quiz-go
[
  {"q": "What happens when you write to a nil map in Go?", "options": ["It creates the map", "It panics", "Nothing"], "answer": 1, "why": "A nil map can be read but not written. Create it with make or a literal first."},
  {"q": "What does v, ok := m[\"x\"] set ok to when x is missing?", "options": ["true", "false", "nil"], "answer": 1, "why": "ok reports whether the key was present."},
  {"q": "Which statement deletes the key \"a\" from map m?", "options": ["m.delete(\"a\")", "delete(m, \"a\")", "m[\"a\"] = nil"], "answer": 1, "why": "delete is a built-in function."}
]
```
:::

::: compare
| | Python dict | Go map |
| --- | --- | --- |
| Create | `{"a": 1}` | `map[string]int{"a": 1}` |
| Missing key | `KeyError` (or `get` default) | Zero value; `v, ok := m[k]` |
| Delete | `del d[k]` | `delete(m, k)` |
| Order | Insertion order | Random |
| Count things | `Counter` | `m[k]++` |
:::
