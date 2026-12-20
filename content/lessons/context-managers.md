A **context manager** sets something up, lets your code run, and then always cleans up, even if an error happens. The `with` statement uses it. Files, locks, database transactions and timers are all natural context managers.

## with and files

```python
import os, tempfile

path = os.path.join(tempfile.gettempdir(), "demo.txt")
with open(path, "w") as f:          # the file is opened here
    f.write("hello\n")
# ...and guaranteed closed here, even if write() had raised an error
print(f.closed)

with open(path) as f:
    print(f.read().strip())
```

Without `with`, you need `try`/`finally` to guarantee the file closes:

```python
import os, tempfile

path = os.path.join(tempfile.gettempdir(), "demo.txt")
f = open(path, "w")
try:
    f.write("hello\n")
finally:
    f.close()
print(f.closed)
```

## Writing a class-based context manager

`__enter__` runs at the start of the `with` block, and its return value is bound to the name after `as`. `__exit__` runs at the end and receives any exception; returning `True` would swallow it.

```python
import time

class Timer:
    def __enter__(self):
        self.start = time.perf_counter()
        return self

    def __exit__(self, exc_type, exc, tb):
        self.elapsed = time.perf_counter() - self.start
        print(f"took {self.elapsed:.4f}s")
        return False                       # do not hide exceptions

with Timer() as t:
    total = sum(range(1_000_000))
print(total, t.elapsed > 0)
```

## The easy way: contextlib.contextmanager

Write a generator that yields once. Code before `yield` is the setup; code after it (in a `finally`) is the cleanup.

```python
from contextlib import contextmanager
import os

@contextmanager
def change_dir(path):
    old = os.getcwd()
    os.chdir(path)
    try:
        yield path                       # the with block runs here
    finally:
        os.chdir(old)                    # always restored

import tempfile
print("before:", os.getcwd())
with change_dir(tempfile.gettempdir()):
    print("inside:", os.getcwd())
print("after:", os.getcwd())
```

## Useful context managers from the standard library

| Context manager | Use |
| --- | --- |
| `open(...)` | Files that always close |
| `threading.Lock()` | Hold a lock for a block |
| `contextlib.suppress(FileNotFoundError)` | Ignore one specific exception |
| `contextlib.redirect_stdout(buffer)` | Capture printed output |
| `tempfile.TemporaryDirectory()` | A folder deleted afterwards |
| `decimal.localcontext()` | Temporary decimal precision |

```python
from contextlib import suppress, redirect_stdout
import io, os

with suppress(FileNotFoundError):
    os.remove("does-not-exist.txt")      # no error

buf = io.StringIO()
with redirect_stdout(buf):
    print("captured!")
print("buffer holds:", buf.getvalue().strip())
```

Several managers can share one `with`: `with open(a) as src, open(b, "w") as dst:`.

## Common mistakes

- Opening files without `with` and forgetting to close them.
- Returning `True` from `__exit__` by accident, which silently swallows exceptions.
- In a `@contextmanager` generator, forgetting `try`/`finally` around `yield`, so cleanup is skipped when the block raises.

## Practice

1. Write a `Timer` context manager with `@contextmanager`.
2. Write `temp_env(name, value)` that sets an environment variable and restores the old value afterwards.
3. Copy one file to another with a single `with` statement holding both files.

## Interview questions

<details><summary>What does the with statement guarantee?</summary>

That the context manager's `__exit__` runs when the block ends, whether it ends normally, by `return`, or by an exception. It is a structured replacement for `try`/`finally`.
</details>

<details><summary>What arguments does __exit__ receive?</summary>

The exception type, the exception value and the traceback, or three `None`s if the block finished normally. Returning a true value suppresses the exception.
</details>

```quiz
[
  {"q": "Which methods make a class usable in a with statement?", "options": ["__open__ and __close__", "__enter__ and __exit__", "__start__ and __stop__"], "answer": 1, "why": "with calls __enter__ at the start and __exit__ at the end."},
  {"q": "Does a file opened with 'with open(...)' close if an exception happens inside the block?", "options": ["Yes", "No", "Only on Windows"], "answer": 0, "why": "__exit__ always runs."},
  {"q": "What does contextlib.suppress(KeyError) do?", "options": ["Raises KeyError", "Ignores KeyError inside the block", "Logs KeyError"], "answer": 1, "why": "It swallows only the listed exceptions."}
]
```
