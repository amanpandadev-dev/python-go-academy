Python lets your own types plug into built-in features: printing, comparing, sorting, looping and arithmetic. You do it by writing methods with agreed names.

## The problem it solves

You print an order, and get `<__main__.Order object at 0x7f3a...>`. You compare two equal prices, and get `False`. You want to add two amounts, and get a `TypeError`. Python does not know what your types mean. But it asks politely: "Do you happen to have a method called `__repr__`? `__eq__`? `__add__`?"

**An analogy.** Think of a hotel in which every room has the same buttons on the phone: 1 for breakfast, 9 for the reception. No guest has to learn anything new. Python has such buttons too. `len(x)` presses the button `__len__`, `x + y` presses `__add__`, `for` presses `__iter__`. If your class wires up the button, everybody already knows how to use it.

The double underscores ("dunder") only say: *Python calls this, not you.* You write `len(x)`, never `x.__len__()`.

## Dunder methods

Methods with double underscores ("dunder" methods) are called by Python when you use built-in syntax: `len(x)` calls `x.__len__()`, `a + b` calls `a.__add__(b)`.

| Syntax | Method |
| --- | --- |
| `print(x)`, `str(x)` | `__str__` |
| REPL display, `repr(x)` | `__repr__` |
| `len(x)` | `__len__` |
| `x[i]`, `x[i] = v` | `__getitem__`, `__setitem__` |
| `v in x` | `__contains__` |
| `for v in x` | `__iter__` |
| `a == b`, `a < b` | `__eq__`, `__lt__` |
| `hash(x)`, dict key | `__hash__` |
| `a + b`, `a * b` | `__add__`, `__mul__` |
| `x()` | `__call__` |
| `with x:` | `__enter__`, `__exit__` |

## A Vector that behaves like a built-in

```python
class Vector:
    def __init__(self, x, y):
        self.x, self.y = x, y

    def __repr__(self):                  # for developers: ideally recreates the object
        return f"Vector({self.x}, {self.y})"

    def __add__(self, other):
        return Vector(self.x + other.x, self.y + other.y)

    def __mul__(self, k):
        return Vector(self.x * k, self.y * k)

    def __eq__(self, other):
        return (self.x, self.y) == (other.x, other.y)

    def __hash__(self):
        return hash((self.x, self.y))

    def __abs__(self):
        return (self.x ** 2 + self.y ** 2) ** 0.5

v = Vector(3, 4)
print(v + Vector(1, 1), v * 2, abs(v), v == Vector(3, 4), {v})
```

## A container you can index, measure and loop over

```python
class Playlist:
    def __init__(self, *songs):
        self._songs = list(songs)

    def __len__(self):
        return len(self._songs)

    def __getitem__(self, i):            # also makes slicing and for-loops work
        return self._songs[i]

    def __contains__(self, song):
        return song in self._songs

p = Playlist("Intro", "Rain", "Outro")
print(len(p), p[0], p[-1], "Rain" in p, [s.upper() for s in p])
```

## Sorting your objects

Define `__lt__` (and `__eq__`), or use `functools.total_ordering` to fill in the rest. For one-off sorts, a `key=` function is simpler.

```python
from functools import total_ordering

@total_ordering
class Version:
    def __init__(self, text):
        self.parts = tuple(int(p) for p in text.split("."))
    def __eq__(self, other):
        return self.parts == other.parts
    def __lt__(self, other):
        return self.parts < other.parts
    def __repr__(self):
        return ".".join(map(str, self.parts))

print(sorted([Version("1.10.0"), Version("1.2.3"), Version("1.9")]))
print(Version("2.0") >= Version("1.9"))
```

## Which button belongs to what?

| You write | Python calls |
| --- | --- |
| `print(x)`, `str(x)` | `__str__`, or else `__repr__` |
| `x` in the console, in a list | `__repr__` |
| `x == y`, `x < y` | `__eq__`, `__lt__` |
| `x + y`, `2 * x` | `__add__`, `__rmul__` |
| `len(x)`, `x[i]`, `a in x` | `__len__`, `__getitem__`, `__contains__` |
| `for a in x` | `__iter__` |
| `if x:` | `__bool__`, or else `__len__` |
| `x()` | `__call__` |
| `with x:` | `__enter__`, `__exit__` |

