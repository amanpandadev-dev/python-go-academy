A constructor builds a new object and puts it in a valid starting state: required fields set, defaults filled in, bad input rejected.

## The problem it solves

You create a value, and it is not ready yet: the map in it is nil, the port is 0, the price is negative. The program crashes much later, in a completely different place, and you search for a long time. A value should be **ready to use from its first moment**.

**An analogy.** You buy a new phone. In the best case, you switch it on and it works. In the second best case, a shop assistant sets it up for you before he hands it over. The worst case is a phone that lets you make calls, but crashes on the first photo, because nobody inserted the memory card.

Go has no constructors as part of the language. It has two habits instead: make the zero value useful (the first case), or offer a function called `New...` (the second case).

## Zero values first

Go has no special constructor syntax. Many types are designed so their **zero value is ready to use**: an empty `strings.Builder`, a `sync.Mutex`, a nil slice you can append to.

```go
package main

import (
    "fmt"
    "strings"
)

type Stats struct {
    Count int
    Total float64
}

func (s *Stats) Add(x float64) { s.Count++; s.Total += x }

func main() {
    var s Stats // usable without any setup
    s.Add(4)
    s.Add(6)
    var b strings.Builder // also ready to use
    b.WriteString("avg=")
    fmt.Println(b.String(), s.Total/float64(s.Count))
}
```

## NewT functions

When a type needs setup or validation, write a function called `NewT` that returns the value (or a pointer to it), often with an `error`.

```go
package main

import (
    "errors"
    "fmt"
)

type Product struct {
    Name  string
    Price int
    Tags  []string
}

func NewProduct(name string, price int) (*Product, error) {
    if price < 0 {
        return nil, errors.New("price cannot be negative")
    }
    return &Product{Name: name, Price: price, Tags: []string{}}, nil
}

func main() {
    p, err := NewProduct("Pen", 20)
    fmt.Println(p, err)
    _, err = NewProduct("Bad", -5)
    fmt.Println(err)
}
```

## Functional options

For many optional settings, the "functional options" pattern keeps calls readable and lets you add options later without breaking callers.

```go
package main

import (
    "fmt"
    "time"
)

type Server struct {
    Port    int
    Timeout time.Duration
}

type Option func(*Server)

func WithPort(p int) Option              { return func(s *Server) { s.Port = p } }
func WithTimeout(d time.Duration) Option { return func(s *Server) { s.Timeout = d } }

func NewServer(opts ...Option) *Server {
    s := &Server{Port: 8080, Timeout: 30 * time.Second} // defaults
    for _, opt := range opts {
        opt(s)
    }
    return s
}

func main() {
    fmt.Println(*NewServer())
    fmt.Println(*NewServer(WithPort(9000), WithTimeout(5*time.Second)))
}
```

## First choice: a zero value that works

Many types of the standard library need no preparation at all. `var b strings.Builder` and `var mu sync.Mutex` work immediately. You can do the same:

```go
package main

import "fmt"

type Tally struct {
    counts map[string]int
}

func (t *Tally) Add(word string) {
    if t.counts == nil { // the first use prepares the map
        t.counts = make(map[string]int)
    }
    t.counts[word]++
}

func (t *Tally) Count(word string) int { return t.counts[word] }

func main() {
    var t Tally
    t.Add("tea")
    t.Add("tea")
    fmt.Println(t.Count("tea"), t.Count("milk"))
}
```

```text
2 0
```

`Count` needs no check, because reading from a nil map is allowed. A user of `Tally` cannot do anything wrong.

## Second choice: New, with a check

If a value needs something that cannot be guessed, write a function. It checks once, and afterwards everybody can rely on it:

```go
package main

import (
    "errors"
    "fmt"
    "strings"
)

type Discount struct {
    code    string
    percent int
}

func NewDiscount(code string, percent int) (Discount, error) {
    code = strings.ToUpper(strings.TrimSpace(code))
    if code == "" {
        return Discount{}, errors.New("a discount needs a code")
    }
    if percent < 1 || percent > 90 {
        return Discount{}, fmt.Errorf("%d%% is not between 1 and 90", percent)
    }
    return Discount{code, percent}, nil
}

func (d Discount) Apply(price int) int { return price - price*d.percent/100 }

func main() {
    d, err := NewDiscount(" summer ", 20)
    fmt.Println(d, err, d.Apply(500))
    _, err = NewDiscount("free", 100)
    fmt.Println(err)
}
```

```text
{SUMMER 20} <nil> 400
100% is not between 1 and 90
```

`Apply` does not have to check anything. The rule "between 1 and 90" stands in one place. Because the fields start with a small letter, other packages *must* go through `NewDiscount`.

## Many settings: a struct or options?

A function with eight parameters is a riddle: `NewServer("a", 80, true, false, 30, nil, 5, "")`. For a handful of settings, a struct is the simplest answer:

```go
package main

import (
    "fmt"
    "time"
)

type Config struct {
    Port    int
    Timeout time.Duration
    Debug   bool
}

type Server struct{ cfg Config }

func NewServer(cfg Config) *Server {
    if cfg.Port == 0 {
        cfg.Port = 8080
    }
    if cfg.Timeout == 0 {
        cfg.Timeout = 30 * time.Second
    }
    return &Server{cfg}
}

func main() {
    fmt.Printf("%+v\n", NewServer(Config{Debug: true}).cfg)
}
```

```text
{Port:8080 Timeout:30s Debug:true}
```

