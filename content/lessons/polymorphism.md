Polymorphism means "many forms": one piece of code works with many types, as long as they all support the operations it needs. A drawing program calls `area()` on every shape without caring whether it is a circle or a square.

## The problem it solves

Your shop accepts cards. Now customers want to pay with UPI, and next year with something that does not exist yet. If every place asks `if kind == "card" ... else if kind == "upi"`, you have to find and change all of them each time. It would be better if the rest of the program did not need to know *how* a payment works, only *that* it can be done.

**An analogy.** The socket in your wall does not know what you plug in. A lamp, a kettle, a charger: as long as the plug fits, there is power. The socket makes only one demand, the shape of the plug. An **interface** is this shape. It says what something must be able to do, not what it is.

In Go, nobody has to sign up. If your type has the right methods, it fits. That is all.

## Interfaces

An **interface** lists method signatures. Any type that has those methods **automatically** satisfies the interface; there is no `implements` keyword. This is duck typing checked by the compiler.

```go
package main

import (
    "fmt"
    "math"
)

type Shape interface {
    Area() float64
}

type Circle struct{ R float64 }
type Square struct{ Side float64 }

func (c Circle) Area() float64 { return math.Pi * c.R * c.R }
func (s Square) Area() float64 { return s.Side * s.Side }

func totalArea(shapes []Shape) float64 {
    total := 0.0
    for _, s := range shapes {
        total += s.Area()
    }
    return total
}

func main() {
    shapes := []Shape{Circle{1}, Square{2}}
    fmt.Printf("%.2f\n", totalArea(shapes))
}
```

**Keep interfaces small.** The standard library's most useful interfaces have one or two methods: `io.Reader`, `io.Writer`, `fmt.Stringer`, `error`. Define interfaces where they are **used**, not where types are defined.

## Type assertions and type switches

An interface value holds a concrete type and value. A **type assertion** gets the concrete value back; a **type switch** branches on it.

```go
package main

import "fmt"

type Shape interface{ Area() float64 }
type Circle struct{ R float64 }
type Square struct{ Side float64 }

func (c Circle) Area() float64 { return 3.14159 * c.R * c.R }
func (s Square) Area() float64 { return s.Side * s.Side }

func describe(s Shape) string {
    switch v := s.(type) {
    case Circle:
        return fmt.Sprintf("circle of radius %.1f", v.R)
    case Square:
        return fmt.Sprintf("square of side %.1f", v.Side)
    default:
        return "unknown shape"
    }
}

func main() {
    var s Shape = Square{3}
    if sq, ok := s.(Square); ok { // the ok form never panics
        fmt.Println("side:", sq.Side)
    }
    fmt.Println(describe(Circle{2}), "|", describe(s))
}
```

## Pointer receivers and interfaces

If the methods have pointer receivers, only the **pointer** type satisfies the interface.

```go
package main

import "fmt"

type Counter interface{ Inc() }

type Clicks struct{ n int }

func (c *Clicks) Inc() { c.n++ }

func main() {
    c := &Clicks{}
    var ctr Counter = c // Clicks{} (not a pointer) would not compile here
    ctr.Inc()
    ctr.Inc()
    fmt.Println(c.n)
}
```

## The empty interface: any

`any` (an alias for `interface{}`) has no methods, so every type satisfies it. Use it sparingly; generics are usually better.

## Replacing the if chain

```go
package main

import (
    "errors"
    "fmt"
)

type Payment interface {
    Pay(paise int) (receipt string, err error)
}

type Card struct{ Last4 string }
type UPI struct{ ID string }

func (c Card) Pay(p int) (string, error) {
    return fmt.Sprintf("card *%s: %d.%02d", c.Last4, p/100, p%100), nil
}

func (u UPI) Pay(p int) (string, error) {
    if p > 100_000_00 {
        return "", errors.New("upi: limit is 1 lakh")
    }
    return fmt.Sprintf("upi %s: %d.%02d", u.ID, p/100, p%100), nil
}

func checkout(total int, with Payment) {
    receipt, err := with.Pay(total)
    if err != nil {
        fmt.Println("please choose another way:", err)
        return
    }
    fmt.Println("paid by", receipt)
}

func main() {
    checkout(49900, Card{"4242"})
    checkout(49900, UPI{"asha@bank"})
    checkout(200_000_00, UPI{"asha@bank"})
}
```

```text
paid by card *4242: 499.00
paid by upi asha@bank: 499.00
please choose another way: upi: limit is 1 lakh
```

