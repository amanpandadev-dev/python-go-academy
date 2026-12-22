Files are missing, networks fail, and users type "twelve" where you expect 12. Good programs are not programs in which nothing goes wrong. They are programs that know what to do when it does.

## The problem it solves

Without error handling, the first surprise stops everything. A report over 10,000 files dies at file 7,312, and four hours of work are lost. On the other hand, a program that ignores errors may finish happily with wrong numbers, and that is worse.

**An analogy.** Think of a circuit breaker in a house. When something goes wrong, it cuts the power at once, so that nothing burns. That is what an **exception** does: it stops the normal course. *Handling* an exception means having a plan. The light goes out, but the emergency lamp comes on.

## What an exception looks like

```python
import traceback

def average(numbers):
    return sum(numbers) / len(numbers)

def report(data):
    return f"Average: {average(data)}"

try:
    report([])
except ZeroDivisionError:
    print(traceback.format_exc().replace("  File \"<exec>\"", "  File \"program.py\""))
```

This long text is called a **traceback**. When you run the example, you see which functions were active when it happened, from the outermost to the innermost. Read it **from the bottom up**:

1. The last line says what happened: `ZeroDivisionError: division by zero`.
2. The lines above show where: inside `average`, which was called by `report`.

Then ask *why*. The line with the division is not the real mistake. Somebody passed an empty list. The place where an error **appears** and the place where it was **caused** are often different.

The most common kinds are worth knowing:

| Exception | Typical cause |
| --- | --- |
| `ValueError` | Right type, impossible value: `int("abc")` |
| `TypeError` | Wrong type: `"a" + 1` |
| `KeyError` | The dictionary has no such key |
| `IndexError` | The position does not exist in the list |
| `AttributeError` | The object has no such method, often because it is `None` |
| `FileNotFoundError` | The file is not there |

## try and except

```python
def read_age(text):
    try:
        return int(text)
    except ValueError:
        print(f"  '{text}' is not a number")
        return None

for t in ("23", "abc"):
    print(read_age(t))
```

```text
23
  'abc' is not a number
None
```

Python tries the lines under `try`. If one of them raises a `ValueError`, it jumps straight to `except`. The remaining lines of the `try` block are skipped. If a *different* error occurs, it is not caught here and travels up to the caller.

### Catch only what you expect

This is the most important rule of this lesson:

```python
def total_bad(prices):
    try:
        return sum(prics)                     # a typing mistake!
    except Exception:
        return 0                              # hides it

def total_good(prices):
    try:
        return sum(prices)
    except TypeError:
        return None

print("bad :", total_bad([10, 20]))
print("good:", total_good([10, 20]), total_good([10, "x"]))
```

```text
bad : 0
good: 30 None
```

`total_bad` returns 0 for every input, and nobody will ever notice why. The broad `except` swallowed our own spelling mistake. Name the exact exceptions that you have a plan for. Keep the `try` block short, so that it covers only the line that may fail.

## The full form

```python
def divide(a, b):
    try:
        result = a / b
    except ZeroDivisionError:
        print("  cannot divide by zero")
    except TypeError as e:
        print("  wrong type:", e)
    else:
        print("  worked:", result)            # only if there was no error
    finally:
        print("  always runs")                # with or without an error

for args in [(6, 3), (6, 0), (6, "x")]:
    print(args)
    divide(*args)
```

```text
(6, 3)
  worked: 2.0
  always runs
(6, 0)
  cannot divide by zero
  always runs
(6, 'x')
  wrong type: unsupported operand type(s) for /: 'int' and 'str'
  always runs
```

- Several `except` blocks deal with several kinds. The first that fits is taken.
- `else` is for code that should run only after success. It keeps the `try` part small.
- `finally` is for cleaning up: closing a file, giving back a connection.

For files and connections, there is a better way than `finally`. A `with` block cleans up by itself, also when an error occurs:

```python
import os
import tempfile

path = os.path.join(tempfile.gettempdir(), "notes.txt")
with open(path, "w") as f:
    f.write("line one\n")
print("closed:", f.closed)

try:
    with open("missing.txt") as f:
        print(f.read())
except FileNotFoundError as e:
    print("no file called", e.filename)
```

```text
closed: True
no file called missing.txt
```

