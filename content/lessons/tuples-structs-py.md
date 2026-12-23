Often you need to keep a few related values together: a point's x and y, or a student's name, age and marks.

::: python
## Tuples

A tuple is an ordered group of values that cannot change. Use it for a fixed group of values, such as a function returning two results or a dictionary key made of several parts.

```python
point = (3, 4)
x, y = point                 # unpacking
single = (5,)                # the comma makes it a tuple
print(point[0], x, y, len(point), single)

record = ("Asha", 21, "Pune")
name, *rest = record         # name = "Asha", rest = [21, "Pune"]
print(name, rest)

locations = {(0, 0): "home"} # tuples can be dict keys; lists cannot
print(locations[(0, 0)])
```

## Named tuples and dataclasses

When the fields deserve names, use `namedtuple` for a read-only record or `@dataclass` for a record you change. `@dataclass` writes `__init__`, a readable printout and `==` for you; add `frozen=True` to make it immutable.

```python
from collections import namedtuple
from dataclasses import dataclass, field

Point = namedtuple("Point", ["x", "y"])
p = Point(3, 4)
print(p.x, p.y, p)

@dataclass
class Student:
    name: str
    age: int
    city: str = ""
    marks: list = field(default_factory=list)   # safe default for a list

s = Student("Asha", 21)
s.city = "Pune"
s.marks.extend([88, 92])
print(s)
```

## Copying: names refer to the same object

Assigning an object to a second name does not copy it. Both names refer to one object, so a change through either is visible through both. Use `copy.copy` or `dataclasses.replace` when you need a separate copy.

```python
from dataclasses import dataclass

@dataclass
class Point:
    x: int
    y: int

a = Point(1, 2)
b = a              # b and a are the SAME object
b.x = 99
print(a.x)         # 99
```

## Comparing

Tuples compare item by item, which makes them handy sort keys.

```python
print((1, 2) == (1, 2), (1, 2) < (1, 3))   # tuples compare item by item
```

## Choosing a tool

| Need | Use |
| --- | --- |
| Return two or three values | A tuple |
| Fixed record, read only | `namedtuple` or `@dataclass(frozen=True)` |
| Record you change | `@dataclass` |
| Dictionary key from several values | A tuple |

## Common mistakes

- `(5)` is just the number 5. A one-item tuple needs a comma: `(5,)`.
- Trying to change a tuple item raises `TypeError`.
- A dataclass field with a list default must use `field(default_factory=list)`.

## Practice

1. Return the minimum, maximum and average of a list as a tuple.
2. Create a `Book` dataclass with title, author and year. Sort a list of books by year.
3. Store distances between city pairs in a dict keyed by a tuple.

## Interview questions

<details><summary>Why can a tuple be a dictionary key but a list cannot?</summary>

Dictionary keys must be hashable, and a hash must never change. Tuples are immutable (as long as their items are), so their hash is stable. Lists can change, so Python refuses to hash them.
</details>

<details><summary>Tuple or list: when do you use which?</summary>

A tuple for a fixed-size record whose positions mean different things (x, y). A list for a variable-length collection of similar items. Tuples are also slightly smaller and faster.
</details>

```quiz-python
[
  {"q": "What is type((5,)) in Python?", "options": ["int", "tuple", "list"], "answer": 1, "why": "The trailing comma makes a one-item tuple."},
  {"q": "What does @dataclass generate for you?", "options": ["A database table", "__init__, __repr__ and __eq__", "A Go struct"], "answer": 1, "why": "dataclass writes the constructor, the printable form and equality from the field list."},
  {"q": "Which statement makes an immutable dataclass?", "options": ["@dataclass(frozen=True)", "@dataclass(const=True)", "@tuple"], "answer": 0, "why": "frozen=True blocks attribute assignment after creation."}
]
```
:::

::: go
## Structs

A struct is a type with named fields. It is Go's one tool for grouping values; Go has no tuples, but functions can return several values, which covers most uses. Fields not given a value get their zero value.

