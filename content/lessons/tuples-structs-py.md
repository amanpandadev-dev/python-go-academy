Often you need to keep a few related values together: a point's x and y, or a student's name, age and marks.

## The problem it solves

Some things belong together: the two coordinates of a point, or the name, age and city of a customer. If you keep them in separate lists, they get out of step after the first sorting. If you put them into one list, `customer[2]` appears in the code, and nobody knows what that is.

Python has two answers. A **tuple** is a small, fixed group of values. A **dataclass** is a group whose parts have *names*.

**An analogy.** A tuple is like a printed address on a parcel: street, city, country, in a fixed order, and glued on. You read it, but you do not change it. A dataclass is like a form: each field has a label, and you can fill it in with a pencil.

## Tuples

A tuple is an ordered group of values that cannot change. Use it for a fixed group of values, such as a function returning two results or a dictionary key made of several parts.

```python
point = (3, 4)
x, y = point                 # unpacking
single = (5,)                # the comma makes it a tuple
print(point[0], x, y, len(point), single)

record = ("Asha", 21, "Pune")
name, *rest = record         # name = "Asha", rest = [21, "Pune"]
print(name, rest)

locations = {(0, 0): "home"} # tuples can be dict keys; lists cannot
print(locations[(0, 0)])
```

## Named tuples and dataclasses

When the fields deserve names, use `namedtuple` for a read-only record or `@dataclass` for a record you change. `@dataclass` writes `__init__`, a readable printout and `==` for you; add `frozen=True` to make it immutable.

```python
from collections import namedtuple
from dataclasses import dataclass, field

Point = namedtuple("Point", ["x", "y"])
p = Point(3, 4)
print(p.x, p.y, p)

@dataclass
class Student:
    name: str
    age: int
    city: str = ""
    marks: list = field(default_factory=list)   # safe default for a list

s = Student("Asha", 21)
s.city = "Pune"
s.marks.extend([88, 92])
print(s)
```

## Copying: names refer to the same object

Assigning an object to a second name does not copy it. Both names refer to one object, so a change through either is visible through both. Use `copy.copy` or `dataclasses.replace` when you need a separate copy.

```python
from dataclasses import dataclass

@dataclass
class Point:
    x: int
    y: int

a = Point(1, 2)
b = a              # b and a are the SAME object
b.x = 99
print(a.x)         # 99
```

## Comparing

Tuples compare item by item, which makes them handy sort keys.

```python
print((1, 2) == (1, 2), (1, 2) < (1, 3))   # tuples compare item by item
```

## Choosing a tool

| Need | Use |
| --- | --- |
| Return two or three values | A tuple |
| Fixed record, read only | `namedtuple` or `@dataclass(frozen=True)` |
| Record you change | `@dataclass` |
| Dictionary key from several values | A tuple |

## A tuple is a promise

"This will not change." Python can rely on that, and so can the reader:

```python
point = (3, 5)
x, y = point                     # unpacking
print(x + y)

first, *middle, last = [1, 2, 3, 4, 5]
print(first, middle, last)

one = (5,)                       # the comma makes the tuple, not the brackets
print(type(one), type((5)))

point[0] = 9
```
```text
8
1 [2, 3, 4] 5
<class 'tuple'> <class 'int'>
TypeError: 'tuple' object does not support item assignment
```

The promise covers only the tuple itself. If there is a list *inside* it, that list can still be changed: `t = ([1], 2); t[0].append(3)` works.

## Return several values

A function that returns two or three things returns a tuple. The caller unpacks it immediately:

```python
def split_name(full):
    first, _, last = full.strip().partition(" ")
    return first, last

first, last = split_name("Asha Rao")
print(last, first, sep=", ")
```

```text
Rao, Asha
```

From four values on, it becomes hard to remember which is which. Then give them names:

```python
from dataclasses import dataclass

@dataclass
class Result:
    passed: int
    failed: int
    skipped: int = 0

    @property
    def total(self) -> int:
        return self.passed + self.failed + self.skipped

r = Result(passed=8, failed=1)
print(r, r.total, r == Result(8, 1))
```

```text
Result(passed=8, failed=1, skipped=0) 9 True
```

You wrote three lines, and got the constructor, the readable output and the comparison for free. `r.failed` says what it is, and a typing mistake such as `r.faild` is an error at once. With a dictionary you would find out much later.

## Lists as default values

```python
from dataclasses import dataclass, field

@dataclass
class Order:
    customer: str
    items: list[str] = field(default_factory=list)   # a new list for each order

a, b = Order("Asha"), Order("Ravi")
a.items.append("tea")
print(a.items, b.items)
```

```text
['tea'] []
```

If you wrote `items: list = []`, all orders would share one list. Dataclasses even refuse this with an error message. `default_factory` calls the function again for every new object.

## Unchangeable, and therefore usable as a key

```python
from dataclasses import dataclass, replace

@dataclass(frozen=True)
class Trip:
    start: str
    end: str

km = {Trip("Pune", "Mumbai"): 150}
print(km[Trip("Pune", "Mumbai")])
t = Trip("Pune", "Mumbai")
print(replace(t, end="Goa"))         # a changed copy, the original stays
```

