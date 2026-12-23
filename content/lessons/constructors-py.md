A constructor builds a new object and puts it in a valid starting state: required fields set, defaults filled in, bad input rejected.

::: python
## __init__ sets up the object

`__init__` receives the new object as `self` and sets its attributes. Validate the input there so an invalid object can never exist.

```python
class Product:
    def __init__(self, name, price, tags=None):
        if price < 0:
            raise ValueError("price cannot be negative")
        self.name = name
        self.price = price
        self.tags = tags if tags is not None else []   # never use a list as a default

p = Product("Pen", 20)
q = Product("Book", 250, ["reading"])
p.tags.append("office")
print(p.tags, q.tags)
```

## Alternative constructors

Python has one `__init__` per class; for other ways of building an object, add `@classmethod` factories.

```python
from datetime import date

class Person:
    def __init__(self, name, birth_year):
        self.name = name
        self.birth_year = birth_year

    @classmethod
    def from_string(cls, text):          # "Asha,2003"
        name, year = text.split(",")
        return cls(name, int(year))

    @classmethod
    def from_age(cls, name, age):
        return cls(name, date.today().year - age)

print(Person.from_string("Asha,2003").birth_year, Person.from_age("Om", 20).name)
```

## Dataclasses write __init__ for you

```python
from dataclasses import dataclass, field

@dataclass
class Order:
    item: str
    qty: int = 1
    notes: list = field(default_factory=list)

    def __post_init__(self):             # extra checks after the generated __init__
        if self.qty < 1:
            raise ValueError("qty must be at least 1")

print(Order("tea"), Order("cake", 2))
```

## __new__ (rarely needed)

`__new__` creates the object and `__init__` fills it in. You only override `__new__` for special cases such as immutable subclasses or singletons.

## Common mistakes

- Mutable default arguments (`def __init__(self, tags=[])`) are shared by every object.
- Doing slow work (network calls, big file reads) inside `__init__`; offer a factory method instead.
- Forgetting to call `super().__init__(...)` in a subclass, so the parent's attributes are never set.

## Practice

1. Write a `Rectangle` with a `square(side)` class method.
2. Make a `Temperature` dataclass that rejects values below -273.15.
3. Write `Point.from_tuple((x, y))` and `Point.origin()` factories.

## Interview questions

<details><summary>What is the difference between __new__ and __init__?</summary>

`__new__` is a static method that creates and returns the new object; `__init__` initialises an object that already exists and returns nothing. Most classes only need `__init__`.
</details>

```quiz-python
[
  {"q": "How do you offer a second way to build an object in Python?", "options": ["A second __init__", "A @classmethod factory", "Overloading"], "answer": 1, "why": "Only the last __init__ defined counts, so factories use @classmethod."},
  {"q": "Which dataclass hook runs right after the generated __init__?", "options": ["__post_init__", "__after__", "__setup__"], "answer": 0, "why": "__post_init__ is the place for validation."},
  {"q": "Why write tags=None instead of tags=[]?", "options": ["Style", "A [] default would be shared by every object", "Lists are not allowed"], "answer": 1, "why": "Defaults are evaluated once."}
]
```
:::

::: go
## Zero values first

Go has no special constructor syntax. Many types are designed so their **zero value is ready to use**: an empty `strings.Builder`, a `sync.Mutex`, a nil slice you can append to.

```go
package main

import (
    "fmt"
    "strings"
)

type Stats struct {
    Count int
    Total float64
}

func (s *Stats) Add(x float64) { s.Count++; s.Total += x }

func main() {
    var s Stats // usable without any setup
    s.Add(4)
    s.Add(6)
    var b strings.Builder // also ready to use
    b.WriteString("avg=")
    fmt.Println(b.String(), s.Total/float64(s.Count))
}
```

## NewT functions

When a type needs setup or validation, write a function called `NewT` that returns the value (or a pointer to it), often with an `error`.

```go
package main

import (
    "errors"
    "fmt"
)

type Product struct {
    Name  string
    Price int
    Tags  []string
}

func NewProduct(name string, price int) (*Product, error) {
    if price < 0 {
        return nil, errors.New("price cannot be negative")
    }
    return &Product{Name: name, Price: price, Tags: []string{}}, nil
}

func main() {
    p, err := NewProduct("Pen", 20)
    fmt.Println(p, err)
    _, err = NewProduct("Bad", -5)
    fmt.Println(err)
}
```

## Functional options

For many optional settings, the "functional options" pattern keeps calls readable and lets you add options later without breaking callers.

```go
package main

import (
    "fmt"
    "time"
)

type Server struct {
    Port    int
    Timeout time.Duration
}

type Option func(*Server)

func WithPort(p int) Option              { return func(s *Server) { s.Port = p } }
func WithTimeout(d time.Duration) Option { return func(s *Server) { s.Timeout = d } }

func NewServer(opts ...Option) *Server {
    s := &Server{Port: 8080, Timeout: 30 * time.Second} // defaults
    for _, opt := range opts {
        opt(s)
    }
    return s
}

func main() {
    fmt.Println(*NewServer())
    fmt.Println(*NewServer(WithPort(9000), WithTimeout(5*time.Second)))
}
```

## Common mistakes

- Forgetting to initialise a map field: writing to a nil map panics. Create maps in `NewT` or lazily before the first write.
- Returning a struct that holds a `sync.Mutex` by value: the lock gets copied. Return a pointer.
- Ignoring the error from a `NewT` that can fail.

## Practice

1. Write `NewRectangle(w, h float64) (*Rectangle, error)` that rejects negative sides.
2. Design a `Cache` type whose zero value is usable (create the map on the first `Set`).
3. Add a `WithMaxConnections(n int)` option to the server example.

## Interview questions

<details><summary>Why does Go prefer useful zero values?</summary>

A type that works without setup cannot be used "uninitialised" by mistake, needs no constructor call, and can be embedded in other structs freely. `sync.Mutex`, `bytes.Buffer` and `strings.Builder` all work this way.
</details>

```quiz-go
[
  {"q": "What is the naming convention for a Go constructor of type Product?", "options": ["Product()", "NewProduct()", "Product.new()"], "answer": 1, "why": "NewT is the standard name."},
  {"q": "What happens when you write to a map field that was never created?", "options": ["It is created automatically", "A panic", "Nothing"], "answer": 1, "why": "Writing to a nil map panics."},
  {"q": "What does the functional options pattern use?", "options": ["Functions that modify the struct being built", "Keyword arguments", "Reflection"], "answer": 0, "why": "Each Option is a func(*T) applied by the constructor."}
]
```
:::

::: compare
| | Python | Go |
| --- | --- | --- |
| Constructor | `__init__` | `NewT(...)` function (by convention) |
| Defaults | Default arguments | Zero values, options pattern |
| Several ways to build | `@classmethod` factories | Several `NewTFrom...` functions |
| Reject bad input | `raise ValueError` | Return `nil, err` |
:::
