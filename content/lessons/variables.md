A variable is a name for a value, so you can use the value later and change it.

::: python
## Creating variables

In Python, writing `name = value` creates the variable. There is no keyword and no type to write.

```python
age = 21
name = "Asha"
price = 99.5
is_member = True

age = age + 1        # change the value
print(name, age, price, is_member)
```

`=` means "make this name refer to this value", not "equals". `age = age + 1` works out the right side first (22), then points `age` at the result.

## Names can change type

Python is **dynamically typed**: a name can refer to a value of any type, and later to a value of a different type.

```python
x = 10
print(type(x))     # <class 'int'>
x = "ten"          # fine: x now refers to a string
print(type(x))     # <class 'str'>
```

That freedom is handy for quick scripts. In bigger programs, add **type hints** so editors and tools such as `mypy` can catch mistakes. Python itself does not enforce them:

```python
age: int = 21
name: str = "Asha"
price: float = 99.5
print(age, name, price)
```

## A value before use

A name must be given a value before you read it, otherwise Python raises `NameError`. Use `None` when there is no sensible value yet.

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

## Constants

Python has no real constants. By convention, a name in CAPITALS is a promise that nobody will change it.

```python
MAX_USERS = 100      # Python has no real constants.
PI = 3.14159         # CAPITAL names are a promise not to change them.
print(MAX_USERS, PI)
```

## Naming rules

- Letters, digits and `_`; a name cannot start with a digit.
- Use `snake_case`: `total_price`, `is_member`.
- Names are case-sensitive: `Age` and `age` are different.
- Do not use built-in names such as `list`, `str`, `sum` or `id` for your variables; you would hide the built-in.

## Common mistakes

- Misspelling a name when updating it (`totl = total + 1`) silently creates a new variable.
- Reading a variable before it has a value raises `NameError`.
- Naming a variable `list` and then calling `list(...)` raises `TypeError: 'list' object is not callable`.

## Practice

1. Create variables for a student's name, age and grade average, then print a sentence using all three.
2. Swap two variables in one line.
3. Store the number of seconds in a day in a constant and use it to compute seconds in a week.

## Interview questions

<details><summary>Is Python strongly or weakly typed?</summary>

Strongly and dynamically typed. Types are checked while the program runs (dynamic), and Python will not silently mix them: `"3" + 4` raises a `TypeError` (strong).
</details>

<details><summary>What does a Python variable actually store?</summary>

A reference to an object. `a = [1, 2]` creates a list object and makes `a` point to it; `b = a` makes `b` point to the same object. The lists lesson shows why that matters.
</details>

```quiz-python
[
  {"q": "In Python, after x = 5 and then x = \"five\", what happens?", "options": ["An error, because x is an int", "x now refers to the string \"five\"", "x holds both values"], "answer": 1, "why": "Python is dynamically typed: a name can be rebound to a value of any type."},
  {"q": "Which is the conventional name for a Python constant?", "options": ["maxUsers", "MAX_USERS", "const max_users"], "answer": 1, "why": "Capitalised snake_case signals a constant; Python does not enforce it."},
  {"q": "What does a, b = b, a do?", "options": ["Raises an error", "Swaps the values of a and b", "Sets both to b"], "answer": 1, "why": "The right side is built first as a tuple, then unpacked into a and b."}
]
```
:::

::: go
## Creating variables

Go creates a variable once, with `var` or `:=`, and changes it later with plain `=`.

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

**Rule of thumb:** use `:=` inside functions. Use `var` when you want the zero value, or at package level, where `:=` is not allowed.

## Every variable has one type

Go is **statically typed**: the type is fixed when the variable is created, and the compiler rejects anything else.

```go
x := 10
x = "ten"   // does not compile: cannot use "ten" (untyped string constant) as int value
```

The compiler catches this before the program ever runs, which is one of Go's biggest strengths in large programs.

## Zero values

A variable created without a value gets the **zero value** of its type: `0` for numbers, `""` for strings, `false` for booleans and `nil` for pointers, slices, maps and interfaces. A Go variable is never "uninitialised".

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

## Several variables at once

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

A `const` can never change; the compiler enforces it. `iota` numbers related constants, like an `enum` in C.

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

## Naming rules

- Letters, digits and `_`; a name cannot start with a digit.
- Use `camelCase`: `totalPrice`, `isMember`. Keep names short when their scope is short (`i`, `n`, `err`).
- A name starting with a **capital letter** is exported: visible to other packages. Lowercase names are private to their package.
- A variable declared inside a function must be used, or the program will not compile.

## Common mistakes

- `:=` when the variable already exists in the same block: `no new variables on left side of :=`. Use `=`.
- Declaring a variable and never using it. Delete it, or assign it to `_`.
- `:=` at package level (outside functions) does not compile. Use `var`.
- Accidentally **shadowing**: `x := 5` inside an `if` creates a new `x` and leaves the outer one unchanged.

## Practice

1. Create variables for a student's name, age and grade average, then print a sentence using all three.
2. Declare an `int`, a `string` and a `bool` without values and print them. Explain each result.
3. Swap two variables in one line.
4. Make a constant block for the days of the week using `iota`.

## Interview questions

<details><summary>What is the difference between var and := in Go?</summary>

`var` can be used anywhere and can give just a type (the variable gets its zero value). `:=` only works inside functions, always needs a value, and infers the type. Both create a new variable; `=` only changes an existing one.
</details>

<details><summary>What are zero values and why are they useful?</summary>

Every type has a default: 0, "", false or nil. Because variables always start in a valid state, Go avoids a whole class of "uninitialised variable" bugs, and many types (such as `sync.Mutex` or `strings.Builder`) are ready to use without a constructor.
</details>

```quiz-go
[
  {"q": "What does this Go code print?  var n int; fmt.Println(n)", "options": ["nil", "0", "Nothing: it does not compile"], "answer": 1, "why": "An int declared without a value gets its zero value, 0."},
  {"q": "Which Go line changes an existing variable count?", "options": ["count := count + 1", "count = count + 1", "var count = count + 1"], "answer": 1, "why": "Plain = assigns to an existing variable. := and var create new ones."},
  {"q": "Which name is visible to other packages?", "options": ["totalPrice", "TotalPrice", "_totalPrice"], "answer": 1, "why": "A capital first letter exports a name."}
]
```
:::

::: compare
| | Python | Go |
| --- | --- | --- |
| Create | `age = 21` | `age := 21` or `var age int = 21` |
| Change | `age = 22` | `age = 22` |
| Type can change later | Yes | No |
| Without a value | Not allowed (`NameError`) | Gets the zero value |
| Constants | Convention only (CAPITALS) | `const`, enforced |
| Style | `snake_case` | `camelCase`; capital = exported |
:::
