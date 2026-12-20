Programs talk to people through input and output. You will print values, format them neatly, and read what the user types. Python uses `print`, `input` and f-strings; Go uses the `fmt` and `bufio` packages.

## Printing

```python
name, score = "Asha", 92.456
print("Hello", name)                 # items separated by a space
print("a", "b", "c", sep="-")        # a-b-c
print("no newline", end="")
print()                              # just a newline
```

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

## Formatting values

Python's **f-strings** put expressions inside `{}`. Go's `Printf` uses **verbs** that start with `%`, like C.

```python
name, score, count = "Asha", 92.456, 7
print(f"{name} scored {score:.2f}")     # Asha scored 92.46
print(f"|{name:<8}|{count:>4}|")        # |Asha    |   7|
print(f"{count:03d} {255:x} {0.25:.0%}") # 007 ff 25%
print(f"{score=}")                       # score=92.456 (handy for debugging)
```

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

| Want | Python | Go |
| --- | --- | --- |
| Any value | `{x}` | `%v` |
| Struct with field names | `{obj!r}` | `%+v` |
| Type | `{type(x)}` | `%T` |
| Integer, padded to 5 | `{n:5d}` | `%5d` |
| Float, 2 decimals | `{x:.2f}` | `%.2f` |
| Left-align text in 10 | `{s:<10}` | `%-10s` |
| Quoted string | `{s!r}` | `%q` |
| Hex | `{n:x}` | `%x` |

## Reading input

```python
# Run this on your own computer: it waits for you to type.
name = input("Your name: ")          # always returns a string
age = int(input("Your age: "))       # convert it yourself
a, b = map(int, input("Two numbers: ").split())
print(f"Hi {name}, next year you will be {age + 1}. Sum: {a + b}")
```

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

`fmt.Scan(&age)` passes the **address** of `age` so `Scan` can store the number there. You will learn about `&` and pointers later.

> The Code Lab cannot pause for typing. In Python, `input()` returns an empty string there, and Go programs receive no input. Test input programs on your own computer, or set the values in code while learning.

## Fast input for coding contests

```python
import sys
data = sys.stdin.read().split()     # read everything at once
nums = list(map(int, data))
print(sum(nums))
```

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

- **Python:** forgetting the `f` before an f-string prints the braces literally.
- **Python:** treating `input()` as a number without converting it.
- **Go:** using `Println` with `%d` in it. Only `Printf`, `Sprintf` and `Fprintf` understand verbs.
- **Go:** forgetting `\n` at the end of `Printf`, so the next output joins the same line.
- **Go:** `fmt.Scan(age)` without `&`. Scan cannot change `age` and returns an error.

## Practice

1. Print a receipt with item names left-aligned and prices right-aligned to two decimals.
2. Ask for a name and a birth year, then print the age in 2030.
3. Print a 5-by-5 multiplication table with each number padded to 3 characters.
4. Read a line of numbers separated by spaces and print their average.

## Interview questions

<details><summary>Why is print slow in loops, and how do you speed it up?</summary>

Each call writes to the terminal separately. Build the text first (`"\n".join(lines)` in Python) or use a buffered writer (`bufio.NewWriter` in Go) and write once.
</details>

<details><summary>What does %v do in Go?</summary>

It prints any value in its default format. `%+v` adds struct field names and `%#v` prints Go syntax that could recreate the value.
</details>

```quiz
[
  {"q": "What does input() return in Python?", "options": ["An int if the user typed digits", "Always a string", "A list of words"], "answer": 1, "why": "input() always returns text; convert it with int() or float()."},
  {"q": "Which Go call returns formatted text instead of printing it?", "options": ["fmt.Printf", "fmt.Sprintf", "fmt.Println"], "answer": 1, "why": "Sprintf (S for string) returns the text."},
  {"q": "What does f\"{3.14159:.2f}\" give?", "options": ["3.14", "3.1", "3.14159"], "answer": 0, "why": ".2f means two digits after the decimal point."}
]
```
