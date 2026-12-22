Linked list problems rarely need a clever algorithm. They test whether you can change links without losing nodes. Four small techniques solve nearly all of them.

## The problem it solves

In a linked list, every node knows only the next one. You cannot jump to the middle, walk backwards or ask for the length. That sounds like a handicap, and it is, but in return you can insert or remove a node by changing a single link, with no shifting.

**An analogy.** Think of a treasure hunt in which each clue tells you only where the next one is. If you throw a clue away before you have read the next address, the rest of the hunt is lost. Most linked list bugs are exactly this: a link was overwritten before it was saved.

## How to spot it

- The input is a `ListNode`
- "In **one pass**" or "with **O(1) memory**"
- Middle, n-th from the end, cycle, reverse, reorder

We use this small class in all examples. The Code Lab problems include it for you.

```python
class ListNode:
    def __init__(self, val=0, next=None):
        self.val, self.next = val, next

def build(values):
    head = None
    for v in reversed(values):
        head = ListNode(v, head)
    return head

def show(node):
    out = []
    while node:
        out.append(str(node.val))
        node = node.next
    return " -> ".join(out) or "(empty)"

print(show(build([1, 2, 3])))
```

```text
1 -> 2 -> 3
```

## Technique 1: the placeholder node

Removing the first node is a special case, since there is no node before it. A **placeholder** (also called a dummy or sentinel) in front of the head removes that special case. Return `dummy.next` at the end.

```python
class ListNode:
    def __init__(self, val=0, next=None):
        self.val, self.next = val, next

def build(values):
    head = None
    for v in reversed(values):
        head = ListNode(v, head)
    return head

def show(node):
    return f"{node.val} -> {show(node.next)}" if node and node.next else str(node.val) if node else "(empty)"

def remove_all(head, x):
    dummy = ListNode(0, head)
    node = dummy
    while node.next:
        if node.next.val == x:
            node.next = node.next.next        # skip it; stay here, the new next may also be x
        else:
            node = node.next
    return dummy.next

print(show(remove_all(build([7, 7, 1, 7, 2]), 7)))
print(show(remove_all(build([7]), 7)))
```

```text
1 -> 2
(empty)
```

Look one node **ahead** (`node.next.val`), because to remove a node you need the one before it. And do not move after a removal, or two equal neighbours in a row would leave one behind.

## Technique 2: reversing

This is worth practising until you can write it without thinking. Three names are involved: the node before, the current one and the next one.

```python
class ListNode:
    def __init__(self, val=0, next=None):
        self.val, self.next = val, next

def show(node):
    return f"{node.val} {show(node.next)}" if node else "|"

def reverse(head):
    prev, node = None, head
    while node:
        after = node.next                     # 1. save the rest
        node.next = prev                      # 2. turn the link around
        prev = node                           # 3. both names move forward
        node = after
        print("done:", show(prev), "   left:", show(node))
    return prev

reverse(ListNode(1, ListNode(2, ListNode(3))))
```

```text
done: 1 |    left: 2 3 |
done: 2 1 |    left: 3 |
done: 3 2 1 |    left: |
```

The printout shows the invariant: `prev` is always the start of a finished, reversed part, and `node` is the start of an untouched part. At the end `node` is empty, so the answer is `prev`. Returning `head` is a common mistake. By then `head` is the *last* node.

## Technique 3: fast and slow

Two pointers start together. One moves a single step at a time, the other two. When the fast one reaches the end, the slow one is in the **middle**. If there is a loop, the fast one can never reach the end, and it must catch the slow one:

```python
class ListNode:
    def __init__(self, val=0, next=None):
        self.val, self.next = val, next

def has_cycle(head):
    slow = fast = head
    while fast and fast.next:
        slow, fast = slow.next, fast.next.next
        if slow is fast:                      # the same node, not only the same value
            return True
    return False

nodes = [ListNode(v) for v in "abcde"]
for a, b in zip(nodes, nodes[1:]):
    a.next = b
print("straight:", has_cycle(nodes[0]))
nodes[-1].next = nodes[2]                     # e points back to c
print("looped  :", has_cycle(nodes[0]))
```

