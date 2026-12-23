A **stack** is last in, first out (LIFO), like a pile of plates. A **queue** is first in, first out (FIFO), like a line at a counter. Both run in O(1) per operation and appear constantly: undo buttons, browser history, task schedulers and graph searches. Try them in the **Playgrounds** page first.

## The problem it solves

You press "undo", and the *last* change disappears, not the first. You stand at a counter, and the *first* one in the row is served first. Both are lists of waiting things. The only difference is who comes next, and this rule is so important that both have names of their own.

**An analogy.** A **stack** is a pile of plates. Clean ones go on top, and the next one is taken from the top too: *last in, first out*. A **queue** is the line at the bakery: *first in, first out*.

In Go, you need no special type for either. A slice does both. A type of your own only makes the intention visible, and prevents somebody from taking a plate out of the middle.

## Stack: a slice

Push with `append`; peek at `s[len(s)-1]`; pop by re-slicing to `s[:len(s)-1]`. All O(1).

```go
package main

import "fmt"

func main() {
    stack := []int{}
    stack = append(stack, 1, 2, 3)   // push
    top := stack[len(stack)-1]       // peek
    stack = stack[:len(stack)-1]     // pop
    fmt.Println(top, stack, len(stack) == 0)
}
```

## A reusable generic Stack

Go generics (Go 1.18+) let one `Stack[T]` hold any element type. Generics get a full lesson in Part 3.

```go
package main

import (
    "errors"
    "fmt"
)

type Stack[T any] struct { // a generic type: works for any element type T
    items []T
}

func (s *Stack[T]) Push(x T) { s.items = append(s.items, x) }

func (s *Stack[T]) Pop() (T, error) {
    var zero T
    if len(s.items) == 0 {
        return zero, errors.New("pop from empty stack")
    }
    x := s.items[len(s.items)-1]
    s.items = s.items[:len(s.items)-1]
    return x, nil
}

func (s *Stack[T]) Len() int { return len(s.items) }

func main() {
    var s Stack[string]
    s.Push("a")
    s.Push("b")
    x, _ := s.Pop()
    fmt.Println(x, s.Len())
}
```

## Queue: a slice or container/list

A slice works for most programs: append at the back, take `q[0]` and re-slice from the front. `container/list` is a doubly linked list with O(1) operations at both ends.

```go
package main

import (
    "container/list"
    "fmt"
)

func main() {
    // Simple: a slice. Fine for most programs.
    q := []string{"Ravi", "Meena", "Joe"}
    front := q[0]
    q = q[1:]
    fmt.Println(front, q)

    // container/list: a doubly linked list, O(1) at both ends.
    l := list.New()
    l.PushBack("Ravi")
    l.PushBack("Meena")
    first := l.Remove(l.Front())
    fmt.Println(first, l.Len())
}
```

`q = q[1:]` is O(1), but the array behind the slice keeps old items alive until it is copied, so a long-running queue can hold on to memory. For heavy use, `container/list` or a ring buffer avoids that.

## Classic problem: matching brackets

```go
package main

import "fmt"

func isValid(s string) bool {
    pairs := map[rune]rune{')': '(', ']': '[', '}': '{'}
    var stack []rune
    for _, ch := range s {
        switch ch {
        case '(', '[', '{':
            stack = append(stack, ch)
        case ')', ']', '}':
            if len(stack) == 0 || stack[len(stack)-1] != pairs[ch] {
                return false
            }
            stack = stack[:len(stack)-1]
        }
    }
    return len(stack) == 0
}

func main() {
    fmt.Println(isValid("{[()]}"), isValid("([)]"), isValid("(("))
}
```

## Classic problem: next greater element

A **monotonic stack** of indexes that are still waiting solves it in O(n).

```go
package main

import "fmt"

func nextGreater(nums []int) []int {
    res := make([]int, len(nums))
    for i := range res {
        res[i] = -1
    }
    var stack []int
    for i, x := range nums {
        for len(stack) > 0 && nums[stack[len(stack)-1]] < x {
            res[stack[len(stack)-1]] = x
            stack = stack[:len(stack)-1]
        }
        stack = append(stack, i)
    }
    return res
}

func main() {
    fmt.Println(nextGreater([]int{2, 1, 3, 5, 4}))
}
```

## Follow the pile

For each opening bracket, you remember which closing one you expect. The last opened must be closed first:

```go
package main

import "fmt"

func check(s string) string {
    pair := map[rune]rune{')': '(', ']': '[', '}': '{'}
    var stack []rune
    for i, r := range s {
        switch r {
        case '(', '[', '{':
            stack = append(stack, r)
        case ')', ']', '}':
            if len(stack) == 0 || stack[len(stack)-1] != pair[r] {
                return fmt.Sprintf("problem at %d: %c", i, r)
            }
            stack = stack[:len(stack)-1]
        }
    }
    if len(stack) > 0 {
        return "never closed: " + string(stack)
    }
    return "fine"
}

func main() {
    for _, s := range []string{"f(a[1])", "(]", "((", ")"} {
        fmt.Printf("%-8s %s\n", s, check(s))
    }
}
```

```text
f(a[1])  fine
(]       problem at 1: ]
((       never closed: ((
)        problem at 0: )
```

Always check `len(stack) == 0` before you look at the top. An empty stack is the usual reason for a panic here.

## The queue that keeps everything

`q = q[1:]` takes the first element away, but only from *your view*. The array behind it stays. If elements keep coming, `append` moves the rest to a new array from time to time, and the old one is freed. That is fine for short jobs. For pointers, clear the old place first, so that the garbage collector can free the object: `q[0] = nil`.

For a queue that runs for days, a **ring buffer** is better. It uses the same places again and again, like the numbers on a clock:

```go
package main

import "fmt"

type Ring struct {
    buf         []int
    start, size int
}

func (r *Ring) Put(x int) bool {
    if r.size == len(r.buf) {
        return false // full: the caller must decide what to do
    }
    r.buf[(r.start+r.size)%len(r.buf)] = x
    r.size++
    return true
}

func (r *Ring) Get() (int, bool) {
    if r.size == 0 {
        return 0, false
    }
    x := r.buf[r.start]
    r.start = (r.start + 1) % len(r.buf)
    r.size--
    return x, true
}

func main() {
    r := &Ring{buf: make([]int, 3)}
    fmt.Println(r.Put(1), r.Put(2), r.Put(3), r.Put(4))
    fmt.Println(r.Get())
    fmt.Println(r.Put(4), r.buf)
}
```

```text
true true true false
1 true
true [4 2 3]
```

The 4 has landed in the place of the 1. No memory was moved, and none was requested.

## You already have a queue: channels

A buffered channel is exactly such a ring, with locks built in. Between goroutines, always take a channel. A `select` with `default` shows whether it is full:

```go
package main

import "fmt"

func main() {
    jobs := make(chan string, 2)
    for _, j := range []string{"a", "b", "c"} {
        select {
        case jobs <- j:
            fmt.Println("accepted", j)
        default:
            fmt.Println("refused ", j)
        }
    }
}
```

```text
accepted a
accepted b
refused  c
```

## Real-world use: every queue needs a limit

A service that accepts more work than it can do has two possibilities. It can refuse, or it can let the queue grow until the memory is full, and then *everything* is lost. Refusing sounds rude, and is the friendlier way: the caller gets an answer 503 at once, and can try again later. So decide for every queue: how long may it become, and what happens then?

## Common mistakes

- Writing `stack[:len(stack)-1]` without assigning it back.
- Indexing an empty slice panics. Check `len(stack) > 0` first.
- Using a buffered channel as a general-purpose queue: channels are for communication between goroutines.

## Exercises

1. Reverse a string using a stack of runes.
2. Build a `MinStack` that returns the smallest item in O(1).
3. Implement a queue using two stacks.
4. Evaluate a postfix expression such as `"2 3 + 4 *"` (answer 20).

<details><summary>Solution to exercise 1</summary>

```go
package main

import (
    "fmt"
    "strings"
)

func reverse(s string) string {
    stack := []rune(s)
    var b strings.Builder
    for len(stack) > 0 {
        b.WriteRune(stack[len(stack)-1])
        stack = stack[:len(stack)-1]
    }
    return b.String()
}

func main() { fmt.Println(reverse("né!")) }
```

```text
!én
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import "fmt"

type MinStack struct{ items, mins []int }

func (s *MinStack) Push(x int) {
    low := x
    if n := len(s.mins); n > 0 {
        low = min(x, s.mins[n-1])
    }
    s.items, s.mins = append(s.items, x), append(s.mins, low)
}

func (s *MinStack) Pop() int {
    n := len(s.items) - 1
    x := s.items[n]
    s.items, s.mins = s.items[:n], s.mins[:n]
    return x
}

func (s *MinStack) Min() int { return s.mins[len(s.mins)-1] }

func main() {
    var s MinStack
    for _, x := range []int{5, 2, 8, 1} {
        s.Push(x)
    }
    fmt.Println(s.Min(), s.Pop(), s.Min())
}
```

