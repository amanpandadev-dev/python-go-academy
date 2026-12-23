Every value has a type: whole number, decimal, text, true/false and so on. The type decides what you can do with the value.

## The problem it solves

In memory, everything is a row of bits. The bits `01000001` can mean the number 65, or the letter "A", or a part of a photo. The **type** says how to read them, how much space they need, and what you may do with them. You can divide numbers, but not names.

**An analogy.** You find a note with "10". Ten what? Ten rupees, October, a table number, ten out of ten? Without knowing the *kind*, the sign is useless. A type is the kind, written next to every value.

Go wants to know every type before the program runs. That feels strict in the first week. Later you will value it: a whole group of mistakes never reaches your users.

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

## How large is large enough?

Each integer type has a fixed number of bits, and with it a range. More bits need more memory:

| Type | Bytes | Range |
| --- | --- | --- |
| `uint8` / `byte` | 1 | 0 to 255 |
| `int8` | 1 | -128 to 127 |
| `int16` | 2 | about ±32 thousand |
| `int32` / `rune` | 4 | about ±2.1 billion |
| `int64`, `int` | 8 | about ±9.2 billion billion |

For one variable, the size does not matter. For a hundred million sensor values, `int16` instead of `int64` means 200 MB instead of 800 MB. As a rule, take `int`, and think about it again only when you store very many values.

Beware of unsigned types for quantities that you subtract:

```go
package main

import "fmt"

func main() {
    var stock uint = 2
    var ordered uint = 3
    fmt.Println(stock - ordered)
    fmt.Println(int(stock) - int(ordered))
}
```

```text
18446744073709551615
-1
```

There is no -1 in `uint`, so the number wraps around to the largest possible value. A shop with 18 billion billion articles in stock is a funny bug report, but not for the shop. "It can never be negative" is therefore a poor reason for `uint`.

## Money

`0.1 + 0.2` is not exactly `0.3` in any language that uses binary decimals. The computer cannot write 0.1 exactly, just as you cannot write 1/3 exactly as 0.333. For a temperature, this does not matter. For money, it does:

```go
package main

import "fmt"

func main() {
    sum := 0.0
    for range 1000 {
        sum += 0.10
    }
    fmt.Println("with decimals:", sum)

    paise := 0
    for range 1000 {
        paise += 10
    }
    fmt.Printf("with paise:    %d.%02d\n", paise/100, paise%100)
}
```

```text
with decimals: 99.9999999999986
with paise:    100.00
```

So store money as a whole number of the smallest unit. Convert it only for the display.

## Letters are numbers

```go
package main

import "fmt"

func main() {
    word := "héllo"
    fmt.Println("bytes:", len(word))
    fmt.Println("characters:", len([]rune(word)))
    for i, r := range word {
        fmt.Printf("%d:%c=%d  ", i, r, r)
    }
    fmt.Println()
    fmt.Printf("%c %c\n", 'a'+1, 'A'+('z'-'a'))
}
```

```text
bytes: 6
characters: 5
0:h=104  1:é=233  3:l=108  4:l=108  5:o=111
b Z
```

`é` needs two bytes in UTF-8. So the length is 6, although you see 5 letters, and the position jumps from 1 to 3. When you go through a text with `range`, Go gives you whole characters. Because letters are numbers, you can calculate with them: `'a' + 1` is `'b'`.

## Real-world use: a value that may be missing

A customer has not told you their age. If you store `0`, nobody can later say whether they are a baby or did not answer. In Go, there are two usual ways:

```go
package main

import "fmt"

type Customer struct {
    Name string
    Age  *int // nil means: not known
}

func main() {
    age := 34
    for _, c := range []Customer{{"Asha", &age}, {"Ravi", nil}} {
        if c.Age == nil {
            fmt.Println(c.Name, "did not tell us")
        } else {
            fmt.Println(c.Name, "is", *c.Age)
        }
    }
}
```

```text
Asha is 34
Ravi did not tell us
```

The pointer can be `nil`, an `int` cannot. The other way is a second field, such as `AgeKnown bool`. You will meet the same question in every database, where it is called `NULL`.

