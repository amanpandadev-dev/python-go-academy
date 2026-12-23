Reusing code between types can be done in two ways. **Inheritance** says "a Dog *is an* Animal" and passes behaviour down from a parent class. **Composition** says "a Car *has an* Engine" and builds a type out of other types. Most modern advice is to prefer composition, and Go supports only composition.

## The problem it solves

`Car`, `Truck` and `Bus` all need a motor and a number plate. Copying the code three times is no solution. In many languages, you would build a family tree: `Vehicle` at the top, the others below. That works until an electric scooter arrives, which has no fuel tank, although all vehicles inherited one.

**An analogy.** Think of building blocks and of family resemblance. You cannot choose what you inherit from your grandfather, the nose always comes along. With building blocks, you take exactly the ones you need, and you can exchange one tomorrow. Go has decided for the blocks. Its creators left inheritance out on purpose.

The question is then not "what *is* a truck?" but "what does a truck *have*, and what can it *do*?" For "has" you use fields and embedding, for "can" you use interfaces.

## No inheritance, by design

Go has no `extends` and no class hierarchies. You reuse code by **composition**: putting one struct inside another. Interfaces (next lesson) give you polymorphism.

## Embedding

Writing a type inside a struct **without a field name** embeds it. The outer struct gets the inner type's fields and methods "promoted", so you can call them directly.

```go
package main

import "fmt"

type Animal struct {
    Name string
}

func (a Animal) Describe() string { return "I am " + a.Name }

type Dog struct {
    Animal // embedded: Dog gets Name and Describe
    Breed  string
}

func (d Dog) Speak() string { return "Woof" }

func main() {
    d := Dog{Animal: Animal{Name: "Max"}, Breed: "Lab"}
    fmt.Println(d.Name, d.Describe(), d.Speak())
    fmt.Println(d.Animal.Name) // the embedded value is still there by its type name
}
```

Embedding is **not** inheritance. `Describe` still runs on the inner `Animal`, knows nothing about `Dog`, and cannot call a `Dog` method. A `Dog` is not an `Animal` either: you cannot pass a `Dog` where an `Animal` is expected.

## "Overriding" by shadowing

If the outer type defines a method with the same name, it wins for calls on the outer type. Call the inner one explicitly if you need it.

```go
package main

import "fmt"

type Logger struct{}

func (Logger) Log(msg string) { fmt.Println("LOG:", msg) }

type Service struct {
    Logger
    Name string
}

func (s Service) Log(msg string) { // shadows Logger.Log
    s.Logger.Log("[" + s.Name + "] " + msg)
}

func main() {
    s := Service{Name: "auth"}
    s.Log("started")
}
```

## Plain composition with named fields

Often a named field is clearer than embedding, because the outer type's API stays explicit:

```go
package main

import "fmt"

type Engine struct{ HP int }

func (e Engine) Start() string { return fmt.Sprintf("%dhp engine started", e.HP) }

type Car struct {
    Model  string
    engine Engine // Car HAS AN Engine; callers do not see it
}

func (c Car) Start() string { return c.Model + ": " + c.engine.Start() }

func main() {
    fmt.Println(Car{"Swift", Engine{90}}.Start())
}
```

## When to embed

- Embed to reuse a type's methods as part of your own API (for example embedding `sync.Mutex` to get `Lock`/`Unlock`, or embedding an interface to wrap it).
- Use a named field when the inner type is an implementation detail.

## Embedding, looked at closely

If a field has no name, only a type, its fields and methods can be reached directly:

```go
package main

import "fmt"

type Engine struct{ Power int }

func (e *Engine) Start() string { return fmt.Sprintf("engine with %d hp runs", e.Power) }

type Plate struct{ Number string }

type Truck struct {
    Engine // embedded
    Plate
    Load int
}

func main() {
    t := Truck{Engine{300}, Plate{"MH-12-4711"}, 5000}
    fmt.Println(t.Start()) // short for t.Engine.Start()
    fmt.Println(t.Number, t.Power, t.Engine.Power)
}
```

```text
engine with 300 hp runs
MH-12-4711 300 300
```

It is only an abbreviation that the compiler writes out for you. The truck does not *become* an engine. A function that wants an `Engine` does not accept a `Truck`. You have to hand over `t.Engine`.

## The trap: the inner one does not know the outer one

This is the greatest difference from inheritance, and it catches nearly everybody who comes from Java or Python:

```go
package main

import "fmt"

type Base struct{}

func (Base) Name() string    { return "base" }
func (b Base) Greet() string { return "I am " + b.Name() }

type Child struct{ Base }

func (Child) Name() string { return "child" }

func main() {
    c := Child{}
    fmt.Println(c.Name(), "|", c.Greet())
}
```

```text
child | I am base
```

`Greet` belongs to `Base` and knows only `Base`. In Python, you would get "I am child". In Go, there are no such hidden back doors. If you want one, make it visible: hand in the name, or an interface that has a `Name` method.

## A wrapper: extend something by a layer

Embedding an *interface* is the most useful form in daily work. You take over everything, and change only one method:

```go
package main

import "fmt"

type Store interface {
    Get(key string) string
    Set(key, value string)
}

type memory map[string]string

func (m memory) Get(k string) string { return m[k] }
func (m memory) Set(k, v string)     { m[k] = v }

type counting struct {
    Store // all methods of any Store
    reads int
}

func (c *counting) Get(k string) string { // only this one is different
    c.reads++
    return c.Store.Get(k)
}

func main() {
    c := &counting{Store: memory{}}
    c.Set("city", "Pune") // passed on
    c.Get("city")
    fmt.Println(c.Get("city"), "after", c.reads, "reads")
}
```

```text
Pune after 2 reads
```

