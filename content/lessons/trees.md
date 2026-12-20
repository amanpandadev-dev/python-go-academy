A tree stores data in a hierarchy: folders inside folders, an org chart, the structure of a web page. Each **node** has a value and **children**. The top node is the **root**, and nodes without children are **leaves**. A **binary tree** gives each node at most two children: left and right. Explore **Playgrounds → Binary search tree** as you read.

| Term | Meaning |
| --- | --- |
| Root | The top node, with no parent |
| Leaf | A node with no children |
| Depth of a node | Steps from the root to it |
| Height of a tree | The depth of its deepest leaf |
| Balanced | Left and right heights differ by at most one at every node |

Almost every tree function has the same shape: handle the empty tree, solve the left and right subtrees, combine the answers.

::: python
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

## Common mistakes

- Forgetting the `None` base case, causing `AttributeError: 'NoneType' object has no attribute 'left'`.
- Deep recursion on a very unbalanced tree hits the recursion limit (about 1,000). Use an explicit stack.
- `root = insert(root, v)`: forgetting the assignment loses the new root when the tree was empty.

## Practice

1. Count the nodes and the leaves of a tree.
2. Mirror a binary tree (swap every left and right child).
3. Find the lowest common ancestor of two values in a BST.
4. Find the k-th smallest value in a BST with an inorder traversal.

## Interview questions

<details><summary>Why does an inorder traversal of a BST come out sorted?</summary>

Inorder visits the left subtree (all smaller values), then the node, then the right subtree (all larger values). Applying that rule at every node produces ascending order.
</details>

<details><summary>BFS or DFS for trees: which uses more memory?</summary>

DFS keeps one path: O(height). BFS keeps a whole level in its queue: up to about n/2 nodes for the bottom level of a full tree.
</details>

```quiz-python
[
  {"q": "Which traversal gives a BST's values in sorted order?", "options": ["Preorder", "Inorder", "Level order"], "answer": 1, "why": "Left subtree, node, right subtree gives ascending order."},
  {"q": "What is the worst-case search time in an unbalanced BST?", "options": ["O(1)", "O(log n)", "O(n)"], "answer": 2, "why": "Inserting sorted data makes a chain, so search walks every node."},
  {"q": "Which structure does level-order traversal use?", "options": ["A stack", "A queue", "A hash map"], "answer": 1, "why": "Nodes are visited in the order they are discovered, row by row."}
]
```
:::

::: go
## A binary tree node

Children are pointers, `*TreeNode`; `nil` means "no child". The built-in `max` exists since Go 1.21.

```go
package main

import "fmt"

type TreeNode struct {
    Val         int
    Left, Right *TreeNode
}

func height(n *TreeNode) int {
    if n == nil {
        return 0
    }
    return 1 + max(height(n.Left), height(n.Right)) // max is built in since Go 1.21
}

func main() {
    root := &TreeNode{8,
        &TreeNode{3, &TreeNode{Val: 1}, &TreeNode{Val: 6}},
        &TreeNode{10, nil, &TreeNode{Val: 14}}}
    fmt.Println(height(root))
}
```

## Traversals

| Order | Visits | Typical use |
| --- | --- | --- |
| Inorder | left, node, right | A BST's values in sorted order |
| Preorder | node, left, right | Copying or saving a tree |
| Postorder | left, right, node | Deleting a tree, computing sizes |
| Level order | row by row, with a queue | Shortest path, printing by level |

Passing a pointer to a slice (`out *[]int`) lets the recursive calls append to one shared result.

```go
package main

import "fmt"

type TreeNode struct {
    Val         int
    Left, Right *TreeNode
}

func inorder(n *TreeNode, out *[]int) {
    if n == nil {
        return
    }
    inorder(n.Left, out)
    *out = append(*out, n.Val)
    inorder(n.Right, out)
}

func levelOrder(root *TreeNode) [][]int {
    var out [][]int
    q := []*TreeNode{root}
    for len(q) > 0 {
        var level []int
        for size := len(q); size > 0; size-- {
            n := q[0]
            q = q[1:]
            level = append(level, n.Val)
            if n.Left != nil {
                q = append(q, n.Left)
            }
            if n.Right != nil {
                q = append(q, n.Right)
            }
        }
        out = append(out, level)
    }
    return out
}

func main() {
    root := &TreeNode{8,
        &TreeNode{3, &TreeNode{Val: 1}, &TreeNode{Val: 6}},
        &TreeNode{10, nil, &TreeNode{Val: 14}}}
    var vals []int
    inorder(root, &vals)
    fmt.Println(vals, levelOrder(root))
}
```

## Binary search trees

A **binary search tree (BST)** keeps one rule at every node: everything in the left subtree is smaller and everything in the right subtree is larger. Search then discards half the tree at each step.

```go
package main

import "fmt"

type TreeNode struct {
    Val         int
    Left, Right *TreeNode
}

func insert(root *TreeNode, val int) *TreeNode {
    if root == nil {
        return &TreeNode{Val: val}
    }
    if val < root.Val {
        root.Left = insert(root.Left, val)
    } else if val > root.Val {
        root.Right = insert(root.Right, val)
    }
    return root
}

func contains(root *TreeNode, val int) bool {
    for root != nil {
        if val == root.Val {
            return true
        }
        if val < root.Val {
            root = root.Left
        } else {
            root = root.Right
        }
    }
    return false
}

func main() {
    var root *TreeNode
    for _, v := range []int{8, 3, 10, 1, 6, 14} {
        root = insert(root, v)
    }
    fmt.Println(contains(root, 6), contains(root, 7))
}
```

## Balance matters

Inserting sorted data builds a chain, and every operation becomes O(n). Self-balancing trees (AVL, red-black) keep the height near log₂(n). The standard library has none; use a `map` for lookups and a sorted slice with `slices.BinarySearch` for ordered data.

| Operation | Balanced BST | Unbalanced worst case |
| --- | --- | --- |
| Search, insert, delete | O(log n) | O(n) |
| List all in order | O(n) | O(n) |

## Common mistakes

- Forgetting the `nil` base case, causing a nil-pointer panic.
- `insert(root, v)` without `root = ...` when the tree is empty loses the new root.
- Validating a BST by checking only each node's direct children. Pass the allowed range down.

## Practice

1. Count the nodes and the leaves of a tree.
2. Mirror a binary tree.
3. Write `isValidBST(n *TreeNode, lo, hi int) bool`.
4. Find the k-th smallest value in a BST.

## Interview questions

<details><summary>Why does an inorder traversal of a BST come out sorted?</summary>

Inorder visits the left subtree (all smaller values), then the node, then the right subtree (all larger values). Applying that rule at every node produces ascending order.
</details>

<details><summary>BFS or DFS for trees: which uses more memory?</summary>

DFS keeps one path: O(height). BFS keeps a whole level in its queue: up to about n/2 nodes for the bottom level of a full tree.
</details>

```quiz-go
[
  {"q": "Which traversal gives a BST's values in sorted order?", "options": ["Preorder", "Inorder", "Level order"], "answer": 1, "why": "Left subtree, node, right subtree gives ascending order."},
  {"q": "What is the worst-case search time in an unbalanced BST?", "options": ["O(1)", "O(log n)", "O(n)"], "answer": 2, "why": "Inserting sorted data makes a chain, so search walks every node."},
  {"q": "Which structure does level-order traversal use?", "options": ["A stack", "A queue", "A hash map"], "answer": 1, "why": "Nodes are visited in the order they are discovered, row by row."}
]
```
:::
