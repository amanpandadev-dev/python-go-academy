A dictionary (Python) or map (Go) stores **key → value** pairs, such as a word and its meaning, or a product and its price. Looking up a key takes O(1) time on average, however big the collection is. That makes it the most useful data structure for interview problems.

## Creating and using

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

Python's `prices["grape"]` raises `KeyError` for a missing key; Go quietly returns the zero value, so use `v, ok := m[k]` when 0 could be a real value.

## Looping

```python
scores = {"Asha": 88, "Om": 92, "Riya": 75}
for name in scores:                     # keys
    print(name)
for name, score in scores.items():      # keys and values
    print(name, score)
for name in sorted(scores):             # sorted by key
    print(name, scores[name])
```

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

Python dictionaries remember insertion order (since 3.7). Go maps have **no order**; sort the keys when order matters.

## Counting and grouping

These two patterns solve a huge number of problems.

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

Find two numbers in a list that add up to a target. Checking every pair is O(n²). Remembering what you have seen in a map makes it O(n).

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

## Nested maps and maps of structs

```python
students = {"Asha": {"age": 21, "city": "Pune"}}
students["Om"] = {"age": 22, "city": "Delhi"}
print(students["Om"]["city"])
```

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

## Comprehensions and merging (Python)

```python
squares = {n: n * n for n in range(5)}
a, b = {"x": 1}, {"y": 2, "x": 9}
print(squares, a | b)       # | merges; the right side wins (Python 3.9+)
```

## Cost of operations

| Operation | Average | Worst case |
| --- | --- | --- |
| Get, set, delete, `in` | O(1) | O(n) when many keys collide |
| Loop over all items | O(n) | O(n) |
| Find a key by its value | O(n) | O(n) |

The "How hash tables work" lesson explains why these operations are so fast.

## Common mistakes

- **Python:** `d[key]` on a missing key raises `KeyError`. Use `get`, `in` or `defaultdict`.
- **Python:** using a list as a key raises `TypeError: unhashable type`. Use a tuple.
- **Go:** writing to a nil map panics: `var m map[string]int; m["a"] = 1`. Create it with `map[string]int{}` or `make`.
- **Go:** relying on map iteration order.
- **Both:** adding or removing keys while looping over the same dict raises an error in Python and gives unpredictable results in Go.

## Practice

1. Count how often each character appears in a string and print the most common.
2. Group a list of words by their length.
3. Given two lists, find the items that appear in both, using a map.
4. Find the first non-repeating number in a list in O(n).
5. Invert a dictionary so values become keys (decide what happens to duplicate values).

## Interview questions

<details><summary>Why is a dictionary lookup O(1) on average?</summary>

The key's hash is turned into a position in an internal array, so Python or Go jumps straight to the right place instead of searching. Only when many keys land in the same place does it degrade.
</details>

<details><summary>What happens if you read a missing key from a Go map?</summary>

You get the zero value of the value type, with no error. Use `v, ok := m[k]` to tell a missing key apart from a stored zero.
</details>

```quiz
[
  {"q": "What does prices.get(\"grape\", 0) return in Python when grape is missing?", "options": ["None", "0", "KeyError"], "answer": 1, "why": "get returns the default you pass when the key is missing."},
  {"q": "What happens when you write to a nil map in Go?", "options": ["It creates the map", "It panics", "Nothing"], "answer": 1, "why": "A nil map can be read but not written. Create it with make or a literal first."},
  {"q": "What is the time cost of Two Sum using a map?", "options": ["O(n²)", "O(n log n)", "O(n)"], "answer": 2, "why": "One pass over the list, with O(1) map lookups."}
]
```
