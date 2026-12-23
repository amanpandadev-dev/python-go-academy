Automated tests check that your code does what you expect, every time you change it. A good test suite lets you refactor without fear and documents how the code should behave.

## The problem it solves

You change one line in the calculation of prices. Does everything else still work? You could start the program and click through it. You will do that today, but not at the fiftieth change. A **test** is a small program that checks another one, in a second, as often as you like.

**An analogy.** A climber secures himself every few metres. This costs time, and on a good day he never needs the hook. But because of the hooks, he dares to climb difficult places at all. Tests are such hooks. Their greatest gift is not that they find mistakes, but that they allow you to *change* something without fear.

Go has everything on board. You need no library to begin: a file whose name ends in `_test.go`, and the command `go test`.

## What to test

- **Normal cases:** typical inputs.
- **Edge cases:** empty input, one item, zero, negative numbers, very large values, duplicates.
- **Error cases:** invalid input should fail in the expected way.

A **unit test** checks one function in isolation; an **integration test** checks several parts working together. Write tests that are fast, independent of each other, and repeatable.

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

## A test that finds something

A good test fails when the code is wrong. That sounds obvious, but many tests never could. Let us test a function that has a mistake:

```go
package main

import "fmt"

func Discount(total int) int { // 10 percent from 1000 on
    if total > 1000 {
        return total - total/10
    }
    return total
}

func check(total, want int) {
    if got := Discount(total); got != want {
        fmt.Printf("FAIL Discount(%d) = %d, want %d\n", total, got, want)
    } else {
        fmt.Printf("ok   Discount(%d) = %d\n", total, got)
    }
}

func main() { // the idea of a test, without the package testing
    check(500, 500)
    check(2000, 1800)
    check(1000, 900)
    check(0, 0)
}
```

```text
ok   Discount(500) = 500
ok   Discount(2000) = 1800
FAIL Discount(1000) = 1000, want 900
ok   Discount(0) = 0
```

The comfortable values 500 and 2000 are correct. Only the border, 1000, reveals that `>` should have been `>=`. So do not collect many values, but the *interesting* ones: the border, one before and one after it, zero, empty, negative.

Notice the message as well. It says what was called, what came out and what was expected. When a test fails in half a year, you will know at once what is wrong, without opening the code.

## Helpers and temporary files

`t` offers more than `Error`. These four save a lot of writing:

```go
package main

import (
    "os"
    "path/filepath"
    "testing"
)

func write(t *testing.T, name, text string) string {
    t.Helper()                               // errors are reported at the caller's line
    path := filepath.Join(t.TempDir(), name) // deleted after the test
    if err := os.WriteFile(path, []byte(text), 0o600); err != nil {
        t.Fatal(err)
    }
    return path
}

func Lines(path string) (n int, err error) {
    b, err := os.ReadFile(path)
    for _, c := range b {
        if c == '\n' {
            n++
        }
    }
    return n, err
}

func TestLines(t *testing.T) {
    t.Cleanup(func() { t.Log("tidied up") }) // like defer, also for helpers
    t.Setenv("MODE", "test")                 // set back afterwards
    got, err := Lines(write(t, "a.txt", "one\ntwo\n"))
    if err != nil || got != 2 {
        t.Errorf("Lines = %d, %v; want 2, nil", got, err)
    }
}
```

```text
=== RUN   TestLines
    main_test.go:29: tidied up
--- PASS: TestLines 
PASS
ok  	x
```

## Testing a web interface

You need no running server and no network. `httptest` records the answer:

```go
package main

import (
    "fmt"
    "net/http"
    "net/http/httptest"
    "testing"
)

func hello(w http.ResponseWriter, r *http.Request) {
    name := r.URL.Query().Get("name")
    if name == "" {
        http.Error(w, "name is missing", http.StatusBadRequest)
        return
    }
    fmt.Fprintf(w, "hello %s", name)
}

func TestHello(t *testing.T) {
    for _, tc := range []struct {
        url  string
        code int
        body string
    }{
        {"/?name=asha", 200, "hello asha"},
        {"/", 400, "name is missing\n"},
    } {
        rec := httptest.NewRecorder()
        hello(rec, httptest.NewRequest("GET", tc.url, nil))
        if rec.Code != tc.code || rec.Body.String() != tc.body {
            t.Errorf("GET %s = %d %q, want %d %q", tc.url, rec.Code, rec.Body, tc.code, tc.body)
        }
    }
}
```

```text
=== RUN   TestHello
--- PASS: TestHello 
PASS
ok  	x
```

## Let the computer look for examples

You think of ten inputs. A **fuzz test** tries millions. Instead of a result, you describe a *rule* that must always hold. Here: turning a text around twice gives the original:

```go
package main

import (
    "testing"
    "unicode/utf8"
)

func Reverse(s string) string {
    r := []rune(s)
    for i, j := 0, len(r)-1; i < j; i, j = i+1, j-1 {
        r[i], r[j] = r[j], r[i]
    }
    return string(r)
}

func FuzzReverse(f *testing.F) {
    f.Add("tea")
    f.Add("é!")
    f.Fuzz(func(t *testing.T, s string) {
        if !utf8.ValidString(s) {
            t.Skip()
        }
        if got := Reverse(Reverse(s)); got != s {
            t.Errorf("%q became %q", s, got)
        }
    })
}

func TestReverse(t *testing.T) {
    if Reverse("abc") != "cba" {
        t.Error("abc")
    }
}
```

