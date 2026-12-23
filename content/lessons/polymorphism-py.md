Polymorphism means "many forms": one piece of code works with many types, as long as they all support the operations it needs. A drawing program calls `area()` on every shape without caring whether it is a circle or a square.

::: python
## Duck typing

"If it walks like a duck and quacks like a duck, it is a duck." Python does not check types before calling a method; any object that has the method works.

```python
class Circle:
    def __init__(self, r):
        self.r = r
    def area(self):
        return 3.14159 * self.r ** 2

class Square:
    def __init__(self, side):
        self.side = side
    def area(self):
        return self.side ** 2

def total_area(shapes):
    return sum(s.area() for s in shapes)     # works for anything with .area()

print(round(total_area([Circle(1), Square(2)]), 2))
```

## Abstract base classes

When you want to **require** a method, inherit from `ABC` and mark it `@abstractmethod`. Python then refuses to create objects that do not implement it.

```python
from abc import ABC, abstractmethod

class Shape(ABC):
    @abstractmethod
    def area(self): ...

    def describe(self):                       # shared code can call the abstract method
        return f"{type(self).__name__} with area {self.area():.2f}"

class Circle(Shape):
    def __init__(self, r):
        self.r = r
    def area(self):
        return 3.14159 * self.r ** 2

class Blob(Shape):
    pass                                      # forgot area()

print(Circle(2).describe())
try:
    Blob()
except TypeError as e:
    print("Error:", e)
```

## Protocols: duck typing with type hints

`typing.Protocol` describes "anything with these methods" for type checkers, without requiring inheritance. It is the closest thing to a Go interface.

```python
from typing import Protocol

class HasArea(Protocol):
    def area(self) -> float: ...

class Square:                       # does not inherit from HasArea
    def __init__(self, side: float):
        self.side = side
    def area(self) -> float:
        return self.side ** 2

def show(shape: HasArea) -> None:
    print(shape.area())

show(Square(3))                     # a checker such as mypy accepts this
```

## Common mistakes

- Checking `type(x) == Circle` everywhere instead of calling a shared method.
- Forgetting to implement an abstract method; the error appears only when you create the object.
- Using `isinstance` checks to pick behaviour: put the behaviour in each class instead.

## Practice

1. Add a `Triangle` shape and check that `total_area` still works unchanged.
2. Make an abstract `PaymentMethod` with `pay(amount)`, and `Card` and `UPI` implementations.
3. Write a `Protocol` called `Closable` and a function that closes a list of them.

## Interview questions

<details><summary>What is duck typing?</summary>

Deciding what an object can do by the methods it has, not by its declared type. Python calls the method and only fails, with `AttributeError`, if it is missing.
</details>

<details><summary>ABC or Protocol?</summary>

An ABC is nominal: classes must inherit from it, and it is enforced when objects are created. A Protocol is structural: any class with the right methods matches, and it is checked by static type checkers, not at runtime (unless marked `@runtime_checkable`).
</details>

```quiz-python
[
  {"q": "What happens when you create an object from a class that does not implement an @abstractmethod?", "options": ["It works", "TypeError", "A warning only"], "answer": 1, "why": "ABCs refuse to instantiate incomplete classes."},
  {"q": "Which describes duck typing?", "options": ["Types are checked at compile time", "Any object with the needed methods works", "Classes must share a parent"], "answer": 1, "why": "Behaviour matters, not declared type."},
  {"q": "Does a class need to inherit from a Protocol to match it?", "options": ["Yes", "No", "Only with @dataclass"], "answer": 1, "why": "Protocols are structural."}
]
```
:::

::: go
## Interfaces

An **interface** lists method signatures. Any type that has those methods **automatically** satisfies the interface; there is no `implements` keyword. This is duck typing checked by the compiler.

```go
package main

import (
    "fmt"
    "math"
)

type Shape interface {
    Area() float64
}

type Circle struct{ R float64 }
type Square struct{ Side float64 }

func (c Circle) Area() float64 { return math.Pi * c.R * c.R }
func (s Square) Area() float64 { return s.Side * s.Side }

func totalArea(shapes []Shape) float64 {
    total := 0.0
    for _, s := range shapes {
        total += s.Area()
    }
    return total
}

func main() {
    shapes := []Shape{Circle{1}, Square{2}}
    fmt.Printf("%.2f\n", totalArea(shapes))
}
```