```text
150
Trip(start='Pune', end='Goa')
```

`frozen=True` makes an object that behaves like a tuple with names. When you are unsure, begin with frozen. Data that never changes can be passed around without fear.

## Which one should I take?

| You have | Take |
| --- | --- |
| Two or three values, used at once | tuple |
| A fixed record with named fields | dataclass |
| Data whose keys are only known at runtime | dict |
| Data from outside that must be checked | Pydantic model |

## Real-world use: settings for a model

```python
from dataclasses import dataclass, asdict

@dataclass(frozen=True)
class RunConfig:
    model: str
    temperature: float = 0.0
    max_tokens: int = 500

    def __post_init__(self):
        if not 0 <= self.temperature <= 2:
            raise ValueError(f"temperature {self.temperature} is not between 0 and 2")

cfg = RunConfig("small-model", temperature=0.2)
print(asdict(cfg))                    # ready for JSON or an experiment log
try:
    RunConfig("small-model", temperature=20)
except ValueError as e:
    print("refused:", e)
```

```text
{'model': 'small-model', 'temperature': 0.2, 'max_tokens': 500}
refused: temperature 20 is not between 0 and 2
```

`__post_init__` runs right after the object has been created. So a wrong setting is noticed in the first second, and not after an hour of calculation. Dataclasses do *not* check types by themselves. For data from outside, use Pydantic, which you will meet in the part about services.

## Common mistakes

- `(5)` is just the number 5. A one-item tuple needs a comma: `(5,)`.
- Trying to change a tuple item raises `TypeError`.
- A dataclass field with a list default must use `field(default_factory=list)`.

## Exercises

1. Return the minimum, maximum and average of a list as a tuple.
2. Create a `Book` dataclass with title, author and year. Sort a list of books by year.
3. Store distances between city pairs in a dict keyed by a tuple.

<details><summary>Solution to exercise 1</summary>

```python
def stats(nums):
    if not nums:
        raise ValueError("no numbers")
    return min(nums), max(nums), sum(nums) / len(nums)

low, high, avg = stats([4, 9, 2])
print(low, high, avg)
```

```text
2 9 5.0
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
from dataclasses import dataclass
from operator import attrgetter

@dataclass
class Book:
    title: str
    author: str
    year: int

books = [Book("C", "Z", 2020), Book("A", "X", 1999), Book("B", "Y", 2011)]
for b in sorted(books, key=attrgetter("year")):
    print(b)
```

```text
Book(title='A', author='X', year=1999)
Book(title='B', author='Y', year=2011)
Book(title='C', author='Z', year=2020)
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
km = {("Pune", "Mumbai"): 150, ("Delhi", "Agra"): 230}

def distance(a, b):
    return km.get((a, b), km.get((b, a)))    # the way back is as long

print(distance("Mumbai", "Pune"), distance("Pune", "Agra"))
```

```text
150 None
```

</details>

```questions
[B] How do you write a tuple with one element?
With a comma: `(5,)`. Without it, `(5)` is just the number 5.
[B] What is unpacking?
Assigning the parts of a tuple or list to several names in one line: `x, y = point`. It also works in loops: `for name, age in people`.
[B] Why can a tuple be a dictionary key but a list cannot?
Dictionary keys must be hashable, and a hash must never change. Tuples are immutable (as long as their items are), so their hash is stable. Lists can change, so Python refuses to hash them.
[B] Tuple or list: when do you use which?
A tuple for a fixed-size record whose positions mean different things (x, y). A list for a variable-length collection of similar items. Tuples are also slightly smaller and faster.
[I] What does @dataclass generate?
`__init__`, `__repr__` and `__eq__` from the listed fields. With options you also get ordering, immutability and slots.
[I] Why does a dataclass need field(default_factory=list)?
A normal default would be created once and shared by all objects. The factory creates a new list for each one.
[I] What does frozen=True change?
Fields cannot be assigned after creation, and the object can be used as a dictionary key, as long as its fields are hashable.
[A] What is the difference between a dataclass and a Pydantic model?
A dataclass only stores and does not check types at runtime. Pydantic validates and converts the input, and gives detailed errors, which costs some time per object.
```

```quiz
[
  {"q": "What is type((5,)) in Python?", "options": ["int", "tuple", "list"], "answer": 1, "why": "The trailing comma makes a one-item tuple."},
  {"q": "What does @dataclass generate for you?", "options": ["A database table", "__init__, __repr__ and __eq__", "A Go struct"], "answer": 1, "why": "dataclass writes the constructor, the printable form and equality from the field list."},
  {"q": "Which statement makes an immutable dataclass?", "options": ["@dataclass(frozen=True)", "@dataclass(const=True)", "@tuple"], "answer": 0, "why": "frozen=True blocks attribute assignment after creation."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| Group values | Tuple, namedtuple, dataclass | Struct |
| Assign `b = a` | Same object | Full copy |
| Share one record | Default | Pointer `&a` |
| Several return values | Return a tuple | Multiple returns |
:::
