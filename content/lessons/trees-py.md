A tree stores data in a hierarchy: folders inside folders, an org chart, the structure of a web page. Each **node** has a value and **children**. The top node is the **root**, and nodes without children are **leaves**. A **binary tree** gives each node at most two children: left and right. Explore **Playgrounds → Binary search tree** as you read.

| Term | Meaning |
| --- | --- |
| Root | The top node, with no parent |
| Leaf | A node with no children |
| Depth of a node | Steps from the root to it |
| Height of a tree | The depth of its deepest leaf |
| Balanced | Left and right heights differ by at most one at every node |

Almost every tree function has the same shape: handle the empty tree, solve the left and right subtrees, combine the answers.

## The problem it solves

Not everything is a row. A folder contains folders. A company has departments with teams. A web page consists of boxes inside of boxes. Such things have an *above* and a *below*, and the matching structure is a **tree**.

**An analogy.** Think of a family tree, turned upside down: the root is at the top. Each person (**node**) has children, and everybody except the root has exactly one parent. Those without children are called **leaves**. And here is the beautiful thing: if you cut off any branch, what you hold in your hand is a complete tree again. This is why programs for trees are so short. They solve the task for one node, and leave the rest to themselves.

A special kind, the **binary search tree**, uses this for searching. It is the guessing game "higher or lower?" in the form of a data structure.

## A binary tree node

```python
class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right

#        8
#       / \
#      3   10
#     / \    \
#    1   6    14
root = TreeNode(8, TreeNode(3, TreeNode(1), TreeNode(6)), TreeNode(10, None, TreeNode(14)))

def height(node):
    if node is None:
        return 0
    return 1 + max(height(node.left), height(node.right))

print(height(root))   # 3
```

## Traversals

| Order | Visits | Typical use |
| --- | --- | --- |
| Inorder | left, node, right | A BST's values in sorted order |
| Preorder | node, left, right | Copying or saving a tree |
| Postorder | left, right, node | Deleting a tree, computing sizes |
| Level order | row by row, with a queue | Shortest path, printing by level |

```python
from collections import deque

class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right

root = TreeNode(8, TreeNode(3, TreeNode(1), TreeNode(6)), TreeNode(10, None, TreeNode(14)))

def inorder(n):
    return inorder(n.left) + [n.val] + inorder(n.right) if n else []

def preorder(n):
    return [n.val] + preorder(n.left) + preorder(n.right) if n else []

def postorder(n):
    return postorder(n.left) + postorder(n.right) + [n.val] if n else []

def level_order(root):
    out, q = [], deque([root])
    while q:
        level = []
        for _ in range(len(q)):            # one level at a time
            n = q.popleft()
            level.append(n.val)
            if n.left: q.append(n.left)
            if n.right: q.append(n.right)
        out.append(level)
    return out

print(inorder(root), preorder(root), postorder(root))
print(level_order(root))    # [[8], [3, 10], [1, 6, 14]]
```

## Binary search trees

A **binary search tree (BST)** keeps one rule at every node: everything in the left subtree is smaller and everything in the right subtree is larger. Search then discards half the tree at each step. Validating a BST means passing the allowed range down, not just checking each node's children.

```python
class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right

def insert(root, val):
    if root is None:
        return TreeNode(val)
    if val < root.val:
        root.left = insert(root.left, val)
    elif val > root.val:
        root.right = insert(root.right, val)
    return root

def contains(root, val):
    while root:
        if val == root.val:
            return True
        root = root.left if val < root.val else root.right
    return False

def is_valid_bst(n, lo=float("-inf"), hi=float("inf")):
    if n is None:
        return True
    return lo < n.val < hi and is_valid_bst(n.left, lo, n.val) and is_valid_bst(n.right, n.val, hi)

root = None
for v in [8, 3, 10, 1, 6, 14]:
    root = insert(root, v)
print(contains(root, 6), contains(root, 7), is_valid_bst(root))
```

## Balance matters

Inserting sorted data (1, 2, 3, 4...) builds a chain, and every operation becomes O(n). Self-balancing trees (AVL, red-black) keep the height near log₂(n). Python has none built in; use a `dict` for lookups, `bisect` on a sorted list for ordered data, or the third-party `sortedcontainers` package.

| Operation | Balanced BST | Unbalanced worst case |
| --- | --- | --- |
| Search, insert, delete | O(log n) | O(n) |
| List all in order | O(n) | O(n) |

## Think from the view of one node

