Programs talk to people through input and output: printing values, formatting them neatly, and reading what the user types.

::: python
## Printing

`print` takes any number of values, separates them with a space and ends with a newline. `sep` and `end` change those.

```python
name, score = "Asha", 92.456
print("Hello", name)                 # items separated by a space
print("a", "b", "c", sep="-")        # a-b-c
print("no newline", end="")
print()                              # just a newline
```

## Formatting with f-strings

Put an `f` before the quotes and any expression inside `{}`. After a colon you can add a format.

```python
name, score, count = "Asha", 92.456, 7
print(f"{name} scored {score:.2f}")     # Asha scored 92.46
print(f"|{name:<8}|{count:>4}|")        # |Asha    |   7|
print(f"{count:03d} {255:x} {0.25:.0%}") # 007 ff 25%
print(f"{score=}")                       # score=92.456 (handy for debugging)
```

| Want | Format |
| --- | --- |
| Float with 2 decimals | `{x:.2f}` |
| Integer padded to 5 | `{n:5d}`, zero-padded `{n:05d}` |
| Left / right / centre in 10 | `{s:<10}`, `{s:>10}`, `{s:^10}` |
| Thousands separator | `{n:,}` → `1,234,567` |
| Percentage | `{0.25:.0%}` → `25%` |
| Hex, binary | `{n:x}`, `{n:b}` |
| Debug: name and value | `{x=}` |

## Reading input

`input()` shows a prompt, waits for the user to press Enter and returns the text as a **string**.

```python
# Run this on your own computer: it waits for you to type.
name = input("Your name: ")          # always returns a string
age = int(input("Your age: "))       # convert it yourself
a, b = map(int, input("Two numbers: ").split())
print(f"Hi {name}, next year you will be {age + 1}. Sum: {a + b}")
```

> The Code Lab cannot pause for typing; there `input()` returns an empty string. Run input programs on your own computer, or set the values in code while learning.

## Fast input for coding contests

```python
import sys
data = sys.stdin.read().split()     # read everything at once
nums = list(map(int, data))
print(sum(nums))
```

## Common mistakes

- Forgetting the `f` before an f-string prints the braces literally.
- Treating `input()` as a number without converting it.
- Calling `print` thousands of times in a loop; build one string with `"\n".join(lines)` instead.

## Practice

1. Print a receipt with item names left-aligned and prices right-aligned to two decimals.
2. Ask for a name and a birth year, then print the age in 2030.
3. Print a 5-by-5 multiplication table with each number padded to 3 characters.
4. Read a line of numbers separated by spaces and print their average.

## Interview questions

<details><summary>Why is print slow in big loops, and how do you speed it up?</summary>

Each call writes to the terminal separately. Build the text first (`"\n".join(lines)`) and print once, or write to `sys.stdout` directly.
</details>

```quiz-python
[
  {"q": "What does input() return in Python?", "options": ["An int if the user typed digits", "Always a string", "A list of words"], "answer": 1, "why": "input() always returns text; convert it with int() or float()."},
  {"q": "What does f\"{3.14159:.2f}\" give?", "options": ["3.14", "3.1", "3.14159"], "answer": 0, "why": ".2f means two digits after the decimal point."},
  {"q": "What does print(\"a\", \"b\", sep=\"-\") show?", "options": ["a b", "a-b", "ab-"], "answer": 1, "why": "sep replaces the space between items."}
]
```
:::

::: go
## Printing

The `fmt` package prints. `Println` separates values with spaces and adds a newline; `Print` adds nothing.

```go
package main

import "fmt"

func main() {
    name := "Asha"
    fmt.Println("Hello", name)   // spaces between items, newline at the end
    fmt.Print("no newline")      // nothing added
    fmt.Println()
}
```

## Formatting with Printf

`Printf` takes a format string with **verbs** that start with `%`, like C. `Sprintf` returns the text instead of printing it.

