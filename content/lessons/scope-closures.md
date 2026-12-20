Scope decides where a name can be seen. Functions in both languages are values: you can store them, pass them to other functions and return them. A function that remembers variables from where it was created is a **closure**.

## Where names live

Python looks names up in four places, in order: **L**ocal, **E**nclosing function, **G**lobal, **B**uilt-in (the LEGB rule). Go uses **block scope**: a name declared inside `{ }` exists only inside those braces.

```python
x = "global"

def outer():
    x = "enclosing"
    def inner():
        x = "local"
        print(x)          # local
    inner()
    print(x)              # enclosing

outer()
print(x)                  # global

if True:
    y = 10
print(y)                  # 10: if and for blocks do NOT create a new scope in Python
```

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

```python
count = 0

def bump():
    global count       # needed to REBIND a global name
    count += 1

def make_counter():
    n = 0
    def inc():
        nonlocal n     # rebind a variable of the enclosing function
        n += 1
        return n
    return inc

bump(); bump()
c = make_counter()
print(count, c(), c())  # 2 1 2
```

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

Each call to `make_counter` / `makeCounter` creates a fresh `n`, so two counters never share a count.

## Functions as values

```python
def shout(s):
    return s.upper() + "!"

def apply(f, value):
    return f(value)

say = shout                       # no brackets: the function itself
print(apply(say, "hi"))
square = lambda n: n * n          # a small anonymous function
print(list(map(square, [1, 2, 3])))
print(sorted(["kiwi", "fig", "banana"], key=len))
```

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

A function's type in Go is written like its signature: `func(string) string` takes a string and returns one.

## A closure in practice: a simple cache

```python
def memoize(f):
    cache = {}
    def wrapper(n):
        if n not in cache:
            cache[n] = f(n)
        return cache[n]
    return wrapper

@memoize                   # same as: fib = memoize(fib)
def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)

print(fib(60))             # instant, thanks to the cache
```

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

The `@memoize` line is a **decorator**: Python's shorthand for wrapping a function. Decorators get a full lesson in Part 5.

## Common mistakes

- **Python:** `UnboundLocalError` when a function assigns to a global name without `global`. Python treats the name as local for the whole function.
- **Python:** closures in a loop capture the variable, not its value: `[lambda: i for i in range(3)]` all return 2. Use `lambda i=i: i`.
- **Go:** accidentally shadowing a variable with `:=` inside an `if`, so the outer variable never changes.
- **Both:** overusing global variables. Pass values in and return results instead; it makes code easier to test.

## Practice

1. Write `make_multiplier(k)` that returns a function multiplying its input by `k`. Make a doubler and a tripler.
2. Write a counter closure with `increment`, `decrement` and `value` operations (return three functions, or a small struct in Go).
3. Sort a list of names by their last letter using a lambda (Python) and `sort.Slice` (Go).
4. Find and fix the shadowing bug: in Go, `err := nil` outside an `if` and `x, err := f()` inside it.

## Interview questions

<details><summary>What is a closure?</summary>

A function together with the variables it captured from the scope where it was defined. The captured variables stay alive as long as the function does, even after the outer function has returned.
</details>

<details><summary>Explain the LEGB rule.</summary>

Python looks up a name in the Local scope, then any Enclosing function scopes, then the module's Global scope, then Built-ins. Assigning to a name makes it local unless you declare it `global` or `nonlocal`.
</details>

```quiz
[
  {"q": "In Python, does a variable created inside an if block exist after the block?", "options": ["Yes", "No", "Only if declared with global"], "answer": 0, "why": "Python if and for blocks do not create a new scope; only functions, classes and modules do."},
  {"q": "What does a Go closure capture?", "options": ["A copy of each value at creation time", "The variables themselves, so later changes are visible", "Nothing; Go has no closures"], "answer": 1, "why": "Go closures capture variables by reference, which is why the counter keeps counting."},
  {"q": "Which keyword lets a nested Python function rebind a variable of its enclosing function?", "options": ["global", "nonlocal", "outer"], "answer": 1, "why": "nonlocal refers to the nearest enclosing function scope."}
]
```
