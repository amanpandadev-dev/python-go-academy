Go (often called Golang) was created at Google in 2009 to make large programs fast to build and fast to run. It powers cloud tools such as Docker and Kubernetes, web servers, command-line tools and networking software.

## The problem it solves

Computers only understand machine code: long lists of tiny instructions. Nobody wants to write that by hand. A programming language lets you write something that people can read, and a tool translates it. For Go, this tool is the **compiler**.

**An analogy.** Imagine a recipe in English, and a cook who reads only Japanese. You can translate the recipe *while* he is cooking, sentence by sentence. That is how Python works. Or you can translate the whole recipe *before* he starts. That is how Go works. The second way needs a moment at the beginning, but then the cook is fast. And if a sentence makes no sense, you notice it before anything is on the stove.

That is why Go is popular for servers. The finished program starts in milliseconds, needs little memory, and is one single file that you can copy to another computer.

## What Go is like

- **Compiled:** the `go` tool turns your code into a single program file that runs without Go installed.
- **Statically typed:** every variable has one fixed type, and many mistakes are caught before the program runs.
- **Small and strict:** about 25 keywords, one standard format (`gofmt`), and unused variables or imports are errors.
- **Built for concurrency:** goroutines and channels make it easy to do many things at once.

## Install Go

You can skip this for now and use the **Code Lab**, which compiles Go with the official Go Playground.

