Both languages let your own types plug into built-in features: printing, comparing, sorting, looping and arithmetic. You do it by writing methods with agreed names.

::: python
## Dunder methods

Methods with double underscores ("dunder" methods) are called by Python when you use built-in syntax: `len(x)` calls `x.__len__()`, `a + b` calls `a.__add__(b)`.

| Syntax | Method |
| --- | --- |
| `print(x)`, `str(x)` | `__str__` |
| REPL display, `repr(x)` | `__repr__` |
| `len(x)` | `__len__` |
| `x[i]`, `x[i] = v` | `__getitem__`, `__setitem__` |
| `v in x` | `__contains__` |
| `for v in x` | `__iter__` |
| `a == b`, `a < b` | `__eq__`, `__lt__` |
| `hash(x)`, dict key | `__hash__` |
| `a + b`, `a * b` | `__add__`, `__mul__` |
| `x()` | `__call__` |
| `with x:` | `__enter__`, `__exit__` |

## A Vector that behaves like a built-in

```python
class Vector:
    def __init__(self, x, y):
        self.x, self.y = x, y

    def __repr__(self):                  # for developers: ideally recreates the object
        return f"Vector({self.x}, {self.y})"

    def __add__(self, other):
        return Vector(self.x + other.x, self.y + other.y)

    def __mul__(self, k):
        return Vector(self.x * k, self.y * k)

    def __eq__(self, other):
        return (self.x, self.y) == (other.x, other.y)

    def __hash__(self):
        return hash((self.x, self.y))

    def __abs__(self):
        return (self.x ** 2 + self.y ** 2) ** 0.5

v = Vector(3, 4)
print(v + Vector(1, 1), v * 2, abs(v), v == Vector(3, 4), {v})
```

## A container you can index, measure and loop over

```python
class Playlist:
    def __init__(self, *songs):
        self._songs = list(songs)

    def __len__(self):
        return len(self._songs)

    def __getitem__(self, i):            # also makes slicing and for-loops work
        return self._songs[i]

    def __contains__(self, song):
        return song in self._songs

p = Playlist("Intro", "Rain", "Outro")
print(len(p), p[0], p[-1], "Rain" in p, [s.upper() for s in p])
```

## Sorting your objects

Define `__lt__` (and `__eq__`), or use `functools.total_ordering` to fill in the rest. For one-off sorts, a `key=` function is simpler.

```python
from functools import total_ordering

@total_ordering
class Version:
    def __init__(self, text):
        self.parts = tuple(int(p) for p in text.split("."))
    def __eq__(self, other):
        return self.parts == other.parts
    def __lt__(self, other):
        return self.parts < other.parts
    def __repr__(self):
        return ".".join(map(str, self.parts))

print(sorted([Version("1.10.0"), Version("1.2.3"), Version("1.9")]))
print(Version("2.0") >= Version("1.9"))
```

## Common mistakes

- Defining `__eq__` without `__hash__` makes objects unhashable.
- `__str__` and `__repr__` mixed up: `__repr__` is for developers and debugging, `__str__` for end users. If only one, write `__repr__`.
- Returning a plain value instead of `NotImplemented` from `__add__` when the other type is not supported.

## Practice

1. Give a `Money` class `__add__`, `__eq__`, `__lt__` and `__repr__`.
2. Make a `Matrix` class support `m[i][j]` and `len(m)`.
3. Write a `Timer` class usable with `with Timer():` that prints the elapsed time.

## Interview questions

<details><summary>What is the difference between __str__ and __repr__?</summary>

`__str__` gives a readable form for users (`print`). `__repr__` gives an unambiguous form for developers, ideally valid code that recreates the object; it is used in the REPL, in containers and when `__str__` is missing.
</details>

```quiz-python
[
  {"q": "Which method does len(x) call?", "options": ["__size__", "__len__", "__count__"], "answer": 1, "why": "Built-ins call the matching dunder method."},
  {"q": "What does @total_ordering need from you?", "options": ["All six comparison methods", "__eq__ and one of __lt__, __le__, __gt__, __ge__", "Only __hash__"], "answer": 1, "why": "It derives the remaining comparisons."},
  {"q": "Which method makes obj usable in a with statement?", "options": ["__with__", "__enter__ and __exit__", "__open__"], "answer": 1, "why": "Context managers implement __enter__ and __exit__."}
]
```
:::

::: go
## Small standard interfaces

Go has no operator overloading. Instead, your types plug into the standard library by implementing small interfaces.