## Common mistakes

- Dividing two ints and expecting a decimal: `7 / 2` is `3`. Convert first: `float64(7) / 2`.
- Small integer types overflowing silently, such as `int8` going past 127.
- `'abc'` does not compile: a rune holds one character. Use `"abc"`.
- Mixing types in arithmetic: `int + float64` does not compile without a conversion.

## Exercises

1. Print the type of `5`, `5.0`, `"5"`, `'5'` and `true` with `%T`.
2. Use the `math` package to print the largest value of `int8`, `int16`, `int32` and `int64`.
3. Show that an `int8` holding 127 becomes -128 after `++`.
4. Store a price of 49.99 as a whole number of paise and print it back as rupees with two decimals.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

func main() {
    fmt.Printf("%T %T %T %T %T\n", 5, 5.0, "5", '5', true)
}
```

```text
int float64 string int32 bool
```

`'5'` is an `int32`, because `rune` is only another name for it.

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "fmt"
    "math"
)

func main() {
    fmt.Println(math.MaxInt8, math.MaxInt16, math.MaxInt32, math.MaxInt64)
}
```

```text
127 32767 2147483647 9223372036854775807
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

func main() {
    var n int8 = 127
    n++
    fmt.Println(n)
}
```

```text
-128
```

Think of the mileage counter of an old car. After 999999 comes 000000. An `int8` jumps from its largest value to its smallest.

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import "fmt"

func main() {
    paise := 4999
    fmt.Printf("%d.%02d rupees\n", paise/100, paise%100)
}
```

```text
49.99 rupees
```

`%02d` fills up with a zero. Without it, 5 rupees and 5 paise would be printed as 5.5.

</details>

```questions
[B] What is the difference between int and int64?
`int` has 32 or 64 bits, depending on the computer, and today it is nearly always 64. They are still different types, and you have to convert between them.
[B] What does 7 / 2 give in Go?
3. Both are integers, so the result is one too, and the rest is cut off.
[B] Why should money not be stored in float64?
Amounts such as 0.10 cannot be stored exactly in binary, and the tiny errors add up. Use whole paise or a decimal type.
[B] What is a rune in Go?
A `rune` is an alias for `int32` that holds one Unicode code point, such as 'A' or '₹'. A Go `string` is a sequence of bytes; ranging over it with `for _, r := range s` yields runes.
[B] What is the zero value of each basic type?
0 for all numeric types, "" for strings, false for bool, and nil for pointers, slices, maps, channels, functions and interfaces. Structs get the zero value of each field.
[I] What happens when an integer overflows?
It wraps around silently, without an error. The behaviour is defined, but almost never what you want, so check before you calculate with very large values.
[I] What does len("é") return, and why?
2, because `len` counts bytes and `é` needs two in UTF-8. Use `utf8.RuneCountInString` for the number of characters.
[A] How do you show that an integer is missing in Go?
With a pointer (`*int`), a second boolean, or a type such as `sql.Null[int]`. The zero value alone cannot be told apart from a real 0.
```

```quiz
[
  {"q": "In Go, what is 7 / 2 when both are ints?", "options": ["3.5", "3", "4"], "answer": 1, "why": "Integer division drops the remainder. Use float64 values to get 3.5."},
  {"q": "Which Go type can be nil?", "options": ["int", "string", "map[string]int"], "answer": 2, "why": "Maps, slices, pointers, channels, functions and interfaces can be nil. Basic types cannot."},
  {"q": "What does indexing a string, s[0], return in Go?", "options": ["A one-letter string", "A byte", "A rune"], "answer": 1, "why": "Strings are byte sequences, so s[0] is a byte (uint8)."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| Integers | `int`, unlimited size | `int`, `int64`... fixed size, can overflow |
| `7 / 2` | `3.5` | `3` (integer division) |
| One character | `str` of length 1 | `rune` or `byte` |
| Nothing | `None` | `nil` (only for reference-like types) |
| Truthiness | `if items:` works | Needs a real `bool` |
:::
