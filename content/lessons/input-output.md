Programs talk to people through input and output: printing values, formatting them neatly, and reading what the user types.

## The problem it solves

A program that never says anything is useless, and one that never listens always does the same. **Output** makes results visible. **Input** lets the user, a file or another program decide what happens.

**An analogy.** Think of a waiter. He takes the order, brings it to the kitchen, and serves the food in a form that you can eat: on a plate, not in the pot. Formatting is the plate. `3.3333333333333335` is a correct result, but nobody wants to see it on a bill.

Every program has three pipes for this, without having to open them: **stdin** for input, **stdout** for results, and **stderr** for messages and errors. In this lesson you use all three.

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

## The format letters, once in order

In `Printf`, each `%` marks a gap, and the letter behind it says how the value should look:

| Sign | Meaning | Example |
| --- | --- | --- |
| `%v` | Any value, normal form | `[1 2]` |
| `%+v`, `%#v` | With field names; as Go code | `{Name:Asha}` |
| `%d` | Whole number | `42` |
| `%.2f` | Decimal, 2 places | `3.14` |
| `%s`, `%q` | Text; text in quotes | `hi`, `"hi"` |
| `%t`, `%T` | true/false; the type | `true`, `int` |
| `%%` | A percent sign | `%` |

A number in between sets the width. `%8d` is right-aligned in 8 places, `%-8s` left-aligned:

```go
package main

import "fmt"

func main() {
    type item struct {
        name  string
        price float64
    }
    for _, it := range []item{{"Tea", 20}, {"Masala dosa", 85.5}, {"Water", 15}} {
        fmt.Printf("%-14s|%8.2f|\n", it.name, it.price)
    }
    fmt.Printf("%+v\n%#v\n", item{"Tea", 20}, item{"Tea", 20})
}
```

```text
Tea           |   20.00|
Masala dosa   |   85.50|
Water         |   15.00|
{name:Tea price:20}
main.item{name:"Tea", price:20}
```

When you search for a mistake, `%#v` and `%q` are your best friends. They show spaces, empty texts and types that are otherwise invisible.

## Println, Printf, Sprintf, Fprintf

The names look alike, and there is a system behind them. The ending says *how*: `ln` adds spaces and a new line, `f` uses a format. The beginning says *where to*: nothing means the screen, `S` means back as a string, and `F` means into something that you name:

```go
package main

import (
    "fmt"
    "os"
)

func main() {
    text := fmt.Sprintf("%s has %d points", "Asha", 7)
    fmt.Println(len(text), text)
    fmt.Fprintln(os.Stderr, "this goes to the error pipe")
    fmt.Fprintf(os.Stdout, "%d%%\n", 80)
}
```

```text
17 Asha has 7 points
80%
```

The line for `stderr` is missing in the output above, because only the normal pipe is shown there. This is exactly the idea: `myprogram > result.txt` writes the results into the file, while warnings still appear on the screen.

## Reading line by line

`bufio.Scanner` is the tool for lines. Here the input comes from a string, so that you can try it in the browser. In a real program, replace `strings.NewReader(...)` by `os.Stdin`:

```go
package main

import (
    "bufio"
    "fmt"
    "strconv"
    "strings"
)

func main() {
    input := "Asha 82\nRavi 75\n\nMeera abc\nSam 91\n"
    sc := bufio.NewScanner(strings.NewReader(input))
    sum, count := 0, 0
    for line := 1; sc.Scan(); line++ {
        fields := strings.Fields(sc.Text())
        if len(fields) != 2 {
            continue // empty line
        }
        marks, err := strconv.Atoi(fields[1])
        if err != nil {
            fmt.Printf("line %d: %q is not a number\n", line, fields[1])
            continue
        }
        sum += marks
        count++
    }
    if err := sc.Err(); err != nil {
        fmt.Println("reading failed:", err)
    }
    fmt.Printf("%d students, average %.1f\n", count, float64(sum)/float64(count))
}
```

```text
line 4: "abc" is not a number
3 students, average 82.7
```

- `sc.Scan()` reads the next line and says whether there was one.
- `strings.Fields` splits at any amount of space.
- The line number in the message costs nothing and saves the user a long search.
- `sc.Err()` after the loop tells you whether it really was the end, or a failure.

One limit to know: a line may be at most 64 KB long. For longer ones, call `sc.Buffer(make([]byte, 0, 1<<20), 1<<20)` first.

## Real-world use: a small command-line tool

Programs on the command line get their input as arguments. `os.Args` holds them. For options such as `-n 5`, the package `flag` does the work:

```go
// env: local
package main

import (
    "flag"
    "fmt"
    "strings"
)

func main() {
    n := flag.Int("n", 1, "how often to greet")
    loud := flag.Bool("loud", false, "capital letters")
    flag.Parse()
    name := "world"
    if flag.NArg() > 0 {
        name = flag.Arg(0)
    }
    text := "hello, " + name
    if *loud {
        text = strings.ToUpper(text)
    }
    for range *n {
        fmt.Println(text)
    }
}
```

Start it with `go run . -n 2 -loud asha`, and it greets twice in capital letters. `go run . -h` prints a help text that you never had to write.

## Common mistakes

- Using `Println` with `%d` in it. Only `Printf`, `Sprintf` and `Fprintf` understand verbs.
- Forgetting `\n` at the end of `Printf`, so the next output joins the same line.
- `fmt.Scan(age)` without `&`: Scan cannot change `age` and returns an error.
- Forgetting `defer out.Flush()` with a buffered writer, so nothing appears.

## Exercises

1. Print a receipt with item names left-aligned and prices right-aligned to two decimals.
2. Ask for a name and a birth year, then print the age in 2030.
3. Print a 5-by-5 multiplication table with each number padded to 3 characters.
4. Build a sentence with `fmt.Sprintf` and print its length.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

func main() {
    names := []string{"Notebook", "Pen"}
    prices := []float64{45, 12.5}
    total := 0.0
    for i, n := range names {
        fmt.Printf("%-12s%8.2f\n", n, prices[i])
        total += prices[i]
    }
    fmt.Printf("%-12s%8.2f\n", "Total", total)
}
```

```text
Notebook       45.00
Pen            12.50
Total          57.50
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "fmt"
    "strings"
)

func main() {
    in := strings.NewReader("Asha 2004") // os.Stdin in a real program
    var name string
    var year int
    if _, err := fmt.Fscan(in, &name, &year); err != nil {
        fmt.Println("please enter a name and a year:", err)
        return
    }
    fmt.Println(name, "will be", 2030-year)
}
```

```text
Asha will be 26
```

`Fscan` needs *pointers*, because it has to write into your variables.

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

func main() {
    for r := 1; r <= 5; r++ {
        for c := 1; c <= 5; c++ {
            fmt.Printf("%3d", r*c)
        }
        fmt.Println()
    }
}
```

```text
  1  2  3  4  5
  2  4  6  8 10
  3  6  9 12 15
  4  8 12 16 20
  5 10 15 20 25
```

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import "fmt"

func main() {
    s := fmt.Sprintf("%s is %d", "Ravi", 21)
    fmt.Println(len(s))
}
```

```text
10
```

</details>

```questions
[B] What is the difference between Println and Printf?
`Println` prints the values with spaces between them and a new line. `Printf` uses a format with gaps, and you have to write `\n` yourself.
[B] What does %-10s mean?
A text, left-aligned in a width of 10 characters. Without the minus sign it is right-aligned.
[B] Why does Scan need an & in front of the variables?
It has to change them. Go passes copies, so `Scan` needs the address to write to the original.
[B] What does %v do?
It prints any value in its default format. `%+v` adds struct field names and `%#v` prints Go syntax that could recreate the value.
[I] What is the difference between stdout and stderr?
Both appear on the screen, but they are separate pipes. Results belong to stdout, messages and errors to stderr, so that a user can save the results alone.
[I] Why check sc.Err() after a Scanner loop?
`Scan` returns false at the end and also after a failure. Only `Err` tells you which of the two happened.
[A] Why is printing a million lines with fmt.Println slow, and what helps?
Each call goes to the operating system separately. Wrap the output in `bufio.NewWriter(os.Stdout)`, write with `Fprintln`, and call `Flush` at the end.
```

```quiz
[
  {"q": "Which Go call returns formatted text instead of printing it?", "options": ["fmt.Printf", "fmt.Sprintf", "fmt.Println"], "answer": 1, "why": "Sprintf (S for string) returns the text."},
  {"q": "Why does fmt.Scan(&age) need the &?", "options": ["It is optional style", "Scan needs the address so it can store the value", "It converts age to a string"], "answer": 1, "why": "Passing a pointer lets Scan write into your variable."},
  {"q": "Which verb prints a struct with its field names?", "options": ["%v", "%+v", "%s"], "answer": 1, "why": "%+v includes field names."}
]
```

::: compare
| Want | Python | Go |
| --- | --- | --- |
| Print with spaces | `print(a, b)` | `fmt.Println(a, b)` |
| Format | `f"{x:.2f}"` | `fmt.Sprintf("%.2f", x)` |
| Read a line | `input()` | `bufio.NewReader(os.Stdin).ReadString('\n')` |
| Read a number | `int(input())` | `fmt.Scan(&n)` |
:::
