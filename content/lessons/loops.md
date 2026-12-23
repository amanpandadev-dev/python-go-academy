Loops repeat work: once for each item in a list, a fixed number of times, or while a condition holds.

## The problem it solves

A computer is not clever, but it never gets tired. Sending one mail by hand is easy. Sending ten thousand is a job for a **loop**: you describe the work once, and say how often or how long it should be repeated.

**An analogy.** A postman has a bag of letters. He takes one, brings it to the address, takes the next, until the bag is empty. He does not have a separate plan for every letter. He has *one* plan and a bag. Note the three parts: where do I begin, what do I do each time, and when do I stop? If a loop is wrong, it is always one of these three.

## One loop keyword: for

Go has only `for`, and it covers every kind of loop. The classic form has three parts: init; condition; post. Go 1.22+ can also range over an integer.

```go
package main

import "fmt"

func main() {
    for i := 0; i < 5; i++ {      // init; condition; post
        fmt.Print(i, " ")
    }
    fmt.Println()
    for i := 10; i > 0; i -= 3 {
        fmt.Print(i, " ")
    }
    fmt.Println()
    for i := range 3 {             // Go 1.22+: 0, 1, 2
        fmt.Print(i, " ")
    }
    fmt.Println()
}
```

## Looping over a collection

`range` gives the index and value of a slice, the key and value of a map, and the byte position and rune of a string. Use `_` for a value you do not need.

```go
package main

import "fmt"

func main() {
    fruits := []string{"apple", "mango", "kiwi"}
    for _, f := range fruits {        // _ skips the index
        fmt.Println(f)
    }
    for i, f := range fruits {
        fmt.Println(i, f)
    }
    prices := map[string]int{"apple": 120, "kiwi": 60}
    for name, price := range prices { // map order is random in Go
        fmt.Println(name, price)
    }
    for i, r := range "hi!" {         // i is the byte position, r is a rune
        fmt.Println(i, string(r))
    }
}
```

## while-style loops

A `for` with only a condition is a while loop; `for { }` with nothing loops forever.

```go
package main

import "fmt"

func main() {
    n := 5
    for n > 0 {                  // a for with only a condition is a while loop
        fmt.Print(n, " ")
        n--
    }
    fmt.Println("lift off")
}
```

## break, continue and labels

A **label** names an outer loop so `break` or `continue` can leave several loops at once.

```go
package main

import "fmt"

func main() {
    for n := 1; n < 20; n++ {
        if n%2 == 0 {
            continue
        }
        if n > 9 {
            break
        }
        fmt.Print(n, " ")
    }
    fmt.Println()

    grid := [][]int{{1, 2}, {3, -4}, {5, 6}}
outer:                               // a label names the outer loop
    for _, row := range grid {
        for _, v := range row {
            if v < 0 {
                fmt.Println("found a negative:", v)
                break outer          // leaves both loops at once
            }
        }
    }
}
```

## Nested loops

```go
package main

import "fmt"

func main() {
    for row := 1; row <= 3; row++ {
        for col := 1; col <= 3; col++ {
            fmt.Printf("%4d", row*col)
        }
        fmt.Println()
    }
}
```

## How fast is a loop?

A loop that runs once per item is **O(n)**: twice the data, twice the time. A loop inside a loop over the same data is **O(n²)**: twice the data, four times the time.

## Follow it with your finger

When a loop does not do what you want, write a small table. For this program:

```go
package main

import "fmt"

func main() {
    nums := []int{4, 9, 2}
    total := 0
    for i, n := range nums {
        total += n
        fmt.Println("i =", i, " n =", n, " total =", total)
    }
}
```

```text
i = 0  n = 4  total = 4
i = 1  n = 9  total = 13
i = 2  n = 2  total = 15
```

Each line is one round. `total` lives *outside* the loop, so it remembers its value. If you moved `total := 0` inside, it would start again from zero in every round. This is the most frequent mistake with loops.

## The three kinds of range

`range` works with nearly everything that has elements:

```go
package main

import (
    "fmt"
    "maps"
    "slices"
)

func main() {
    for i := range 3 { // a number: 0, 1, 2
        fmt.Print(i, " ")
    }
    fmt.Println()
    for i, r := range "hé!" { // text: position and character
        fmt.Printf("%d%c ", i, r)
    }
    fmt.Println()
    stock := map[string]int{"tea": 5, "rice": 2}
    for _, name := range slices.Sorted(maps.Keys(stock)) { // a map in a fixed order
        fmt.Print(name, "=", stock[name], " ")
    }
    fmt.Println()
}
```

```text
0 1 2
0h 1é 3!
rice=2 tea=5
```

Go mixes the order of a map on purpose, so that nobody relies on it. If the order matters, sort the keys first, as above.

## The element is a copy

```go
package main

import "fmt"

type Product struct {
    Name  string
    Price int
}

func main() {
    list := []Product{{"tea", 100}, {"rice", 60}}
    for _, p := range list {
        p.Price += 10 // changes only the copy
    }
    fmt.Println(list)
    for i := range list {
        list[i].Price += 10 // changes the original
    }
    fmt.Println(list)
}
```

```text
[{tea 100} {rice 60}]
[{tea 110} {rice 70}]
```

`p` is a copy of the element, like a photo of it. Drawing on the photo does not change the person. If you want to change something, go through the index.

## Removing while you walk

If you delete elements from a slice while you walk through it, the others move up, and you jump over one. Collect what you want to keep instead:

```go
package main

import (
    "fmt"
    "slices"
)

func main() {
    nums := []int{5, 8, 8, 3, 10}
    var odd []int
    for _, n := range nums {
        if n%2 != 0 {
            odd = append(odd, n)
        }
    }
    fmt.Println(odd)
    nums = slices.DeleteFunc(nums, func(n int) bool { return n%2 == 0 }) // the ready-made way
    fmt.Println(nums)
}
```

```text
[5 3]
[5 3]
```

Deleting from a *map* during `range` is allowed in Go, by the way.

## Loops inside loops: count the work

Two nested loops over 1,000 elements do a million rounds. With 100,000 elements it is ten billion, and your program seems to hang. Look at this comparison:

```go
package main

import "fmt"

func main() {
    a, b := make([]int, 3000), make([]int, 3000)
    for i := range a {
        a[i], b[i] = i, i*2
    }
    steps, common := 0, 0
    for _, x := range a {
        for _, y := range b {
            steps++
            if x == y {
                common++
                break
            }
        }
    }
    fmt.Println("nested:", common, "found in", steps, "steps")

    inB := map[int]bool{}
    for _, y := range b {
        inB[y] = true
    }
    common = 0
    for _, x := range a {
        if inB[x] {
            common++
        }
    }
    fmt.Println("with a map:", common, "found in", len(a)+len(b), "steps")
}
```

```text
nested: 1500 found in 5625750 steps
with a map: 1500 found in 6000 steps
```

The result is the same, and the second way needs a thousand times fewer steps. Whenever you see a loop that only *searches* inside another loop, think of a map.

## Real-world use: try again

A connection to another service fails now and then. Programs try it a few times, with a growing pause. This loop has two exits: success, or no attempts left:

```go
package main

import (
    "errors"
    "fmt"
    "time"
)

func main() {
    calls := 0
    send := func() error { // fails twice, then works
        calls++
        if calls < 3 {
            return errors.New("timeout")
        }
        return nil
    }
    pause := 10 * time.Millisecond
    for attempt := 1; attempt <= 5; attempt++ {
        err := send()
        if err == nil {
            fmt.Println("sent with attempt", attempt)
            break
        }
        fmt.Println("attempt", attempt, "failed:", err, "- waiting", pause)
        time.Sleep(pause)
        pause *= 2
    }
}
```

```text
attempt 1 failed: timeout - waiting 10ms
attempt 2 failed: timeout - waiting 20ms
sent with attempt 3
```

## Common mistakes

- Expecting map loops to run in insertion order. Go randomises map order; sort the keys if order matters.
- Changing `v` in `for _, v := range items` changes a copy. Write `items[i] = ...`.
- Before Go 1.22, every iteration shared one loop variable, so closures and goroutines saw the last value. Go 1.22+ gives each iteration its own copy.
- Forgetting to change the condition variable in a while-style loop.

## Exercises

