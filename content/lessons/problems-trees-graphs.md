Ten tree and graph problems. Tree solutions include a `build` helper that makes a tree from a level-order list, where `None` (Python) or `-1` (Go) means "no node", the way most practice sites write trees.

### 31. Maximum depth of a binary tree

`[3, 9, 20, None, None, 15, 7]` → 3.

**Idea:** depth = 1 + the larger depth of the two subtrees. **Time** O(n).

::: python
```python
from collections import deque

class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right

def build(vals):
    if not vals or vals[0] is None:
        return None
    root = TreeNode(vals[0]); q = deque([root]); i = 1
    while q and i < len(vals):
        node = q.popleft()
        for side in ("left", "right"):
            if i < len(vals) and vals[i] is not None:
                child = TreeNode(vals[i]); setattr(node, side, child); q.append(child)
            i += 1
    return root

def max_depth(n):
    return 0 if n is None else 1 + max(max_depth(n.left), max_depth(n.right))

print(max_depth(build([3, 9, 20, None, None, 15, 7])))
```
:::

::: go
```go
type TreeNode struct {
    Val         int
    Left, Right *TreeNode
}

func build(vals []int) *TreeNode { // -1 means "no node"
    if len(vals) == 0 || vals[0] == -1 {
        return nil
    }
    root := &TreeNode{Val: vals[0]}
    q := []*TreeNode{root}
    for i := 1; len(q) > 0 && i < len(vals); {
        n := q[0]
        q = q[1:]
        if i < len(vals) && vals[i] != -1 {
            n.Left = &TreeNode{Val: vals[i]}
            q = append(q, n.Left)
        }
        i++
        if i < len(vals) && vals[i] != -1 {
            n.Right = &TreeNode{Val: vals[i]}
            q = append(q, n.Right)
        }
        i++
    }
    return root
}

func maxDepth(n *TreeNode) int {
    if n == nil {
        return 0
    }
    return 1 + max(maxDepth(n.Left), maxDepth(n.Right))
}

func main() {
    fmt.Println(maxDepth(build([]int{3, 9, 20, -1, -1, 15, 7})))
}
```
:::

### 32. Invert a binary tree

Swap every left and right child. `[4, 2, 7, 1, 3, 6, 9]` → `[4, 7, 2, 9, 6, 3, 1]`.

**Idea:** invert both subtrees, then swap them. **Time** O(n).

::: python
```python
from collections import deque

class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right

def from_list(vals, i=0):                       # complete tree from a full list
    if i >= len(vals):
        return None
    return TreeNode(vals[i], from_list(vals, 2 * i + 1), from_list(vals, 2 * i + 2))

def level_order(root):
    out, q = [], deque([root])
    while q:
        n = q.popleft()
        if n:
            out.append(n.val); q.extend([n.left, n.right])
    return out

def invert(n):
    if n:
        n.left, n.right = invert(n.right), invert(n.left)
    return n

print(level_order(invert(from_list([4, 2, 7, 1, 3, 6, 9]))))
```
:::

::: go
```go
type TreeNode struct {
    Val         int
    Left, Right *TreeNode
}

func fromList(vals []int, i int) *TreeNode { // complete tree from a full list
    if i >= len(vals) {
        return nil
    }
    return &TreeNode{vals[i], fromList(vals, 2*i+1), fromList(vals, 2*i+2)}
}

func levelOrder(root *TreeNode) []int {
    var out []int
    q := []*TreeNode{root}
    for len(q) > 0 {
        n := q[0]
        q = q[1:]
        if n != nil {
            out = append(out, n.Val)
            q = append(q, n.Left, n.Right)
        }
    }
    return out
}

func invert(n *TreeNode) *TreeNode {
    if n != nil {
        n.Left, n.Right = invert(n.Right), invert(n.Left)
    }
    return n
}

func main() {
    fmt.Println(levelOrder(invert(fromList([]int{4, 2, 7, 1, 3, 6, 9}, 0))))
}
```
:::

### 33. Validate a binary search tree

Every node must be greater than everything in its left subtree and smaller than everything in its right subtree.

**Idea:** pass down the allowed (low, high) range; a left child tightens the high end, a right child the low end. **Time** O(n).

