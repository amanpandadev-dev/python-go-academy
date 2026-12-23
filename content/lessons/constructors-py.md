A constructor builds a new object and puts it in a valid starting state: required fields set, defaults filled in, bad input rejected.

## The problem it solves

You create an object, and it is not ready yet: a name is missing, a price is negative, a list is shared by accident. The program crashes much later, in a completely different place, and you search for a long time. An object should be **valid from its first moment**.

**An analogy.** You buy a phone. In the good case, a shop assistant puts in the card, charges it and checks it, before he hands it over. In the bad case, you get a box of parts and the sentence "please do not forget the battery". `__init__` is the shop assistant. Whatever he does not do, everybody who uses the object has to remember, and somebody will forget.

## __init__ sets up the object

`__init__` receives the new object as `self` and sets its attributes. Validate the input there so an invalid object can never exist.

```python
class Product:
    def __init__(self, name, price, tags=None):
        if price < 0:
            raise ValueError("price cannot be negative")
        self.name = name
        self.price = price
        self.tags = tags if tags is not None else []   # never use a list as a default

p = Product("Pen", 20)
q = Product("Book", 250, ["reading"])
p.tags.append("office")
print(p.tags, q.tags)
```

## Alternative constructors

Python has one `__init__` per class; for other ways of building an object, add `@classmethod` factories.

```python
from datetime import date

class Person:
    def __init__(self, name, birth_year):
        self.name = name
        self.birth_year = birth_year

    @classmethod
    def from_string(cls, text):          # "Asha,2003"
        name, year = text.split(",")
        return cls(name, int(year))

    @classmethod
    def from_age(cls, name, age):
        return cls(name, date.today().year - age)

print(Person.from_string("Asha,2003").birth_year, Person.from_age("Om", 20).name)
```

## Dataclasses write __init__ for you

```python
from dataclasses import dataclass, field

@dataclass
class Order:
    item: str
    qty: int = 1
    notes: list = field(default_factory=list)

    def __post_init__(self):             # extra checks after the generated __init__
        if self.qty < 1:
            raise ValueError("qty must be at least 1")

print(Order("tea"), Order("cake", 2))
```

## __new__ (rarely needed)

`__new__` creates the object and `__init__` fills it in. You only override `__new__` for special cases such as immutable subclasses or singletons.

## Check at the door

If `__init__` accepts nothing wrong, no other method has to be afraid of it:

```python
class Discount:
    def __init__(self, code, percent):
        code = code.strip().upper()
        if not code:
            raise ValueError("a discount needs a code")
        if not 1 <= percent <= 90:
            raise ValueError(f"{percent}% is not between 1 and 90")
        self.code, self.percent = code, percent

    def apply(self, price):
        return price * (100 - self.percent) // 100     # nothing to check here

d = Discount(" summer ", 20)
print(d.code, d.apply(500))
try:
    Discount("free", 100)
except ValueError as e:
    print("refused:", e)
```

```text
SUMMER 400
refused: 100% is not between 1 and 90
```

The error appears in the line that made the mistake, not in one that suffers from it three functions later. This is called **fail fast**.

## Arguments that explain themselves

What does `Server("a", 80, True, False)` mean? A star in the parameter list forces the caller to write the names:

```python
class Server:
    def __init__(self, host, port=8080, *, debug=False, secure=True):
        self.host, self.port, self.debug, self.secure = host, port, debug, secure

print(vars(Server("shop.local", debug=True)))
Server("shop.local", 80, True)
```
```text
{'host': 'shop.local', 'port': 8080, 'debug': True, 'secure': True}
TypeError: Server.__init__() takes from 2 to 3 positional arguments but 4 were given
```

Everything behind the `*` can only be given by name. Use it for all booleans.

## The trap of the changeable default

```python
class Team:
    def __init__(self, members=[]):       # created once, when the class is defined
        self.members = members

a, b = Team(), Team()
a.members.append("Asha")
print(b.members)

class GoodTeam:
    def __init__(self, members=None):
        self.members = list(members or [])    # a list of its own

names = ["Asha"]
t = GoodTeam(names)
t.members.append("Ravi")
print(names, t.members)
```

```text
['Asha']
['Asha'] ['Asha', 'Ravi']
```

Python evaluates default values only once. So all teams without members share one list. The second version also protects you from another surprise. It *copies* the list that is passed in, so later changes do not reach back to the caller.

## Several ways into the object

The same thing can arrive in different forms: as text, as a dictionary, from a file. Do not put all of this into `__init__` with ten `if`. Give each way its own name:

```python
import json

class Point:
    def __init__(self, x, y):
        self.x, self.y = float(x), float(y)

    @classmethod
    def from_text(cls, text):
        x, _, y = text.partition(",")
        return cls(x, y)

    @classmethod
    def from_json(cls, raw):
        d = json.loads(raw)
        return cls(d["x"], d["y"])

    def __repr__(self):
        return f"{type(self).__name__}({self.x}, {self.y})"

class Pixel(Point):
    pass

print(Point.from_text("3, 4"), Point.from_json('{"x": 1, "y": 2}'), Pixel.from_text("5,6"))
```

```text
Point(3.0, 4.0) Point(1.0, 2.0) Pixel(5.0, 6.0)
```

