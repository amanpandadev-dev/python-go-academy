A dictionary or map stores **key → value** pairs, such as a word and its meaning, or a product and its price. Looking up a key takes O(1) time on average, however big the collection is, which makes it the most useful data structure in interview problems.

## The problem it solves

You have 100,000 customers in a slice, and a call comes in: "I am customer A-4711." How do you find them? With a slice, you look at one after the other, up to 100,000 times. A **map** finds them in one step, no matter how many there are.

**An analogy.** In a cinema you give your coat to the cloakroom, and get a number. When you come back, nobody searches through all the coats. The number leads directly to the hook. The number is the **key**, the coat is the **value**. What the cloakroom cannot do is tell you "the third coat from the left". There is no order, only numbers.

As soon as you hear "find by name", "count per word" or "group by city", think of a map.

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

## Is it zero, or is it missing?

A missing key gives the zero value. That is convenient for counting, and dangerous for questions such as "how many are in stock?":

```go
package main

import "fmt"

func main() {
    stock := map[string]int{"tea": 0, "rice": 5}
    fmt.Println(stock["tea"], stock["sugar"])

    for _, name := range []string{"tea", "sugar"} {
        if n, ok := stock[name]; !ok {
            fmt.Println(name, "- we do not sell this")
        } else if n == 0 {
            fmt.Println(name, "- sold out")
        }
    }
}
```

```text
0 0
tea - sold out
sugar - we do not sell this
```

Both give 0, but they mean completely different things. The second value, `ok`, tells you the difference.

## The nil map

```go
package main

import "fmt"

func main() {
    var m map[string]int
    fmt.Println(m["a"], len(m)) // reading is fine
    m["a"] = 1                  // writing is not
}
```
```text
0 0
panic: assignment to entry in nil map
```

A map that was only declared has no cloakroom behind it yet. Create it with `make(map[string]int)` or `map[string]int{}`. This often happens with a map inside a struct: the struct exists, but its map is still nil.

## Grouping

One line does a surprising amount of work here:

```go
package main

import (
    "fmt"
    "maps"
    "slices"
)

type Sale struct {
    City   string
    Amount int
}

func main() {
    sales := []Sale{{"Pune", 100}, {"Delhi", 70}, {"Pune", 50}, {"Agra", 30}}
    byCity := map[string][]Sale{}
    total := map[string]int{}
    for _, s := range sales {
        byCity[s.City] = append(byCity[s.City], s)
        total[s.City] += s.Amount
    }
    for _, city := range slices.Sorted(maps.Keys(byCity)) {
        fmt.Println(city, len(byCity[city]), "sales,", total[city])
    }
}
```

```text
Agra 1 sales, 30
Delhi 1 sales, 70
Pune 2 sales, 150
```

For a new city, `byCity[...]` gives a nil slice, and `append` works with it. So you do not have to ask whether the group already exists.

## Sorting by value

A map has no order. For a list of the best, take the keys, and sort them by what the map says about them:

```go
package main

import (
    "fmt"
    "maps"
    "slices"
    "strings"
)

func main() {
    votes := map[string]int{"tea": 12, "coffee": 30, "juice": 12, "water": 7}
    names := slices.Collect(maps.Keys(votes))
    slices.SortFunc(names, func(a, b string) int {
        if votes[a] != votes[b] {
            return votes[b] - votes[a] // more votes first
        }
        return strings.Compare(a, b) // the same number: by name
    })
    for i, n := range names[:3] {
        fmt.Println(i+1, n, votes[n])
    }
}
```

```text
1 coffee 30
2 juice 12
3 tea 12
```

The second rule for equal numbers matters. Without it, "tea" and "juice" would swap places from one start to the next, and your test would fail every other day.

## Changing a struct in a map

`m["a"].Age++` does not compile, because the value in a map has no fixed address: Go moves values around when the map grows. Take it out, change it, and put it back. Or store pointers:

```go
package main

import "fmt"

type User struct{ Logins int }

func main() {
    a := map[string]User{"asha": {}}
    u := a["asha"]
    u.Logins++
    a["asha"] = u

    b := map[string]*User{"asha": {}}
    b["asha"].Logins++
    fmt.Println(a["asha"].Logins, b["asha"].Logins)
}
```

```text
1 1
```

## Real-world use: join two lists

Orders contain only a customer number, and the names are in another list. This is one of the most frequent tasks in a backend. Build an index first, then go through the orders once:

```go
package main

import "fmt"

type Customer struct {
    ID   int
    Name string
}

type Order struct{ CustomerID, Total int }

func main() {
    customers := []Customer{{1, "Asha"}, {2, "Ravi"}}
    orders := []Order{{2, 300}, {1, 120}, {9, 50}}

    byID := make(map[int]Customer, len(customers))
    for _, c := range customers {
        byID[c.ID] = c
    }
    for _, o := range orders {
        c, ok := byID[o.CustomerID]
        if !ok {
            c.Name = "(unknown)"
        }
        fmt.Println(c.Name, o.Total)
    }
}
```