::: python
```python
class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right

def is_valid_bst(n, lo=float("-inf"), hi=float("inf")):
    if n is None:
        return True
    return lo < n.val < hi and is_valid_bst(n.left, lo, n.val) and is_valid_bst(n.right, n.val, hi)

good = TreeNode(5, TreeNode(3, TreeNode(1), TreeNode(4)), TreeNode(8))
bad = TreeNode(5, TreeNode(3, None, TreeNode(6)), TreeNode(8))    # 6 is in 5's left subtree
print(is_valid_bst(good), is_valid_bst(bad))
```
:::

::: go
```go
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
    good := &TreeNode{5, &TreeNode{3, &TreeNode{Val: 1}, &TreeNode{Val: 4}}, &TreeNode{Val: 8}}
    bad := &TreeNode{5, &TreeNode{3, nil, &TreeNode{Val: 6}}, &TreeNode{Val: 8}}
    fmt.Println(isValidBST(good, math.MinInt, math.MaxInt), isValidBST(bad, math.MinInt, math.MaxInt))
}
```
:::

### 34. Lowest common ancestor in a BST

The deepest node that has both p and q below it (a node counts as below itself).

**Idea:** if both values are smaller, go left; if both are larger, go right; otherwise you are at the split point. **Time** O(height).

::: python
```python
class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right

def insert(root, v):
    if root is None:
        return TreeNode(v)
    if v < root.val:
        root.left = insert(root.left, v)
    else:
        root.right = insert(root.right, v)
    return root

def lca(root, p, q):
    while root:
        if p < root.val and q < root.val:
            root = root.left
        elif p > root.val and q > root.val:
            root = root.right
        else:
            return root.val
    return None

root = None
for v in [6, 2, 8, 0, 4, 7, 9, 3, 5]:
    root = insert(root, v)
print(lca(root, 2, 8), lca(root, 2, 4), lca(root, 3, 5))
```
:::

::: go
```go
type TreeNode struct {
    Val         int
    Left, Right *TreeNode
}

func insert(root *TreeNode, v int) *TreeNode {
    if root == nil {
        return &TreeNode{Val: v}
    }
    if v < root.Val {
        root.Left = insert(root.Left, v)
    } else {
        root.Right = insert(root.Right, v)
    }
    return root
}

func lca(root *TreeNode, p, q int) int {
    for root != nil {
        switch {
        case p < root.Val && q < root.Val:
            root = root.Left
        case p > root.Val && q > root.Val:
            root = root.Right
        default:
            return root.Val
        }
    }
    return -1
}

func main() {
    var root *TreeNode
    for _, v := range []int{6, 2, 8, 0, 4, 7, 9, 3, 5} {
        root = insert(root, v)
    }
    fmt.Println(lca(root, 2, 8), lca(root, 2, 4), lca(root, 3, 5))
}
```
:::

### 35. Level-order traversal

Return the values level by level: `[[3], [9, 20], [15, 7]]`.

**Idea:** BFS with a queue, processing exactly the nodes of one level per round. **Time** O(n).

::: python
```python
from collections import deque

class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right

def levels(root):
    out, q = [], deque([root] if root else [])
    while q:
        row = []
        for _ in range(len(q)):
            n = q.popleft()
            row.append(n.val)
            if n.left: q.append(n.left)
            if n.right: q.append(n.right)
        out.append(row)
    return out

print(levels(TreeNode(3, TreeNode(9), TreeNode(20, TreeNode(15), TreeNode(7)))))
```
:::

::: go
```go
type TreeNode struct {
    Val         int
    Left, Right *TreeNode
}

func levels(root *TreeNode) [][]int {
    var out [][]int
    if root == nil {
        return out
    }
    q := []*TreeNode{root}
    for len(q) > 0 {
        var row []int
        for size := len(q); size > 0; size-- {
            n := q[0]
            q = q[1:]
            row = append(row, n.Val)
            if n.Left != nil {
                q = append(q, n.Left)
            }
            if n.Right != nil {
                q = append(q, n.Right)
            }
        }
        out = append(out, row)
    }
    return out
}

func main() {
    root := &TreeNode{3, &TreeNode{Val: 9}, &TreeNode{20, &TreeNode{Val: 15}, &TreeNode{Val: 7}}}
    fmt.Println(levels(root))
}
```
:::

### 36. Diameter of a binary tree

The number of edges on the longest path between any two nodes (it may not pass through the root).

**Idea:** one DFS returns each subtree's height; at each node, left height + right height is a candidate diameter. **Time** O(n).

