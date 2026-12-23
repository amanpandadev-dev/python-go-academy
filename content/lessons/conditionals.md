Conditions let a program choose what to do: run one block when something is true and another when it is not.

## The problem it solves

Until now, your programs did the same thing every time. Real programs decide: is the password right? Is there enough stock? Is the customer a member? A **condition** is a question with the answer yes or no, and an `if` chooses the way.

**An analogy.** Think of the person at the door of a cinema. "Do you have a ticket? If not, please go to the counter. Is the film for adults? If so, may I see your ID?" The questions come in a fixed order, and as soon as one answer is no, you do not get further. Good code looks exactly like that: first deal with everything that is a reason to stop, and then do the real work.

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

## Order matters

An `if / else if` chain is read from the top, and the *first* true condition wins. All others are not even looked at:

```go
package main

import "fmt"

func wrong(marks int) string {
    if marks >= 50 {
        return "pass"
    } else if marks >= 90 { // can never be reached
        return "excellent"
    }
    return "fail"
}

func right(marks int) string {
    switch {
    case marks >= 90:
        return "excellent"
    case marks >= 50:
        return "pass"
    }
    return "fail"
}

func main() {
    fmt.Println(wrong(95), right(95))
}
```

```text
pass excellent
```

Everybody with 95 points also has at least 50. So begin with the strictest condition.

## The happy path stays on the left

This is the most important habit in this lesson. Beginners put conditions inside of conditions. After four levels, nobody can follow any more. Turn the questions around, and leave early:

```go
package main

import (
    "errors"
    "fmt"
)

type Account struct {
    Open    bool
    Balance int
}

func withdraw(a *Account, amount int) error {
    if amount <= 0 {
        return errors.New("the amount must be positive")
    }
    if !a.Open {
        return errors.New("the account is closed")
    }
    if amount > a.Balance {
        return fmt.Errorf("only %d available", a.Balance)
    }
    a.Balance -= amount // the real work, not indented
    return nil
}

func main() {
    a := &Account{Open: true, Balance: 500}
    fmt.Println(withdraw(a, -5))
    fmt.Println(withdraw(a, 900))
    fmt.Println(withdraw(a, 200), a.Balance)
}
```

```text
the amount must be positive
only 500 available
<nil> 300
```

Each check stands alone, and you can read them one after the other like a list. There is no `else` anywhere: after a `return` it is not needed. You will find this style in nearly all good Go code.

## A switch on the type

Sometimes you do not know which kind of value you have, for example after reading JSON. A **type switch** asks for the type instead of the value:

```go
package main

import "fmt"

func describe(v any) string {
    switch x := v.(type) {
    case nil:
        return "nothing"
    case int, int64:
        return fmt.Sprintf("whole number %v", x)
    case string:
        return fmt.Sprintf("text with %d bytes", len(x)) // here x is a string
    case []any:
        return fmt.Sprintf("list with %d items", len(x))
    default:
        return fmt.Sprintf("something else: %T", x)
    }
}

func main() {
    for _, v := range []any{42, "tea", nil, []any{1, 2}, 3.5} {
        fmt.Println(describe(v))
    }
}
```

```text
whole number 42
text with 3 bytes
nothing
list with 2 items
something else: float64
```

## Sometimes a table is better

If a decision only translates one value into another, you do not need a condition at all. A map does it, and new entries do not need new code:

```go
package main

import "fmt"

var delivery = map[string]int{"standard": 40, "express": 120, "pickup": 0}

func main() {
    for _, kind := range []string{"express", "drone"} {
        if price, ok := delivery[kind]; ok {
            fmt.Println(kind, "costs", price)
        } else {
            fmt.Println(kind, "is not offered")
        }
    }
}
```

```text
express costs 120
drone is not offered
```

## Real-world use: prices with rules

Business rules are full of conditions. Put them into a small function of their own, that only calculates and prints nothing. Then you can test it without starting the shop:

```go
package main

import "fmt"

func shipping(total int, member bool, city string) int {
    if member || total >= 1000 {
        return 0
    }
    switch city {
    case "Pune", "Mumbai":
        return 40
    default:
        return 80
    }
}

func main() {
    fmt.Println(shipping(300, false, "Pune"), shipping(300, false, "Delhi"), shipping(1000, false, "Delhi"), shipping(50, true, "Delhi"))
}
```

```text
40 80 0 0
```

Always test the borders: 999, 1000 and 1001. Most mistakes in conditions are a `>` that should have been a `>=`.

