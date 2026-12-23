A set holds unique values with no order. Checking whether something is in a set takes O(1) time.

## The problem it solves

Sometimes you do not care how often or in which order something appears, only *whether* it is there. Has this user already voted? Which e-mail addresses are in both lists? A **set** is a collection in which everything exists exactly once.

**An analogy.** Think of the guest list at the door of a party. The question is always the same: "Are you on the list?" Nobody asks for your place on it, and your name is not on it twice, even if two friends invited you.

Go has no type of its own for this. A map already does all the work: its keys are unique, and looking one up is fast. So a set in Go is a map of which you only use the keys.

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

## Two ways to write it

```go
package main

import "fmt"

func main() {
    a := map[string]bool{"tea": true, "rice": true}
    fmt.Println(a["tea"], a["milk"])

    b := map[string]struct{}{"tea": {}, "rice": {}}
    _, ok := b["milk"]
    fmt.Println(ok, len(b))
}
```

```text
true false
false 2
```

`map[string]bool` is easier to read: `if a["tea"]` is almost English. `map[string]struct{}` needs no memory for the values. The difference is one byte or less per entry, so it matters only from millions of entries. Take the first one while you are learning, and do not be surprised when you see the second in other people's code.

One trap in the first way: `a["tea"] = false` does *not* remove the tea. It is still a key, and `len(a)` still counts it. Use `delete(a, "tea")`.

## What a set saves you

How much faster is it really? Let us count the comparisons:

```go
package main

import "fmt"

func main() {
    const n = 20000
    list := make([]int, n)
    set := make(map[int]bool, n)
    for i := range n {
        list[i] = i * 3
        set[i*3] = true
    }
    compared, found := 0, 0
    for q := range 1000 {
        for _, x := range list {
            compared++
            if x == q {
                found++
                break
            }
        }
    }
    inSet := 0
    for q := range 1000 {
        if set[q] {
            inSet++
        }
    }
    fmt.Println("slice:", found, "found with", compared, "comparisons")
    fmt.Println("set:  ", inSet, "found with 1000 lookups")
}
```

```text
slice: 334 found with 13375945 comparisons
set:   334 found with 1000 lookups
```

The worst case for a slice is an element that is *not* there: only then do you have to look at everything. For ten or twenty elements, a slice is just as good, and simpler.

## A set as a type of its own

If you use sets in several places, give them a type with methods. With **generics**, one type is enough for texts, numbers and structs:

```go
package main

import (
    "fmt"
    "maps"
    "slices"
)

type Set[T comparable] map[T]struct{}

func Of[T comparable](items ...T) Set[T] {
    s := Set[T]{}
    for _, it := range items {
        s[it] = struct{}{}
    }
    return s
}

func (s Set[T]) Has(x T) bool { _, ok := s[x]; return ok }

func (s Set[T]) Minus(other Set[T]) Set[T] {
    out := Set[T]{}
    for x := range s {
        if !other.Has(x) {
            out[x] = struct{}{}
        }
    }
    return out
}

func main() {
    want := Of("read", "write", "delete")
    have := Of("read", "list")
    missing := want.Minus(have)
    fmt.Println(slices.Sorted(maps.Keys(missing)), have.Has("list"))
}
```

```text
[delete write] true
```

`comparable` means: everything that can be compared with `==`, which is exactly what a map needs for its keys.

## Real-world use: what has changed?

A folder is to be synchronised with a server. Which files are new, and which have to be removed? Two differences answer it:

```go
package main

import (
    "fmt"
    "slices"
)

func minus(a, b map[string]bool) []string {
    var out []string
    for x := range a {
        if !b[x] {
            out = append(out, x)
        }
    }
    slices.Sort(out)
    return out
}

func main() {
    local := map[string]bool{"a.txt": true, "b.txt": true, "new.txt": true}
    server := map[string]bool{"a.txt": true, "b.txt": true, "old.txt": true}
    fmt.Println("upload:", minus(local, server))
    fmt.Println("delete:", minus(server, local))
}
```

```text
upload: [new.txt]
delete: [old.txt]
```

Terraform and Kubernetes, which you will use later in this track, do the same on a large scale. They compare what you want with what exists, and calculate the difference.

## Common mistakes

- Writing to a nil map panics. Create the set with `map[int]bool{}` or `make` first.
- Expecting a stable order when printing or ranging; sort the keys.
- Using `map[T]bool` and accidentally storing `false`: `len` then counts it as a member.

