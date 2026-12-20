A variable is a name for a value, so you can use the value later and change it. Python and Go create variables differently, and that difference shapes how you write each language.

## Creating variables

```python
age = 21
name = "Asha"
price = 99.5
is_member = True

age = age + 1        # change the value
print(name, age, price, is_member)
```

```go
package main

import "fmt"

func main() {
    var age int = 21       // full form: var name type = value
    name := "Asha"         // short form: Go works out the type
    price := 99.5
    isMember := true

    age = age + 1          // = changes an existing variable
    fmt.Println(name, age, price, isMember)
}
```

In Python, writing `name = value` creates the variable. In Go, you create it once with `var` or `:=`, and later change it with plain `=`.

> **Rule of thumb in Go:** use `:=` inside functions. Use `var` when you want the zero value, or at package level, where `:=` is not allowed.

## Dynamic vs static typing

Python lets a name point to any type of value, even a different type later:

```python
x = 10
print(type(x))     # <class 'int'>
x = "ten"          # fine: x now refers to a string
print(type(x))     # <class 'str'>
```

Go fixes the type when the variable is created. Putting a string into an `int` variable is a compile error, caught before the program runs:

```go
x := 10
x = "ten"   // does not compile: cannot use "ten" (untyped string constant) as int value
```

Static types catch mistakes early. Dynamic types make quick experiments easier.

## Zero values in Go

A Go variable created without a value gets the **zero value** for its type. Python has no such idea: a name must be given a value before it is used.

```go
package main

import "fmt"

func main() {
    var count int
    var price float64
    var name string
    var ready bool
    fmt.Println(count, price, name == "", ready) // 0 0 true false
}
```

```python
count = 0          # Python: you always set a starting value
name = ""
ready = False
value = None       # None means "no value yet"
print(count, name == "", ready, value)
```

## Several variables at once

```python
a, b = 1, 2
a, b = b, a          # swap without a temporary variable
x = y = 0            # both names refer to 0
print(a, b, x, y)
```

```go
package main

import "fmt"

func main() {
    a, b := 1, 2
    a, b = b, a       // swap works the same way
    var x, y int      // both start at 0
    fmt.Println(a, b, x, y)
}
```

## Constants

A constant is a value that must never change.

```python
MAX_USERS = 100      # Python has no real constants.
PI = 3.14159         # CAPITAL names are a promise not to change them.
print(MAX_USERS, PI)
```

```go
package main

import "fmt"

const MaxUsers = 100 // the compiler stops anyone changing this
const Pi = 3.14159

const (
    Small = iota     // iota counts up: 0, 1, 2
    Medium
    Large
)

func main() {
    fmt.Println(MaxUsers, Pi, Small, Medium, Large)
}
```

`iota` is Go's way of numbering related constants, like an `enum` in C.

## Naming rules

| Rule | Python | Go |
| --- | --- | --- |
| Allowed characters | Letters, digits, `_`; cannot start with a digit | Same |
| Style | `snake_case`: `total_price` | `camelCase`: `totalPrice` |
| Case matters | `Age` and `age` are different | Same, and a capital first letter makes a name visible to other packages |
| Unused variables | Allowed | Compile error inside functions |

## Common mistakes

- **Go:** using `:=` when the variable already exists in the same block: `no new variables on left side of :=`. Use `=`.
- **Go:** declaring a variable and never using it. Go will not compile. Delete it, or assign it to `_`.
- **Python:** misspelling a name when changing it (`totl = totl + 1` when you meant `total`) creates an error or a new variable instead.
- **Both:** naming a variable after a built-in, such as `list`, `str`, `len` or `string`, hides the built-in.

## Practice

1. Create variables for a student's name, age and grade average, then print a sentence using all three.
2. Swap two variables in one line in both languages.
3. In Go, declare an `int`, a `string` and a `bool` without values and print them. Explain each result.
4. Make a Go constant block for the days of the week using `iota`.

## Interview questions

<details><summary>What is the difference between var and := in Go?</summary>

`var` can be used anywhere and can give just a type (the variable gets its zero value). `:=` only works inside functions, always needs a value, and infers the type. Both create a new variable; `=` only changes an existing one.
</details>

<details><summary>Is Python strongly or weakly typed?</summary>

Strongly and dynamically typed. Types are checked while the program runs (dynamic), and Python will not silently mix them: `"3" + 4` raises a `TypeError` (strong).
</details>

```quiz
[
  {"q": "What does this Go code print?  var n int; fmt.Println(n)", "options": ["nil", "0", "Nothing: it does not compile"], "answer": 1, "why": "An int declared without a value gets its zero value, 0."},
  {"q": "In Python, after x = 5 and then x = \"five\", what happens?", "options": ["An error, because x is an int", "x now refers to the string \"five\"", "x holds both values"], "answer": 1, "why": "Python is dynamically typed: a name can be rebound to a value of any type."},
  {"q": "Which Go line changes an existing variable count?", "options": ["count := count + 1", "count = count + 1", "var count = count + 1"], "answer": 1, "why": "Plain = assigns to an existing variable. := and var create new ones."}
]
```
