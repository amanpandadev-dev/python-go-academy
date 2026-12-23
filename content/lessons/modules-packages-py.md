As programs grow, you split code into files and folders and reuse code other people have published. Both languages call a reusable unit a **package** and have a standard tool to install third-party code.

::: python
## Modules and packages

A **module** is one `.py` file. A **package** is a folder of modules (traditionally with an `__init__.py`). `import` runs a module once and gives you its names.

```text
shop/
├── main.py
└── billing/
    ├── __init__.py
    ├── tax.py
    └── invoice.py
```

```python
# file: billing/tax.py
GST_RATE = 0.18

def with_gst(amount):
    return round(amount * (1 + GST_RATE), 2)
```

```python
# file: main.py
from billing.tax import with_gst          # import one name
import billing.invoice as inv              # import a module under a short alias

print(with_gst(100))
```

## Running a file directly

Code under `if __name__ == "__main__":` runs only when the file is executed directly, not when it is imported. Put a module's demo or command-line entry point there.

```python
def greet(name):
    return f"Hello, {name}"

if __name__ == "__main__":
    print(greet("Asha"))
```

## The standard library

Before installing anything, check the standard library: `math`, `random`, `datetime`, `json`, `csv`, `re`, `pathlib`, `collections`, `itertools`, `functools`, `statistics`, `subprocess`, `urllib`, `sqlite3`, `unittest`.

```python
import json, math, random, statistics
from datetime import date

print(math.sqrt(16), statistics.mean([3, 5, 7]), date(2026, 1, 26).strftime("%A"))
print(json.dumps({"ok": True, "items": [1, 2]}))
random.seed(1)
print(random.choice(["tea", "coffee"]))
```

## Third-party packages with pip and virtual environments

Each project should have its own **virtual environment**, so projects can use different versions of the same package.

```bash
python3 -m venv .venv                 # create
source .venv/bin/activate             # activate (Windows: .venv\Scripts\activate)
pip install requests                  # install into this environment only
pip freeze > requirements.txt         # record exact versions
pip install -r requirements.txt       # recreate the environment elsewhere
```

Modern projects describe themselves in a `pyproject.toml` file, and tools such as `uv` and `poetry` manage environments and dependencies for you.

## Common mistakes

- Naming your file `random.py` or `json.py`: it hides the standard module of the same name.
- Circular imports: `a.py` imports `b.py` which imports `a.py`. Move shared code into a third module.
- Installing packages globally with `pip` instead of inside a virtual environment.
- `from module import *`, which makes it unclear where names come from.

## Practice

1. Split a calculator into `operations.py` and `main.py`.
2. Create a virtual environment, install `requests`, and freeze the requirements.
3. Add an `if __name__ == "__main__":` demo to a module.

## Interview questions

<details><summary>What does if __name__ == "__main__" do?</summary>

`__name__` is `"__main__"` when the file is run directly and the module's name when it is imported. The check lets a file act as both a reusable module and a script.
</details>

```quiz-python
[
  {"q": "What is a virtual environment for?", "options": ["Running Python in a browser", "Giving each project its own installed packages", "Speeding up code"], "answer": 1, "why": "Projects can then use different package versions."},
  {"q": "When does code under if __name__ == \"__main__\": run?", "options": ["Always", "Only when the file is run directly", "Only when imported"], "answer": 1, "why": "Importing sets __name__ to the module name."},
  {"q": "Why not name your file json.py?", "options": ["It is a reserved word", "It hides the standard json module", "Files cannot have that name"], "answer": 1, "why": "Your file is found first on the import path."}
]
```
:::

::: go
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

## Common mistakes

- An import cycle between two packages: the build fails. Move shared types into a third package.
- Importing a package and not using it: a compile error. Use `_` only for side-effect imports.
- Forgetting `go mod tidy` after adding or removing imports.

## Practice

1. Create a module with a `mathx` package exporting `Max` and `Min`, and use it from `main`.
2. Add `github.com/google/uuid` and print a new UUID.
3. Move a helper into `internal/` and check that the main package can still use it.

## Interview questions

<details><summary>What is the difference between a package and a module in Go?</summary>

A package is one folder of Go files compiled together. A module is a versioned collection of packages defined by a `go.mod` file; dependencies are managed per module.
</details>

```quiz-go
[
  {"q": "Which command creates go.mod?", "options": ["go new", "go mod init", "go build"], "answer": 1, "why": "go mod init names the module."},
  {"q": "Which function can main use from package billing?", "options": ["round2", "WithGST", "both"], "answer": 1, "why": "Only capitalised names are exported."},
  {"q": "What does go mod tidy do?", "options": ["Formats code", "Adds missing and removes unused dependencies", "Deletes go.sum"], "answer": 1, "why": "It keeps go.mod and go.sum in sync with your imports."}
]
```
:::

::: compare
| | Python | Go |
| --- | --- | --- |
| Unit of code | Module (file), package (folder) | Package (folder), module (project) |
| Install tool | `pip`, `uv`, `poetry` | `go get` |
| Project file | `pyproject.toml`, `requirements.txt` | `go.mod`, `go.sum` |
| Isolation | Virtual environments | Per-module dependencies, no environments needed |
| Public names | Everything (underscore = private by convention) | Capitalised names only |
:::
