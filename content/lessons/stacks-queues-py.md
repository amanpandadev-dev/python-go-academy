A **stack** is last in, first out (LIFO), like a pile of plates. A **queue** is first in, first out (FIFO), like a line at a counter. Both run in O(1) per operation and appear constantly: undo buttons, browser history, task schedulers and graph searches. Try them in the **Playgrounds** page first.

## The problem it solves

You press "undo", and the *last* change disappears, not the first. You stand at the counter, and the *first* one in the row is served first. Both are lists of waiting things. The only difference is who comes next. This rule is so important that both have names of their own.

**An analogy.** A **stack** is a pile of plates. You put clean ones on top, and take the next from the top too. *Last in, first out.* A **queue** is the line at the bakery. *First in, first out.* Nobody would dream of serving the last one first.

You use fewer operations than with a normal list: put in, take out, look. This is not a weakness. Whoever reads `stack.pop()` knows immediately how the program thinks.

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

## Following the stack

Brackets are the classic example. For each opening one, you remember which closing one you expect. The *last* opened must be closed *first*:

```python
def balanced(text):
    pairs, stack = {")": "(", "]": "[", "}": "{"}, []
    for i, ch in enumerate(text):
        if ch in "([{":
            stack.append(ch)
        elif ch in pairs:
            if not stack or stack.pop() != pairs[ch]:
                return f"problem at position {i}: {ch}"
        if ch in "()[]{}":
            print(f"{ch}  stack: {''.join(stack)}")
    return "fine" if not stack else f"never closed: {''.join(stack)}"

print(balanced("f(a[1])"))
print(balanced("(]"))
print(balanced("(("))
```

```text
(  stack: (
[  stack: ([
]  stack: (
)  stack:
fine
(  stack: (
problem at position 1: ]
(  stack: (
(  stack: ((
never closed: ((
```

There are three different ways to fail: the wrong kind, a closing one without an opening one, and an opening one that is left over. Beginners often forget the third.

## You already use a stack

Every time a function calls another, Python puts a note on a pile: "when this is finished, continue here". This is the **call stack**. The error message with its `Traceback` is exactly this pile, printed out. And a function that calls itself without end fills the pile, until Python stops with a `RecursionError`.

That also means: every recursion can be rewritten with a stack of your own. This helps when the depth becomes too large:

```python
def total_size(folder):
    size, stack = 0, [folder]
    while stack:
        current = stack.pop()
        for value in current.values():
            if isinstance(value, dict):
                stack.append(value)          # look at this folder later
            else:
                size += value
    return size

print(total_size({"a.txt": 10, "photos": {"1.jpg": 200, "old": {"2.jpg": 50}}}))
```

```text
260
```

If you replace `stack.pop()` by `queue.popleft()`, the program visits level by level instead of going deep first. That is the whole difference between the two searches in the lesson about graphs.

## A queue with a limit

```python
from collections import deque

last = deque(maxlen=3)              # keeps only the newest three
for n in [5, 8, 2, 9, 4]:
    last.append(n)
    print(list(last), round(sum(last) / len(last), 1))
```

```text
[5] 5.0
[5, 8] 6.5
[5, 8, 2] 5.0
[8, 2, 9] 6.3
[2, 9, 4] 5.0
```

A `deque` with `maxlen` throws away the oldest by itself. It is made for "the last ten messages of a chat" or a moving average.

Do not use `list.pop(0)` for queues. It moves all the other elements each time, and with 100,000 of them you feel it.

## Queues between threads

When several threads work together, use `queue.Queue`. It has the locks built in, and its `get` waits until something is there:

```python
# env: local
import queue, threading

jobs, results = queue.Queue(maxsize=10), queue.Queue()

def worker():
    while (n := jobs.get()) is not None:    # None is the signal to go home
        results.put(n * n)

threads = [threading.Thread(target=worker) for _ in range(3)]
for t in threads:
    t.start()
for n in range(5):
    jobs.put(n)
for _ in threads:
    jobs.put(None)
for t in threads:
    t.join()
print(sorted(results.get() for _ in range(5)))
```

```text
[0, 1, 4, 9, 16]
```

`maxsize` is a brake. If the workers cannot keep up, `put` waits, instead of filling the memory. Large systems do the same between whole programs, with a message queue.

## Real-world use: undo and redo

```python
class Editor:
    def __init__(self):
        self.text, self._undo, self._redo = "", [], []

    def write(self, s):
        self._undo.append(self.text)
        self._redo.clear()               # a new branch: the old future is gone
        self.text += s

    def undo(self):
        if self._undo:
            self._redo.append(self.text)
            self.text = self._undo.pop()

    def redo(self):
        if self._redo:
            self._undo.append(self.text)
            self.text = self._redo.pop()

e = Editor()
e.write("Hello"); e.write(" world")
e.undo(); print(repr(e.text))
e.redo(); print(repr(e.text))
e.undo(); e.write("!"); e.redo(); print(repr(e.text))
```

