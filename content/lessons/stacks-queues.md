A **stack** is last in, first out (LIFO), like a pile of plates. A **queue** is first in, first out (FIFO), like a line at a counter. Both run in O(1) per operation and appear constantly: undo buttons, browser history, task schedulers and graph searches. Try them in the **Playgrounds** page first.

::: python
## Stack: a list

`append` pushes onto the end and `pop` removes from the end. Both are O(1).

```python
stack = []
stack.append(1)        # push
stack.append(2)
stack.append(3)
print(stack[-1])       # peek: 3
print(stack.pop())     # pop: 3
print(stack, not stack)  # [1, 2] False
```

## A reusable Stack class

```python
class Stack:
    def __init__(self):
        self._items = []

    def push(self, x):
        self._items.append(x)

    def pop(self):
        if not self._items:
            raise IndexError("pop from empty stack")
        return self._items.pop()

    def peek(self):
        return self._items[-1] if self._items else None

    def __len__(self):
        return len(self._items)

s = Stack()
s.push("a"); s.push("b")
print(s.pop(), len(s))
```

## Queue: collections.deque

Never use `list.pop(0)` as a queue: it shifts every item, O(n). `deque` is O(1) at both ends.

```python
from collections import deque

q = deque()
q.append("Ravi")         # enqueue at the back
q.append("Meena")
q.append("Joe")
print(q.popleft())       # dequeue from the front: Ravi
print(q[0], len(q))      # peek: Meena 2
```

For queues shared between threads, use `queue.Queue`; for priorities, `heapq` (see Heaps).

## Classic problem: matching brackets

Push every opening bracket. For every closing bracket, the top of the stack must be its partner.

```python
def is_valid(s):
    pairs = {")": "(", "]": "[", "}": "{"}
    stack = []
    for ch in s:
        if ch in "([{":
            stack.append(ch)
        elif ch in pairs:
            if not stack or stack.pop() != pairs[ch]:
                return False
    return not stack

print(is_valid("{[()]}"), is_valid("([)]"), is_valid("(("))
```

## Classic problem: next greater element

For each number, find the next bigger number to its right. A **monotonic stack** of indexes that are still waiting solves it in O(n), because each index is pushed and popped once.

```python
def next_greater(nums):
    res = [-1] * len(nums)
    stack = []                          # indexes waiting for a bigger number
    for i, x in enumerate(nums):
        while stack and nums[stack[-1]] < x:
            res[stack.pop()] = x
        stack.append(i)
    return res

print(next_greater([2, 1, 3, 5, 4]))   # [3, 3, 5, -1, -1]
```

## Common mistakes

- `list.pop(0)` or `list.insert(0, x)` for a queue: O(n) each time.
- Popping or peeking an empty stack raises `IndexError`. Check `if stack:` first.

## Practice

1. Reverse a string using a stack.
2. Build a `MinStack` that returns the smallest item in O(1) (store the minimum alongside each item).
3. Implement a queue using two stacks.
4. Evaluate a postfix expression such as `"2 3 + 4 *"` (answer 20).

## Interview questions

<details><summary>Why use deque instead of a list for a queue?</summary>

A list is an array, so removing the first item shifts all the others: O(n). A deque is a linked structure of blocks with O(1) appends and pops at both ends.
</details>

<details><summary>How would you implement a queue with two stacks?</summary>

Push new items onto an "in" stack. To dequeue, if the "out" stack is empty, pop everything from "in" onto "out", which reverses the order; then pop from "out". Each item moves at most twice, so every operation is O(1) amortised.
</details>

```quiz-python
[
  {"q": "Which structure gives the most recently added item first?", "options": ["Queue", "Stack", "Set"], "answer": 1, "why": "Stacks are last in, first out."},
  {"q": "What is the cost of list.pop(0) on a Python list?", "options": ["O(1)", "O(n)", "O(log n)"], "answer": 1, "why": "All remaining items shift. Use deque.popleft() for O(1)."},
  {"q": "Which search uses a queue?", "options": ["Breadth-first search", "Depth-first search", "Binary search"], "answer": 0, "why": "BFS visits nodes in the order they were discovered, which is exactly a queue."}
]
```
:::

::: go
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

## Common mistakes

- Writing `stack[:len(stack)-1]` without assigning it back.
- Indexing an empty slice panics. Check `len(stack) > 0` first.
- Using a buffered channel as a general-purpose queue: channels are for communication between goroutines.

## Practice

1. Reverse a string using a stack of runes.
2. Build a `MinStack` that returns the smallest item in O(1).
3. Implement a queue using two stacks.
4. Evaluate a postfix expression such as `"2 3 + 4 *"` (answer 20).

## Interview questions

<details><summary>How would you implement a queue with two stacks?</summary>

Push new items onto an "in" stack. To dequeue, if the "out" stack is empty, pop everything from "in" onto "out", which reverses the order; then pop from "out". Each item moves at most twice, so every operation is O(1) amortised.
</details>

<details><summary>What is a ring buffer?</summary>

A fixed-size array with head and tail indexes that wrap around with `% size`. Enqueue and dequeue are O(1) with no copying or memory growth, which suits bounded queues.
</details>

```quiz-go
[
  {"q": "Which structure gives the most recently added item first?", "options": ["Queue", "Stack", "Set"], "answer": 1, "why": "Stacks are last in, first out."},
  {"q": "Which search uses a queue?", "options": ["Breadth-first search", "Depth-first search", "Binary search"], "answer": 0, "why": "BFS visits nodes in the order they were discovered, which is exactly a queue."},
  {"q": "Which Go line pops the top of stack s?", "options": ["s.pop()", "s = s[:len(s)-1]", "s = s[1:]"], "answer": 1, "why": "Re-slicing drops the last element; s[1:] drops the first."}
]
```
:::

::: compare
| | Python | Go |
| --- | --- | --- |
| Stack push / pop | `s.append(x)`, `s.pop()` | `s = append(s, x)`, `s = s[:len(s)-1]` |
| Queue | `collections.deque` | Slice or `container/list` |
| Dequeue | `q.popleft()` | `x := q[0]; q = q[1:]` |
:::
