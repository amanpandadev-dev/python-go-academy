Type conversion turns a value of one type into another, such as the text `"42"` into the number `42`. You need it constantly: user input, files and web requests all arrive as text.

::: python
## Numbers to numbers

Python converts with functions named after the target type. It also mixes `int` and `float` in arithmetic automatically.

```python
print(int(3.99))      # 3: int() cuts off the decimals
print(round(3.99))    # 4
print(float(7))       # 7.0
print(7 + 2.5)        # 9.5: Python mixes int and float automatically
```

## Text to numbers and back

`int()` and `float()` raise `ValueError` when the text is not a valid number, so wrap them in `try` when the input comes from a user.

```python
age = int("42")
price = float("19.99")
label = str(42) + " years"
print(age + 1, price * 2, label)

try:
    int("42x")
except ValueError as e:
    print("Not a number:", e)
```

## Booleans

`bool(x)` follows the truthiness rules, so any non-empty string is `True`, even `"False"`. Compare the text instead.

```python
print(bool(1), bool(0), bool("False"))   # True False True: any non-empty string is True
print("yes" if True else "no")
```

## Strings and lists of characters

```python
word = "hello"
letters = list(word)          # ['h', 'e', 'l', 'l', 'o']
back = "".join(letters)
print(letters, back)
```

## Quick reference

| Conversion | Code |
| --- | --- |
| text → int | `int("42")`, `int("ff", 16)` for hex |
| text → float | `float("1.5")` |
| int or float → text | `str(42)`, `f"{x:.2f}"` |
| float → int | `int(x)` (cuts off), `round(x)` |
| text → bool | `s.lower() == "true"` |
| list → text | `", ".join(items)` (items must be strings) |

## Common mistakes

- `input()` always returns a string: `input() + 1` raises `TypeError`. Write `int(input()) + 1`.
- `int("3.5")` raises `ValueError`. Use `int(float("3.5"))`.
- `", ".join([1, 2])` fails because the items are ints. Use `", ".join(map(str, nums))`.

## Practice

1. Read the text `"12,7,30"`, split it on commas, convert each part to an int and print the sum.
2. Convert a temperature given as the text `"36.6"` from Celsius to Fahrenheit, printed with one decimal place.
3. Write `is_int(text)` that returns whether a string is a valid whole number, using `try`/`except`.

## Interview questions

<details><summary>What is the difference between int(x) and round(x)?</summary>

`int` cuts off toward zero (`int(-2.7)` is `-2`). `round` goes to the nearest integer, using banker's rounding for halves: `round(2.5)` is `2` and `round(3.5)` is `4`.
</details>

```quiz-python
[
  {"q": "In Python, what is int(-2.7)?", "options": ["-3", "-2", "-2.7"], "answer": 1, "why": "int() truncates toward zero."},
  {"q": "What does int(\"42x\") do?", "options": ["Returns 42", "Returns 0", "Raises ValueError"], "answer": 2, "why": "The text is not a valid integer, so Python raises ValueError."},
  {"q": "What is bool(\"False\")?", "options": ["False", "True", "An error"], "answer": 1, "why": "Any non-empty string is truthy."}
]
```
:::

::: go
## Numbers to numbers

Go never converts by itself. Even `int` and `float64` cannot be mixed until you write the conversion `T(value)`.

```go
package main

import (
    "fmt"
    "math"
)

func main() {
    f := 3.99
    fmt.Println(int(f))            // 3: cuts off the decimals
    fmt.Println(math.Round(f))     // 4
    n := 7
    fmt.Println(float64(n) + 2.5)  // 9.5: you must convert n yourself
    // fmt.Println(n + 2.5) would not compile: mismatched types int and float64
}
```

## Text to numbers and back

Text conversions live in the `strconv` package. They return an **error** as a second value instead of raising an exception, so you check `err` straight away.

```go
package main

import (
    "fmt"
    "strconv"
)

func main() {
    age, err := strconv.Atoi("42")          // Atoi: "ASCII to integer"
    fmt.Println(age+1, err)                 // 43 <nil>

    price, _ := strconv.ParseFloat("19.99", 64)
    label := strconv.Itoa(42) + " years"    // Itoa: integer to ASCII
    fmt.Println(price*2, label)

    if _, err := strconv.Atoi("42x"); err != nil {
        fmt.Println("Not a number:", err)
    }
}
```

> **Trap:** `string(65)` gives `"A"` (the character with code 65), not `"65"`. Use `strconv.Itoa(65)` or `fmt.Sprint(65)`.

## Booleans

```go
package main

import (
    "fmt"
    "strconv"
)

func main() {
    b, err := strconv.ParseBool("true")     // accepts 1, t, T, TRUE, true, True, 0, f, F...
    fmt.Println(b, err)
    fmt.Println(strconv.FormatBool(false))
}
```

## Strings, bytes and runes

```go
package main

import "fmt"

func main() {
    word := "héllo"
    b := []byte(word)            // raw bytes: é takes 2 bytes
    r := []rune(word)            // characters: 5 runes
    fmt.Println(len(b), len(r), string(r))
}
```

## Quick reference

| Conversion | Code |
| --- | --- |
| text → int | `strconv.Atoi("42")`, `strconv.ParseInt("ff", 16, 64)` |
| text → float | `strconv.ParseFloat("1.5", 64)` |
| int → text | `strconv.Itoa(42)`, `fmt.Sprint(42)` |
| float → text | `strconv.FormatFloat(x, 'f', 2, 64)`, `fmt.Sprintf("%.2f", x)` |
| int ↔ float | `float64(n)`, `int(x)` (cuts off) |
| text → bool | `strconv.ParseBool(s)` |
| string ↔ bytes / runes | `[]byte(s)`, `[]rune(s)`, `string(b)` |

## Common mistakes

- Ignoring the error from `strconv.Atoi` with `_` and silently using `0` for bad input.
- `string(n)` for a number; `go vet` warns about it.
- Converting a large `int64` to `int32` silently loses the high bits.

## Practice

1. Read the text `"12,7,30"`, split it on commas, convert each part with `strconv.Atoi` and print the sum.
2. Convert a temperature given as the text `"36.6"` from Celsius to Fahrenheit, printed with one decimal place.
3. Write `parseAge(s string) (int, error)` that also rejects negative numbers.

## Interview questions

<details><summary>Does Go have implicit type conversion?</summary>

No. Even `int` and `int64` need an explicit conversion. Only untyped constants, such as the literal `2`, adapt to the type they are used with.
</details>

```quiz-go
[
  {"q": "What does strconv.Atoi(\"7a\") return in Go?", "options": ["7 and nil", "0 and a non-nil error", "It panics"], "answer": 1, "why": "Atoi returns 0 and an error describing the bad input. It does not panic."},
  {"q": "What does string(65) give in Go?", "options": ["\"65\"", "\"A\"", "A compile error"], "answer": 1, "why": "Converting an integer to string treats it as a character code. Use strconv.Itoa for digits."},
  {"q": "Which expression adds an int n to the float64 1.5?", "options": ["n + 1.5", "float64(n) + 1.5", "float(n) + 1.5"], "answer": 1, "why": "Go needs an explicit conversion; the function-like conversion is float64(n)."}
]
```
:::

::: compare
| | Python | Go |
| --- | --- | --- |
| text → int | `int("42")`, raises `ValueError` | `strconv.Atoi("42")`, returns an error |
| int → text | `str(42)` | `strconv.Itoa(42)` |
| Mixing int and float | Automatic | Explicit `float64(n)` |
:::
