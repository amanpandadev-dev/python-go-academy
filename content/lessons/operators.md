Operators combine values: `+` adds, `==` compares, logical operators join conditions.

## The problem it solves

You have values. Now you want to do something with them: add, compare, combine conditions. **Operators** are the small signs for that. Most you know from school. The interesting part is where the computer differs from the school book: division, the rest of a division, and the order in which things happen.

**An analogy.** Operators are like the tools in a kitchen drawer. A knife and a spoon are easy. But whoever knows what the odd-looking third tool is for, is finished in half the time. In programming, this odd-looking tool is `%`, the rest of a division. You will use it all the time.

## Arithmetic

| Operation | Symbol | Example | Result |
| --- | --- | --- | --- |
| Add, subtract, multiply | `+ - *` | `7 * 2` | `14` |
| Divide | `/` | `7 / 2` | `3` with ints, `3.5` with floats |
| Remainder | `%` | `7 % 3` | `1` (integers only) |
| Power | `math.Pow(2, 10)` | | `1024` (a float64) |
| Increment, decrement | `x++`, `x--` | | statements only |
| Update in place | `+= -= *= /=` | `x += 1` | |

Integer division truncates toward zero, like C: `-7 / 2` is `-3`. There is no `**` operator.

```go
package main

import (
    "fmt"
    "math"
)

func main() {
    fmt.Println(7/2, 7.0/2, 7%3, math.Pow(2, 10))
    fmt.Println(-7/2, -7%2)  // -3 -1: Go truncates toward zero, like C
    x := 5
    x += 3
    x *= 2
    x++                      // x++ is a statement, not an expression
    fmt.Println(x)           // 17
}
```

## Comparison

`==`, `!=`, `<`, `>`, `<=`, `>=`. Strings compare byte by byte. There are no chained comparisons; join them with `&&`.

```go
package main

import "fmt"

func main() {
    age := 25
    fmt.Println(18 <= age && age < 60) // Go has no chains: join with &&
    fmt.Println("apple" < "banana")
}
```

## Logic

`&&`, `||` and `!`. They short-circuit, and they only work on `bool` values.

```go
package main

import "fmt"

func main() {
    hasTicket, isVIP := true, false
    fmt.Println(hasTicket && !isVIP)
    name := ""
    if name == "" {             // Go needs an explicit default
        name = "Guest"
    }
    fmt.Println(name)
}
```

## Checking membership

Go has no `in` operator. Use `slices.Contains`, `strings.Contains`, or a map lookup:

```go
package main

import (
    "fmt"
    "slices"
    "strings"
)

func main() {
    fmt.Println(slices.Contains([]int{1, 2, 3}, 3))
    fmt.Println(strings.Contains("concatenate", "cat"))
    seen := map[string]bool{"go": true}
    fmt.Println(seen["go"], seen["rust"])
}
```

## Bitwise operators

`&`, `|`, `^` (xor, and also bitwise NOT when used with one operand: `^x`), `&^` (and-not, clears bits), `<<` and `>>`.

```go
package main

import "fmt"

func main() {
    fmt.Println(6&3, 6|3, 6^3, 1<<4)  // 2 7 5 16
    n := 16
    fmt.Println(n&(n-1) == 0)          // true: 16 is a power of two
}
```

## Precedence

Go has five levels, highest first: `* / % << >> & &^`, then `+ - | ^`, then comparisons, then `&&`, then `||`. When unsure, add brackets; `gofmt` will space them for you.

## What % is good for

`a % b` answers: what is left over when I divide `a` by `b`? This small question solves a surprising number of tasks:

```go
package main

import "fmt"

func main() {
    seconds := 7384
    fmt.Printf("%d:%02d:%02d\n", seconds/3600, seconds/60%60, seconds%60)

    seats := []string{"red", "green", "blue"}
    for person := range 5 { // go round in a circle
        fmt.Print(seats[person%len(seats)], " ")
    }
    fmt.Println()

    fmt.Println(10%2 == 0, 7%2 == 0) // is it even?
    fmt.Println((5+7-9)%7, (2-5)%7)  // careful with negative numbers
    fmt.Println(((2-5)%7 + 7) % 7)   // always between 0 and 6
}
```

```text
2:03:04
red green blue red green
true false
3 -3
4
```

In Go, the rest has the sign of the first number. If you go backwards in a circle, add the length once and take the rest again, as in the last line.

## The right side is sometimes never looked at

`&&` and `||` stop as soon as the result is clear. This is called **short circuit**, and it protects you:

```go
package main

import "fmt"

func check(name string, result bool) bool {
    fmt.Println("  checking", name)
    return result
}

func main() {
    fmt.Println(check("logged in", false) && check("is admin", true))
    fmt.Println(check("is owner", true) || check("is admin", false))

    var items []int
    if len(items) > 0 && items[0] == 5 { // without the first part: panic
        fmt.Println("starts with 5")
    }
}
```

```text
  checking logged in
false
  checking is owner
true
```

So put the cheap or protecting check first, and the expensive one second.

## Turning a condition around

