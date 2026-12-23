Often you need to keep a few related values together: a point's x and y, or a student's name, age and marks.

## The problem it solves

A student has a name, an age and an average. You could keep three slices, `names`, `ages` and `averages`, and hope that place 7 always means the same person. After the first sorting of `names`, it no longer does. What belongs together should live together. In Go, a **struct** does this.

**An analogy.** A struct is like a form. The empty form is the *type*: it says which fields there are and what belongs in each. A filled-in form is a *value*. You can have thousands of them, all with the same fields. And if you photocopy one and change the copy, the original stays as it was.

## Structs

A struct is a type with named fields. It is Go's one tool for grouping values; Go has no tuples, but functions can return several values, which covers most uses. Fields not given a value get their zero value.

```go
package main

import "fmt"

type Point struct {
    X, Y int
}

type Student struct {
    Name  string
    Age   int
    City  string
    Marks []int
}

func main() {
    p := Point{3, 4}                            // by position
    s := Student{Name: "Asha", Age: 21}         // by name; other fields get zero values
    s.City = "Pune"
    s.Marks = append(s.Marks, 88, 92)
    fmt.Println(p.X, p.Y, s)
    fmt.Printf("%+v\n", s)                      // %+v shows field names

    locations := map[Point]string{{0, 0}: "home"} // structs of comparable fields can be map keys
    fmt.Println(locations[Point{0, 0}])
}
```

## Copying: structs are values

Assigning a struct copies every field, so the two variables are independent. To share one struct, take a pointer with `&`. Go lets you write `p.X` instead of `(*p).X`.

```go
package main

import "fmt"

type Point struct{ X, Y int }

func main() {
    a := Point{1, 2}
    b := a          // b is a full COPY of a
    b.X = 99
    fmt.Println(a.X) // 1

    p := &a          // p is a pointer to a
    p.X = 42         // Go lets you write p.X instead of (*p).X
    fmt.Println(a.X) // 42
}
```

Passing a struct to a function also copies it, so functions that must change a struct take a pointer.

## Comparing

Structs whose fields are all comparable can use `==`, and can be map keys.

```go
package main

import "fmt"

type Point struct{ X, Y int }

func main() {
    fmt.Println(Point{1, 2} == Point{1, 2})  // true: all fields equal
    // Structs containing slices or maps cannot use ==.
}
```

## Anonymous structs

For one-off groupings, such as table-driven tests, you can skip naming the type:

```go
package main

import "fmt"

func main() {
    tests := []struct {
        in   int
        want int
    }{
        {2, 4},
        {3, 9},
    }
    for _, t := range tests {
        fmt.Println(t.in*t.in == t.want)
    }
}
```

## Choosing a tool

| Need | Use |
| --- | --- |
| Return two or three values | Multiple return values |
| Fixed record | A struct, passed by value |
| Record you change | A struct, shared through a pointer |
| Map key from several values | A struct of comparable fields |

## Copy or original?

This is the question that decides whether your change arrives:

```go
package main

import "fmt"

type Student struct {
    Name string
    Age  int
}

func olderCopy(s Student)      { s.Age++ }
func olderOriginal(s *Student) { s.Age++ }

func main() {
    asha := Student{Name: "Asha", Age: 20}
    olderCopy(asha)
    fmt.Println(asha.Age)
    olderOriginal(&asha)
    fmt.Println(asha.Age)

    class := []Student{asha}
    class[0].Age = 50
    fmt.Println(asha.Age, class[0].Age)
}
```

```text
20
21
21 50
```

With `Student` the function gets a photocopy. With `*Student` it gets the address of the original. The slice holds a copy too, so changing it does not change `asha`.

A copy has a hidden limit, though. If a struct contains a slice or a map, only the *frame* is copied, not the content. Both copies then share the elements. For an independent copy, use `slices.Clone` or `maps.Clone` on these fields.

## A struct in a struct

Real data has levels. An order has a customer, and the customer has an address:

```go
package main

import "fmt"

type Address struct{ Street, City string }

type Customer struct {
    Name string
    Home Address
}

type Order struct {
    ID       int
    Customer Customer
    Items    []Item
}

type Item struct {
    Name     string
    Quantity int
    Price    int
}

func (o Order) Total() int {
    sum := 0
    for _, it := range o.Items {
        sum += it.Quantity * it.Price
    }
    return sum
}

func main() {
    o := Order{
        ID:       7,
        Customer: Customer{Name: "Asha", Home: Address{City: "Pune"}},
        Items:    []Item{{"Tea", 2, 20}, {"Samosa", 3, 15}},
    }
    fmt.Println(o.Customer.Home.City, o.Total())
    fmt.Printf("%q\n", o.Customer.Home.Street)
}
```

```text
Pune 85
""
```

Fields that you leave out get their zero value. Always write the field names: `Item{"Tea", 2, 20}` is short, but if somebody adds a field in the middle, it breaks or, worse, it means something else.

## Making wrong values impossible

`Quantity` and `Price` are both `int`, so they are easily swapped, and a quantity of -3 is possible too. A function that builds the struct can check it:

```go
package main

import "fmt"

type Item struct {
    Name     string
    Quantity int
    Price    int
}

func NewItem(name string, quantity, price int) (Item, error) {
    if name == "" || quantity < 1 || price < 0 {
        return Item{}, fmt.Errorf("invalid item %q: quantity %d, price %d", name, quantity, price)
    }
    return Item{name, quantity, price}, nil
}

func main() {
    fmt.Println(NewItem("Tea", 2, 20))
    fmt.Println(NewItem("Tea", -3, 20))
}
```

```text
{Tea 2 20} <nil>
{ 0 0} invalid item "Tea": quantity -3, price 20
```

The check stands in one place, and everybody who uses `NewItem` gets a valid item.