`checkout` will not change when a new way of paying is added. You write one new type, and it fits.

## Small interfaces are strong

The most famous interface in Go has a single method:

```go
type Writer interface {
    Write(p []byte) (n int, err error)
}
```

Files, network connections, compression, encryption and the answer to a web request all have it. So this one function works with all of them:

```go
package main

import (
    "crypto/sha256"
    "fmt"
    "io"
    "os"
    "strings"
)

func report(w io.Writer, names []string) {
    for i, n := range names {
        fmt.Fprintf(w, "%d. %s\n", i+1, n)
    }
}

func main() {
    report(os.Stdout, []string{"Asha", "Ravi"})

    var text strings.Builder
    report(&text, []string{"Meera"})
    fmt.Printf("%q\n", text.String())

    hash := sha256.New()
    report(hash, []string{"Asha"})
    fmt.Printf("%x...\n", hash.Sum(nil)[:4])
}
```

```text
1. Asha
2. Ravi
"1. Meera\n"
b82b9ad3...
```

The more methods an interface has, the fewer types fit. One to three methods is the usual size.

## The user defines the interface

In Java, the author of a class decides which interfaces it implements. In Go, the place that *uses* something describes what it needs. Imagine a database type with 40 methods. Your function needs only one:

```go
package main

import (
    "errors"
    "fmt"
)

type userFinder interface {
    Name(id int) (string, error)
}

func greeting(f userFinder, id int) string {
    name, err := f.Name(id)
    if err != nil {
        return "Hello, stranger"
    }
    return "Hello, " + name
}

type fake map[int]string // a stand-in for the test

func (f fake) Name(id int) (string, error) {
    if n, ok := f[id]; ok {
        return n, nil
    }
    return "", errors.New("not found")
}

func main() {
    users := fake{1: "Asha"}
    fmt.Println(greeting(users, 1), "|", greeting(users, 2))
}
```

```text
Hello, Asha | Hello, stranger
```

The real database fits without knowing about `userFinder`. And in a test, five lines replace it. From this follows a well-known rule: **accept interfaces, return concrete types**.

And another one: do not write an interface before you need it. With only one implementation and no test that needs a fake, it is just one more file to read.

## Asking what is inside

Sometimes you have an interface and want to know whether it can do *more*:

```go
package main

import "fmt"

type Shape interface{ Area() float64 }
type Square struct{ S float64 }

func (s Square) Area() float64  { return s.S * s.S }
func (s Square) String() string { return fmt.Sprintf("square of %g", s.S) }

func show(s Shape) {
    if named, ok := s.(fmt.Stringer); ok { // can it also describe itself?
        fmt.Println(named.String(), s.Area())
        return
    }
    fmt.Printf("%T %g\n", s, s.Area())
}

type Dot struct{}

func (Dot) Area() float64 { return 0 }

func main() {
    show(Square{3})
    show(Dot{})
}
```

```text
square of 3 9
main.Dot 0
```

Always use the form with `ok`. Without it, a wrong guess ends in a panic. And if you often have to ask for concrete types, a method is probably missing in the interface.

## Real-world use: sending notifications

A service informs customers by mail, SMS or app. With an interface, a *group* of channels is a channel too:

```go
package main

import (
    "errors"
    "fmt"
)

type Notifier interface{ Notify(user, text string) error }

type Channel string

func (c Channel) Notify(user, text string) error {
    if c == "sms" {
        return errors.New("sms: no signal")
    }
    fmt.Printf("%s to %s: %s\n", string(c), user, text)
    return nil
}

type All []Notifier

func (a All) Notify(user, text string) error {
    var errs []error
    for _, n := range a {
        errs = append(errs, n.Notify(user, text))
    }
    return errors.Join(errs...) // ignores the nils
}

func main() {
    var n Notifier = All{Channel("mail"), Channel("sms"), Channel("app")}
    fmt.Println("problems:", n.Notify("asha", "your order is on its way"))
}
```

```text
mail to asha: your order is on its way
app to asha: your order is on its way
problems: sms: no signal
```

## Common mistakes

- Big interfaces with many methods: hard to implement and hard to mock in tests.
- A value type not satisfying an interface because its methods have pointer receivers.
- A nil pointer stored in an interface makes the interface **non-nil**. Return a literal `nil` for "no value".
- A type assertion without `ok` on the wrong type panics.

## Exercises

