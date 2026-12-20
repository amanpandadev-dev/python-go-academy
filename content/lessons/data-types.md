Every value has a type: whole number, decimal, text, true/false and so on. The type decides what you can do with the value. Python keeps its list of types short; Go gives you more choice, especially for numbers.

## The basic types side by side

| Kind of value | Python | Go | Example |
| --- | --- | --- | --- |
| Whole numbers | `int` (no size limit) | `int`, `int8` to `int64`, `uint`... | `42` |
| Decimals | `float` (64-bit) | `float64`, `float32` | `3.14` |
| Text | `str` | `string` | `"hello"` |
| One character | `str` of length 1 | `rune` (a Unicode code point), `byte` | `'a'` |
| True / false | `bool`: `True`, `False` | `bool`: `true`, `false` | |
| Nothing | `None` | `nil` (for pointers, slices, maps, errors...) | |
| Complex numbers | `complex` | `complex128` | `2+3j` |

## Numbers

```python
big = 2 ** 100           # Python ints never overflow
print(big)
print(7 / 2)             # 3.5: / always gives a float
print(7 // 2)            # 3: floor division
print(0.1 + 0.2)         # 0.30000000000000004: floats are approximate
print(type(42), type(4.2))
```

```go
package main

import (
    "fmt"
    "math"
)

func main() {
    var small int8 = 127
    small++                       // wraps around to -128: fixed-size ints overflow
    fmt.Println(small)
    fmt.Println(math.MaxInt64)    // the largest int64
    fmt.Println(7 / 2)            // 3: int divided by int stays an int
    fmt.Println(7.0 / 2)          // 3.5
    fmt.Println(0.1 + 0.2 == 0.3) // true here, because Go computes constants exactly
    a, b := 0.1, 0.2
    fmt.Println(a+b == 0.3)       // false: float64 variables are approximate
}
```

**Which Go integer should I use?** Use `int` unless you have a reason not to. It is 64 bits on modern computers. Use `int64`/`int32` when a file format or API needs an exact size, `uint8` (also called `byte`) for raw bytes.

> Never compare money as floats. Store paise or cents as integers, or use Python's `decimal` module.

## Strings

```python
s = "Hello"
t = 'also fine'           # single or double quotes
multi = """spans
several lines"""
print(len(s), s[0], s.upper(), multi)
```

```go
package main

import "fmt"

func main() {
    s := "Hello"           // strings use double quotes
    raw := `C:\no\escapes` // backticks make a raw string, which can span lines
    var c rune = 'H'       // single quotes make a rune (a character)
    fmt.Println(len(s), s[0], string(s[0]), raw, c, string(c))
}
```

In Go, `s[0]` gives a **byte** (the number 72), not a one-letter string. The Strings lesson covers why.

## Booleans

```python
print(5 > 3, True and False, not True)
print(bool(0), bool(""), bool([]), bool("hi"))   # "falsy" values
```

```go
package main

import "fmt"

func main() {
    fmt.Println(5 > 3, true && false, !true)
    // Go has no "truthy" values: if count { } does not compile.
    count := 0
    fmt.Println(count != 0)
}
```

Python treats `0`, `""`, `[]`, `{}` and `None` as false in an `if`. Go requires a real `bool`, so you write `if count != 0` or `if len(list) > 0`.

## None and nil

```python
result = None
print(result is None)     # use "is" to check for None
```

```go
package main

import "fmt"

func main() {
    var nums []int        // a nil slice
    var ages map[string]int
    var err error
    fmt.Println(nums == nil, ages == nil, err == nil)
}
```

`nil` is the zero value for pointers, slices, maps, channels, functions and interfaces. An `int` or `string` can never be `nil`.

## Checking a type

```python
x = 3.5
print(type(x))                 # <class 'float'>
print(isinstance(x, float))    # True
```

```go
package main

import "fmt"

func main() {
    x := 3.5
    fmt.Printf("%T\n", x)       // float64
    var anything any = "hi"    // any can hold a value of any type
    if s, ok := anything.(string); ok {
        fmt.Println("it is a string:", s)
    }
}
```

## Common mistakes

- **Python:** `0.1 + 0.2 == 0.3` is `False`. Compare floats with `math.isclose(a, b)`.
- **Go:** dividing two ints and expecting a decimal: `7 / 2` is `3`. Convert first: `float64(7) / 2`.
- **Go:** writing `"a"` when you meant a rune, or `'abc'` (a rune holds one character only).
- **Go:** a small int type overflowing silently, such as `int8` going past 127.

## Practice

1. Print the type of `5`, `5.0`, `"5"`, `True` and `None` in Python, and of the same values in Go with `%T` (use `nil` only for a pointer or slice).
2. In Go, find the largest value of `int8`, `int16`, `int32` and `int64` using the `math` package.
3. Write a check that a Python list is empty without using `len`.
4. Store a price of 49.99 as a whole number of paise in both languages and print it back as rupees.

## Interview questions

<details><summary>Why does 0.1 + 0.2 not equal 0.3?</summary>

Floats are stored in binary, and 0.1 has no exact binary form, just as 1/3 has no exact decimal form. The tiny rounding errors add up. Compare with a tolerance, or use decimal types for money.
</details>

<details><summary>What is a rune in Go?</summary>

A `rune` is an alias for `int32` that holds one Unicode code point, such as 'A' or '₹'. A Go `string` is a sequence of bytes; ranging over it with `for _, r := range s` yields runes.
</details>

```quiz
[
  {"q": "In Go, what is 7 / 2 when both are ints?", "options": ["3.5", "3", "4"], "answer": 1, "why": "Integer division drops the remainder. Use float64 values to get 3.5."},
  {"q": "Which Python value counts as true in an if statement?", "options": ["0", "\"\"", "\"0\""], "answer": 2, "why": "A non-empty string is truthy, even \"0\". Empty strings and 0 are falsy."},
  {"q": "Which Go type can be nil?", "options": ["int", "string", "map[string]int"], "answer": 2, "why": "Maps, slices, pointers, channels, functions and interfaces can be nil. Basic types cannot."}
]
```