## Raising your own errors

When your function receives something that it cannot work with, say so at once and clearly:

```python
def set_discount(percent):
    if not isinstance(percent, (int, float)):
        raise TypeError(f"percent must be a number, got {type(percent).__name__}")
    if not 0 <= percent <= 100:
        raise ValueError(f"percent must be between 0 and 100, got {percent}")
    return percent / 100

for value in (20, 150, "20"):
    try:
        print(set_discount(value))
    except (TypeError, ValueError) as e:
        print(f"{type(e).__name__}: {e}")
```

```text
0.2
ValueError: percent must be between 0 and 100, got 150
TypeError: percent must be a number, got str
```

A good message says what was **expected** and what was **received**. "Invalid input" helps nobody at three in the morning.

This is called **fail fast**. If you let 150 percent pass, the program will calculate a negative price, store it, and send an invoice. The mistake will show up a week later, far away from its cause.

## Your own kinds of errors

For your own project, define your own exceptions. Then the caller can tell them apart:

```python
class PaymentError(Exception):
    """Base class for everything that can go wrong with a payment."""

class CardDeclined(PaymentError):
    def __init__(self, reason):
        super().__init__(f"card declined: {reason}")
        self.reason = reason

class BankUnavailable(PaymentError):
    pass

def pay(amount):
    if amount > 1000:
        raise CardDeclined("limit exceeded")
    if amount == 13:
        raise BankUnavailable("no answer from the bank")
    return "paid"

for amount in (50, 5000, 13):
    try:
        print(pay(amount))
    except CardDeclined as e:
        print("Ask for another card:", e.reason)
    except PaymentError as e:
        print("Try again later:", e)
```

```text
paid
Ask for another card: limit exceeded
Try again later: no answer from the bank
```

The order is important: the more specific kind comes first. `CardDeclined` is also a `PaymentError`, so the general block would catch it if it stood on top.

### Keep the cause

When you translate a low-level error into one of your own, use `raise ... from`, so that the original is not lost:

```python
class ConfigError(Exception):
    pass

def load_port(settings):
    try:
        return int(settings["port"])
    except (KeyError, ValueError) as e:
        raise ConfigError("the setting 'port' is missing or not a number") from e

try:
    load_port({"port": "eighty"})
except ConfigError as e:
    print("ConfigError:", e)
    print("caused by:", repr(e.__cause__))
```

```text
ConfigError: the setting 'port' is missing or not a number
caused by: ValueError("invalid literal for int() with base 10: 'eighty'")
```

The user sees a message that makes sense, and the developer sees the exact reason.

## When to handle and when to let go

Do not put `try` around everything. Ask: **can I do something useful here?** There are only a few good answers:

- **Try again**, if it might work next time, as with a network.
- **Use a substitute**, such as an older value from the cache.
- **Skip** this one item, note it, and go on with the rest.
- **Translate** it into a message that the user understands.
- **Clean up**, then raise it again with a plain `raise`.

If none of these fits, let the exception pass. Somewhere further up, usually in `main` or in the web framework, one general handler logs it with its traceback and shows a polite message.

Here is "skip and note" in a job that must not stop:

```python
def process(files):
    done, failed = [], {}
    for name, content in files.items():
        try:
            done.append((name, sum(int(x) for x in content.split())))
        except ValueError as e:
            failed[name] = str(e)             # keep going, but do not forget it
    return done, failed

done, failed = process({"a.txt": "1 2 3", "b.txt": "4 x", "c.txt": "10"})
print("done:", done)
print("failed:", failed)
```

```text
done: [('a.txt', 6), ('c.txt', 10)]
failed: {'b.txt': "invalid literal for int() with base 10: 'x'"}
```

The two results matter equally. A batch job that silently skips 30% of its files is dangerous, while one that says so is reliable.

## assert is not for users

`assert condition, "message"` stops the program if the condition is false. It is meant for things that *cannot* happen unless your own code is wrong, and for tests. Python can switch all asserts off (with `python -O`), so never use them to check user input or permissions.

## A real use

