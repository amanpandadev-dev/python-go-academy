Generic code works with many types while keeping type safety: one `max` function for ints and floats, one `Stack` for strings and numbers. Python gets there through type hints checked by tools; Go has real generics in the compiler since Go 1.18.

## The problem it solves

You read a function: `def process(data, options)`. What is `data`? A list? Of what? A path to a file? You have to read the whole body, or try it. Six months later, even your own code is a riddle. **Type hints** write the answer into the signature, and tools check whether everybody keeps to it.

**An analogy.** Type hints are like labels on moving boxes: "kitchen, fragile". The box can also be carried without a label. Nobody stops you from putting books in. But everyone who helps knows at once where it belongs, and an attentive helper calls out: "Wait, this says kitchen, and there is a lamp in it!" Python itself is the friend who carries every box without reading. The attentive helper is a separate program: **mypy** or **Pyright**, or your editor.

**Generics** are for boxes whose content is only known later: "a box for *something*, and what comes out is the same as what went in".

## Python is already generic at run time

A Python function works with any type that supports the operations it uses, so `largest` below handles ints, floats and strings with no extra code.

```python
def largest(items):
    best = items[0]
    for x in items[1:]:
        if x > best:
            best = x
    return best

print(largest([3, 9, 2]), largest([1.5, 0.2]), largest(["pear", "apple"]))
```

## Type hints with type variables

Type hints document what a function expects and let checkers such as `mypy` or your editor catch mistakes. A **type variable** says "whatever type goes in, the same type comes out". Python 3.12 added a short syntax with square brackets.

```python
from typing import TypeVar, Sequence

T = TypeVar("T")

def first(items: Sequence[T]) -> T:      # returns the same type the sequence holds
    return items[0]

def pairs(keys: list[str], values: list[int]) -> dict[str, int]:
    return dict(zip(keys, values))

print(first([10, 20]), first("hi"), pairs(["a", "b"], [1, 2]))
```

```python
# Python 3.12+ syntax for the same idea
def last[T](items: list[T]) -> T:
    return items[-1]

print(last([1, 2, 3]))
```

## Generic classes

```python
from typing import Generic, TypeVar

T = TypeVar("T")

class Stack(Generic[T]):
    def __init__(self) -> None:
        self._items: list[T] = []

    def push(self, item: T) -> None:
        self._items.append(item)

    def pop(self) -> T:
        return self._items.pop()

s: Stack[int] = Stack()
s.push(1)
s.push(2)
print(s.pop())
```

Python ignores these hints when it runs; they matter to tools. Run `mypy yourfile.py` to check them.

## The hints you will need every day

```python
from collections.abc import Callable, Iterable

def average(nums: Iterable[float]) -> float | None:
    nums = list(nums)
    return sum(nums) / len(nums) if nums else None

def retry(action: Callable[[], str], times: int = 3) -> str:
    for attempt in range(1, times + 1):
        try:
            return action()
        except ConnectionError:
            if attempt == times:
                raise
    raise AssertionError("unreachable")

scores: dict[str, list[int]] = {"asha": [80, 91]}
print(average(scores["asha"]), average([]), retry(lambda: "ok"))
```

```text
85.5 None ok
```

| Hint | Meaning |
| --- | --- |
| `list[int]`, `dict[str, float]` | A container and what is in it |
| `str \| None` | Text, or nothing |
| `Iterable[int]` | Anything you can loop over |
| `Callable[[int], str]` | A function: takes an int, returns text |
| `Literal["asc", "desc"]` | Only these values |

A good habit: be generous with what you *accept* (`Iterable`), and exact with what you *return* (`list[int]`).

The most valuable hint is `| None`. It says openly that nothing may come back, and the checker insists that you deal with it. Most `AttributeError: 'NoneType' object has no attribute ...` would not exist with it.

## Python does not check

```python
def double(n: int) -> int:
    return n * 2

print(double(4), double("ab"))
```

```text
8 abab
```

No error. The hints are for people and tools. If you run `mypy file.py`, it says: `Argument 1 to "double" has incompatible type "str"; expected "int"`. Let it run in your pipeline, otherwise the labels become outdated, and wrong labels are worse than none.

For data from *outside*, a hint protects you from nothing. There you need a real check, such as Pydantic.

## A generic function

What does this function return? "The same type that was in the list". With `Any`, this knowledge would be lost. A type parameter keeps it:

```python
from collections.abc import Callable, Iterable

def first[T](items: list[T], default: T) -> T:
    return items[0] if items else default

def group_by[T, K](items: Iterable[T], key: Callable[[T], K]) -> dict[K, list[T]]:
    out: dict[K, list[T]] = {}
    for x in items:
        out.setdefault(key(x), []).append(x)
    return out

print(first([3, 4], 0) + 1, first([], "nobody"))
print(group_by(["tea", "rice", "egg"], len))
```

```text
4 nobody
{3: ['tea', 'egg'], 4: ['rice']}
```

Read `[T]` as "for any type, let us call it T". The checker then knows that `first([3, 4], 0) + 1` is fine, and that `first(["a"], "") + 1` is not. This short form exists since Python 3.12. In older code, you will see `T = TypeVar("T")` instead.

With `[T: (int, float)]` or `[T: Comparable]`, you can say what a T must be able to do.

## A generic class

```python
import time

class Cache[K, V]:
    def __init__(self, seconds: float) -> None:
        self._seconds = seconds
        self._data: dict[K, tuple[float, V]] = {}

    def set(self, key: K, value: V) -> None:
        self._data[key] = (time.monotonic() + self._seconds, value)

    def get(self, key: K) -> V | None:
        until, value = self._data.get(key, (0.0, None))
        return value if time.monotonic() < until else None

prices: Cache[str, int] = Cache(seconds=0.05)
prices.set("tea", 20)
print(prices.get("tea"), prices.get("oil"))
time.sleep(0.06)
print(prices.get("tea"))
```