If you write only one, take `__repr__`. It helps you with every mistake that you will ever search for.

## A money type, step by step

```python
from functools import total_ordering

@total_ordering                                # derives <=, > and >= from == and <
class Money:
    def __init__(self, paise):
        self.paise = paise

    def __repr__(self):
        return f"Money({self.paise})"

    def __str__(self):
        return f"₹{self.paise / 100:,.2f}"

    def __eq__(self, other):
        return self.paise == other.paise if isinstance(other, Money) else NotImplemented

    def __lt__(self, other):
        return self.paise < other.paise if isinstance(other, Money) else NotImplemented

    def __hash__(self):
        return hash(self.paise)

    def __add__(self, other):
        return Money(self.paise + other.paise) if isinstance(other, Money) else NotImplemented

    def __radd__(self, other):                 # sum() begins with 0 + first
        return self if other == 0 else NotImplemented

prices = [Money(4999), Money(1250), Money(100000)]
print(max(prices), sum(prices), prices)
print(Money(100) == Money(100), Money(100) == 100, len({Money(5), Money(5)}))
print(Money(100) + 5)
```
```text
₹1,000.00 ₹1,062.49 [Money(4999), Money(1250), Money(100000)]
True False 1
TypeError: unsupported operand type(s) for +: 'Money' and 'int'
```

Three details are worth remembering. `NotImplemented` (without *raise*) means "I do not know how, ask the other one". In the end, Python then reports a clear `TypeError`. `__radd__` is asked when the left side cannot do it, and `sum` needs it, because it starts with 0. And whoever writes `__eq__` also needs `__hash__`, otherwise the object no longer fits into sets.

Adding an amount and a plain number is refused on purpose. 5 *what*?

## Your class as a collection

```python
class Playlist:
    def __init__(self, songs):
        self._songs = list(songs)

    def __len__(self): return len(self._songs)

    def __getitem__(self, i):
        part = self._songs[i]
        return Playlist(part) if isinstance(i, slice) else part

    def __repr__(self): return f"Playlist({self._songs})"

p = Playlist(["Rain", "Sun", "Wind"])
print(len(p), p[-1], p[:2], "Sun" in p)
print([s.upper() for s in p], sorted(p), bool(Playlist([])))
```

```text
3 Wind Playlist(['Rain', 'Sun']) True
['RAIN', 'SUN', 'WIND'] ['Rain', 'Sun', 'Wind'] False
```

Two methods, and you get loops, `in`, negative positions, `sorted` and truth values as a gift. This is why PyTorch needs just these two for a dataset: `__len__` and `__getitem__`.

The last value is a small trap. An *empty* playlist counts as False. So `if playlist:` does not ask "is there one?", but "is there anything in it?". For the first question, write `if playlist is not None`.

## Objects that behave like functions

With `__call__`, you can use an object like a function, and it still has a memory. In PyTorch, `model(x)` works like this:

```python
class Average:
    def __init__(self):
        self.n = self.total = 0

    def __call__(self, x):
        self.n += 1
        self.total += x
        return self.total / self.n

avg = Average()
print(avg(10), avg(20), avg(60))
```

```text
10.0 15.0 30.0
```

## Do not overdo it

Only use an operator if its meaning is obvious to everybody. `Money + Money` is clear. `order + customer` is not, there a method `order.assign_to(customer)` is better. The library `pathlib` sits right at the border: `Path("data") / "file.txt"` uses the division sign for paths. Most people like it, because it looks like a path.

## Real-world use: a small vector

```python
import math

class Vector:
    def __init__(self, *xs): self.xs = xs
    def __repr__(self): return f"Vector{self.xs}"
    def __add__(self, o): return Vector(*(a + b for a, b in zip(self.xs, o.xs, strict=True)))
    def __mul__(self, k): return Vector(*(a * k for a in self.xs))
    __rmul__ = __mul__
    def __matmul__(self, o): return sum(a * b for a, b in zip(self.xs, o.xs, strict=True))
    def __abs__(self): return math.sqrt(self @ self)

a, b = Vector(3, 4), Vector(4, 3)
print(a + b, 2 * a, a @ b, abs(a))
print("similarity:", round((a @ b) / (abs(a) * abs(b)), 2))
```

```text
Vector(7, 7) Vector(6, 8) 24 5.0
similarity: 0.96
```

