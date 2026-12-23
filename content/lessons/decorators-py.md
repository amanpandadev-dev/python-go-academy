A **decorator** wraps a function to add behaviour (timing, logging, caching, access checks) without changing the function's code. Writing `@timer` above a function is shorthand for `func = timer(func)`. Decorators build on two ideas from earlier lessons: functions are values, and closures remember variables.

## The problem it solves

You want to measure how long ten functions take. So you write `start = ...` at the top of each, and `print(...)` at the bottom. Next week, you want to have it in the log instead of on the screen, and you change it ten times. The real work of the functions is hidden behind lines that have nothing to do with it.

**An analogy.** You give a present. The paper changes nothing about the present itself, but adds something: it looks nice, there is a card on it. And you can wrap *any* present in the same paper. A **decorator** is wrapping paper for functions. The function inside stays as it is, and whoever calls it first touches the paper.

## Your first decorator

```python
import functools
import time

def timer(func):
    @functools.wraps(func)                  # keep the original name and docstring
    def wrapper(*args, **kwargs):           # accept any arguments
        start = time.perf_counter()
        result = func(*args, **kwargs)      # call the original
        print(f"{func.__name__} took {time.perf_counter() - start:.4f}s")
        return result
    return wrapper

@timer
def slow_sum(n):
    """Add the numbers below n."""
    return sum(range(n))

print(slow_sum(1_000_000), slow_sum.__name__, slow_sum.__doc__)
```

Without `functools.wraps`, `slow_sum.__name__` would be `"wrapper"`, which confuses debugging and documentation tools.

## Decorators with arguments

A decorator that takes arguments is a function that **returns** a decorator: three levels of functions.

```python
import functools

def retry(times):
    def decorator(func):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            for attempt in range(1, times + 1):
                try:
                    return func(*args, **kwargs)
                except ValueError as e:
                    print(f"attempt {attempt} failed: {e}")
            raise RuntimeError(f"{func.__name__} failed {times} times")
        return wrapper
    return decorator

calls = {"n": 0}

@retry(times=3)
def flaky():
    calls["n"] += 1
    if calls["n"] < 3:
        raise ValueError("not yet")
    return "ok"

print(flaky())
```

## Built-in decorators you will use

| Decorator | What it does |
| --- | --- |
| `@functools.cache`, `@lru_cache(maxsize=128)` | Memoise results |
| `@property` | Method used like an attribute |
| `@staticmethod`, `@classmethod` | Methods without `self` / with `cls` |
| `@dataclass` | Generates `__init__`, `__repr__`, `__eq__` |
| `@functools.wraps` | Copies metadata onto a wrapper |
| `@contextlib.contextmanager` | Builds a context manager from a generator |

## Stacking decorators

Decorators apply bottom-up: the one nearest the function wraps it first.

```python
def bold(f):
    return lambda: "<b>" + f() + "</b>"

def italic(f):
    return lambda: "<i>" + f() + "</i>"

@bold
@italic
def hello():
    return "hi"

print(hello())    # <b><i>hi</i></b>
```

## A practical example: counting calls

```python
import functools

def count_calls(func):
    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        wrapper.calls += 1
        return func(*args, **kwargs)
    wrapper.calls = 0                      # functions can carry attributes
    return wrapper

@count_calls
def greet(name):
    return f"Hi {name}"

greet("Asha"); greet("Om")
print(greet.calls)
```

## The same, without the @ sign

Before you use the short form, look at what is behind it. There are only two steps, and you know both of them:

```python
def shout(func):
    def wrapper(name):
        return func(name).upper() + "!"
    return wrapper

def hello(name):
    return f"hello {name}"

loud = shout(hello)            # a new function around the old one
print(hello("asha"), "|", loud("asha"))

@shout                         # exactly: bye = shout(bye)
def bye(name):
    return f"bye {name}"

print(bye("ravi"))
```

```text
hello asha | HELLO ASHA!
BYE RAVI!
```