## Exercises

1. Find the common items of three slices.
2. Check whether a sentence uses every letter of the alphabet (a pangram).
3. Find the length of the longest run of consecutive numbers in an unsorted slice in O(n).
4. Write a `StringSet` type with `Add`, `Has`, `Remove` and `Len` methods.

<details><summary>Solution to exercise 1</summary>

```go
package main

import (
    "fmt"
    "slices"
)

func common(lists ...[]int) []int {
    count := map[int]int{}
    for _, list := range lists {
        seen := map[int]bool{}
        for _, x := range list {
            if !seen[x] { // count each list only once
                seen[x] = true
                count[x]++
            }
        }
    }
    var out []int
    for x, n := range count {
        if n == len(lists) {
            out = append(out, x)
        }
    }
    slices.Sort(out)
    return out
}

func main() {
    fmt.Println(common([]int{1, 2, 2, 3}, []int{2, 3, 4}, []int{3, 2, 9}))
}
```

```text
[2 3]
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "fmt"
    "strings"
)

func pangram(s string) bool {
    seen := map[rune]bool{}
    for _, r := range strings.ToLower(s) {
        if r >= 'a' && r <= 'z' {
            seen[r] = true
        }
    }
    return len(seen) == 26
}

func main() {
    fmt.Println(pangram("The quick brown fox jumps over the lazy dog"), pangram("hello"))
}
```

```text
true false
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

func longestRun(nums []int) int {
    set := map[int]bool{}
    for _, n := range nums {
        set[n] = true
    }
    best := 0
    for n := range set {
        if set[n-1] {
            continue // not the beginning of a run
        }
        length := 1
        for set[n+length] {
            length++
        }
        best = max(best, length)
    }
    return best
}

func main() {
    fmt.Println(longestRun([]int{100, 4, 200, 1, 3, 2}))
}
```

```text
4
```

The trick is to count only from the *beginning* of each run. So every number is visited at most twice, although there is a loop in a loop.

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import "fmt"

type StringSet struct{ m map[string]struct{} }

func (s *StringSet) Add(x string) {
    if s.m == nil {
        s.m = map[string]struct{}{}
    }
    s.m[x] = struct{}{}
}
func (s *StringSet) Has(x string) bool { _, ok := s.m[x]; return ok }
func (s *StringSet) Remove(x string)   { delete(s.m, x) }
func (s *StringSet) Len() int          { return len(s.m) }

func main() {
    var s StringSet // the zero value works
    s.Add("tea")
    s.Add("tea")
    s.Add("rice")
    s.Remove("rice")
    fmt.Println(s.Has("tea"), s.Has("rice"), s.Len())
}
```

```text
true false 1
```

</details>

```questions
[B] What is a set good for?
For the question whether something is present, for removing duplicates, and for comparing groups: what is in both, what is only in one.
[B] How do you remove an element from a set in Go?
With `delete(set, x)`. Setting the value to false keeps the key and still counts it in `len`.
[B] In which order does range go through a set?
In a random one, since it is a map. Collect the keys and sort them if the order matters.
[B] How do you make a set in Go?
Use a map with the element type as the key: `map[string]bool` or `map[string]struct{}`. The empty struct uses no memory for values.
[I] map[T]bool or map[T]struct{}?
`bool` is easier to read, `struct{}` needs no memory for the values and cannot hold a confusing `false`. Both are fine.
[I] When is a slice better than a set?
When there are only a few elements, when the order matters, or when duplicates have a meaning.
[A] What do you do if even a set does not fit into memory?
If a small error is acceptable, use a Bloom filter: it needs a few bits per element and answers "surely not" or "probably yes". Otherwise sort and compare on disk, or let a database do it.
```

```quiz
[
  {"q": "What is the usual way to represent a set in Go?", "options": ["A slice", "A map with ignored values", "A channel"], "answer": 1, "why": "Go has no set type; map[T]bool or map[T]struct{} is the idiom."},
  {"q": "How do you check membership in seen := map[string]bool{}?", "options": ["seen.has(x)", "seen[x]", "x in seen"], "answer": 1, "why": "A missing key reads as false."},
  {"q": "Why use map[T]struct{} instead of map[T]bool?", "options": ["It is sorted", "struct{} uses no memory", "It is thread-safe"], "answer": 1, "why": "The empty struct has size zero."}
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