For almost every question about a tree, you need only two sentences. *What is the answer for an empty tree? And how do I get my answer from the answers of my children?*

```python
class Node:
    def __init__(self, value, left=None, right=None):
        self.value, self.left, self.right = value, left, right

def size(n):
    return 0 if n is None else 1 + size(n.left) + size(n.right)

def height(n):
    return 0 if n is None else 1 + max(height(n.left), height(n.right))

def total(n):
    return 0 if n is None else n.value + total(n.left) + total(n.right)

#        8
#      /   \
#     3     10
#    / \      \
#   1   6      14
tree = Node(8, Node(3, Node(1), Node(6)), Node(10, None, Node(14)))
print(size(tree), height(tree), total(tree))
```

```text
6 3 42
```

Do not try to follow the whole recursion in your head. Trust that `height(n.left)` is right, and only check your own line. That is not carelessness, that is the method.

## See the levels

Printing a tree sideways helps enormously when you search for a mistake. Turn your head to the left:

```python
class Node:
    def __init__(self, value, left=None, right=None):
        self.value, self.left, self.right = value, left, right

def draw(n, depth=0):
    if n:
        draw(n.right, depth + 1)
        print("    " * depth + str(n.value))
        draw(n.left, depth + 1)

def insert(n, value):
    if n is None:
        return Node(value)
    if value < n.value:
        n.left = insert(n.left, value)
    elif value > n.value:
        n.right = insert(n.right, value)
    return n

root = None
for v in [8, 3, 10, 1, 6, 14]:
    root = insert(root, v)
draw(root)
```

```text
        14
    10
8
        6
    3
        1
```

## When a tree becomes a list

The order of inserting decides the shape. Sorted input is the worst case, although it looks so tidy:

```python
import random

class Node:
    def __init__(self, value):
        self.value, self.left, self.right = value, None, None

def build(values):
    root, height = None, 0
    for v in values:
        node, depth = Node(v), 1
        if root is None:
            root = node
        else:
            cur = root
            while True:
                depth += 1
                side = "left" if v < cur.value else "right"
                if getattr(cur, side) is None:
                    setattr(cur, side, node)
                    break
                cur = getattr(cur, side)
        height = max(height, depth)
    return height

values = list(range(1000))
print("sorted input: height", build(values))
random.seed(1)
random.shuffle(values)
print("mixed input:  height", build(values), "(ideal would be 10)")
```

```text
sorted input: height 1000
mixed input:  height 20 (ideal would be 10)
```

With 1000 levels, you search as slowly as in a list. Real systems therefore use trees that straighten themselves while you insert, such as red-black trees. In Python, you rarely need one: `sorted`, `bisect` and dictionaries cover most cases, and the package `sortedcontainers` covers the rest.

## Is it really a search tree?

A popular trap. It is *not* enough that each node is between its two children:

```python
class Node:
    def __init__(self, value, left=None, right=None):
        self.value, self.left, self.right = value, left, right

def valid(n, low=float("-inf"), high=float("inf")):
    if n is None:
        return True
    if not low < n.value < high:
        return False
    return valid(n.left, low, n.value) and valid(n.right, n.value, high)

bad = Node(5, Node(3), Node(8, Node(4), Node(9)))   # the 4 is right of the 5
print(valid(bad), valid(Node(5, Node(3), Node(8, Node(6), Node(9)))))
```

```text
False True
```

The 4 fits under the 8, but it lies in the right half of the 5, where only larger values may be. So each node passes the *limits* down to its children.

## Real-world use: trees with many children

JSON, HTML and folders have any number of children. The pattern stays the same, only with a loop instead of left and right:

```python
def paths(data, prefix=""):
    if isinstance(data, dict):
        for key, value in data.items():
            yield from paths(value, f"{prefix}.{key}" if prefix else key)
    elif isinstance(data, list):
        for i, value in enumerate(data):
            yield from paths(value, f"{prefix}[{i}]")
    else:
        yield prefix, data

answer = {"user": {"name": "Asha", "tags": ["new", "vip"]}, "ok": True}
for path, value in paths(answer):
    print(path, "=", value)
```

```text
user.name = Asha
user.tags[0] = new
user.tags[1] = vip
ok = True
```

Decision trees in machine learning, the index of a database and the search space of an agent are trees too. You will meet this shape again and again.

## Common mistakes

- Forgetting the `None` base case, causing `AttributeError: 'NoneType' object has no attribute 'left'`.
- Deep recursion on a very unbalanced tree hits the recursion limit (about 1,000). Use an explicit stack.
- `root = insert(root, v)`: forgetting the assignment loses the new root when the tree was empty.