Calls to a language model fail in many ways, and each one needs its own plan. A rate limit: wait and try again. A wrong API key: stop at once, because trying again is pointless. An answer that is not valid JSON: ask once more with the error message. A document that is too long: cut it. If you catch all of these with one `except Exception: return ""`, your users get empty answers and you get no information. The structure of your exceptions *is* your plan for bad days.

## In the interview: how it sounds

**Interviewer:** "Your service calls another service that sometimes fails. How do you handle that?"

**You:** "First I separate errors that may disappear from those that will not. A timeout or an overloaded server is worth another try, with a growing pause and a limit. A wrong key or a bad request is not, because it will fail in the same way."

**You:** "If all tries fail, I look for a substitute, such as the last known value, and mark it as old. If there is none, I raise my own exception with the original as its cause. One handler at the edge logs it and shows a clear message."

Notice that the answer is about decisions and not about syntax. Anyone can write `try`. The question is what comes after it.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| `except:` or `except Exception: pass` | Name the exceptions you expect |
| A `try` block of 40 lines | Only the line that may fail |
| Returning 0 or "" after an error | `None`, or let it pass |
| `raise Exception("...")` | A fitting built-in kind, or your own |
| Logging only the message | `logging.exception(...)` also keeps the traceback |

## Exercises

1. Write `safe_get(items, i, default)` that returns the default if the position does not exist.
2. Write `retry(f, times)` that calls `f` again after a `ConnectionError`, but not after other errors.
3. What does a function return if both `try` and `finally` contain a `return`?

<details><summary>Solution to exercise 1</summary>

```python
def safe_get(items, i, default=None):
    try:
        return items[i]
    except IndexError:
        return default

print(safe_get([1, 2], 0), safe_get([1, 2], 9, "nothing"))
```

A wrong type, such as `safe_get(5, 0)`, still raises an error, and it should.
</details>

<details><summary>Solution to exercise 2</summary>

```python
def retry(f, times=3):
    for attempt in range(1, times + 1):
        try:
            return f()
        except ConnectionError as e:
            print(f"attempt {attempt} failed: {e}")
            if attempt == times:
                raise                         # out of attempts: pass it on

answers = iter([ConnectionError("no network"), "data"])
def fetch():
    a = next(answers)
    if isinstance(a, Exception):
        raise a
    return a

print(retry(fetch))
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
def f():
    try:
        return "from try"
    finally:
        return "from finally"

print(f())
```

`finally` always runs last, and its `return` replaces the other one. It even swallows exceptions. So never put a `return` in a `finally` block. Newer Python versions warn about it.
</details>

```questions
[B] What is an exception?
A signal that something went wrong. It interrupts the normal course and travels up through the calling functions until somebody handles it, or the program stops.
[B] What are try, except, else and finally for?
try holds the code that may fail. except handles certain errors. else runs if there was no error. finally always runs, for cleaning up.
[B] How do you raise an error yourself?
raise ValueError("a clear message"). Choose the kind that fits and say what was expected and what was received.
[I] Why is a bare except bad?
It also catches spelling mistakes in your own code and even the user's attempt to stop the program. Errors become invisible. Catch only the kinds for which you have a plan.
[I] What does raise ... from e do?
It raises a new exception and keeps the original as its cause, so the traceback shows both.
[I] What is the difference between a syntax error and an exception?
A syntax error is found before the program runs, because the text is not valid Python. An exception happens while a valid program is running.
[A] How do you design exceptions for a library?
One base class for the library, so that callers can catch everything from it, and a few subclasses for cases that callers would treat differently. Attach useful data as attributes. Translate low-level errors with from, and document which function raises what.
[A] What are exception groups?
Since Python 3.11, ExceptionGroup bundles several errors that happened together, for example in the tasks of an asyncio.TaskGroup. except* handles the matching ones and passes on the rest.
```

```quiz
[
  {"q": "Where do you begin to read a traceback?", "options": ["At the top", "At the bottom", "In the middle"], "answer": 1, "why": "The last line says what happened."},
  {"q": "int(\"abc\") raises...", "options": ["TypeError", "ValueError", "KeyError"], "answer": 1, "why": "The type is right, since it is text, but the value cannot be converted."},
  {"q": "You have no plan for an error. What do you do?", "options": ["Catch it and pass", "Let it travel up", "Return 0"], "answer": 1, "why": "Someone further up can log it and react."}
]
```
