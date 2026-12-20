Loops repeat work: once for each item in a list, a fixed number of times, or while a condition holds.

::: python
## Counting with range

`range(stop)`, `range(start, stop)` and `range(start, stop, step)` produce numbers up to, but not including, `stop`.

```python
for i in range(5):            # 0, 1, 2, 3, 4
    print(i, end=" ")
print()
for i in range(10, 0, -3):    # start, stop (excluded), step: 10 7 4 1
    print(i, end=" ")
print()
```

## Looping over a collection

Python's `for` walks straight over the items of any collection. `enumerate` adds the index; `.items()` gives keys and values of a dict.

```python
fruits = ["apple", "mango", "kiwi"]
for f in fruits:
    print(f)
for i, f in enumerate(fruits):        # index and value
    print(i, f)
prices = {"apple": 120, "kiwi": 60}
for name, price in prices.items():
    print(name, price)
for ch in "hi!":
    print(ch)
```

## while loops

```python
n = 5
while n > 0:
    print(n, end=" ")
    n -= 1
print("lift off")
```

An endless loop is `while True:`; leave it with `break`.

## break, continue and for-else

`continue` skips to the next round; `break` leaves the loop. A loop's `else` block runs only if the loop finished **without** `break`, which is handy for searches.

```python
for n in range(1, 20):
    if n % 2 == 0:
        continue          # skip even numbers
    if n > 9:
        break             # stop the loop
    print(n, end=" ")
print()

# for-else: the else runs only if the loop did not break
for n in [3, 5, 7]:
    if n % 2 == 0:
        print("found an even number")
        break
else:
    print("no even numbers")
```

## Nested loops

```python
for row in range(1, 4):
    line = ""
    for col in range(1, 4):
        line += f"{row * col:4}"
    print(line)
```

## How fast is a loop?

A loop that runs once per item is **O(n)**: twice the data, twice the time. A loop inside a loop over the same data is **O(n²)**: twice the data, four times the time.

## Common mistakes

- `range(1, 10)` stops at 9. The end value is excluded.
- Changing a list while looping over it skips items. Loop over a copy (`for x in items[:]`) or build a new list.
- Writing `for i in range(len(items))` when you only need the items. Write `for item in items`.
- Forgetting to change the condition variable in a `while` loop creates an endless loop.

## Practice

1. Print the sum of all numbers from 1 to 100 that are divisible by 3 or 5.
2. Print a right-angled triangle of `*` with 5 rows.
3. Find the first number above 1000 that is divisible by 7, 11 and 13, using `break`.
4. Count the vowels in a sentence.
5. Print FizzBuzz for 1 to 30.

## Interview questions

<details><summary>What does enumerate do?</summary>

It wraps an iterable and yields `(index, item)` pairs, so you get the position without managing a counter. `enumerate(items, start=1)` counts from 1.
</details>

```quiz-python
[
  {"q": "What does range(2, 8, 2) produce in Python?", "options": ["2, 4, 6, 8", "2, 4, 6", "2, 8"], "answer": 1, "why": "The stop value 8 is excluded."},
  {"q": "When does a Python for loop's else block run?", "options": ["Always", "Only if the loop ended without break", "Only if the loop body never ran"], "answer": 1, "why": "The else runs when the loop finishes normally, not after a break."},
  {"q": "Which loop prints each fruit and its position?", "options": ["for i, f in enumerate(fruits)", "for f, i in fruits", "for i in fruits.index()"], "answer": 0, "why": "enumerate yields (index, item) pairs."}
]
```
:::

::: go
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

## Common mistakes

- Expecting map loops to run in insertion order. Go randomises map order; sort the keys if order matters.
- Changing `v` in `for _, v := range items` changes a copy. Write `items[i] = ...`.
- Before Go 1.22, every iteration shared one loop variable, so closures and goroutines saw the last value. Go 1.22+ gives each iteration its own copy.
- Forgetting to change the condition variable in a while-style loop.

## Practice

1. Print the sum of all numbers from 1 to 100 that are divisible by 3 or 5.
2. Print a right-angled triangle of `*` with 5 rows.
3. Find the first number above 1000 that is divisible by 7, 11 and 13, using `break`.
4. Count the vowels in a sentence by ranging over its runes.
5. Print FizzBuzz for 1 to 30.

## Interview questions

<details><summary>How do you write a while loop in Go?</summary>

Use `for condition { }`. Go has no `while` keyword; `for` with only a condition does the same job, and `for { }` loops forever.
</details>

<details><summary>Why is iterating a Go map in a random order?</summary>

Go deliberately randomises map iteration so programs cannot depend on an order the implementation does not promise. Sort the keys to get a stable order.
</details>

```quiz-go
[
  {"q": "How many loop keywords does Go have?", "options": ["One: for", "Two: for and while", "Three: for, while and do"], "answer": 0, "why": "Go's for covers counting, while-style and endless loops."},
  {"q": "What does for i, r := range \"héllo\" give as r?", "options": ["Bytes", "Runes (characters)", "Strings"], "answer": 1, "why": "Ranging over a string decodes UTF-8 and yields runes."},
  {"q": "What does break outer do inside nested loops labelled outer?", "options": ["Leaves only the inner loop", "Leaves both loops", "Restarts the outer loop"], "answer": 1, "why": "A labelled break exits the named loop."}
]
```
:::

::: compare
| | Python | Go |
| --- | --- | --- |
| Count 0..4 | `for i in range(5):` | `for i := 0; i < 5; i++ {` or `for i := range 5 {` |
| Items | `for x in items:` | `for _, x := range items {` |
| Index and item | `enumerate(items)` | `for i, x := range items` |
| While | `while cond:` | `for cond {` |
| Forever | `while True:` | `for {` |
:::
