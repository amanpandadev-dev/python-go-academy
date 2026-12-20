Operators combine values: `+` adds, `==` compares, `and`/`&&` joins conditions. Most look the same in both languages. The differences are in division, logic keywords and a few operators only one language has.

## Arithmetic

| Operation | Python | Go | Note |
| --- | --- | --- | --- |
| Add, subtract, multiply | `+ - *` | `+ - *` | |
| Divide | `7 / 2` → `3.5` | `7 / 2` → `3` | Go: int / int stays int |
| Floor divide | `7 // 2` → `3` | `7 / 2` with ints | |
| Remainder | `7 % 3` → `1` | `7 % 3` → `1` | Sign differs for negatives |
| Power | `2 ** 10` | `math.Pow(2, 10)` (float) | Go has no `**` |
| Increment | `x += 1` | `x++` or `x += 1` | Python has no `++` |

```python
print(7 / 2, 7 // 2, 7 % 3, 2 ** 10)
print(-7 // 2, -7 % 2)    # -4 1: Python floors toward minus infinity
x = 5
x += 3
x *= 2
print(x)                  # 16
```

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

Both languages use `==`, `!=`, `<`, `>`, `<=`, `>=`. Python also allows chains:

```python
age = 25
print(18 <= age < 60)          # True: a chained comparison
print("apple" < "banana")      # True: strings compare alphabetically
```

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

| Meaning | Python | Go |
| --- | --- | --- |
| Both true | `and` | `&&` |
| Either true | `or` | `\|\|` |
| Not | `not` | `!` |

```python
has_ticket, is_vip = True, False
print(has_ticket and not is_vip)
name = ""
print(name or "Guest")      # "or" returns the first truthy value: Guest
```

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

Both languages **short-circuit**: in `a and b`, if `a` is false, `b` is never evaluated. That makes checks like `if items and items[0] > 0` safe.

## Membership and identity (Python only)

```python
print(3 in [1, 2, 3])        # True
print("cat" in "concatenate") # True
a = [1, 2]
b = a
print(a is b, a == [1, 2], a is [1, 2])   # True True False
```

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

| Operation | Python | Go |
| --- | --- | --- |
| AND, OR, XOR | `& \| ^` | `& \| ^` |
| NOT | `~x` | `^x` |
| Shift | `<< >>` | `<< >>` |
| AND NOT | `a & ~b` | `a &^ b` |

```python
print(6 & 3, 6 | 3, 6 ^ 3, 1 << 4)   # 2 7 5 16
n = 12
print(n & (n - 1) == 0)               # is n a power of two? False
```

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

From highest to lowest, roughly: brackets, `**`, unary minus, `* / // %`, `+ -`, comparisons, `not`, `and`, `or`. Go's order is similar but `&&` binds tighter than `||`. When unsure, add brackets: they cost nothing and help the reader.

## Common mistakes

- **Python:** `x++` is a syntax error. Write `x += 1`.
- **Python:** using `is` to compare numbers or strings. Use `==`; keep `is` for `None`.
- **Go:** `x = x++` does not compile, because `x++` is a statement.
- **Go:** `2 ^ 3` is XOR (1), not power. Use `math.Pow` or a loop.
- **Both:** forgetting that `%` of a negative number differs between the languages.

## Practice

1. Check whether a year is a leap year: divisible by 4, except centuries, unless divisible by 400.
2. Print the last digit and the number without its last digit for `4827`, using `%` and integer division.
3. Use a bitwise operator to check whether a number is odd.
4. In Go, compute 2 to the power 20 with a shift instead of `math.Pow`.

## Interview questions

<details><summary>What is short-circuit evaluation?</summary>

In `A and B` (`A && B`), if A is false the result must be false, so B is never run. In `A or B`, if A is true, B is skipped. It avoids errors such as dividing by zero in `d != 0 and n / d > 2`.
</details>

<details><summary>Why is -7 // 2 equal to -4 in Python but -7 / 2 equal to -3 in Go?</summary>

Python's floor division rounds toward minus infinity. Go (like C and Java) truncates toward zero. The remainder follows the same rule so that `(a / b) * b + a % b == a` holds in each language.
</details>

```quiz
[
  {"q": "What is 2 ^ 3 in Go?", "options": ["8", "1", "6"], "answer": 1, "why": "^ is bitwise XOR: 010 XOR 011 = 001."},
  {"q": "What does name or \"Guest\" give in Python when name is an empty string?", "options": ["\"\"", "\"Guest\"", "False"], "answer": 1, "why": "or returns the first truthy value, and an empty string is falsy."},
  {"q": "Which is valid Go?", "options": ["y = x++", "x++", "++x"], "answer": 1, "why": "Only the statement form x++ exists in Go."}
]
```
