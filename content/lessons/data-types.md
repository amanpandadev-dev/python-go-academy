Every value has a type: whole number, decimal, text, true/false and so on. The type decides what you can do with the value.

::: python
## The basic types

| Kind of value | Type | Example |
| --- | --- | --- |
| Whole numbers | `int` (no size limit) | `42`, `-7`, `10**100` |
| Decimals | `float` (64-bit) | `3.14`, `1e-3` |
| Text | `str` | `"hello"`, `'hi'` |
| True / false | `bool` | `True`, `False` |
| Nothing | `NoneType` | `None` |
| Complex numbers | `complex` | `2+3j` |

## Numbers

Python integers grow as big as you need; they never overflow. Floats are approximate, like in every language.

```python
big = 2 ** 100           # Python ints never overflow
print(big)
print(7 / 2)             # 3.5: / always gives a float
print(7 // 2)            # 3: floor division
print(0.1 + 0.2)         # 0.30000000000000004: floats are approximate
print(type(42), type(4.2))
```

> Never store money as a float. Store paise or cents as integers, or use the `decimal` module.

## Strings

Single and double quotes mean the same thing. Triple quotes span several lines. A single character is just a string of length 1.

```python
s = "Hello"
t = 'also fine'           # single or double quotes
multi = """spans
several lines"""
print(len(s), s[0], s.upper(), multi)
```

## Booleans and truthiness

`True` and `False` are capitalised. In an `if`, Python also treats other values as true or false ("truthy" and "falsy"): `0`, `0.0`, `""`, `[]`, `{}`, `set()` and `None` are falsy; everything else is truthy.

```python
print(5 > 3, True and False, not True)
print(bool(0), bool(""), bool([]), bool("hi"))   # "falsy" values
```

## None

`None` means "no value". Functions without a `return` give back `None`. Check for it with `is`:

```python
result = None
print(result is None)     # use "is" to check for None
```

## Checking a type

```python
x = 3.5
print(type(x))                 # <class 'float'>
print(isinstance(x, float))    # True
```

Prefer `isinstance` over `type(x) == ...`; it also accepts subclasses.

## Common mistakes

- `0.1 + 0.2 == 0.3` is `False`. Compare floats with `math.isclose(a, b)`.
- `True` and `False` must be capitalised; `true` raises `NameError`.
- Treating `"0"` as false: any non-empty string, even `"0"` or `"False"`, is truthy.

## Practice

1. Print the type of `5`, `5.0`, `"5"`, `True` and `None`.
2. Compute 2 to the power 200 and count its digits with `len(str(...))`.
3. Write a check that a list is empty without using `len`.
4. Store a price of 49.99 as a whole number of paise and print it back as rupees.

## Interview questions

<details><summary>Why does 0.1 + 0.2 not equal 0.3?</summary>

Floats are stored in binary, and 0.1 has no exact binary form, just as 1/3 has no exact decimal form. The tiny rounding errors add up. Compare with a tolerance, or use `decimal.Decimal` for money.
</details>

<details><summary>Which built-in types are mutable?</summary>

`list`, `dict`, `set` and `bytearray` can change in place. `int`, `float`, `bool`, `str`, `tuple`, `frozenset` and `bytes` cannot; "changing" them creates a new object.
</details>

```quiz-python
[
  {"q": "Which Python value counts as true in an if statement?", "options": ["0", "\"\"", "\"0\""], "answer": 2, "why": "A non-empty string is truthy, even \"0\". Empty strings and 0 are falsy."},
  {"q": "What is 2 ** 100 in Python?", "options": ["An overflow error", "A very large exact integer", "A float approximation"], "answer": 1, "why": "Python ints have unlimited precision."},
  {"q": "How should you check whether x is None?", "options": ["x == None", "x is None", "not x"], "answer": 1, "why": "There is only one None object, so is checks it directly; not x is also true for 0 and \"\"."}
]
```
:::

::: go
## The basic types

| Kind of value | Types | Example |
| --- | --- | --- |
| Whole numbers | `int`, `int8`, `int16`, `int32`, `int64`, `uint`, `uint8`... | `42` |
| Decimals | `float64`, `float32` | `3.14` |
| Text | `string` | `"hello"`, `` `raw` `` |
| One character | `rune` (Unicode code point), `byte` | `'a'` |
| True / false | `bool` | `true`, `false` |
| Complex numbers | `complex128`, `complex64` | `2+3i` |
| No value | `nil` (for pointers, slices, maps, channels, functions, interfaces) | |

## Numbers

Go integers have a fixed size and **wrap around** silently when they overflow. Dividing two integers gives an integer.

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

**Which integer should I use?** `int` unless you have a reason not to; it is 64 bits on modern computers. Use `int64`/`int32` when a file format or API needs an exact size, and `byte` (`uint8`) for raw bytes.

## Strings, bytes and runes

Strings use double quotes, or backticks for raw strings that ignore escapes and can span lines. Single quotes make a **rune**, one Unicode character. Indexing a string gives a **byte**.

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

## Booleans

Go has no "truthy" values. An `if` needs a real `bool`, so you write `if count != 0` or `if len(items) > 0`.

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

## nil

`nil` is the zero value for pointers, slices, maps, channels, functions and interfaces. An `int` or `string` can never be `nil`.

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

## Checking a type

`%T` prints a value's type. A value of type `any` (the empty interface) can hold anything, and a **type assertion** gets the concrete value back out.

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

- Dividing two ints and expecting a decimal: `7 / 2` is `3`. Convert first: `float64(7) / 2`.
- Small integer types overflowing silently, such as `int8` going past 127.
- `'abc'` does not compile: a rune holds one character. Use `"abc"`.
- Mixing types in arithmetic: `int + float64` does not compile without a conversion.

## Practice

1. Print the type of `5`, `5.0`, `"5"`, `'5'` and `true` with `%T`.
2. Use the `math` package to print the largest value of `int8`, `int16`, `int32` and `int64`.
3. Show that an `int8` holding 127 becomes -128 after `++`.
4. Store a price of 49.99 as a whole number of paise and print it back as rupees with two decimals.

## Interview questions

<details><summary>What is a rune in Go?</summary>

A `rune` is an alias for `int32` that holds one Unicode code point, such as 'A' or '₹'. A Go `string` is a sequence of bytes; ranging over it with `for _, r := range s` yields runes.
</details>

<details><summary>What is the zero value of each basic type?</summary>

0 for all numeric types, "" for strings, false for bool, and nil for pointers, slices, maps, channels, functions and interfaces. Structs get the zero value of each field.
</details>

```quiz-go
[
  {"q": "In Go, what is 7 / 2 when both are ints?", "options": ["3.5", "3", "4"], "answer": 1, "why": "Integer division drops the remainder. Use float64 values to get 3.5."},
  {"q": "Which Go type can be nil?", "options": ["int", "string", "map[string]int"], "answer": 2, "why": "Maps, slices, pointers, channels, functions and interfaces can be nil. Basic types cannot."},
  {"q": "What does indexing a string, s[0], return in Go?", "options": ["A one-letter string", "A byte", "A rune"], "answer": 1, "why": "Strings are byte sequences, so s[0] is a byte (uint8)."}
]
```
:::

::: compare
| | Python | Go |
| --- | --- | --- |
| Integers | `int`, unlimited size | `int`, `int64`... fixed size, can overflow |
| `7 / 2` | `3.5` | `3` (integer division) |
| One character | `str` of length 1 | `rune` or `byte` |
| Nothing | `None` | `nil` (only for reference-like types) |
| Truthiness | `if items:` works | Needs a real `bool` |
:::
