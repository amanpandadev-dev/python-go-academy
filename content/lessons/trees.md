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

Not everything is a row. A folder contains folders, a company has departments with teams, a web page consists of boxes inside of boxes. Such things have an *above* and a *below*, and the matching structure is a **tree**.

**An analogy.** Think of a family tree, turned upside down, with the root at the top. Everybody except the root has exactly one parent. And here is the beautiful thing: if you cut off any branch, what you hold in your hand is a complete tree again. This is why programs for trees are so short. They solve the task for *one* node, and leave the rest to themselves.

A special kind, the **binary search tree**, is the guessing game "higher or lower?" in the form of a data structure.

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

## Think from the view of one node

For almost every question, two sentences are enough. *What is the answer for an empty tree? And how do I get my answer from the answers of my children?*

```go
package main

import (
    "fmt"
    "strings"
)

type Node struct {
    Val         int
    Left, Right *Node
}

func size(n *Node) int {
    if n == nil {
        return 0
    }
    return 1 + size(n.Left) + size(n.Right)
}

func total(n *Node) int {
    if n == nil {
        return 0
    }
    return n.Val + total(n.Left) + total(n.Right)
}

func draw(n *Node, depth int) { // turn your head to the left
    if n != nil {
        draw(n.Right, depth+1)
        fmt.Printf("%s%d\n", strings.Repeat("    ", depth), n.Val)
        draw(n.Left, depth+1)
    }
}

func main() {
    t := &Node{8, &Node{3, &Node{Val: 1}, &Node{Val: 6}}, &Node{10, nil, &Node{Val: 14}}}
    draw(t, 0)
    fmt.Println(size(t), total(t))
}
```

```text
        14
    10
8
        6
    3
        1
6 42
```

Do not try to follow the recursion in your head. Trust that `size(n.Left)` is right, and check only your own line.

## When a tree becomes a list

The order of inserting decides the shape. Sorted input, which looks so tidy, is the worst case:

```go
package main

import (
    "fmt"
    "math/rand/v2"
)

type Node struct {
    Val         int
    Left, Right *Node
}

func insert(root **Node, v int) (depth int) {
    for depth = 1; *root != nil; depth++ {
        if v < (*root).Val {
            root = &(*root).Left
        } else {
            root = &(*root).Right
        }
    }
    *root = &Node{Val: v}
    return depth
}

func height(values []int) (h int) {
    var root *Node
    for _, v := range values {
        h = max(h, insert(&root, v))
    }
    return h
}

func main() {
    sorted := make([]int, 1000)
    for i := range sorted {
        sorted[i] = i
    }
    fmt.Println("sorted input: height", height(sorted))
    mixed := rand.New(rand.NewPCG(1, 1)).Perm(1000)
    fmt.Println("mixed input:  height", height(mixed), "(ideal: 10)")
}
```

```text
sorted input: height 1000
mixed input:  height 22 (ideal: 10)
```

`**Node` is a pointer to the *place* where the pointer is stored. So there is no special case for the empty tree. Real systems use trees that straighten themselves while you insert. In Go, the package `github.com/google/btree` is widely used.

## Trees with many children

Folders, menus and comments have any number of children. Data from a database arrives as a flat list with a `parent_id`. Building the tree from it is a common task in a backend, and needs one map:

```go
package main

import "fmt"

type Row struct {
    ID, Parent int
    Name       string
}

type Item struct {
    Name     string
    Children []*Item
}

func build(rows []Row) []*Item {
    byID := map[int]*Item{}
    for _, r := range rows {
        byID[r.ID] = &Item{Name: r.Name}
    }
    var roots []*Item
    for _, r := range rows {
        if p, ok := byID[r.Parent]; ok {
            p.Children = append(p.Children, byID[r.ID])
        } else {
            roots = append(roots, byID[r.ID])
        }
    }
    return roots
}

func print(items []*Item, indent string) {
    for _, it := range items {
        fmt.Println(indent + it.Name)
        print(it.Children, indent+"  ")
    }
}

func main() {
    print(build([]Row{{3, 1, "Tea"}, {1, 0, "Drinks"}, {2, 0, "Food"}, {4, 3, "Green tea"}}), "")
}
```

```text
Drinks
  Tea
    Green tea
Food
```

Two passes, because a child can come before its parent. A query per level would be the slow way.

## Real-world use: why your database is fast

An index in PostgreSQL is a **B-tree**. Each node holds hundreds of keys instead of one, so the tree is very flat: three or four levels are enough for many millions of rows. Each level costs one access to the disk. The leaves are connected with each other, and that is why `WHERE created > ...` and `ORDER BY` are fast too: walk down once, and then to the right. An index on `(city, name)` is sorted by city first. It helps for "all in Pune", but not for "all named Asha", just as a phone book does not help you with first names.

## Common mistakes

- Forgetting the `nil` base case, causing a nil-pointer panic.
- `insert(root, v)` without `root = ...` when the tree is empty loses the new root.
- Validating a BST by checking only each node's direct children. Pass the allowed range down.