"Not (a and b)" is the same as "(not a) or (not b)". Beginners often write the wrong one of the two:

```go
package main

import "fmt"

func main() {
    for _, age := range []int{10, 30, 70} {
        inside := age >= 18 && age <= 65
        outside := age < 18 || age > 65 // the exact opposite
        fmt.Println(age, inside, outside, outside == !inside)
    }
}
```

```text
10 false true true
30 true false true
70 false true true
```

When you turn a condition around, *every* part changes: `>=` becomes `<`, and `&&` becomes `||`.

## Switches in a single number

Bits look like a topic for specialists. The idea is simple: a number is a row of switches. Go's own library uses this, for example for file rights:

```go
package main

import "fmt"

type Right uint8

const (
    Read   Right = 1 << iota // 001
    Write                    // 010
    Delete                   // 100
)

func main() {
    mine := Read | Write // switch both on
    fmt.Printf("%03b\n", mine)
    fmt.Println("may write: ", mine&Write != 0)
    fmt.Println("may delete:", mine&Delete != 0)
    mine &^= Write // switch one off
    fmt.Printf("%03b\n", mine)
}
```

```text
011
may write:  true
may delete: false
001
```

Read `|` as "switch on", `& x != 0` as "is it on?" and `&^` as "switch off".

## Real-world use: how many pages?

You have 95 products and show 20 on each page. How many pages are there? `95 / 20` is 4, and the last 15 products would be missing. This little formula rounds up without decimals:

```go
package main

import "fmt"

func pages(items, size int) int {
    return (items + size - 1) / size
}

func main() {
    fmt.Println(pages(95, 20), pages(100, 20), pages(101, 20), pages(0, 20))
}
```

```text
5 5 6 0
```

You will find it in nearly every service that returns lists.

## Common mistakes

- `y = x++` does not compile: `x++` is a statement, not an expression.
- `2 ^ 3` is XOR (1), not power. Use `math.Pow` or a shift for powers of two.
- Mixing types: `n * 1.5` does not compile when `n` is an `int`.

## Exercises

1. Check whether a year is a leap year.
2. Print the last digit and the number without its last digit for `4827`.
3. Compute 2 to the power 20 with a shift instead of `math.Pow`.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

func leap(y int) bool {
    return y%4 == 0 && y%100 != 0 || y%400 == 0
}

func main() {
    fmt.Println(leap(2024), leap(1900), leap(2000), leap(2026))
}
```

```text
true false true false
```

`&&` is stronger than `||`, so the first two parts belong together. Brackets are not needed, but they do not harm either.

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import "fmt"

func main() {
    n := 4827
    fmt.Println(n%10, n/10)
}
```

```text
7 482
```

If you repeat both steps until the number is 0, you get all the digits, from the back to the front.

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

func main() {
    fmt.Println(1 << 20)
}
```

```text
1048576
```

Each shift to the left doubles the number. `1 << 20` is a little more than a million, and it is an exact integer. `math.Pow` calculates with decimals.

</details>

```questions
[B] What does the % operator do?
It gives the rest of an integer division: `17 % 5` is 2. Typical uses are even or odd, going in circles, and splitting time.
[B] What is the difference between = and ==?
`=` stores a value, `==` compares two. Go does not allow `=` as a condition, so the typical confusion is a compile error.
[B] Which one is stronger, && or ||?
`&&`, just as multiplication is stronger than addition. Use brackets when you mix them, for the reader.
[B] What does &^ do?
AND NOT: `a &^ b` clears in `a` every bit that is set in `b`. It is handy for turning flags off.
[B] Why is -7 / 2 equal to -3 in Go?
Go's integer division truncates toward zero, and the remainder takes the sign of the dividend (`-7 % 2` is `-1`), so `(a/b)*b + a%b == a` always holds.
[I] What is short-circuit evaluation?
The right side of `&&` and `||` is only evaluated if it can still change the result. So `p != nil && p.Age > 18` is safe.
[I] How do you round up in an integer division?
`(a + b - 1) / b` for positive numbers. It avoids decimals and their rounding errors.
[A] Is i++ an expression in Go?
No, it is a statement. You cannot write `x = i++`, and `++i` does not exist. This removes the famous puzzles about their order from C.
```

```quiz
[
  {"q": "What is 2 ^ 3 in Go?", "options": ["8", "1", "6"], "answer": 1, "why": "^ is bitwise XOR: 010 XOR 011 = 001."},
  {"q": "Which is valid Go?", "options": ["y = x++", "x++", "++x"], "answer": 1, "why": "Only the statement form x++ exists in Go."},
  {"q": "How do you check 18 <= age < 60 in Go?", "options": ["18 <= age < 60", "18 <= age && age < 60", "age in 18..60"], "answer": 1, "why": "Go has no chained comparisons."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| `7 / 2` | `3.5` | `3` (ints) |
| Power | `2 ** 10` | `math.Pow(2, 10)` |
| Logic | `and or not` | `&& \|\| !` |
| Increment | `x += 1` | `x++` |
| Membership | `x in items` | `slices.Contains(items, x)` |
:::
