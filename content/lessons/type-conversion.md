Type conversion turns a value of one type into another, such as the text `"42"` into the number `42`. You need it constantly: user input, files and web requests all arrive as text.

## The problem it solves

Data from outside is almost always text: from a form, a file, the command line, a web address. "42" from a form is two characters, not a number, and you cannot calculate with it. In the other direction, you have a number and need a text to show it. So nearly every program converts, and nearly every program has to deal with text that is *not* a number.

**An analogy.** You travel and change money. Some exchanges are exact, some lose a little, and some notes nobody accepts. Go behaves like an honest exchange office. It never changes anything in secret, you have to ask for each conversion. And if a note is not valid, you get it back with an explanation: the error.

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

## Losing something on the way

A conversion between numbers always "works". But not everything survives:

```go
package main

import (
    "fmt"
    "math"
)

func main() {
    price := 9.99
    fmt.Println(int(price))             // cuts off, does not round
    fmt.Println(int(math.Round(price))) // rounds

    big := 300
    fmt.Println(uint8(big)) // 300 does not fit into one byte
    exact := 9007199254740993
    fmt.Println(int(float64(exact)))
}
```

```text
9
10
44
9007199254740992
```

300 becomes 44, because only the lowest 8 bits remain (300 - 256). And a `float64` has only about 15 to 16 exact digits, so the last digit of a very large number changes. Large ids should therefore never travel through a `float64`.

## Checking before you cut

If a value comes from outside, check the range first. This function gives an error instead of a wrong number:

```go
package main

import (
    "fmt"
    "math"
)

func toByte(n int) (uint8, error) {
    if n < 0 || n > math.MaxUint8 {
        return 0, fmt.Errorf("%d does not fit into 0 to 255", n)
    }
    return uint8(n), nil
}

func main() {
    fmt.Println(toByte(200))
    fmt.Println(toByte(300))
}
```

```text
200 <nil>
0 300 does not fit into 0 to 255
```

## What went wrong?

`strconv` distinguishes between "this is not a number" and "this number is too large". That helps you to give the user a good answer:

```go
package main

import (
    "errors"
    "fmt"
    "strconv"
)

func explain(text string) string {
    n, err := strconv.ParseInt(text, 10, 16) // base 10, must fit into 16 bits
    switch {
    case errors.Is(err, strconv.ErrRange):
        return "too large"
    case errors.Is(err, strconv.ErrSyntax):
        return "not a number"
    }
    return fmt.Sprint("fine: ", n)
}

func main() {
    for _, t := range []string{"1200", "99999", "12a", " 7", ""} {
        fmt.Printf("%q -> %s\n", t, explain(t))
    }
}
```

```text
"1200" -> fine: 1200
"99999" -> too large
"12a" -> not a number
" 7" -> not a number
"" -> not a number
```

Notice `" 7"`. A single space in front is enough to fail. People and files produce spaces all the time, so use `strings.TrimSpace(text)` before you convert.

## Other number systems

The second argument of `ParseInt` is the base. In the other direction, `Printf` helps:

```go
package main

import (
    "fmt"
    "strconv"
)

func main() {
    red, _ := strconv.ParseInt("ff", 16, 64)
    bits, _ := strconv.ParseInt("1010", 2, 64)
    fmt.Println(red, bits)
    fmt.Printf("%x %b %08b\n", 255, 10, 10)
    fmt.Println(strconv.FormatInt(255, 2))
}
```

```text
255 10
ff 1010 00001010
11111111
```

## Real-world use: settings from the environment

A service gets its settings as text. A good program converts them once, at the start, and stops with a clear message if something is wrong:

```go
package main

import (
    "fmt"
    "strconv"
    "strings"
)

func intSetting(name, value string, def int) (int, error) {
    value = strings.TrimSpace(value)
    if value == "" {
        return def, nil // not set: take the default
    }
    n, err := strconv.Atoi(value)
    if err != nil {
        return 0, fmt.Errorf("setting %s: %q is not a whole number", name, value)
    }
    return n, nil
}

func main() {
    fmt.Println(intSetting("PORT", "", 8080))
    fmt.Println(intSetting("PORT", " 9000 ", 8080))
    fmt.Println(intSetting("PORT", "80a", 8080))
}
```

