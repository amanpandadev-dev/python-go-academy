Go lets your own types plug into the standard library: printing, sorting, looping, reading and writing. You do it by writing methods with agreed names.

## The problem it solves

You print a price, and you get `{4999}`. You put a date of your own into JSON, and the receiver sees a strange object. The standard library cannot know what your types mean. But it asks politely: "Do you happen to have a method called `String`?" If you do, it uses it.

**An analogy.** It is like a plug with a standard shape. Nobody at the factory of your lamp has ever met your electrician. Both kept to the same standard, so it works at once. In Go, these standards are tiny interfaces, mostly with a single method. Learn five of them, and your types feel as if they were built in.

## Small standard interfaces

Go has no operator overloading. Instead, your types plug into the standard library by implementing small interfaces.

| Interface | Method | Used by |
| --- | --- | --- |
| `fmt.Stringer` | `String() string` | `fmt.Println`, `%v`, `%s` |
| `error` | `Error() string` | Error handling everywhere |
| `sort.Interface` | `Len`, `Less`, `Swap` | `sort.Sort` |
| `io.Reader` / `io.Writer` | `Read(p []byte)`, `Write(p []byte)` | Files, network, buffers |
| `json.Marshaler` | `MarshalJSON() ([]byte, error)` | `encoding/json` |

## fmt.Stringer

```go
package main

import (
    "fmt"
    "math"
)

type Vector struct{ X, Y float64 }

func (v Vector) String() string { return fmt.Sprintf("Vector(%g, %g)", v.X, v.Y) }

// No operator overloading: write methods instead of + and *.
func (v Vector) Add(o Vector) Vector      { return Vector{v.X + o.X, v.Y + o.Y} }
func (v Vector) Scale(k float64) Vector   { return Vector{v.X * k, v.Y * k} }
func (v Vector) Length() float64          { return math.Hypot(v.X, v.Y) }

func main() {
    v := Vector{3, 4}
    fmt.Println(v.Add(Vector{1, 1}), v.Scale(2), v.Length())
    fmt.Println(v == Vector{3, 4}) // == works for structs of comparable fields
}
```

## Sorting your types

`slices.SortFunc` with a comparison function is the modern way; `sort.Interface` is the classic one.

```go
package main

import (
    "cmp"
    "fmt"
    "slices"
    "sort"
)

type Person struct {
    Name string
    Age  int
}

type ByAge []Person

func (a ByAge) Len() int           { return len(a) }
func (a ByAge) Less(i, j int) bool { return a[i].Age < a[j].Age }
func (a ByAge) Swap(i, j int)      { a[i], a[j] = a[j], a[i] }

func main() {
    people := []Person{{"Asha", 30}, {"Om", 22}, {"Riya", 27}}
    sort.Sort(ByAge(people))
    fmt.Println(people)

    slices.SortFunc(people, func(a, b Person) int { return cmp.Compare(a.Name, b.Name) })
    fmt.Println(people)
}
```

## Looping over your own type

Go 1.23 added **range-over-func iterators**: a method returning `iter.Seq[T]` can be used in a `for ... range` loop.

```go
package main

import (
    "fmt"
    "iter"
)

type Playlist struct{ songs []string }

func (p Playlist) All() iter.Seq[string] {
    return func(yield func(string) bool) {
        for _, s := range p.songs {
            if !yield(s) { // stop if the loop body breaks
                return
            }
        }
    }
}

func main() {
    p := Playlist{[]string{"Intro", "Rain", "Outro"}}
    for s := range p.All() {
        fmt.Println(s)
    }
}
```

## One type, many places

Watch how far a single `String` method reaches:

```go
package main

import "fmt"

type Money int // in paise

func (m Money) String() string {
    sign := ""
    if m < 0 {
        sign, m = "-", -m
    }
    return fmt.Sprintf("%s₹%d.%02d", sign, int(m)/100, int(m)%100)
}

type Item struct {
    Name  string
    Price Money
}

func main() {
    fmt.Println(Money(4999), Money(-5))
    fmt.Println([]Money{100, 250})
    fmt.Printf("%+v\n", Item{"tea", 2000})
    fmt.Println("total: " + Money(12050).String())
}
```