```text
20 None
None
```

One class for everything, and still the editor knows that `prices.get(...)` returns a number or `None`.

## Dictionaries with a fixed form

Answers from web services are dictionaries. `TypedDict` describes which keys there are, without changing anything at runtime:

```python
from typing import Literal, NotRequired, TypedDict

class Message(TypedDict):
    role: Literal["user", "assistant", "system"]
    content: str
    name: NotRequired[str]

def last_user(messages: list[Message]) -> str:
    return next((m["content"] for m in reversed(messages) if m["role"] == "user"), "")

print(last_user([{"role": "user", "content": "Hi"}, {"role": "assistant", "content": "Hello"}]))
```

```text
Hi
```

If you now write `"role": "usr"`, the editor marks it in red, before you have paid for a single call to a model.

## Real-world use

Type hints are no longer only documentation. **FastAPI** reads them and builds checks and a documentation page from them. **Pydantic** makes them into rules. **LangChain** and MCP servers create the description of a tool for the model out of the signature. So a precise hint, together with a good docstring, directly decides how well an agent uses your function.

How far should you go? Begin with the signatures of your functions. Leave out hints for local variables, since the checker finds them itself. And if you struggle for ten minutes with a complicated type, the function is probably doing too much.

## Common mistakes

- Expecting Python to enforce hints at run time. It does not; use a checker.
- Over-using `Any`, which turns checking off.
- Writing `list[int]` in Python 3.8 or older; use `typing.List[int]` there.

## Exercises

1. Add type hints to a `binary_search(items, target)` function.
2. Write a generic `Queue[T]` class with `enqueue` and `dequeue`.
3. Run `mypy` on a file that pushes a string onto a `Stack[int]` and read the error.

<details><summary>Solution to exercise 1</summary>

```python
from collections.abc import Sequence

def binary_search(items: Sequence[int], target: int) -> int | None:
    low, high = 0, len(items) - 1
    while low <= high:
        mid = (low + high) // 2
        if items[mid] == target:
            return mid
        if items[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return None

print(binary_search([1, 4, 9], 9), binary_search([1, 4, 9], 5))
```

```text
2 None
```

`Sequence` accepts lists and tuples: everything with an order and an index.

</details>

<details><summary>Solution to exercise 2</summary>

```python
from collections import deque

class Queue[T]:
    def __init__(self) -> None:
        self._items: deque[T] = deque()

    def enqueue(self, x: T) -> None:
        self._items.append(x)

    def dequeue(self) -> T:
        return self._items.popleft()

q = Queue[str]()
q.enqueue("a"); q.enqueue("b")
print(q.dequeue())
```

```text
a
```

</details>

<details><summary>Solution to exercise 3</summary>

Install it with `pip install mypy`, and check a file such as this one:

```python
# env: local
class Stack[T]:
    def __init__(self) -> None:
        self.items: list[T] = []

    def push(self, x: T) -> None:
        self.items.append(x)

s = Stack[int]()
s.push("five")
```

`mypy stack.py` reports `Argument 1 to "push" of "Stack" has incompatible type "str"; expected "int"`. If you only *run* the file, nothing happens at all.

</details>

```questions
[B] What does -> str | None mean?
The function returns a text or None. The caller has to deal with both cases.
[B] What is the difference between list and list[int]?
`list` says nothing about the content. `list[int]` says that all elements are whole numbers, so a checker can find wrong uses.
[I] What is the difference between Any and object?
`Any` switches the checks off: everything is allowed. `object` also accepts every value, but you may do nothing special with it until you have checked the type.
[I] What is a type parameter?
A placeholder for a type that is only fixed when the function or class is used. It connects input and output: what goes in as T comes out as T.
[I] What is the difference between a TypedDict and a dataclass?
A TypedDict describes an ordinary dictionary and exists only for the checker. A dataclass creates real objects with attributes.
[I] What do Literal types help with?
They limit a value to a few allowed ones, such as "asc" and "desc". Typing mistakes are found before the program runs.
[I] Are Python type hints enforced?
No. The interpreter stores them but does not check them. Static checkers (mypy, pyright) and editors use them, and libraries such as Pydantic can validate data against them at run time.
[A] Why is list[int] not accepted where list[float] is expected?
Lists can be changed: the function could add a float to your list of ints. This is called invariance. `Sequence[float]` cannot be changed through its interface, so it accepts both.
```

```quiz
[
  {"q": "What does T = TypeVar(\"T\") let you express?", "options": ["A constant", "The same unknown type in several places", "A template string"], "answer": 1, "why": "first(items: Sequence[T]) -> T links input and output types."},
  {"q": "Who checks Python type hints?", "options": ["The interpreter at run time", "Tools such as mypy", "Nobody"], "answer": 1, "why": "Hints are for static checkers and editors."},
  {"q": "Which is Python 3.12 generic function syntax?", "options": ["def last<T>(items)", "def last[T](items: list[T]) -> T", "generic def last(T)"], "answer": 1, "why": "Square brackets after the name declare type parameters."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| Generic function | Any function + `TypeVar` hints | `func F[T any](x T)` |
| Checked by | mypy, editors | The compiler |
| Requiring operations | Protocols | Constraints (`comparable`, `cmp.Ordered`) |
| Generic class or type | `class Stack(Generic[T])` | `type Stack[T any] struct` |
:::
