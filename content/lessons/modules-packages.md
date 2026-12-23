As programs grow, you split code into files and folders and reuse code other people have published. Go calls a reusable unit a **package**, and the `go` command downloads third-party code for you.

## The problem it solves

A file with 5,000 lines is a drawer into which everything was thrown. You find nothing, and two people cannot work on it at the same time. And you do not want to write everything yourself, others have already solved many problems. So you need two things: order in your own code, and a reliable way to use the code of others.

**An analogy.** A **package** is a chapter of a book: one topic, one heading. A **module** is the whole book, with a title, an author and an edition. The file `go.mod` is the page with the publisher's details. It says which other books you quote, and from which edition exactly. If you had only written "the newest edition", your page numbers would be wrong next year.

## Packages and modules

In Go, a **package** is a folder of `.go` files that all start with the same `package` line. A **module** is a project: a tree of packages with a `go.mod` file at the root naming the module and its dependencies.

```bash
mkdir shop && cd shop
go mod init example.com/shop      # creates go.mod
```

```text
shop/
├── go.mod
├── main.go
└── billing/
    ├── tax.go
    └── invoice.go
```

```go
// file: billing/tax.go
package billing

const GSTRate = 0.18 // exported: capital letter

func WithGST(amount float64) float64 {
    return round2(amount * (1 + GSTRate))
}

func round2(x float64) float64 { // unexported helper
    return float64(int(x*100+0.5)) / 100
}
```

```go
// file: main.go
package main

import (
    "fmt"

    "example.com/shop/billing" // module path + folder
)

func main() {
    fmt.Println(billing.WithGST(100))
}
```

Only names that start with a capital letter can be used from other packages. Each package is compiled once, and imports cannot form a cycle.

## The standard library

Go's standard library covers a lot: `fmt`, `strings`, `strconv`, `os`, `io`, `bufio`, `time`, `math`, `sort`, `slices`, `maps`, `encoding/json`, `net/http`, `database/sql`, `regexp`, `testing`, `context`, `sync`.

```go
package main

import (
    "encoding/json"
    "fmt"
    "math"
    "time"
)

func main() {
    d := time.Date(2026, 1, 26, 0, 0, 0, 0, time.UTC)
    fmt.Println(math.Sqrt(16), d.Weekday())
    b, _ := json.Marshal(map[string]any{"ok": true, "items": []int{1, 2}})
    fmt.Println(string(b))
}
```

## Third-party modules

```bash
go get github.com/google/uuid@latest   # add a dependency to go.mod and go.sum
go mod tidy                             # add missing and remove unused dependencies
go build ./...                          # build every package in the module
go run .                                # run the main package in this folder
```

`go.sum` records checksums so everyone builds with exactly the same code. Commit both `go.mod` and `go.sum`.

## Package layout tips

- One folder, one package. Name packages with short lowercase words (`billing`, not `billingUtils`).
- Put private helpers in an `internal/` folder; other modules cannot import it.
- Avoid catch-all packages named `util` or `common`.

## A project from the beginning

```bash
mkdir shop && cd shop
go mod init example.com/shop
mkdir price
```

```go
// file: price/price.go
package price

import "fmt"

// WithTax adds 18 percent. All amounts are in paise.
func WithTax(paise int) int { return round(paise, 118) }

// Format shows an amount in rupees.
func Format(paise int) string { return fmt.Sprintf("%d.%02d", paise/100, paise%100) }

func round(n, percent int) int { return (n*percent + 50) / 100 } // only for this package
```

```go
// file: main.go
package main

import (
    "fmt"

    "example.com/shop/price"
)

func main() {
    fmt.Println(price.Format(price.WithTax(10000)))
}
```

`go run .` prints `118.00`. The path of the import is the name of the module plus the folder. In the code you use only the last part, `price`. `price.round` cannot be reached from `main`, because it begins with a small letter.

The name of the module looks like a web address, and for a public project it is one: `github.com/you/shop`. From it, Go knows where to download the code. There is no central shop where you have to register.

## Names that help

You always see the package name in front of a function. So do not repeat it: `price.Format`, not `price.FormatPrice`. And avoid `utils`, `common` and `helpers`. They say nothing about their content, and become the drawer from the introduction. If something calculates prices, it belongs to `price`.

## No circles

If `order` imports `customer`, then `customer` must not import `order`. Go refuses it with `import cycle not allowed`. That is annoying at first, but usually it points to a real problem. Three ways out:

1. The two belong together. Put them into one package.
2. Both need the same small type. Move it to a third package.
3. One side needs only a method. Describe it as an interface there, and hand in the implementation in `main`.

## Using the code of others

```bash
go get github.com/google/uuid      # add it, newest version
go get github.com/google/uuid@v1.6.0   # or an exact one
go mod tidy                        # remove what is not needed, add what is missing
go list -m -u all                  # is there anything newer?
```