```text
'Hello'
'Hello world'
'Hello!'
```

Two stacks that pass each other the states: that is all there is behind Ctrl+Z.

## Common mistakes

- `list.pop(0)` or `list.insert(0, x)` for a queue: O(n) each time.
- Popping or peeking an empty stack raises `IndexError`. Check `if stack:` first.

## Exercises

1. Reverse a string using a stack.
2. Build a `MinStack` that returns the smallest item in O(1) (store the minimum alongside each item).
3. Implement a queue using two stacks.
4. Evaluate a postfix expression such as `"2 3 + 4 *"` (answer 20).

<details><summary>Solution to exercise 1</summary>

```python
def reverse(s):
    stack, out = list(s), []
    while stack:
        out.append(stack.pop())
    return "".join(out)

print(reverse("stack"))
```

```text
kcats
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
class MinStack:
    def __init__(self):
        self._items = []                      # pairs: value, smallest so far

    def push(self, x):
        low = min(x, self._items[-1][1]) if self._items else x
        self._items.append((x, low))

    def pop(self):
        return self._items.pop()[0]

    def min(self):
        return self._items[-1][1]

s = MinStack()
for x in [5, 2, 8, 1]:
    s.push(x)
print(s.min(), s.pop(), s.min())
```

```text
1 1 2
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
class Queue:
    def __init__(self):
        self._in, self._out = [], []

    def put(self, x):
        self._in.append(x)

    def get(self):
        if not self._out:
            while self._in:                   # turn the pile over
                self._out.append(self._in.pop())
        return self._out.pop()

q = Queue()
q.put(1); q.put(2)
print(q.get()); q.put(3); print(q.get(), q.get())
```

```text
1
2 3
```

Each element is moved at most once from one pile to the other. So on average, `get` is O(1).

</details>

<details><summary>Solution to exercise 4</summary>

```python
import operator

def postfix(expr):
    ops = {"+": operator.add, "-": operator.sub, "*": operator.mul, "/": operator.truediv}
    stack = []
    for token in expr.split():
        if token in ops:
            b, a = stack.pop(), stack.pop()   # the second operand is on top
            stack.append(ops[token](a, b))
        else:
            stack.append(float(token))
    return stack.pop()

print(postfix("2 3 + 4 *"), postfix("10 4 -"))
```

```text
20.0 6.0
```

</details>

```questions
[B] What do LIFO and FIFO mean?
Last in, first out: the stack. First in, first out: the queue.
[B] Which Python type do you use for a stack?
A list with `append` and `pop`. Both work at the end and are O(1).
[I] What is the difference between collections.deque and queue.Queue?
`deque` is a fast container for one thread. `queue.Queue` is for passing work between threads: its `get` and `put` can wait, and it can have a limit.
[I] What is the call stack?
The pile of functions that are not finished yet. Each call puts a frame on it with local variables and the place to return to.
[I] Where are stacks used in practice?
Undo functions, checking brackets, evaluating expressions, depth-first search, and the back button of a browser.
[I] Why use deque instead of a list for a queue?
A list is an array, so removing the first item shifts all the others: O(n). A deque is a linked structure of blocks with O(1) appends and pops at both ends.
[I] How would you implement a queue with two stacks?
Push new items onto an "in" stack. To dequeue, if the "out" stack is empty, pop everything from "in" onto "out", which reverses the order; then pop from "out". Each item moves at most twice, so every operation is O(1) amortised.
[A] Why should a queue between producer and consumer have a limit?
Without it, a fast producer fills the memory when the consumer is slow. With a limit, the producer has to wait, which is called backpressure.
```

```quiz
[
  {"q": "Which structure gives the most recently added item first?", "options": ["Queue", "Stack", "Set"], "answer": 1, "why": "Stacks are last in, first out."},
  {"q": "What is the cost of list.pop(0) on a Python list?", "options": ["O(1)", "O(n)", "O(log n)"], "answer": 1, "why": "All remaining items shift. Use deque.popleft() for O(1)."},
  {"q": "Which search uses a queue?", "options": ["Breadth-first search", "Depth-first search", "Binary search"], "answer": 0, "why": "BFS visits nodes in the order they were discovered, which is exactly a queue."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| Stack push / pop | `s.append(x)`, `s.pop()` | `s = append(s, x)`, `s = s[:len(s)-1]` |
| Queue | `collections.deque` | Slice or `container/list` |
| Dequeue | `q.popleft()` | `x := q[0]; q = q[1:]` |
:::
