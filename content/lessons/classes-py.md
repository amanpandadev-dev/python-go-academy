Object-oriented programming (OOP) bundles **data** and the **behaviour** that works on it into one unit. A bank account has a balance (data) and can take deposits (behaviour). Modelling the world this way keeps related code together and hides details behind a simple interface.

## The problem it solves

A bank account is more than a number. It has rules: nobody pays in a negative amount, and nobody takes out more than there is. If the balance is a loose variable, any line of the program can change it, and somewhere someone forgets the rule. It is better to keep the data and its rules in one place.

**An analogy.** A **class** is like the plan of a house, and an **object** is a house that was built from it. From one plan, you can build a hundred houses. Each has its own colour and its own people inside, but all have a door in the same place. Changing the curtains in one house changes nothing in the others.

And the **methods** are what you can do with it: ring the bell, open the door. You do not have to know where the cables run.

## Defining a class

A **class** is a blueprint; an **object** (or instance) is one thing built from it. `__init__` runs when an object is created, and `self` is the object being worked on. Every method takes `self` as its first parameter.

```python
class BankAccount:
    bank_name = "PyBank"                 # class attribute: shared by all accounts

    def __init__(self, owner, balance=0):
        self.owner = owner               # instance attributes: one per object
        self.balance = balance

    def deposit(self, amount):
        if amount <= 0:
            raise ValueError("amount must be positive")
        self.balance += amount
        return self.balance

    def __str__(self):                   # what print() shows
        return f"{self.owner}: ₹{self.balance}"

acc = BankAccount("Riya", 100)
acc.deposit(50)
other = BankAccount("Om")
print(acc, "|", other, "|", acc.bank_name)
print(isinstance(acc, BankAccount))
```

`acc.deposit(50)` is really `BankAccount.deposit(acc, 50)`: Python passes the object as `self` for you.

## Instance, class and static methods

```python
class Temperature:
    unit = "Celsius"

    def __init__(self, degrees):
        self.degrees = degrees

    def to_fahrenheit(self):             # instance method: uses self
        return self.degrees * 9 / 5 + 32

    @classmethod
    def from_fahrenheit(cls, f):         # class method: gets the class, builds objects
        return cls((f - 32) * 5 / 9)

    @staticmethod
    def is_freezing(c):                  # static method: a plain function kept in the class
        return c <= 0

t = Temperature.from_fahrenheit(212)
print(t.degrees, t.to_fahrenheit(), Temperature.is_freezing(-3))
```

## Objects are shared by reference

Assigning an object to another name does not copy it; both names refer to the same object.

```python
class Counter:
    def __init__(self):
        self.count = 0

a = Counter()
b = a
b.count += 1
print(a.count)        # 1: a and b are the same object
```

Open "Classes and objects" in the Code Lab and press Debug to watch `self` point at each object.

## What self really is

`self` looks mysterious, and it is only an ordinary argument. These two lines do the same:

```python
class Dog:
    def __init__(self, name):
        self.name = name

    def bark(self):
        return f"{self.name} says woof"

rex = Dog("Rex")
print(rex.bark())
print(Dog.bark(rex))
```

```text
Rex says woof
Rex says woof
```

When you write `rex.bark()`, Python passes `rex` as the first argument. That is why every method needs `self`, and why the error message for a forgotten one sounds so strange: `takes 0 positional arguments but 1 was given`. The 1 is the object.

`Dog("Rex")` does two things. It creates an empty object, and then calls `__init__`, which fills it in.

## The shared drawer

What you write directly into the class belongs to *all* objects together. That is fine for constants, and a trap for lists:

```python
class Cart:
    currency = "INR"          # the same for all: fine
    items = []                # one list for all: a bug

    def add(self, x):
        self.items.append(x)

a, b = Cart(), Cart()
a.add("tea")
print(b.items)

class BetterCart:
    def __init__(self):
        self.items = []       # a new list for each object

    def add(self, x):
        self.items.append(x)

a, b = BetterCart(), BetterCart()
a.add("tea")
print(a.items, b.items)
```

```text
['tea']
['tea'] []
```

The rule: everything that belongs to *one* object is created in `__init__`, with `self.` in front of it.

## Data with rules

```python
class Cart:
    def __init__(self, prices):
        self._prices = prices
        self._counts = {}

    def add(self, item, n=1):
        if item not in self._prices:
            raise ValueError(f"we do not sell {item!r}")
        if n < 1:
            raise ValueError("add at least one")
        self._counts[item] = self._counts.get(item, 0) + n

    def total(self):
        return sum(self._prices[i] * n for i, n in self._counts.items())

    def __repr__(self):
        return f"Cart({self._counts}, total={self.total()})"

cart = Cart({"tea": 20, "rice": 60})
cart.add("tea", 3)
cart.add("rice")
print(cart)
try:
    cart.add("gold")
except ValueError as e:
    print("refused:", e)
```

```text
Cart({'tea': 3, 'rice': 1}, total=120)
refused: we do not sell 'gold'
```

The rules stand in `add`, and only there. If there is a limit of ten pieces tomorrow, you change one line. The underscore in `_prices` tells other programmers: "this is internal, please do not touch it". And `__repr__` makes sure that you see something useful when you print the object, instead of `<__main__.Cart object at 0x7f...>`. Write one for every class, you will thank yourself the first time you search for a mistake.

## Do I need a class at all?

Not everything has to be an object. A good test: do *several functions* work on the *same data*, and does this data *change over time*? Then a class helps. If there is only one function besides `__init__`, a simple function is enough:

```python
class Greeter:                       # too much
    def __init__(self, name): self.name = name
    def greet(self): return f"Hello, {self.name}"

def greet(name):                     # enough
    return f"Hello, {name}"

print(Greeter("Asha").greet() == greet("Asha"))
```

```text
True
```

For pure data without behaviour, take a dataclass.

## Real-world use: a client that remembers

Classes are at their best when something has to be kept between the calls: a connection, a key, a counter. Here is the skeleton of a client for a language model. It counts what it has used:

```python
class ChatClient:
    def __init__(self, send, budget):
        self._send = send            # the function that does the real work
        self.budget = budget
        self.used = 0
        self.history = []

    def ask(self, question):
        if self.used >= self.budget:
            raise RuntimeError("the token budget is used up")
        self.history.append(("user", question))
        text, tokens = self._send(self.history)
        self.used += tokens
        self.history.append(("assistant", text))
        return text

def fake_model(history):
    return f"answer {len(history) // 2 + 1}", 40

chat = ChatClient(fake_model, budget=70)
print(chat.ask("Hi"), chat.ask("And now?"), chat.used)
try:
    chat.ask("One more")
except RuntimeError as e:
    print(e)
```

```text
answer 1 answer 2 80
the token budget is used up
```

With loose functions, you would have to pass the history, the counter and the budget around in every call. And because `send` comes from outside, you can test everything without a real model.

## Common mistakes

- Forgetting `self` in a method definition: `TypeError: deposit() takes 1 positional argument but 2 were given`.
- Writing `balance += amount` instead of `self.balance += amount`.
- A mutable class attribute (`items = []` in the class body) is shared by every object. Create it in `__init__`.
- Calling `BankAccount.deposit(50)` on the class instead of an object.

## Exercises

1. Write a `Rectangle` class with `area()` and `perimeter()` methods.
2. Add a `withdraw` method to `BankAccount` that refuses to go below zero.
3. Write a `Student` class that stores marks and has an `average()` method.
4. Count how many objects of a class have been created using a class attribute.

<details><summary>Solution to exercise 1</summary>

```python
class Rectangle:
    def __init__(self, w, h):
        self.w, self.h = w, h

    def area(self):
        return self.w * self.h

    def perimeter(self):
        return 2 * (self.w + self.h)

r = Rectangle(3, 4)
print(r.area(), r.perimeter())
```

```text
12 14
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
class BankAccount:
    def __init__(self, balance=0):
        self.balance = balance

    def withdraw(self, amount):
        if amount <= 0:
            raise ValueError("the amount must be positive")
        if amount > self.balance:
            raise ValueError(f"only {self.balance} available")
        self.balance -= amount

a = BankAccount(100)
a.withdraw(30)
print(a.balance)
try:
    a.withdraw(500)
except ValueError as e:
    print(e, "- balance still", a.balance)
```

```text
70
only 70 available - balance still 70
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
class Student:
    def __init__(self, name):
        self.name, self.marks = name, []

    def add_mark(self, m):
        self.marks.append(m)

    def average(self):
        return sum(self.marks) / len(self.marks) if self.marks else None

s = Student("Asha")
print(s.average())
s.add_mark(80); s.add_mark(91)
print(s.average())
```

```text
None
85.5
```

`None` for "no marks yet" is more honest than 0.

</details>

<details><summary>Solution to exercise 4</summary>

```python
class Robot:
    count = 0

    def __init__(self):
        Robot.count += 1

Robot(); Robot()
print(Robot.count)
```

```text
2
```

Write `Robot.count`, not `self.count += 1`. The second would create a new attribute on this one object and leave the shared one unchanged.

</details>

```questions
[B] What is the difference between a class and an object?
The class is the plan, the object is a thing built from it. Each object has its own data, and all share the methods.
[B] What does __init__ do?
It runs right after an object was created and sets its first values. It must not return anything.
[B] What does an underscore at the beginning of a name mean?
"Internal, please do not use from outside." It is a convention, and Python does not enforce it.
[I] Why is a list as a class attribute dangerous?
It exists only once and is shared by all objects. Changing it through one object changes it for all.
[I] What happens in obj.x when both the object and the class have an x?
Python looks in the object first and then in the class and its parents. So the attribute of the object hides that of the class.
[I] What is the difference between an instance method, a class method and a static method?
An instance method gets the object, a class method gets the class, and a static method gets neither of the two. Class methods are often used as alternative constructors.
[I] What is self?
The object the method was called on. Python passes it automatically as the first argument, so `obj.method(x)` becomes `Class.method(obj, x)`. The name `self` is a convention, not a keyword.
[I] What is the difference between a class attribute and an instance attribute?
A class attribute is defined in the class body and shared by all objects. An instance attribute is set on `self` (usually in `__init__`) and belongs to one object. Assigning through an object creates an instance attribute that hides the class one.
```

```quiz
[
  {"q": "Which method runs when an object is created?", "options": ["__new__ only", "__init__", "__create__"], "answer": 1, "why": "__init__ initialises the new object."},
  {"q": "What does a @classmethod receive as its first argument?", "options": ["self", "The class (cls)", "Nothing"], "answer": 1, "why": "Class methods get the class, which makes them good alternative constructors."},
  {"q": "After b = a, where a is an object, b.x = 5 changes...", "options": ["Only b", "Both a.x and b.x", "Nothing"], "answer": 1, "why": "Both names refer to the same object."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| Blueprint | `class` | `struct` type |
| Behaviour | Methods with `self` | Methods with a receiver |
| Change the object | Always possible through `self` | Needs a pointer receiver |
| Static / class methods | `@staticmethod`, `@classmethod` | Package-level functions |
| Printing | `__str__` | `String() string` method |
:::