```text
straight: False
looped  : True
```

**Why must they meet?** Once both are inside the loop, look at the distance from the fast one forward to the slow one. It shrinks by exactly one with each step. So it passes through every value down to 0 and cannot jump over it.

**Where does the loop begin?** Put one pointer back at the head and move both one step at a time. They meet at the first node of the loop. The short proof: let `a` be the distance from the head to the loop, and `b` the distance from there to the meeting point. The slow pointer walked `a + b`, the fast one twice as much, and the difference `a + b` is a whole number of rounds. So from the meeting point, `a` more steps complete a round and end at the loop's first node, and `a` steps from the head end there too.

The condition `while fast and fast.next` protects both steps. For the middle of an even list it stops at the second of the two middle nodes. If you need the first one, for example to cut the list in half, start with `fast = head.next`.

## Technique 4: a fixed gap

To find the n-th node from the end in one pass, send one pointer n steps ahead and then move both. When the front one arrives, the other is n behind.

```python
class ListNode:
    def __init__(self, val=0, next=None):
        self.val, self.next = val, next

def nth_from_end(head, n):
    front = back = head
    for _ in range(n):
        if front is None:
            return None                       # the list is too short
        front = front.next
    while front:
        front, back = front.next, back.next
    return back.val

head = None
for v in (50, 40, 30, 20, 10):
    head = ListNode(v, head)
print(nth_from_end(head, 1), nth_from_end(head, 2), nth_from_end(head, 9))
```

```text
50 40 None
```

## Combining them

Harder problems are combinations. Is a list a palindrome, with O(1) memory? Find the middle (3), reverse the second half (2), compare both halves. "Reorder 1-2-3-4-5 to 1-5-2-4-3" uses the same steps, with weaving in place of comparing. When you see such a problem, say the parts aloud first. The interviewer then knows that you have a plan, and each part can be written and tested alone.

## Draw it

In an interview, draw three boxes with arrows and carry out your code on them, line by line. Ask before every assignment: *which link do I destroy here, and do I still have what it pointed to?* Then test with an empty list, one node and two nodes. Those three cases catch nearly everything.

Good interviewers care more about a clean drawing than about speed here.

## A real use

You will seldom write a linked list in Python at work, because `list` and `deque` are faster. The ideas are still everywhere. An operating system keeps its processes in linked lists. An LRU cache uses a doubly linked list. Git commits form a linked structure in which each one points to its parent. A blockchain is a linked list with a hash in every link. The fast and slow idea also finds loops in any process where each state leads to exactly one next state, for example a configuration that refers to another one.

## In the interview: how it sounds

The question is *Remove the n-th node from the end*, in one pass.

**You:** "Is n always valid, between 1 and the length? And could the node to remove be the first one?" *The second question finds the special case at once.*

**You:** "With two passes it is easy: count, then walk to length − n. For one pass, I use two pointers with a gap of n. When the front one is at the last node, the back one is just before the node to remove."

**You:** "If the first node is removed, there is nothing before it. So I put a placeholder in front and start both pointers there."

*You draw three boxes and move two fingers over them.*

**Interviewer:** "Is one pass really faster than two?"

**You:** "Hardly. Both visit about the same number of nodes and both are O(n). One pass matters if the list is a stream that I can read only once."

That honest answer is better than "yes, because one is less than two". Interviewers like to check whether you believe a rule or understand it.

Test the final code on a list with one node and n = 1. If the result is an empty list, the placeholder is doing its job.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Overwriting `node.next` before saving it | Save it first, or assign all at once |
| Returning the old head after a change | Return `prev` or `dummy.next` |
| Checking `fast.next` when `fast` may be `None` | `while fast and fast.next`, in this order |
| Comparing values to detect a loop | Compare nodes with `is` |
| Leaving an old link in place | Cut it with `None`, or the list becomes a loop |

## Exercises

1. Reverse a linked list with recursion.
2. Return `True` if a list is a palindrome, using O(1) extra memory.
3. Two lists join at some node and share the rest. Find that node with O(1) memory.

<details><summary>Solution to exercise 1</summary>

