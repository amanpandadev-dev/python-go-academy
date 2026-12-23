A recursive function solves a problem by calling itself on a **smaller** version of the same problem, until it reaches a case small enough to answer directly (the **base case**). Trees, divide-and-conquer sorting and backtracking are all naturally recursive.

## The problem it solves

Some things contain smaller copies of themselves: folders in folders, comments on comments, JSON in JSON. A loop has trouble with this, because it does not know how deep it goes. A function that calls *itself* follows the shape of the data quite naturally.

**An analogy.** You stand in a long queue and want to know your place. You ask the person before you. He does not know either, and asks the one before him. At some time, the question reaches the first one, who says "I am number 1". Then the answers come back: 2, 3, 4 ... Everybody does the *same* small thing, there is one who can answer *without* asking, and the real calculation often happens on the way *back*.

## The recipe

1. **Base case:** the smallest input, answered without recursion.
2. **Recursive case:** shrink the problem, call yourself, and combine the result.
3. **Trust the call:** assume the recursive call returns the right answer for the smaller input.

Each call gets its own **frame** on the call stack. Step through "Recursion: factorial" in the Code Lab to watch the frames stack up and unwind.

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

## Down, and back again

```go
package main

import (
    "fmt"
    "strings"
)

func total(nums []int, depth int) int {
    pad := strings.Repeat("  ", depth)
    fmt.Printf("%stotal(%v)\n", pad, nums)
    if len(nums) == 0 { // the one who can answer without asking
        return 0
    }
    sum := nums[0] + total(nums[1:], depth+1)
    fmt.Printf("%s-> %d\n", pad, sum)
    return sum
}

func main() { total([]int{4, 9, 2}, 0) }
```

```text
total([4 9 2])
  total([9 2])
    total([2])
      total([])
    -> 2
  -> 11
-> 15
```

Three questions lead to every recursive function. What is the **smallest case**? How do I make the task **smaller**? And if somebody gave me the answer to the smaller task, how would I get **mine**? Trust that the call returns the right answer, and check only your own line.

## Data of unknown depth

JSON from outside can be nested as deep as it likes. A type switch and a call to itself are enough:

```go
package main

import (
    "encoding/json"
    "fmt"
    "maps"
    "slices"
    "strings"
)

func paths(prefix string, v any, out *[]string) {
    switch x := v.(type) {
    case map[string]any:
        for _, k := range slices.Sorted(maps.Keys(x)) {
            paths(prefix+"."+k, x[k], out)
        }
    case []any:
        for i, e := range x {
            paths(fmt.Sprintf("%s[%d]", prefix, i), e, out)
        }
    default:
        *out = append(*out, fmt.Sprintf("%s = %v", prefix, x))
    }
}

func main() {
    var v any
    err := json.Unmarshal([]byte(`{"user": {"name": "Asha", "tags": ["new", "vip"]}, "ok": true}`), &v)
    if err != nil {
        fmt.Println(err)
        return
    }
    var out []string
    paths("$", v, &out)
    fmt.Println(strings.Join(out, "\n"))
}
```

```text
$.ok = true
$.user.name = Asha
$.user.tags[0] = new
$.user.tags[1] = vip
```

A tool that compares two configurations, or removes passwords from a log, looks exactly like this.

## Limit the depth

Go's stacks grow, so a recursion can go a million levels deep. At 1 GB it is over, and the program does not raise a normal panic. It ends with `fatal error: stack overflow`, and no `recover` helps. An attacker could send you JSON with a million brackets. (`encoding/json` itself therefore stops at 10,000 levels.) If the depth comes from *outside*, set a limit:

```go
package main

import (
    "errors"
    "fmt"
)

type Comment struct {
    Text    string
    Replies []Comment
}

var errTooDeep = errors.New("nested too deeply")

func count(c Comment, left int) (int, error) {
    if left == 0 {
        return 0, errTooDeep
    }
    n := 1
    for _, r := range c.Replies {
        m, err := count(r, left-1)
        if err != nil {
            return 0, err
        }
        n += m
    }
    return n, nil
}

func main() {
    c := Comment{"a", []Comment{{"b", []Comment{{"c", nil}}}, {"d", nil}}}
    fmt.Println(count(c, 10))
    fmt.Println(count(c, 2))
}
```

```text
4 <nil>
0 nested too deeply
```

## The same work, again and again

If a function calls itself twice, the same task can be solved many times. Count it:

```go
package main

import "fmt"

func main() {
    calls := 0
    var slow func(int) int
    slow = func(n int) int {
        calls++
        if n < 2 {
            return n
        }
        return slow(n-1) + slow(n-2)
    }
    fmt.Println(slow(25), "with", calls, "calls")

    calls = 0
    memo := map[int]int{}
    var fast func(int) int
    fast = func(n int) int {
        if n < 2 {
            return n
        }
        if v, ok := memo[n]; ok {
            return v
        }
        calls++
        memo[n] = fast(n-1) + fast(n-2)
        return memo[n]
    }
    fmt.Println(fast(90), "with", calls, "additions")
}
```

```text
75025 with 242785 calls
2880067194370816120 with 89 additions
```

