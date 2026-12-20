A **decorator** wraps a function to add behaviour (timing, logging, caching, access checks) without changing the function's code. Writing `@timer` above a function is shorthand for `func = timer(func)`. Decorators build on two ideas from earlier lessons: functions are values, and closures remember variables.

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

## Common mistakes

- Forgetting to `return wrapper`, so the decorated name becomes `None`.
- Forgetting to return the original function's result inside `wrapper`.
- Leaving out `*args, **kwargs`, so the decorator only works on functions with no arguments.
- Writing `@retry` without brackets for a decorator that needs arguments.

## Practice

1. Write `@log_calls` that prints the arguments and result of every call.
2. Write `@require_positive` that raises `ValueError` if any numeric argument is negative.
3. Write `@rate_limit(per_second=2)` that sleeps when a function is called too often.
4. Write a class-based decorator using `__call__`.

## Interview questions

<details><summary>What is a decorator?</summary>

A callable that takes a function and returns a replacement, usually a wrapper that adds behaviour before or after calling the original. `@d` above `def f` means `f = d(f)`.
</details>

<details><summary>Why use functools.wraps?</summary>

It copies the wrapped function's `__name__`, `__doc__`, `__module__` and other attributes onto the wrapper, so introspection, debugging, documentation and other decorators see the original function's details.
</details>

```quiz
[
  {"q": "@timer above def f is shorthand for...", "options": ["f = timer(f)", "timer = f(timer)", "f.timer()"], "answer": 0, "why": "The decorator receives the function and its result replaces the name."},
  {"q": "How many levels of functions does a decorator with arguments need?", "options": ["One", "Two", "Three"], "answer": 2, "why": "The outer takes the arguments and returns the actual decorator, which returns the wrapper."},
  {"q": "With @bold then @italic above a function, which wraps first?", "options": ["bold", "italic", "Both at once"], "answer": 1, "why": "Decorators apply bottom-up."}
]
```
