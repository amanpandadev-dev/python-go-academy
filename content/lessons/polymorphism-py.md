Polymorphism means "many forms": one piece of code works with many types, as long as they all support the operations it needs. A drawing program calls `area()` on every shape without caring whether it is a circle or a square.

## The problem it solves

Your shop accepts cards. Now customers want to pay with UPI, and next year with something that does not exist yet. If every place asks `if kind == "card": ... elif kind == "upi": ...`, you have to find and change all of them each time. It would be better if the rest of the program did not need to know *how* a payment works, only *that* it can be done.

**An analogy.** The socket in your wall does not know what you plug in. A lamp, a kettle, a charger: as long as the plug fits, there is power. **Polymorphism** is this freedom: one call, many behaviours.

Python goes further than most languages. Nobody checks the passport. "If it walks like a duck and quacks like a duck, it is a duck." What counts is only whether the object has the method that is called.

## Duck typing

"If it walks like a duck and quacks like a duck, it is a duck." Python does not check types before calling a method; any object that has the method works.

```python
class Circle:
    def __init__(self, r):
        self.r = r
    def area(self):
        return 3.14159 * self.r ** 2

class Square:
    def __init__(self, side):
        self.side = side
    def area(self):
        return self.side ** 2

def total_area(shapes):
    return sum(s.area() for s in shapes)     # works for anything with .area()

print(round(total_area([Circle(1), Square(2)]), 2))
```

## Abstract base classes

When you want to **require** a method, inherit from `ABC` and mark it `@abstractmethod`. Python then refuses to create objects that do not implement it.

```python
from abc import ABC, abstractmethod

class Shape(ABC):
    @abstractmethod
    def area(self): ...

    def describe(self):                       # shared code can call the abstract method
        return f"{type(self).__name__} with area {self.area():.2f}"

class Circle(Shape):
    def __init__(self, r):
        self.r = r
    def area(self):
        return 3.14159 * self.r ** 2

class Blob(Shape):
    pass                                      # forgot area()

print(Circle(2).describe())
try:
    Blob()
except TypeError as e:
    print("Error:", e)
```

## Protocols: duck typing with type hints

`typing.Protocol` describes "anything with these methods" for type checkers, without requiring inheritance. It is the closest thing to a Go interface.

```python
from typing import Protocol

class HasArea(Protocol):
    def area(self) -> float: ...

class Square:                       # does not inherit from HasArea
    def __init__(self, side: float):
        self.side = side
    def area(self) -> float:
        return self.side ** 2

def show(shape: HasArea) -> None:
    print(shape.area())

show(Square(3))                     # a checker such as mypy accepts this
```

## Replacing the if chain

```python
class Card:
    def __init__(self, last4): self.last4 = last4
    def pay(self, rupees): return f"card *{self.last4}: {rupees}"

class Upi:
    LIMIT = 100_000
    def __init__(self, id): self.id = id
    def pay(self, rupees):
        if rupees > self.LIMIT:
            raise ValueError(f"UPI limit is {self.LIMIT}")
        return f"upi {self.id}: {rupees}"

def checkout(total, method):
    try:
        return "paid by " + method.pay(total)
    except ValueError as e:
        return f"please choose another way: {e}"

for m in [Card("4242"), Upi("asha@bank")]:
    print(checkout(250_000, m))
```

```text
paid by card *4242: 250000
please choose another way: UPI limit is 100000
```

`checkout` will not change when a new way of paying is added. You write one new class, and it fits. In the old version, you would touch every `if` in the program.

If there is no behaviour but only different *values*, you do not even need classes. A dictionary is enough: `{"card": 0.02, "upi": 0.0}`.

## You have used it all the time

`len` works with text, lists and dictionaries. `+` adds numbers and joins texts. `for` goes through nearly everything. And functions that expect "something with a write method" accept surprising things:

```python
import io, sys

def report(names, out):
    for i, n in enumerate(names, 1):
        out.write(f"{i}. {n}\n")

report(["Asha", "Ravi"], sys.stdout)
memory = io.StringIO()
report(["Meera"], memory)
print(repr(memory.getvalue()))
```

```text
1. Asha
2. Ravi
'1. Meera\n'
```

So write your functions for *abilities*, not for types. If you only loop over something, do not demand a list. Then sets, generators and files work as well.

## When should the mistake be noticed?

Duck typing notices a missing method only when it is called, perhaps at night, in production. There are two ways to notice it earlier:

```python
from abc import ABC, abstractmethod

class Payment(ABC):
    @abstractmethod
    def pay(self, rupees): ...

class Cash(Payment):
    def pai(self, rupees):          # a typing mistake
        return "cash"

Cash()
```
```text
TypeError: Can't instantiate abstract class Cash without an implementation for abstract method 'pay'
```

An **abstract base class** refuses to create an incomplete object. Those who want to belong to it must inherit from it.

A **Protocol** only describes a form. The class does not even need to know about it, and a type checker such as mypy or Pyright compares the two *before* the start:

```python
from typing import Protocol, runtime_checkable

@runtime_checkable
class Embedder(Protocol):
    def embed(self, text: str) -> list[float]: ...

class TinyEmbedder:                      # does not mention Embedder at all
    def embed(self, text: str) -> list[float]:
        return [len(text) / 100, text.count(" ") / 10]

def index(texts: list[str], model: Embedder) -> dict[str, list[float]]:
    return {t: model.embed(t) for t in texts}

print(index(["hello world"], TinyEmbedder()))
print(isinstance(TinyEmbedder(), Embedder), isinstance("text", Embedder))
```

