A linked list is a chain of **nodes**. Each node holds a value and a link to the next node. The items are not side by side in memory, so inserting at the front is O(1), but reaching the 100th item means walking past 99 others. Watch the pointers move in **Playgrounds → Linked list**.

## The problem it solves

In a Python list, all the elements lie next to each other. That is why you can jump to place 500 at once. It is also why inserting at the front is slow: everything has to move. A **linked list** gives up the neighbourhood. Each element only knows where the next one is.

**An analogy.** Think of a treasure hunt. The first note says: "The next clue is under the bench." There you find the next note, and so on. To get to clue 7, you have to visit the first six. But if you want to add a clue between 3 and 4, you only change *one* note: 3 now points to the new one, and the new one points to 4. Nobody has to move anything.

Honestly: you will rarely build one yourself in Python. You learn it for two reasons. It teaches you to think in *references*, which all of Python is built on. And it is part of larger structures, such as the cache at the end of this lesson.

## The node

Every Python object is reached through a reference, so `next` simply refers to another `Node`, and `None` marks the end.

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

## A linked list class

A **dummy** node in front of the head removes the special case of deleting the first node. `__iter__` with `yield` lets you loop over the list with `for`.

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

## Reverse a list

The most asked linked-list question. Walk the list once, turning each arrow around with three references: `prev`, `cur` and `nxt`. O(n) time, O(1) extra space. Step through it in the Code Lab example "Linked list: build and reverse".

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

## Fast and slow pointers

