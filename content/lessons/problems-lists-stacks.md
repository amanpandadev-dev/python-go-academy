Ten problems on linked lists, stacks and queues. The linked-list solutions include two small helpers, `build` (list → linked list) and `values` (linked list → list), so each one runs on its own.

### 21. Reverse a linked list

`1 → 2 → 3 → 4` → `4 → 3 → 2 → 1`.

**Idea:** walk once with `prev`, `cur` and `next`, turning each link around. **Time** O(n), **space** O(1).

::: python
```python
class ListNode:
    def __init__(self, val, next=None):
        self.val, self.next = val, next

def build(vals):
    head = None
    for v in reversed(vals):
        head = ListNode(v, head)
    return head

def values(head):
    out = []
    while head:
        out.append(head.val)
        head = head.next
    return out

def reverse(head):
    prev = None
    while head:
        head.next, prev, head = prev, head, head.next
    return prev

print(values(reverse(build([1, 2, 3, 4]))))
```
:::

::: go
```go
type ListNode struct {
    Val  int
    Next *ListNode
}

func build(vals []int) *ListNode {
    var head *ListNode
    for i := len(vals) - 1; i >= 0; i-- {
        head = &ListNode{vals[i], head}
    }
    return head
}

func values(h *ListNode) []int {
    var out []int
    for ; h != nil; h = h.Next {
        out = append(out, h.Val)
    }
    return out
}

func reverse(head *ListNode) *ListNode {
    var prev *ListNode
    for head != nil {
        next := head.Next
        head.Next = prev
        prev, head = head, next
    }
    return prev
}

func main() {
    fmt.Println(values(reverse(build([]int{1, 2, 3, 4}))))
}
```
:::

### 22. Merge two sorted lists

`1 → 2 → 4` and `1 → 3 → 4` → `1 → 1 → 2 → 3 → 4 → 4`.

**Idea:** a dummy head and a tail pointer; repeatedly attach the smaller front node. **Time** O(m + n), **space** O(1).

::: python
```python
class ListNode:
    def __init__(self, val, next=None):
        self.val, self.next = val, next

def build(vals):
    head = None
    for v in reversed(vals):
        head = ListNode(v, head)
    return head

def values(head):
    out = []
    while head:
        out.append(head.val); head = head.next
    return out

def merge(a, b):
    dummy = tail = ListNode(0)
    while a and b:
        if a.val <= b.val:
            tail.next, a = a, a.next
        else:
            tail.next, b = b, b.next
        tail = tail.next
    tail.next = a or b
    return dummy.next

print(values(merge(build([1, 2, 4]), build([1, 3, 4]))))
```
:::

::: go
```go
type ListNode struct {
    Val  int
    Next *ListNode
}

func build(vals []int) *ListNode {
    var head *ListNode
    for i := len(vals) - 1; i >= 0; i-- {
        head = &ListNode{vals[i], head}
    }
    return head
}

func values(h *ListNode) []int {
    var out []int
    for ; h != nil; h = h.Next {
        out = append(out, h.Val)
    }
    return out
}

func merge(a, b *ListNode) *ListNode {
    dummy := &ListNode{}
    tail := dummy
    for a != nil && b != nil {
        if a.Val <= b.Val {
            tail.Next, a = a, a.Next
        } else {
            tail.Next, b = b, b.Next
        }
        tail = tail.Next
    }
    if a != nil {
        tail.Next = a
    } else {
        tail.Next = b
    }
    return dummy.Next
}

func main() {
    fmt.Println(values(merge(build([]int{1, 2, 4}), build([]int{1, 3, 4}))))
}
```
:::

### 23. Linked list cycle and where it starts

Detect a loop, and return the node where it begins.

**Idea:** Floyd's tortoise and hare. After slow and fast meet, move one pointer back to the head; stepping both one at a time, they meet at the cycle start. **Time** O(n), **space** O(1).

