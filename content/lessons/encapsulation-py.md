Encapsulation means hiding an object's internal details and exposing a small, safe set of operations. Callers deposit money through `deposit()` instead of setting `balance` directly, so the object can always enforce its rules.

## The problem it solves

You write a class, and others use it. Tomorrow you want to store the prices in another form. If other people's code reaches directly into your lists, it breaks. If it only used your methods, nobody notices anything. **Encapsulation** means deciding what others may rely on, so that you can change the rest at any time.

**An analogy.** In a restaurant, there is a menu and a kitchen. Guests order from the menu. The cook can buy a new stove, and no guest has to learn anything. If guests took things directly from the pots, you could never move a pot again.

Python does not lock the kitchen. It hangs up a sign: "staff only". The sign is a single underscore, and well-behaved programmers respect it.

## Python trusts you: conventions, not locks

Python has no `private` keyword. A single leading underscore means "internal, do not touch". Two leading underscores trigger **name mangling**, which renames the attribute to `_ClassName__attr` so subclasses do not clash with it by accident.

```python
class Account:
    def __init__(self, owner, balance):
        self.owner = owner          # public
        self._balance = balance     # internal by convention
        self.__pin = "1234"         # name-mangled to _Account__pin

    def deposit(self, amount):
        if amount <= 0:
            raise ValueError("amount must be positive")
        self._balance += amount

acc = Account("Riya", 100)
acc.deposit(50)
print(acc._balance)                 # works, but you were warned
print(hasattr(acc, "__pin"), hasattr(acc, "_Account__pin"))   # False True
```

## Properties: attributes with rules

`@property` makes a method look like an attribute, so you can add validation later without changing how callers use the class.

```python
class Temperature:
    def __init__(self, celsius):
        self.celsius = celsius            # goes through the setter below

    @property
    def celsius(self):
        return self._celsius

    @celsius.setter
    def celsius(self, value):
        if value < -273.15:
            raise ValueError("below absolute zero")
        self._celsius = value

    @property
    def fahrenheit(self):                 # read-only computed attribute
        return self._celsius * 9 / 5 + 32

t = Temperature(25)
t.celsius = 30
print(t.celsius, t.fahrenheit)
try:
    t.celsius = -300
except ValueError as e:
    print("Rejected:", e)
```

## Begin simple, change later

In many languages, you write a getter and a setter for every field, just in case. In Python, you begin with a normal attribute. If a rule is needed later, you turn it into a **property**, and *nobody has to change their code*:

```python
class Product:                         # version 1
    def __init__(self, price):
        self.price = price

class Product:                         # version 2, with a rule
    def __init__(self, price):
        self.price = price             # already goes through the setter

    @property
    def price(self):
        return self._price

    @price.setter
    def price(self, value):
        if value < 0:
            raise ValueError("a price cannot be negative")
        self._price = value

p = Product(20)
p.price = 25                           # looks the same in both versions
print(p.price)
try:
    p.price = -1
except ValueError as e:
    print(e, "- still", p.price)
```

```text
25
a price cannot be negative - still 25
```

The value is stored in `_price`, with an underscore. If you wrote `self.price = value` in the setter, it would call itself until Python stops it.

## Calculated instead of stored

A second value that can be calculated from the first should not be stored. Otherwise the two will contradict each other one day:

```python
class Order:
    def __init__(self):
        self._items = []

    def add(self, name, price):
        self._items.append((name, price))

    @property
    def total(self):
        return sum(price for _, price in self._items)

    @property
    def items(self):
        return tuple(self._items)      # a copy that cannot be changed

o = Order()
o.add("tea", 20)
o.add("rice", 60)
print(o.total, o.items)
o.total = 0
```
```text
80 (('tea', 20), ('rice', 60))
AttributeError: property 'total' of 'Order' object has no setter
```

Without a setter, a property is read-only. And `items` returns a tuple. If it returned the list itself, everybody could empty it from outside, and all your rules would be useless.

A property should feel like an attribute: fast, and without side effects. If it needs a second or asks the network, make it a method. The brackets then tell the reader: "something is happening here".

## Methods with a meaning

A setter for every field is encapsulation only on paper. Compare what the outside can do wrong:

```python
class Parcel:
    def __init__(self):
        self._status = "open"

    @property
    def status(self):
        return self._status

    def pay(self):
        if self._status != "open":
            raise RuntimeError(f"cannot pay a parcel that is {self._status}")
        self._status = "paid"

    def ship(self):
        if self._status != "paid":
            raise RuntimeError("not paid yet")
        self._status = "shipped"

p = Parcel()
try:
    p.ship()
except RuntimeError as e:
    print(e)
p.pay(); p.ship()
print(p.status)
```

```text
not paid yet
shipped
```

With `p.status = "shipped"`, anybody could skip the payment. With `pay` and `ship`, only the allowed steps exist. Name methods after *what happens*, not after the field.

