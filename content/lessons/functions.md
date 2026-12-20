A function is a named block of code you can call again and again. It takes inputs (parameters), does some work, and can return results.

::: python
## Defining and calling

`def` defines a function. A string on the first line, the **docstring**, documents it and shows in `help()`.

```python
def greet(name):
    """Return a greeting for name."""   # a docstring describes the function
    return "Hello, " + name

print(greet("Asha"))
```

## Returning several values

Python returns one object, but that object can be a tuple, which you unpack:

```python
def min_max(nums):
    return min(nums), max(nums)      # really returns one tuple

lo, hi = min_max([4, 9, 1])
print(lo, hi)
```

## Default and keyword arguments

Parameters can have default values, and callers can name arguments to skip some or pass them in any order.

```python
def make_tea(sugar=1, milk=True):
    return f"tea with {sugar} sugar, milk={milk}"

print(make_tea())                  # uses both defaults
print(make_tea(2))
print(make_tea(milk=False))        # name an argument to skip others
```

## Any number of arguments

`*args` collects extra positional arguments into a tuple; `**kwargs` collects extra keyword arguments into a dict. `*` and `**` also spread a list or dict into a call.

```python
def total(*nums):                  # extra positional arguments arrive as a tuple
    return sum(nums)

def show(**info):                  # extra keyword arguments arrive as a dict
    for k, v in info.items():
        print(k, "=", v)

print(total(1, 2, 3))
values = [4, 5]
print(total(*values))              # * spreads a list into arguments
show(name="Asha", city="Pune")
```

## How arguments are passed

Python passes a reference to each object. A function can change a **mutable** object you pass in (a list, dict or object), but assigning a new value to the parameter never affects the caller.

```python
def change(nums, n):
    nums.append(99)   # the caller sees this: both names refer to one list
    n += 1            # the caller does not see this: n is rebound to a new int

items, count = [1], 5
change(items, count)
print(items, count)   # [1, 99] 5
```

## Recursion

A recursive function calls itself on a smaller problem until it reaches a **base case**. Open this in the Code Lab and press **Debug** to watch the call stack grow and shrink.

```python
def factorial(n):
    if n <= 1:            # base case
        return 1
    return n * factorial(n - 1)

print(factorial(5))       # 120
```

Python stops recursion after about 1,000 nested calls with `RecursionError`.

## Common mistakes

- A mutable default argument, `def add(x, items=[])`, is created once and shared by every call. Use `items=None` and create the list inside.
- Forgetting `return`: the function then returns `None`.
- Calling a function without brackets (`greet` instead of `greet()`) refers to the function itself instead of calling it.

## Practice

1. Write `is_prime(n)` and print the primes below 50.
2. Write a function that returns both the sum and the average of a list.
3. Write `power(base, exp)` recursively.
4. Write `describe(**kwargs)` that prints each key and value sorted by key.

## Interview questions

<details><summary>Is Python pass-by-value or pass-by-reference?</summary>

Neither, exactly. Python passes references to objects by value ("pass by assignment"). A function can change a mutable object you pass, but rebinding the parameter never affects the caller.
</details>

<details><summary>What are *args and **kwargs?</summary>

`*args` gathers extra positional arguments into a tuple and `**kwargs` gathers extra keyword arguments into a dict. They let a function accept any number of arguments, and are common in wrappers and decorators.
</details>

```quiz-python
[
  {"q": "What does a Python function return if it has no return statement?", "options": ["0", "None", "An error"], "answer": 1, "why": "Python functions return None by default."},
  {"q": "Why is def f(items=[]) dangerous?", "options": ["Lists cannot be defaults", "The same list is shared by every call", "It is slow"], "answer": 1, "why": "Defaults are evaluated once, when the function is defined."},
  {"q": "How do you pass the list nums as separate arguments to total(*nums)?", "options": ["total(nums)", "total(*nums)", "total(**nums)"], "answer": 1, "why": "* spreads a sequence into positional arguments."}
]
```
:::

::: go
## Defining and calling

`func` defines a function. Every parameter has a type written after its name, and the return type comes last. Parameters of the same type can share it: `func add(a, b int) int`.

```go
package main

import "fmt"

// greet returns a greeting for name.
func greet(name string) string { // parameter type after the name, return type at the end
    return "Hello, " + name
}

func main() {
    fmt.Println(greet("Asha"))
}
```

## Returning several values

Go functions can return several values. This is how Go returns a result and an error together.

```go
package main

import "fmt"

func minMax(nums []int) (int, int) {
    lo, hi := nums[0], nums[0]
    for _, n := range nums {
        if n < lo {
            lo = n
        }
        if n > hi {
            hi = n
        }
    }
    return lo, hi
}

func main() {
    lo, hi := minMax([]int{4, 9, 1})
    fmt.Println(lo, hi)
    _, onlyHi := minMax([]int{2, 7}) // _ throws away a value you do not need
    fmt.Println(onlyHi)
}
```