::: python
```python
class ListNode:
    def __init__(self, val, next=None):
        self.val, self.next = val, next

def cycle_start(head):
    slow = fast = head
    while fast and fast.next:
        slow, fast = slow.next, fast.next.next
        if slow is fast:
            slow = head
            while slow is not fast:
                slow, fast = slow.next, fast.next
            return slow
    return None

nodes = [ListNode(v) for v in [3, 2, 0, -4]]
for a, b in zip(nodes, nodes[1:]):
    a.next = b
nodes[-1].next = nodes[1]               # -4 points back to 2
print(cycle_start(nodes[0]).val, cycle_start(ListNode(1)))
```
:::

::: go
```go
type ListNode struct {
    Val  int
    Next *ListNode
}

func cycleStart(head *ListNode) *ListNode {
    slow, fast := head, head
    for fast != nil && fast.Next != nil {
        slow, fast = slow.Next, fast.Next.Next
        if slow == fast {
            slow = head
            for slow != fast {
                slow, fast = slow.Next, fast.Next
            }
            return slow
        }
    }
    return nil
}

func main() {
    n := []*ListNode{{Val: 3}, {Val: 2}, {Val: 0}, {Val: -4}}
    for i := 0; i < 3; i++ {
        n[i].Next = n[i+1]
    }
    n[3].Next = n[1]
    fmt.Println(cycleStart(n[0]).Val, cycleStart(&ListNode{Val: 1}) == nil)
}
```
:::

### 24. Remove the n-th node from the end

`1 → 2 → 3 → 4 → 5`, n = 2 → `1 → 2 → 3 → 5`.

**Idea:** move a fast pointer n + 1 steps ahead of a slow one (both starting at a dummy), then move both until fast falls off the end; slow sits just before the node to remove. One pass.

::: python
```python
class ListNode:
    def __init__(self, val, next=None):
        self.val, self.next = val, next

def build(vals):
    head = None
    for v in reversed(vals):
        head = ListNode(v, head)
    return head

def values(head):
    out = []
    while head:
        out.append(head.val); head = head.next
    return out

def remove_nth_from_end(head, n):
    dummy = ListNode(0, head)
    fast = slow = dummy
    for _ in range(n + 1):
        fast = fast.next
    while fast:
        fast, slow = fast.next, slow.next
    slow.next = slow.next.next
    return dummy.next

print(values(remove_nth_from_end(build([1, 2, 3, 4, 5]), 2)), values(remove_nth_from_end(build([1]), 1)))
```
:::

::: go
```go
type ListNode struct {
    Val  int
    Next *ListNode
}

func build(vals []int) *ListNode {
    var head *ListNode
    for i := len(vals) - 1; i >= 0; i-- {
        head = &ListNode{vals[i], head}
    }
    return head
}

func values(h *ListNode) []int {
    out := []int{}
    for ; h != nil; h = h.Next {
        out = append(out, h.Val)
    }
    return out
}

func removeNthFromEnd(head *ListNode, n int) *ListNode {
    dummy := &ListNode{Next: head}
    fast, slow := dummy, dummy
    for i := 0; i <= n; i++ {
        fast = fast.Next
    }
    for fast != nil {
        fast, slow = fast.Next, slow.Next
    }
    slow.Next = slow.Next.Next
    return dummy.Next
}

func main() {
    fmt.Println(values(removeNthFromEnd(build([]int{1, 2, 3, 4, 5}), 2)), values(removeNthFromEnd(build([]int{1}), 1)))
}
```
:::

### 25. Add two numbers stored as lists

Digits are stored in reverse order: `2 → 4 → 3` (342) + `5 → 6 → 4` (465) = `7 → 0 → 8` (807).

**Idea:** add digit by digit like on paper, carrying into the next node. **Time** O(max(m, n)).

::: python
```python
class ListNode:
    def __init__(self, val, next=None):
        self.val, self.next = val, next

def build(vals):
    head = None
    for v in reversed(vals):
        head = ListNode(v, head)
    return head

def values(head):
    out = []
    while head:
        out.append(head.val); head = head.next
    return out

def add_two(a, b):
    dummy = tail = ListNode(0)
    carry = 0
    while a or b or carry:
        total = carry + (a.val if a else 0) + (b.val if b else 0)
        carry, digit = divmod(total, 10)
        tail.next = ListNode(digit)
        tail = tail.next
        a = a.next if a else None
        b = b.next if b else None
    return dummy.next

print(values(add_two(build([2, 4, 3]), build([5, 6, 4]))), values(add_two(build([9, 9]), build([1]))))
```
:::