- Download Go from [go.dev/dl](https://go.dev/dl/) and run the installer.
- Check it in a terminal: `go version`.
- Use any editor. [VS Code](https://code.visualstudio.com/) with the official Go extension formats and checks your code as you type.

## Your first program

```go
package main

import "fmt"

func main() {
    fmt.Println("Hello, world!")
}
```

Every Go program has the same three parts:

1. `package main` says this file builds a program you can run.
2. `import "fmt"` brings in the format package, which prints text.
3. `func main()` is where the program starts. Go always begins at `main`.

## Running a program

```bash
go run hello.go       # compile and run in one step
go build hello.go     # make a program file called hello (hello.exe on Windows)
./hello               # run that file
```

For anything bigger than one file, create a module first with `go mod init example.com/hello`. You will do this in the part about tooling.

## Comments

```go
package main

import "fmt"

// This is a comment in Go
func main() {
    fmt.Println("Hi") // a comment can follow code
    /* Block comments
       can span lines */
}
```

A comment directly above a function, starting with its name, becomes its documentation: `// greet returns a greeting.`

## Trying code quickly

Go has no built-in interactive shell. Use the Code Lab on this site, or the official [Go Playground](https://go.dev/play/).

## The first program, line by line

Here is a slightly bigger program. Read it slowly, from the top to the bottom:

```go
package main

import (
    "fmt"
    "time"
)

func main() {
    name := "Asha"
    fmt.Println("Hello,", name)
    fmt.Println("2 + 3 =", 2+3)
    start := time.Date(2026, time.January, 5, 9, 0, 0, 0, time.UTC)
    fmt.Println("The course starts on a", start.Weekday())
}
```

```text
Hello, Asha
2 + 3 = 5
The course starts on a Monday
```

- `import ( ... )` with round brackets brings in several packages at once.
- `name := "Asha"` creates a variable. The computer remembers the text under this name.
- `fmt.Println` means: from the package `fmt`, use the function `Println`. The dot always reads as "from".
- Text stands in quotes. `2+3` has no quotes, so Go calculates it.
- `Println` puts a space between its values and starts a new line at the end.

Capital letters matter. `fmt.println` does not exist, and Go tells you so.

## Reading an error message

You will see many error messages, on every single day of your life as a programmer. They are not a scolding. They are directions. Suppose this is line 6 of `hello.go`:

```go
fmt.Printn("Hello")
```

The compiler answers:

```text
./hello.go:6:6: undefined: fmt.Printn
```

Read it in three pieces. **Where:** file `hello.go`, line 6, character 6. **What:** something is not defined. **Which one:** `fmt.Printn`. Compare it with the correct spelling, and you see the missing `l`. If there are ten messages, correct only the first one and try again. The others are often consequences of it.

## Several functions

A program that does everything in `main` soon becomes hard to read. You can give a group of lines a name, and call it as often as you like:

```go
package main

import "fmt"

func line() {
    fmt.Println("--------------------")
}

func main() {
    line()
    fmt.Println("  Tea        20 rupees")
    fmt.Println("  Samosa     15 rupees")
    line()
}
```

```text
--------------------
  Tea        20 rupees
  Samosa     15 rupees
--------------------
```

Go starts at `main`, even though `line` stands above it. The order of the functions in the file does not matter.

## What the tools do for you

The `go` command is more than a compiler. These five you will use every day:

| Command | What it does |
| --- | --- |
| `go run .` | Compile and start the program in this folder |
| `go build` | Create the finished program file |
| `gofmt -w .` | Put all files into the official format |
| `go vet ./...` | Look for suspicious code, such as wrong format letters |
| `go test ./...` | Run the tests |

The official format ends every discussion about style. All Go code in the world looks alike, and after a week you can read the code of strangers without effort.

## Real-world use

You use Go programs every day without noticing. Docker, Kubernetes and Terraform are written in Go. When you build a program for a server, you can do it on your own laptop, even if the server runs another system: `GOOS=linux GOARCH=amd64 go build` on a Mac creates a file for Linux. You copy one file, start it, and are finished. There is nothing else to install on the server.

## Common mistakes

- A missing `package main`, or `func Main()` with a capital M. The program will not run.
- An unused import or variable. Go refuses to compile; delete it.
- Putting the opening `{` on its own line. Go requires it at the end of the line.
- Forgetting that `go run` needs the file name (or `.` for the current folder).

## Exercises

1. Print your name and your city on two separate lines.
2. Print a small box made of `*` characters, three lines tall.
3. Remove the `import "fmt"` line, run the program, and read the error message.
4. Build your program with `go build` and run the file it creates.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

func main() {
    fmt.Println("Asha Rao")
    fmt.Println("Pune")
}
```

```text
Asha Rao
Pune
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import "fmt"

func main() {
    fmt.Println("*****")
    fmt.Println("*   *")
    fmt.Println("*****")
}
```

```text
*****
*   *
*****
```

The middle line needs spaces between the two stars, so that all three lines have the same length.

</details>

<details><summary>Solution to exercise 3</summary>

The message is `undefined: fmt`. Go sees the name `fmt` and does not know where it comes from. The opposite is an error too: if you import a package and never use it, you get `"fmt" imported and not used`.

</details>

<details><summary>Solution to exercise 4</summary>

`go build hello.go` creates the file `hello` (on Windows `hello.exe`). Start it with `./hello`. You can delete the source file now, and the program still runs, because everything it needs is inside. That is also why it is about 2 MB in size, although your text is so short.

</details>

```questions
[B] What is the difference between go run and go build?
`go run` compiles into a temporary place, starts the program and forgets the file. `go build` leaves a finished program that you can start again or copy to another computer.
[B] What is special about package main and func main?
Together they mark a program that can be started. Other packages are libraries: they are imported and have no `main` function.
[B] What does gofmt do?
It puts source code into the one official format: indentation, spaces, order of the imports. Teams run it automatically, so nobody discusses style.
[B] Why does Go compile so fast?
Go was designed for it: imports must be used, there are no circular imports, and the grammar is simple, so the compiler does little work per file.
[B] What does a Go program file contain after go build?
A single statically linked executable: your code, the Go runtime (garbage collector and scheduler) and all the packages it uses. You can copy it to another machine with the same operating system and run it.
[I] Why does Go refuse to compile with an unused import?
Unused imports make compiling slower and confuse readers. Go treats them as errors instead of warnings, so they never pile up.
[I] What is the difference between a compiled and an interpreted language?
A compiled program is translated completely before it starts. An interpreted one is translated while it runs. Compiling finds many mistakes earlier and makes the program faster, in exchange for one extra step.
[A] What does cross-compiling mean, and how do you do it in Go?
Building a program on one system for another. Set `GOOS` and `GOARCH`, for example `GOOS=linux GOARCH=arm64 go build`. It works without extra tools as long as no C code is involved.
```

```quiz
[
  {"q": "Where does every Go program start running?", "options": ["The first line of the file", "The function main in package main", "The function init in package fmt"], "answer": 1, "why": "Go always begins at func main() inside package main."},
  {"q": "What does go build produce?", "options": ["A program file you can run without Go installed", "A Python script", "Nothing; it only checks for errors"], "answer": 0, "why": "go build compiles your code into a standalone executable."},
  {"q": "What happens if a Go file imports a package it never uses?", "options": ["Nothing", "A warning", "It does not compile"], "answer": 2, "why": "Unused imports are compile errors in Go."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| How it runs | Interpreter runs the file | Compiler builds one program file |
| Types | Dynamic | Static |
| Blocks | Indentation | Curly braces |
| Known for | Fast to write: data, AI, scripting | Fast to run: servers, cloud tools |
:::
