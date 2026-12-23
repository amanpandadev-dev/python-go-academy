Reusing code between types can be done in two ways. **Inheritance** says "a Dog *is an* Animal" and passes behaviour down from a parent class. **Composition** says "a Car *has an* Engine" and builds a type out of other types. Most modern advice is to prefer composition, and Go supports only composition.

## The problem it solves

Email, SMS and app message: all three have a receiver, and all three write a line into the log. Only the sending is different. Copying the common part three times is no solution. Python offers two ways out, and the more famous one is not always the better one.

**An analogy.** **Inheritance** is like a family. A child gets everything from its parents, the good and the bad, and cannot choose. **Composition** is like a toolbox. You take out what you need, and can exchange a tool tomorrow. Before you use inheritance, say this sentence aloud: "A ... *is a* ...". A dog is an animal: good. A car is an engine: no, a car *has* an engine.

## Inheritance

A subclass gets every attribute and method of its parent and can **override** any of them. `super()` calls the parent's version.

```python
class Animal:
    def __init__(self, name):
        self.name = name

    def speak(self):
        return "..."

    def describe(self):
        return f"{self.name} says {self.speak()}"

class Dog(Animal):
    def __init__(self, name, breed):
        super().__init__(name)          # let the parent set name
        self.breed = breed

    def speak(self):                    # override
        return "Woof"

class Cat(Animal):
    def speak(self):
        return "Meow"

for pet in [Dog("Max", "Lab"), Cat("Tom")]:
    print(pet.describe())
print(isinstance(Dog("a", "b"), Animal), issubclass(Cat, Animal))
```

`describe` lives only in `Animal`, but it calls the subclass's `speak`. That is the power of overriding.

## Multiple inheritance and the MRO

A class can have several parents. Python searches them in the **method resolution order** (MRO), which you can print with `Class.__mro__`.

```python
class Flyer:
    def move(self):
        return "fly"

class Swimmer:
    def move(self):
        return "swim"

    def dive(self):
        return "dive"

class Duck(Flyer, Swimmer):
    pass

d = Duck()
print(d.move(), d.dive())                  # fly dive: Flyer comes first
print([c.__name__ for c in Duck.__mro__])  # ['Duck', 'Flyer', 'Swimmer', 'object']
```

Small "mixin" classes that add one ability are the safest use of multiple inheritance.

## Composition

Give an object other objects as attributes, and **delegate** work to them. Swapping a part is easy, and there is no fragile class hierarchy.

```python
class Engine:
    def __init__(self, hp):
        self.hp = hp

    def start(self):
        return f"{self.hp}hp engine started"

class Car:
    def __init__(self, model, engine):
        self.model = model
        self.engine = engine           # Car HAS AN Engine

    def start(self):
        return f"{self.model}: {self.engine.start()}"

print(Car("Swift", Engine(90)).start())
print(Car("Racer", Engine(400)).start())
```

## When to use which

- Use **inheritance** for a true "is a" relationship with shared behaviour, and keep hierarchies shallow (one or two levels).
- Use **composition** for "has a" relationships and whenever you want to swap behaviour at runtime.
- If you are only inheriting to reuse one helper method, compose instead.

## What a child gets, and what it changes

```python
class Message:
    def __init__(self, to):
        self.to = to

    def send(self, text):                      # the common procedure
        if not text:
            return "nothing to send"
        self._deliver(text)
        return f"sent to {self.to}"

    def _deliver(self, text):                  # the gap that children fill in
        raise NotImplementedError

class Sms(Message):
    def _deliver(self, text):
        print(f"  sms: {text[:20]}")

class Mail(Message):
    def __init__(self, to, subject):
        super().__init__(to)                   # let the parent do its part
        self.subject = subject

    def _deliver(self, text):
        print(f"  mail [{self.subject}]: {text}")

for m in [Sms("98765"), Mail("asha@example.com", "Order")]:
    print(m.send("Your order has been shipped"))
print(Sms("1").send(""))
```

