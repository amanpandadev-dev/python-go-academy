::: python
Python is one of the most popular languages in the world. It reads almost like English, so you can focus on solving problems instead of fighting syntax. It powers data science, AI and machine learning, web back ends, automation scripts and teaching.

## What Python is like

- **Interpreted:** you run your file directly; there is no separate build step.
- **Dynamically typed:** a variable can hold any type of value, and types are checked while the program runs.
- **Indentation matters:** blocks of code are grouped by their indentation (4 spaces), not by braces.
- **Batteries included:** the standard library covers files, dates, maths, web requests, JSON and much more.

## Install Python

You can skip this for now and use the **Code Lab**, which runs Python in your browser.

- Download Python 3 from [python.org](https://www.python.org/downloads/). On Windows, tick **"Add Python to PATH"** in the installer.
- Check it in a terminal: `python3 --version` (on Windows, `python --version`).
- Use any editor. [VS Code](https://code.visualstudio.com/) with the official Python extension works well.

## Your first program

```python
print("Hello, world!")
```

Save it as `hello.py` and run it from a terminal:

```bash
python3 hello.py
```

## Comments

Comments are notes for humans. Python ignores them.

```python
# This is a comment in Python
print("Hi")  # a comment can follow code

"""
Triple quotes are often used for longer notes
and for documentation (docstrings).
"""
```

## The interactive shell

Type `python3` with no file name to open the REPL (Read, Evaluate, Print, Loop). Each line runs as soon as you press Enter, which is perfect for quick experiments:

```python
2 + 3          # shows 5 in the REPL
"ha" * 3       # shows 'hahaha'
```

Type `exit()` to leave.

## Common mistakes

- Mixing tabs and spaces. Use 4 spaces for every indent level.
- Typing `python` on a computer where that still means the old Python 2. Use `python3`.
- Forgetting the brackets: `print "hi"` is Python 2 syntax and fails in Python 3.
- Saving the file as `hello.py.txt` by accident in Notepad.

## Practice

1. Print your name and your city on two separate lines.
2. Print a small box made of `*` characters, three lines tall.
3. Use the REPL as a calculator: how many seconds are in a week?
4. Add a comment above each line of your program explaining what it does.

## Interview questions

<details><summary>Is Python compiled or interpreted?</summary>

Both. Python first compiles your source into bytecode (`.pyc` files), then the Python virtual machine interprets that bytecode. People call it "interpreted" because there is no separate build step.
</details>

<details><summary>What is the difference between Python 2 and Python 3?</summary>

Python 3 (2008) fixed long-standing design problems: `print` became a function, text became Unicode by default, and `/` became true division. Python 2 reached end of life in 2020; use Python 3.
</details>

```quiz-python
[
  {"q": "How does Python mark a block of code, such as the body of a loop?", "options": ["Curly braces", "The keyword end", "Indentation"], "answer": 2, "why": "Python uses indentation, usually 4 spaces, to group lines into a block."},
  {"q": "Which command runs the file hello.py?", "options": ["run hello.py", "python3 hello.py", "go run hello.py"], "answer": 1, "why": "python3 followed by the file name runs a Python program."},
  {"q": "What does the # symbol start in Python?", "options": ["A comment", "A number", "A heading"], "answer": 0, "why": "Everything after # on a line is a comment."}
]
```
:::

::: go
Go (often called Golang) was created at Google in 2009 to make large programs fast to build and fast to run. It powers cloud tools such as Docker and Kubernetes, web servers, command-line tools and networking software.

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

For anything bigger than one file, create a module first with `go mod init example.com/hello`. Modules are covered in Part 5.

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

## Common mistakes

- A missing `package main`, or `func Main()` with a capital M. The program will not run.
- An unused import or variable. Go refuses to compile; delete it.
- Putting the opening `{` on its own line. Go requires it at the end of the line.
- Forgetting that `go run` needs the file name (or `.` for the current folder).

## Practice

1. Print your name and your city on two separate lines.
2. Print a small box made of `*` characters, three lines tall.
3. Remove the `import "fmt"` line, run the program, and read the error message.
4. Build your program with `go build` and run the file it creates.

## Interview questions

<details><summary>Why does Go compile so fast?</summary>

Go was designed for it: imports must be used, there are no circular imports, and the grammar is simple, so the compiler does little work per file.
</details>

<details><summary>What does a Go program file contain after go build?</summary>

A single statically linked executable: your code, the Go runtime (garbage collector and scheduler) and all the packages it uses. You can copy it to another machine with the same operating system and run it.
</details>

```quiz-go
[
  {"q": "Where does every Go program start running?", "options": ["The first line of the file", "The function main in package main", "The function init in package fmt"], "answer": 1, "why": "Go always begins at func main() inside package main."},
  {"q": "What does go build produce?", "options": ["A program file you can run without Go installed", "A Python script", "Nothing; it only checks for errors"], "answer": 0, "why": "go build compiles your code into a standalone executable."},
  {"q": "What happens if a Go file imports a package it never uses?", "options": ["Nothing", "A warning", "It does not compile"], "answer": 2, "why": "Unused imports are compile errors in Go."}
]
```
:::

::: compare
| | Python | Go |
| --- | --- | --- |
| How it runs | Interpreter runs the file | Compiler builds one program file |
| Types | Dynamic | Static |
| Blocks | Indentation | Curly braces |
| Known for | Fast to write: data, AI, scripting | Fast to run: servers, cloud tools |
:::