`@` is the operator for the product of vectors and matrices. The last line is the cosine similarity, with which every vector database compares texts. NumPy does nothing else, only much faster.

## Common mistakes

- Defining `__eq__` without `__hash__` makes objects unhashable.
- `__str__` and `__repr__` mixed up: `__repr__` is for developers and debugging, `__str__` for end users. If only one, write `__repr__`.
- Returning a plain value instead of `NotImplemented` from `__add__` when the other type is not supported.

## Exercises

1. Give a `Money` class `__add__`, `__eq__`, `__lt__` and `__repr__`.
2. Make a `Matrix` class support `m[i][j]` and `len(m)`.
3. Write a `Timer` class usable with `with Timer():` that prints the elapsed time.

<details><summary>Solution to exercise 1</summary>

The class `Money` in the section "A money type, step by step" is the complete solution. If you do not need arithmetic, a dataclass does the rest:

```python
from dataclasses import dataclass

@dataclass(frozen=True, order=True)
class Money:
    paise: int

    def __add__(self, other):
        return Money(self.paise + other.paise)

print(Money(5) + Money(7), Money(5) < Money(7), Money(5) == Money(5))
```

```text
Money(paise=12) True True
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
class Matrix:
    def __init__(self, rows): self.rows = rows
    def __len__(self): return len(self.rows)
    def __getitem__(self, i): return self.rows[i]

m = Matrix([[1, 2], [3, 4], [5, 6]])
print(m[1][0], len(m))
```

```text
3 3
```

`m[1][0]` are two steps: `m[1]` returns a list, and `[0]` is then an index into this list.

</details>

<details><summary>Solution to exercise 3</summary>

```python
import time

class Timer:
    def __enter__(self):
        self.start = time.perf_counter()
        return self

    def __exit__(self, *exc):
        self.seconds = time.perf_counter() - self.start
        return False                       # do not swallow errors

with Timer() as t:
    time.sleep(0.02)
print(t.seconds >= 0.02)
```

```text
True
```

</details>

```questions
[B] What does "dunder" mean?
Double underscore: names such as `__len__` that Python calls itself for built-in operations.
[B] Which method decides what len(x) returns?
`__len__`. It must return a whole number that is not negative.
[I] Why return NotImplemented instead of raising an error?
Python then tries the other operand, for example with `__radd__`. Only if both give up does it raise a `TypeError`.
[I] What happens to __hash__ if a class only defines __eq__?
Python sets it to None, and objects of the class can no longer be keys or elements of a set.
[I] Why does if my_object: sometimes surprise you?
Without `__bool__`, Python uses `__len__`. An object that exists but is empty counts as False.
[I] What does __getitem__ alone already allow?
Access by index, and also loops and `in`, since Python tries 0, 1, 2 and so on until an `IndexError` comes.
[I] What is the difference between __str__ and __repr__?
`__str__` gives a readable form for users (`print`). `__repr__` gives an unambiguous form for developers, ideally valid code that recreates the object; it is used in the REPL, in containers and when `__str__` is missing.
[A] What is the difference between __getattr__ and __getattribute__?
`__getattr__` is only called when an attribute was not found in the normal way. `__getattribute__` is called for every access, and mistakes in it easily lead to endless recursion.
```

```quiz
[
  {"q": "Which method does len(x) call?", "options": ["__size__", "__len__", "__count__"], "answer": 1, "why": "Built-ins call the matching dunder method."},
  {"q": "What does @total_ordering need from you?", "options": ["All six comparison methods", "__eq__ and one of __lt__, __le__, __gt__, __ge__", "Only __hash__"], "answer": 1, "why": "It derives the remaining comparisons."},
  {"q": "Which method makes obj usable in a with statement?", "options": ["__with__", "__enter__ and __exit__", "__open__"], "answer": 1, "why": "Context managers implement __enter__ and __exit__."}
]
```

::: compare
| Feature | Python | Go |
| --- | --- | --- |
| Printing | `__str__`, `__repr__` | `String() string` |
| Operators | `__add__`, `__mul__`... | Not available; methods |
| Sorting | `__lt__` or `key=` | `slices.SortFunc`, `sort.Interface` |
| Looping | `__iter__` | `iter.Seq` (Go 1.23+) |
| Equality | `__eq__` | `==` on comparable structs |
:::
