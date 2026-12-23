A **context manager** sets something up, lets your code run, and then always cleans up, even if an error happens. The `with` statement uses it. Files, locks, database transactions and timers are all natural context managers.

## The problem it solves

Whoever opens a file must close it. Whoever takes a lock must give it back. Whoever begins a transaction must finish it. This is easy, as long as nothing goes wrong. But if an error occurs in the middle, the program jumps over the line with `close()`, and the file stays open, the lock stays closed, and the next one waits forever.

**An analogy.** Think of a fridge with a door that closes by itself. You take something out, and no matter whether you go away calmly or run because the phone rings: the door closes. You *cannot* forget it. The `with` statement is this door. It does not trust your memory, and that is exactly its strength.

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

## The door closes, whatever happens

```python
class Door:
    def __enter__(self):
        print("open")
        return self

    def __exit__(self, kind, error, trace):
        print("closed, because of", kind.__name__ if kind else "the normal end")
        return False

with Door():
    print("  taking something out")

def early():
    with Door():
        return "left with return"

print(early())
try:
    with Door():
        raise ValueError("phone rings")
except ValueError as e:
    print("the error still arrives:", e)
```

```text
open
  taking something out
closed, because of the normal end
open
closed, because of the normal end
left with return
open
closed, because of ValueError
the error still arrives: phone rings
```

Three ways out, and the door closes each time. `__exit__` learns *why* the block ended. If it returned `True`, the error would be swallowed, and nobody would ever hear of it. So return `False`, or nothing.

## All or nothing

You want to change three things, and either all of them should happen or none. This is a **transaction**. Here for a dictionary, in the short way with a generator:

```python
from contextlib import contextmanager

@contextmanager
def transaction(data):
    backup = dict(data)
    try:
        yield data
    except Exception:
        data.clear()
        data.update(backup)               # undo everything
        print("rolled back")
        raise

accounts = {"asha": 100, "ravi": 50}
try:
    with transaction(accounts) as a:
        a["asha"] -= 80
        if "meera" not in a:
            raise KeyError("no account: meera")
        a["meera"] += 80
except KeyError as e:
    print(e)
print(accounts)
```

```text
rolled back
'no account: meera'
{'asha': 100, 'ravi': 50}
```

Everything before `yield` is opening, everything after it is tidying up. Do not forget the `raise`. Otherwise the caller believes that all went well. With a database, `with connection:` does the same: commit at the end, roll back on an error.

## Several at once

Several managers can stand in one line, and they are closed in reverse order:

```python
from contextlib import contextmanager

@contextmanager
def part(name):
    print("start", name)
    try:
        yield name
    finally:
        print("stop", name)

with (
    part("database") as db,
    part("cache") as cache,
):
    print("working with", db, "and", cache)
```

```text
start database
start cache
working with database and cache
stop cache
stop database
```

The reverse order makes sense. What was started last may need what was there before it.

## Changing something for a moment

The pattern "change, work, put back" appears everywhere, and it is a frequent source of bugs in tests, when the last step is missing:

```python
from contextlib import contextmanager

settings = {"model": "large", "debug": False}

@contextmanager
def override(target, **changes):
    old = {k: target[k] for k in changes}
    target.update(changes)
    try:
        yield
    finally:
        target.update(old)

with override(settings, model="small", debug=True):
    print("inside: ", settings)
print("outside:", settings)
```

```text
inside:  {'model': 'small', 'debug': True}
outside: {'model': 'large', 'debug': False}
```

In PyTorch, `with torch.no_grad():` is of this kind. It switches off the recording for gradients, and reliably on again.

## The async version

If opening or closing has to *wait*, there is `async with`. HTTP clients and database pools use it:

```python
import asyncio
from contextlib import asynccontextmanager

@asynccontextmanager
async def connection(name):
    await asyncio.sleep(0.01)              # connecting takes a moment
    print("connected to", name)
    try:
        yield name.upper()
    finally:
        await asyncio.sleep(0.01)
        print("disconnected")

async def main():
    async with connection("orders-db") as c:
        print("query on", c)

asyncio.run(main())
```

```text
connected to orders-db
query on ORDERS-DB
disconnected
```

FastAPI uses exactly this for its `lifespan`: load the model before the `yield`, tidy up after it.

## Real-world use: what did it cost?