`shout` receives a function and returns a function. The `@` line only stores the result under the old name. If you do not understand a decorator, replace the `@` line by the long form in your head.

## When does what run?

This confuses many people. The decorator itself runs *once*, when Python reads the definition. The wrapper runs at *every call*:

```python
def trace(func):
    print("1. decorating", func.__name__)
    def wrapper(*args):
        print("3. before")
        result = func(*args)
        print("4. after")
        return result
    return wrapper

@trace
def add(a, b):
    return a + b

print("2. the program starts")
print("5.", add(2, 3))
```

```text
1. decorating add
2. the program starts
3. before
4. after
5. 5
```

## Registering functions

A decorator does not have to wrap anything. It can also just take note of the function, and return it unchanged. This is how FastAPI remembers which function belongs to which address:

```python
TOOLS = {}

def tool(func):
    TOOLS[func.__name__] = func
    return func                            # unchanged

@tool
def add(a: float, b: float) -> float:
    """Add two numbers."""
    return a + b

@tool
def upper(text: str) -> str:
    """Turn a text into capital letters."""
    return text.upper()

for name, f in TOOLS.items():
    print(name, "-", f.__doc__)
print(TOOLS["add"](2, 3))                  # an agent chooses by name
```

```text
add - Add two numbers.
upper - Turn a text into capital letters.
5
```

`@tool` in LangChain works like this too. It also reads the type hints and the docstring, and creates the description for the model from them.

## Decorators for async functions

If the function is `async`, the wrapper has to be so too. Otherwise you measure only how long it takes to *create* the coroutine, which is nothing at all:

```python
import asyncio, functools, time

def timed(func):
    @functools.wraps(func)
    async def wrapper(*args, **kwargs):
        start = time.perf_counter()
        try:
            return await func(*args, **kwargs)
        finally:                                 # also when an error occurs
            wrapper.seconds = time.perf_counter() - start
    return wrapper

@timed
async def fetch():
    await asyncio.sleep(0.03)
    return "data"

print(asyncio.run(fetch()), fetch.seconds >= 0.03)
```

```text
data True
```

## Is it worth it?

Decorators are good for things that go *across* many functions: measuring, logging, trying again, checking rights, caching. They are bad for the actual logic. A reader does not expect that the function `price()` returns something different because of a line above it. More than two or three on top of each other are also hard to understand, above all when something goes wrong.

## Real-world use: trying again with a pause

Services fail now and then. This decorator is a small version of what the library `tenacity` offers. It waits longer each time, and it tries again only for errors where this makes sense:

```python
import functools, time

def retry(times=3, wait=0.01, on=(ConnectionError, TimeoutError)):
    def decorator(func):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            for attempt in range(1, times + 1):
                try:
                    return func(*args, **kwargs)
                except on as e:
                    if attempt == times:
                        raise                     # give up and show the real error
                    pause = wait * 2 ** (attempt - 1)
                    print(f"{func.__name__}: {e}, again in {pause}s")
                    time.sleep(pause)
        return wrapper
    return decorator

answers = iter([ConnectionError("busy"), TimeoutError("slow"), "42"])

@retry()
def ask_model():
    a = next(answers)
    if isinstance(a, Exception):
        raise a
    return a

print(ask_model())
```

```text
ask_model: busy, again in 0.01s
ask_model: slow, again in 0.02s
42
```

A wrong API key is not on the list. Trying that three times only costs time. And be careful with functions that *change* something: if the answer to a payment is lost, a second try pays twice.

## Common mistakes

- Forgetting to `return wrapper`, so the decorated name becomes `None`.
- Forgetting to return the original function's result inside `wrapper`.
- Leaving out `*args, **kwargs`, so the decorator only works on functions with no arguments.
- Writing `@retry` without brackets for a decorator that needs arguments.

## Exercises

1. Write `@log_calls` that prints the arguments and result of every call.
2. Write `@require_positive` that raises `ValueError` if any numeric argument is negative.
3. Write `@rate_limit(per_second=2)` that sleeps when a function is called too often.
4. Write a class-based decorator using `__call__`.

