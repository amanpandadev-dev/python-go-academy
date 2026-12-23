Automated tests check that your code does what you expect, every time you change it. A good test suite lets you refactor without fear and documents how the code should behave.

## What to test

- **Normal cases:** typical inputs.
- **Edge cases:** empty input, one item, zero, negative numbers, very large values, duplicates.
- **Error cases:** invalid input should fail in the expected way.

A **unit test** checks one function in isolation; an **integration test** checks several parts working together. Write tests that are fast, independent of each other, and repeatable.

::: python
## unittest (built in)

```python
import unittest

def is_palindrome(s):
    clean = [c.lower() for c in s if c.isalnum()]
    return clean == clean[::-1]

class TestPalindrome(unittest.TestCase):
    def test_simple(self):
        self.assertTrue(is_palindrome("racecar"))

    def test_sentence(self):
        self.assertTrue(is_palindrome("A man, a plan, a canal: Panama"))

    def test_not_palindrome(self):
        self.assertFalse(is_palindrome("hello"))

    def test_empty(self):
        self.assertTrue(is_palindrome(""))

    def test_bad_type(self):
        with self.assertRaises(TypeError):
            is_palindrome(None)

unittest.main(argv=["ignored"], exit=False)   # in a real project: python -m unittest
```

## pytest (the most popular choice)

Install with `pip install pytest`. Tests are plain functions using `assert`; pytest finds files named `test_*.py` and prints helpful failure details.

```python
# file: test_calc.py
import pytest
from calc import divide

def test_divide():
    assert divide(10, 2) == 5

@pytest.mark.parametrize("a, b, expected", [(9, 3, 3), (1, 4, 0.25), (-6, 2, -3)])
def test_divide_many(a, b, expected):
    assert divide(a, b) == expected

def test_divide_by_zero():
    with pytest.raises(ZeroDivisionError):
        divide(1, 0)
```

```bash
pytest -q          # run all tests
pytest -k divide   # run tests whose name contains "divide"
```

## Mocking

Replace slow or external parts (network, time, randomness) with fakes, using `unittest.mock`:

```python
from unittest.mock import patch
import random

def roll():
    return random.randint(1, 6)

with patch("random.randint", return_value=6):
    print(roll())        # always 6 while patched
```

## Common mistakes

- Tests that depend on each other's order or shared state.
- Testing implementation details instead of behaviour, so every refactor breaks tests.
- Only testing the happy path.

## Practice

1. Write tests for a `fizzbuzz(n)` function, including 0 and negative numbers.
2. Use `pytest.mark.parametrize` to test a `celsius_to_fahrenheit` function with five cases.
3. Mock `datetime` or `random` to test a function that depends on them.

```quiz-python
[
  {"q": "Which assertion checks that an exception is raised in unittest?", "options": ["assertError", "assertRaises", "expectException"], "answer": 1, "why": "Use it as a context manager around the call."},
  {"q": "Which files does pytest collect by default?", "options": ["All .py files", "test_*.py and *_test.py", "Only tests.py"], "answer": 1, "why": "Naming conventions let pytest find tests."},
  {"q": "What does parametrize do?", "options": ["Runs one test with many sets of inputs", "Makes tests faster", "Skips a test"], "answer": 0, "why": "One test function covers a whole table of cases."}
]
```
:::

::: go
## The testing package

Tests live in files ending `_test.go`, next to the code. A test function is named `TestXxx` and takes `*testing.T`. Run them with `go test`. The Go Playground and this site's Code Lab also run a file of tests that has no `main` function.

```go
package main

import "testing"

func IsPalindrome(s string) bool {
    r := []rune(s)
    for i, j := 0, len(r)-1; i < j; i, j = i+1, j-1 {
        if r[i] != r[j] {
            return false
        }
    }
    return true
}

func TestIsPalindrome(t *testing.T) {
    if !IsPalindrome("racecar") {
        t.Error("racecar should be a palindrome")
    }
    if IsPalindrome("hello") {
        t.Errorf("IsPalindrome(%q) = true, want false", "hello")
    }
}
```

