A function is a named block of code you can call again and again. Functions take inputs (parameters), do some work, and can return results. Go functions can return several values at once, which is how Go reports errors.

## Defining and calling

```python
def greet(name):
    """Return a greeting for name."""   # a docstring describes the function
    return "Hello, " + name

print(greet("Asha"))
```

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

Go needs a type for every parameter and the return value. Parameters of the same type can share it: `func add(a, b int) int`.

## Returning several values

```python
def min_max(nums):
    return min(nums), max(nums)      # really returns one tuple

lo, hi = min_max([4, 9, 1])
print(lo, hi)
```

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

Go can also **name** its return values. They start at their zero values, and a bare `return` sends them back:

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

## Default and keyword arguments (Python)

```python
def make_tea(sugar=1, milk=True):
    return f"tea with {sugar} sugar, milk={milk}"

print(make_tea())                  # uses both defaults
print(make_tea(2))
print(make_tea(milk=False))        # name an argument to skip others
```

Go has no default or keyword arguments. Common Go patterns are separate functions, or a struct of options:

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

Both languages pass a **copy** of what you give the function. The difference is what gets copied.

```python
def change(nums, n):
    nums.append(99)   # the caller sees this: both names refer to one list
    n += 1            # the caller does not see this: n is rebound to a new int

items, count = [1], 5
change(items, count)
print(items, count)   # [1, 99] 5
```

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

In Go, `&other` gives the **address** of `other`, and `*p` reads or writes the value at that address. Use a pointer when a function must change the caller's variable, or to avoid copying a large struct.

## Recursion

A recursive function calls itself on a smaller problem until it reaches a **base case**.

```python
def factorial(n):
    if n <= 1:            # base case
        return 1
    return n * factorial(n - 1)

print(factorial(5))       # 120
```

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

Open this example in the Code Lab and press **Debug** to watch the call stack grow and shrink.

## defer (Go)

`defer` schedules a call to run when the surrounding function returns. It is used for cleanup, such as closing files. Python uses `try/finally` or `with` for the same job.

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

- **Python:** a mutable default argument, `def add(x, items=[])`, is shared by every call. Use `items=None` and create the list inside.
- **Python:** forgetting `return`. The function then returns `None`.
- **Go:** ignoring one of several return values without `_`: `x := f()` fails if `f` returns two values.
- **Go:** expecting a function to change a struct or int argument without passing a pointer.
- **Both:** recursion without a reachable base case never stops; Python raises `RecursionError` after about 1,000 calls.

## Practice

1. Write `is_prime(n)` / `isPrime(n int) bool` and print the primes below 50.
2. Write a function that returns both the sum and the average of a list.
3. Write `power(base, exp)` recursively.
4. In Go, write `swap(a, b *int)` that swaps two variables through pointers.
5. In Python, write `describe(**kwargs)` that prints each key and value sorted by key.

## Interview questions

<details><summary>Is Python pass-by-value or pass-by-reference?</summary>

Neither, exactly. Python passes references to objects by value ("pass by assignment"). A function can change a mutable object you pass, but assigning a new value to the parameter never affects the caller.
</details>

<details><summary>When should a Go function take a pointer?</summary>

When it must change the caller's value, when the value is large and copying it would be wasteful, or for consistency when other methods on the type use pointer receivers.
</details>

```quiz
[
  {"q": "What does a Python function return if it has no return statement?", "options": ["0", "None", "An error"], "answer": 1, "why": "Python functions return None by default."},
  {"q": "How do you pass a slice nums to a Go function declared as f(vals ...int)?", "options": ["f(nums)", "f(nums...)", "f(*nums)"], "answer": 1, "why": "The ... after the slice spreads it into the variadic parameter."},
  {"q": "In Go, which call lets a function change the caller's int x?", "options": ["f(x)", "f(&x) with a parameter of type *int", "f(x...)"], "answer": 1, "why": "Passing the address lets the function write through the pointer."}
]
```
