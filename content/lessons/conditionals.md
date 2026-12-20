Conditions let a program choose what to do. Both languages have `if`, `else if` and `else`. Go adds a powerful `switch`; Python has `match` (from 3.10) and the one-line conditional expression.

## if, elif, else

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

Go requires the braces, even for one line, and `else` must sit on the same line as the closing `}`.

## if with a short statement (Go)

Go can run a short statement before the condition. The variable exists only inside the `if`/`else`:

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

Python 3.8+ has a similar tool, the "walrus" operator `:=`:

```python
import re
if (m := re.search(r"\d+", "order 1234")) is not None:
    print("found", m.group())
```

## One-line conditional

```python
age = 20
status = "adult" if age >= 18 else "minor"
print(status)
```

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

## switch and match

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

Go's `switch` does **not** fall through to the next case (unlike C). Use the `fallthrough` keyword in the rare case you want that.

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

Python's `match` can also take apart structures:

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

```python
items = []
if not items:                 # empty list is falsy
    print("nothing to do")
name = None
if name is None:
    print("no name yet")
```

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

- **Python:** `if x = 5:` is a syntax error. Comparison is `==`.
- **Python:** forgetting the colon after `if`, `elif` or `else`.
- **Go:** putting `else` on a new line after `}`. Go inserts a semicolon and the code fails to compile.
- **Go:** writing `if count { }` with an int. Write `if count != 0 { }`.
- **Both:** checking ranges in the wrong order: test the largest threshold first in an `if/elif` chain.

## Practice

1. Classify a number as positive, negative or zero.
2. Given a month number, print its season using `match` in Python and `switch` in Go.
3. Write a simple calculator that takes two numbers and an operator (`+ - * /`) and prints the result, refusing to divide by zero.
4. Print the larger of three numbers without using `max`.

## Interview questions

<details><summary>Does Go's switch fall through like C's?</summary>

No. Each case ends automatically. Add `fallthrough` as the last statement of a case to continue into the next one.
</details>

<details><summary>What is the difference between "is None" and "== None" in Python?</summary>

`is` checks that it is the very same object, and there is only one `None`. `==` calls the object's own equality method, which a class could redefine. Style guides (PEP 8) say to use `is None`.
</details>

```quiz
[
  {"q": "In Go, what happens after a matching case runs?", "options": ["The next case runs too", "The switch ends", "It is a compile error without break"], "answer": 1, "why": "Go cases do not fall through unless you write fallthrough."},
  {"q": "How do you write \"adult\" if age >= 18, else \"minor\" in one Python expression?", "options": ["age >= 18 ? \"adult\" : \"minor\"", "\"adult\" if age >= 18 else \"minor\"", "if age >= 18 then \"adult\" else \"minor\""], "answer": 1, "why": "Python's conditional expression reads value_if_true if condition else value_if_false."},
  {"q": "Where does n exist in: if n, err := f(); err == nil { ... }", "options": ["Everywhere in the function", "Only inside the if and its else blocks", "Only on that one line"], "answer": 1, "why": "Variables from an if's short statement are scoped to the if and else blocks."}
]
```