## Common mistakes

- Putting `else` on a new line after `}`. Go inserts a semicolon and the code fails to compile.
- Writing `if count { }` with an int.
- Expecting C-style fall-through in `switch`.
- Using a variable from an `if` short statement after the `if` has ended.

## Exercises

1. Classify a number as positive, negative or zero.
2. Given a month number, print its season with a `switch`.
3. Write a simple calculator that takes two numbers and an operator (`+ - * /`) and refuses to divide by zero.
4. Print the larger of three numbers without using `max`.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

func sign(n int) string {
    switch {
    case n > 0:
        return "positive"
    case n < 0:
        return "negative"
    }
    return "zero"
}

func main() {
    fmt.Println(sign(5), sign(-2), sign(0))
}
```

```text
positive negative zero
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import "fmt"

func season(month int) string {
    switch month {
    case 12, 1, 2:
        return "winter"
    case 3, 4, 5:
        return "summer"
    case 6, 7, 8, 9:
        return "monsoon"
    case 10, 11:
        return "autumn"
    }
    return "not a month"
}

func main() {
    fmt.Println(season(1), season(7), season(13))
}
```

```text
winter monsoon not a month
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import (
    "errors"
    "fmt"
)

func calc(a float64, op string, b float64) (float64, error) {
    switch op {
    case "+":
        return a + b, nil
    case "-":
        return a - b, nil
    case "*":
        return a * b, nil
    case "/":
        if b == 0 {
            return 0, errors.New("cannot divide by zero")
        }
        return a / b, nil
    }
    return 0, fmt.Errorf("unknown operator %q", op)
}

func main() {
    fmt.Println(calc(7, "/", 2))
    fmt.Println(calc(7, "/", 0))
    fmt.Println(calc(7, "?", 2))
}
```

```text
3.5 <nil>
0 cannot divide by zero
0 unknown operator "?"
```

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import "fmt"

func largest(a, b, c int) int {
    big := a
    if b > big {
        big = b
    }
    if c > big {
        big = c
    }
    return big
}

func main() {
    fmt.Println(largest(3, 9, 5), largest(-1, -7, -3))
}
```

```text
9 -1
```

Take the first one, and exchange it when you find a larger one. The same idea works for a million numbers.

</details>

```questions
[B] Can you write if count { } in Go when count is an int?
No. The condition must be a `bool`, so write `count != 0`. Go has no "truthy" values.
[B] What does the default case do?
It runs when no other case fits. It can stand anywhere in the switch, usually at the end.
[B] Why does the order of else-if conditions matter?
The first true one wins and the rest is skipped. Put the strictest condition first.
[B] Does Go's switch fall through like C's?
No. Each case ends automatically. Add `fallthrough` as the last statement of a case to continue into the next one.
[B] What is a type switch?
`switch v := x.(type) { case int: ... case string: ... }` branches on the dynamic type stored in an interface value, with `v` already converted to that type inside each case. Part 3 uses it with interfaces.
[I] What is a guard clause?
A check at the beginning of a function that returns early when something is not right. It keeps the main work free of nested blocks.
[I] What is the scope of err in if err := f(); err != nil?
It exists only in the `if` and in its `else` branches. After that, the name is free again.
[A] When would you replace a switch by a map?
When every case only turns a key into a value. The map can be extended, listed and loaded from a file, while a switch needs a new version of the program.
```

```quiz
[
  {"q": "In Go, what happens after a matching case runs?", "options": ["The next case runs too", "The switch ends", "It is a compile error without break"], "answer": 1, "why": "Go cases do not fall through unless you write fallthrough."},
  {"q": "Where does n exist in: if n, err := f(); err == nil { ... }", "options": ["Everywhere in the function", "Only inside the if and its else blocks", "Only on that one line"], "answer": 1, "why": "Variables from an if's short statement are scoped to the if and else blocks."},
  {"q": "How do you write \"adult\" if age >= 18 else \"minor\" in Go?", "options": ["age >= 18 ? \"adult\" : \"minor\"", "A default value plus an if", "if age >= 18 then \"adult\""], "answer": 1, "why": "Go has no ternary operator; set a default and change it in an if."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| Else-if | `elif` | `else if` |
| Brackets / braces | Colon and indentation | Braces required |
| One-line choice | `a if cond else b` | None; use an `if` |
| Multi-way | `match` (3.10+) | `switch`, no fall-through |
| Truthiness | Yes | No; needs `bool` |
:::