::: python
```python
class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right

def diameter(root):
    best = 0
    def height(n):
        nonlocal best
        if n is None:
            return 0
        l, r = height(n.left), height(n.right)
        best = max(best, l + r)
        return 1 + max(l, r)
    height(root)
    return best

print(diameter(TreeNode(1, TreeNode(2, TreeNode(4), TreeNode(5)), TreeNode(3))))   # 3: 4-2-1-3
```
:::

::: go
```go
type TreeNode struct {
    Val         int
    Left, Right *TreeNode
}

func diameter(root *TreeNode) int {
    best := 0
    var height func(n *TreeNode) int
    height = func(n *TreeNode) int {
        if n == nil {
            return 0
        }
        l, r := height(n.Left), height(n.Right)
        best = max(best, l+r)
        return 1 + max(l, r)
    }
    height(root)
    return best
}

func main() {
    root := &TreeNode{1, &TreeNode{2, &TreeNode{Val: 4}, &TreeNode{Val: 5}}, &TreeNode{Val: 3}}
    fmt.Println(diameter(root))
}
```
:::

### 37. Number of islands

Count groups of `1`s connected up, down, left or right.

**Idea:** scan the grid; each unvisited `1` starts a new island, and a DFS "sinks" the whole island. **Time** O(rows × cols).

::: python
```python
def num_islands(grid):
    rows, cols = len(grid), len(grid[0])
    def sink(r, c):
        if 0 <= r < rows and 0 <= c < cols and grid[r][c] == "1":
            grid[r][c] = "0"
            sink(r + 1, c); sink(r - 1, c); sink(r, c + 1); sink(r, c - 1)
    count = 0
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == "1":
                count += 1
                sink(r, c)
    return count

print(num_islands([list("11000"), list("11000"), list("00100"), list("00011")]))   # 3
```
:::

::: go
```go
func numIslands(grid [][]byte) int {
    rows, cols := len(grid), len(grid[0])
    var sink func(r, c int)
    sink = func(r, c int) {
        if r < 0 || c < 0 || r >= rows || c >= cols || grid[r][c] != '1' {
            return
        }
        grid[r][c] = '0'
        sink(r+1, c)
        sink(r-1, c)
        sink(r, c+1)
        sink(r, c-1)
    }
    count := 0
    for r := range grid {
        for c := range grid[r] {
            if grid[r][c] == '1' {
                count++
                sink(r, c)
            }
        }
    }
    return count
}

func main() {
    grid := [][]byte{[]byte("11000"), []byte("11000"), []byte("00100"), []byte("00011")}
    fmt.Println(numIslands(grid))
}
```
:::

### 38. Course schedule

Can you finish all n courses, given pairs `(course, prerequisite)`? Only if the prerequisite graph has no cycle.

**Idea:** Kahn's topological sort: repeatedly take courses with no remaining prerequisites; if every course gets taken, there is no cycle. **Time** O(V + E).

::: python
```python
from collections import deque

def can_finish(n, prereqs):
    adj = [[] for _ in range(n)]
    indeg = [0] * n
    for course, pre in prereqs:
        adj[pre].append(course)
        indeg[course] += 1
    q = deque(i for i in range(n) if indeg[i] == 0)
    taken = 0
    while q:
        u = q.popleft()
        taken += 1
        for v in adj[u]:
            indeg[v] -= 1
            if indeg[v] == 0:
                q.append(v)
    return taken == n

print(can_finish(2, [(1, 0)]), can_finish(2, [(1, 0), (0, 1)]))
```
:::

::: go
```go
func canFinish(n int, prereqs [][2]int) bool {
    adj := make([][]int, n)
    indeg := make([]int, n)
    for _, p := range prereqs {
        adj[p[1]] = append(adj[p[1]], p[0])
        indeg[p[0]]++
    }
    var q []int
    for i := 0; i < n; i++ {
        if indeg[i] == 0 {
            q = append(q, i)
        }
    }
    taken := 0
    for len(q) > 0 {
        u := q[0]
        q = q[1:]
        taken++
        for _, v := range adj[u] {
            indeg[v]--
            if indeg[v] == 0 {
                q = append(q, v)
            }
        }
    }
    return taken == n
}

func main() {
    fmt.Println(canFinish(2, [][2]int{{1, 0}}), canFinish(2, [][2]int{{1, 0}, {0, 1}}))
}
```
:::

### 39. Rotting oranges