## What two underscores do

```python
class Base:
    def __init__(self):
        self.__secret = 1

b = Base()
print([name for name in vars(b)])
print(b._Base__secret)
```

```text
['_Base__secret']
1
```

Python puts the name of the class in front. This is called **name mangling**. It prevents a *subclass* from using the same name by accident. It is not a protection against anybody who wants to look. One underscore is enough nearly always.

## Real-world use: keys that do not end up in the log

```python
class ApiKey:
    def __init__(self, value):
        self._value = value

    def reveal(self):
        return self._value

    def __repr__(self):
        return f"ApiKey('{self._value[:3]}...')"

config = {"model": "small", "key": ApiKey("sk-1234567890")}
print(config)
print(f"starting with {config['key']}")
```

```text
{'model': 'small', 'key': ApiKey('sk-...')}
starting with ApiKey('sk-...')
```

No matter who prints the settings carelessly, the key does not appear in full. Pydantic offers the same as `SecretStr`. To get the real value, you must call `reveal()`, which stands out in every review.

## Common mistakes

- Using `__double_underscore` for everything. A single underscore is the normal "private" marker.
- Writing Java-style `get_x()`/`set_x()` methods. Start with a plain attribute and switch to `@property` when you need rules.
- Returning an internal list directly lets callers change it. Return a copy or a tuple.

## Exercises

1. Give `Account` a read-only `balance` property and a `withdraw` method that refuses to overdraw.
2. Write a `Person` class whose `age` property rejects negative numbers.
3. Return a tuple copy of an internal list from a `items` property.

<details><summary>Solution to exercise 1</summary>

```python
class Account:
    def __init__(self, balance=0):
        self._balance = balance

    @property
    def balance(self):
        return self._balance

    def withdraw(self, amount):
        if not 0 < amount <= self._balance:
            raise ValueError(f"cannot withdraw {amount} of {self._balance}")
        self._balance -= amount

a = Account(100)
a.withdraw(40)
print(a.balance)
try:
    a.balance = 10**6
except AttributeError:
    print("balance cannot be set")
```

```text
60
balance cannot be set
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
class Person:
    def __init__(self, age):
        self.age = age

    @property
    def age(self):
        return self._age

    @age.setter
    def age(self, value):
        if value < 0:
            raise ValueError("age cannot be negative")
        self._age = value

p = Person(20)
p.age += 1
print(p.age)
```

```text
21
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
class Basket:
    def __init__(self):
        self._items = []

    def add(self, x):
        self._items.append(x)

    @property
    def items(self):
        return tuple(self._items)

b = Basket()
b.add("tea")
seen = b.items
b.add("rice")
print(seen, b.items)
```

```text
('tea',) ('tea', 'rice')
```

`seen` is a snapshot. It does not change when the basket grows.

</details>

```questions
[B] What does @property do?
It turns a method into something that is read like an attribute, without brackets.
[B] What is the difference between _x and __x?
One underscore is a sign for "internal". Two make Python change the name internally, so that subclasses do not overwrite it by accident.
[I] Why does Python not need getters and setters from the beginning?
A normal attribute can be turned into a property later, without changing the code that uses it.
[I] What happens if a setter assigns to self.price inside price.setter?
It calls itself endlessly and ends in a `RecursionError`. Store the value under another name, usually `_price`.
[I] When should something be a method and not a property?
When it takes long, can fail, changes something or needs arguments. A property should behave like a simple attribute.
[I] Why return a copy of an internal list?
Otherwise the caller holds the original and can change it, past all the rules of the class.
[I] Does Python have private attributes?
Not enforced ones. `_name` is a convention for internal use, and `__name` is name-mangled to `_Class__name` to avoid accidental clashes in subclasses. Anyone can still reach either one.
[A] What does __slots__ do?
It fixes the allowed attributes and removes the dictionary of each object. This saves memory with millions of objects, and typing mistakes in names raise an error.
```

```quiz
[
  {"q": "What does a single leading underscore, _balance, mean?", "options": ["The attribute is truly private", "Internal by convention", "It is a constant"], "answer": 1, "why": "Python does not enforce it; it signals intent."},
  {"q": "What does @property let you do?", "options": ["Make a method look like an attribute", "Make a class abstract", "Create a static method"], "answer": 0, "why": "Callers write obj.x while your getter runs."},
  {"q": "What is self.__pin renamed to inside class Account?", "options": ["__pin", "_Account__pin", "Account.pin"], "answer": 1, "why": "Name mangling adds _ClassName in front."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| Private marker | `_name` (convention) | lowercase name (enforced per package) |
| Privacy unit | Class (by convention) | Package |
| Computed attribute | `@property` | A method: `Balance()` |
| Hide whole modules | `_module.py` convention | `internal/` folder |
:::