::: go
```go
type ListNode struct {
    Val  int
    Next *ListNode
}

func build(vals []int) *ListNode {
    var head *ListNode
    for i := len(vals) - 1; i >= 0; i-- {
        head = &ListNode{vals[i], head}
    }
    return head
}

func values(h *ListNode) []int {
    var out []int
    for ; h != nil; h = h.Next {
        out = append(out, h.Val)
    }
    return out
}

func addTwo(a, b *ListNode) *ListNode {
    dummy := &ListNode{}
    tail, carry := dummy, 0
    for a != nil || b != nil || carry > 0 {
        total := carry
        if a != nil {
            total += a.Val
            a = a.Next
        }
        if b != nil {
            total += b.Val
            b = b.Next
        }
        carry = total / 10
        tail.Next = &ListNode{Val: total % 10}
        tail = tail.Next
    }
    return dummy.Next
}

func main() {
    fmt.Println(values(addTwo(build([]int{2, 4, 3}), build([]int{5, 6, 4}))), values(addTwo(build([]int{9, 9}), build([]int{1}))))
}
```
:::

### 26. Valid parentheses

Is every bracket closed by the right type, in the right order? `"([]{})"` → true, `"(]"` → false.

**Idea:** push opening brackets; each closing bracket must match the top of the stack. **Time** O(n).

::: python
```python
def is_valid(s):
    pairs = {")": "(", "]": "[", "}": "{"}
    stack = []
    for ch in s:
        if ch in pairs:
            if not stack or stack.pop() != pairs[ch]:
                return False
        else:
            stack.append(ch)
    return not stack

print(is_valid("([]{})"), is_valid("(]"), is_valid("(("))
```
:::

::: go
```go
func isValid(s string) bool {
    pairs := map[rune]rune{')': '(', ']': '[', '}': '{'}
    var stack []rune
    for _, ch := range s {
        if open, ok := pairs[ch]; ok {
            if len(stack) == 0 || stack[len(stack)-1] != open {
                return false
            }
            stack = stack[:len(stack)-1]
        } else {
            stack = append(stack, ch)
        }
    }
    return len(stack) == 0
}

func main() {
    fmt.Println(isValid("([]{})"), isValid("(]"), isValid("(("))
}
```
:::

### 27. Min stack

A stack with push, pop, top and get_min, all O(1).

**Idea:** store each value together with the minimum at the time it was pushed.

::: python
```python
class MinStack:
    def __init__(self):
        self.items = []                      # (value, min so far)

    def push(self, x):
        m = min(x, self.items[-1][1]) if self.items else x
        self.items.append((x, m))

    def pop(self):
        return self.items.pop()[0]

    def top(self):
        return self.items[-1][0]

    def get_min(self):
        return self.items[-1][1]

s = MinStack()
for x in [5, 3, 7, 2]:
    s.push(x)
print(s.get_min()); s.pop(); print(s.get_min(), s.top())
```
:::

::: go
```go
type pair struct{ val, min int }

type MinStack struct{ items []pair }

func (s *MinStack) Push(x int) {
    m := x
    if n := len(s.items); n > 0 {
        m = min(x, s.items[n-1].min)
    }
    s.items = append(s.items, pair{x, m})
}

func (s *MinStack) Pop() int {
    top := s.items[len(s.items)-1]
    s.items = s.items[:len(s.items)-1]
    return top.val
}

func (s *MinStack) Top() int    { return s.items[len(s.items)-1].val }
func (s *MinStack) GetMin() int { return s.items[len(s.items)-1].min }

func main() {
    var s MinStack
    for _, x := range []int{5, 3, 7, 2} {
        s.Push(x)
    }
    fmt.Println(s.GetMin())
    s.Pop()
    fmt.Println(s.GetMin(), s.Top())
}
```
:::

### 28. Daily temperatures

For each day, how many days until a warmer one? `[73, 74, 75, 71, 69, 72, 76, 73]` → `[1, 1, 4, 2, 1, 1, 0, 0]`.