```text
1 1 2
```

The second slice remembers for each height what the smallest value was there.

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

type Queue struct{ in, out []int }

func (q *Queue) Put(x int) { q.in = append(q.in, x) }

func (q *Queue) Get() (int, bool) {
    if len(q.out) == 0 {
        for len(q.in) > 0 { // turn the pile over
            q.out = append(q.out, q.in[len(q.in)-1])
            q.in = q.in[:len(q.in)-1]
        }
    }
    if len(q.out) == 0 {
        return 0, false
    }
    x := q.out[len(q.out)-1]
    q.out = q.out[:len(q.out)-1]
    return x, true
}

func main() {
    var q Queue
    q.Put(1)
    q.Put(2)
    fmt.Println(q.Get())
    q.Put(3)
    fmt.Println(q.Get())
    fmt.Println(q.Get())
}
```

```text
1 true
2 true
3 true
```

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import (
    "errors"
    "fmt"
    "strconv"
    "strings"
)

func postfix(expr string) (int, error) {
    var st []int
    for _, tok := range strings.Fields(expr) {
        if n, err := strconv.Atoi(tok); err == nil {
            st = append(st, n)
            continue
        }
        if len(st) < 2 {
            return 0, fmt.Errorf("%q needs two numbers", tok)
        }
        a, b := st[len(st)-2], st[len(st)-1]
        st = st[:len(st)-2]
        switch tok {
        case "+":
            st = append(st, a+b)
        case "-":
            st = append(st, a-b)
        case "*":
            st = append(st, a*b)
        default:
            return 0, fmt.Errorf("unknown: %q", tok)
        }
    }
    if len(st) != 1 {
        return 0, errors.New("incomplete")
    }
    return st[0], nil
}

func main() {
    fmt.Println(postfix("2 3 + 4 *"))
    fmt.Println(postfix("+"))
}
```

```text
20 <nil>
0 "+" needs two numbers
```

</details>

```questions
[B] What do LIFO and FIFO mean?
Last in, first out: a stack. First in, first out: a queue.
[B] How do you implement a stack in Go?
With a slice: `append` to push, and `s = s[:len(s)-1]` to pop, after you have read the last element.
[I] What is wrong with q = q[1:] for a queue that lives long?
The removed elements stay in the array until it is replaced, and pointers in them keep objects alive. Clear them, or use a ring buffer.
[I] When do you use a channel instead of a slice as a queue?
When several goroutines are involved. A channel has the locking built in and can block or refuse when it is full.
[I] Where is a stack used in the Go runtime?
Every goroutine has a call stack. It starts with a few kilobytes and grows as needed.
[I] How would you implement a queue with two stacks?
Push new items onto an "in" stack. To dequeue, if the "out" stack is empty, pop everything from "in" onto "out", which reverses the order; then pop from "out". Each item moves at most twice, so every operation is O(1) amortised.
[I] What is a ring buffer?
A fixed-size array with head and tail indexes that wrap around with `% size`. Enqueue and dequeue are O(1) with no copying or memory growth, which suits bounded queues.
[A] Why must every queue in a service have a limit?
Without one, a temporary overload fills the memory and brings the service down. With a limit, you can refuse, slow down the producer, or drop the oldest entries on purpose.
```

```quiz
[
  {"q": "Which structure gives the most recently added item first?", "options": ["Queue", "Stack", "Set"], "answer": 1, "why": "Stacks are last in, first out."},
  {"q": "Which search uses a queue?", "options": ["Breadth-first search", "Depth-first search", "Binary search"], "answer": 0, "why": "BFS visits nodes in the order they were discovered, which is exactly a queue."},
  {"q": "Which Go line pops the top of stack s?", "options": ["s.pop()", "s = s[:len(s)-1]", "s = s[1:]"], "answer": 1, "why": "Re-slicing drops the last element; s[1:] drops the first."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| Stack push / pop | `s.append(x)`, `s.pop()` | `s = append(s, x)`, `s = s[:len(s)-1]` |
| Queue | `collections.deque` | Slice or `container/list` |
| Dequeue | `q.popleft()` | `x := q[0]; q = q[1:]` |
:::
