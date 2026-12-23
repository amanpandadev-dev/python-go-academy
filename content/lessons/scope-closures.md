Scope decides where a name can be seen. Functions are values: you can store them, pass them to other functions and return them. A function that remembers variables from where it was created is a **closure**.

## The problem it solves

A large program has thousands of names. If each of them were visible everywhere, `i` in one function would overwrite `i` in another. **Scope** is the rule that says where a name is valid.

**An analogy.** In your family, "Dad" is a clear name. In the house next door, it means somebody else. Nobody is confused, because each house has its own names. Someone inside can still see the street through the window, but from the street you cannot see into the rooms. Braces in Go are such walls: from the inside you can look out, but not the other way round.

A **closure** is something surprising: a function that leaves the house, and takes a key to one of the rooms with it. It can still use the variables from there, although nobody else can.

## Block scope

A name declared inside `{ }` exists only inside those braces, including the blocks of `if`, `for` and `switch`. An inner `:=` with the same name creates a new variable that **shadows** the outer one.

```go
package main

import "fmt"

var x = "package"

func main() {
    x := "main"            // shadows the package-level x inside main
    if true {
        x := "block"       // a new x, only inside these braces
        y := 10
        fmt.Println(x, y)
    }
    fmt.Println(x)         // main
    // fmt.Println(y) would not compile: y only exists in the if block
}
```

## Changing outer variables

Package-level variables can be changed from any function in the package. A function literal (an anonymous function) **captures** variables from its surrounding function and can change them: that is a closure.

```go
package main

import "fmt"

var count = 0

func bump() { count++ } // package-level variables can be changed directly

func makeCounter() func() int {
    n := 0
    return func() int { // this anonymous function captures n
        n++
        return n
    }
}

func main() {
    bump()
    bump()
    c := makeCounter()
    fmt.Println(count, c(), c()) // 2 1 2
}
```

Each call to `makeCounter` creates a fresh `n`, so two counters never share a count.

## Functions as values

Functions have types written like their signature: `func(string) string` takes a string and returns one. You can store them in variables, pass them as arguments, and write function literals inline.

```go
package main

import (
    "fmt"
    "sort"
    "strings"
)

func shout(s string) string { return strings.ToUpper(s) + "!" }

func apply(f func(string) string, value string) string {
    return f(value)
}

func main() {
    say := shout
    fmt.Println(apply(say, "hi"))
    square := func(n int) int { return n * n } // a function literal
    fmt.Println(square(4))
    words := []string{"kiwi", "fig", "banana"}
    sort.Slice(words, func(i, j int) bool { return len(words[i]) < len(words[j]) })
    fmt.Println(words)
}
```

## A closure in practice: a cache

A recursive function literal must be declared first (`var fib func(int) int`) so it can refer to itself.

```go
package main

import "fmt"

func main() {
    cache := map[int]int{}
    var fib func(int) int  // declare first so the literal can call itself
    fib = func(n int) int {
        if n < 2 {
            return n
        }
        if v, ok := cache[n]; ok {
            return v
        }
        cache[n] = fib(n-1) + fib(n-2)
        return cache[n]
    }
    fmt.Println(fib(60))
}
```

## Two closures, one variable

A closure does not capture a *copy* of the value, but the variable itself. Several closures can share one:

```go
package main

import "fmt"

func account(balance int) (deposit func(int), show func() int) {
    deposit = func(n int) { balance += n }
    show = func() int { return balance }
    return deposit, show
}

func main() {
    putA, showA := account(100)
    _, showB := account(500)
    putA(50)
    putA(25)
    fmt.Println(showA(), showB())
}
```

```text
175 500
```

`balance` belongs only to these two functions. Nobody can set it to a million from outside, because no name leads to it. Each call of `account` creates a new, separate balance. In fact, this is a tiny object: data, plus the functions that may touch it.

## Settings, filled in early

Often you know one part of the arguments now, and the rest later. A function that returns a function remembers the first part:

```go
package main

import "fmt"

func logger(prefix string) func(string, ...any) {
    return func(format string, args ...any) {
        fmt.Printf("["+prefix+"] "+format+"\n", args...)
    }
}

func main() {
    db := logger("database")
    web := logger("web")
    db("connected in %d ms", 12)
    web("listening on port %d", 8080)
}
```

```text
[database] connected in 12 ms
[web] listening on port 8080
```

## Closures in a loop

Since Go 1.22, each round of a loop has its own variable, and this works as you expect:

```go
package main

import "fmt"

func main() {
    var jobs []func()
    for i := range 3 {
        jobs = append(jobs, func() { fmt.Print(i, " ") })
    }
    for _, job := range jobs {
        job()
    }
    fmt.Println()

    total := 0 // declared outside: shared by all
    for range 3 {
        func() { total++ }()
    }
    fmt.Println(total)
}
```

```text
0 1 2
3
```

In older code you will see the strange line `i := i` in loops. It created a copy for each round by hand. You can delete it today, if the `go.mod` file says at least `go 1.22`.

## Real-world use: a chain of wrappers

Web servers in Go are built from closures. A function takes a handler and returns a new one that does something extra before or after. Here is the idea without any web:

```go
package main

import "fmt"

type Handler func(user string) string

func withLog(next Handler) Handler {
    return func(user string) string {
        fmt.Println("-> request by", user)
        answer := next(user)
        fmt.Println("<- answer:", answer)
        return answer
    }
}

func onlyMembers(members map[string]bool, next Handler) Handler {
    return func(user string) string {
        if !members[user] {
            return "403 forbidden"
        }
        return next(user)
    }
}

func main() {
    page := func(user string) string { return "200 hello " + user }
    h := withLog(onlyMembers(map[string]bool{"asha": true}, page))
    h("asha")
    h("eve")
}
```

```text
-> request by asha
<- answer: 200 hello asha
-> request by eve
<- answer: 403 forbidden
```

`page` knows nothing about logs or members. You can add a new layer without touching it. In the part about APIs, you will build exactly this with real requests.

## How large should a scope be?

As small as possible. Declare a variable where you need it for the first time, not at the top of the function. The reader then has to remember less. Package-level variables that change are the largest scope of all: every function may touch them, tests influence each other, and two goroutines can write at the same time. Pass values as arguments, or put them into a struct.

## Common mistakes

- Accidentally shadowing a variable with `:=` inside an `if`, so the outer variable never changes. This is a common bug with `err`.
- Starting goroutines in a loop that capture the loop variable: fixed since Go 1.22, but still a trap in older code.
- Package-level mutable variables shared between goroutines without a lock.

## Exercises

1. Write `makeMultiplier(k int) func(int) int`. Make a doubler and a tripler.
2. Write a counter closure that also supports reset (return two functions).
3. Sort a slice of names by their last letter with `sort.Slice`.
4. Find and fix the shadowing bug: `var err error` outside an `if`, and `x, err := f()` inside it.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

func makeMultiplier(k int) func(int) int {
    return func(n int) int { return n * k }
}

func main() {
    double, triple := makeMultiplier(2), makeMultiplier(3)
    fmt.Println(double(5), triple(5), double(triple(5)))
}
```

```text
10 15 30
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import "fmt"

func counter() (next func() int, reset func()) {
    n := 0
    next = func() int { n++; return n }
    reset = func() { n = 0 }
    return
}

func main() {
    next, reset := counter()
    next()
    next()
    fmt.Println(next())
    reset()
    fmt.Println(next())
}
```

```text
3
1
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import (
    "fmt"
    "sort"
)

func main() {
    names := []string{"Asha", "Ravi", "Meera", "Sam", "Joe"}
    sort.SliceStable(names, func(i, j int) bool {
        a, b := names[i], names[j]
        return a[len(a)-1] < b[len(b)-1]
    })
    fmt.Println(names)
}
```

```text
[Asha Meera Joe Ravi Sam]
```

`SliceStable` keeps the old order of names with the same last letter. The function sees `names` although it is not a parameter: a closure.

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import (
    "errors"
    "fmt"
)

func f() (int, error) { return 0, errors.New("no connection") }

func main() {
    var err error
    if true {
        x, err := f() // new x AND new err
        _, _ = x, err
    }
    fmt.Println("broken:", err)

    if true {
        var x int
        x, err = f() // = changes the outer err
        _ = x
    }
    fmt.Println("fixed: ", err)
}
```

```text
broken: <nil>
fixed:  no connection
```

</details>

```questions
[B] What does scope mean?
The part of the program in which a name can be used. In Go, a pair of braces is a scope.
[B] What is an anonymous function?
A function without a name, written directly where it is needed. It can be stored in a variable, passed on, or called at once.
[I] What is a closure?
A function together with the variables that it uses from its surroundings. These variables stay alive as long as the function does.
[I] Does a closure capture the value or the variable?
The variable. If it changes later, the closure sees the new value, and changes made by the closure are visible outside.
[I] Why are changeable package-level variables a problem?
Any function can change them, so you cannot see from a call what it depends on. Tests influence each other, and goroutines can cause data races.
[I] What does a Go closure capture?
The variables themselves, not copies of their values. Changes made inside the closure are visible outside and the other way round, and captured variables live as long as the closure does.
[I] What is variable shadowing?
Declaring a new variable with the same name as one in an outer scope, usually with `:=` inside a block. Code inside the block then uses the new variable, and the outer one is left unchanged. Linters such as `staticcheck` or the `shadow` analyzer can find it.
[A] What do closures cost?
The captured variables usually move to the heap, and each call goes through a pointer. That is irrelevant in most code, and can matter in very hot loops.
```

```quiz
[
  {"q": "What does a Go closure capture?", "options": ["A copy of each value at creation time", "The variables themselves, so later changes are visible", "Nothing; Go has no closures"], "answer": 1, "why": "Go closures capture variables by reference, which is why the counter keeps counting."},
  {"q": "Where does a variable declared with := inside an if block exist?", "options": ["In the whole function", "Only inside that if block", "In the whole package"], "answer": 1, "why": "Go uses block scope."},
  {"q": "What is the type of a function that takes an int and returns a bool?", "options": ["func(int) bool", "fn<int, bool>", "function(int): bool"], "answer": 0, "why": "Function types are written like their signature."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| Scope unit | Function, class, module | Every `{ }` block |
| Change an outer variable | `global`, `nonlocal` | Just assign (closures capture variables) |
| Anonymous function | `lambda x: x * 2` | `func(x int) int { return x * 2 }` |
| Sort by key | `sorted(xs, key=len)` | `sort.Slice(xs, func(i, j int) bool {...})` |
:::