```text
  sms: Your order has been
sent to 98765
  mail [Order]: Your order has been shipped
sent to asha@example.com
nothing to send
```

The parent class fixes the *order of events*, and the children fill in the gaps. This pattern is called **template method**, and it is one of the best reasons for inheritance. If a child has its own `__init__` and forgets `super().__init__`, `self.to` is missing later, with an error in a completely different place.

## When the family tree breaks

Requirements never stay in a tree. Here is a class for each combination:

```text
Report
  PdfReport            ExcelReport
  EncryptedPdfReport   EncryptedExcelReport
  MailedEncryptedPdfReport  ...
```

With 3 formats, 2 kinds of encryption and 3 ways of sending, that is 18 classes. With composition, there are 3 + 2 + 3 parts that can be combined freely:

```python
class Report:
    def __init__(self, render, protect, send):
        self.render, self.protect, self.send = render, protect, send

    def run(self, data):
        return self.send(self.protect(self.render(data)))

as_text = lambda rows: "\n".join(map(str, rows))
as_csv = lambda rows: "\n".join(",".join(map(str, r)) for r in rows)
plain = lambda text: text
locked = lambda text: f"<encrypted {len(text)} characters>"
to_screen = lambda text: f"[screen] {text!r}"

rows = [(1, "tea"), (2, "rice")]
print(Report(as_csv, plain, to_screen).run(rows))
print(Report(as_text, locked, to_screen).run(rows))
```

```text
[screen] '1,tea\n2,rice'
[screen] '<encrypted 22 characters>'
```

A new format is a new function, and nothing else changes. The parts here are functions. If they need a memory of their own, take objects.

## A child must be able to stand in for its parent

This rule has the difficult name **Liskov substitution principle**, and a simple content: wherever the parent works, the child must work too.

```python
class Bird:
    def fly(self): return "up in the air"

class Penguin(Bird):
    def fly(self): raise RuntimeError("I cannot fly")

def start(birds):
    return [b.fly() for b in birds]

try:
    start([Bird(), Penguin()])
except RuntimeError as e:
    print("crash:", e)
```

```text
crash: I cannot fly
```

If a child has to switch something *off*, the family tree is wrong. The same happens if you derive `Stack` from `list`. Then your stack also has `insert(0, x)`, and anybody can put a plate at the bottom.

## Several parents

Python allows more than one parent. The order in which it searches is the **MRO**, and you can print it. The useful case is a **mixin**: a small class that adds exactly one ability and has no state of its own.

```python
import json

class JsonMixin:
    def to_json(self):
        return json.dumps(vars(self), sort_keys=True)

class Point:
    def __init__(self, x, y):
        self.x, self.y = x, y

class SavedPoint(JsonMixin, Point):
    pass

print(SavedPoint(1, 2).to_json())
print([c.__name__ for c in SavedPoint.__mro__])
```

```text
{"x": 1, "y": 2}
['SavedPoint', 'JsonMixin', 'Point', 'object']
```

## Real-world use: extend something by a layer

You want to count how often a model is called, without touching its class. A **wrapper** *has* the original, does its own work, and passes everything else on:

```python
class Model:
    def ask(self, q): return q.upper()

class Counting:
    def __init__(self, inner):
        self.inner, self.calls = inner, 0

    def ask(self, q):
        self.calls += 1
        return self.inner.ask(q)

class Cached:
    def __init__(self, inner):
        self.inner, self._answers = inner, {}

    def ask(self, q):
        if q not in self._answers:
            self._answers[q] = self.inner.ask(q)
        return self._answers[q]

counter = Counting(Model())
model = Cached(counter)
print(model.ask("hi"), model.ask("hi"), model.ask("bye"), "| real calls:", counter.calls)
```

```text
HI HI BYE | real calls: 2
```

The layers can be combined in any order. If you exchange them, you count the questions instead of the real calls. In a family tree, you would need a new class for each of these variants.

## Common mistakes

