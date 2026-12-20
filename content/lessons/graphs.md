A graph is a set of **nodes** (vertices) joined by **edges**. Road maps, social networks, course prerequisites and web links are all graphs; trees and linked lists are special cases. If you can turn a problem into a graph, breadth-first and depth-first search can usually solve it. Run them step by step in **Playgrounds → Graph BFS and DFS**.

| Kind | Meaning | Example |
| --- | --- | --- |
| Undirected | Edges go both ways | Friendships |
| Directed | Edges have a direction | Prerequisites, follows |
| Weighted | Edges carry a cost | Road distances |
| DAG | Directed, no cycles | Task dependencies |

The usual way to store a graph is an **adjacency list**: each node maps to its neighbours. It uses O(V + E) memory. An **adjacency matrix** (a V × V grid) uses O(V²) but answers "is there an edge?" in O(1).

**BFS** explores in rings using a queue, and finds the shortest path (fewest edges) in an unweighted graph. **DFS** follows one path as deep as it can, then backtracks; it finds connected groups, cycles and topological orders. Both are O(V + E).

::: python
## Storing a graph

```python
from collections import defaultdict

edges = [("A", "B"), ("A", "C"), ("B", "D"), ("C", "D"), ("D", "E")]
graph = defaultdict(list)
for u, v in edges:
    graph[u].append(v)
    graph[v].append(u)        # leave this out for a directed graph
print(dict(graph))
```

## Breadth-first search

Mark a node as seen when you **add** it to the queue, not when you take it out, or it can be added many times.

```python
from collections import deque

graph = {"A": ["B", "C"], "B": ["A", "D"], "C": ["A", "D"], "D": ["B", "C", "E"], "E": ["D"]}

def bfs(start):
    dist = {start: 0}
    q = deque([start])
    while q:
        u = q.popleft()
        for v in graph[u]:
            if v not in dist:              # mark when you ADD, not when you take
                dist[v] = dist[u] + 1
                q.append(v)
    return dist

print(bfs("A"))    # {'A': 0, 'B': 1, 'C': 1, 'D': 2, 'E': 3}
```

## Depth-first search

```python
graph = {"A": ["B", "C"], "B": ["A", "D"], "C": ["A", "D"], "D": ["B", "C", "E"], "E": ["D"]}

def dfs(u, seen=None, order=None):
    if seen is None:
        seen, order = set(), []
    seen.add(u)
    order.append(u)
    for v in graph[u]:
        if v not in seen:
            dfs(v, seen, order)
    return order

print(dfs("A"))    # ['A', 'B', 'D', 'C', 'E']
```

## Grids are graphs

Each cell is a node; its neighbours are up, down, left and right. Counting islands of `1`s is DFS on a grid:

```python
def count_islands(grid):
    rows, cols = len(grid), len(grid[0])
    def sink(r, c):
        if r < 0 or c < 0 or r >= rows or c >= cols or grid[r][c] != 1:
            return
        grid[r][c] = 0                       # mark as visited
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            sink(r + dr, c + dc)
    count = 0
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == 1:
                count += 1
                sink(r, c)
    return count

print(count_islands([[1, 1, 0, 0], [0, 1, 0, 1], [1, 0, 0, 1], [0, 0, 1, 0]]))   # 4
```

## Topological sort

Kahn's algorithm repeatedly takes a node with no remaining prerequisites. If some nodes are never taken, the graph has a cycle.

```python
from collections import deque

def topo_sort(n, prereqs):                # pairs (before, after)
    adj = [[] for _ in range(n)]
    indegree = [0] * n
    for a, b in prereqs:
        adj[a].append(b)
        indegree[b] += 1
    q = deque(i for i in range(n) if indegree[i] == 0)
    order = []
    while q:
        u = q.popleft()
        order.append(u)
        for v in adj[u]:
            indegree[v] -= 1
            if indegree[v] == 0:
                q.append(v)
    return order if len(order) == n else None   # None: there is a cycle

print(topo_sort(4, [(0, 1), (0, 2), (1, 3), (2, 3)]))   # [0, 1, 2, 3]
```

## Common mistakes

- Forgetting to mark nodes as visited, so the search loops forever on a cycle.
- Using DFS when the question asks for the shortest path in an unweighted graph.
- Very deep recursive DFS exceeds Python's recursion limit. Switch to an explicit stack.

## Practice

1. Check whether a path exists between two nodes.
2. Return the actual shortest path with BFS by remembering each node's parent.
3. Count the connected groups in an undirected graph.
4. Find the fewest moves for a knight to reach a square on a chessboard.

## Interview questions

<details><summary>When would you use BFS instead of DFS?</summary>

BFS for the shortest path in an unweighted graph, or anything "closest first". DFS for exploring everything, detecting cycles, topological sort and backtracking; it also uses less memory on wide graphs.
</details>

```quiz-python
[
  {"q": "Which search finds the shortest path in an unweighted graph?", "options": ["DFS", "BFS", "Binary search"], "answer": 1, "why": "BFS explores in order of distance, so the first time it reaches a node is by a shortest path."},
  {"q": "How much memory does an adjacency matrix use for V nodes?", "options": ["O(V)", "O(V + E)", "O(V²)"], "answer": 2, "why": "It stores a true/false cell for every pair of nodes."},
  {"q": "What does Kahn's topological sort return if the graph has a cycle?", "options": ["Every node in any order", "Fewer than all nodes, which signals the cycle", "An infinite loop"], "answer": 1, "why": "Nodes on a cycle never reach in-degree 0, so they are never output."}
]
```
:::