**Keep interfaces small.** The standard library's most useful interfaces have one or two methods: `io.Reader`, `io.Writer`, `fmt.Stringer`, `error`. Define interfaces where they are **used**, not where types are defined.

## Type assertions and type switches

An interface value holds a concrete type and value. A **type assertion** gets the concrete value back; a **type switch** branches on it.

```go
package main

import "fmt"

type Shape interface{ Area() float64 }
type Circle struct{ R float64 }
type Square struct{ Side float64 }

func (c Circle) Area() float64 { return 3.14159 * c.R * c.R }
func (s Square) Area() float64 { return s.Side * s.Side }

func describe(s Shape) string {
    switch v := s.(type) {
    case Circle:
        return fmt.Sprintf("circle of radius %.1f", v.R)
    case Square:
        return fmt.Sprintf("square of side %.1f", v.Side)
    default:
        return "unknown shape"
    }
}

func main() {
    var s Shape = Square{3}
    if sq, ok := s.(Square); ok { // the ok form never panics
        fmt.Println("side:", sq.Side)
    }
    fmt.Println(describe(Circle{2}), "|", describe(s))
}
```

## Pointer receivers and interfaces

If the methods have pointer receivers, only the **pointer** type satisfies the interface.

```go
package main

import "fmt"

type Counter interface{ Inc() }

type Clicks struct{ n int }

func (c *Clicks) Inc() { c.n++ }

func main() {
    c := &Clicks{}
    var ctr Counter = c // Clicks{} (not a pointer) would not compile here
    ctr.Inc()
    ctr.Inc()
    fmt.Println(c.n)
}
```

## The empty interface: any

`any` (an alias for `interface{}`) has no methods, so every type satisfies it. Use it sparingly; generics are usually better.

## Common mistakes

- Big interfaces with many methods: hard to implement and hard to mock in tests.
- A value type not satisfying an interface because its methods have pointer receivers.
- A nil pointer stored in an interface makes the interface **non-nil**. Return a literal `nil` for "no value".
- A type assertion without `ok` on the wrong type panics.

## Practice

1. Add a `Triangle` type and check that `totalArea` works unchanged.
2. Define a `PaymentMethod` interface with `Pay(amount int) error`, and `Card` and `UPI` implementations.
3. Write a function that takes an `io.Writer` and use it with both `os.Stdout` and a `strings.Builder`.
4. Add a compile-time check that `*Clicks` implements `Counter`: `var _ Counter = (*Clicks)(nil)`.

## Interview questions

<details><summary>How does a Go type implement an interface?</summary>

Implicitly: if it has all the interface's methods with matching signatures, it satisfies the interface. No declaration is needed, so types can satisfy interfaces defined later, in other packages.
</details>

<details><summary>When is an interface value nil?</summary>

Only when both its type and its value are nil. An interface holding a nil `*T` has a type, so `err != nil` is true even though the pointer inside is nil.
</details>

```quiz-go
[
  {"q": "How does a type declare that it implements an interface?", "options": ["implements keyword", "It does not need to: having the methods is enough", "By embedding the interface"], "answer": 1, "why": "Go interfaces are satisfied implicitly."},
  {"q": "Methods use pointer receivers. Which satisfies the interface?", "options": ["T", "*T", "Both"], "answer": 1, "why": "The method set of T does not include pointer-receiver methods."},
  {"q": "What does v, ok := x.(int) do if x holds a string?", "options": ["Panics", "ok is false and v is 0", "Converts the string"], "answer": 1, "why": "The ok form reports failure instead of panicking."}
]
```
:::

::: compare
| | Python | Go |
| --- | --- | --- |
| Mechanism | Duck typing, ABCs, Protocols | Interfaces (implicit) |
| Checked | At run time (or by mypy) | At compile time |
| Require methods | `@abstractmethod` | Interface method list |
| Branch on type | `isinstance`, `match` | Type switch |
:::