## Exercises

1. Count the nodes and the leaves of a tree.
2. Mirror a binary tree (swap every left and right child).
3. Find the lowest common ancestor of two values in a BST.
4. Find the k-th smallest value in a BST with an inorder traversal.

<details><summary>Solution to exercise 1</summary>

```python
class Node:
    def __init__(self, value, left=None, right=None):
        self.value, self.left, self.right = value, left, right

def count(n):
    """Returns nodes, leaves."""
    if n is None:
        return 0, 0
    if n.left is None and n.right is None:
        return 1, 1
    a, b = count(n.left), count(n.right)
    return 1 + a[0] + b[0], a[1] + b[1]

print(count(Node(8, Node(3, Node(1), Node(6)), Node(10))))
```

```text
(5, 3)
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
class Node:
    def __init__(self, value, left=None, right=None):
        self.value, self.left, self.right = value, left, right

def mirror(n):
    if n:
        n.left, n.right = mirror(n.right), mirror(n.left)
    return n

def inorder(n):
    return inorder(n.left) + [n.value] + inorder(n.right) if n else []

print(inorder(mirror(Node(2, Node(1), Node(3)))))
```

```text
[3, 2, 1]
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
class Node:
    def __init__(self, value, left=None, right=None):
        self.value, self.left, self.right = value, left, right

def common_ancestor(n, a, b):
    while n:
        if a < n.value and b < n.value:
            n = n.left
        elif a > n.value and b > n.value:
            n = n.right
        else:
            return n.value                    # here the ways separate

tree = Node(8, Node(3, Node(1), Node(6)), Node(10, None, Node(14)))
print(common_ancestor(tree, 1, 6), common_ancestor(tree, 1, 14), common_ancestor(tree, 3, 6))
```

```text
3 8 3
```

</details>

<details><summary>Solution to exercise 4</summary>

```python
from itertools import islice

class Node:
    def __init__(self, value, left=None, right=None):
        self.value, self.left, self.right = value, left, right

def inorder(n):
    if n:
        yield from inorder(n.left)
        yield n.value
        yield from inorder(n.right)

def kth(n, k):
    return next(islice(inorder(n), k - 1, None), None)

tree = Node(8, Node(3, Node(1), Node(6)), Node(10))
print(kth(tree, 1), kth(tree, 3), kth(tree, 9))
```

```text
1 6 None
```

Because it is a generator, it stops as soon as the k-th value is found.

</details>

```questions
[B] What are root, leaf and height?
The root is the node without a parent. A leaf has no children. The height is the number of levels on the longest way from the root to a leaf.
[B] What is the rule of a binary search tree?
For every node, all values in the left part are smaller and all values in the right part are larger.
[I] What are preorder, inorder and postorder?
The node comes before, between or after its children. Inorder gives sorted values in a search tree. Postorder fits when you need the results of the children first, such as the size of a folder.
[I] Why is it not enough to compare a node with its children to validate a search tree?
A value deeper down can break the limit of a node further up. Pass the lower and upper limit down through the tree.
[I] What happens if you insert sorted values into a simple search tree?
Each value becomes the right child of the previous one. The tree is as deep as a list, and searching is O(n).
[I] Why does an inorder traversal of a BST come out sorted?
Inorder visits the left subtree (all smaller values), then the node, then the right subtree (all larger values). Applying that rule at every node produces ascending order.
[I] BFS or DFS for trees: which uses more memory?
DFS keeps one path: O(height). BFS keeps a whole level in its queue: up to about n/2 nodes for the bottom level of a full tree.
[A] Why do databases use B-trees instead of binary trees?
Every step can mean a slow access to the disk. A node of a B-tree holds hundreds of keys, so three or four levels are enough for many millions of rows.
```

```quiz
[
  {"q": "Which traversal gives a BST's values in sorted order?", "options": ["Preorder", "Inorder", "Level order"], "answer": 1, "why": "Left subtree, node, right subtree gives ascending order."},
  {"q": "What is the worst-case search time in an unbalanced BST?", "options": ["O(1)", "O(log n)", "O(n)"], "answer": 2, "why": "Inserting sorted data makes a chain, so search walks every node."},
  {"q": "Which structure does level-order traversal use?", "options": ["A stack", "A queue", "A hash map"], "answer": 1, "why": "Nodes are visited in the order they are discovered, row by row."}
]
```
