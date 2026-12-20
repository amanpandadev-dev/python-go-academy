Conditions let a program choose what to do: run one block when something is true and another when it is not.

::: python
## if, elif, else

Each condition ends with a colon and its block is indented. Python checks the conditions top to bottom and runs only the first block whose condition is true.

```python
marks = 82
if marks >= 90:
    grade = "A"
elif marks >= 75:
    grade = "B"
else:
    grade = "C"
print(grade)
```

## Assignment inside a condition

Python 3.8+ has the "walrus" operator `:=`, which assigns and tests in one step:

```python
import re
if (m := re.search(r"\d+", "order 1234")) is not None:
    print("found", m.group())
```

## One-line conditional expression

```python
age = 20
status = "adult" if age >= 18 else "minor"
print(status)
```

## match (Python 3.10+)

`match` compares a value against patterns. `|` means "or", and `_` matches anything.

```python
day = "sat"
match day:                       # Python 3.10+
    case "sat" | "sun":
        print("weekend")
    case "mon":
        print("back to work")
    case _:                      # _ matches anything else
        print("weekday")
```

`match` can also take structures apart and bind names to their parts:

```python
point = (0, 5)
match point:
    case (0, 0):
        print("origin")
    case (0, y):
        print("on the y axis at", y)
    case (x, y):
        print("at", x, y)
```

## Truthiness

An empty collection, `0`, `""` and `None` count as false, so `if not items:` reads naturally. Use `is None` when you specifically mean "no value", because `0` is falsy too.

```python
items = []
if not items:                 # empty list is falsy
    print("nothing to do")
name = None
if name is None:
    print("no name yet")
```

## Common mistakes

- `if x = 5:` is a syntax error. Comparison is `==`.
- Forgetting the colon after `if`, `elif` or `else`.
- Checking ranges in the wrong order: test the largest threshold first in an `if/elif` chain.
- Writing `if x == True:`. Just write `if x:`.

## Practice

1. Classify a number as positive, negative or zero.
2. Given a month number, print its season using `match`.
3. Write a simple calculator that takes two numbers and an operator (`+ - * /`) and refuses to divide by zero.
4. Print the larger of three numbers without using `max`.

## Interview questions

<details><summary>What is the difference between "is None" and "== None"?</summary>

`is` checks that it is the very same object, and there is only one `None`. `==` calls the object's own equality method, which a class could redefine. PEP 8 says to use `is None`.
</details>

<details><summary>Does Python have a switch statement?</summary>

Since Python 3.10, `match`/`case` does that job and more: it can match types, sequences, mappings and object attributes. Before that, people used `if/elif` chains or a dictionary of functions.
</details>

```quiz-python
[
  {"q": "How do you write \"adult\" if age >= 18, else \"minor\" in one Python expression?", "options": ["age >= 18 ? \"adult\" : \"minor\"", "\"adult\" if age >= 18 else \"minor\"", "if age >= 18 then \"adult\" else \"minor\""], "answer": 1, "why": "Python's conditional expression reads value_if_true if condition else value_if_false."},
  {"q": "In a match statement, what does case _: match?", "options": ["Only None", "Anything not matched above", "An underscore character"], "answer": 1, "why": "_ is the wildcard pattern."},
  {"q": "Which values are falsy?", "options": ["0, \"\", [] and None", "Only False", "Only None"], "answer": 0, "why": "Zero, empty collections and None are all falsy."}
]
```
:::

::: go
## if, else if, else

There are no brackets around the condition, the braces are required, and `else` must sit on the same line as the closing `}`.

```go
package main

import "fmt"

func main() {
    marks := 82
    var grade string
    if marks >= 90 {         // no brackets around the condition
        grade = "A"
    } else if marks >= 75 {  // "else if", on the same line as }
        grade = "B"
    } else {
        grade = "C"
    }
    fmt.Println(grade)
}
```

## if with a short statement

