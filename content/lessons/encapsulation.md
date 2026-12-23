Encapsulation means hiding an object's internal details and exposing a small, safe set of operations. Callers deposit money through `deposit()` instead of setting `balance` directly, so the object can always enforce its rules.

## The problem it solves

You write a package, and other people use it. Tomorrow you want to replace the slice inside by a map, because it is faster. If others have been using the slice directly, their programs break. If they only used your functions, nobody notices anything. **Encapsulation** means deciding what others may see, so that you can change the rest at any time.

**An analogy.** In a restaurant, there is a menu and a kitchen. Guests order from the menu. The cook can buy a new stove, or exchange the shelves, and no guest has to learn anything. If guests walked into the kitchen and took things from the pots, you could never move a pot again.

In Go, the menu is everything that begins with a **capital letter**. The kitchen is everything with a small one.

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

## The border is the package

This surprises people who come from Java: small letters do not mean "only this type", but "only this package". Two types in the same package can see each other's fields. So a package should be about *one* topic, just as a class is elsewhere:

```text
shop/
  cart/      Cart, New, (c) Add, (c) Total      everything else is small
  price/     Money, Parse
  main.go    sees only the capital letters
```

A good question for each name is: *would I promise to keep this for the next two years?* If not, use a small letter. You can make a small name large at any time. The opposite breaks other people's code.

## The door that you left open

You hide a field, and give it away again through a method:

```go
package main

import (
    "fmt"
    "slices"
)

type Team struct{ members []string }

func (t *Team) Add(name string) { t.members = append(t.members, name) }

func (t *Team) Leaky() []string   { return t.members }               // the original
func (t *Team) Members() []string { return slices.Clone(t.members) } // a copy

func main() {
    t := &Team{}
    t.Add("Asha")
    t.Add("Ravi")
    t.Members()[0] = "Eve"
    fmt.Println(t.Members())
    t.Leaky()[0] = "Eve"
    fmt.Println(t.Members())
}
```

```text
[Asha Ravi]
[Eve Ravi]
```

A slice, a map and a pointer are *keys to the kitchen*. If you return one, the outside can change the inside. Return a copy, or an answer to the question that is really asked, such as `Has(name)` or `Count()`.

The same happens in the other direction. If you store a slice that somebody passes to you, they still have their key. Clone it when it comes in.

## Methods instead of setters

A setter for every field is encapsulation only on paper. Compare what the outside can do:

```go
package main

import (
    "errors"
    "fmt"
    "time"
)

type Order struct {
    status string
    paid   time.Time
}

// not: SetStatus(s string) and SetPaid(t time.Time)

func (o *Order) Pay(now time.Time) error {
    if o.status != "" && o.status != "open" {
        return fmt.Errorf("cannot pay an order that is %s", o.status)
    }
    o.status, o.paid = "paid", now // always together
    return nil
}

func (o *Order) Ship() error {
    if o.status != "paid" {
        return errors.New("not paid yet")
    }
    o.status = "shipped"
    return nil
}

func main() {
    o := &Order{}
    fmt.Println(o.Ship())
    fmt.Println(o.Pay(time.Now()), o.Ship(), o.status)
    fmt.Println(o.Pay(time.Now()))
}
```

```text
not paid yet
<nil> <nil> shipped
cannot pay an order that is shipped
```

With setters, somebody could set "shipped" without a payment, or "paid" without a date. With `Pay` and `Ship`, that is not possible. Name methods after *what happens*, not after the field.

And when are open fields fine? For pure data without rules: settings, rows from a database, JSON. A `Point{X, Y}` needs no methods to protect it.

## Real-world use: secrets that do not end up in the log

Hidden fields also protect against accidents. `fmt.Println(config)` prints everything, including passwords. A type with its own `String` method prevents this:

```go
package main

import "fmt"

type Secret struct{ value string }

func NewSecret(s string) Secret { return Secret{s} }
func (Secret) String() string   { return "***" }
func (Secret) GoString() string { return "***" }
func (s Secret) Reveal() string { return s.value }

type Config struct {
    User     string
    Password Secret
}

func main() {
    c := Config{"app", NewSecret("h7!kd")}
    fmt.Printf("%v\n%+v\n%#v\n", c, c, c.Password)
    fmt.Println(len(c.Password.Reveal()))
}
```

```text
{app ***}
{User:app Password:***}
***
5
```

To get the real value, you have to write `Reveal()`. That can be found with a search, and it stands out in every review.

## Common mistakes

- Lowercase struct fields are invisible to `encoding/json`, so they vanish from JSON output.
- Naming getters `GetX()`; Go style is `X()`.
- Returning internal slices or maps directly.

## Exercises

1. Add a `Withdraw` method that refuses to overdraw, keeping `balance` unexported.
2. Write a `Temperature` type with an unexported field and a `SetCelsius` method that rejects values below -273.15.
3. Return a copy of an internal map from a getter with `maps.Clone`.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

type Account struct{ balance int }

func (a *Account) Deposit(n int) { a.balance += n }
func (a *Account) Balance() int  { return a.balance }

func (a *Account) Withdraw(n int) error {
    if n <= 0 || n > a.balance {
        return fmt.Errorf("cannot withdraw %d of %d", n, a.balance)
    }
    a.balance -= n
    return nil
}

func main() {
    a := &Account{}
    a.Deposit(100)
    fmt.Println(a.Withdraw(150), a.Withdraw(40), a.Balance())
}
```

```text
cannot withdraw 150 of 100 <nil> 60
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "errors"
    "fmt"
)

type Temperature struct{ celsius float64 }

func (t *Temperature) SetCelsius(c float64) error {
    if c < -273.15 {
        return errors.New("colder than absolute zero")
    }
    t.celsius = c
    return nil
}

func (t Temperature) Celsius() float64 { return t.celsius }

func main() {
    var t Temperature
    fmt.Println(t.SetCelsius(-300), t.SetCelsius(21.5), t.Celsius())
}
```

```text
colder than absolute zero <nil> 21.5
```

Here a setter makes sense, because it has a rule to protect.

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import (
    "fmt"
    "maps"
)

type Prices struct{ m map[string]int }

func (p Prices) All() map[string]int { return maps.Clone(p.m) }

func main() {
    p := Prices{map[string]int{"tea": 20}}
    got := p.All()
    got["tea"] = 0
    fmt.Println(got, p.All())
}
```

```text
map[tea:0] map[tea:20]
```

</details>

```questions
[B] How do you make a name visible for other packages?
With a capital first letter. This holds for types, functions, methods, fields and constants.
[B] Can a function in the same package read a field with a small letter?
Yes. The border is the package, not the type.
[I] Why is returning an internal slice a problem?
The caller gets access to the same array and can change it, past all your rules. Return a copy or a more specific answer.
[I] What is the internal folder?
Packages below a folder called `internal` can only be imported by code in the parent folder of it. So you can share code inside a project without promising it to the world.
[I] What is the usual name of a getter in Go?
Just the name of the field with a capital letter: `Balance()`, not `GetBalance()`.
[I] How does Go handle public and private members?
By capitalisation. Names starting with an uppercase letter are exported from their package; lowercase names are visible only inside the package. There are no `public`/`private` keywords and no class-level privacy.
[A] What problem do hidden fields cause with JSON?
`encoding/json` ignores them. Use a separate struct for the outside, or implement `MarshalJSON`. A separate struct also keeps the interface stable when the inside changes.
```

```quiz
[
  {"q": "Which field can another package read?", "options": ["balance", "Balance", "_balance"], "answer": 1, "why": "Capitalised names are exported."},
  {"q": "What is the Go-style name for a getter of field owner?", "options": ["GetOwner()", "Owner()", "owner()"], "answer": 1, "why": "Go omits the Get prefix."},
  {"q": "Who can import a package in a folder named internal?", "options": ["Anyone", "Only code under the internal folder's parent", "Only the main package"], "answer": 1, "why": "The go tool enforces this rule."}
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
