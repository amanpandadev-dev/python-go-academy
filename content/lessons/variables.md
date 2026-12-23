A variable is a name for a value, so you can use the value later and change it.

## The problem it solves

A program that can only work with fixed values is a calculator without a memory key. As soon as you want to say "take the price from before and add the tax", you need a place to keep the price. A **variable** is such a place, with a name on it.

**An analogy.** Think of boxes in a storeroom, each with a label. In Go, the label also says what *kind* of thing belongs in the box: "numbers only", "text only". You can exchange the content at any time. But if you try to put a shoe into the box for eggs, somebody stops you at the door. This guard is the compiler, and he works before your program runs.

A **constant** is a box that was filled in the factory and welded shut.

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

## Step by step: what the computer does

```go
package main

import "fmt"

func main() {
    price := 200
    total := price
    price = 250
    fmt.Println(price, total)
}
```

```text
250 200
```

Many beginners expect `250 250`. But `total := price` *copies the number* that is in the box at this moment. After that, the two boxes have nothing to do with each other. A program is not a formula in mathematics. It is a list of steps, and each step happens once, in order.

## A type of your own

Here is a mistake that Go can prevent, if you help it a little. Both of these are numbers, but adding them is nonsense:

```go
package main

import "fmt"

type Rupees int
type Kilometres int

func main() {
    var fare Rupees = 120
    var distance Kilometres = 8
    fmt.Println(fare, distance)
    fmt.Println(fare + 30)
    fmt.Printf("%T %T\n", fare, distance)
    // fare + distance does not compile: mismatched types Rupees and Kilometres
}
```

```text
120 8
150
main.Rupees main.Kilometres
```

`type Rupees int` creates a new type that behaves like an `int` but does not mix with other types. A plain number such as `30` still fits. In large programs, this small habit saves you from confusing a customer number with an order number.

## Shadowing: the trap you will meet

```go
package main

import "fmt"

func main() {
    discount := 0
    member := true
    if member {
        discount := 10 // a new box with the same label
        fmt.Println("inside:", discount)
    }
    fmt.Println("outside:", discount)
}
```

```text
inside: 10
outside: 0
```

The customer is a member and still pays the full price. `:=` creates a *new* variable, which lives only inside the braces. The outer one was never touched. With `=` instead of `:=`, the program is right. Remember: **`:=` is birth, `=` is change.**

One special case is useful to know. In `a, err := f()`, at least one name on the left must be new. If `err` already exists in the same block, it is simply changed.

## Choosing names

A good name saves a comment. Compare:

```go
d := 86400           // what is this?
secondsPerDay := 86400
```

Use short names for things that live for three lines (`i`, `n`), and longer ones for things that live long. For booleans, choose names that read like a question: `isPaid`, `hasStock`, `canRetry`. Then the code reads almost like English: `if isPaid && hasStock`.

## Real-world use

The settings of a service are typical constants and variables: values that are the same everywhere, with a name and a unit. Go has a type for durations, so nobody has to guess whether 30 means seconds or minutes:

```go
package main

import (
    "fmt"
    "time"
)

const (
    MaxAttempts = 3
    Timeout     = 30 * time.Second
)

func main() {
    attempts := 1
    attempts++
    fmt.Println("attempt", attempts, "of", MaxAttempts, "with a limit of", Timeout)
    fmt.Println(Timeout.Milliseconds(), "milliseconds")
}
```

```text
attempt 2 of 3 with a limit of 30s
30000 milliseconds
```

## Common mistakes

- `:=` when the variable already exists in the same block: `no new variables on left side of :=`. Use `=`.
- Declaring a variable and never using it. Delete it, or assign it to `_`.
- `:=` at package level (outside functions) does not compile. Use `var`.
- Accidentally **shadowing**: `x := 5` inside an `if` creates a new `x` and leaves the outer one unchanged.

## Exercises

1. Create variables for a student's name, age and grade average, then print a sentence using all three.
2. Declare an `int`, a `string` and a `bool` without values and print them. Explain each result.
3. Swap two variables in one line.
4. Make a constant block for the days of the week using `iota`.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

func main() {
    name := "Ravi"
    age := 21
    average := 8.4
    fmt.Println(name, "is", age, "years old and has an average of", average)
}
```

```text
Ravi is 21 years old and has an average of 8.4
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import "fmt"

func main() {
    var n int
    var s string
    var b bool
    fmt.Printf("%d %q %t\n", n, s, b)
}
```

```text
0 "" false
```

These are the zero values. An empty text is invisible with `Println`, so the example uses `%q`, which prints the quotes too.

</details>

<details><summary>Solution to exercise 3</summary>

`a, b = b, a`. Go first reads both values on the right, and then writes both on the left. So nothing is lost, and you need no third variable.

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import "fmt"

const (
    Monday = iota + 1
    Tuesday
    Wednesday
    Thursday
    Friday
    Saturday
    Sunday
)

func main() {
    fmt.Println(Monday, Wednesday, Sunday)
}
```

```text
1 3 7
```

`iota` begins at 0. With `+ 1`, Monday becomes 1. The following lines repeat the same rule automatically.

</details>

```questions
[B] What does := do?
It creates a new variable, finds out its type from the value, and stores the value. It works only inside functions.
[B] What happens with an unused local variable?
The program does not compile. Unused package-level variables and unused constants are allowed.
[B] What is the difference between var and := in Go?
`var` can be used anywhere and can give just a type (the variable gets its zero value). `:=` only works inside functions, always needs a value, and infers the type. Both create a new variable; `=` only changes an existing one.
[B] What are zero values and why are they useful?
Every type has a default: 0, "", false or nil. Because variables always start in a valid state, Go avoids a whole class of "uninitialised variable" bugs, and many types (such as `sync.Mutex` or `strings.Builder`) are ready to use without a constructor.
[I] What is shadowing, and why is it dangerous?
An inner block declares a variable with the same name as an outer one. Changes then go to the inner one and are lost at the closing brace. It is legal, so the compiler says nothing.
[I] When is := allowed although one of the variables already exists?
When at least one name on the left is new and the existing one is in the same block. The existing variable is then assigned, not created again.
[I] What is an untyped constant?
A constant such as `const x = 5` has no fixed type until it is used. So it fits an `int`, an `int64` or a `float64` without a conversion.
[A] Why declare type UserID int64 instead of using int64 directly?
The compiler then prevents mixing it with other ids, the signature of a function explains itself, and you can add methods to the type. At runtime it costs nothing.
```

```quiz
[
  {"q": "What does this Go code print?  var n int; fmt.Println(n)", "options": ["nil", "0", "Nothing: it does not compile"], "answer": 1, "why": "An int declared without a value gets its zero value, 0."},
  {"q": "Which Go line changes an existing variable count?", "options": ["count := count + 1", "count = count + 1", "var count = count + 1"], "answer": 1, "why": "Plain = assigns to an existing variable. := and var create new ones."},
  {"q": "Which name is visible to other packages?", "options": ["totalPrice", "TotalPrice", "_totalPrice"], "answer": 1, "why": "A capital first letter exports a name."}
]
```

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