A map that remembers answers turns an eternity into a blink. This is the beginning of dynamic programming.

## Real-world use: walking through folders

The standard library often does the recursion for you. `filepath.WalkDir` calls your function for each entry, and `fs.SkipDir` leaves out a branch:

```go
package main

import (
    "fmt"
    "io/fs"
    "testing/fstest"
)

func main() {
    files := fstest.MapFS{
        "main.go": {Data: []byte("package main\n")}, "price/price.go": {Data: []byte("package price\n\n")},
        "node_modules/x/big.js": {Data: make([]byte, 1000)}, "README.md": {Data: []byte("# hi\n")},
    }
    size := 0
    err := fs.WalkDir(files, ".", func(path string, d fs.DirEntry, err error) error {
        if err != nil {
            return err
        }
        if d.IsDir() && d.Name() == "node_modules" {
            return fs.SkipDir
        }
        if !d.IsDir() {
            info, err := d.Info()
            if err != nil {
                return err
            }
            size += int(info.Size())
            fmt.Println(path)
        }
        return nil
    })
    fmt.Println(size, "bytes", err)
}
```

```text
README.md
main.go
price/price.go
33 bytes <nil>
```

`fstest.MapFS` is a folder in memory, very handy for tests. For a real folder, use `os.DirFS("/path")`.

## Exercises

1. Write `isPalindrome(s string) bool` recursively over runes.
2. Sum a nested structure: `type Item struct { Value int; Children []Item }`.
3. Solve Tower of Hanoi for 3 discs and print each move.
4. Count the ways to climb n stairs taking 1 or 2 steps, with memoisation.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

func pal(r []rune) bool {
    return len(r) < 2 || r[0] == r[len(r)-1] && pal(r[1:len(r)-1])
}

func isPalindrome(s string) bool { return pal([]rune(s)) }

func main() { fmt.Println(isPalindrome("été"), isPalindrome("tea"), isPalindrome("")) }
```

```text
true false true
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import "fmt"

type Item struct {
    Value    int
    Children []Item
}

func sum(it Item) int {
    total := it.Value
    for _, c := range it.Children {
        total += sum(c)
    }
    return total
}

func main() {
    fmt.Println(sum(Item{1, []Item{{2, []Item{{3, nil}}}, {4, nil}}}))
}
```

```text
10
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

func hanoi(n int, from, to, spare string) int {
    if n == 0 {
        return 0
    }
    moves := hanoi(n-1, from, spare, to) // the smaller tower out of the way
    fmt.Printf("disc %d: %s -> %s\n", n, from, to)
    return moves + 1 + hanoi(n-1, spare, to, from)
}

func main() { fmt.Println(hanoi(3, "A", "C", "B"), "moves") }
```

```text
disc 1: A -> C
disc 2: A -> B
disc 1: C -> B
disc 3: A -> C
disc 1: B -> A
disc 2: B -> C
disc 1: A -> C
7 moves
```

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import "fmt"

func ways(n int, memo map[int]int) int {
    if n < 2 {
        return 1
    }
    if v, ok := memo[n]; ok {
        return v
    }
    memo[n] = ways(n-1, memo) + ways(n-2, memo)
    return memo[n]
}

func main() { fmt.Println(ways(5, map[int]int{}), ways(50, map[int]int{})) }
```

```text
8 20365011074
```

</details>

```questions
[B] What is the base case?
The case that a recursive function answers without calling itself. Without it, the recursion never ends.
[B] Why must an anonymous recursive function in Go be declared first?
It has to know its own name. Write `var f func(int) int` and then assign the function.
[I] What happens when a recursion in Go never ends?
The stack grows up to its limit, 1 GB on 64-bit systems, and the program ends with a fatal error that cannot be recovered.
[I] What is memoisation?
Storing the results of a function by its arguments, so that the same task is solved only once.
[I] Why limit the depth for data from outside?
An attacker can send extremely nested input and bring the program down. A limit turns this into a normal error.
[I] Recursion or iteration?
Recursion is clearer for naturally recursive structures (trees, divide and conquer, backtracking). Iteration avoids call overhead and stack limits. Any recursion can be rewritten with an explicit stack.
[I] What is the space complexity of recursion?
At least O(depth), because every active call keeps a frame on the stack. Recursive factorial uses O(n) space even though it stores no data structure.
[A] Does Go optimise tail calls?
No. Each call gets its own frame, so for very deep recursions a loop with a stack of your own is the better choice.
```

```quiz
[
  {"q": "How do you write a recursive function literal in Go?", "options": ["f := func() { f() }", "Declare var f func(...) first, then assign", "It is not possible"], "answer": 1, "why": "The variable must exist before the literal refers to it."},
  {"q": "What happens with very deep (but finite) recursion in Go?", "options": ["RecursionError at 1,000", "The stack grows automatically", "It is a compile error"], "answer": 1, "why": "Goroutine stacks grow on demand up to a large limit."},
  {"q": "What is the cost of the fast power function?", "options": ["O(exp)", "O(log exp)", "O(1)"], "answer": 1, "why": "The exponent halves on each call."}
]
```