<details><summary>Solution to exercise 1</summary>

```python
import functools

def log_calls(func):
    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        result = func(*args, **kwargs)
        shown = ", ".join([*map(repr, args), *(f"{k}={v!r}" for k, v in kwargs.items())])
        print(f"{func.__name__}({shown}) -> {result!r}")
        return result
    return wrapper

@log_calls
def power(base, exp=2):
    return base ** exp

power(3)
power(2, exp=5)
```

```text
power(3) -> 9
power(2, exp=5) -> 32
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
import functools

def require_positive(func):
    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        for x in [*args, *kwargs.values()]:
            if isinstance(x, (int, float)) and x < 0:
                raise ValueError(f"{func.__name__} does not accept {x}")
        return func(*args, **kwargs)
    return wrapper

@require_positive
def area(w, h):
    return w * h

print(area(3, 4))
try:
    area(3, h=-4)
except ValueError as e:
    print(e)
```

```text
12
area does not accept -4
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
import functools, time

def rate_limit(per_second):
    gap = 1 / per_second
    def decorator(func):
        next_at = 0.0
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            nonlocal next_at
            now = time.monotonic()
            if now < next_at:
                time.sleep(next_at - now)
            next_at = max(now, next_at) + gap
            return func(*args, **kwargs)
        return wrapper
    return decorator

@rate_limit(per_second=50)
def ping():
    return "ok"

start = time.monotonic()
for _ in range(6):
    ping()
print("6 calls needed about 0.1 seconds:", time.monotonic() - start > 0.08)
```

```text
6 calls needed about 0.1 seconds: True
```

</details>

<details><summary>Solution to exercise 4</summary>

```python
import functools

class CountCalls:
    def __init__(self, func):
        functools.update_wrapper(self, func)
        self.func, self.calls = func, 0

    def __call__(self, *args, **kwargs):
        self.calls += 1
        return self.func(*args, **kwargs)

@CountCalls
def hello():
    return "hi"

hello(); hello()
print(hello.calls)
```

```text
2
```

A class is convenient when the decorator has to remember something. It does not work for methods without further effort.

</details>

```questions
[B] What is @timer above a function short for?
`func = timer(func)`. The name now refers to what the decorator returned.
[B] Why does the wrapper take *args and **kwargs?
So that it can accept any arguments and pass them on. Then the decorator fits every function.
[I] When does the code of a decorator run?
The outer part runs once when the function is defined, usually at import. The wrapper runs at every call.
[I] Why does a decorator with arguments need three levels?
The outermost function takes the arguments and returns the real decorator. This takes the function and returns the wrapper.
[I] In which order do several decorators work?
The one closest to the function wraps first. When calling, the outermost runs first.
[I] What is a decorator?
A callable that takes a function and returns a replacement, usually a wrapper that adds behaviour before or after calling the original. `@d` above `def f` means `f = d(f)`.
[I] Why use functools.wraps?
It copies the wrapped function's `__name__`, `__doc__`, `__module__` and other attributes onto the wrapper, so introspection, debugging, documentation and other decorators see the original function's details.
[A] What must you watch out for when decorating an async function?
The wrapper must be async and await the call. A normal wrapper would return before the work has begun.
```

```quiz
[
  {"q": "@timer above def f is shorthand for...", "options": ["f = timer(f)", "timer = f(timer)", "f.timer()"], "answer": 0, "why": "The decorator receives the function and its result replaces the name."},
  {"q": "How many levels of functions does a decorator with arguments need?", "options": ["One", "Two", "Three"], "answer": 2, "why": "The outer takes the arguments and returns the actual decorator, which returns the wrapper."},
  {"q": "With @bold then @italic above a function, which wraps first?", "options": ["bold", "italic", "Both at once"], "answer": 1, "why": "Decorators apply bottom-up."}
]
```
