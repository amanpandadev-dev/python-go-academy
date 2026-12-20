A linked list is a chain of **nodes**. Each node holds a value and a link to the next node. Unlike a list or slice, the items are not side by side in memory, so inserting at the front is O(1), but reaching the 100th item means walking past 99 others.

Watch the pointers move in the **Playgrounds → Linked list** page, or step through "Linked list: build and reverse" in the Code Lab.

## The node

```python
class Node:
    def __init__(self, val, next=None):
        self.val = val
        self.next = next          # None marks the end

head = Node(1, Node(2, Node(3)))  # 1 -> 2 -> 3
cur = head
while cur:
    print(cur.val, end=" -> ")
    cur = cur.next
print("None")
```

```go
package main

import "fmt"

type Node struct {
    Val  int
    Next *Node // a pointer to the next node; nil marks the end
}

func main() {
    head := &Node{1, &Node{2, &Node{3, nil}}}
    for cur := head; cur != nil; cur = cur.Next {
        fmt.Print(cur.Val, " -> ")
    }
    fmt.Println("nil")
}
```

In Python every object is already reached through a reference, so `next` simply refers to another `Node`. In Go you write the pointer type `*Node` yourself. Go has no pointer arithmetic, so pointers are safe to use.

## A linked list class

```python
class Node:
    def __init__(self, val, next=None):
        self.val, self.next = val, next

class LinkedList:
    def __init__(self):
        self.head = None
        self.size = 0

    def push_front(self, val):           # O(1)
        self.head = Node(val, self.head)
        self.size += 1

    def append(self, val):               # O(n): walk to the end
        node = Node(val)
        if not self.head:
            self.head = node
        else:
            cur = self.head
            while cur.next:
                cur = cur.next
            cur.next = node
        self.size += 1

    def delete(self, val):               # O(n)
        dummy = Node(0, self.head)       # a dummy node removes the "is it the head?" special case
        prev = dummy
        while prev.next:
            if prev.next.val == val:
                prev.next = prev.next.next
                self.size -= 1
                break
            prev = prev.next
        self.head = dummy.next

    def __iter__(self):
        cur = self.head
        while cur:
            yield cur.val
            cur = cur.next

ll = LinkedList()
for v in [3, 2, 1]:
    ll.push_front(v)
ll.append(4)
ll.delete(2)
print(list(ll), ll.size)        # [1, 3, 4] 3
```

```go
package main

import "fmt"

type Node struct {
    Val  int
    Next *Node
}

type LinkedList struct {
    Head *Node
    Size int
}

func (l *LinkedList) PushFront(v int) { // O(1)
    l.Head = &Node{v, l.Head}
    l.Size++
}

func (l *LinkedList) Append(v int) { // O(n)
    n := &Node{Val: v}
    if l.Head == nil {
        l.Head = n
    } else {
        cur := l.Head
        for cur.Next != nil {
            cur = cur.Next
        }
        cur.Next = n
    }
    l.Size++
}

func (l *LinkedList) Delete(v int) { // O(n)
    dummy := &Node{Next: l.Head}
    for prev := dummy; prev.Next != nil; prev = prev.Next {
        if prev.Next.Val == v {
            prev.Next = prev.Next.Next
            l.Size--
            break
        }
    }
    l.Head = dummy.Next
}

func (l *LinkedList) Values() []int {
    var out []int
    for cur := l.Head; cur != nil; cur = cur.Next {
        out = append(out, cur.Val)
    }
    return out
}

func main() {
    var ll LinkedList
    for _, v := range []int{3, 2, 1} {
        ll.PushFront(v)
    }
    ll.Append(4)
    ll.Delete(2)
    fmt.Println(ll.Values(), ll.Size)
}
```

The methods have a **pointer receiver** (`l *LinkedList`) because they change the list.

## Reverse a list

The most asked linked-list question. Walk the list once, turning each arrow around. Keep three pointers: `prev`, `cur` and `next`.

```python
class Node:
    def __init__(self, val, next=None):
        self.val, self.next = val, next

def reverse(head):
    prev, cur = None, head
    while cur:
        nxt = cur.next      # 1. remember the rest
        cur.next = prev     # 2. flip the arrow
        prev = cur          # 3. move prev forward
        cur = nxt           # 4. move cur forward
    return prev             # prev is the new head

head = reverse(Node(1, Node(2, Node(3))))
print(head.val, head.next.val, head.next.next.val)   # 3 2 1
```

