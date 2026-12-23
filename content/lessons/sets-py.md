A set holds unique values with no order. Checking whether something is in a set takes O(1) time.

::: python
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

## Common mistakes

- `{}` is an empty dict. Use `set()`.
- Sets have no order and no indexes: `s[0]` raises `TypeError`.
- A list inside a set raises `TypeError: unhashable type`.
- `remove(x)` raises `KeyError` if `x` is missing; `discard(x)` does not.

## Practice

1. Find the common items of three lists.
2. Check whether a sentence uses every letter of the alphabet (a pangram).
3. Find the length of the longest run of consecutive numbers in an unsorted list in O(n): `[100, 4, 200, 1, 3, 2]` → 4.

## Interview questions

<details><summary>How do you remove duplicates from a list but keep the order?</summary>

`list(dict.fromkeys(items))`. Dictionaries keep insertion order and ignore repeated keys. `list(set(items))` also removes duplicates but loses the order.
</details>

```quiz-python
[
  {"q": "What does {1, 2, 3} & {2, 3, 4} give in Python?", "options": ["{1, 2, 3, 4}", "{2, 3}", "{1, 4}"], "answer": 1, "why": "& is intersection: the items in both sets."},
  {"q": "What is type({}) in Python?", "options": ["set", "dict", "tuple"], "answer": 1, "why": "Empty braces make a dict. Use set() for an empty set."},
  {"q": "What is the cost of x in s for a set s?", "options": ["O(1) on average", "O(n)", "O(log n)"], "answer": 0, "why": "Sets are hash tables."}
]
```
:::

::: go
## Sets are maps

Go has no set type. Use a map whose keys are the members: `map[T]bool` reads nicely (`if seen[x]`), and `map[T]struct{}` uses no memory for values.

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

## Set operations

Write small helpers, or define a `Set` type with methods. These methods are your first look at Go methods, covered fully in Part 3.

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

## When to use a set

- **Fast membership:** "have I seen this before?" in O(1) instead of O(n) with a slice.
- **Removing duplicates** while keeping order: loop once, keep items not yet seen.
- **Comparing groups:** who is in both clubs, who is in only one.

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

## Common mistakes

- Writing to a nil map panics. Create the set with `map[int]bool{}` or `make` first.
- Expecting a stable order when printing or ranging; sort the keys.
- Using `map[T]bool` and accidentally storing `false`: `len` then counts it as a member.

## Practice

1. Find the common items of three slices.
2. Check whether a sentence uses every letter of the alphabet (a pangram).
3. Find the length of the longest run of consecutive numbers in an unsorted slice in O(n).
4. Write a `StringSet` type with `Add`, `Has`, `Remove` and `Len` methods.

## Interview questions

<details><summary>How do you make a set in Go?</summary>

Use a map with the element type as the key: `map[string]bool` or `map[string]struct{}`. The empty struct uses no memory for values.
</details>

```quiz-go
[
  {"q": "What is the usual way to represent a set in Go?", "options": ["A slice", "A map with ignored values", "A channel"], "answer": 1, "why": "Go has no set type; map[T]bool or map[T]struct{} is the idiom."},
  {"q": "How do you check membership in seen := map[string]bool{}?", "options": ["seen.has(x)", "seen[x]", "x in seen"], "answer": 1, "why": "A missing key reads as false."},
  {"q": "Why use map[T]struct{} instead of map[T]bool?", "options": ["It is sorted", "struct{} uses no memory", "It is thread-safe"], "answer": 1, "why": "The empty struct has size zero."}
]
```
:::

::: compare
| | Python | Go |
| --- | --- | --- |
| Type | `set` | `map[T]bool` or `map[T]struct{}` |
| Add | `s.add(x)` | `s[x] = true` |
| Check | `x in s` | `s[x]` |
| Remove | `s.discard(x)` | `delete(s, x)` |
| Union, intersection | `a \| b`, `a & b` | Write a loop |
:::