```text
8080 <nil>
9000 <nil>
0 setting PORT: "80a" is not a whole number
```

"Not set" and "set, but wrong" are two different situations. If you treat both with the default, somebody will search for hours why their setting has no effect.

## Common mistakes

- Ignoring the error from `strconv.Atoi` with `_` and silently using `0` for bad input.
- `string(n)` for a number; `go vet` warns about it.
- Converting a large `int64` to `int32` silently loses the high bits.

## Exercises

1. Read the text `"12,7,30"`, split it on commas, convert each part with `strconv.Atoi` and print the sum.
2. Convert a temperature given as the text `"36.6"` from Celsius to Fahrenheit, printed with one decimal place.
3. Write `parseAge(s string) (int, error)` that also rejects negative numbers.

<details><summary>Solution to exercise 1</summary>

```go
package main

import (
    "fmt"
    "strconv"
    "strings"
)

func main() {
    sum := 0
    for _, part := range strings.Split("12,7,30", ",") {
        n, err := strconv.Atoi(strings.TrimSpace(part))
        if err != nil {
            fmt.Println("skipped:", err)
            continue
        }
        sum += n
    }
    fmt.Println(sum)
}
```

```text
49
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "fmt"
    "strconv"
)

func main() {
    c, err := strconv.ParseFloat("36.6", 64)
    if err != nil {
        fmt.Println(err)
        return
    }
    fmt.Printf("%.1f F\n", c*9/5+32)
}
```

```text
97.9 F
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import (
    "fmt"
    "strconv"
    "strings"
)

func parseAge(s string) (int, error) {
    n, err := strconv.Atoi(strings.TrimSpace(s))
    if err != nil {
        return 0, fmt.Errorf("age %q: %w", s, err)
    }
    if n < 0 || n > 150 {
        return 0, fmt.Errorf("age %d is not possible", n)
    }
    return n, nil
}

func main() {
    fmt.Println(parseAge("21"))
    fmt.Println(parseAge("-3"))
    fmt.Println(parseAge("x"))
}
```

```text
21 <nil>
0 age -3 is not possible
0 age "x": strconv.Atoi: parsing "x": invalid syntax
```

</details>

```questions
[B] What does strconv.Atoi return?
Two values: the number and an error. If the text is not a whole number, the error is not nil, and you must not use the number.
[B] What does string(65) produce, and what did the author probably want?
"A", the character with the number 65. For the text "65" use `strconv.Itoa(65)` or `fmt.Sprint(65)`. `go vet` warns about it.
[B] Does int(9.99) round?
No, it cuts off everything after the point and gives 9. Use `math.Round` first.
[B] Does Go have implicit type conversion?
No. Even `int` and `int64` need an explicit conversion. Only untyped constants, such as the literal `2`, adapt to the type they are used with.
[I] Why does Go not convert int to float64 on its own?
Because conversions can lose information. If they are visible in the code, the reader knows where that may happen.
[I] What happens in uint8(x) when x is 300?
You get 44. Only the lowest 8 bits are kept, without any error. Check the range before converting values from outside.
[A] Why are large ids sent as text in many JSON interfaces?
Many programs, among them every browser, read JSON numbers as float64. This is exact only up to 2 to the power of 53. Larger ids would silently change.
```

```quiz
[
  {"q": "What does strconv.Atoi(\"7a\") return in Go?", "options": ["7 and nil", "0 and a non-nil error", "It panics"], "answer": 1, "why": "Atoi returns 0 and an error describing the bad input. It does not panic."},
  {"q": "What does string(65) give in Go?", "options": ["\"65\"", "\"A\"", "A compile error"], "answer": 1, "why": "Converting an integer to string treats it as a character code. Use strconv.Itoa for digits."},
  {"q": "Which expression adds an int n to the float64 1.5?", "options": ["n + 1.5", "float64(n) + 1.5", "float(n) + 1.5"], "answer": 1, "why": "Go needs an explicit conversion; the function-like conversion is float64(n)."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| text → int | `int("42")`, raises `ValueError` | `strconv.Atoi("42")`, returns an error |
| int → text | `str(42)` | `strconv.Itoa(42)` |
| Mixing int and float | Automatic | Explicit `float64(n)` |
:::
