Scope decides where a name can be seen. Functions are values: you can store them, pass them to other functions and return them. A function that remembers variables from where it was created is a **closure**.

::: python
## Where names live: the LEGB rule

Python looks a name up in four places, in order: **L**ocal (the current function), **E**nclosing functions, **G**lobal (the module) and **B**uilt-in. Only functions, classes and modules create a new scope; `if` and `for` blocks do not.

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

## Changing outer variables

Assigning to a name inside a function makes it local. To rebind a module-level name, declare it `global`; to rebind a variable of an enclosing function, declare it `nonlocal`.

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

Each call to `make_counter` creates a fresh `n`, so two counters never share a count.

## Functions as values

A function name without brackets is the function itself. `lambda` makes a small one-expression function, often passed as a `key`.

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

## A closure in practice: a cache

The `@memoize` line is a **decorator**: shorthand for `fib = memoize(fib)`. Decorators get a full lesson in Part 5.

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

## Common mistakes

- `UnboundLocalError` when a function assigns to a global name without `global`: Python treats the name as local for the whole function.
- Closures in a loop capture the variable, not its value: `[lambda: i for i in range(3)]` all return 2. Use `lambda i=i: i`.
- Overusing global variables. Pass values in and return results instead; it makes code easier to test.

## Practice

1. Write `make_multiplier(k)` that returns a function multiplying its input by `k`. Make a doubler and a tripler.
2. Write a counter closure that also supports reset.
3. Sort a list of names by their last letter using a lambda.

## Interview questions

<details><summary>Explain the LEGB rule.</summary>

Python looks up a name in the Local scope, then any Enclosing function scopes, then the module's Global scope, then Built-ins. Assigning to a name makes it local unless you declare it `global` or `nonlocal`.
</details>

<details><summary>What is a closure?</summary>

A function together with the variables it captured from the scope where it was defined. The captured variables stay alive as long as the function does, even after the outer function has returned.
</details>

```quiz-python
[
  {"q": "In Python, does a variable created inside an if block exist after the block?", "options": ["Yes", "No", "Only if declared with global"], "answer": 0, "why": "Python if and for blocks do not create a new scope; only functions, classes and modules do."},
  {"q": "Which keyword lets a nested Python function rebind a variable of its enclosing function?", "options": ["global", "nonlocal", "outer"], "answer": 1, "why": "nonlocal refers to the nearest enclosing function scope."},
  {"q": "What is lambda x: x * 2?", "options": ["A variable", "A small anonymous function", "A loop"], "answer": 1, "why": "lambda creates a one-expression function without a name."}
]
```
:::

::: go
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

## Common mistakes

- Accidentally shadowing a variable with `:=` inside an `if`, so the outer variable never changes. This is a common bug with `err`.
- Starting goroutines in a loop that capture the loop variable: fixed since Go 1.22, but still a trap in older code.
- Package-level mutable variables shared between goroutines without a lock.

## Practice

1. Write `makeMultiplier(k int) func(int) int`. Make a doubler and a tripler.
2. Write a counter closure that also supports reset (return two functions).
3. Sort a slice of names by their last letter with `sort.Slice`.
4. Find and fix the shadowing bug: `var err error` outside an `if`, and `x, err := f()` inside it.

## Interview questions

<details><summary>What does a Go closure capture?</summary>

The variables themselves, not copies of their values. Changes made inside the closure are visible outside and the other way round, and captured variables live as long as the closure does.
</details>

<details><summary>What is variable shadowing?</summary>

Declaring a new variable with the same name as one in an outer scope, usually with `:=` inside a block. Code inside the block then uses the new variable, and the outer one is left unchanged. Linters such as `staticcheck` or the `shadow` analyzer can find it.
</details>

```quiz-go
[
  {"q": "What does a Go closure capture?", "options": ["A copy of each value at creation time", "The variables themselves, so later changes are visible", "Nothing; Go has no closures"], "answer": 1, "why": "Go closures capture variables by reference, which is why the counter keeps counting."},
  {"q": "Where does a variable declared with := inside an if block exist?", "options": ["In the whole function", "Only inside that if block", "In the whole package"], "answer": 1, "why": "Go uses block scope."},
  {"q": "What is the type of a function that takes an int and returns a bool?", "options": ["func(int) bool", "fn<int, bool>", "function(int): bool"], "answer": 0, "why": "Function types are written like their signature."}
]
```
:::

::: compare
| | Python | Go |
| --- | --- | --- |
| Scope unit | Function, class, module | Every `{ }` block |
| Change an outer variable | `global`, `nonlocal` | Just assign (closures capture variables) |
| Anonymous function | `lambda x: x * 2` | `func(x int) int { return x * 2 }` |
| Sort by key | `sorted(xs, key=len)` | `sort.Slice(xs, func(i, j int) bool {...})` |
:::