1. Add a `Triangle` type and check that `totalArea` works unchanged.
2. Define a `PaymentMethod` interface with `Pay(amount int) error`, and `Card` and `UPI` implementations.
3. Write a function that takes an `io.Writer` and use it with both `os.Stdout` and a `strings.Builder`.
4. Add a compile-time check that `*Clicks` implements `Counter`: `var _ Counter = (*Clicks)(nil)`.

<details><summary>Solution to exercise 1</summary>

```go
package main

import (
    "fmt"
    "math"
)

type Shape interface{ Area() float64 }
type Circle struct{ R float64 }
type Triangle struct{ Base, Height float64 }

func (c Circle) Area() float64   { return math.Pi * c.R * c.R }
func (t Triangle) Area() float64 { return t.Base * t.Height / 2 }

func totalArea(shapes ...Shape) (sum float64) {
    for _, s := range shapes {
        sum += s.Area()
    }
    return sum
}

func main() {
    fmt.Printf("%.2f\n", totalArea(Circle{1}, Triangle{4, 3}))
}
```

```text
9.14
```

</details>

<details><summary>Solution to exercise 2</summary>

Look at `Payment`, `Card` and `UPI` in the section "Replacing the if chain". If you only return an `error`, it looks like this:

```go
package main

import "fmt"

type PaymentMethod interface{ Pay(amount int) error }

type Card struct{ Limit int }
type UPI struct{}

func (c Card) Pay(n int) error {
    if n > c.Limit {
        return fmt.Errorf("card limit is %d", c.Limit)
    }
    return nil
}
func (UPI) Pay(n int) error { return nil }

func main() {
    for _, p := range []PaymentMethod{Card{100}, UPI{}} {
        fmt.Printf("%T: %v\n", p, p.Pay(500))
    }
}
```

```text
main.Card: card limit is 100
main.UPI: <nil>
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import (
    "fmt"
    "io"
    "os"
    "strings"
)

func hello(w io.Writer, name string) { fmt.Fprintln(w, "hello,", name) }

func main() {
    hello(os.Stdout, "screen")
    var b strings.Builder
    hello(&b, "builder")
    fmt.Println(b.Len(), "bytes in the builder")
}
```

```text
hello, screen
15 bytes in the builder
```

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import "fmt"

type Counter interface{ Count() int }
type Clicks struct{ n int }

func (c *Clicks) Count() int { c.n++; return c.n }

var _ Counter = (*Clicks)(nil) // checked by the compiler, costs nothing

func main() {
    var c Counter = &Clicks{}
    c.Count()
    fmt.Println(c.Count())
}
```

```text
2
```

If somebody renames `Count`, the error appears here, and not in some distant file.

</details>

```questions
[B] What is an interface?
A list of methods. Every type that has all of them fits, and can be used where the interface is expected.
[B] What is the empty interface?
`any`, an interface without methods. Every value fits, but you can do nothing with it until you ask for its type.
[I] What does "accept interfaces, return structs" mean?
Parameters should only demand what the function needs, so that many types fit. Results should be concrete, so that the caller has all possibilities.
[I] Why does a type with pointer methods not fit as a value?
Methods with a pointer receiver belong only to the pointer type. Pass `&x` instead of `x`.
[I] Where should an interface be defined?
Usually in the package that uses it, with only the methods needed there, and not next to the implementation.
[I] How does a Go type implement an interface?
Implicitly: if it has all the interface's methods with matching signatures, it satisfies the interface. No declaration is needed, so types can satisfy interfaces defined later, in other packages.
[I] When is an interface value nil?
Only when both its type and its value are nil. An interface holding a nil `*T` has a type, so `err != nil` is true even though the pointer inside is nil.
[A] What does calling a method through an interface cost?
One lookup in a table and an indirect call, a few nanoseconds. The compiler can often not inline it, and the value may move to the heap. It matters only in very hot loops.
```

```quiz
[
  {"q": "How does a type declare that it implements an interface?", "options": ["implements keyword", "It does not need to: having the methods is enough", "By embedding the interface"], "answer": 1, "why": "Go interfaces are satisfied implicitly."},
  {"q": "Methods use pointer receivers. Which satisfies the interface?", "options": ["T", "*T", "Both"], "answer": 1, "why": "The method set of T does not include pointer-receiver methods."},
  {"q": "What does v, ok := x.(int) do if x holds a string?", "options": ["Panics", "ok is false and v is 0", "Converts the string"], "answer": 1, "why": "The ok form reports failure instead of panicking."}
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