```text
₹49.99 -₹0.05
[₹1.00 ₹2.50]
{Name:tea Price:₹20.00}
total: ₹120.50
```

It also works inside slices and structs. Note `int(m)` in the format. If you wrote `m` with `%v` there, `String` would call itself until the memory is full.

## JSON in your own form

By default, a `Money` appears in JSON as the number 4999. If the other side expects "49.99", implement the text form. `MarshalText` is enough for JSON, and it also works for keys of maps and for XML:

```go
package main

import (
    "encoding/json"
    "fmt"
)

type Money int

func (m Money) MarshalText() ([]byte, error) {
    return fmt.Appendf(nil, "%d.%02d", int(m)/100, int(m)%100), nil
}

func (m *Money) UnmarshalText(b []byte) error {
    var r, p int
    if n, err := fmt.Sscanf(string(b), "%d.%02d", &r, &p); err != nil || n != 2 || r < 0 {
        return fmt.Errorf("%q is not an amount like 49.99", b)
    }
    *m = Money(r*100 + p)
    return nil
}

type Item struct {
    Name  string `json:"name"`
    Price Money  `json:"price"`
}

func main() {
    out, _ := json.Marshal(Item{"tea", 4999})
    fmt.Println(string(out))
    var it Item
    fmt.Println(json.Unmarshal([]byte(`{"name":"rice","price":"60.50"}`), &it), int(it.Price))
    fmt.Println(json.Unmarshal([]byte(`{"name":"rice","price":"cheap"}`), &it))
}
```

```text
{"name":"tea","price":"49.99"}
<nil> 6050
"cheap" is not an amount like 49.99
```

Writing needs a value receiver, reading a pointer, because it changes the value. So wrong amounts are already refused at the door, before your program calculates with them.

## Reading and writing: the great standard

`io.Reader` and `io.Writer` connect everything with everything. A filter that sits in between has only a few lines:

```go
package main

import (
    "bytes"
    "fmt"
    "io"
    "os"
    "strings"
)

type upper struct{ r io.Reader }

func (u upper) Read(p []byte) (int, error) {
    n, err := u.r.Read(p)
    copy(p, bytes.ToUpper(p[:n]))
    return n, err
}

func main() {
    src := strings.NewReader("tea and rice\n")
    n, err := io.Copy(os.Stdout, upper{src})
    fmt.Println(n, err)
}
```

```text
TEA AND RICE
13 <nil>
```

`io.Copy` knows neither your type nor the string. It knows only "read" and "write". So the same line can copy a file into a network connection, or a web answer into a file, without loading everything into memory.

(This filter is meant for plain English letters. Characters of several bytes can be cut in half at the border of the buffer.)

## Comparing and sorting by several rules

`cmp.Or` takes the first result that is not zero. This makes "by city, then by age" a sentence:

```go
package main

import (
    "cmp"
    "fmt"
    "slices"
    "strings"
)

type Person struct {
    Name, City string
    Age        int
}

func main() {
    list := []Person{{"Asha", "Pune", 30}, {"Ravi", "Agra", 25}, {"Meera", "Pune", 22}}
    slices.SortFunc(list, func(a, b Person) int {
        return cmp.Or(
            strings.Compare(a.City, b.City),
            cmp.Compare(a.Age, b.Age),
        )
    })
    fmt.Println(list)
}
```

```text
[{Ravi Agra 25} {Meera Pune 22} {Asha Pune 30}]
```

## Real-world use: values that check themselves

The package `slog` asks for `LogValue`. With it, a customer shows only what is allowed in the log:

```go
package main

import (
    "log/slog"
    "os"
)

type Customer struct{ ID, Email string }

func (c Customer) LogValue() slog.Value { return slog.StringValue("customer " + c.ID) }

func main() {
    h := slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{
        ReplaceAttr: func(_ []string, a slog.Attr) slog.Attr {
            if a.Key == slog.TimeKey {
                return slog.Attr{} // no time, so that the output is always the same
            }
            return a
        },
    })
    slog.New(h).Info("order placed", "by", Customer{"c-7", "asha@example.com"}, "items", 3)
}
```

