Things go wrong: a file is missing, the user types letters instead of digits, a network call fails. Python **raises exceptions** that jump out of the code until something catches them. Go **returns errors as ordinary values** that you check right away. Both approaches work; they just put the error handling in different places.

## The two styles side by side

```python
def divide(a, b):
    if b == 0:
        raise ValueError("cannot divide by zero")
    return a / b

try:
    print(divide(10, 2))
    print(divide(1, 0))
except ValueError as e:
    print("Error:", e)
```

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

Go's `error` is an interface: anything with an `Error() string` method. By convention it is the **last** return value, and `nil` means success.

## try, except, else, finally

```python
def read_number(text):
    try:
        n = int(text)
    except ValueError:
        print(f"{text!r} is not a number")
        return None
    else:
        print("parsed fine")        # runs only if no exception happened
        return n
    finally:
        print("finally always runs")  # cleanup goes here

read_number("42")
read_number("4x2")
```

Catch the most specific exception you can. A bare `except:` also catches typing mistakes and Ctrl+C, hiding real bugs.

Common built-in exceptions: `ValueError` (right type, bad value), `TypeError` (wrong type), `KeyError` (missing dict key), `IndexError` (list index out of range), `ZeroDivisionError`, `FileNotFoundError`, `AttributeError`.

## Adding context to errors

When an error passes up through your code, add what you were doing so the final message explains itself.

```python
class ConfigError(Exception):
    """Raised when the settings are wrong."""

def load_port(text):
    try:
        return int(text)
    except ValueError as e:
        raise ConfigError(f"bad port {text!r}") from e   # keeps the original cause

try:
    load_port("80a")
except ConfigError as e:
    print(e, "| caused by:", e.__cause__)
```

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

`fmt.Errorf` with `%w` wraps an error. `errors.Is` checks whether a specific error is anywhere in the chain, and `errors.As` pulls out an error of a specific type.

## Custom error types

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

```python
class InsufficientFunds(Exception):
    def __init__(self, needed):
        super().__init__(f"need {needed} more")
        self.needed = needed

def withdraw(balance, amount):
    if amount > balance:
        raise InsufficientFunds(amount - balance)
    return balance - amount

try:
    withdraw(100, 150)
except InsufficientFunds as e:
    print("short by", e.needed)
```

## panic and recover (Go)

`panic` stops normal execution, like an uncaught exception. It is for bugs and impossible situations, not for expected problems such as bad input. Indexing past the end of a slice panics:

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

## Which style is better?

| | Python exceptions | Go error values |
| --- | --- | --- |
| Where you handle it | Anywhere up the call stack | Usually right after the call |
| Can you forget it? | Yes: it crashes later with a traceback | Harder: an unused `err` stands out, and linters warn |
| Code length | Shorter happy path | More `if err != nil` lines |
| Best for | Scripts, quick programs | Servers, tools where every failure must be handled |

## Common mistakes

- **Python:** `except Exception: pass` silently hides every problem.
- **Python:** wrapping a huge block in one `try`. Keep `try` blocks small so you know which line failed.
- **Go:** ignoring errors with `_` in real code. At least log them.
- **Go:** comparing wrapped errors with `==`. Use `errors.Is`.
- **Go:** using `panic` for ordinary failures.

## Practice

1. Write `safe_int(text, default)` / `safeInt(text string, def int) int` that returns the default when conversion fails.
2. Create a custom error for an invalid email address and raise or return it from a validator.
3. Read a list of strings, convert each to an int, and report every bad item with its index without stopping.
4. In Go, wrap an error twice with `fmt.Errorf("...: %w", err)` and print it. Then use `errors.Is` to find the original.

## Interview questions

<details><summary>Why does Go not have exceptions?</summary>

The Go designers wanted failures to be visible in the code that can cause them. Returning `error` values makes the failure path explicit at each call, rather than jumping to a handler far away.
</details>

<details><summary>What is the difference between errors.Is and errors.As?</summary>

`errors.Is(err, target)` asks whether a specific error value is in the chain. `errors.As(err, &target)` finds the first error of a given type in the chain and stores it in `target`, so you can read its fields.
</details>

```quiz
[
  {"q": "By convention, where does a Go function put its error?", "options": ["First return value", "Last return value", "In a global variable"], "answer": 1, "why": "Go functions return the error last, and nil means success."},
  {"q": "In Python, when does the else block of a try statement run?", "options": ["Always", "Only when no exception was raised", "Only when an exception was raised"], "answer": 1, "why": "else runs when the try block finished without an exception; finally runs in every case."},
  {"q": "Which Go function checks whether a wrapped error contains a specific error value?", "options": ["errors.Is", "errors.New", "fmt.Errorf"], "answer": 0, "why": "errors.Is walks the wrapping chain looking for the target value."}
]
```