`t.Error` records a failure and continues; `t.Fatal` stops the test.

## Table-driven tests

The standard Go style: a slice of cases, one loop, and `t.Run` to give each case a name.

```go
package main

import "testing"

func Divide(a, b int) (int, error) {
    if b == 0 {
        return 0, errDivZero
    }
    return a / b, nil
}

var errDivZero = &divError{}

type divError struct{}

func (*divError) Error() string { return "division by zero" }

func TestDivide(t *testing.T) {
    tests := []struct {
        name    string
        a, b    int
        want    int
        wantErr bool
    }{
        {"simple", 10, 2, 5, false},
        {"negative", -6, 2, -3, false},
        {"truncates", 7, 2, 3, false},
        {"by zero", 1, 0, 0, true},
    }
    for _, tc := range tests {
        t.Run(tc.name, func(t *testing.T) {
            got, err := Divide(tc.a, tc.b)
            if (err != nil) != tc.wantErr {
                t.Fatalf("error = %v, wantErr %v", err, tc.wantErr)
            }
            if got != tc.want {
                t.Errorf("Divide(%d, %d) = %d, want %d", tc.a, tc.b, got, tc.want)
            }
        })
    }
}
```

```bash
go test ./...            # every package
go test -run Divide -v   # matching tests, verbose
go test -race ./...      # with the race detector
go test -cover ./...     # with coverage
```

## Benchmarks

A `BenchmarkXxx(b *testing.B)` function measures speed; run it with `go test -bench=.`.

```go
package main

import (
    "strings"
    "testing"
)

func BenchmarkBuilder(b *testing.B) {
    for i := 0; i < b.N; i++ {
        var sb strings.Builder
        for j := 0; j < 100; j++ {
            sb.WriteString("x")
        }
        _ = sb.String()
    }
}

func TestBuilderLength(t *testing.T) {
    var sb strings.Builder
    sb.WriteString("abc")
    if sb.Len() != 3 {
        t.Fatal("wrong length")
    }
}
```

## Fakes through interfaces

Accept an interface instead of a concrete dependency, and pass a fake in tests:

```go
package main

import "testing"

type Clock interface{ Hour() int }

func Greeting(c Clock) string {
    if c.Hour() < 12 {
        return "Good morning"
    }
    return "Good afternoon"
}

type fakeClock struct{ h int }

func (f fakeClock) Hour() int { return f.h }

func TestGreeting(t *testing.T) {
    if got := Greeting(fakeClock{9}); got != "Good morning" {
        t.Errorf("got %q", got)
    }
    if got := Greeting(fakeClock{15}); got != "Good afternoon" {
        t.Errorf("got %q", got)
    }
}
```

## Common mistakes

- Test files not ending in `_test.go`, or test functions not starting with `Test`.
- Using `t.Fatal` from a goroutine other than the test's own.
- Tests that depend on map iteration order or the current time.

## Practice

1. Write a table-driven test for a `FizzBuzz(n int) string` function.
2. Add a benchmark comparing `+=` string building with `strings.Builder`.
3. Test a function that reads the time by passing in a `Clock` interface.

```quiz-go
[
  {"q": "What must a Go test file's name end with?", "options": ["_spec.go", "_test.go", "Test.go"], "answer": 1, "why": "go test only compiles *_test.go files as tests."},
  {"q": "What is the difference between t.Error and t.Fatal?", "options": ["None", "Fatal stops the test immediately", "Error stops all tests"], "answer": 1, "why": "Error records a failure and continues."},
  {"q": "Which command runs benchmarks?", "options": ["go bench", "go test -bench=.", "go run -bench"], "answer": 1, "why": "Benchmarks run through go test with -bench."}
]
```
:::

## Interview questions

<details><summary>What makes a good unit test?</summary>

It is fast, independent of other tests, repeatable (no reliance on time, network or random values unless controlled), tests one behaviour, and has a name and failure message that explain what broke.
</details>

<details><summary>What is test-driven development (TDD)?</summary>

Writing a failing test first, then the simplest code that passes it, then refactoring: "red, green, refactor". It keeps code testable and its design driven by real use.
</details>
