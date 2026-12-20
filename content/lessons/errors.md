Things go wrong: a file is missing, the user types letters instead of digits, a network call fails. Good programs expect this and handle it clearly.

::: python
## Raising and catching exceptions

When something goes wrong, Python **raises an exception**. It jumps out of the current code, up through the callers, until a `try`/`except` block catches it. If nothing catches it, the program stops with a traceback.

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

## try, except, else, finally

`else` runs only if no exception happened; `finally` always runs, which makes it the place for cleanup.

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

| Exception | Raised when |
| --- | --- |
| `ValueError` | Right type, bad value: `int("4x")` |
| `TypeError` | Wrong type: `"3" + 4` |
| `KeyError` | Missing dictionary key |
| `IndexError` | List index out of range |
| `ZeroDivisionError` | Dividing by zero |
| `FileNotFoundError` | Opening a missing file |
| `AttributeError` | Using a missing attribute or method |

## Custom exceptions and chaining

Subclass `Exception` to make your own. `raise NewError(...) from e` keeps the original cause, so the traceback tells the whole story.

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

Custom exceptions can carry extra data:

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

## Common mistakes

- `except Exception: pass` silently hides every problem.
- Wrapping a huge block in one `try`. Keep `try` blocks small so you know which line failed.
- Using exceptions for ordinary control flow in hot loops; checking first can be clearer.
- Raising a plain string (`raise "error"`) is a `TypeError`. Raise an exception object.

## Practice

1. Write `safe_int(text, default)` that returns the default when conversion fails.
2. Create a custom `InvalidEmail` exception and raise it from a validator.
3. Convert a list of strings to ints and report every bad item with its index without stopping.
4. Use `finally` to print "done" whether a division succeeds or fails.

## Interview questions

<details><summary>What is the difference between else and finally in a try statement?</summary>

`else` runs only when the `try` block raised no exception. `finally` runs in every case: success, a caught exception, an uncaught exception, or a `return`.
</details>

<details><summary>What does raise ... from e do?</summary>

It sets the new exception's `__cause__` to the original one, so the traceback shows both: "The above exception was the direct cause of the following exception".
</details>

```quiz-python
[
  {"q": "In Python, when does the else block of a try statement run?", "options": ["Always", "Only when no exception was raised", "Only when an exception was raised"], "answer": 1, "why": "else runs when the try block finished without an exception; finally runs in every case."},
  {"q": "Which exception does int(\"abc\") raise?", "options": ["TypeError", "ValueError", "KeyError"], "answer": 1, "why": "The argument is a string (right type) with a bad value."},
  {"q": "Why avoid a bare except:?", "options": ["It is slower", "It also catches bugs and Ctrl+C", "It is not valid syntax"], "answer": 1, "why": "Catch specific exceptions so real bugs still surface."}
]
```
:::

::: go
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

## Common mistakes

- Ignoring errors with `_` in real code. At least log them.
- Comparing wrapped errors with `==`. Use `errors.Is`.
- Using `panic` for ordinary failures.
- Returning a nil pointer of a concrete error type as an `error`: the interface is then not `nil`. Return a literal `nil`.

## Practice

1. Write `safeInt(text string, def int) int` that returns the default when conversion fails.
2. Create a custom `InvalidEmail` error type and return it from a validator.
3. Convert a slice of strings to ints and report every bad item with its index.
4. Wrap an error twice with `fmt.Errorf("...: %w", err)`, print it, and find the original with `errors.Is`.

## Interview questions

<details><summary>Why does Go not have exceptions?</summary>

The Go designers wanted failures to be visible in the code that can cause them. Returning `error` values makes the failure path explicit at each call, rather than jumping to a handler far away.
</details>

<details><summary>What is the difference between errors.Is and errors.As?</summary>

`errors.Is(err, target)` asks whether a specific error value is in the chain. `errors.As(err, &target)` finds the first error of a given type in the chain and stores it in `target`, so you can read its fields.
</details>

```quiz-go
[
  {"q": "By convention, where does a Go function put its error?", "options": ["First return value", "Last return value", "In a global variable"], "answer": 1, "why": "Go functions return the error last, and nil means success."},
  {"q": "Which Go function checks whether a wrapped error contains a specific error value?", "options": ["errors.Is", "errors.New", "fmt.Errorf"], "answer": 0, "why": "errors.Is walks the wrapping chain looking for the target value."},
  {"q": "When should Go code panic?", "options": ["Whenever input is invalid", "For bugs and impossible situations", "Never; panic does not exist"], "answer": 1, "why": "Expected failures return errors; panic is for programmer mistakes."}
]
```
:::

::: compare
| | Python | Go |
| --- | --- | --- |
| Signal a failure | `raise ValueError(...)` | `return 0, errors.New(...)` |
| Handle it | `try` / `except` | `if err != nil { ... }` |
| Add context | `raise X(...) from e` | `fmt.Errorf("...: %w", err)` |
| Check the kind | `except KeyError:` | `errors.Is`, `errors.As` |
| Cleanup | `finally`, `with` | `defer` |
:::