```text
=== RUN   TestReverse
--- PASS: TestReverse 
=== RUN   FuzzReverse
=== RUN   FuzzReverse/seed#0
=== RUN   FuzzReverse/seed#1
--- PASS: FuzzReverse 
    --- PASS: FuzzReverse/seed#0 
    --- PASS: FuzzReverse/seed#1 
PASS
ok  	x
```

`go test` runs only the two examples. `go test -fuzz=FuzzReverse -fuzztime=30s` searches for half a minute, and saves every input that breaks the rule as a new example.

## How much is enough?

`go test -cover` shows how many percent of the lines were executed. Use the number to find *gaps*, not as a goal. 100 percent only means that every line has run, not that anybody checked the result. Begin with the places where a mistake hurts: money, rights, data that could be lost.

And for every bug that is reported: first write a test that shows it, then correct the code. The same bug will never come back unnoticed.

## Real-world use

In a team, `go test -race ./...` runs automatically for every change, and nothing gets into the main branch while a test is red. Such a pipeline only helps if the tests are fast and reliable. A test that fails "sometimes" is worse than none, because everybody learns to ignore red. The usual causes are the real time, a fixed order of a map, and tests that depend on each other. Hand in the time, sort the keys, and give each test its own data.

## Common mistakes

- Test files not ending in `_test.go`, or test functions not starting with `Test`.
- Using `t.Fatal` from a goroutine other than the test's own.
- Tests that depend on map iteration order or the current time.

## Exercises

1. Write a table-driven test for a `FizzBuzz(n int) string` function.
2. Add a benchmark comparing `+=` string building with `strings.Builder`.
3. Test a function that reads the time by passing in a `Clock` interface.

<details><summary>Solution to exercise 1</summary>

```go
package main

import (
    "strconv"
    "testing"
)

func FizzBuzz(n int) string {
    switch {
    case n%15 == 0:
        return "FizzBuzz"
    case n%3 == 0:
        return "Fizz"
    case n%5 == 0:
        return "Buzz"
    }
    return strconv.Itoa(n)
}

func TestFizzBuzz(t *testing.T) {
    for n, want := range map[int]string{1: "1", 3: "Fizz", 5: "Buzz", 15: "FizzBuzz", 30: "FizzBuzz", 7: "7"} {
        t.Run(strconv.Itoa(n), func(t *testing.T) {
            if got := FizzBuzz(n); got != want {
                t.Errorf("FizzBuzz(%d) = %q, want %q", n, got, want)
            }
        })
    }
}
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "strings"
    "testing"
)

func BenchmarkPlus(b *testing.B) {
    for b.Loop() {
        s := ""
        for range 1000 {
            s += "x"
        }
    }
}

func BenchmarkBuilder(b *testing.B) {
    for b.Loop() {
        var sb strings.Builder
        for range 1000 {
            sb.WriteByte('x')
        }
        _ = sb.String()
    }
}
```

Run it with `go test -bench=. -benchmem`. The last column shows the number of allocations: about a thousand for `+=`, and about ten for the builder. `b.Loop()` is the newer form, and replaces counting up to `b.N`.

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import (
    "fmt"
    "time"
)

type Clock interface{ Now() time.Time }

type fixed time.Time

func (f fixed) Now() time.Time { return time.Time(f) }

func IsWeekend(c Clock) bool {
    d := c.Now().Weekday()
    return d == time.Saturday || d == time.Sunday
}

func main() {
    sat := fixed(time.Date(2026, 1, 3, 0, 0, 0, 0, time.UTC))
    mon := fixed(time.Date(2026, 1, 5, 0, 0, 0, 0, time.UTC))
    fmt.Println(IsWeekend(sat), IsWeekend(mon))
}
```

```text
true false
```

A `func() time.Time` as a parameter does the same with less code. For timers and pauses, the package `testing/synctest` can even simulate the clock.

</details>

```questions
[B] What must a test file and a test function look like?
The file ends in `_test.go`. The function is called `TestSomething` and takes a `*testing.T`.
[B] What is the difference between t.Error and t.Fatal?
Both mark the test as failed. `Error` continues, `Fatal` ends this test immediately.
[I] What is a table-driven test?
A list of cases with inputs and expected results, and one loop that checks all of them. A new case is one new line.
[I] What is a flaky test?
One that sometimes fails without a change to the code. Frequent causes are real time, random order, shared data and the network.
[I] What does 100 percent coverage prove?
Only that each line was executed. Whether the results were checked, and whether all interesting inputs were tried, it does not say.
[I] What makes a good unit test?
It is fast, independent of other tests, repeatable (no reliance on time, network or random values unless controlled), tests one behaviour, and has a name and failure message that explain what broke.
[I] What is test-driven development (TDD)?
Writing a failing test first, then the simplest code that passes it, then refactoring: "red, green, refactor". It keeps code testable and its design driven by real use.
[A] When do you use a fake, and when a real database in tests?
A fake for the logic of your own code, because it is fast. The real database for everything that depends on SQL, transactions and constraints, because a fake would only confirm your assumptions.
```

```quiz
[
  {"q": "What must a Go test file's name end with?", "options": ["_spec.go", "_test.go", "Test.go"], "answer": 1, "why": "go test only compiles *_test.go files as tests."},
  {"q": "What is the difference between t.Error and t.Fatal?", "options": ["None", "Fatal stops the test immediately", "Error stops all tests"], "answer": 1, "why": "Error records a failure and continues."},
  {"q": "Which command runs benchmarks?", "options": ["go bench", "go test -bench=.", "go run -bench"], "answer": 1, "why": "Benchmarks run through go test with -bench."}
]
```