Two files change. `go.mod` lists the versions that you want. `go.sum` holds a fingerprint of each one. If somebody changes the code behind a version later, the fingerprint no longer fits, and the build stops. Commit both files.

The three numbers of a version have a meaning. In `v1.6.0`, a new last number means that a mistake was corrected. A new middle number means that something was added. A new first number means that something is *incompatible*. That is why Go puts it into the import path from 2 on: `example.com/lib/v2`. So old and new code can live side by side.

## Do I need this library?

Every library is code that you did not read, and you are responsible for it anyway. Before `go get`, ask: Is it in the standard library already? Is it maintained? How many others does it bring along? For twenty lines, copying is often wiser than a dependency. `govulncheck ./...` tells you whether known security holes affect the functions that you really use. Let it run in your pipeline.

## Real-world use: how services are laid out

```text
shop/
  go.mod
  cmd/
    api/main.go        one program: wires everything together
    worker/main.go     a second program from the same code
  internal/            cannot be imported from outside
    order/             everything about orders
    price/
    postgres/          the database
```

There is no official layout, and a small tool needs none of this: `main.go` and two more files are fine. Begin small, and create a package when a topic becomes clear. Arrange by *topic* (`order`, `customer`), not by kind (`models`, `controllers`). Then what changes together is also stored together. You will meet this layout again in the order system.

## Common mistakes

- An import cycle between two packages: the build fails. Move shared types into a third package.
- Importing a package and not using it: a compile error. Use `_` only for side-effect imports.
- Forgetting `go mod tidy` after adding or removing imports.

## Exercises

1. Create a module with a `mathx` package exporting `Max` and `Min`, and use it from `main`.
2. Add `github.com/google/uuid` and print a new UUID.
3. Move a helper into `internal/` and check that the main package can still use it.

<details><summary>Solution to exercise 1</summary>

```go
// file: mathx/mathx.go
package mathx

func Max(a, b int) int {
    if a > b {
        return a
    }
    return b
}

func Min(a, b int) int {
    if a < b {
        return a
    }
    return b
}
```

```go
// file: main.go
package main

import (
    "fmt"

    "example.com/tools/mathx"
)

func main() { fmt.Println(mathx.Max(3, 8), mathx.Min(3, 8)) }
```

Before that, run `go mod init example.com/tools`. In real code you can use the built-in functions `max` and `min`.

</details>

<details><summary>Solution to exercise 2</summary>

`go get github.com/google/uuid`, and then:

```go
// env: local
package main

import (
    "fmt"

    "github.com/google/uuid"
)

func main() { fmt.Println(uuid.NewString()) }
```

</details>

<details><summary>Solution to exercise 3</summary>

Move the folder to `internal/mathx`, and change the import to `example.com/tools/internal/mathx`. `main.go` still works, because it lies in the same module. If a *different* module tries to import it, Go answers `use of internal package ... not allowed`.

</details>

```questions
[B] What does go mod init do?
It creates the file `go.mod` with the name of the module and the Go version. With it, the folder becomes a project with its own dependencies.
[B] What is go mod tidy for?
It adds missing dependencies to `go.mod` and removes unused ones. Run it before you commit.
[I] What is go.sum for?
It holds checksums of all modules that are used. So everybody builds with exactly the same code, and changed downloads are noticed.
[I] How do you solve an import cycle?
Merge the packages, move the shared part to a third one, or replace one direction by an interface.
[I] Which version does Go choose if two libraries need different ones?
The highest of the *required* minimum versions, not the newest that exists. This is called minimal version selection, and it makes builds repeatable.
[I] What is the difference between a package and a module in Go?
A package is one folder of Go files compiled together. A module is a versioned collection of packages defined by a `go.mod` file; dependencies are managed per module.
[A] Why does the import path contain /v2 from version 2 on?
A new major version may break things. With its own path it is treated as a different module, so both versions can be used in one program while you migrate.
```

```quiz
[
  {"q": "Which command creates go.mod?", "options": ["go new", "go mod init", "go build"], "answer": 1, "why": "go mod init names the module."},
  {"q": "Which function can main use from package billing?", "options": ["round2", "WithGST", "both"], "answer": 1, "why": "Only capitalised names are exported."},
  {"q": "What does go mod tidy do?", "options": ["Formats code", "Adds missing and removes unused dependencies", "Deletes go.sum"], "answer": 1, "why": "It keeps go.mod and go.sum in sync with your imports."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| Unit of code | Module (file), package (folder) | Package (folder), module (project) |
| Install tool | `pip`, `uv`, `poetry` | `go get` |
| Project file | `pyproject.toml`, `requirements.txt` | `go.mod`, `go.sum` |
| Isolation | Virtual environments | Per-module dependencies, no environments needed |
| Public names | Everything (underscore = private by convention) | Capitalised names only |
:::
