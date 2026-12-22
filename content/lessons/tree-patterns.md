Tree problems look hard until you see that nearly all of them are the same short function with one line changed. This lesson shows the four questions to ask, and the templates that follow from the answers.

## The problem it solves

Folders, web pages, company structures, database indexes and decision trees all have the same form: something with smaller versions of itself inside. A loop fits lists. For nested data, recursion fits, because each subtree is again a tree.

**An analogy.** The head of a large company wants to know the number of employees. She does not walk through the building. She asks her two directors, each of them asks two managers, and so on. Everybody waits for two numbers, adds one for themselves, and reports upwards. Nobody needs to see the whole company.

## How to spot it

- The input is a `TreeNode`, or any nested structure
- Depth, height, balance, diameter, path → depth-first search (DFS)
- "Level by level", "nearest", "right side view" → breadth-first search (BFS)
- "Binary **search** tree", k-th smallest, valid → use the order

## Four questions before you write code

1. **What does the function return for an empty tree?** Usually 0, `None`, `True` or an empty list. This is the base case.
2. **What do I need from my children?**
3. **How do I combine the answers with my own value?**
4. **Does information also have to flow down?** Then it becomes a parameter.

The examples use this helper, which builds a tree from a list level by level:

```python
class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right

def tree(values):
    nodes = [None if v is None else TreeNode(v) for v in values]
    children = iter(nodes[1:])
    for node in nodes:
        if node:
            node.left, node.right = next(children, None), next(children, None)
    return nodes[0] if nodes else None

def draw(node, depth=0):
    if node:
        draw(node.right, depth + 1)
        print("    " * depth + str(node.val))
        draw(node.left, depth + 1)

draw(tree([8, 3, 10, 1, 6, None, 14]))        # turned: the root is on the left
```

```text
        14
    10
8
        6
    3
        1
```

## Pattern 1: information flows up

Children answer first, then the parent combines. This is called **post-order**.

```python
class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right

def count(node):
    return 0 if not node else 1 + count(node.left) + count(node.right)

def height(node):
    return 0 if not node else 1 + max(height(node.left), height(node.right))

def balanced(node):                           # returns the height, or -1 if unbalanced
    if not node:
        return 0
    left, right = balanced(node.left), balanced(node.right)
    if left < 0 or right < 0 or abs(left - right) > 1:
        return -1
    return 1 + max(left, right)

N = TreeNode
t = N(1, N(2, N(4, N(7))), N(3))
print(count(t), height(t), balanced(t) >= 0, balanced(N(1, N(2), N(3))) >= 0)
```

```text
5 4 False True
```

Compare `count` with `height`: one word is different. `balanced` shows a useful trick. The simple version calls `height` at every node, which is O(n²) for a long thin tree. Returning the height **and** a warning (−1) in a single value makes it O(n).

## Return one thing, record another

Sometimes the answer turns at a node, like the longest path between any two nodes. The parent can use only **one** side of such a path. So the function *returns* the best single side and *records* the best full path in an outer variable:

```python
class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right

def longest_same_value(root):                 # links on the longest path of equal values
    best = 0

    def arm(node):                            # returns the longest arm going down from node
        nonlocal best
        if not node:
            return 0
        left, right = arm(node.left), arm(node.right)
        left = left + 1 if node.left and node.left.val == node.val else 0
        right = right + 1 if node.right and node.right.val == node.val else 0
        best = max(best, left + right)        # recorded: a path that turns here
        return max(left, right)               # returned: the parent can use one side only

    arm(root)
    return best

N = TreeNode
print(longest_same_value(N(5, N(4, N(1), N(1)), N(5, None, N(5)))))
print(longest_same_value(N(1, N(4, N(4), N(4)), N(5, None, N(5)))))
```

```text
2
2
```

Diameter and maximum path sum have exactly this shape. If you understand why the function returns something else than the final answer, the hard tree problems become manageable.

## Pattern 2: information flows down

When a node needs to know something about its **ancestors**, pass it as a parameter. A node is "good" if no ancestor has a larger value:

```python
class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right

def good_nodes(node, highest=float("-inf")):
    if not node:
        return 0
    highest = max(highest, node.val)
    return (node.val == highest) + good_nodes(node.left, highest) + good_nodes(node.right, highest)

def paths(node, target, so_far=()):           # all ways from the root to a leaf with a given sum
    if not node:
        return []
    so_far += (node.val,)
    if not node.left and not node.right:
        return [so_far] if sum(so_far) == target else []
    return paths(node.left, target, so_far) + paths(node.right, target, so_far)

N = TreeNode
t = N(3, N(1, N(3)), N(4, N(1), N(5)))
print(good_nodes(t), paths(t, 7), paths(t, 8))
```

```text
4 [(3, 1, 3)] [(3, 4, 1)]
```

Tuples create a new path at each step, so nothing has to be undone. With a list you would append before the calls and pop after them, as in backtracking.

## Pattern 3: level by level

Use a queue. At the start of each round it holds exactly one level:

```python
from collections import deque

class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right

def levels(root):
    queue = deque([root] if root else [])
    while queue:
        level = [queue.popleft() for _ in range(len(queue))]     # the size is fixed before we add
        yield [n.val for n in level]
        queue.extend(c for n in level for c in (n.left, n.right) if c)

N = TreeNode
t = N(1, N(2, None, N(5)), N(3, None, N(4)))
print("levels    :", list(levels(t)))
print("right view:", [row[-1] for row in levels(t)])
print("zigzag    :", [row[::-1] if i % 2 else row for i, row in enumerate(levels(t))])
print("averages  :", [sum(row) / len(row) for row in levels(t)])
```

```text
levels    : [[1], [2, 3], [5, 4]]
right view: [1, 3, 4]
zigzag    : [[1], [3, 2], [5, 4]]
averages  : [1.0, 2.5, 4.5]
```

One template and four interview questions. BFS is also best for the *smallest* depth, since it can stop at the first leaf, while DFS might walk down a very long branch first.

## Pattern 4: use the order of a BST

In a binary search tree, everything on the left is smaller and everything on the right is larger. Two things follow.

**An in-order walk visits the values in sorted order.** So "k-th smallest", "smallest difference" and "is it valid?" become questions about a sorted sequence.

**At each node you can drop one side.** Searching takes O(height) steps, which is about log n if the tree is balanced.

```python
class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right

def in_order(node):
    if node:
        yield from in_order(node.left)
        yield node.val
        yield from in_order(node.right)

def first_at_least(node, x):                  # the smallest value >= x
    best = None
    while node:
        if node.val >= x:
            best, node = node.val, node.left  # good, but there may be a smaller one
        else:
            node = node.right
    return best

N = TreeNode
bst = N(8, N(3, N(1), N(6)), N(10, None, N(14)))
values = list(in_order(bst))
print(values, "sorted:", values == sorted(values))
print(first_at_least(bst, 4), first_at_least(bst, 11), first_at_least(bst, 99))
```

```text
[1, 3, 6, 8, 10, 14] sorted: True
6 14 None
```

`first_at_least` is binary search in the form of a tree. Compare it with the template from the binary search lesson. The famous trap is checking a BST by looking only at the direct children. In `[5, 4, 6, None, None, 3, 7]` each node looks fine beside its children, but the 3 is on the right side of the 5.

## Which pattern do I need?

Ask where the information comes from. If a node can answer once its **children** have answered, it flows up: size, height, balance. If a node needs to know what lies **above** it, it flows down: limits, the largest ancestor, the path so far. Some problems need both, such as a path sum that is passed down and the found paths that are returned up. If the question mentions **distance from the root** or a **row**, take the queue. And if it says **search tree**, do not start before you have asked yourself how the order helps, because a solution that ignores it is usually slower than it could be.

## Recursion or a loop?

Python stops at about 1,000 nested calls. A balanced tree with a million nodes has a depth of only 20, so recursion is fine. A tree that is really a long chain is not. Then use your own stack. If an interviewer asks about it, say: *"The recursion uses O(height) memory, which is O(n) in the worst case. For deep trees I would use an explicit stack."*

## In the interview: how it sounds

The question is *Validate a binary search tree*.

**You:** "Are repeated values allowed? If so, on which side?" **Interviewer:** "Not allowed."

**You:** "My first thought is to compare each node with its two children. But that is not enough. If the root is 5 and its right child is 6, a left child of 6 could be 3. It is smaller than 6, but it lies to the right of 5."

**You:** "So each node has a lower and an upper limit that come from all its ancestors. Going left, my value becomes the upper limit. Going right, it becomes the lower one."

**You:** "Each node is visited once, so it is O(n) time and O(height) memory."

