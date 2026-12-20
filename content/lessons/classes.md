Object-oriented programming (OOP) bundles **data** and the **behaviour** that works on it into one unit. A bank account has a balance (data) and can take deposits (behaviour). Modelling the world this way keeps related code together and hides details behind a simple interface.

::: python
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

## Common mistakes

- Forgetting `self` in a method definition: `TypeError: deposit() takes 1 positional argument but 2 were given`.
- Writing `balance += amount` instead of `self.balance += amount`.
- A mutable class attribute (`items = []` in the class body) is shared by every object. Create it in `__init__`.
- Calling `BankAccount.deposit(50)` on the class instead of an object.

## Practice

1. Write a `Rectangle` class with `area()` and `perimeter()` methods.
2. Add a `withdraw` method to `BankAccount` that refuses to go below zero.
3. Write a `Student` class that stores marks and has an `average()` method.
4. Count how many objects of a class have been created using a class attribute.

## Interview questions

<details><summary>What is self?</summary>

The object the method was called on. Python passes it automatically as the first argument, so `obj.method(x)` becomes `Class.method(obj, x)`. The name `self` is a convention, not a keyword.
</details>

<details><summary>What is the difference between a class attribute and an instance attribute?</summary>

A class attribute is defined in the class body and shared by all objects. An instance attribute is set on `self` (usually in `__init__`) and belongs to one object. Assigning through an object creates an instance attribute that hides the class one.
</details>

```quiz-python
[
  {"q": "Which method runs when an object is created?", "options": ["__new__ only", "__init__", "__create__"], "answer": 1, "why": "__init__ initialises the new object."},
  {"q": "What does a @classmethod receive as its first argument?", "options": ["self", "The class (cls)", "Nothing"], "answer": 1, "why": "Class methods get the class, which makes them good alternative constructors."},
  {"q": "After b = a, where a is an object, b.x = 5 changes...", "options": ["Only b", "Both a.x and b.x", "Nothing"], "answer": 1, "why": "Both names refer to the same object."}
]
```
:::

::: go
## Structs plus methods

Go has no classes. You define a **struct** for the data and attach **methods** to it. A method is a function with a **receiver** written before its name.

```go
package main

import "fmt"

type BankAccount struct {
    Owner   string
    Balance int
}

// Deposit has a pointer receiver because it changes the account.
func (a *BankAccount) Deposit(amount int) error {
    if amount <= 0 {
        return fmt.Errorf("amount must be positive")
    }
    a.Balance += amount
    return nil
}

// String has a value receiver because it only reads.
func (a BankAccount) String() string {
    return fmt.Sprintf("%s: ₹%d", a.Owner, a.Balance)
}

func main() {
    acc := &BankAccount{Owner: "Riya", Balance: 100}
    acc.Deposit(50)
    other := BankAccount{Owner: "Om"}
    fmt.Println(acc, "|", other) // Println uses the String method
}
```

## Value or pointer receiver?

| Use a pointer receiver `(a *T)` when... | A value receiver `(a T)` is fine when... |
| --- | --- |
| The method changes the struct | The method only reads |
| The struct is large (avoid copying) | The struct is small, like a point |
| Other methods on the type use pointers (be consistent) | The type is used as an immutable value |

Go converts for you: calling `acc.Deposit(50)` on an addressable value automatically uses `&acc`.

```go
package main

import "fmt"

type Counter struct{ n int }

func (c Counter) IncValue()    { c.n++ } // changes a copy: no effect
func (c *Counter) IncPointer() { c.n++ } // changes the real counter

func main() {
    var c Counter
    c.IncValue()
    c.IncPointer()
    fmt.Println(c.n) // 1
}
```

## No static methods

Functions at package level do the job of static and class methods. By convention, a function named `NewT` builds a `T` (see Constructors).

```go
package main

import "fmt"

type Temperature struct{ Celsius float64 }

func FromFahrenheit(f float64) Temperature { return Temperature{(f - 32) * 5 / 9} }

func (t Temperature) Fahrenheit() float64 { return t.Celsius*9/5 + 32 }

func IsFreezing(c float64) bool { return c <= 0 }

func main() {
    t := FromFahrenheit(212)
    fmt.Println(t.Celsius, t.Fahrenheit(), IsFreezing(-3))
}
```

Open "Structs and pointer methods" in the Code Lab and press Debug to watch the receiver point at the struct.

## Common mistakes

- A value receiver on a method that changes fields: the change is lost.
- Mixing value and pointer receivers on one type; pick one style (usually pointers) for types that change.
- Methods can only be defined on types from the same package: you cannot add a method to `int` directly, but you can to `type Celsius int`.

## Practice

1. Write a `Rectangle` struct with `Area()` and `Perimeter()` methods.
2. Add a `Withdraw` method to `BankAccount` that returns an error if the balance would go below zero.
3. Define `type Celsius float64` and give it a `Fahrenheit()` method.
4. Show with a test program that a value receiver cannot change the caller's struct.

## Interview questions

<details><summary>Does Go have classes?</summary>

No. Go uses structs for data and methods with receivers for behaviour, plus interfaces for polymorphism and embedding for reuse. It supports the goals of OOP without classes or inheritance.
</details>

<details><summary>When must a method use a pointer receiver?</summary>

When it changes the receiver, when copying the value would be expensive, or when the type contains something that must not be copied, such as a `sync.Mutex`.
</details>

```quiz-go
[
  {"q": "What is (a *BankAccount) in func (a *BankAccount) Deposit(n int)?", "options": ["A parameter list", "The receiver", "The return type"], "answer": 1, "why": "The receiver attaches the function to the type as a method."},
  {"q": "A method with a value receiver changes a field. What does the caller see?", "options": ["The new value", "The old value", "A compile error"], "answer": 1, "why": "Value receivers work on a copy."},
  {"q": "What replaces static methods in Go?", "options": ["static func", "Package-level functions", "Interfaces"], "answer": 1, "why": "Plain functions in the package do that job."}
]
```
:::

::: compare
| | Python | Go |
| --- | --- | --- |
| Blueprint | `class` | `struct` type |
| Behaviour | Methods with `self` | Methods with a receiver |
| Change the object | Always possible through `self` | Needs a pointer receiver |
| Static / class methods | `@staticmethod`, `@classmethod` | Package-level functions |
| Printing | `__str__` | `String() string` method |
:::