```text
level=INFO msg="order placed" by="customer c-7" items=3
```

The mail address never reaches the log, even if a colleague carelessly logs the whole customer.

## Common mistakes

- `String()` with a pointer receiver, then printing a value: `fmt` will not find the method. Use a value receiver for `String`.
- Calling `fmt.Sprint(v)` inside `v.String()` causes infinite recursion. Format the fields instead.
- Expecting `+` to work on your struct types; write a method.

## Exercises

1. Give a `Money` type a `String()` method that prints `₹12.50` from paise.
2. Sort a slice of `Version` structs (`Major, Minor, Patch`) with `slices.SortFunc`.
3. Write a type that implements `io.Writer` and counts the bytes written to it.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

type Money int

func (m Money) String() string { return fmt.Sprintf("₹%d.%02d", int(m)/100, int(m)%100) }

func main() {
    fmt.Println(Money(1250))
}
```

```text
₹12.50
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "cmp"
    "fmt"
    "slices"
)

type Version struct{ Major, Minor, Patch int }

func main() {
    v := []Version{{1, 10, 0}, {1, 2, 9}, {1, 2, 3}}
    slices.SortFunc(v, func(a, b Version) int {
        return cmp.Or(cmp.Compare(a.Major, b.Major), cmp.Compare(a.Minor, b.Minor), cmp.Compare(a.Patch, b.Patch))
    })
    fmt.Println(v)
}
```

```text
[{1 2 3} {1 2 9} {1 10 0}]
```

As text, "1.10.0" would come before "1.2.3". As numbers, the order is right.

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

type Count int

func (c *Count) Write(p []byte) (int, error) {
    *c += Count(len(p))
    return len(p), nil
}

func main() {
    var c Count
    fmt.Fprintf(&c, "%05d", 42)
    fmt.Println(int(c))
}
```

```text
5
```

</details>

```questions
[B] What does a String() method do?
It says how a value is shown as text. `fmt.Println`, `%v` and `%s` use it automatically.
[B] What is the interface behind errors?
`error`, with the single method `Error() string`. Each type with it can be returned as an error.
[I] Why does calling fmt.Sprint(m) in String() of m end in a crash?
`Sprint` calls `String`, which calls `Sprint` again, without end. Convert the value into its basic type first.
[I] How do you change the way a type appears in JSON?
Implement `MarshalJSON` and `UnmarshalJSON`, or the text versions if the value is a simple string.
[I] What does an io.Reader return at the end of the data?
The error `io.EOF`. It can come together with the last bytes, so use the `n` bytes first and check the error afterwards.
[I] Does Go support operator overloading?
No. Operators work only on built-in types. Go code uses methods (`a.Add(b)`) and small interfaces such as `fmt.Stringer` instead, which keeps the meaning of an operator obvious.
[A] Why does Go have no operator overloading?
A `+` should always be cheap and clear. With overloading, a harmless line could do arbitrary work. Go prefers a method whose name you can look up.
```

```quiz
[
  {"q": "Which method lets fmt.Println print your type nicely?", "options": ["ToString()", "String() string", "Format()"], "answer": 1, "why": "Types implementing fmt.Stringer are printed with their String method."},
  {"q": "Which three methods make up sort.Interface?", "options": ["Len, Less, Swap", "Size, Compare, Move", "Count, Before, Swap"], "answer": 0, "why": "sort.Sort calls Len, Less and Swap."},
  {"q": "How do you add two Vector structs in Go?", "options": ["v + w", "v.Add(w) with a method you write", "add(v, w) built in"], "answer": 1, "why": "Go has no operator overloading."}
]
```

::: compare
| Feature | Python | Go |
| --- | --- | --- |
| Printing | `__str__`, `__repr__` | `String() string` |
| Operators | `__add__`, `__mul__`... | Not available; methods |
| Sorting | `__lt__` or `key=` | `slices.SortFunc`, `sort.Interface` |
| Looping | `__iter__` | `iter.Seq` (Go 1.23+) |
| Equality | `__eq__` | `==` on comparable structs |
:::