```go
package main

import "fmt"

func main() {
    name, score, count := "Asha", 92.456, 7
    fmt.Printf("%s scored %.2f\n", name, score)  // Printf does not add a newline
    fmt.Printf("|%-8s|%4d|\n", name, count)       // |Asha    |   7|
    fmt.Printf("%03d %x\n", count, 255)           // 007 ff
    fmt.Printf("%v %T\n", score, score)           // 92.456 float64
    msg := fmt.Sprintf("%s:%d", name, count)      // Sprintf returns the text
    fmt.Println(msg)
}
```

| Want | Verb |
| --- | --- |
| Any value | `%v`; with struct field names `%+v`; Go syntax `%#v` |
| Type | `%T` |
| Integer, padded to 5 | `%5d`, zero-padded `%05d` |
| Float with 2 decimals | `%.2f` |
| Left-align text in 10 | `%-10s` |
| Quoted string | `%q` |
| Hex, binary | `%x`, `%b` |
| Percent sign | `%%` |

## Reading input

`bufio.Reader` reads a whole line; `fmt.Scan` reads space-separated values into variables. `Scan` needs the **address** of each variable (`&age`) so it can store into it.

```go
package main

import (
    "bufio"
    "fmt"
    "os"
    "strings"
)

func main() {
    reader := bufio.NewReader(os.Stdin)
    fmt.Print("Your name: ")
    line, _ := reader.ReadString('\n')      // read a whole line
    name := strings.TrimSpace(line)          // remove the newline

    var age int
    fmt.Print("Your age: ")
    fmt.Scan(&age)                           // &age: Scan writes into age

    fmt.Printf("Hi %s, next year you will be %d.\n", name, age+1)
}
```

> The Code Lab sends no keyboard input to Go programs. Run input programs on your own computer, or set the values in code while learning.

## Fast input and output for coding contests

```go
package main

import (
    "bufio"
    "fmt"
    "os"
)

func main() {
    in := bufio.NewReader(os.Stdin)
    out := bufio.NewWriter(os.Stdout)
    defer out.Flush()                    // write everything at the end

    var n, total int
    fmt.Fscan(in, &n)
    for i := 0; i < n; i++ {
        var x int
        fmt.Fscan(in, &x)
        total += x
    }
    fmt.Fprintln(out, total)
}
```

## Common mistakes

- Using `Println` with `%d` in it. Only `Printf`, `Sprintf` and `Fprintf` understand verbs.
- Forgetting `\n` at the end of `Printf`, so the next output joins the same line.
- `fmt.Scan(age)` without `&`: Scan cannot change `age` and returns an error.
- Forgetting `defer out.Flush()` with a buffered writer, so nothing appears.

## Practice

1. Print a receipt with item names left-aligned and prices right-aligned to two decimals.
2. Ask for a name and a birth year, then print the age in 2030.
3. Print a 5-by-5 multiplication table with each number padded to 3 characters.
4. Build a sentence with `fmt.Sprintf` and print its length.

## Interview questions

<details><summary>What does %v do?</summary>

It prints any value in its default format. `%+v` adds struct field names and `%#v` prints Go syntax that could recreate the value.
</details>

```quiz-go
[
  {"q": "Which Go call returns formatted text instead of printing it?", "options": ["fmt.Printf", "fmt.Sprintf", "fmt.Println"], "answer": 1, "why": "Sprintf (S for string) returns the text."},
  {"q": "Why does fmt.Scan(&age) need the &?", "options": ["It is optional style", "Scan needs the address so it can store the value", "It converts age to a string"], "answer": 1, "why": "Passing a pointer lets Scan write into your variable."},
  {"q": "Which verb prints a struct with its field names?", "options": ["%v", "%+v", "%s"], "answer": 1, "why": "%+v includes field names."}
]
```
:::

::: compare
| Want | Python | Go |
| --- | --- | --- |
| Print with spaces | `print(a, b)` | `fmt.Println(a, b)` |
| Format | `f"{x:.2f}"` | `fmt.Sprintf("%.2f", x)` |
| Read a line | `input()` | `bufio.NewReader(os.Stdin).ReadString('\n')` |
| Read a number | `int(input())` | `fmt.Scan(&n)` |
:::