Each minute, rotten oranges (2) rot their fresh neighbours (1). How many minutes until none are fresh, or -1 if some never rot?

**Idea:** multi-source BFS: start the queue with every rotten orange at once; each BFS level is one minute. **Time** O(rows × cols).

::: python
```python
from collections import deque

def oranges_rotting(grid):
    rows, cols = len(grid), len(grid[0])
    q, fresh = deque(), 0
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == 2:
                q.append((r, c))
            elif grid[r][c] == 1:
                fresh += 1
    minutes = 0
    while q and fresh:
        for _ in range(len(q)):
            r, c = q.popleft()
            for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] == 1:
                    grid[nr][nc] = 2
                    fresh -= 1
                    q.append((nr, nc))
        minutes += 1
    return minutes if fresh == 0 else -1

print(oranges_rotting([[2, 1, 1], [1, 1, 0], [0, 1, 1]]), oranges_rotting([[2, 1, 1], [0, 1, 1], [1, 0, 1]]))
```
:::

::: go
```go
func orangesRotting(grid [][]int) int {
    rows, cols := len(grid), len(grid[0])
    var q [][2]int
    fresh := 0
    for r := range grid {
        for c := range grid[r] {
            switch grid[r][c] {
            case 2:
                q = append(q, [2]int{r, c})
            case 1:
                fresh++
            }
        }
    }
    minutes := 0
    dirs := [][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}}
    for len(q) > 0 && fresh > 0 {
        for size := len(q); size > 0; size-- {
            cell := q[0]
            q = q[1:]
            for _, d := range dirs {
                nr, nc := cell[0]+d[0], cell[1]+d[1]
                if nr >= 0 && nc >= 0 && nr < rows && nc < cols && grid[nr][nc] == 1 {
                    grid[nr][nc] = 2
                    fresh--
                    q = append(q, [2]int{nr, nc})
                }
            }
        }
        minutes++
    }
    if fresh > 0 {
        return -1
    }
    return minutes
}

func main() {
    fmt.Println(orangesRotting([][]int{{2, 1, 1}, {1, 1, 0}, {0, 1, 1}}), orangesRotting([][]int{{2, 1, 1}, {0, 1, 1}, {1, 0, 1}}))
}
```
:::

### 40. Network delay time

A signal starts at node k and travels along weighted, directed edges `(u, v, time)`. How long until every node has it? -1 if some never do.

**Idea:** Dijkstra from k; the answer is the largest shortest-path distance. **Time** O(E log V) with a heap.

::: python
```python
import heapq

def network_delay(times, n, k):
    graph = {i: [] for i in range(1, n + 1)}
    for u, v, w in times:
        graph[u].append((v, w))
    dist = {}
    pq = [(0, k)]
    while pq:
        d, u = heapq.heappop(pq)
        if u in dist:
            continue
        dist[u] = d                         # first pop of u is its shortest distance
        for v, w in graph[u]:
            if v not in dist:
                heapq.heappush(pq, (d + w, v))
    return max(dist.values()) if len(dist) == n else -1

print(network_delay([(2, 1, 1), (2, 3, 1), (3, 4, 1)], 4, 2), network_delay([(1, 2, 1)], 2, 2))
```
:::

::: go
```go
// A simple O(V²) Dijkstra: fine for small graphs and needs no heap.
func networkDelay(times [][3]int, n, k int) int {
    const inf = math.MaxInt
    dist := make([]int, n+1)
    done := make([]bool, n+1)
    for i := range dist {
        dist[i] = inf
    }
    dist[k] = 0
    for step := 0; step < n; step++ {
        u := -1
        for v := 1; v <= n; v++ { // pick the closest unfinished node
            if !done[v] && dist[v] != inf && (u == -1 || dist[v] < dist[u]) {
                u = v
            }
        }
        if u == -1 {
            break
        }
        done[u] = true
        for _, e := range times {
            if e[0] == u && dist[u]+e[2] < dist[e[1]] {
                dist[e[1]] = dist[u] + e[2]
            }
        }
    }
    best := 0
    for v := 1; v <= n; v++ {
        if dist[v] == inf {
            return -1
        }
        best = max(best, dist[v])
    }
    return best
}

func main() {
    fmt.Println(networkDelay([][3]int{{2, 1, 1}, {2, 3, 1}, {3, 4, 1}}, 4, 2), networkDelay([][3]int{{1, 2, 1}}, 2, 2))
}
```
:::
