Object-oriented programming (OOP) bundles **data** and the **behaviour** that works on it into one unit. A bank account has a balance (data) and can take deposits (behaviour). Modelling the world this way keeps related code together and hides details behind a simple interface.

## The problem it solves

A bank account is more than a number. It has rules: you cannot pay in a negative amount, and you cannot take out more than there is. If the balance is a loose variable, every part of the program can change it, and somewhere someone forgets the rule. It is better to keep the data and its rules in one place.

**An analogy.** Think of a coffee machine. Inside there are water, beans and a pump. Outside there are three buttons. You do not touch the pump, you press "espresso". The struct holds what is *inside*. The **methods** are the buttons.

Go has no classes, and you will hardly miss them. A type, plus functions that belong to it: that is all.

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

## A method is a function with a favourite argument

There is no magic in the brackets before the name. These two do exactly the same:

```go
package main

import (
    "fmt"
    "math"
)

type Circle struct{ R float64 }

func (c Circle) Area() float64    { return math.Pi * c.R * c.R } // method
func circleArea(c Circle) float64 { return math.Pi * c.R * c.R } // function

func main() {
    c := Circle{2}
    fmt.Printf("%.2f %.2f %.2f\n", c.Area(), circleArea(c), Circle.Area(c))
}
```

```text
12.57 12.57 12.57
```

So why methods? You find them by typing a dot. Two types can each have a method called `Area` without disturbing each other. And interfaces, which come later, are built on them.

## Value or pointer: see the difference

```go
package main

import "fmt"

type Counter struct{ n int }

func (c Counter) AddCopy() { c.n++ } // works on a photocopy
func (c *Counter) Add()    { c.n++ } // works on the original

func main() {
    var c Counter
    c.AddCopy()
    fmt.Println("after AddCopy:", c.n)
    c.Add() // Go writes (&c).Add() for you
    c.Add()
    fmt.Println("after Add:    ", c.n)
}
```

```text
after AddCopy: 0
after Add:     2
```

A simple rule is enough for nearly all cases: **if one method of a type needs a pointer, give all of them a pointer.** Small, unchanging things such as a date or a point get values.

## Data with rules

Here is a small shopping cart. Notice that `main` never touches the map directly:

```go
package main

import (
    "errors"
    "fmt"
)

type Cart struct {
    prices map[string]int
    counts map[string]int
}

func NewCart(prices map[string]int) *Cart {
    return &Cart{prices: prices, counts: map[string]int{}}
}

func (c *Cart) Add(item string, n int) error {
    if _, ok := c.prices[item]; !ok {
        return fmt.Errorf("we do not sell %q", item)
    }
    if n < 1 {
        return errors.New("add at least one")
    }
    c.counts[item] += n
    return nil
}

func (c *Cart) Total() (sum int) {
    for item, n := range c.counts {
        sum += c.prices[item] * n
    }
    return sum
}

func main() {
    cart := NewCart(map[string]int{"tea": 20, "rice": 60})
    fmt.Println(cart.Add("tea", 3), cart.Add("rice", 1))
    fmt.Println(cart.Add("gold", 1))
    fmt.Println(cart.Total())
}
```

```text
<nil> <nil>
we do not sell "gold"
120
```

The rules stand in `Add`, and only there. If a limit of ten pieces is introduced tomorrow, you change one line.

## Methods on everything

A method does not need a struct. Every type that *you* define can have some, for example a list:

```go
package main

import "fmt"

type Marks []int

func (m Marks) Average() float64 {
    if len(m) == 0 {
        return 0
    }
    sum := 0
    for _, x := range m {
        sum += x
    }
    return float64(sum) / float64(len(m))
}

func main() {
    fmt.Println(Marks{70, 85, 91}.Average(), Marks(nil).Average())
}
```

```text
82 0
```

You cannot add methods to types from other packages, such as `int` or `time.Time`. But you can define your own type on top of them.

## Real-world use: a service object

In a backend, nearly everything is a struct with methods. The struct holds what the work needs: a database, a logger, settings. The methods are what the outside may ask for:

```go
package main

import (
    "fmt"
    "time"
)

type Orders struct {
    nextID int
    saved  map[int]string
    now    func() time.Time // replaceable in a test
}

func (o *Orders) Place(item string) string {
    o.nextID++
    o.saved[o.nextID] = item
    return fmt.Sprintf("order %d: %s at %s", o.nextID, item, o.now().Format("15:04"))
}

func main() {
    fixed := func() time.Time { return time.Date(2026, 1, 5, 9, 30, 0, 0, time.UTC) }
    orders := &Orders{saved: map[int]string{}, now: fixed}
    fmt.Println(orders.Place("tea"))
    fmt.Println(orders.Place("rice"))
}
```

