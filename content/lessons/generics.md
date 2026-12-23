Generic code works with many types while keeping type safety: one `max` function for ints and floats, one `Stack` for strings and numbers. Python gets there through type hints checked by tools; Go has real generics in the compiler since Go 1.18.

## The problem it solves

You write a function that finds the largest number in a `[]int`. Then you need the same for `float64`, then for text. Three times the same code, with a different type name. Before Go 1.18, you had to copy it, or give up all type checks with `any`. **Generics** let you write it once, with a gap where the type belongs.

**An analogy.** A box factory does not build a separate machine for shoes, books and glasses. It has one machine, and the order says what goes in. But "a box for shoes" is still a different thing from "a box for books", and nobody mixes them up. That is the point: *one* plan, and still strict checks.

## Type parameters

A generic function lists **type parameters** in square brackets, each with a **constraint** saying what the type must support.

```go
package main

import (
    "cmp"
    "fmt"
)

// Largest works for any ordered type: ints, floats, strings.
func Largest[T cmp.Ordered](items []T) T {
    best := items[0]
    for _, x := range items[1:] {
        if x > best {
            best = x
        }
    }
    return best
}

func Map[T, U any](items []T, f func(T) U) []U {
    out := make([]U, 0, len(items))
    for _, x := range items {
        out = append(out, f(x))
    }
    return out
}

func main() {
    fmt.Println(Largest([]int{3, 9, 2}), Largest([]float64{1.5, 0.2}), Largest([]string{"pear", "apple"}))
    lengths := Map([]string{"go", "rust"}, func(s string) int { return len(s) })
    fmt.Println(lengths)
}
```

Go usually **infers** the type arguments, so you call `Largest(nums)`, not `Largest[int](nums)`.

## Constraints

| Constraint | Allows |
| --- | --- |
| `any` | Every type; only assignment and passing around |
| `comparable` | Types usable with `==`, `!=`, and as map keys |
| `cmp.Ordered` | Types usable with `< <= > >=`: numbers and strings |
| Your own interface | A type set, for example `~int \| ~float64` |

```go
package main

import "fmt"

type Number interface {
    ~int | ~int64 | ~float64 // ~ includes named types such as "type Celsius float64"
}

func Sum[T Number](nums []T) T {
    var total T
    for _, n := range nums {
        total += n
    }
    return total
}

type Celsius float64

func main() {
    fmt.Println(Sum([]int{1, 2, 3}), Sum([]Celsius{20.5, 21.5}))
}
```

## Generic types

```go
package main

import "fmt"

type Pair[K comparable, V any] struct {
    Key   K
    Value V
}

type Set[T comparable] map[T]struct{}

func (s Set[T]) Add(v T)           { s[v] = struct{}{} }
func (s Set[T]) Has(v T) bool      { _, ok := s[v]; return ok }

func main() {
    p := Pair[string, int]{"age", 21}
    s := Set[string]{}
    s.Add("go")
    fmt.Println(p, s.Has("go"), s.Has("rust"))
}
```

The standard `slices` and `maps` packages (`slices.Sort`, `slices.Contains`, `maps.Keys`) are built with generics.

## Reading the signature

```go
package main

import "fmt"

func First[T any](items []T, def T) T {
    if len(items) == 0 {
        return def
    }
    return items[0]
}

func main() {
    fmt.Println(First([]int{7, 8}, 0), First([]string{}, "nobody"))
    n := First([]int{7}, 0) + 1 // n is a real int
    fmt.Println(n)
}
```

```text
7 nobody
8
```

Read `[T any]` as: "for any type, let us call it T". After that, `T` stands for the same type everywhere. Nobody has to write `First[int](...)`, since Go sees it from the arguments. And because the result is really an `int`, you can calculate with it. With `any`, you would first have to ask for the type.

## What may I do with a T?

Inside the function, you may only do what *all* allowed types can do. `any` promises nothing, so you can only move values around. With a **constraint**, you ask for more:

