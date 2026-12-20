A set holds unique values with no order. Checking whether something is in a set takes O(1) time. Python has a built-in `set` type. Go does not, so Go programmers use a map whose values are ignored.

## Creating and using a set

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

```go
package main

import "fmt"

func main() {
    seen := map[string]struct{}{"apple": {}, "kiwi": {}} // struct{} takes no memory
    seen["mango"] = struct{}{}
    seen["apple"] = struct{}{}     // already there: nothing changes
    delete(seen, "grape")          // no error if missing
    _, ok := seen["kiwi"]
    fmt.Println(ok, len(seen))

    unique := map[int]bool{}       // map[T]bool is simpler to read
    for _, n := range []int{3, 1, 3, 2, 1} {
        unique[n] = true
    }
    fmt.Println(len(unique), unique[3], unique[7])
}
```

`map[T]bool` reads nicely (`if seen[x]`), while `map[T]struct{}` uses less memory. Either is fine.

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

```go
package main

import (
    "fmt"
    "maps"
    "slices"
)

type Set map[int]bool

func (s Set) Union(t Set) Set {
    out := maps.Clone(s)
    for k := range t {
        out[k] = true
    }
    return out
}

func (s Set) Intersect(t Set) Set {
    out := Set{}
    for k := range s {
        if t[k] {
            out[k] = true
        }
    }
    return out
}

func (s Set) Minus(t Set) Set {
    out := Set{}
    for k := range s {
        if !t[k] {
            out[k] = true
        }
    }
    return out
}

func (s Set) Sorted() []int { return slices.Sorted(maps.Keys(s)) }

func main() {
    a := Set{1: true, 2: true, 3: true, 4: true}
    b := Set{3: true, 4: true, 5: true}
    fmt.Println(a.Union(b).Sorted(), a.Intersect(b).Sorted(), a.Minus(b).Sorted())
}
```

Here you also meet your first Go **methods**: functions attached to a type with a receiver, `(s Set)`. Part 3 covers them in depth.

## When to use a set

- **Fast membership:** "have I seen this before?" in O(1) instead of O(n) with a list.
- **Removing duplicates:** `list(set(items))` (order is lost; use `dict.fromkeys(items)` to keep it).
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

```go
package main

import "fmt"

func firstRepeat(nums []int) (int, bool) {
    seen := map[int]bool{}
    for _, n := range nums {
        if seen[n] {
            return n, true
        }
        seen[n] = true
    }
    return 0, false
}

func main() {
    fmt.Println(firstRepeat([]int{5, 3, 4, 3, 5}))
}
```

## Frozen sets (Python)

A `frozenset` cannot change, so it can be a dictionary key or live inside another set:

```python
pairs = {frozenset({"a", "b"}), frozenset({"b", "a"})}
print(len(pairs))   # 1: the order inside does not matter
```

## Cost of operations

| Operation | Python `set` | Go `map[T]bool` |
| --- | --- | --- |
| Add, remove, check membership | O(1) average | O(1) average |
| Union of sizes m and n | O(m + n) | O(m + n) |
| Intersection | O(min(m, n)) | O(m) as written above |

## Common mistakes

- **Python:** `{}` is an empty dict. Use `set()`.
- **Python:** expecting a set to keep order, or trying `s[0]`. Sets have no indexes.
- **Python:** putting a list inside a set raises `TypeError: unhashable type`.
- **Go:** reading `seen[x]` from a nil map is fine, but writing to it panics. Create the map first.

## Practice

1. Find the common items of three lists.
2. Check whether a sentence uses every letter of the alphabet (a pangram).
3. Find the length of the longest run of consecutive numbers in an unsorted list in O(n), such as `[100, 4, 200, 1, 3, 2]` → 4.
4. In Go, write a generic-free `StringSet` type with `Add`, `Has` and `Remove` methods.

## Interview questions

<details><summary>How do you make a set in Go?</summary>

Use a map with the element type as the key: `map[string]bool` or `map[string]struct{}`. The empty struct uses no memory for values.
</details>

<details><summary>How do you remove duplicates from a Python list but keep the order?</summary>

`list(dict.fromkeys(items))`. Dictionaries keep insertion order and ignore repeated keys. `list(set(items))` also removes duplicates but loses the order.
</details>

```quiz
[
  {"q": "What does {1, 2, 3} & {2, 3, 4} give in Python?", "options": ["{1, 2, 3, 4}", "{2, 3}", "{1, 4}"], "answer": 1, "why": "& is intersection: the items in both sets."},
  {"q": "What is the usual way to represent a set in Go?", "options": ["A slice", "A map with ignored values", "A channel"], "answer": 1, "why": "Go has no set type; map[T]bool or map[T]struct{} is the idiom."},
  {"q": "What is type({}) in Python?", "options": ["set", "dict", "tuple"], "answer": 1, "why": "Empty braces make a dict. Use set() for an empty set."}
]
```
