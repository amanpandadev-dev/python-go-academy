Things go wrong: a file is missing, the user types letters instead of digits, a network call fails. Good programs expect this and handle it clearly.

## The problem it solves

Files are missing, networks fail, people type "abc" where a number belongs. This is not the exception, it is the daily life of a program. The question is not *whether* something goes wrong, but whether your program notices and does something sensible.

**An analogy.** You send a friend to buy bread. In some languages, he disappears when the shop is closed, and somewhere in the city somebody has to catch him. In Go, he always comes back, and brings two things: the bread, and a note. If the note is empty, everything is fine. If it says "shop closed", you decide: go to another shop, or eat rice. The note is the `error`, and reading it is your duty.

That means more lines with `if err != nil`. In return, you see in every place *what* can fail and what happens then.

## Errors are values

Go has no exceptions for ordinary failures. A function that can fail returns an `error` as its **last** return value; `nil` means success. You check it straight away with `if err != nil`.

```go
package main

import (
    "errors"
    "fmt"
)

func divide(a, b float64) (float64, error) {
    if b == 0 {
        return 0, errors.New("cannot divide by zero")
    }
    return a / b, nil // nil means "no error"
}

func main() {
    if r, err := divide(10, 2); err == nil {
        fmt.Println(r)
    }
    _, err := divide(1, 0)
    if err != nil {
        fmt.Println("Error:", err)
    }
}
```

`error` is an interface: anything with an `Error() string` method. `errors.New` and `fmt.Errorf` create simple ones.

## Adding context: wrapping

When an error passes up through your code, add what you were doing. `fmt.Errorf` with `%w` **wraps** the original error; `errors.Is` checks whether a specific error is anywhere in the chain.

```go
package main

import (
    "errors"
    "fmt"
    "strconv"
)

var ErrConfig = errors.New("config error") // a sentinel error others can check for

func loadPort(text string) (int, error) {
    n, err := strconv.Atoi(text)
    if err != nil {
        return 0, fmt.Errorf("%w: bad port %q: %w", ErrConfig, text, err) // %w wraps
    }
    return n, nil
}

func main() {
    _, err := loadPort("80a")
    fmt.Println(err)
    fmt.Println(errors.Is(err, ErrConfig)) // true: Is looks through the wrapping
}
```

## Custom error types

A struct with an `Error()` method can carry extra data. `errors.As` finds an error of that type in the chain and gives you its fields.

```go
package main

import (
    "errors"
    "fmt"
)

type InsufficientFunds struct {
    Needed int
}

func (e *InsufficientFunds) Error() string {
    return fmt.Sprintf("need %d more", e.Needed)
}

func withdraw(balance, amount int) (int, error) {
    if amount > balance {
        return balance, &InsufficientFunds{Needed: amount - balance}
    }
    return balance - amount, nil
}

func main() {
    _, err := withdraw(100, 150)
    var f *InsufficientFunds
    if errors.As(err, &f) {
        fmt.Println("short by", f.Needed)
    }
}
```

## panic and recover

`panic` stops normal execution, like an uncaught exception. It is for bugs and impossible situations, such as indexing past the end of a slice, not for expected problems such as bad input. `recover` inside a deferred function can stop a panic.

```go
package main

import "fmt"

func safeIndex(nums []int, i int) (v int, err error) {
    defer func() {
        if r := recover(); r != nil { // recover stops the panic inside a deferred call
            err = fmt.Errorf("recovered: %v", r)
        }
    }()
    return nums[i], nil
}

func main() {
    fmt.Println(safeIndex([]int{1, 2, 3}, 5))
}
```

Most Go code never uses `recover`. Check lengths and return errors instead.

## The four answers to an error

At every `if err != nil`, you have four choices. More do not exist:

| Choice | When |
| --- | --- |
| Pass it up, with context | The normal case: you cannot solve it here |
| Try again | It may be temporary, such as a timeout |
| Use a replacement | There is a sensible default, such as an old value |
| Stop the program | Only in `main`, when nothing works without it |

What does not exist is a fifth: ignore it. And do not do two at once. If you log the error *and* pass it up, the same problem appears five times in the log.

## Good context

An error travels from the bottom to the top. Each level adds what *it* was trying to do. In the end, it reads like a path:

```go
package main

import (
    "errors"
    "fmt"
    "io/fs"
)

func readFile(name string) error {
    return fmt.Errorf("open %s: %w", name, fs.ErrNotExist)
}

func loadMenu(city string) error {
    if err := readFile(city + ".json"); err != nil {
        return fmt.Errorf("load menu for %s: %w", city, err)
    }
    return nil
}

func main() {
    err := loadMenu("pune")
    fmt.Println(err)
    if errors.Is(err, fs.ErrNotExist) {
        fmt.Println("-> tell the user: there is no menu for this city yet")
    }
}
```

```text
load menu for pune: open pune.json: file does not exist
-> tell the user: there is no menu for this city yet
```

Write them in small letters, without a full stop, and without "error" or "failed to". They are joined together, and "failed to load: failed to open: failed to..." helps nobody.

`%w` keeps the original inside, so that `errors.Is` can find it. With `%v`, only the text would remain. Never compare the *text* of an error: someone corrects a typo, and your program breaks.

## Several errors at once

If a form has three mistakes, the user wants to see all three. `errors.Join` collects them:

```go
package main

import (
    "errors"
    "fmt"
)

func validate(name string, age int) error {
    var errs []error
    if name == "" {
        errs = append(errs, errors.New("name is missing"))
    }
    if age < 18 {
        errs = append(errs, fmt.Errorf("age %d is below 18", age))
    }
    return errors.Join(errs...) // nil if the list is empty
}

func main() {
    fmt.Println(validate("", 12))
    fmt.Println(validate("Asha", 30))
}
```

```text
name is missing
age 12 is below 18
<nil>
```

## The nil that is not nil

This is the most famous trap in Go. Read it once now, and you will save an evening later:

```go
package main

import "fmt"

type MyErr struct{}

func (*MyErr) Error() string { return "my error" }

func bad() error {
    var e *MyErr // nil
    return e     // an interface with a type inside is not nil
}

func good() error {
    return nil
}

func main() {
    fmt.Println(bad() == nil, good() == nil)
}
```

```text
false true
```

An interface value has two parts: a type and a value. In `bad`, the value is nil, but the type is set, so the whole is not nil. The rule is simple: give the return type as `error`, and write `return nil` when all is well.

## Real-world use: inside and outside

The user must not see "pq: relation orders does not exist". You must see it, though. So good services divide: the full error goes into the log, and a harmless one goes to the user:

```go
package main

import (
    "errors"
    "fmt"
)

var ErrNotFound = errors.New("not found")

func order(id int) (string, error) {
    switch id {
    case 1:
        return "1x tea", nil
    case 2:
        return "", fmt.Errorf("order %d: %w", id, ErrNotFound)
    }
    return "", errors.New("connect 10.0.0.5:5432: connection refused")
}

func answer(id int) string {
    text, err := order(id)
    switch {
    case err == nil:
        return "200 " + text
    case errors.Is(err, ErrNotFound):
        return "404 this order does not exist"
    default:
        fmt.Println("LOG:", err)
        return "500 something went wrong on our side"
    }
}

func main() {
    for id := 1; id <= 3; id++ {
        fmt.Println(answer(id))
    }
}
```

```text
200 1x tea
404 this order does not exist
LOG: connect 10.0.0.5:5432: connection refused
500 something went wrong on our side
```

Addresses of databases, names of tables and versions are a present for attackers. They belong in the log only.

## Common mistakes

- Ignoring errors with `_` in real code. At least log them.
- Comparing wrapped errors with `==`. Use `errors.Is`.
- Using `panic` for ordinary failures.
- Returning a nil pointer of a concrete error type as an `error`: the interface is then not `nil`. Return a literal `nil`.

## Exercises

1. Write `safeInt(text string, def int) int` that returns the default when conversion fails.
2. Create a custom `InvalidEmail` error type and return it from a validator.
3. Convert a slice of strings to ints and report every bad item with its index.
4. Wrap an error twice with `fmt.Errorf("...: %w", err)`, print it, and find the original with `errors.Is`.

<details><summary>Solution to exercise 1</summary>

```go
package main

import (
    "fmt"
    "strconv"
)

func safeInt(text string, def int) int {
    n, err := strconv.Atoi(text)
    if err != nil {
        return def
    }
    return n
}

func main() {
    fmt.Println(safeInt("42", 0), safeInt("abc", 7))
}
```