```go
package main

import "fmt"

type Point struct {
    X, Y int
}

type Student struct {
    Name  string
    Age   int
    City  string
    Marks []int
}

func main() {
    p := Point{3, 4}                            // by position
    s := Student{Name: "Asha", Age: 21}         // by name; other fields get zero values
    s.City = "Pune"
    s.Marks = append(s.Marks, 88, 92)
    fmt.Println(p.X, p.Y, s)
    fmt.Printf("%+v\n", s)                      // %+v shows field names

    locations := map[Point]string{{0, 0}: "home"} // structs of comparable fields can be map keys
    fmt.Println(locations[Point{0, 0}])
}
```

## Copying: structs are values

Assigning a struct copies every field, so the two variables are independent. To share one struct, take a pointer with `&`. Go lets you write `p.X` instead of `(*p).X`.

```go
package main

import "fmt"

type Point struct{ X, Y int }

func main() {
    a := Point{1, 2}
    b := a          // b is a full COPY of a
    b.X = 99
    fmt.Println(a.X) // 1

    p := &a          // p is a pointer to a
    p.X = 42         // Go lets you write p.X instead of (*p).X
    fmt.Println(a.X) // 42
}
```

Passing a struct to a function also copies it, so functions that must change a struct take a pointer.

## Comparing

Structs whose fields are all comparable can use `==`, and can be map keys.

```go
package main

import "fmt"

type Point struct{ X, Y int }

func main() {
    fmt.Println(Point{1, 2} == Point{1, 2})  // true: all fields equal
    // Structs containing slices or maps cannot use ==.
}
```

## Anonymous structs

For one-off groupings, such as table-driven tests, you can skip naming the type:

```go
package main

import "fmt"

func main() {
    tests := []struct {
        in   int
        want int
    }{
        {2, 4},
        {3, 9},
    }
    for _, t := range tests {
        fmt.Println(t.in*t.in == t.want)
    }
}
```

## Choosing a tool

| Need | Use |
| --- | --- |
| Return two or three values | Multiple return values |
| Fixed record | A struct, passed by value |
| Record you change | A struct, shared through a pointer |
| Map key from several values | A struct of comparable fields |

## Common mistakes

- Changing a struct inside `for _, s := range students` changes a copy. Use `students[i].Field = ...`.
- Lowercase field names are not visible outside the package, and `encoding/json` skips them.
- Structs containing slices or maps cannot be compared with `==`.

## Practice

1. Return the minimum, maximum and average of a slice as three return values.
2. Create a `Book` struct with title, author and year. Sort a slice of books by year with `sort.Slice`.
3. Write `func birthday(s *Student)` that adds one to the age, and show that the caller's student changes.
4. Store distances between city pairs in a map keyed by a struct.

## Interview questions

<details><summary>Are Go structs passed by value or by reference?</summary>

By value: the function receives a copy of every field. Pass a pointer (`*T`) to share one struct or to avoid copying a large one.
</details>

<details><summary>What are struct tags?</summary>

Strings after a field's type, such as `` `json:"name"` ``, that packages read through reflection. `encoding/json` uses them to choose key names and options such as `omitempty`.
</details>

```quiz-go
[
  {"q": "In Go, after b := a with a struct a, then b.X = 9, what is a.X?", "options": ["9", "Unchanged", "Nil"], "answer": 1, "why": "Assigning a struct copies it; a and b are separate."},
  {"q": "How do you create a pointer to a new Point struct?", "options": ["new Point(1, 2)", "&Point{1, 2}", "*Point{1, 2}"], "answer": 1, "why": "& takes the address of the composite literal."},
  {"q": "Can a struct with a slice field be a map key?", "options": ["Yes", "No, slices are not comparable", "Only if the slice is empty"], "answer": 1, "why": "Map keys must be comparable with ==."}
]
```
:::

::: compare
| | Python | Go |
| --- | --- | --- |
| Group values | Tuple, namedtuple, dataclass | Struct |
| Assign `b = a` | Same object | Full copy |
| Share one record | Default | Pointer `&a` |
| Several return values | Return a tuple | Multiple returns |
:::