## Exercises

1. Count the nodes and the leaves of a tree.
2. Mirror a binary tree.
3. Write `isValidBST(n *TreeNode, lo, hi int) bool`.
4. Find the k-th smallest value in a BST.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

type Node struct {
    Val         int
    Left, Right *Node
}

func count(n *Node) (nodes, leaves int) {
    if n == nil {
        return 0, 0
    }
    if n.Left == nil && n.Right == nil {
        return 1, 1
    }
    a, b := count(n.Left)
    c, d := count(n.Right)
    return 1 + a + c, b + d
}

func main() {
    fmt.Println(count(&Node{8, &Node{3, &Node{Val: 1}, &Node{Val: 6}}, &Node{Val: 10}}))
}
```

```text
5 3
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import "fmt"

type Node struct {
    Val         int
    Left, Right *Node
}

func mirror(n *Node) *Node {
    if n != nil {
        n.Left, n.Right = mirror(n.Right), mirror(n.Left)
    }
    return n
}

func main() {
    t := mirror(&Node{2, &Node{Val: 1}, &Node{Val: 3}})
    fmt.Println(t.Left.Val, t.Val, t.Right.Val)
}
```

```text
3 2 1
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import (
    "fmt"
    "math"
)

type TreeNode struct {
    Val         int
    Left, Right *TreeNode
}

func isValidBST(n *TreeNode, lo, hi int) bool {
    if n == nil {
        return true
    }
    return lo < n.Val && n.Val < hi && isValidBST(n.Left, lo, n.Val) && isValidBST(n.Right, n.Val, hi)
}

func main() {
    bad := &TreeNode{5, nil, &TreeNode{8, &TreeNode{Val: 4}, nil}} // 4 is right of 5
    good := &TreeNode{5, nil, &TreeNode{8, &TreeNode{Val: 6}, nil}}
    fmt.Println(isValidBST(bad, math.MinInt, math.MaxInt), isValidBST(good, math.MinInt, math.MaxInt))
}
```

```text
false true
```

Comparing each node only with its children is not enough. The 4 fits under the 8, but not into the right half of the 5.

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import (
    "fmt"
    "iter"
)

type Node struct {
    Val         int
    Left, Right *Node
}

func (n *Node) All() iter.Seq[int] {
    var walk func(n *Node, yield func(int) bool) bool
    walk = func(n *Node, yield func(int) bool) bool {
        return n == nil || walk(n.Left, yield) && yield(n.Val) && walk(n.Right, yield)
    }
    return func(yield func(int) bool) { walk(n, yield) }
}

func kth(root *Node, k int) (int, bool) {
    for v := range root.All() {
        if k--; k == 0 {
            return v, true
        }
    }
    return 0, false
}

func main() {
    t := &Node{8, &Node{3, &Node{Val: 1}, &Node{Val: 6}}, &Node{Val: 10}}
    fmt.Println(kth(t, 3))
    fmt.Println(kth(t, 9))
}
```

```text
6 true
0 false
```

The iterator stops as soon as the loop is left, so only k values are visited.

</details>

```questions
[B] What are root and leaf?
The root is the node without a parent. A leaf is a node without children.
[B] What is the rule of a binary search tree?
All values in the left part are smaller than the node, and all values in the right part are larger.
[I] What happens if you insert sorted values into a simple search tree?
It becomes as deep as a list, and searching costs O(n). Balanced trees avoid this.
[I] How do you build a tree from rows with a parent id?
Store all items in a map by id first, and then hang each one onto its parent in a second pass. That is O(n).
[I] What is the difference between a tree and a graph?
A tree has no circles, and exactly one way between any two nodes. Every tree is a graph, but not the other way round.
[I] Why does an inorder traversal of a BST come out sorted?
Inorder visits the left subtree (all smaller values), then the node, then the right subtree (all larger values). Applying that rule at every node produces ascending order.
[I] BFS or DFS for trees: which uses more memory?
DFS keeps one path: O(height). BFS keeps a whole level in its queue: up to about n/2 nodes for the bottom level of a full tree.
[A] Why do databases use B-trees and not binary trees?
Each step can mean a slow access to the disk. A node with hundreds of keys makes the tree very flat, and connected leaves make ranges fast.
```

```quiz
[
  {"q": "Which traversal gives a BST's values in sorted order?", "options": ["Preorder", "Inorder", "Level order"], "answer": 1, "why": "Left subtree, node, right subtree gives ascending order."},
  {"q": "What is the worst-case search time in an unbalanced BST?", "options": ["O(1)", "O(log n)", "O(n)"], "answer": 2, "why": "Inserting sorted data makes a chain, so search walks every node."},
  {"q": "Which structure does level-order traversal use?", "options": ["A stack", "A queue", "A hash map"], "answer": 1, "why": "Nodes are visited in the order they are discovered, row by row."}
]
```
