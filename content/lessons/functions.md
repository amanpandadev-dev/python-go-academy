A function is a named block of code you can call again and again. It takes inputs (parameters), does some work, and can return results.

## The problem it solves

Without functions, a program is one long text. If you need the same calculation in five places, you copy it five times, and when the tax changes, you forget the fourth place. A **function** gives a piece of work a name. You write it once, test it once, and use it everywhere.

**An analogy.** In a restaurant you say "one masala dosa, please". You do not explain how to make the batter. The name stands for the whole work. You give something in (the order), you get something out (the plate), and what happens in the kitchen is not your concern. If the cook finds a better recipe, you do not have to order differently.

That is the real purpose of functions. It is less about saving lines, and more about **being allowed to forget details**.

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

## What happens during a call

```go
package main

import "fmt"

func addTax(price float64) float64 {
    result := price * 1.18
    return result
}

func main() {
    p := 100.0
    total := addTax(p)
    fmt.Println(p, total)
}
```

```text
100 118
```

1. Go evaluates `p` and *copies* 100 into the parameter `price`.
2. The function gets its own small workspace, with `price` and `result`.
3. `return` hands the value back and clears the workspace.
4. In `main`, the value is stored in `total`. Nobody has changed `p`.

`result` does not exist outside of the function. That is an advantage: two functions can use the same names without disturbing each other.

## One function, one task

Try to describe your function in one sentence, without "and". "Reads the file *and* calculates the average *and* prints it" is three functions:

```go
package main

import (
    "fmt"
    "strconv"
    "strings"
)

func parse(text string) ([]float64, error) {
    var nums []float64
    for _, f := range strings.Fields(text) {
        n, err := strconv.ParseFloat(f, 64)
        if err != nil {
            return nil, fmt.Errorf("%q is not a number", f)
        }
        nums = append(nums, n)
    }
    return nums, nil
}

func average(nums []float64) (float64, bool) {
    if len(nums) == 0 {
        return 0, false // there is no average of nothing
    }
    sum := 0.0
    for _, n := range nums {
        sum += n
    }
    return sum / float64(len(nums)), true
}

func main() {
    nums, err := parse("4 8 9")
    if err != nil {
        fmt.Println(err)
        return
    }
    if avg, ok := average(nums); ok {
        fmt.Printf("average %.2f\n", avg)
    }
}
```

```text
average 7.00
```

Only `main` prints. So you can use `average` tomorrow in a web service, and you can test it with three lines. Functions that calculate should not print, and functions that print should not calculate.

## Handing over a function

A function is a value, just like a number. So you can give one to another function, and say *what* it should do at a certain point:

```go
package main

import "fmt"

func filter(nums []int, keep func(int) bool) []int {
    var out []int
    for _, n := range nums {
        if keep(n) {
            out = append(out, n)
        }
    }
    return out
}

func main() {
    nums := []int{3, 8, 12, 5, 20}
    even := func(n int) bool { return n%2 == 0 }
    fmt.Println(filter(nums, even))
    fmt.Println(filter(nums, func(n int) bool { return n > 10 }))
}
```

```text
[8 12 20]
[12 20]
```

The loop is written once, and the rule comes from outside.

## defer: tidy up where you open

With `defer` you write the cleaning up directly below the opening. So you cannot forget it, no matter how many `return` follow. Two details are often asked for:

```go
package main

import (
    "errors"
    "fmt"
)

func work() (err error) {
    defer fmt.Println("3. closed")
    n := 1
    defer fmt.Println("2. n was", n) // the value is taken now
    n = 5
    defer func() { // a function sees the value at the end
        fmt.Println("1. n is", n)
    }()
    if n > 3 {
        return errors.New("stopped early")
    }
    return nil
}

func main() {
    fmt.Println("result:", work())
}
```

```text
1. n is 5
2. n was 1
3. closed
result: stopped early
```

They run in reverse order: what was opened last is closed first. And the arguments are evaluated at the line with `defer`, not at the end.

## Real-world use: measuring time

A small trick that you will find in many projects. The function `timed` returns another function, and the second pair of brackets calls it at the end:

```go
package main

import (
    "fmt"
    "time"
)

func timed(name string) func() {
    start := time.Now()
    return func() {
        if d := time.Since(start); d > 20*time.Millisecond {
            fmt.Println(name, "was slow")
        }
    }
}

func report() {
    defer timed("report")()
    time.Sleep(30 * time.Millisecond)
}

func main() {
    report()
}
```

