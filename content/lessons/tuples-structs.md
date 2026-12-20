Often you need to keep a few related values together: a point's x and y, a student's name and marks. Python offers **tuples**, **named tuples** and **dataclasses**. Go uses one tool for all of these: the **struct**.

## Tuples (Python)

A tuple is like a list that cannot change. Use it for a fixed group of values.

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

## Structs (Go)

A struct is a type with named fields. Go has no tuples, but functions can return several values, which covers most uses.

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

## Named records in Python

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

`@dataclass` writes `__init__`, a readable printout and `==` for you. Add `frozen=True` to make it immutable like a tuple.

## Copying: values vs references

This is where the two languages differ most.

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

In Go, assigning a struct copies every field. To share one struct, use a pointer (`&a`). Passing a struct to a function also copies it, so functions that must change a struct take a pointer.

## Comparing

```python
print((1, 2) == (1, 2), (1, 2) < (1, 3))   # tuples compare item by item
```

```go
package main

import "fmt"

type Point struct{ X, Y int }

func main() {
    fmt.Println(Point{1, 2} == Point{1, 2})  // true: all fields equal
    // Structs containing slices or maps cannot use ==.
}
```

## Anonymous structs (Go)

For one-off groupings, such as test cases, you can skip naming the type:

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

| Need | Python | Go |
| --- | --- | --- |
| Return two or three values | Tuple | Multiple return values |
| Fixed record, read only | `namedtuple`, frozen dataclass | Struct (pass by value) |
| Record you change | `@dataclass` | Struct, shared through a pointer |
| Use as a dictionary key | Tuple | Struct of comparable fields |

## Common mistakes

- **Python:** `(5)` is just the number 5. A one-item tuple needs a comma: `(5,)`.
- **Python:** trying to change a tuple item raises `TypeError`.
- **Go:** changing a struct inside a `for _, s := range students` loop changes a copy. Use `students[i].Field = ...`.
- **Go:** lowercase field names are not visible outside the package, and are skipped by `encoding/json`.

## Practice

1. Return the minimum, maximum and average of a list as a tuple (Python) and as three return values (Go).
2. Create a `Book` record with title, author and year. Sort a list of books by year.
3. In Go, write `func birthday(s *Student)` that adds one to the age, and show that the caller's student changes.
4. Store distances between city pairs in a dict/map keyed by a tuple/struct.

## Interview questions

<details><summary>Why can a tuple be a dictionary key but a list cannot?</summary>

Dictionary keys must be hashable, and a hash must never change. Tuples are immutable (as long as their items are), so their hash is stable. Lists can change, so Python refuses to hash them.
</details>

<details><summary>Are Go structs passed by value or by reference?</summary>

By value: the function receives a copy of every field. Pass a pointer (`*T`) to share one struct or to avoid copying a large one.
</details>

```quiz
[
  {"q": "What is type((5,)) in Python?", "options": ["int", "tuple", "list"], "answer": 1, "why": "The trailing comma makes a one-item tuple."},
  {"q": "In Go, after b := a with a struct a, then b.X = 9, what is a.X?", "options": ["9", "Unchanged", "Nil"], "answer": 1, "why": "Assigning a struct copies it; a and b are separate."},
  {"q": "What does @dataclass generate for you?", "options": ["A database table", "__init__, __repr__ and __eq__", "A Go struct"], "answer": 1, "why": "dataclass writes the constructor, the printable form and equality from the field list."}
]
```