**Idea:** a monotonic stack of days still waiting for a warmer day. **Time** O(n).

::: python
```python
def daily_temperatures(t):
    out = [0] * len(t)
    stack = []
    for i, x in enumerate(t):
        while stack and t[stack[-1]] < x:
            j = stack.pop()
            out[j] = i - j
        stack.append(i)
    return out

print(daily_temperatures([73, 74, 75, 71, 69, 72, 76, 73]))
```
:::

::: go
```go
func dailyTemperatures(t []int) []int {
    out := make([]int, len(t))
    var stack []int
    for i, x := range t {
        for len(stack) > 0 && t[stack[len(stack)-1]] < x {
            j := stack[len(stack)-1]
            stack = stack[:len(stack)-1]
            out[j] = i - j
        }
        stack = append(stack, i)
    }
    return out
}

func main() {
    fmt.Println(dailyTemperatures([]int{73, 74, 75, 71, 69, 72, 76, 73}))
}
```
:::

### 29. Evaluate Reverse Polish notation

`["2", "1", "+", "3", "*"]` → 9; division truncates toward zero.

**Idea:** push numbers; an operator pops two, applies itself, and pushes the result. **Time** O(n).

::: python
```python
def eval_rpn(tokens):
    stack = []
    for t in tokens:
        if t in ("+", "-", "*", "/"):
            b, a = stack.pop(), stack.pop()
            if t == "+": stack.append(a + b)
            elif t == "-": stack.append(a - b)
            elif t == "*": stack.append(a * b)
            else: stack.append(int(a / b))   # truncate toward zero
        else:
            stack.append(int(t))
    return stack[0]

print(eval_rpn(["2", "1", "+", "3", "*"]), eval_rpn(["4", "13", "5", "/", "+"]))
```
:::

::: go
```go
func evalRPN(tokens []string) int {
    var stack []int
    for _, t := range tokens {
        switch t {
        case "+", "-", "*", "/":
            b, a := stack[len(stack)-1], stack[len(stack)-2]
            stack = stack[:len(stack)-2]
            var r int
            switch t {
            case "+":
                r = a + b
            case "-":
                r = a - b
            case "*":
                r = a * b
            default:
                r = a / b // Go already truncates toward zero
            }
            stack = append(stack, r)
        default:
            n, _ := strconv.Atoi(t)
            stack = append(stack, n)
        }
    }
    return stack[0]
}

func main() {
    fmt.Println(evalRPN([]string{"2", "1", "+", "3", "*"}), evalRPN([]string{"4", "13", "5", "/", "+"}))
}
```
:::

### 30. Sliding window maximum

The maximum of every window of size k. `[1, 3, -1, -3, 5, 3, 6, 7], k = 3` → `[3, 3, 5, 5, 6, 7]`.

**Idea:** a deque of indexes whose values are decreasing; the front is the window's maximum. Drop indexes that leave the window or that a new, bigger value makes useless. **Time** O(n).

::: python
```python
from collections import deque

def max_sliding_window(nums, k):
    dq, out = deque(), []
    for i, x in enumerate(nums):
        while dq and nums[dq[-1]] <= x:
            dq.pop()                       # smaller values can never be a maximum again
        dq.append(i)
        if dq[0] <= i - k:
            dq.popleft()                   # front left the window
        if i >= k - 1:
            out.append(nums[dq[0]])
    return out

print(max_sliding_window([1, 3, -1, -3, 5, 3, 6, 7], 3))
```
:::

::: go
```go
func maxSlidingWindow(nums []int, k int) []int {
    var dq, out []int // dq holds indexes
    for i, x := range nums {
        for len(dq) > 0 && nums[dq[len(dq)-1]] <= x {
            dq = dq[:len(dq)-1]
        }
        dq = append(dq, i)
        if dq[0] <= i-k {
            dq = dq[1:]
        }
        if i >= k-1 {
            out = append(out, nums[dq[0]])
        }
    }
    return out
}

func main() {
    fmt.Println(maxSlidingWindow([]int{1, 3, -1, -3, 5, 3, 6, 7}, 3))
}
```
:::