```python
class ListNode:
    def __init__(self, val=0, next=None):
        self.val, self.next = val, next

def reverse(node):
    if not node or not node.next:
        return node
    head = reverse(node.next)
    node.next.next = node                     # the next node now points back to me
    node.next = None
    return head

r = reverse(ListNode(1, ListNode(2, ListNode(3))))
print(r.val, r.next.val, r.next.next.val)
```

It uses O(n) stack space, and Python stops at about 1,000 levels, so prefer the loop.
</details>

<details><summary>Solution to exercise 2</summary>

```python
class ListNode:
    def __init__(self, val=0, next=None):
        self.val, self.next = val, next

def is_palindrome(head):
    slow = fast = head
    while fast and fast.next:
        slow, fast = slow.next, fast.next.next
    prev = None
    while slow:                               # reverse from the middle on
        slow.next, prev, slow = prev, slow, slow.next
    while prev:
        if prev.val != head.val:
            return False
        prev, head = prev.next, head.next
    return True

def build(values):
    head = None
    for v in reversed(values):
        head = ListNode(v, head)
    return head

print(is_palindrome(build([1, 2, 2, 1])), is_palindrome(build([1, 2])), is_palindrome(build([1, 2, 1])))
```

Mention that this changes the list. In real code you would reverse the half back.
</details>

<details><summary>Solution to exercise 3</summary>

Walk both lists at once. When a pointer reaches the end, continue at the head of the *other* list. Both then walk the same total distance, so they arrive at the shared node together, or at `None` if nothing is shared.

```python
class ListNode:
    def __init__(self, val=0, next=None):
        self.val, self.next = val, next

def join_node(a, b):
    p, q = a, b
    while p is not q:
        p = p.next if p else b
        q = q.next if q else a
    return p

shared = ListNode(8, ListNode(9))
print(join_node(ListNode(1, ListNode(2, shared)), ListNode(5, shared)).val)
```

</details>

## Problems to practise

```problems
linked-list-patterns
```

```questions
[B] What are the advantages and disadvantages of a linked list compared with an array?
Inserting or removing at a known node is O(1) without shifting. But reaching the i-th element is O(n), each node needs extra memory for links, and nodes are spread in memory, which is slower for the processor's cache.
[B] What is a dummy node for?
It stands before the head, so inserting or removing at the front needs no special case. You return dummy.next.
[B] How do you find the middle in one pass?
Move one pointer a step at a time and another two steps. When the fast one is at the end, the slow one is in the middle.
[I] Explain how to reverse a list in place.
Carry prev and the current node. Save the next node, point the current one back to prev, and move both forward. At the end prev is the new head. O(n) time and O(1) memory.
[I] Why do a fast and a slow pointer always meet in a loop?
Inside the loop, the gap between them shrinks by one with each step, so it must reach zero and cannot be jumped over.
[I] How do you delete a node if you only have that node and not the one before?
Copy the value of the next node into it and skip the next node. It does not work for the last node, and it breaks other references to the next node.
[A] Prove where the pointers meet when you search for the start of a loop.
Let a be the distance to the loop and b the distance from its start to the meeting point. The fast pointer walked 2(a + b), the slow one a + b, so a + b is a multiple of the loop length. So a steps from the meeting point lead to the loop's start, and so do a steps from the head.
[A] How do you copy a list whose nodes also have a link to a random node?
Keep a table from old to new nodes and connect the copies in a second pass, with O(n) memory. With O(1) extra memory, insert each copy directly after its original, set copy.random = original.random.next, and then separate the two lists.
```

```quiz
[
  {"q": "After reversing with prev and node, what do you return?", "options": ["head", "prev", "node"], "answer": 1, "why": "node is None at the end, and head is now the last node."},
  {"q": "Which loop condition is safe for fast.next.next?", "options": ["while fast.next", "while fast and fast.next", "while slow"], "answer": 1, "why": "Both steps need an existing node."},
  {"q": "How do you test whether two pointers are at the same node?", "options": ["a.val == b.val", "a is b", "a.next == b"], "answer": 1, "why": "Different nodes can hold equal values."}
]
```