1. Print the sum of all numbers from 1 to 100 that are divisible by 3 or 5.
2. Print a right-angled triangle of `*` with 5 rows.
3. Find the first number above 1000 that is divisible by 7, 11 and 13, using `break`.
4. Count the vowels in a sentence by ranging over its runes.
5. Print FizzBuzz for 1 to 30.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

func main() {
    sum := 0
    for n := 1; n <= 100; n++ {
        if n%3 == 0 || n%5 == 0 {
            sum += n
        }
    }
    fmt.Println(sum)
}
```

```text
2418
```

Numbers such as 15 are divisible by both, and with `||` they are still counted only once.

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "fmt"
    "strings"
)

func main() {
    for row := 1; row <= 5; row++ {
        fmt.Println(strings.Repeat("*", row))
    }
}
```

```text
*
**
***
****
*****
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

func main() {
    for n := 1001; ; n++ {
        if n%7 == 0 && n%11 == 0 && n%13 == 0 {
            fmt.Println(n)
            break
        }
    }
}
```

```text
1001
```

7 × 11 × 13 is 1001, so the very first number is already the answer.

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import (
    "fmt"
    "strings"
)

func main() {
    count := 0
    for _, r := range strings.ToLower("Go is a great language") {
        if strings.ContainsRune("aeiou", r) {
            count++
        }
    }
    fmt.Println(count)
}
```

```text
9
```

</details>

<details><summary>Solution to exercise 5</summary>

```go
package main

import "fmt"

func main() {
    for n := 1; n <= 30; n++ {
        switch {
        case n%15 == 0:
            fmt.Print("FizzBuzz ")
        case n%3 == 0:
            fmt.Print("Fizz ")
        case n%5 == 0:
            fmt.Print("Buzz ")
        default:
            fmt.Print(n, " ")
        }
    }
    fmt.Println()
}
```

```text
1 2 Fizz 4 Buzz Fizz 7 8 Fizz Buzz 11 Fizz 13 14 FizzBuzz 16 17 Fizz 19 Buzz Fizz 22 23 Fizz Buzz 26 Fizz 28 29 FizzBuzz
```

The check for 15 has to come first. Otherwise, "Fizz" would already have won.

</details>

```questions
[B] Which loop keywords does Go have?
Only `for`. It covers counting loops, loops with a condition, endless loops, and going through collections with `range`.
[B] What is the difference between break and continue?
`break` leaves the loop completely. `continue` only skips the rest of this round and goes on with the next one.
[B] How do you write a while loop in Go?
Use `for condition { }`. Go has no `while` keyword; `for` with only a condition does the same job, and `for { }` loops forever.
[B] Why is iterating a Go map in a random order?
Go deliberately randomises map iteration so programs cannot depend on an order the implementation does not promise. Sort the keys to get a stable order.
[I] Why does changing p in for _, p := range list have no effect on the list?
`p` is a copy of the element. Use the index, `list[i].Price = ...`, or store pointers in the slice.
[I] How do you leave two nested loops at once?
With a label before the outer loop and `break label`. Often it is clearer to move the loops into a function and use `return`.
[I] What changed with the loop variable in Go 1.22?
Every round now gets its own variable. Before that, all rounds shared one, and goroutines or closures started in the loop often saw only the last value.
[A] How can you make your own type work with range?
Since Go 1.23, `range` accepts iterator functions such as `func(yield func(T) bool)`. Return one from a method, usually called `All`.
```

```quiz
[
  {"q": "How many loop keywords does Go have?", "options": ["One: for", "Two: for and while", "Three: for, while and do"], "answer": 0, "why": "Go's for covers counting, while-style and endless loops."},
  {"q": "What does for i, r := range \"héllo\" give as r?", "options": ["Bytes", "Runes (characters)", "Strings"], "answer": 1, "why": "Ranging over a string decodes UTF-8 and yields runes."},
  {"q": "What does break outer do inside nested loops labelled outer?", "options": ["Leaves only the inner loop", "Leaves both loops", "Restarts the outer loop"], "answer": 1, "why": "A labelled break exits the named loop."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| Count 0..4 | `for i in range(5):` | `for i := 0; i < 5; i++ {` or `for i := range 5 {` |
| Items | `for x in items:` | `for _, x := range items {` |
| Index and item | `enumerate(items)` | `for i, x := range items` |
| While | `while cond:` | `for cond {` |
| Forever | `while True:` | `for {` |
:::