```go
package main

import "fmt"

type Node struct {
    Val  int
    Next *Node
}

func reverse(head *Node) *Node {
    var prev *Node
    cur := head
    for cur != nil {
        next := cur.Next
        cur.Next = prev
        prev = cur
        cur = next
    }
    return prev
}

func main() {
    head := reverse(&Node{1, &Node{2, &Node{3, nil}}})
    fmt.Println(head.Val, head.Next.Val, head.Next.Next.Val)
}
```

O(n) time and O(1) extra space.

## Fast and slow pointers

Move one pointer one step and another two steps at a time. When the fast one reaches the end, the slow one is in the middle. If the list has a loop, the two will eventually meet.

```python
class Node:
    def __init__(self, val, next=None):
        self.val, self.next = val, next

def middle(head):
    slow = fast = head
    while fast and fast.next:
        slow, fast = slow.next, fast.next.next
    return slow.val

def has_cycle(head):
    slow = fast = head
    while fast and fast.next:
        slow, fast = slow.next, fast.next.next
        if slow is fast:          # the same node object
            return True
    return False

nodes = Node(1, Node(2, Node(3, Node(4, Node(5)))))
print(middle(nodes), has_cycle(nodes))   # 3 False
```

```go
package main

import "fmt"

type Node struct {
    Val  int
    Next *Node
}

func middle(head *Node) int {
    slow, fast := head, head
    for fast != nil && fast.Next != nil {
        slow, fast = slow.Next, fast.Next.Next
    }
    return slow.Val
}

func hasCycle(head *Node) bool {
    slow, fast := head, head
    for fast != nil && fast.Next != nil {
        slow, fast = slow.Next, fast.Next.Next
        if slow == fast { // compares pointers: the same node
            return true
        }
    }
    return false
}

func main() {
    n5 := &Node{Val: 5}
    head := &Node{1, &Node{2, &Node{3, &Node{4, n5}}}}
    fmt.Println(middle(head), hasCycle(head))
    n5.Next = head.Next // make a loop: 5 points back to 2
    fmt.Println(hasCycle(head))
}
```

## Doubly linked lists

Each node also points to the previous node, so you can remove a node you already hold in O(1) and walk backwards. Python's `collections.deque` and Go's `container/list` are built this way, and an LRU cache combines one with a hash map.

## Linked list vs list or slice

| Operation | Python list / Go slice | Singly linked list |
| --- | --- | --- |
| Read item i | O(1) | O(n) |
| Insert or delete at the front | O(n) | O(1) |
| Insert after a node you hold | O(n) | O(1) |
| Append at the end | O(1) amortised | O(1) with a tail pointer, else O(n) |
| Memory | Compact, cache-friendly | One extra pointer per node |

In everyday code, lists and slices win because computers read neighbouring memory very fast. Linked lists matter for interviews, for O(1) splicing, and inside other structures.

## Common mistakes

- Losing the rest of the list by changing `cur.next` before saving it.
- Forgetting the empty-list and one-node cases. A dummy head node often removes them.
- **Python:** comparing nodes with `==` when you mean "same node". Use `is`.
- **Go:** calling a method on a nil `*Node` and reading its fields panics. Check for `nil` first.

## Practice

1. Merge two sorted linked lists into one sorted list.
2. Remove the n-th node from the end in one pass (keep two pointers n apart).
3. Check whether a linked list is a palindrome in O(1) extra space.
4. Find the node where two linked lists join.
5. Reverse a linked list recursively.

## Interview questions

<details><summary>When is a linked list better than an array?</summary>

When you insert and remove often at the front or in the middle at positions you already hold, and rarely need index access. Arrays are better for random access, searching and memory locality.
</details>

<details><summary>How does Floyd's cycle detection work?</summary>

A slow pointer moves one step and a fast pointer two. If there is no cycle, fast reaches the end. If there is one, fast enters the loop and gains one step per move on slow, so they must meet. Time O(n), space O(1).
</details>

```quiz
[
  {"q": "What is the cost of inserting at the front of a singly linked list?", "options": ["O(1)", "O(n)", "O(log n)"], "answer": 0, "why": "Make a new node that points to the old head; nothing else moves."},
  {"q": "When reversing a linked list, what must you do before changing cur.next?", "options": ["Free the node", "Save cur.next in another variable", "Count the nodes"], "answer": 1, "why": "Otherwise you lose the only link to the rest of the list."},
  {"q": "In Go, what type does the Next field have in a linked-list node?", "options": ["Node", "*Node", "[]Node"], "answer": 1, "why": "A struct cannot contain itself directly; it holds a pointer to the next node."}
]
```
