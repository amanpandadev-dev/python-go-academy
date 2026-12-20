Operators combine values: `+` adds, `==` compares, logical operators join conditions.

::: python
## Arithmetic

| Operation | Symbol | Example | Result |
| --- | --- | --- | --- |
| Add, subtract, multiply | `+ - *` | `7 * 2` | `14` |
| Divide | `/` | `7 / 2` | `3.5` (always a float) |
| Floor divide | `//` | `7 // 2` | `3` |
| Remainder | `%` | `7 % 3` | `1` |
| Power | `**` | `2 ** 10` | `1024` |
| Update in place | `+= -= *= /=` | `x += 1` | |

Python has no `++`; write `x += 1`. Floor division rounds toward minus infinity, so `-7 // 2` is `-4`.

```python
print(7 / 2, 7 // 2, 7 % 3, 2 ** 10)
print(-7 // 2, -7 % 2)    # -4 1: Python floors toward minus infinity
x = 5
x += 3
x *= 2
print(x)                  # 16
```

## Comparison

`==`, `!=`, `<`, `>`, `<=`, `>=`. Python lets you **chain** comparisons, and strings compare alphabetically.

```python
age = 25
print(18 <= age < 60)          # True: a chained comparison
print("apple" < "banana")      # True: strings compare alphabetically
```

## Logic

`and`, `or` and `not` are words. `and`/`or` **short-circuit**: in `a and b`, if `a` is false, `b` is never evaluated. They also return one of their operands, which gives a neat default idiom.

```python
has_ticket, is_vip = True, False
print(has_ticket and not is_vip)
name = ""
print(name or "Guest")      # "or" returns the first truthy value: Guest
```

## Membership and identity

`in` checks whether something is in a collection or string. `is` checks whether two names refer to the very same object; use it only for `None`.

```python
print(3 in [1, 2, 3])        # True
print("cat" in "concatenate") # True
a = [1, 2]
b = a
print(a is b, a == [1, 2], a is [1, 2])   # True True False
```

## Bitwise operators

`&` (and), `|` (or), `^` (xor), `~` (not), `<<` and `>>` (shifts) work on the binary form of integers.

```python
print(6 & 3, 6 | 3, 6 ^ 3, 1 << 4)   # 2 7 5 16
n = 12
print(n & (n - 1) == 0)               # is n a power of two? False
```

## Precedence

From highest to lowest: brackets, `**`, unary minus, `* / // %`, `+ -`, comparisons, `not`, `and`, `or`. When unsure, add brackets.

## Common mistakes

- `x++` is a syntax error. Write `x += 1`.
- Using `is` to compare numbers or strings. Use `==`.
- `2 ^ 3` is XOR (1), not power. Use `2 ** 3`.

## Practice

1. Check whether a year is a leap year: divisible by 4, except centuries, unless divisible by 400.
2. Print the last digit and the number without its last digit for `4827`.
3. Use a bitwise operator to check whether a number is odd.

## Interview questions

<details><summary>What is short-circuit evaluation?</summary>

In `A and B`, if A is false the result must be false, so B never runs. In `A or B`, if A is true, B is skipped. It avoids errors such as dividing by zero in `d != 0 and n / d > 2`.
</details>

<details><summary>Why is -7 // 2 equal to -4?</summary>

Floor division rounds toward minus infinity, and the remainder takes the sign of the divisor, so that `(a // b) * b + a % b == a` always holds.
</details>

```quiz-python
[
  {"q": "What does name or \"Guest\" give in Python when name is an empty string?", "options": ["\"\"", "\"Guest\"", "False"], "answer": 1, "why": "or returns the first truthy value, and an empty string is falsy."},
  {"q": "What is 7 // 2?", "options": ["3.5", "3", "4"], "answer": 1, "why": "// is floor division."},
  {"q": "What does 18 <= 25 < 60 give?", "options": ["True", "False", "A syntax error"], "answer": 0, "why": "Python supports chained comparisons."}
]
```
:::

::: go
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

## Common mistakes

- `y = x++` does not compile: `x++` is a statement, not an expression.
- `2 ^ 3` is XOR (1), not power. Use `math.Pow` or a shift for powers of two.
- Mixing types: `n * 1.5` does not compile when `n` is an `int`.

## Practice

1. Check whether a year is a leap year.
2. Print the last digit and the number without its last digit for `4827`.
3. Compute 2 to the power 20 with a shift instead of `math.Pow`.

## Interview questions

<details><summary>What does &^ do?</summary>

AND NOT: `a &^ b` clears in `a` every bit that is set in `b`. It is handy for turning flags off.
</details>

<details><summary>Why is -7 / 2 equal to -3 in Go?</summary>

Go's integer division truncates toward zero, and the remainder takes the sign of the dividend (`-7 % 2` is `-1`), so `(a/b)*b + a%b == a` always holds.
</details>

```quiz-go
[
  {"q": "What is 2 ^ 3 in Go?", "options": ["8", "1", "6"], "answer": 1, "why": "^ is bitwise XOR: 010 XOR 011 = 001."},
  {"q": "Which is valid Go?", "options": ["y = x++", "x++", "++x"], "answer": 1, "why": "Only the statement form x++ exists in Go."},
  {"q": "How do you check 18 <= age < 60 in Go?", "options": ["18 <= age < 60", "18 <= age && age < 60", "age in 18..60"], "answer": 1, "why": "Go has no chained comparisons."}
]
```
:::

::: compare
| | Python | Go |
| --- | --- | --- |
| `7 / 2` | `3.5` | `3` (ints) |
| Power | `2 ** 10` | `math.Pow(2, 10)` |
| Logic | `and or not` | `&& \|\| !` |
| Increment | `x += 1` | `x++` |
| Membership | `x in items` | `slices.Contains(items, x)` |
:::
