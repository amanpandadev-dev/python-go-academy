Type conversion turns a value of one type into another, such as the text `"42"` into the number `42`. Python converts with functions named after the type. Go never converts by itself: you always write the conversion, and text conversions live in the `strconv` package.

## Numbers to numbers

```python
print(int(3.99))      # 3: int() cuts off the decimals
print(round(3.99))    # 4
print(float(7))       # 7.0
print(7 + 2.5)        # 9.5: Python mixes int and float automatically
```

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

Go's conversion functions return an **error** as a second value instead of raising an exception. You check `err != nil` straight away.

> **Trap:** `string(65)` in Go gives `"A"` (the character with code 65), not `"65"`. Use `strconv.Itoa(65)` or `fmt.Sprint(65)`.

## Booleans

```python
print(bool(1), bool(0), bool("False"))   # True False True: any non-empty string is True
print("yes" if True else "no")
```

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

## Strings and lists of characters

```python
word = "hello"
letters = list(word)          # ['h', 'e', 'l', 'l', 'o']
back = "".join(letters)
print(letters, back)
```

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

| Conversion | Python | Go |
| --- | --- | --- |
| text → int | `int("42")` | `strconv.Atoi("42")` |
| text → float | `float("1.5")` | `strconv.ParseFloat("1.5", 64)` |
| int → text | `str(42)` | `strconv.Itoa(42)` or `fmt.Sprint(42)` |
| float → text | `str(1.5)`, `f"{x:.2f}"` | `strconv.FormatFloat(x, 'f', 2, 64)`, `fmt.Sprintf("%.2f", x)` |
| int → float | `float(n)` | `float64(n)` |
| float → int | `int(x)` | `int(x)` |
| text → bool | `s == "true"` | `strconv.ParseBool(s)` |

## Common mistakes

- **Python:** `input()` always returns a string. `input() + 1` raises `TypeError`; write `int(input()) + 1`.
- **Python:** `bool("False")` is `True`. Compare the text instead.
- **Go:** ignoring the error from `strconv.Atoi` with `_` and silently using `0` for bad input.
- **Go:** `string(n)` for numbers. `go vet` warns about it; use `strconv.Itoa`.

## Practice

1. Read the text `"12,7,30"`, split it on commas, convert each part to an int and print the sum, in both languages.
2. Convert a temperature given as the text `"36.6"` from Celsius to Fahrenheit, printed with one decimal place.
3. Write a function that returns whether a string is a valid whole number, using exceptions in Python and the error value in Go.

## Interview questions

<details><summary>Does Go have implicit type conversion?</summary>

No. Even `int` and `int64` need an explicit conversion. Only untyped constants, such as the literal `2`, adapt to the type they are used with.
</details>

<details><summary>What is the difference between int(x) and round(x) in Python?</summary>

`int` cuts off toward zero (`int(-2.7)` is `-2`). `round` goes to the nearest integer, using banker's rounding for halves: `round(2.5)` is `2` and `round(3.5)` is `4`.
</details>

```quiz
[
  {"q": "What does strconv.Atoi(\"7a\") return in Go?", "options": ["7 and nil", "0 and a non-nil error", "It panics"], "answer": 1, "why": "Atoi returns 0 and an error describing the bad input. It does not panic."},
  {"q": "What does string(65) give in Go?", "options": ["\"65\"", "\"A\"", "A compile error"], "answer": 1, "why": "Converting an integer to string treats it as a character code. Use strconv.Itoa for digits."},
  {"q": "In Python, what is int(-2.7)?", "options": ["-3", "-2", "-2.7"], "answer": 1, "why": "int() truncates toward zero."}
]
```
