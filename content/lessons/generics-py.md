Generic code works with many types while keeping type safety: one `max` function for ints and floats, one `Stack` for strings and numbers. Python gets there through type hints checked by tools; Go has real generics in the compiler since Go 1.18.

::: python
## Python is already generic at run time

A Python function works with any type that supports the operations it uses, so `largest` below handles ints, floats and strings with no extra code.

```python
def largest(items):
    best = items[0]
    for x in items[1:]:
        if x > best:
            best = x
    return best

print(largest([3, 9, 2]), largest([1.5, 0.2]), largest(["pear", "apple"]))
```

## Type hints with type variables

Type hints document what a function expects and let checkers such as `mypy` or your editor catch mistakes. A **type variable** says "whatever type goes in, the same type comes out". Python 3.12 added a short syntax with square brackets.

```python
from typing import TypeVar, Sequence

T = TypeVar("T")

def first(items: Sequence[T]) -> T:      # returns the same type the sequence holds
    return items[0]

def pairs(keys: list[str], values: list[int]) -> dict[str, int]:
    return dict(zip(keys, values))

print(first([10, 20]), first("hi"), pairs(["a", "b"], [1, 2]))
```

```python
# Python 3.12+ syntax for the same idea
def last[T](items: list[T]) -> T:
    return items[-1]

print(last([1, 2, 3]))
```

## Generic classes

```python
from typing import Generic, TypeVar

T = TypeVar("T")

class Stack(Generic[T]):
    def __init__(self) -> None:
        self._items: list[T] = []

    def push(self, item: T) -> None:
        self._items.append(item)

    def pop(self) -> T:
        return self._items.pop()

s: Stack[int] = Stack()
s.push(1)
s.push(2)
print(s.pop())
```

Python ignores these hints when it runs; they matter to tools. Run `mypy yourfile.py` to check them.

## Common mistakes

- Expecting Python to enforce hints at run time. It does not; use a checker.
- Over-using `Any`, which turns checking off.
- Writing `list[int]` in Python 3.8 or older; use `typing.List[int]` there.

## Practice

1. Add type hints to a `binary_search(items, target)` function.
2. Write a generic `Queue[T]` class with `enqueue` and `dequeue`.
3. Run `mypy` on a file that pushes a string onto a `Stack[int]` and read the error.

## Interview questions

<details><summary>Are Python type hints enforced?</summary>

No. The interpreter stores them but does not check them. Static checkers (mypy, pyright) and editors use them, and libraries such as Pydantic can validate data against them at run time.
</details>

```quiz-python
[
  {"q": "What does T = TypeVar(\"T\") let you express?", "options": ["A constant", "The same unknown type in several places", "A template string"], "answer": 1, "why": "first(items: Sequence[T]) -> T links input and output types."},
  {"q": "Who checks Python type hints?", "options": ["The interpreter at run time", "Tools such as mypy", "Nobody"], "answer": 1, "why": "Hints are for static checkers and editors."},
  {"q": "Which is Python 3.12 generic function syntax?", "options": ["def last<T>(items)", "def last[T](items: list[T]) -> T", "generic def last(T)"], "answer": 1, "why": "Square brackets after the name declare type parameters."}
]
```
:::

::: go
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

## Common mistakes

- Reaching for generics first. Start with concrete types or a small interface; add generics when you have real duplication.
- Using `any` as the constraint and then trying `<` or `+` on the values: the constraint must allow the operation.
- Methods cannot have their own type parameters; only the type can.

## Practice

1. Write `Filter[T any](items []T, keep func(T) bool) []T`.
2. Write `Keys[K comparable, V any](m map[K]V) []K`.
3. Convert the `Stack` from the Stacks lesson to work with any type (it already does: read it again and explain `var zero T`).

## Interview questions

<details><summary>What is the difference between any and comparable?</summary>

`any` allows every type but only lets you store and pass values. `comparable` restricts the type parameter to types that support `==` and `!=`, which is required for map keys and equality checks.
</details>

<details><summary>What does the ~ in ~int mean in a constraint?</summary>

"Any type whose underlying type is int", so named types such as `type UserID int` are allowed too. Without `~`, only `int` itself matches.
</details>

```quiz-go
[
  {"q": "Which constraint allows using < on type parameter T?", "options": ["any", "comparable", "cmp.Ordered"], "answer": 2, "why": "Ordered covers numbers and strings."},
  {"q": "How do you usually call func Largest[T cmp.Ordered](xs []T) T?", "options": ["Largest[int](nums)", "Largest(nums)", "Both work"], "answer": 2, "why": "Type arguments can be written but are usually inferred."},
  {"q": "Can a Go method declare its own type parameters?", "options": ["Yes", "No, only the type can", "Only on pointer receivers"], "answer": 1, "why": "Methods use the type's parameters."}
]
```
:::

::: compare
| | Python | Go |
| --- | --- | --- |
| Generic function | Any function + `TypeVar` hints | `func F[T any](x T)` |
| Checked by | mypy, editors | The compiler |
| Requiring operations | Protocols | Constraints (`comparable`, `cmp.Ordered`) |
| Generic class or type | `class Stack(Generic[T])` | `type Stack[T any] struct` |
:::