| Interface | Method | Used by |
| --- | --- | --- |
| `fmt.Stringer` | `String() string` | `fmt.Println`, `%v`, `%s` |
| `error` | `Error() string` | Error handling everywhere |
| `sort.Interface` | `Len`, `Less`, `Swap` | `sort.Sort` |
| `io.Reader` / `io.Writer` | `Read(p []byte)`, `Write(p []byte)` | Files, network, buffers |
| `json.Marshaler` | `MarshalJSON() ([]byte, error)` | `encoding/json` |

## fmt.Stringer

```go
package main

import (
    "fmt"
    "math"
)

type Vector struct{ X, Y float64 }

func (v Vector) String() string { return fmt.Sprintf("Vector(%g, %g)", v.X, v.Y) }

// No operator overloading: write methods instead of + and *.
func (v Vector) Add(o Vector) Vector      { return Vector{v.X + o.X, v.Y + o.Y} }
func (v Vector) Scale(k float64) Vector   { return Vector{v.X * k, v.Y * k} }
func (v Vector) Length() float64          { return math.Hypot(v.X, v.Y) }

func main() {
    v := Vector{3, 4}
    fmt.Println(v.Add(Vector{1, 1}), v.Scale(2), v.Length())
    fmt.Println(v == Vector{3, 4}) // == works for structs of comparable fields
}
```

## Sorting your types

`slices.SortFunc` with a comparison function is the modern way; `sort.Interface` is the classic one.

```go
package main

import (
    "cmp"
    "fmt"
    "slices"
    "sort"
)

type Person struct {
    Name string
    Age  int
}

type ByAge []Person

func (a ByAge) Len() int           { return len(a) }
func (a ByAge) Less(i, j int) bool { return a[i].Age < a[j].Age }
func (a ByAge) Swap(i, j int)      { a[i], a[j] = a[j], a[i] }

func main() {
    people := []Person{{"Asha", 30}, {"Om", 22}, {"Riya", 27}}
    sort.Sort(ByAge(people))
    fmt.Println(people)

    slices.SortFunc(people, func(a, b Person) int { return cmp.Compare(a.Name, b.Name) })
    fmt.Println(people)
}
```

## Looping over your own type

Go 1.23 added **range-over-func iterators**: a method returning `iter.Seq[T]` can be used in a `for ... range` loop.

```go
package main

import (
    "fmt"
    "iter"
)

type Playlist struct{ songs []string }

func (p Playlist) All() iter.Seq[string] {
    return func(yield func(string) bool) {
        for _, s := range p.songs {
            if !yield(s) { // stop if the loop body breaks
                return
            }
        }
    }
}

func main() {
    p := Playlist{[]string{"Intro", "Rain", "Outro"}}
    for s := range p.All() {
        fmt.Println(s)
    }
}
```

## Common mistakes

- `String()` with a pointer receiver, then printing a value: `fmt` will not find the method. Use a value receiver for `String`.
- Calling `fmt.Sprint(v)` inside `v.String()` causes infinite recursion. Format the fields instead.
- Expecting `+` to work on your struct types; write a method.

## Practice

1. Give a `Money` type a `String()` method that prints `₹12.50` from paise.
2. Sort a slice of `Version` structs (`Major, Minor, Patch`) with `slices.SortFunc`.
3. Write a type that implements `io.Writer` and counts the bytes written to it.

## Interview questions

<details><summary>Does Go support operator overloading?</summary>

No. Operators work only on built-in types. Go code uses methods (`a.Add(b)`) and small interfaces such as `fmt.Stringer` instead, which keeps the meaning of an operator obvious.
</details>

```quiz-go
[
  {"q": "Which method lets fmt.Println print your type nicely?", "options": ["ToString()", "String() string", "Format()"], "answer": 1, "why": "Types implementing fmt.Stringer are printed with their String method."},
  {"q": "Which three methods make up sort.Interface?", "options": ["Len, Less, Swap", "Size, Compare, Move", "Count, Before, Swap"], "answer": 0, "why": "sort.Sort calls Len, Less and Swap."},
  {"q": "How do you add two Vector structs in Go?", "options": ["v + w", "v.Add(w) with a method you write", "add(v, w) built in"], "answer": 1, "why": "Go has no operator overloading."}
]
```
:::

::: compare
| Feature | Python | Go |
| --- | --- | --- |
| Printing | `__str__`, `__repr__` | `String() string` |
| Operators | `__add__`, `__mul__`... | Not available; methods |
| Sorting | `__lt__` or `key=` | `slices.SortFunc`, `sort.Interface` |
| Looping | `__iter__` | `iter.Seq` (Go 1.23+) |
| Equality | `__eq__` | `==` on comparable structs |
:::