`counting` works with every store, also with one that somebody writes next year. You can put a second layer around it, one for a cache for example. In a family tree, you would need a new class for each combination.

## Do not embed by reflex

What you embed becomes part of your promise to the outside:

```go
package main

import (
    "fmt"
    "sync"
)

type Bad struct {
    sync.Mutex // everybody can now call b.Lock()
    total      int
}

type Good struct {
    mu    sync.Mutex
    total int
}

func (g *Good) Add(n int) {
    g.mu.Lock()
    defer g.mu.Unlock()
    g.total += n
}

func main() {
    b := &Bad{}
    b.Lock() // nobody outside should be able to do this
    b.Unlock()
    g := &Good{}
    g.Add(5)
    fmt.Println(g.total)
}
```

```text
5
```

Ask yourself: *should users of my type be able to call these methods?* If yes, embed. If not, use an ordinary field with a small name. When in doubt, take the ordinary field.

## Real-world use: fields that every table has

Nearly every row in a database has an id and two dates. Embedded, they appear in JSON at the top level, as if you had typed them:

```go
package main

import (
    "encoding/json"
    "fmt"
)

type Row struct {
    ID      int    `json:"id"`
    Created string `json:"created"`
}

type Product struct {
    Row
    Name string `json:"name"`
}

func main() {
    out, _ := json.Marshal(Product{Row{7, "2026-01-05"}, "tea"})
    fmt.Println(string(out))
}
```

```text
{"id":7,"created":"2026-01-05","name":"tea"}
```

## Common mistakes

- Expecting embedding to behave like inheritance: promoted methods cannot see the outer type's methods.
- Embedding a pointer type that is nil, then calling its methods: a nil-pointer panic.
- Two embedded types with the same method name: calling it on the outer type is a compile error ("ambiguous selector").

## Exercises

1. Embed a `Timestamps` struct (`Created`, `Updated`) in `User` and `Post`.
2. Write a `CountingWriter` that embeds `io.Writer` and counts bytes written.
3. Rebuild the Python `Animal`/`Dog`/`Cat` example with an interface and two structs.

<details><summary>Solution to exercise 1</summary>

```go
package main

import (
    "fmt"
    "time"
)

type Timestamps struct{ Created, Updated time.Time }

func (t *Timestamps) Touch(now time.Time) {
    if t.Created.IsZero() {
        t.Created = now
    }
    t.Updated = now
}

type User struct {
    Timestamps
    Name string
}

type Post struct {
    Timestamps
    Title string
}

func main() {
    day := time.Date(2026, 1, 5, 0, 0, 0, 0, time.UTC)
    u, p := &User{Name: "Asha"}, &Post{Title: "Hello"}
    u.Touch(day)
    u.Touch(day.AddDate(0, 0, 2))
    p.Touch(day)
    fmt.Println(u.Created.Day(), u.Updated.Day(), p.Updated.Day())
}
```

```text
5 7 5
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "fmt"
    "io"
    "os"
)

type CountingWriter struct {
    io.Writer
    N int
}

func (c *CountingWriter) Write(p []byte) (int, error) {
    n, err := c.Writer.Write(p)
    c.N += n
    return n, err
}

func main() {
    w := &CountingWriter{Writer: os.Stdout}
    fmt.Fprintln(w, "hello")
    fmt.Fprintf(w, "%d + %d\n", 1, 2)
    fmt.Println(w.N, "bytes")
}
```

```text
hello
1 + 2
12 bytes
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

type Animal interface{ Sound() string }

type Dog struct{ Name string }
type Cat struct{ Name string }

func (d Dog) Sound() string { return d.Name + " says woof" }
func (c Cat) Sound() string { return c.Name + " says meow" }

func main() {
    for _, a := range []Animal{Dog{"Rex"}, Cat{"Misty"}} {
        fmt.Println(a.Sound())
    }
}
```

```text
Rex says woof
Misty says meow
```

</details>

```questions
[B] What is embedding?
A struct contains another type without a field name. The fields and methods of the inner type can then be used directly on the outer one.
[B] What does "composition over inheritance" mean?
Build types out of smaller parts that they contain, instead of deriving them from a parent. Parts can be exchanged individually.
[I] Can you pass an outer struct where the embedded type is expected?
No, there is no "is a" relationship. Pass the embedded field explicitly. Only interfaces accept different types.
[I] What happens if two embedded types have a method with the same name?
At the same depth it is ambiguous, and calling it does not compile. Name the field, or define the method on the outer type.
[I] Why does an embedded method not call the overriding method of the outer type?
Its receiver is the inner type, which knows nothing about the outer one. Go has no virtual methods for structs.
[I] Does Go support inheritance?
No. It supports composition through struct embedding, which promotes the inner type's fields and methods, and polymorphism through interfaces. There is no subtype relationship between an outer and an embedded struct.
[I] What is a promoted method?
A method of an embedded type that can be called directly on the outer struct, as if it were the outer type's own. The receiver is still the embedded value.
[A] What is a decorator in Go, and how do you write one briefly?
A type that wraps an interface and adds behaviour. Embed the interface in a struct and implement only the methods that you want to change.
```

```quiz
[
  {"q": "How do you embed Animal in Dog?", "options": ["type Dog struct { Animal }", "type Dog extends Animal", "type Dog struct { animal: Animal }"], "answer": 0, "why": "A type name without a field name embeds it."},
  {"q": "Can you pass a Dog where a function expects an Animal struct?", "options": ["Yes, Dog embeds Animal", "No, embedding is not subtyping", "Only with a pointer"], "answer": 1, "why": "Pass d.Animal, or use an interface."},
  {"q": "Two embedded types both have Close(). What happens when you call outer.Close()?", "options": ["The first one runs", "A compile error: ambiguous selector", "Both run"], "answer": 1, "why": "Go refuses to guess."}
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