```python
import time
from contextlib import contextmanager

@contextmanager
def span(name, log):
    entry = {"name": name, "tokens": 0, "ok": True}
    start = time.perf_counter()
    try:
        yield entry                        # the block can add something
    except Exception:
        entry["ok"] = False
        raise
    finally:
        entry["ms"] = (time.perf_counter() - start) * 1000
        log.append(entry)

log = []
with span("search", log):
    time.sleep(0.01)
with span("answer", log) as s:
    s["tokens"] = 312
print([(e["name"], e["tokens"], e["ok"], e["ms"] >= 0) for e in log])
```

```text
[('search', 0, True, True), ('answer', 312, True, True)]
```

Tools such as Langfuse and Opik record the steps of an AI application in just this way. The block can fail, and there is still a complete entry with the time and the note that it went wrong. Those are the entries you need most.

## Common mistakes

- Opening files without `with` and forgetting to close them.
- Returning `True` from `__exit__` by accident, which silently swallows exceptions.
- In a `@contextmanager` generator, forgetting `try`/`finally` around `yield`, so cleanup is skipped when the block raises.

## Exercises

1. Write a `Timer` context manager with `@contextmanager`.
2. Write `temp_env(name, value)` that sets an environment variable and restores the old value afterwards.
3. Copy one file to another with a single `with` statement holding both files.

<details><summary>Solution to exercise 1</summary>

```python
import time
from contextlib import contextmanager

@contextmanager
def timer(name):
    start = time.perf_counter()
    try:
        yield
    finally:
        took = time.perf_counter() - start
        print(name, "took a while" if took > 0.01 else "was very quick")

with timer("sleeping"):
    time.sleep(0.02)
```

```text
sleeping took a while
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
import os
from contextlib import contextmanager

@contextmanager
def temp_env(name, value):
    old = os.environ.get(name)
    os.environ[name] = value
    try:
        yield
    finally:
        if old is None:
            del os.environ[name]           # it did not exist before
        else:
            os.environ[name] = old

with temp_env("MODE", "test"):
    print(os.environ["MODE"])
print(os.environ.get("MODE"))
```

```text
test
None
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
import tempfile
from pathlib import Path

with tempfile.TemporaryDirectory() as d:
    a, b = Path(d, "a.txt"), Path(d, "b.txt")
    a.write_text("one\ntwo\n")
    with open(a) as src, open(b, "w") as dst:
        for line in src:                   # line by line: works for any size
            dst.write(line)
    print(repr(b.read_text()))
```

```text
'one\ntwo\n'
```

</details>

```questions
[B] Why use with open(...) instead of open and close?
The file is closed in every case, also when an error occurs or the function returns early.
[B] Which two methods does a context manager need?
`__enter__`, which runs at the beginning, and `__exit__`, which always runs at the end.
[I] What happens if __exit__ returns True?
The error from the block is swallowed, and the program continues after the `with`. This is rarely what you want.
[I] Why does the yield in a @contextmanager stand in a try/finally?
An error in the block is raised at the `yield`. Without `finally`, the code after it would not run.
[I] In which order are several context managers closed?
In reverse order: the one opened last is closed first.
[I] What is async with for?
For resources whose opening or closing has to wait, such as network connections. It calls `__aenter__` and `__aexit__`.
[I] What does the with statement guarantee?
That the context manager's `__exit__` runs when the block ends, whether it ends normally, by `return`, or by an exception. It is a structured replacement for `try`/`finally`.
[I] What arguments does __exit__ receive?
The exception type, the exception value and the traceback, or three `None`s if the block finished normally. Returning a true value suppresses the exception.
[A] Can a @contextmanager object be used twice?
No, the generator inside is used up after one block. Call the function again to get a new one, or write a class.
```

```quiz
[
  {"q": "Which methods make a class usable in a with statement?", "options": ["__open__ and __close__", "__enter__ and __exit__", "__start__ and __stop__"], "answer": 1, "why": "with calls __enter__ at the start and __exit__ at the end."},
  {"q": "Does a file opened with 'with open(...)' close if an exception happens inside the block?", "options": ["Yes", "No", "Only on Windows"], "answer": 0, "why": "__exit__ always runs."},
  {"q": "What does contextlib.suppress(KeyError) do?", "options": ["Raises KeyError", "Ignores KeyError inside the block", "Logs KeyError"], "answer": 1, "why": "It swallows only the listed exceptions."}
]
```
