Encapsulation means hiding an object's internal details and exposing a small, safe set of operations. Callers deposit money through `deposit()` instead of setting `balance` directly, so the object can always enforce its rules.

::: python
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

## Common mistakes

- Using `__double_underscore` for everything. A single underscore is the normal "private" marker.
- Writing Java-style `get_x()`/`set_x()` methods. Start with a plain attribute and switch to `@property` when you need rules.
- Returning an internal list directly lets callers change it. Return a copy or a tuple.

## Practice

1. Give `Account` a read-only `balance` property and a `withdraw` method that refuses to overdraw.
2. Write a `Person` class whose `age` property rejects negative numbers.
3. Return a tuple copy of an internal list from a `items` property.

## Interview questions

<details><summary>Does Python have private attributes?</summary>

Not enforced ones. `_name` is a convention for internal use, and `__name` is name-mangled to `_Class__name` to avoid accidental clashes in subclasses. Anyone can still reach either one.
</details>

```quiz-python
[
  {"q": "What does a single leading underscore, _balance, mean?", "options": ["The attribute is truly private", "Internal by convention", "It is a constant"], "answer": 1, "why": "Python does not enforce it; it signals intent."},
  {"q": "What does @property let you do?", "options": ["Make a method look like an attribute", "Make a class abstract", "Create a static method"], "answer": 0, "why": "Callers write obj.x while your getter runs."},
  {"q": "What is self.__pin renamed to inside class Account?", "options": ["__pin", "_Account__pin", "Account.pin"], "answer": 1, "why": "Name mangling adds _ClassName in front."}
]
```
:::

::: go
## Exported and unexported names

Go controls visibility at the **package** level with one simple rule: a name starting with a **capital letter** is exported (visible to other packages); a lowercase name is private to its package. This applies to types, functions, methods, constants, variables and struct fields.

```go
package main

import (
    "errors"
    "fmt"
)

type Account struct {
    Owner   string // exported field
    balance int    // unexported: other packages cannot read or set it
}

func NewAccount(owner string, opening int) *Account {
    return &Account{Owner: owner, balance: opening}
}

func (a *Account) Deposit(amount int) error {
    if amount <= 0 {
        return errors.New("amount must be positive")
    }
    a.balance += amount
    return nil
}

func (a *Account) Balance() int { return a.balance } // a read-only getter

func main() {
    acc := NewAccount("Riya", 100)
    acc.Deposit(50)
    fmt.Println(acc.Owner, acc.Balance())
}
```

Inside the same package, everything is visible, so `main` here could still touch `balance`. Encapsulation in Go protects a package's internals from **other** packages.

## Getters and setters

By convention a getter is named after the field without "Get": `Balance()`, not `GetBalance()`. A setter is `SetBalance(v)`. Only write them when they add something, such as validation.

## Returning internal slices safely

A slice shares its array, so returning an internal slice lets callers change your data. Return a copy.

```go
package main

import (
    "fmt"
    "slices"
)

type Playlist struct{ songs []string }

func (p *Playlist) Add(s string)     { p.songs = append(p.songs, s) }
func (p *Playlist) Songs() []string { return slices.Clone(p.songs) }

func main() {
    var p Playlist
    p.Add("Song A")
    list := p.Songs()
    list[0] = "changed"
    fmt.Println(p.Songs()) // [Song A]: the internal slice is safe
}
```

## internal packages

A folder named `internal` can only be imported by code in its parent folder's tree. It is the strongest way to keep helper packages private inside a larger project.

## Common mistakes

- Lowercase struct fields are invisible to `encoding/json`, so they vanish from JSON output.
- Naming getters `GetX()`; Go style is `X()`.
- Returning internal slices or maps directly.

## Practice

1. Add a `Withdraw` method that refuses to overdraw, keeping `balance` unexported.
2. Write a `Temperature` type with an unexported field and a `SetCelsius` method that rejects values below -273.15.
3. Return a copy of an internal map from a getter with `maps.Clone`.

## Interview questions

<details><summary>How does Go handle public and private members?</summary>

By capitalisation. Names starting with an uppercase letter are exported from their package; lowercase names are visible only inside the package. There are no `public`/`private` keywords and no class-level privacy.
</details>

```quiz-go
[
  {"q": "Which field can another package read?", "options": ["balance", "Balance", "_balance"], "answer": 1, "why": "Capitalised names are exported."},
  {"q": "What is the Go-style name for a getter of field owner?", "options": ["GetOwner()", "Owner()", "owner()"], "answer": 1, "why": "Go omits the Get prefix."},
  {"q": "Who can import a package in a folder named internal?", "options": ["Anyone", "Only code under the internal folder's parent", "Only the main package"], "answer": 1, "why": "The go tool enforces this rule."}
]
```
:::

::: compare
| | Python | Go |
| --- | --- | --- |
| Private marker | `_name` (convention) | lowercase name (enforced per package) |
| Privacy unit | Class (by convention) | Package |
| Computed attribute | `@property` | A method: `Balance()` |
| Hide whole modules | `_module.py` convention | `internal/` folder |
:::