**Interviewer:** "Do you know another way?"

**You:** "An in-order walk must give strictly rising values. I only have to remember the previous one, and I can stop at the first mistake."

Saying the wrong first idea aloud, together with the example that breaks it, is a strength. It shows that you test your own thoughts.

## A real use

Database indexes are B-trees, wide search trees with hundreds of children per node, so three or four steps reach any of a hundred million rows. The structure of a web page is a tree, and so is JSON. Compilers turn code into a syntax tree and walk over it with these patterns. In machine learning, decision trees, random forests and gradient boosting send each example down a tree in exactly the way a BST search does. You will build them later in this track.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Checking a BST with direct children only | Pass limits down |
| Forgetting the empty tree | Write the base case first |
| Calling `height` inside another recursion | Return several facts at once |
| Mixing up depth in nodes and in links | Ask which one is meant |
| `len(queue)` inside the loop condition of a level | Fix the size before you add children |

## Exercises

1. Are two trees equal in shape and values?
2. Is a tree a mirror image of itself?
3. Turn a sorted list into a balanced BST.

<details><summary>Solution to exercise 1</summary>

```python
def same(a, b):
    if not a or not b:
        return a is b                         # equal only if both are None
    return a.val == b.val and same(a.left, b.left) and same(a.right, b.right)

print(same(None, None))
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right

def symmetric(root):
    def mirror(a, b):
        if not a or not b:
            return a is b
        return a.val == b.val and mirror(a.left, b.right) and mirror(a.right, b.left)
    return mirror(root, root)

N = TreeNode
print(symmetric(N(1, N(2, N(3)), N(2, None, N(3)))), symmetric(N(1, N(2, N(3)), N(2, N(3)))))
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right

def to_bst(nums):
    if not nums:
        return None
    mid = len(nums) // 2                      # the middle becomes the root
    return TreeNode(nums[mid], to_bst(nums[:mid]), to_bst(nums[mid + 1:]))

root = to_bst([1, 2, 3, 4, 5, 6, 7])
print(root.val, root.left.val, root.right.val)
```

Slicing copies the lists, which gives O(n log n). Passing two positions instead makes it O(n).
</details>

## Problems to practise

```problems
tree-patterns
```

```questions
[B] What are the pre-order, in-order and post-order walks?
Pre-order visits the node before its children, in-order between them, and post-order after them. In a BST, in-order gives sorted values. Post-order suits results that are built from the children.
[B] What is the difference between DFS and BFS on a tree?
DFS follows one branch down before the next and uses memory for the height. BFS goes level by level with a queue and uses memory for the widest level.
[B] What makes a tree a binary search tree?
For each node, all values in the left subtree are smaller and all in the right subtree are larger. This holds for whole subtrees, not only for the children.
[I] Why does the diameter function return the depth and not the diameter?
The parent can extend only one arm. So the function returns the longest arm and records the best sum of two arms on the side.
[I] When is BFS better than DFS on a tree?
For questions about levels, for the smallest depth or the nearest node with a property, and for very deep trees where recursion would fail.
[I] What does a search in a BST cost?
O(height). That is O(log n) if the tree is balanced, and O(n) if it has become a chain, for example after inserting sorted values without rebalancing.
[A] How do you find the lowest common ancestor in a tree that is not a search tree?
Recursively: if the node is empty, p or q, return it. Ask both children. If both return something, this node is the answer, and otherwise pass on whichever is not empty. O(n) time and O(height) memory. For many questions, prepare binary lifting tables and answer each in O(log n).
[A] How would you store a tree as text and restore it?
Write the values in pre-order and a marker for each empty child. Reading them back in the same order rebuilds the tree without ambiguity. Without markers you need two walks, such as pre-order and in-order, and different values. For a BST, pre-order alone is enough.
```

```quiz
[
  {"q": "Which walk gives sorted values in a BST?", "options": ["Pre-order", "In-order", "Post-order"], "answer": 1, "why": "Left, node, right follows the order of the values."},
  {"q": "A node needs the largest value among its ancestors. How does it get it?", "options": ["From a return value", "As a parameter passed down", "From a queue"], "answer": 1, "why": "Information about ancestors flows down."},
  {"q": "Each node satisfies left child < node < right child. Is it surely a BST?", "options": ["Yes", "No"], "answer": 1, "why": "A deeper node can still be on the wrong side of an ancestor."}
]
```