```text
42 7
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "errors"
    "fmt"
    "strings"
)

type InvalidEmail struct{ Text, Reason string }

func (e *InvalidEmail) Error() string {
    return fmt.Sprintf("%q is not an email address: %s", e.Text, e.Reason)
}

func check(s string) error {
    name, host, found := strings.Cut(s, "@")
    switch {
    case !found:
        return &InvalidEmail{s, "no @"}
    case name == "" || !strings.Contains(host, "."):
        return &InvalidEmail{s, "a part is missing"}
    }
    return nil
}

func main() {
    fmt.Println(check("asha@example.com"))
    err := check("asha")
    var inv *InvalidEmail
    if errors.As(err, &inv) {
        fmt.Println("reason:", inv.Reason)
    }
}
```

```text
<nil>
reason: no @
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import (
    "errors"
    "fmt"
    "strconv"
)

func toInts(parts []string) ([]int, error) {
    var nums []int
    var errs []error
    for i, p := range parts {
        n, err := strconv.Atoi(p)
        if err != nil {
            errs = append(errs, fmt.Errorf("item %d: %q is not a number", i, p))
            continue
        }
        nums = append(nums, n)
    }
    return nums, errors.Join(errs...)
}

func main() {
    nums, err := toInts([]string{"4", "x", "9", ""})
    fmt.Println(nums)
    fmt.Println(err)
}
```

```text
[4 9]
item 1: "x" is not a number
item 3: "" is not a number
```

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import (
    "errors"
    "fmt"
)

var ErrFull = errors.New("disk full")

func main() {
    a := fmt.Errorf("write page 7: %w", ErrFull)
    b := fmt.Errorf("save report: %w", a)
    fmt.Println(b)
    fmt.Println(errors.Is(b, ErrFull), b == ErrFull)
}
```

```text
save report: write page 7: disk full
true false
```

</details>

```questions
[B] What does if err != nil mean?
It checks whether the call before it failed. `nil` stands for "no error".
[B] When should you use panic?
For mistakes in the program itself that must not happen, not for wrong input or missing files. Those are returned as errors.
[I] What does %w do in fmt.Errorf?
It wraps an error: the new one has more text, and the original stays inside, so `errors.Is` and `errors.As` can find it.
[I] What is a sentinel error?
A fixed error value such as `io.EOF` or `sql.ErrNoRows` that callers can check with `errors.Is`.
[I] Why should you not log an error and also return it?
Every level would log it again, and one problem appears several times. Handle an error in exactly one place.
[I] Why does Go not have exceptions?
The Go designers wanted failures to be visible in the code that can cause them. Returning `error` values makes the failure path explicit at each call, rather than jumping to a handler far away.
[I] What is the difference between errors.Is and errors.As?
`errors.Is(err, target)` asks whether a specific error value is in the chain. `errors.As(err, &target)` finds the first error of a given type in the chain and stores it in `target`, so you can read its fields.
[A] Why can a function that returns a nil pointer give an error that is not nil?
An interface is nil only if both its type and its value are nil. A nil pointer of a concrete type sets the type. Return the word `nil` directly.
```

```quiz
[
  {"q": "By convention, where does a Go function put its error?", "options": ["First return value", "Last return value", "In a global variable"], "answer": 1, "why": "Go functions return the error last, and nil means success."},
  {"q": "Which Go function checks whether a wrapped error contains a specific error value?", "options": ["errors.Is", "errors.New", "fmt.Errorf"], "answer": 0, "why": "errors.Is walks the wrapping chain looking for the target value."},
  {"q": "When should Go code panic?", "options": ["Whenever input is invalid", "For bugs and impossible situations", "Never; panic does not exist"], "answer": 1, "why": "Expected failures return errors; panic is for programmer mistakes."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| Signal a failure | `raise ValueError(...)` | `return 0, errors.New(...)` |
| Handle it | `try` / `except` | `if err != nil { ... }` |
| Add context | `raise X(...) from e` | `fmt.Errorf("...: %w", err)` |
| Check the kind | `except KeyError:` | `errors.Is`, `errors.As` |
| Cleanup | `finally`, `with` | `defer` |
:::
