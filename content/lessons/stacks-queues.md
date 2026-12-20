A **stack** is last in, first out (LIFO), like a pile of plates. A **queue** is first in, first out (FIFO), like a line at a counter. Both are simple, both run in O(1) per operation, and both appear constantly: undo buttons, browser history, task schedulers and graph searches.

Try them in the **Playgrounds** page first, then read on.

## Stack

```python
stack = []
stack.append(1)        # push
stack.append(2)
stack.append(3)
print(stack[-1])       # peek: 3
print(stack.pop())     # pop: 3
print(stack, not stack)  # [1, 2] False
```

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

## A reusable stack type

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

## Queue

Never use `list.pop(0)` in Python as a queue: it shifts every item, O(n). Use `collections.deque`.

```python
from collections import deque

q = deque()
q.append("Ravi")         # enqueue at the back
q.append("Meena")
q.append("Joe")
print(q.popleft())       # dequeue from the front: Ravi
print(q[0], len(q))      # peek: Meena 2
```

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

`q = q[1:]` is O(1), but the array behind the slice keeps the old items until the slice is copied, so a long-running queue can hold on to memory. For heavy use, `container/list` or a ring buffer avoids that.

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

## Classic problem: next greater element (monotonic stack)

For each number, find the next number to its right that is bigger. A stack of "still waiting" indexes solves it in O(n).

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

## Where you will meet them

| Stack | Queue |
| --- | --- |
| Undo / redo | Print jobs, task scheduling |
| Function calls (the call stack) | Breadth-first search |
| Depth-first search without recursion | Message queues between programs |
| Parsing expressions and brackets | Rate limiting, sliding windows |

## Common mistakes

- **Python:** using `list.pop(0)` or `list.insert(0, x)` for a queue: O(n) each time.
- **Both:** popping or peeking an empty stack. Check the length first.
- **Go:** writing `stack[:len(stack)-1]` without assigning it back.

## Practice

1. Reverse a string using a stack.
2. Build a `MinStack` that returns the smallest item in O(1) (store the minimum alongside each item).
3. Implement a queue using two stacks.
4. Evaluate a postfix expression such as `"2 3 + 4 *"` (answer 20).
5. Simulate a printer queue: add jobs, then print them in order with their wait time.

## Interview questions

<details><summary>How would you implement a queue with two stacks?</summary>

Push new items onto an "in" stack. To dequeue, if the "out" stack is empty, pop everything from "in" and push it onto "out", which reverses the order; then pop from "out". Each item moves at most twice, so every operation is O(1) amortised.
</details>

<details><summary>Why use deque instead of a list for a queue in Python?</summary>

A list is an array, so removing the first item shifts all the others: O(n). A deque is a linked block structure with O(1) appends and pops at both ends.
</details>

```quiz
[
  {"q": "Which structure gives the most recently added item first?", "options": ["Queue", "Stack", "Set"], "answer": 1, "why": "Stacks are last in, first out."},
  {"q": "What is the cost of list.pop(0) on a Python list?", "options": ["O(1)", "O(n)", "O(log n)"], "answer": 1, "why": "All remaining items shift. Use deque.popleft() for O(1)."},
  {"q": "Which search uses a queue?", "options": ["Breadth-first search", "Depth-first search", "Binary search"], "answer": 0, "why": "BFS visits nodes in the order they were discovered, which is exactly a queue."}
]
```