Move one reference one step and another two steps at a time. When the fast one reaches the end, the slow one is in the middle. If the list has a loop, the two eventually meet (Floyd's algorithm).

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

## The golden rule: first connect, then cut

A name in Python is an arrow to an object. Changing a linked list means bending arrows, and the *order* matters:

```python
class Node:
    def __init__(self, value, next=None):
        self.value, self.next = value, next

def show(node):
    parts = []
    while node:
        parts.append(str(node.value))
        node = node.next
    return " -> ".join(parts) or "empty"

c = Node(3)
a = Node(1, c)
print(show(a))

b = Node(2)
b.next = a.next      # 1. the new one points to the rest
a.next = b           # 2. only now cut the old connection
print(show(a))
```

```text
1 -> 3
1 -> 2 -> 3
```

If you swapped the two lines, `a.next` would already point to `b`, and `b.next = a.next` would let `b` point to itself. The rest of the list would be lost, and `show` would run forever.

## Reversing, step by step

This is the most famous task with linked lists. Three names are enough. Follow the output:

```python
class Node:
    def __init__(self, value, next=None):
        self.value, self.next = value, next

def show(node):
    parts = []
    while node:
        parts.append(str(node.value))
        node = node.next
    return " -> ".join(parts) or "-"

def reverse(head):
    done, todo = None, head
    while todo:
        rest = todo.next      # remember the rest
        todo.next = done      # turn the arrow around
        done, todo = todo, rest
        print(f"done: {show(done):<12} todo: {show(todo)}")
    return done

reverse(Node(1, Node(2, Node(3))))
```

```text
done: 1            todo: 2 -> 3
done: 2 -> 1       todo: 3
done: 3 -> 2 -> 1  todo: -
```

After every round, both parts are complete lists: one is already turned around, the other still waits. A sentence like this, which is true in *every* round, is called an **invariant**. If you can say it, you no longer have to memorise the code.

## The dummy node

Deleting the *first* element is a special case everywhere, because no node points to it. A trick removes the special case: put an invented node in front of it.

```python
class Node:
    def __init__(self, value, next=None):
        self.value, self.next = value, next

def remove_all(head, x):
    dummy = Node(None, head)
    prev = dummy
    while prev.next:
        if prev.next.value == x:
            prev.next = prev.next.next     # skip it
        else:
            prev = prev.next
    return dummy.next

node = remove_all(Node(7, Node(7, Node(1, Node(7)))), 7)
print(node.value, node.next)
```

```text
1 None
```

Now every real node has a predecessor, and one rule is enough for all. If you delete an element, do *not* move `prev` forward: the next one could have to go too.

## Two runners

Two names go through the list at different speeds. When the fast one arrives at the end, the slow one is in the middle. And if the list has a circle, the fast one catches up with the slow one from behind, just as on a running track:

```python
class Node:
    def __init__(self, value, next=None):
        self.value, self.next = value, next

def middle(head):
    slow = fast = head
    while fast and fast.next:
        slow, fast = slow.next, fast.next.next
    return slow.value

def has_circle(head):
    slow = fast = head
    while fast and fast.next:
        slow, fast = slow.next, fast.next.next
        if slow is fast:
            return True
    return False

end = Node(4)
head = Node(1, Node(2, Node(3, end)))
print(middle(head), has_circle(head))
end.next = head
print(has_circle(head))
```

```text
3 False
True
```

## Real-world use: a cache with a limit

An **LRU cache** throws out what was not used for the longest time. For this, you need to find an entry quickly (dictionary) and to move it to the end quickly (linked list in both directions). `OrderedDict` combines the two:

```python
from collections import OrderedDict

class LRU:
    def __init__(self, size):
        self.size, self.data = size, OrderedDict()

    def get(self, key):
        if key not in self.data:
            return None
        self.data.move_to_end(key)          # just used
        return self.data[key]

    def put(self, key, value):
        self.data[key] = value
        self.data.move_to_end(key)
        if len(self.data) > self.size:
            self.data.popitem(last=False)   # the oldest one

c = LRU(2)
c.put("a", 1); c.put("b", 2); c.get("a"); c.put("c", 3)
print(list(c.data))
```

```text
['a', 'c']
```

`b` had to go, because `a` was used in between. In real code, you will usually write `@functools.lru_cache` above a function, and get all of this for free.

## Common mistakes

- Losing the rest of the list by changing `cur.next` before saving it.
- Forgetting the empty-list and one-node cases. A dummy head node often removes them.
- Comparing nodes with `==` when you mean "the same node". Use `is`.

## Exercises

1. Merge two sorted linked lists into one sorted list.
2. Remove the n-th node from the end in one pass.
3. Check whether a linked list is a palindrome in O(1) extra space.
4. Reverse a linked list recursively.

<details><summary>Solution to exercise 1</summary>

```python
class Node:
    def __init__(self, value, next=None):
        self.value, self.next = value, next

def merge(a, b):
    dummy = tail = Node(None)
    while a and b:
        if a.value <= b.value:
            tail.next, a = a, a.next
        else:
            tail.next, b = b, b.next
        tail = tail.next
    tail.next = a or b                       # the rest is already sorted
    return dummy.next

node = merge(Node(1, Node(4)), Node(2, Node(3, Node(9))))
while node:
    print(node.value, end=" ")
    node = node.next
print()
```

```text
1 2 3 4 9
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
class Node:
    def __init__(self, value, next=None):
        self.value, self.next = value, next

def remove_from_end(head, n):
    dummy = Node(None, head)
    front = back = dummy
    for _ in range(n + 1):
        front = front.next
    while front:                             # keep the distance
        front, back = front.next, back.next
    back.next = back.next.next
    return dummy.next

node = remove_from_end(Node(1, Node(2, Node(3, Node(4)))), 2)
while node:
    print(node.value, end=" ")
    node = node.next
print()
```

```text
1 2 4
```

This assumes that the list has at least n nodes.

</details>

<details><summary>Solution to exercise 3</summary>

```python
class Node:
    def __init__(self, value, next=None):
        self.value, self.next = value, next

def is_palindrome(head):
    slow = fast = head
    while fast and fast.next:
        slow, fast = slow.next, fast.next.next
    prev = None
    while slow:                              # turn the second half around
        slow.next, prev, slow = prev, slow, slow.next
    while prev:
        if head.value != prev.value:
            return False
        head, prev = head.next, prev.next
    return True

print(is_palindrome(Node(1, Node(2, Node(1)))), is_palindrome(Node(1, Node(2))))
```

```text
True False
```

It needs no extra memory, but it changes the list. Turn the half back again if the caller still needs it.

</details>

<details><summary>Solution to exercise 4</summary>

```python
class Node:
    def __init__(self, value, next=None):
        self.value, self.next = value, next

def reverse(head):
    if head is None or head.next is None:
        return head
    new_head = reverse(head.next)            # the rest is already turned around
    head.next.next = head
    head.next = None
    return new_head

node = reverse(Node(1, Node(2, Node(3))))
while node:
    print(node.value, end=" ")
    node = node.next
print()
```

```text
3 2 1
```

It is elegant, but it needs one frame per node. For 100,000 nodes, take the loop.

</details>

```questions
[B] What is a node?
An object with a value and a reference to the next node. The last one points to None.
[B] What does access by position cost in a linked list?
O(n), because you have to walk from the beginning. A Python list needs O(1).
[I] What is a dummy node good for?
It is an invented node in front of the first one. So the first element is no longer a special case when you insert or delete.
[I] What is the difference between a singly and a doubly linked list?
In a doubly linked list, each node also knows its predecessor. You can delete a node directly and walk backwards, in exchange for more memory and more arrows to maintain.
[I] How do you find the middle in one pass?
With two pointers, one of which moves twice as fast. When it reaches the end, the other one is in the middle.
[I] When is a linked list better than a Python list?
When you insert and remove often at the front or in the middle at positions you already hold. Python lists win for index access, searching and memory use. `collections.deque` is a ready-made linked structure for queues.
[I] How does Floyd's cycle detection work?
A slow pointer moves one step and a fast pointer two. If there is no cycle, fast reaches the end. If there is one, fast gains one step per move on slow inside the loop, so they must meet. Time O(n), space O(1).
[A] Why is an array often faster than a linked list even when inserting?
Neighbouring elements are loaded into the processor cache together. In a linked list, every step can mean a slow access to memory. Finding the place usually costs more than moving the elements.
```

```quiz
[
  {"q": "What is the cost of inserting at the front of a singly linked list?", "options": ["O(1)", "O(n)", "O(log n)"], "answer": 0, "why": "Make a new node that points to the old head; nothing else moves."},
  {"q": "When reversing a linked list, what must you do before changing cur.next?", "options": ["Free the node", "Save cur.next in another variable", "Count the nodes"], "answer": 1, "why": "Otherwise you lose the only link to the rest of the list."},
  {"q": "How do you check that two variables refer to the same node?", "options": ["a == b", "a is b", "a.val == b.val"], "answer": 1, "why": "is compares identity."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| Link field | `self.next = None` | `Next *Node` (nil) |
| Same node? | `a is b` | `a == b` (pointers) |
| Built-in linked structure | `collections.deque` | `container/list` |
:::