```go
package main

import (
    "cmp"
    "fmt"
)

type Number interface {
    ~int | ~int64 | ~float64
}

func Sum[T Number](nums []T) T {
    var sum T // the zero value of T
    for _, n := range nums {
        sum += n
    }
    return sum
}

func Largest[T cmp.Ordered](first T, rest ...T) T {
    best := first
    for _, x := range rest {
        if x > best {
            best = x
        }
    }
    return best
}

type Rupees int

func main() {
    fmt.Println(Sum([]float64{1.5, 2}), Sum([]Rupees{10, 20}))
    fmt.Println(Largest(3, 9, 4), Largest("tea", "rice"))
}
```

```text
3.5 30
9 tea
```

| Constraint | Allows |
| --- | --- |
| `any` | Storing and passing on |
| `comparable` | `==`, `!=`, keys of a map |
| `cmp.Ordered` | Also `<` and `>` |
| Your own list | Everything that all types in the list can do |

`Largest` asks for the first element separately. So it cannot be called without any value, and there is no awkward question about the largest of nothing.

## The three classics

Nearly every project has these. They show how two type parameters work together:

```go
package main

import "fmt"

func Map[A, B any](in []A, f func(A) B) []B {
    out := make([]B, 0, len(in))
    for _, x := range in {
        out = append(out, f(x))
    }
    return out
}

func GroupBy[T any, K comparable](in []T, key func(T) K) map[K][]T {
    out := map[K][]T{}
    for _, x := range in {
        k := key(x)
        out[k] = append(out[k], x)
    }
    return out
}

func main() {
    words := []string{"tea", "rice", "egg"}
    fmt.Println(Map(words, func(s string) int { return len(s) }))
    fmt.Println(GroupBy(words, func(s string) int { return len(s) }))
}
```

```text
[3 4 3]
map[3:[tea egg] 4:[rice]]
```

## When not to use them

Generics are for *containers* and for *algorithms that do not care about the type*. If the behaviour differs from type to type, use an interface. Compare:

- "Do the same with every kind of element" → generics: sorting, filtering, a cache.
- "Everyone does it in their own way" → interface: paying, saving, drawing.

A good order: write the function for one type. When you need it for the second type, wait. When the third arrives, make it generic. And first look into `slices` and `maps`, where most of it already exists.

## Real-world use: a cache with an expiry

```go
package main

import (
    "fmt"
    "sync"
    "time"
)

type entry[V any] struct {
    value V
    until time.Time
}

type Cache[K comparable, V any] struct {
    mu   sync.Mutex
    data map[K]entry[V]
    ttl  time.Duration
}

func NewCache[K comparable, V any](ttl time.Duration) *Cache[K, V] {
    return &Cache[K, V]{data: map[K]entry[V]{}, ttl: ttl}
}

func (c *Cache[K, V]) Set(k K, v V) {
    c.mu.Lock()
    defer c.mu.Unlock()
    c.data[k] = entry[V]{v, time.Now().Add(c.ttl)}
}

func (c *Cache[K, V]) Get(k K) (V, bool) {
    c.mu.Lock()
    defer c.mu.Unlock()
    e, ok := c.data[k]
    if !ok || time.Now().After(e.until) {
        delete(c.data, k)
        var zero V
        return zero, false
    }
    return e.value, true
}

func main() {
    prices := NewCache[string, int](20 * time.Millisecond)
    prices.Set("tea", 20)
    fmt.Println(prices.Get("tea"))
    time.Sleep(30 * time.Millisecond)
    fmt.Println(prices.Get("tea"))
}
```

```text
20 true
0 false
```

One implementation, and the compiler still prevents you from putting a text into the price cache. Here you have to write the types in `NewCache[string, int]`, because there is no argument from which Go could see them.

## Common mistakes

- Reaching for generics first. Start with concrete types or a small interface; add generics when you have real duplication.
- Using `any` as the constraint and then trying `<` or `+` on the values: the constraint must allow the operation.
- Methods cannot have their own type parameters; only the type can.

## Exercises

