A linked list is a chain of **nodes**. Each node holds a value and a link to the next node. The items are not side by side in memory, so inserting at the front is O(1), but reaching the 100th item means walking past 99 others. Watch the pointers move in **Playgrounds → Linked list**.

## The problem it solves

In a slice, all the elements lie next to each other. That is why you can jump to place 500 at once, and why inserting at the front is slow: everything has to move. A **linked list** gives up the neighbourhood. Each element only knows where the next one is.

**An analogy.** Think of a treasure hunt. The first note says "the next clue is under the bench", and there you find the next note. To get to clue 7, you have to visit the first six. But if you want to add a clue between 3 and 4, you only change *one* note.

Honestly: in Go, you will nearly always use a slice. You learn linked lists because they teach you to handle **pointers** safely, and because they are part of the cache at the end of this lesson.

## The node

A node's `Next` field is a **pointer** to another node, `*Node`; `nil` marks the end. A struct cannot contain itself directly, but it can hold a pointer to its own type. Go has no pointer arithmetic, so pointers are safe to use.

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

## A linked list type

Methods that change the list take a **pointer receiver** (`l *LinkedList`). A dummy node in front of the head removes the special case of deleting the first node.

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

## Reverse a list

Walk the list once, turning each arrow around with three pointers: `prev`, `cur` and `next`. O(n) time, O(1) extra space.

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

## Fast and slow pointers

Move one pointer one step and another two steps at a time. When the fast one reaches the end, the slow one is in the middle. If the list has a loop, the two eventually meet. Comparing pointers with `==` checks for the same node.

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

`container/list` in the standard library is a ready-made doubly linked list.

## First connect, then cut

Changing a linked list means bending pointers, and the *order* matters:

```go
package main

import (
    "fmt"
    "strconv"
    "strings"
)

type Node struct {
    Val  int
    Next *Node
}

func (n *Node) String() string {
    var parts []string
    for ; n != nil; n = n.Next {
        parts = append(parts, strconv.Itoa(n.Val))
    }
    return "[" + strings.Join(parts, " ") + "]"
}

func main() {
    a := &Node{1, &Node{3, nil}}
    fmt.Println(a)
    b := &Node{Val: 2}
    b.Next = a.Next // 1. the new one points to the rest
    a.Next = b      // 2. only now cut the old connection
    fmt.Println(a)
}
```

```text
[1 3]
[1 2 3]
```

If you swapped the two lines, `b.Next` would point to `b` itself. The rest would be lost, and `String` would run forever. Note that `String` works with a nil receiver too: an empty list prints as `[]`.

## Reversing, step by step

```go
package main

import "fmt"

type Node struct {
    Val  int
    Next *Node
}

func show(n *Node) (out []int) {
    for ; n != nil; n = n.Next {
        out = append(out, n.Val)
    }
    return out
}

func main() {
    todo := &Node{1, &Node{2, &Node{3, nil}}}
    var done *Node
    for todo != nil {
        todo.Next, done, todo = done, todo, todo.Next
        fmt.Println("done", show(done), "todo", show(todo))
    }
}
```

```text
done [1] todo [2 3]
done [2 1] todo [3]
done [3 2 1] todo []
```

After each round, both parts are complete lists: one is already turned around, the other still waits. If you can say such a sentence about your loop, you no longer have to memorise the code. The assignment in one line works, because Go reads the whole right side before it writes.

## The dummy node

Deleting the *first* element is a special case, because no node points to it. Put an invented node in front, and the special case disappears:

```go
package main

import "fmt"

type Node struct {
    Val  int
    Next *Node
}

func removeAll(head *Node, x int) *Node {
    dummy := Node{Next: head}
    prev := &dummy
    for prev.Next != nil {
        if prev.Next.Val == x {
            prev.Next = prev.Next.Next // skip it
        } else {
            prev = prev.Next
        }
    }
    return dummy.Next
}

func main() {
    h := removeAll(&Node{7, &Node{7, &Node{1, &Node{7, nil}}}}, 7)
    fmt.Println(h.Val, h.Next == nil)
}
```

```text
1 true
```

After a deletion, `prev` must *not* move on, since the next one could have to go too.

## Is it really faster?

Theory says: inserting in the middle is O(1) for a list and O(n) for a slice. But you first have to *get* there. And the nodes are scattered in memory, so nearly every step means a slow access. Slices profit from the cache of the processor. For small and medium amounts, `slices.Insert` therefore usually wins. Measure before you take a list for speed.

## Real-world use: a cache with a limit

An **LRU cache** throws out what was not used for the longest time. You need to find an entry quickly (map), and move it to the front quickly (list in both directions). The standard library has both:

```go
package main

import (
    "container/list"
    "fmt"
)

type entry struct {
    key string
    val int
}

type LRU struct {
    max   int
    order *list.List // newest in front
    items map[string]*list.Element
}

func NewLRU(max int) *LRU {
    return &LRU{max, list.New(), map[string]*list.Element{}}
}

func (c *LRU) Get(k string) (int, bool) {
    e, ok := c.items[k]
    if !ok {
        return 0, false
    }
    c.order.MoveToFront(e)
    return e.Value.(*entry).val, true
}

func (c *LRU) Put(k string, v int) {
    if e, ok := c.items[k]; ok {
        e.Value.(*entry).val = v
        c.order.MoveToFront(e)
        return
    }
    c.items[k] = c.order.PushFront(&entry{k, v})
    if c.order.Len() > c.max {
        old := c.order.Remove(c.order.Back()).(*entry)
        delete(c.items, old.key)
    }
}

func main() {
    c := NewLRU(2)
    c.Put("a", 1)
    c.Put("b", 2)
    c.Get("a")
    c.Put("c", 3)
    _, hasB := c.Get("b")
    _, hasA := c.Get("a")
    fmt.Println("a:", hasA, "b:", hasB)
}
```