Go can run a short statement before the condition. The variables it declares exist only inside the `if` and its `else` blocks. This is the standard way to handle errors.

```go
package main

import (
    "fmt"
    "strconv"
)

func main() {
    if n, err := strconv.Atoi("42"); err == nil {
        fmt.Println("number:", n)
    } else {
        fmt.Println("bad input:", err)
    }
    // n and err do not exist here
}
```

## No ternary operator

Go has no `a ? b : c`. Set a default, then change it in an `if`:

```go
package main

import "fmt"

func main() {
    age := 20
    status := "minor"        // Go has no ternary operator
    if age >= 18 {
        status = "adult"
    }
    fmt.Println(status)
}
```

## switch

A `switch` compares one value against several cases. Cases can list several values, and there is no fall-through: each case ends on its own.

```go
package main

import "fmt"

func main() {
    day := "sat"
    switch day {
    case "sat", "sun":
        fmt.Println("weekend")
    case "mon":
        fmt.Println("back to work")
    default:
        fmt.Println("weekday")
    }
}
```

A `switch` with no value replaces a long `if/else if` chain:

```go
package main

import "fmt"

func main() {
    temp := 31
    switch {
    case temp >= 35:
        fmt.Println("very hot")
    case temp >= 25:
        fmt.Println("warm")
    default:
        fmt.Println("cool")
    }
}
```

Use the `fallthrough` keyword in the rare case you want the next case to run too.

## Only real booleans

Go has no truthiness. `if count` does not compile; write `if count != 0` or `if len(items) == 0`.

```go
package main

import "fmt"

func main() {
    items := []string{}
    if len(items) == 0 {      // Go needs a real bool
        fmt.Println("nothing to do")
    }
    var name *string
    if name == nil {
        fmt.Println("no name yet")
    }
}
```

## Common mistakes

- Putting `else` on a new line after `}`. Go inserts a semicolon and the code fails to compile.
- Writing `if count { }` with an int.
- Expecting C-style fall-through in `switch`.
- Using a variable from an `if` short statement after the `if` has ended.

## Practice

1. Classify a number as positive, negative or zero.
2. Given a month number, print its season with a `switch`.
3. Write a simple calculator that takes two numbers and an operator (`+ - * /`) and refuses to divide by zero.
4. Print the larger of three numbers without using `max`.

## Interview questions

<details><summary>Does Go's switch fall through like C's?</summary>

No. Each case ends automatically. Add `fallthrough` as the last statement of a case to continue into the next one.
</details>

<details><summary>What is a type switch?</summary>

`switch v := x.(type) { case int: ... case string: ... }` branches on the dynamic type stored in an interface value, with `v` already converted to that type inside each case. Part 3 uses it with interfaces.
</details>

```quiz-go
[
  {"q": "In Go, what happens after a matching case runs?", "options": ["The next case runs too", "The switch ends", "It is a compile error without break"], "answer": 1, "why": "Go cases do not fall through unless you write fallthrough."},
  {"q": "Where does n exist in: if n, err := f(); err == nil { ... }", "options": ["Everywhere in the function", "Only inside the if and its else blocks", "Only on that one line"], "answer": 1, "why": "Variables from an if's short statement are scoped to the if and else blocks."},
  {"q": "How do you write \"adult\" if age >= 18 else \"minor\" in Go?", "options": ["age >= 18 ? \"adult\" : \"minor\"", "A default value plus an if", "if age >= 18 then \"adult\""], "answer": 1, "why": "Go has no ternary operator; set a default and change it in an if."}
]
```
:::

::: compare
| | Python | Go |
| --- | --- | --- |
| Else-if | `elif` | `else if` |
| Brackets / braces | Colon and indentation | Braces required |
| One-line choice | `a if cond else b` | None; use an `if` |
| Multi-way | `match` (3.10+) | `switch`, no fall-through |
| Truthiness | Yes | No; needs `bool` |
:::