Return values can also be **named**. They start at their zero values, and a bare `return` sends them back:

```go
package main

import "fmt"

func divide(a, b int) (quotient, remainder int) {
    quotient = a / b
    remainder = a % b
    return
}

func main() {
    fmt.Println(divide(17, 5))
}
```

## No default arguments

Go has no default or keyword arguments. Common patterns are separate functions, or a struct of options whose missing fields get zero values:

```go
package main

import "fmt"

type TeaOptions struct {
    Sugar int
    Milk  bool
}

func makeTea(o TeaOptions) string {
    return fmt.Sprintf("tea with %d sugar, milk=%v", o.Sugar, o.Milk)
}

func main() {
    fmt.Println(makeTea(TeaOptions{Sugar: 1, Milk: true}))
    fmt.Println(makeTea(TeaOptions{Sugar: 2})) // Milk gets its zero value, false
}
```

## Any number of arguments

A **variadic** parameter `nums ...int` collects extra arguments into a slice. `slice...` spreads a slice into a call.

```go
package main

import "fmt"

func total(nums ...int) int {       // nums is a []int inside the function
    sum := 0
    for _, n := range nums {
        sum += n
    }
    return sum
}

func main() {
    fmt.Println(total(1, 2, 3))
    values := []int{4, 5}
    fmt.Println(total(values...))   // ... spreads a slice into arguments
}
```

## How arguments are passed

Go always passes a **copy**. Copying a slice copies its small header, so the function still shares the same array. To let a function change the caller's variable, pass a **pointer**: `&x` takes the address, and `*p` reads or writes through it.

```go
package main

import "fmt"

func change(nums []int, n int, p *int) {
    nums[0] = 99 // the caller sees this: the slice shares its array
    n++          // the caller does not see this: n is a copy
    *p += 1      // the caller sees this: p points to the caller's variable
}

func main() {
    items, count, other := []int{1}, 5, 5
    change(items, count, &other)
    fmt.Println(items, count, other) // [99] 5 6
}
```

## Recursion

```go
package main

import "fmt"

func factorial(n int) int {
    if n <= 1 {
        return 1
    }
    return n * factorial(n-1)
}

func main() {
    fmt.Println(factorial(5))
}
```

## defer

`defer` schedules a call to run when the surrounding function returns, even if it returns early. It is used for cleanup such as closing files. Deferred calls run in reverse order.

```go
package main

import "fmt"

func main() {
    defer fmt.Println("runs last")
    defer fmt.Println("runs second") // deferred calls run in reverse order
    fmt.Println("runs first")
}
```

## Common mistakes

- Ignoring one of several return values without `_`: `x := f()` fails to compile if `f` returns two values.
- Expecting a function to change an `int` or struct argument without passing a pointer.
- Forgetting the type of each parameter group: `func f(a, b)` does not compile.
- Deferring inside a long loop: the calls pile up until the function ends.

## Practice

1. Write `isPrime(n int) bool` and print the primes below 50.
2. Write a function that returns both the sum and the average of a slice.
3. Write `power(base, exp int) int` recursively.
4. Write `swap(a, b *int)` that swaps two variables through pointers.

## Interview questions

<details><summary>When should a Go function take a pointer?</summary>

When it must change the caller's value, when the value is large and copying it would be wasteful, or for consistency when other methods on the type use pointer receivers.
</details>

<details><summary>When do deferred calls run, and with which argument values?</summary>

When the surrounding function returns, in last-in, first-out order. The arguments of a deferred call are evaluated immediately, when the `defer` line runs, not when the call finally happens.
</details>

```quiz-go
[
  {"q": "How do you pass a slice nums to a Go function declared as f(vals ...int)?", "options": ["f(nums)", "f(nums...)", "f(*nums)"], "answer": 1, "why": "The ... after the slice spreads it into the variadic parameter."},
  {"q": "In Go, which call lets a function change the caller's int x?", "options": ["f(x)", "f(&x) with a parameter of type *int", "f(x...)"], "answer": 1, "why": "Passing the address lets the function write through the pointer."},
  {"q": "In which order do three deferred calls run?", "options": ["The order they were deferred", "Reverse order", "Random order"], "answer": 1, "why": "Deferred calls are stacked: last in, first out."}
]
```
:::

::: compare
| | Python | Go |
| --- | --- | --- |
| Define | `def add(a, b):` | `func add(a, b int) int {` |
| Several results | Return a tuple | Multiple return values |
| Defaults | `def f(x=1)` | None; use an options struct |
| Any number of args | `*args`, `**kwargs` | `nums ...int` |
| Change caller's value | Mutate a passed object | Pass a pointer |
| Cleanup | `try/finally`, `with` | `defer` |
:::