::: go
## Storing a graph

```go
package main

import "fmt"

func main() {
    edges := [][2]string{{"A", "B"}, {"A", "C"}, {"B", "D"}, {"C", "D"}, {"D", "E"}}
    graph := map[string][]string{}
    for _, e := range edges {
        u, v := e[0], e[1]
        graph[u] = append(graph[u], v)
        graph[v] = append(graph[v], u)
    }
    fmt.Println(graph)
}
```

## Breadth-first search

Mark a node as seen when you **add** it to the queue, not when you take it out.

```go
package main

import "fmt"

func bfs(graph map[string][]string, start string) map[string]int {
    dist := map[string]int{start: 0}
    q := []string{start}
    for len(q) > 0 {
        u := q[0]
        q = q[1:]
        for _, v := range graph[u] {
            if _, seen := dist[v]; !seen {
                dist[v] = dist[u] + 1
                q = append(q, v)
            }
        }
    }
    return dist
}

func main() {
    graph := map[string][]string{"A": {"B", "C"}, "B": {"A", "D"}, "C": {"A", "D"}, "D": {"B", "C", "E"}, "E": {"D"}}
    fmt.Println(bfs(graph, "A"))
}
```

## Depth-first search

A recursive function literal must be declared before it can call itself.

```go
package main

import "fmt"

func main() {
    graph := map[string][]string{"A": {"B", "C"}, "B": {"A", "D"}, "C": {"A", "D"}, "D": {"B", "C", "E"}, "E": {"D"}}
    seen := map[string]bool{}
    var order []string
    var dfs func(u string)
    dfs = func(u string) {
        seen[u] = true
        order = append(order, u)
        for _, v := range graph[u] {
            if !seen[v] {
                dfs(v)
            }
        }
    }
    dfs("A")
    fmt.Println(order)
}
```

## Grids are graphs

```go
package main

import "fmt"

func countIslands(grid [][]int) int {
    rows, cols := len(grid), len(grid[0])
    var sink func(r, c int)
    sink = func(r, c int) {
        if r < 0 || c < 0 || r >= rows || c >= cols || grid[r][c] != 1 {
            return
        }
        grid[r][c] = 0
        sink(r+1, c)
        sink(r-1, c)
        sink(r, c+1)
        sink(r, c-1)
    }
    count := 0
    for r := range grid {
        for c := range grid[r] {
            if grid[r][c] == 1 {
                count++
                sink(r, c)
            }
        }
    }
    return count
}

func main() {
    fmt.Println(countIslands([][]int{{1, 1, 0, 0}, {0, 1, 0, 1}, {1, 0, 0, 1}, {0, 0, 1, 0}}))
}
```

## Topological sort

```go
package main

import "fmt"

func topoSort(n int, prereqs [][2]int) []int {
    adj := make([][]int, n)
    indegree := make([]int, n)
    for _, p := range prereqs {
        adj[p[0]] = append(adj[p[0]], p[1])
        indegree[p[1]]++
    }
    var q, order []int
    for i := 0; i < n; i++ {
        if indegree[i] == 0 {
            q = append(q, i)
        }
    }
    for len(q) > 0 {
        u := q[0]
        q = q[1:]
        order = append(order, u)
        for _, v := range adj[u] {
            indegree[v]--
            if indegree[v] == 0 {
                q = append(q, v)
            }
        }
    }
    if len(order) != n {
        return nil // there is a cycle
    }
    return order
}

func main() {
    fmt.Println(topoSort(4, [][2]int{{0, 1}, {0, 2}, {1, 3}, {2, 3}}))
}
```

## Common mistakes

- Forgetting to mark nodes as visited, so the search loops forever on a cycle.
- Ranging over a `map[string][]string` graph and expecting the same visiting order every run: sort the keys if order matters.
- Using DFS when the question asks for the shortest path in an unweighted graph.

## Practice

1. Check whether a path exists between two nodes.
2. Return the actual shortest path with BFS by remembering each node's parent.
3. Count the connected groups in an undirected graph.
4. Find the fewest moves for a knight to reach a square on a chessboard.

## Interview questions

<details><summary>When would you use BFS instead of DFS?</summary>

BFS for the shortest path in an unweighted graph, or anything "closest first". DFS for exploring everything, detecting cycles, topological sort and backtracking; it also uses less memory on wide graphs.
</details>

```quiz-go
[
  {"q": "Which search finds the shortest path in an unweighted graph?", "options": ["DFS", "BFS", "Binary search"], "answer": 1, "why": "BFS explores in order of distance, so the first time it reaches a node is by a shortest path."},
  {"q": "How much memory does an adjacency matrix use for V nodes?", "options": ["O(V)", "O(V + E)", "O(V²)"], "answer": 2, "why": "It stores a true/false cell for every pair of nodes."},
  {"q": "What does Kahn's topological sort return if the graph has a cycle?", "options": ["Every node in any order", "Fewer than all nodes, which signals the cycle", "An infinite loop"], "answer": 1, "why": "Nodes on a cycle never reach in-degree 0, so they are never output."}
]
```
:::