It has one weakness: "0" and "not set" look the same. If a timeout of 0 has a real meaning for you, functional options are the better way: each one is only called when somebody really wants it. In your own programs, begin with the struct. Options pay off in libraries that many people use.

## Hand in what you need

A constructor should not open its own connections in secret. Let the caller hand them in:

```go
package main

import "fmt"

type Mailer interface{ Send(to, text string) error }

type SignUp struct{ mail Mailer }

func NewSignUp(m Mailer) *SignUp { return &SignUp{mail: m} }

func (s *SignUp) Register(email string) error {
    return s.mail.Send(email, "welcome!")
}

type fakeMail struct{ sent []string }

func (f *fakeMail) Send(to, text string) error {
    f.sent = append(f.sent, to+": "+text)
    return nil
}

func main() {
    fake := &fakeMail{}
    NewSignUp(fake).Register("asha@example.com")
    fmt.Println(fake.sent)
}
```

```text
[asha@example.com: welcome!]
```

This is called **dependency injection**. The word is bigger than the idea: you give an object its tools, instead of letting it look for them. In a test you hand in a fake, in production the real thing.

## Real-world use: main wires everything

In a well-built service, `main` is the only place that knows everything. It reads the settings, opens the database, creates the store, passes it to the service, and passes the service to the web server. One line per part, from the bottom to the top. A new colleague reads `main` and knows how the program is built.

## Common mistakes

- Forgetting to initialise a map field: writing to a nil map panics. Create maps in `NewT` or lazily before the first write.
- Returning a struct that holds a `sync.Mutex` by value: the lock gets copied. Return a pointer.
- Ignoring the error from a `NewT` that can fail.

## Exercises

1. Write `NewRectangle(w, h float64) (*Rectangle, error)` that rejects negative sides.
2. Design a `Cache` type whose zero value is usable (create the map on the first `Set`).
3. Add a `WithMaxConnections(n int)` option to the server example.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

type Rectangle struct{ W, H float64 }

func NewRectangle(w, h float64) (*Rectangle, error) {
    if w <= 0 || h <= 0 {
        return nil, fmt.Errorf("sides must be positive, got %g and %g", w, h)
    }
    return &Rectangle{w, h}, nil
}

func main() {
    r, err := NewRectangle(3, 4)
    fmt.Println(*r, err)
    _, err = NewRectangle(3, -4)
    fmt.Println(err)
}
```

```text
{3 4} <nil>
sides must be positive, got 3 and -4
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import "fmt"

type Cache struct{ data map[string]string }

func (c *Cache) Set(k, v string) {
    if c.data == nil {
        c.data = map[string]string{}
    }
    c.data[k] = v
}

func (c *Cache) Get(k string) (string, bool) {
    v, ok := c.data[k]
    return v, ok
}

func main() {
    var c Cache
    fmt.Println(c.Get("a"))
    c.Set("a", "1")
    fmt.Println(c.Get("a"))
}
```

```text
 false
1 true
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

type Server struct {
    addr     string
    maxConns int
}

type Option func(*Server)

func WithMaxConnections(n int) Option {
    return func(s *Server) { s.maxConns = n }
}

func NewServer(addr string, opts ...Option) *Server {
    s := &Server{addr: addr, maxConns: 100}
    for _, o := range opts {
        o(s)
    }
    return s
}

func main() {
    fmt.Println(*NewServer(":80"), *NewServer(":80", WithMaxConnections(5)))
}
```

```text
{:80 100} {:80 5}
```

</details>

```questions
[B] Does Go have constructors?
Not as a part of the language. By convention, a function named `NewThing` creates a value and checks it.
[B] When do you need a New function?
When the zero value is not usable, or when values have to be checked. Otherwise `var x T` is enough.
[I] Why does NewThing often return an error too?
So that no invalid value can exist. The caller learns about the problem immediately, and not somewhere later.
[I] What are functional options?
Functions that change one setting each and are passed to the constructor: `NewServer(addr, WithTimeout(t))`. New options can be added without breaking old calls.
[I] What is dependency injection?
An object gets the things it needs from outside, usually in its constructor, instead of creating them. This makes them replaceable, above all in tests.
[I] Why does Go prefer useful zero values?
A type that works without setup cannot be used "uninitialised" by mistake, needs no constructor call, and can be embedded in other structs freely. `sync.Mutex`, `bytes.Buffer` and `strings.Builder` all work this way.
[A] What speaks against an init function for setting things up?
It runs on import, cannot return an error, and cannot be controlled by a test. Explicit construction in `main` is easier to follow.
```

```quiz
[
  {"q": "What is the naming convention for a Go constructor of type Product?", "options": ["Product()", "NewProduct()", "Product.new()"], "answer": 1, "why": "NewT is the standard name."},
  {"q": "What happens when you write to a map field that was never created?", "options": ["It is created automatically", "A panic", "Nothing"], "answer": 1, "why": "Writing to a nil map panics."},
  {"q": "What does the functional options pattern use?", "options": ["Functions that modify the struct being built", "Keyword arguments", "Reflection"], "answer": 0, "why": "Each Option is a func(*T) applied by the constructor."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| Constructor | `__init__` | `NewT(...)` function (by convention) |
| Defaults | Default arguments | Zero values, options pattern |
| Several ways to build | `@classmethod` factories | Several `NewTFrom...` functions |
| Reject bad input | `raise ValueError` | Return `nil, err` |
:::