```text
report was slow
```

## Common mistakes

- Ignoring one of several return values without `_`: `x := f()` fails to compile if `f` returns two values.
- Expecting a function to change an `int` or struct argument without passing a pointer.
- Forgetting the type of each parameter group: `func f(a, b)` does not compile.
- Deferring inside a long loop: the calls pile up until the function ends.

## Exercises

1. Write `isPrime(n int) bool` and print the primes below 50.
2. Write a function that returns both the sum and the average of a slice.
3. Write `power(base, exp int) int` recursively.
4. Write `swap(a, b *int)` that swaps two variables through pointers.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

func isPrime(n int) bool {
    if n < 2 {
        return false
    }
    for d := 2; d*d <= n; d++ {
        if n%d == 0 {
            return false
        }
    }
    return true
}

func main() {
    for n := range 50 {
        if isPrime(n) {
            fmt.Print(n, " ")
        }
    }
    fmt.Println()
}
```

```text
2 3 5 7 11 13 17 19 23 29 31 37 41 43 47
```

It is enough to test up to the square root. If 91 has the divisor 13, it also has the smaller one, 7.

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import "fmt"

func stats(nums []int) (sum int, avg float64) {
    for _, n := range nums {
        sum += n
    }
    if len(nums) > 0 {
        avg = float64(sum) / float64(len(nums))
    }
    return sum, avg
}

func main() {
    fmt.Println(stats([]int{4, 8, 9}))
    fmt.Println(stats(nil))
}
```

```text
21 7
0 0
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

func power(base, exp int) int {
    if exp == 0 {
        return 1
    }
    half := power(base, exp/2)
    if exp%2 == 0 {
        return half * half
    }
    return half * half * base
}

func main() {
    fmt.Println(power(2, 10), power(3, 5), power(7, 0))
}
```

```text
1024 243 1
```

The simple version `base * power(base, exp-1)` is correct too. This one halves the exponent each time, and needs only about 10 steps for an exponent of 1000.

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import "fmt"

func swap(a, b *int) {
    *a, *b = *b, *a
}

func main() {
    x, y := 1, 2
    swap(&x, &y)
    fmt.Println(x, y)
}
```

```text
2 1
```

</details>

```questions
[B] What is the difference between a parameter and an argument?
The parameter is the name in the definition, the argument is the value you pass in the call. In `func f(n int)` and `f(5)`, `n` is the parameter and 5 the argument.
[B] How does Go return an error from a function?
As the last return value, of the type `error`. `nil` means that everything went well.
[B] What does nums ...int mean?
The function takes any number of ints. Inside, `nums` is a slice. With `f(list...)` you pass an existing slice.
[B] When should a Go function take a pointer?
When it must change the caller's value, when the value is large and copying it would be wasteful, or for consistency when other methods on the type use pointer receivers.
[B] When do deferred calls run, and with which argument values?
When the surrounding function returns, in last-in, first-out order. The arguments of a deferred call are evaluated immediately, when the `defer` line runs, not when the call finally happens.
[I] Are slices passed by value or by reference?
By value, but the value is a small header with a pointer to the array. So changes to elements are visible outside, while an `append` may not be.
[I] What are named return values good for?
They document what is returned, and a deferred function can still change them, for example to add context to an error. Do not use bare returns in long functions.
[A] What is a pure function, and why does it help?
Its result depends only on its arguments, and it changes nothing outside. It is easy to test, safe to call from several goroutines, and its results can be cached.
```

```quiz
[
  {"q": "How do you pass a slice nums to a Go function declared as f(vals ...int)?", "options": ["f(nums)", "f(nums...)", "f(*nums)"], "answer": 1, "why": "The ... after the slice spreads it into the variadic parameter."},
  {"q": "In Go, which call lets a function change the caller's int x?", "options": ["f(x)", "f(&x) with a parameter of type *int", "f(x...)"], "answer": 1, "why": "Passing the address lets the function write through the pointer."},
  {"q": "In which order do three deferred calls run?", "options": ["The order they were deferred", "Reverse order", "Random order"], "answer": 1, "why": "Deferred calls are stacked: last in, first out."}
]
```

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