## Structs as keys

A struct that contains only comparable fields can be the key of a map. This replaces ugly tricks such as `"3,5"`:

```go
package main

import "fmt"

type Point struct{ X, Y int }

func main() {
    visited := map[Point]bool{{0, 0}: true}
    p := Point{3, 5}
    visited[p] = true
    fmt.Println(visited[Point{3, 5}], visited[Point{5, 3}], p == Point{3, 5})
}
```

```text
true false true
```

## Real-world use: from and to JSON

Web services send and receive JSON. **Tags** behind the fields say what they are called there:

```go
package main

import (
    "encoding/json"
    "fmt"
)

type User struct {
    ID       int    `json:"id"`
    Name     string `json:"name"`
    Phone    string `json:"phone,omitempty"` // left out when empty
    Password string `json:"-"`               // never leaves the program
}

func main() {
    out, _ := json.Marshal(User{ID: 1, Name: "Asha", Password: "secret"})
    fmt.Println(string(out))

    var u User
    err := json.Unmarshal([]byte(`{"id": 2, "name": "Ravi", "age": 30}`), &u)
    fmt.Printf("%+v %v\n", u, err)
}
```

```text
{"id":1,"name":"Asha"}
{ID:2 Name:Ravi Phone: Password:} <nil>
```

Only fields with a capital first letter are used. If your JSON is empty, this is nearly always the reason. Unknown fields such as `age` are ignored without a message.

## Common mistakes

- Changing a struct inside `for _, s := range students` changes a copy. Use `students[i].Field = ...`.
- Lowercase field names are not visible outside the package, and `encoding/json` skips them.
- Structs containing slices or maps cannot be compared with `==`.

## Exercises

1. Return the minimum, maximum and average of a slice as three return values.
2. Create a `Book` struct with title, author and year. Sort a slice of books by year with `sort.Slice`.
3. Write `func birthday(s *Student)` that adds one to the age, and show that the caller's student changes.
4. Store distances between city pairs in a map keyed by a struct.

<details><summary>Solution to exercise 1</summary>

```go
package main

import (
    "fmt"
    "slices"
)

func stats(nums []float64) (lo, hi, avg float64) {
    if len(nums) == 0 {
        return
    }
    sum := 0.0
    for _, n := range nums {
        sum += n
    }
    return slices.Min(nums), slices.Max(nums), sum / float64(len(nums))
}

func main() {
    fmt.Println(stats([]float64{4, 9, 2}))
}
```

```text
2 9 5
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "cmp"
    "fmt"
    "slices"
    "sort"
)

type Book struct {
    Title, Author string
    Year          int
}

func main() {
    books := []Book{{"C", "Z", 2020}, {"A", "X", 1999}, {"B", "Y", 2011}}
    sort.Slice(books, func(i, j int) bool { return books[i].Year < books[j].Year })
    fmt.Println(books)
    slices.SortFunc(books, func(a, b Book) int { return cmp.Compare(b.Year, a.Year) })
    fmt.Println(books)
}
```

```text
[{A X 1999} {B Y 2011} {C Z 2020}]
[{C Z 2020} {B Y 2011} {A X 1999}]
```

`slices.SortFunc` is the newer way. You exchange `a` and `b` to turn the order around.

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

type Student struct {
    Name string
    Age  int
}

func birthday(s *Student) { s.Age++ }

func main() {
    s := Student{"Ravi", 20}
    birthday(&s)
    fmt.Println(s)
}
```

```text
{Ravi 21}
```

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import "fmt"

type Trip struct{ From, To string }

func main() {
    km := map[Trip]int{{"Pune", "Mumbai"}: 150, {"Delhi", "Agra"}: 230}
    distance := func(a, b string) (int, bool) {
        if d, ok := km[Trip{a, b}]; ok {
            return d, true
        }
        d, ok := km[Trip{b, a}] // the way back is as long
        return d, ok
    }
    fmt.Println(distance("Mumbai", "Pune"))
    fmt.Println(distance("Pune", "Agra"))
}
```

```text
150 true
0 false
```

</details>

```questions
[B] What is a struct?
A type that groups several named fields into one value, for example the name, age and city of a customer.
[B] Which values do fields get that you do not set?
The zero value of their type: 0, "", false or nil.
[B] When can two structs be compared with ==?
When all fields can be compared. A struct with a slice, a map or a function in it cannot.
[B] Are Go structs passed by value or by reference?
By value: the function receives a copy of every field. Pass a pointer (`*T`) to share one struct or to avoid copying a large one.
[B] What are struct tags?
Strings after a field's type, such as `` `json:"name"` ``, that packages read through reflection. `encoding/json` uses them to choose key names and options such as `omitempty`.
[I] When do you pass a pointer to a struct?
When the function should change the original, or when the struct is large. For small structs that are only read, a copy is simple and often faster.
[I] Is a copy of a struct with a slice in it independent?
No. The slice header is copied, but both point to the same array. Clone the slice for a deep copy.
[A] What is struct{} used for?
It is a type that needs no memory. It is used as the value in sets, `map[string]struct{}`, and as a pure signal in channels.
```

```quiz
[
  {"q": "In Go, after b := a with a struct a, then b.X = 9, what is a.X?", "options": ["9", "Unchanged", "Nil"], "answer": 1, "why": "Assigning a struct copies it; a and b are separate."},
  {"q": "How do you create a pointer to a new Point struct?", "options": ["new Point(1, 2)", "&Point{1, 2}", "*Point{1, 2}"], "answer": 1, "why": "& takes the address of the composite literal."},
  {"q": "Can a struct with a slice field be a map key?", "options": ["Yes", "No, slices are not comparable", "Only if the slice is empty"], "answer": 1, "why": "Map keys must be comparable with ==."}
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
