A recursive function solves a problem by calling itself on a **smaller** version of the same problem, until it reaches a case small enough to answer directly (the **base case**). Trees, divide-and-conquer sorting and backtracking are all naturally recursive.

## The recipe

1. **Base case:** the smallest input, answered without recursion.
2. **Recursive case:** shrink the problem, call yourself, and combine the result.
3. **Trust the call:** assume the recursive call returns the right answer for the smaller input.

Each call gets its own **frame** on the call stack. Step through "Recursion: factorial" in the Code Lab to watch the frames stack up and unwind.

::: python
## Classic examples

```python
def factorial(n):
    return 1 if n <= 1 else n * factorial(n - 1)

def sum_digits(n):
    return n if n < 10 else n % 10 + sum_digits(n // 10)

def reverse(s):
    return s if len(s) <= 1 else reverse(s[1:]) + s[0]

def power(base, exp):               # fast power: O(log exp)
    if exp == 0:
        return 1
    half = power(base, exp // 2)
    return half * half if exp % 2 == 0 else half * half * base

print(factorial(5), sum_digits(4821), reverse("hello"), power(2, 30))
```

## Memoisation

Naive Fibonacci recomputes the same values exponentially many times. Caching each answer makes it O(n). `functools.cache` does it for you.

```python
from functools import cache

calls = 0
def fib_slow(n):
    global calls
    calls += 1
    return n if n < 2 else fib_slow(n - 1) + fib_slow(n - 2)

@cache
def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)

fib_slow(25)
print("slow calls:", calls, "| fast:", fib(90))
```

## Recursion limit

Python allows about 1,000 nested calls, then raises `RecursionError`. Python does not optimise tail calls, so for deep recursion convert to a loop or an explicit stack. `sys.setrecursionlimit` raises the limit but risks crashing the interpreter.

```python
def count_down(n):                   # recursive
    if n == 0:
        return "done"
    return count_down(n - 1)

def count_down_loop(n):              # same work, no stack growth
    while n > 0:
        n -= 1
    return "done"

print(count_down(500), count_down_loop(1_000_000))
```

## Practice

1. Write `is_palindrome(s)` recursively.
2. Flatten a nested list such as `[1, [2, [3, 4]], 5]`.
3. Solve Tower of Hanoi for 3 discs and print each move.
4. Count the ways to climb n stairs taking 1 or 2 steps, with memoisation.

```quiz-python
[
  {"q": "What happens without a reachable base case?", "options": ["The function returns None", "RecursionError", "An infinite loop with no error"], "answer": 1, "why": "Python stops after about 1,000 nested calls."},
  {"q": "What does @cache do to fib?", "options": ["Runs it in parallel", "Remembers answers so each n is computed once", "Limits recursion depth"], "answer": 1, "why": "Memoisation turns exponential time into linear time."},
  {"q": "Does Python optimise tail recursion?", "options": ["Yes", "No", "Only with @cache"], "answer": 1, "why": "Use a loop for deep tail-recursive logic."}
]
```
:::

::: go
## Classic examples

```go
package main

import "fmt"

func factorial(n int) int {
    if n <= 1 {
        return 1
    }
    return n * factorial(n-1)
}

func sumDigits(n int) int {
    if n < 10 {
        return n
    }
    return n%10 + sumDigits(n/10)
}

func power(base, exp int) int { // fast power: O(log exp)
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
    fmt.Println(factorial(5), sumDigits(4821), power(2, 30))
}
```

## Memoisation

Store answers in a map captured by a closure, or pass the map in.

```go
package main

import "fmt"

func main() {
    calls := 0
    var fibSlow func(int) int
    fibSlow = func(n int) int {
        calls++
        if n < 2 {
            return n
        }
        return fibSlow(n-1) + fibSlow(n-2)
    }

    memo := map[int]int{}
    var fib func(int) int
    fib = func(n int) int {
        if n < 2 {
            return n
        }
        if v, ok := memo[n]; ok {
            return v
        }
        memo[n] = fib(n-1) + fib(n-2)
        return memo[n]
    }

    fibSlow(25)
    fmt.Println("slow calls:", calls, "| fast:", fib(90))
}
```

## Deep recursion in Go

Go stacks start small and grow automatically up to a large limit (1 GB on 64-bit systems), so recursion thousands of levels deep works fine. Infinite recursion still crashes with "goroutine stack exceeds limit". Go does not optimise tail calls either.

## Practice

1. Write `isPalindrome(s string) bool` recursively over runes.
2. Sum a nested structure: `type Item struct { Value int; Children []Item }`.
3. Solve Tower of Hanoi for 3 discs and print each move.
4. Count the ways to climb n stairs taking 1 or 2 steps, with memoisation.

```quiz-go
[
  {"q": "How do you write a recursive function literal in Go?", "options": ["f := func() { f() }", "Declare var f func(...) first, then assign", "It is not possible"], "answer": 1, "why": "The variable must exist before the literal refers to it."},
  {"q": "What happens with very deep (but finite) recursion in Go?", "options": ["RecursionError at 1,000", "The stack grows automatically", "It is a compile error"], "answer": 1, "why": "Goroutine stacks grow on demand up to a large limit."},
  {"q": "What is the cost of the fast power function?", "options": ["O(exp)", "O(log exp)", "O(1)"], "answer": 1, "why": "The exponent halves on each call."}
]
```
:::

## Interview questions

<details><summary>Recursion or iteration?</summary>

Recursion is clearer for naturally recursive structures (trees, divide and conquer, backtracking). Iteration avoids call overhead and stack limits. Any recursion can be rewritten with an explicit stack.
</details>

<details><summary>What is the space complexity of recursion?</summary>

At least O(depth), because every active call keeps a frame on the stack. Recursive factorial uses O(n) space even though it stores no data structure.
</details>