```text
Ravi 300
Asha 120
(unknown) 50
```

With 10,000 customers and 10,000 orders, a loop in a loop needs up to 100 million steps. The index needs 20,000.

## Common mistakes

- Writing to a nil map panics: `var m map[string]int; m["a"] = 1`. Create it with `map[string]int{}` or `make`.
- Relying on map iteration order.
- Using a slice as a key does not compile. Use a string or an array.
- Reading and writing one map from several goroutines without a lock crashes the program. Use `sync.Mutex` or `sync.Map`.

## Exercises

1. Count how often each character appears in a string and print the most common.
2. Group a slice of words by their length.
3. Find the items that appear in both of two slices.
4. Find the first non-repeating number in a slice in O(n).
5. Print a map's keys in sorted order.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

func main() {
    count := map[rune]int{}
    for _, r := range "mississippi" {
        count[r]++
    }
    var best rune
    for r, n := range count {
        if n > count[best] || n == count[best] && r < best {
            best = r
        }
    }
    fmt.Printf("%c %d\n", best, count[best])
}
```

```text
i 4
```

`i` and `s` both occur four times. The second part of the condition makes sure that the result is always the same.

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import "fmt"

func main() {
    groups := map[int][]string{}
    for _, w := range []string{"tea", "rice", "egg", "milk"} {
        groups[len(w)] = append(groups[len(w)], w)
    }
    fmt.Println(groups)
}
```

```text
map[3:[tea egg] 4:[rice milk]]
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

func common(a, b []int) []int {
    inA := map[int]bool{}
    for _, x := range a {
        inA[x] = true
    }
    var out []int
    for _, x := range b {
        if inA[x] {
            out = append(out, x)
            delete(inA, x) // list each one only once
        }
    }
    return out
}

func main() {
    fmt.Println(common([]int{1, 2, 3, 4}, []int{3, 5, 3, 1}))
}
```

```text
[3 1]
```

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import "fmt"

func firstSingle(nums []int) (int, bool) {
    count := map[int]int{}
    for _, n := range nums {
        count[n]++
    }
    for _, n := range nums {
        if count[n] == 1 {
            return n, true
        }
    }
    return 0, false
}

func main() {
    fmt.Println(firstSingle([]int{4, 5, 4, 7, 5}))
}
```

```text
7 true
```

The second loop goes through the *slice*, not through the map, because only the slice knows which one was first.

</details>

<details><summary>Solution to exercise 5</summary>

```go
package main

import (
    "fmt"
    "maps"
    "slices"
)

func main() {
    m := map[string]int{"b": 2, "c": 3, "a": 1}
    for _, k := range slices.Sorted(maps.Keys(m)) {
        fmt.Println(k, m[k])
    }
}
```

```text
a 1
b 2
c 3
```

</details>

```questions
[B] How do you find out whether a key exists?
With the second value: `v, ok := m[key]`. `ok` is false if the key is missing.
[B] How do you delete an entry?
`delete(m, key)`. If the key does not exist, nothing happens.
[B] Which types can be keys?
All types that can be compared with `==`: numbers, strings, booleans, pointers, arrays and structs of those. Slices, maps and functions cannot.
[B] What happens if you read a missing key from a Go map?
You get the zero value of the value type, with no error. Use `v, ok := m[k]` to tell a missing key apart from a stored zero.
[B] Are Go maps safe for concurrent use?
No. Concurrent writes, or a write during a read, crash with "concurrent map writes". Protect the map with a `sync.Mutex`/`sync.RWMutex`, or use `sync.Map` for read-heavy caches.
[I] What happens when you write to a nil map?
The program panics. Reading from it is allowed and gives zero values.
[I] Why does m["a"].Age = 5 not compile?
Values in a map have no stable address, because they can move when the map grows. Copy, change and store the value, or keep pointers in the map.
[A] Does a map become smaller when you delete entries?
The entries are gone, but the memory that the map has already taken is mostly kept for later. If a map was once huge and must shrink, copy the rest into a new one.
```

```quiz
[
  {"q": "What happens when you write to a nil map in Go?", "options": ["It creates the map", "It panics", "Nothing"], "answer": 1, "why": "A nil map can be read but not written. Create it with make or a literal first."},
  {"q": "What does v, ok := m[\"x\"] set ok to when x is missing?", "options": ["true", "false", "nil"], "answer": 1, "why": "ok reports whether the key was present."},
  {"q": "Which statement deletes the key \"a\" from map m?", "options": ["m.delete(\"a\")", "delete(m, \"a\")", "m[\"a\"] = nil"], "answer": 1, "why": "delete is a built-in function."}
]
```

::: compare
| | Python dict | Go map |
| --- | --- | --- |
| Create | `{"a": 1}` | `map[string]int{"a": 1}` |
| Missing key | `KeyError` (or `get` default) | Zero value; `v, ok := m[k]` |
| Delete | `del d[k]` | `delete(m, k)` |
| Order | Insertion order | Random |
| Count things | `Counter` | `m[k]++` |
:::