```text
order 1: tea at 09:30
order 2: rice at 09:30
```

In this way, there are no global variables, and a test can create its own, fresh `Orders`.

## Common mistakes

- A value receiver on a method that changes fields: the change is lost.
- Mixing value and pointer receivers on one type; pick one style (usually pointers) for types that change.
- Methods can only be defined on types from the same package: you cannot add a method to `int` directly, but you can to `type Celsius int`.

## Exercises

1. Write a `Rectangle` struct with `Area()` and `Perimeter()` methods.
2. Add a `Withdraw` method to `BankAccount` that returns an error if the balance would go below zero.
3. Define `type Celsius float64` and give it a `Fahrenheit()` method.
4. Show with a test program that a value receiver cannot change the caller's struct.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

type Rectangle struct{ W, H float64 }

func (r Rectangle) Area() float64      { return r.W * r.H }
func (r Rectangle) Perimeter() float64 { return 2 * (r.W + r.H) }

func main() {
    r := Rectangle{3, 4}
    fmt.Println(r.Area(), r.Perimeter())
}
```

```text
12 14
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "errors"
    "fmt"
)

type BankAccount struct{ Balance int }

func (a *BankAccount) Withdraw(n int) error {
    if n <= 0 {
        return errors.New("the amount must be positive")
    }
    if n > a.Balance {
        return fmt.Errorf("balance is only %d", a.Balance)
    }
    a.Balance -= n
    return nil
}

func main() {
    a := &BankAccount{Balance: 100}
    fmt.Println(a.Withdraw(30), a.Balance)
    fmt.Println(a.Withdraw(500), a.Balance)
}
```

```text
<nil> 70
balance is only 70 70
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

type Celsius float64

func (c Celsius) Fahrenheit() float64 { return float64(c)*9/5 + 32 }

func main() {
    fmt.Println(Celsius(100).Fahrenheit(), Celsius(-40).Fahrenheit())
}
```

```text
212 -40
```

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import "fmt"

type Lamp struct{ On bool }

func (l Lamp) SwitchCopy() { l.On = true }
func (l *Lamp) Switch()    { l.On = true }

func main() {
    var l Lamp
    l.SwitchCopy()
    fmt.Println(l.On)
    l.Switch()
    fmt.Println(l.On)
}
```

```text
false
true
```

</details>

```questions
[B] What is a receiver?
The value before the method name, as in `func (c *Cart) Total()`. Inside the method, it is the object on which it was called.
[B] What is the difference between a method and a function?
A method belongs to a type and is called with a dot. Technically it is a function whose first argument is the receiver.
[I] Can you define a method on int?
Not directly, only on types of your own package. Write `type Meters int` and give this type methods.
[I] What happens if you call a pointer method on a value?
Go takes the address automatically, if the value has one. For a value from a map or a function result, it does not compile.
[I] May a method be called on a nil pointer?
Yes. The method runs, with a nil receiver. It panics only when it accesses a field, so a method can deal with nil on purpose.
[I] Does Go have classes?
No. Go uses structs for data and methods with receivers for behaviour, plus interfaces for polymorphism and embedding for reuse. It supports the goals of OOP without classes or inheritance.
[I] When must a method use a pointer receiver?
When it changes the receiver, when copying the value would be expensive, or when the type contains something that must not be copied, such as a `sync.Mutex`.
[A] Why should you not mix value and pointer receivers in one type?
Only the pointer type then has all methods, so a value may surprisingly not satisfy an interface. Mixed receivers also make it unclear whether a copy is safe.
```

```quiz
[
  {"q": "What is (a *BankAccount) in func (a *BankAccount) Deposit(n int)?", "options": ["A parameter list", "The receiver", "The return type"], "answer": 1, "why": "The receiver attaches the function to the type as a method."},
  {"q": "A method with a value receiver changes a field. What does the caller see?", "options": ["The new value", "The old value", "A compile error"], "answer": 1, "why": "Value receivers work on a copy."},
  {"q": "What replaces static methods in Go?", "options": ["static func", "Package-level functions", "Interfaces"], "answer": 1, "why": "Plain functions in the package do that job."}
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