- Forgetting `super().__init__(...)`, so parent attributes are missing.
- Deep hierarchies (five levels of subclasses) that nobody can follow.
- Inheriting from built-ins such as `dict` and expecting every method to call your overrides; `collections.UserDict` is designed for that.

## Exercises

1. Build `Shape` with subclasses `Circle` and `Square` that override `area()`.
2. Make an `Employee` class and a `Manager` subclass that adds a list of reports.
3. Rewrite a `Logger` that inherits from `File` as a `Logger` that *has* a file.

<details><summary>Solution to exercise 1</summary>

```python
import math

class Shape:
    def area(self):
        raise NotImplementedError

class Circle(Shape):
    def __init__(self, r): self.r = r
    def area(self): return math.pi * self.r ** 2

class Square(Shape):
    def __init__(self, s): self.s = s
    def area(self): return self.s ** 2

for s in [Circle(1), Square(3)]:
    print(type(s).__name__, round(s.area(), 2))
```

```text
Circle 3.14
Square 9
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
class Employee:
    def __init__(self, name):
        self.name = name

class Manager(Employee):
    def __init__(self, name, reports=()):
        super().__init__(name)
        self.reports = list(reports)

    def team(self):
        return f"{self.name} leads " + ", ".join(e.name for e in self.reports)

print(Manager("Asha", [Employee("Ravi"), Employee("Sam")]).team())
```

```text
Asha leads Ravi, Sam
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
import io

class Logger:
    def __init__(self, file):
        self._file = file                    # has a file, is not a file

    def info(self, text):
        self._file.write(f"INFO {text}\n")

out = io.StringIO()                          # behaves like a file, but lives in memory
Logger(out).info("started")
print(repr(out.getvalue()))
```

```text
'INFO started\n'
```

Now the logger works with anything that has a `write`, and offers only `info`. Nobody can call `logger.truncate()` by accident.

</details>

```questions
[B] What does super() do?
It gives access to the methods of the parent class, most often to run its `__init__` as well.
[B] What is overriding?
A child class defines a method with the same name as its parent, and so replaces it for its own objects.
[I] What is the difference between "is a" and "has a"?
"Is a" describes inheritance, a dog is an animal. "Has a" describes composition, a car has an engine.
[I] What is the Liskov substitution principle?
An object of a child class must work everywhere where the parent class is expected, without surprises.
[I] What is a mixin?
A small class without a state of its own that adds one ability to others by multiple inheritance.
[I] What happens if a child class does not call super().__init__()?
The initialisation of the parent does not run, and its attributes are missing. The error appears later, when a method uses them.
[I] What is the MRO?
The method resolution order: the list of classes Python searches, in order, to find an attribute. It uses the C3 linearisation algorithm so that each class appears before its parents and the order of base classes is respected.
[I] Why "prefer composition over inheritance"?
Inheritance couples a subclass tightly to its parent's internals, so changes to the parent can break subclasses. Composition connects objects through small interfaces, which keeps them independent and easy to swap or test.
[A] How does Python decide which method to call with several parents?
It follows the method resolution order, calculated with the C3 algorithm. Children come before parents, and the order in which the parents are listed is kept. `super()` means the next class in this order, not always the direct parent.
```

```quiz
[
  {"q": "What does super().__init__(name) do in a subclass?", "options": ["Creates a new parent object", "Runs the parent's __init__ on this object", "Deletes the parent"], "answer": 1, "why": "It lets the parent initialise its part of the object."},
  {"q": "class Duck(Flyer, Swimmer): both parents define move(). Which runs?", "options": ["Flyer's", "Swimmer's", "An error"], "answer": 0, "why": "The MRO searches Flyer before Swimmer."},
  {"q": "Car has an Engine attribute. That is...", "options": ["Inheritance", "Composition", "Polymorphism"], "answer": 1, "why": "A has-a relationship built from parts is composition."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| Inheritance | `class Dog(Animal)` | None |
| Reuse by parts | Attributes holding objects | Named fields or embedding |
| Call the parent | `super().method()` | `d.Animal.Method()` |
| Polymorphism | Overriding, duck typing | Interfaces |
:::