`cls` is the class on which the method was called. That is why `Pixel.from_text` really gives a `Pixel`. With `Point(x, y)` written out in the method, it would have been a `Point`.

## No heavy work in the constructor

Creating an object should be quick and without surprises. If `__init__` opens a connection, loads a file of 2 GB or calls a web service, then you cannot create the object in a test, and an error leaves you with half an object. Hand in what is needed, or load it at the first use:

```python
from functools import cached_property

class Classifier:
    def __init__(self, path):
        self.path = path                  # quick

    @cached_property
    def model(self):                      # at the first use, and then never again
        print("loading", self.path, "...")
        return {"good": 1, "bad": -1}

    def score(self, text):
        return sum(self.model.get(w, 0) for w in text.split())

c = Classifier("model.bin")
print("created")
print(c.score("good good bad"), c.score("bad"))
```

```text
created
loading model.bin ...
1 -1
```

## Real-world use: hand in the tools

```python
class SignUp:
    def __init__(self, users, send_mail):
        self._users, self._send = users, send_mail

    def register(self, email):
        if email in self._users:
            return "already registered"
        self._users.add(email)
        self._send(email, "Welcome!")
        return "ok"

sent = []
service = SignUp(users=set(), send_mail=lambda to, text: sent.append((to, text)))
print(service.register("asha@example.com"), service.register("asha@example.com"), sent)
```

```text
ok already registered [('asha@example.com', 'Welcome!')]
```

`SignUp` does not know whether a real mail is sent or a list is filled. This habit has the big name **dependency injection**, and a simple idea: give an object its tools, instead of letting it look for them.

## Common mistakes

- Mutable default arguments (`def __init__(self, tags=[])`) are shared by every object.
- Doing slow work (network calls, big file reads) inside `__init__`; offer a factory method instead.
- Forgetting to call `super().__init__(...)` in a subclass, so the parent's attributes are never set.

## Exercises

1. Write a `Rectangle` with a `square(side)` class method.
2. Make a `Temperature` dataclass that rejects values below -273.15.
3. Write `Point.from_tuple((x, y))` and `Point.origin()` factories.

<details><summary>Solution to exercise 1</summary>

```python
class Rectangle:
    def __init__(self, w, h):
        if w <= 0 or h <= 0:
            raise ValueError("sides must be positive")
        self.w, self.h = w, h

    @classmethod
    def square(cls, side):
        return cls(side, side)

s = Rectangle.square(4)
print(s.w, s.h)
```

```text
4 4
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Temperature:
    celsius: float

    def __post_init__(self):
        if self.celsius < -273.15:
            raise ValueError("colder than absolute zero")

print(Temperature(21.5))
try:
    Temperature(-300)
except ValueError as e:
    print(e)
```

```text
Temperature(celsius=21.5)
colder than absolute zero
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
class Point:
    def __init__(self, x, y):
        self.x, self.y = x, y

    @classmethod
    def from_tuple(cls, pair):
        return cls(*pair)

    @classmethod
    def origin(cls):
        return cls(0, 0)

p, o = Point.from_tuple((3, 4)), Point.origin()
print(p.x, p.y, o.x, o.y)
```

```text
3 4 0 0
```

</details>

```questions
[B] What may __init__ return?
Nothing, or None. Returning another value raises a `TypeError`.
[B] How do you give a class several constructors?
With class methods such as `from_json` or `from_text`, which prepare the input and call `cls(...)`.
[I] Why is def __init__(self, items=[]) a bug?
The default list is created once and shared by all objects that use it. Take None as default and create the list inside.
[I] What does the * in def __init__(self, host, *, debug=False) do?
Everything behind it must be passed by name. That makes calls readable and lets you add parameters later without breaking old calls.
[I] Why use cls and not the name of the class in a class method?
So that subclasses create objects of their own type when they inherit the method.
[I] What does "fail fast" mean for constructors?
Check the input immediately and raise an error, instead of creating an invalid object that causes trouble later.
[I] What is the difference between __new__ and __init__?
`__new__` is a static method that creates and returns the new object; `__init__` initialises an object that already exists and returns nothing. Most classes only need `__init__`.
[A] When do you need __new__?
When an object has to be influenced *before* it exists: for subclasses of unchangeable types such as `str` or `tuple`, or when an existing object should be returned instead of a new one.
```

```quiz
[
  {"q": "How do you offer a second way to build an object in Python?", "options": ["A second __init__", "A @classmethod factory", "Overloading"], "answer": 1, "why": "Only the last __init__ defined counts, so factories use @classmethod."},
  {"q": "Which dataclass hook runs right after the generated __init__?", "options": ["__post_init__", "__after__", "__setup__"], "answer": 0, "why": "__post_init__ is the place for validation."},
  {"q": "Why write tags=None instead of tags=[]?", "options": ["Style", "A [] default would be shared by every object", "Lists are not allowed"], "answer": 1, "why": "Defaults are evaluated once."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| Constructor | `__init__` | `NewT(...)` function (by convention) |
| Defaults | Default arguments | Zero values, options pattern |
| Several ways to build | `@classmethod` factories | Several `NewTFrom...` functions |
| Reject bad input | `raise ValueError` | Return `nil, err` |
:::