```text
a: true b: false
```

The entry has to know its own key. Otherwise you could not delete it from the map when it falls out at the back. For several goroutines, put a mutex around it, also in `Get`, because `Get` changes the order.

## Common mistakes

- Losing the rest of the list by changing `cur.Next` before saving it.
- Reading a field of a nil `*Node` panics. Check for `nil` first.
- Methods with a value receiver (`func (l LinkedList)`) change a copy, so the caller sees nothing.

## Exercises

1. Merge two sorted linked lists into one sorted list.
2. Remove the n-th node from the end in one pass.
3. Find the node where two linked lists join.
4. Reverse a linked list recursively.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

type Node struct {
    Val  int
    Next *Node
}

func merge(a, b *Node) *Node {
    var dummy Node
    tail := &dummy
    for a != nil && b != nil {
        if a.Val <= b.Val {
            tail.Next, a = a, a.Next
        } else {
            tail.Next, b = b, b.Next
        }
        tail = tail.Next
    }
    if a == nil {
        a = b
    }
    tail.Next = a
    return dummy.Next
}

func main() {
    for n := merge(&Node{1, &Node{4, nil}}, &Node{2, &Node{3, nil}}); n != nil; n = n.Next {
        fmt.Print(n.Val, " ")
    }
    fmt.Println()
}
```

```text
1 2 3 4
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import "fmt"

type Node struct {
    Val  int
    Next *Node
}

func removeFromEnd(head *Node, n int) *Node {
    dummy := &Node{Next: head}
    front, back := dummy, dummy
    for range n + 1 {
        front = front.Next
    }
    for front != nil { // keep the distance
        front, back = front.Next, back.Next
    }
    back.Next = back.Next.Next
    return dummy.Next
}

func main() {
    for n := removeFromEnd(&Node{1, &Node{2, &Node{3, nil}}}, 2); n != nil; n = n.Next {
        fmt.Print(n.Val, " ")
    }
    fmt.Println()
}
```

```text
1 3
```

This assumes that the list has at least n nodes.

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

type Node struct {
    Val  int
    Next *Node
}

func join(a, b *Node) *Node {
    p, q := a, b
    for p != q {
        if p == nil {
            p = b
        } else {
            p = p.Next
        }
        if q == nil {
            q = a
        } else {
            q = q.Next
        }
    }
    return p
}

func main() {
    common := &Node{8, &Node{9, nil}}
    fmt.Println(join(&Node{1, &Node{2, common}}, &Node{5, common}).Val)
    fmt.Println(join(&Node{Val: 1}, &Node{Val: 2}) == nil)
}
```

```text
8
true
```

Both walk through their own list and then through the other one. So both cover the same distance, and meet exactly at the junction. If there is none, both are nil at the end.

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import "fmt"

type Node struct {
    Val  int
    Next *Node
}

func reverse(n *Node) *Node {
    if n == nil || n.Next == nil {
        return n
    }
    head := reverse(n.Next) // the rest is already turned around
    n.Next.Next = n
    n.Next = nil
    return head
}

func main() {
    for n := reverse(&Node{1, &Node{2, &Node{3, nil}}}); n != nil; n = n.Next {
        fmt.Print(n.Val, " ")
    }
    fmt.Println()
}
```

```text
3 2 1
```

</details>

```questions
[B] What does a node of a linked list contain?
A value and a pointer to the next node. The last pointer is nil.
[B] What does access by position cost?
O(n), because you have to walk from the beginning. A slice needs O(1).
[I] What is a dummy node good for?
It stands in front of the first node, so that inserting and deleting at the beginning is no special case.
[I] Why does an LRU cache need a map and a list?
The map finds an entry in O(1). The doubly linked list moves it to the front and removes the oldest in O(1).
[I] What is container/list, and when do you use it?
A doubly linked list in the standard library. Use it when you must move or delete elements from the middle and hold pointers to them.
[I] When is a linked list better than a slice?
When you insert and remove often at the front or in the middle at positions you already hold. Slices win for index access, searching and memory locality, so they are the right default in Go.
[I] How does Floyd's cycle detection work?
A slow pointer moves one step and a fast pointer two. If there is no cycle, fast reaches nil. If there is one, fast gains one step per move on slow inside the loop, so they must meet. Time O(n), space O(1).
[A] Why is a slice often faster even when inserting in the middle?
Its elements lie together and are loaded into the processor cache in blocks. Following pointers causes many slow memory accesses, and finding the place costs more than moving the elements.
```

```quiz
[
  {"q": "What is the cost of inserting at the front of a singly linked list?", "options": ["O(1)", "O(n)", "O(log n)"], "answer": 0, "why": "Make a new node that points to the old head; nothing else moves."},
  {"q": "In Go, what type does the Next field have in a linked-list node?", "options": ["Node", "*Node", "[]Node"], "answer": 1, "why": "A struct cannot contain itself directly; it holds a pointer to the next node."},
  {"q": "Why do the LinkedList methods use a pointer receiver?", "options": ["Style only", "So changes affect the caller's list", "Pointers are faster to type"], "answer": 1, "why": "A value receiver works on a copy."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| Link field | `self.next = None` | `Next *Node` (nil) |
| Same node? | `a is b` | `a == b` (pointers) |
| Built-in linked structure | `collections.deque` | `container/list` |
:::