```text
{'hello world': [0.11, 0.1]}
True False
```

As a rule: ABC for your own family of classes with common code, Protocol when you only want to say what you need, and nothing at all in a small script.

## A function that depends on the type

Sometimes you cannot add a method, because the class is not yours, for example `int` or `datetime`. Then `singledispatch` collects the variants in one place:

```python
from datetime import date
from functools import singledispatch

@singledispatch
def show(x):
    return str(x)

@show.register
def _(x: float):
    return f"{x:.2f}"

@show.register
def _(x: date):
    return x.strftime("%d %b %Y")

@show.register
def _(x: list):
    return ", ".join(show(e) for e in x)

print(show([3.14159, date(2026, 1, 5), "tea"]))
```

```text
3.14, 05 Jan 2026, tea
```

## Real-world use: exchange the model

In an AI project, the provider changes more often than anything else. If your program only knows the ability "answer", you exchange it with one line, and tests need no network:

```python
class Fake:
    def answer(self, prompt): return "42"

class WithFallback:
    def __init__(self, *models): self.models = models
    def answer(self, prompt):
        for m in self.models:
            try:
                return m.answer(prompt)
            except ConnectionError as e:
                print(type(m).__name__, "failed:", e)
        raise RuntimeError("no model is available")

class Down:
    def answer(self, prompt): raise ConnectionError("timeout")

print(WithFallback(Down(), Fake()).answer("What is six times seven?"))
```

```text
Down failed: timeout
42
```

`WithFallback` is itself a model. A group behaves like a single one, and the rest of the program does not notice the difference.

## Common mistakes

- Checking `type(x) == Circle` everywhere instead of calling a shared method.
- Forgetting to implement an abstract method; the error appears only when you create the object.
- Using `isinstance` checks to pick behaviour: put the behaviour in each class instead.

## Exercises

1. Add a `Triangle` shape and check that `total_area` still works unchanged.
2. Make an abstract `PaymentMethod` with `pay(amount)`, and `Card` and `UPI` implementations.
3. Write a `Protocol` called `Closable` and a function that closes a list of them.

<details><summary>Solution to exercise 1</summary>

```python
import math

class Circle:
    def __init__(self, r): self.r = r
    def area(self): return math.pi * self.r ** 2

class Triangle:
    def __init__(self, base, height): self.base, self.height = base, height
    def area(self): return self.base * self.height / 2

def total_area(shapes):
    return sum(s.area() for s in shapes)

print(round(total_area([Circle(1), Triangle(4, 3)]), 2))
```

```text
9.14
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
from abc import ABC, abstractmethod

class PaymentMethod(ABC):
    @abstractmethod
    def pay(self, amount): ...

class Card(PaymentMethod):
    def pay(self, amount): return f"card {amount}"

class UPI(PaymentMethod):
    def pay(self, amount): return f"upi {amount}"

print([m.pay(100) for m in (Card(), UPI())])
```

```text
['card 100', 'upi 100']
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
from typing import Protocol

class Closable(Protocol):
    def close(self) -> None: ...

def close_all(things: list[Closable]) -> None:
    for t in things:
        t.close()

class Door:
    def close(self): print("door closed")

class Shop:
    def close(self): print("shop closed")

close_all([Door(), Shop()])
```

```text
door closed
shop closed
```

</details>

```questions
[B] What does polymorphism mean?
Different objects react to the same call, each in its own way. The caller does not need to know which one it has.
[B] What is an abstract method?
A method without a body that every child class has to write. As long as one is missing, no object can be created.
[I] Why is a chain of isinstance checks a warning sign?
Every new type means changing all of these places. Usually a method on the objects themselves is the better solution.
[I] What does @runtime_checkable change?
It allows `isinstance` with a Protocol. The check only looks at whether the methods exist, not at their parameters or types.
[I] Does Python support method overloading?
Not as in Java: the last definition wins. Use default values, or `functools.singledispatch` for different types.
[I] What is duck typing?
Deciding what an object can do by the methods it has, not by its declared type. Python calls the method and only fails, with `AttributeError`, if it is missing.
[I] ABC or Protocol?
An ABC is nominal: classes must inherit from it, and it is enforced when objects are created. A Protocol is structural: any class with the right methods matches, and it is checked by static type checkers, not at runtime (unless marked `@runtime_checkable`).
[A] What is the open-closed principle?
Code should be open for extension and closed for change: a new kind is added by writing a new class, not by editing the existing ones.
```

```quiz
[
  {"q": "What happens when you create an object from a class that does not implement an @abstractmethod?", "options": ["It works", "TypeError", "A warning only"], "answer": 1, "why": "ABCs refuse to instantiate incomplete classes."},
  {"q": "Which describes duck typing?", "options": ["Types are checked at compile time", "Any object with the needed methods works", "Classes must share a parent"], "answer": 1, "why": "Behaviour matters, not declared type."},
  {"q": "Does a class need to inherit from a Protocol to match it?", "options": ["Yes", "No", "Only with @dataclass"], "answer": 1, "why": "Protocols are structural."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| Mechanism | Duck typing, ABCs, Protocols | Interfaces (implicit) |
| Checked | At run time (or by mypy) | At compile time |
| Require methods | `@abstractmethod` | Interface method list |
| Branch on type | `isinstance`, `match` | Type switch |
:::
