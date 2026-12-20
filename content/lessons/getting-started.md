Python and Go are two of the most popular languages today. You will learn them side by side: every idea is shown first in Python and then in Go, so you see what is the same and what is different.

## Two languages, two styles

| | Python | Go |
| --- | --- | --- |
| Created | 1991, by Guido van Rossum | 2009, at Google |
| How it runs | An interpreter runs your file line by line | A compiler turns your code into one fast program file |
| Types | Dynamic: a variable can hold any type | Static: every variable has one fixed type |
| Blocks | Indentation | Curly braces `{ }` |
| Known for | Fast to write: data science, AI, scripting, web back ends | Fast to run: servers, cloud tools, concurrency |
| Famous users | Instagram, YouTube, most AI research | Docker, Kubernetes, Uber |

Neither is "better". Python lets you try ideas quickly. Go catches many mistakes before the program runs and makes it easy to do many things at once.

## Install them

You can skip this for now and use the **Code Lab** on this site, which runs both languages in your browser.

- **Python:** download from [python.org](https://www.python.org/downloads/). On Windows, tick "Add Python to PATH" in the installer. Check it with `python3 --version`.
- **Go:** download from [go.dev/dl](https://go.dev/dl/). Check it with `go version`.
- **Editor:** [VS Code](https://code.visualstudio.com/) with the official Python and Go extensions works well for both.

## Your first program

```python
print("Hello, world!")
```

```go
package main

import "fmt"

func main() {
    fmt.Println("Hello, world!")
}
```

Python needs one line. Go needs a little structure, and every Go program has the same three parts:

1. `package main` says this file builds a program you can run.
2. `import "fmt"` brings in the format package, which prints text.
3. `func main()` is where the program starts. Go always begins at `main`.

## Running a program

Save the Python code as `hello.py` and the Go code as `hello.go`, then run them in a terminal:

```bash
python3 hello.py      # Python reads and runs the file
go run hello.go       # Go compiles the file, then runs it
go build hello.go     # Go makes a program file called hello (hello.exe on Windows)
```

`go build` creates a single file you can copy to another computer with the same operating system and run without installing Go. Python programs need Python installed wherever they run.

## Comments

Comments are notes for humans. The computer ignores them.

```python
# This is a comment in Python
print("Hi")  # a comment can follow code

"""
Triple quotes are often used for longer notes
and for documentation (docstrings).
"""
```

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

## The interactive shell

Python has a REPL (Read, Evaluate, Print, Loop). Type `python3` with no file name and try sums straight away:

```python
2 + 3          # shows 5 in the REPL
"ha" * 3       # shows 'hahaha'
```

Go has no built-in REPL. Use the Code Lab, or the official [Go Playground](https://go.dev/play/).

## Common mistakes

- **Python:** mixing tabs and spaces. Use 4 spaces for every indent level.
- **Python:** typing `python` on a computer where that means the old Python 2. Use `python3`.
- **Go:** a lowercase `func Main()` or a missing `package main`. The program will not run.
- **Go:** an unused import or variable. Go refuses to compile it, which keeps code tidy.

## Practice

1. Print your name and your city on two separate lines in both languages.
2. Print a small box made of `*` characters, three lines tall.
3. Add a comment above each line explaining what it does.
4. In Go, remove the `import "fmt"` line, run the program, and read the error message.

## Interview questions

<details><summary>Is Python compiled or interpreted?</summary>

Both. Python first compiles your source into bytecode (`.pyc` files), then the Python virtual machine interprets that bytecode. People call it "interpreted" because there is no separate build step.
</details>

<details><summary>Why does Go compile so fast?</summary>

Go was designed for it: imports must be used, there are no circular imports, and the grammar is simple, so the compiler does little work per file.
</details>

```quiz
[
  {"q": "Where does every Go program start running?", "options": ["The first line of the file", "The function main in package main", "The function init in package fmt"], "answer": 1, "why": "Go always begins at func main() inside package main."},
  {"q": "How does Python mark a block of code, such as the body of a loop?", "options": ["Curly braces", "The keyword end", "Indentation"], "answer": 2, "why": "Python uses indentation, usually 4 spaces, to group lines into a block."},
  {"q": "What does go build produce?", "options": ["A program file you can run without Go installed", "A Python script", "Nothing; it only checks for errors"], "answer": 0, "why": "go build compiles your code into a standalone executable."}
]
```