1. Write `Filter[T any](items []T, keep func(T) bool) []T`.
2. Write `Keys[K comparable, V any](m map[K]V) []K`.
3. Convert the `Stack` from the Stacks lesson to work with any type (it already does: read it again and explain `var zero T`).

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

func Filter[T any](items []T, keep func(T) bool) []T {
    var out []T
    for _, x := range items {
        if keep(x) {
            out = append(out, x)
        }
    }
    return out
}

func main() {
    fmt.Println(Filter([]int{1, 2, 3, 4}, func(n int) bool { return n%2 == 0 }))
    fmt.Println(Filter([]string{"tea", "rice"}, func(s string) bool { return len(s) > 3 }))
}
```

```text
[2 4]
[rice]
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "fmt"
    "slices"
)

func Keys[K comparable, V any](m map[K]V) []K {
    out := make([]K, 0, len(m))
    for k := range m {
        out = append(out, k)
    }
    return out
}

func main() {
    keys := Keys(map[string]int{"b": 1, "a": 2})
    slices.Sort(keys)
    fmt.Println(keys)
}
```

```text
[a b]
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

type Stack[T any] struct{ items []T }

func (s *Stack[T]) Push(x T) { s.items = append(s.items, x) }

func (s *Stack[T]) Pop() (T, bool) {
    var zero T
    if len(s.items) == 0 {
        return zero, false
    }
    last := len(s.items) - 1
    x := s.items[last]
    s.items[last] = zero
    s.items = s.items[:last]
    return x, true
}

func main() {
    var s Stack[string]
    s.Push("a")
    fmt.Println(s.Pop())
    fmt.Println(s.Pop())
}
```

```text
a true
 false
```

`var zero T` is needed because the function has to return *something* when the stack is empty, and nobody knows whether `nil`, `0` or `""` would be right for T. The same `zero` clears the old place, so that the garbage collector can free the value.

</details>

```questions
[B] What are generics?
Functions and types with a placeholder for a type. One implementation works for many types, and the compiler still checks each use.
[B] Why write generics instead of any?
With `any` you lose the type: you need assertions, and mistakes appear only at runtime. With generics the compiler finds them.
[I] What is a constraint?
An interface that says which types are allowed for a type parameter, and so what you may do with their values.
[I] When do you prefer an interface to generics?
When different types behave differently. Generics are for the same behaviour on different types.
[I] Can a method have its own type parameters?
Since Go 1.27, yes: `func (b Box[T]) Map[U any](f func(T) U) Box[U]`. In older versions, a method could only use the parameters of its type, so you will still see functions such as `Map` for this. A method of an interface cannot have type parameters.
[I] What is the difference between any and comparable?
`any` allows every type but only lets you store and pass values. `comparable` restricts the type parameter to types that support `==` and `!=`, which is required for map keys and equality checks.
[I] What does the ~ in ~int mean in a constraint?
"Any type whose underlying type is int", so named types such as `type UserID int` are allowed too. Without `~`, only `int` itself matches.
[A] How does Go implement generics?
It creates versions for groups of types with the same memory layout, and passes a small dictionary with type information. This keeps programs small, but calls of methods on a T can be a little slower than with concrete types.
```

```quiz
[
  {"q": "Which constraint allows using < on type parameter T?", "options": ["any", "comparable", "cmp.Ordered"], "answer": 2, "why": "Ordered covers numbers and strings."},
  {"q": "How do you usually call func Largest[T cmp.Ordered](xs []T) T?", "options": ["Largest[int](nums)", "Largest(nums)", "Both work"], "answer": 2, "why": "Type arguments can be written but are usually inferred."},
  {"q": "Can a Go method declare its own type parameters?", "options": ["Yes", "No, only the type can", "Only on pointer receivers"], "answer": 1, "why": "Methods use the type's parameters."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| Generic function | Any function + `TypeVar` hints | `func F[T any](x T)` |
| Checked by | mypy, editors | The compiler |
| Requiring operations | Protocols | Constraints (`comparable`, `cmp.Ordered`) |
| Generic class or type | `class Stack(Generic[T])` | `type Stack[T any] struct` |
:::
