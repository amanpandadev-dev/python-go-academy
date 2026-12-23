As programs grow, you split code into files and folders and reuse code other people have published. In Python, a file is a **module**, a folder of them is a **package**, and `pip` or `uv` installs the code of others.

## The problem it solves

A file with 5,000 lines is a drawer into which everything was thrown. You find nothing, and two people cannot work on it at the same time. And you do not want to write everything yourself either: others have already solved many problems. So you need two things. Order in your own code, and a reliable way to use the code of others.

**An analogy.** A **module** is a chapter, a **package** is a book. `import` means: "Bring me this book, I want to look something up." A **virtual environment** is a shelf of its own for each project. On your shelf is the 2nd edition of a book, on that of your neighbour the 5th. If you both used the same shelf, one of you would always read the wrong page numbers.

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

## What import really does

```python
import sys, types

module = types.ModuleType("prices")            # what "import prices" does, by hand
code = "print('running prices.py')\nTAX = 0.18\ndef gross(x): return round(x * (1 + TAX), 2)"
exec(code, module.__dict__)
sys.modules["prices"] = module

import prices                                   # found in the memory, does not run again
print(prices.gross(100), prices.TAX)
```

```text
running prices.py
118.0 0.18
```

At the first import, Python *executes the file from top to bottom*, and remembers the result. All later imports, also in other files, get the same finished module. Two things follow from this. Code at the top level runs at import, so nothing slow and no `print` belongs there. And a changed file has no effect in a running session: restart it.

## Where does Python look?

It searches in the folders of `sys.path`, in order: first the folder of the script that you started, then the standard library, then the installed packages. This explains two classics:

- You call your file `random.py`, and suddenly `random.randint` is missing. Python has found *your* file first.
- `python src/app.py` finds other modules than `python -m src.app`, because the first folder is a different one. In projects, use `-m` and start in the main folder.

## A project that stays tidy

```text
shop/
  pyproject.toml          name, version, dependencies
  uv.lock                 the exact versions of everything
  src/shop/
    __init__.py
    prices.py             one topic per file
    orders.py
    cli.py
  tests/
    test_prices.py
```

```python
# file: src/shop/orders.py
from shop.prices import gross          # absolute: clear from everywhere

def total(items):
    return sum(gross(p) for p in items)
```

Name files after their topic, and avoid `utils.py`. It says nothing about its content, and will be the largest file after a year. If `orders` needs `prices` and `prices` needs `orders`, you get an `ImportError` about a "partially initialized module". Usually this shows that the two belong together, or that a third thing is hidden in them that both need.

## Dependencies that work tomorrow too

`pip install pandas` gives you *today's* version. In half a year, your colleague gets a different one, and your program behaves differently for him. So separate two things: what you *want* (`pandas>=2`), and what was *exactly* installed, including the packages behind the packages.

```bash
uv init shop && cd shop          # creates pyproject.toml
uv add pandas                    # installs it, writes it down, updates uv.lock
uv run python -m shop.cli        # runs in the right environment
uv sync                          # on another computer: exactly the same versions
```

`uv` is a fast tool that replaces `pip`, `venv` and `pip-tools`, and creates the environment by itself. The classic way with `python -m venv` and `requirements.txt` is still fine, and you will see it in many projects. In both cases: commit the list of versions, but never the folder `.venv`.

## Do I need this package?

Every package is code of strangers on your computer, with all the rights that you have. Look first: Is it in the standard library? Is it maintained? Is the name spelled correctly? Attackers publish packages whose names differ from famous ones in one letter, and language models sometimes invent names that do not exist, which others then register. `pip-audit` tells you about known security holes.

## Real-world use: a program with commands

`argparse` turns a module into a tool that you can use from the command line, including the help text:

```python
import argparse

def main(argv=None):
    p = argparse.ArgumentParser(prog="shop", description="A small shop tool")
    p.add_argument("price", type=float, help="price without tax")
    p.add_argument("--tax", type=float, default=0.18, help="tax rate (default: %(default)s)")
    p.add_argument("-v", "--verbose", action="store_true")
    args = p.parse_args(argv)
    result = round(args.price * (1 + args.tax), 2)
    print(f"{args.price} + {args.tax:.0%} = {result}" if args.verbose else result)

if __name__ == "__main__":
    main(["100"])                       # in a real program: main()
    main(["100", "--tax", "0.05", "-v"])
```

```text
118.0
100.0 + 5% = 105.0
```

Because `main` takes a list, you can test it without a terminal. With `[project.scripts]` in the `pyproject.toml`, it even becomes a command of its own: `shop 100`.

## Common mistakes

- Naming your file `random.py` or `json.py`: it hides the standard module of the same name.
- Circular imports: `a.py` imports `b.py` which imports `a.py`. Move shared code into a third module.
- Installing packages globally with `pip` instead of inside a virtual environment.
- `from module import *`, which makes it unclear where names come from.

## Exercises

1. Split a calculator into `operations.py` and `main.py`.
2. Create a virtual environment, install `requests`, and freeze the requirements.
3. Add an `if __name__ == "__main__":` demo to a module.

<details><summary>Solution to exercise 1</summary>

```python
# file: operations.py
def add(a, b): return a + b
def divide(a, b):
    if b == 0:
        raise ValueError("cannot divide by zero")
    return a / b
```

```python
# file: main.py
from operations import add, divide

if __name__ == "__main__":
    print(add(2, 3), divide(9, 2))
```

Both files are in the same folder. Start it with `python main.py`.

</details>

<details><summary>Solution to exercise 2</summary>

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install requests
pip freeze > requirements.txt
cat requirements.txt
```

You will find five packages in it, although you only installed one: `requests` needs the other four.

</details>

<details><summary>Solution to exercise 3</summary>

```python
def slug(title):
    return "-".join(title.lower().split())

if __name__ == "__main__":
    print(slug("My First Post"))
```

```text
my-first-post
```

If you start the file, `__name__` is `"__main__"`, and the demo runs. If another file imports it, `__name__` is the name of the module, and nothing is printed.

</details>

```questions
[B] What is the difference between a module and a package?
A module is one `.py` file. A package is a folder with modules that can be imported together.
[B] Why use a virtual environment?
Every project gets its own packages in its own versions. Projects do not disturb each other or the system.
[I] How often does the code of a module run when three files import it?
Once. Python stores the finished module in `sys.modules`, and the others get the same object.
[I] What causes a circular import, and how do you solve it?
Two modules import each other, so one is not finished yet when the other needs it. Move the shared part to a third module, or merge the two.
[I] What is a lock file good for?
It records the exact versions of all packages, including the indirect ones. So everybody gets the same environment.
[I] What is the danger of from x import *?
All names land in your file. You cannot see where something comes from, and existing names can be overwritten without notice.
[I] What does if __name__ == "__main__" do?
`__name__` is `"__main__"` when the file is run directly and the module's name when it is imported. The check lets a file act as both a reusable module and a script.
[A] What is the advantage of the src layout?
Tests can only import the installed package, not accidentally the folder next to them. So mistakes in the packaging are noticed before your users find them.
```

```quiz
[
  {"q": "What is a virtual environment for?", "options": ["Running Python in a browser", "Giving each project its own installed packages", "Speeding up code"], "answer": 1, "why": "Projects can then use different package versions."},
  {"q": "When does code under if __name__ == \"__main__\": run?", "options": ["Always", "Only when the file is run directly", "Only when imported"], "answer": 1, "why": "Importing sets __name__ to the module name."},
  {"q": "Why not name your file json.py?", "options": ["It is a reserved word", "It hides the standard json module", "Files cannot have that name"], "answer": 1, "why": "Your file is found first on the import path."}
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
