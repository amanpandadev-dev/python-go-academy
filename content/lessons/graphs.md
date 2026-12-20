A graph is a set of **nodes** (also called vertices) joined by **edges**. Road maps, social networks, course prerequisites and web links are all graphs. Trees and linked lists are special kinds of graph. If you can turn a problem into a graph, breadth-first and depth-first search can usually solve it.

Run BFS and DFS step by step in **Playgrounds → Graph BFS and DFS**.

## Kinds of graphs

| Kind | Meaning | Example |
| --- | --- | --- |
| Undirected | Edges go both ways | Friendships |
| Directed | Edges have a direction | Follows on social media, prerequisites |
| Weighted | Edges carry a cost | Road distances |
| Cyclic / acyclic | Has loops or not | A DAG (directed acyclic graph) of tasks |

## Storing a graph

The **adjacency list** maps each node to its neighbours. It is the usual choice. An **adjacency matrix** (an n × n grid of true/false) suits small, dense graphs.

```python
from collections import defaultdict

edges = [("A", "B"), ("A", "C"), ("B", "D"), ("C", "D"), ("D", "E")]
graph = defaultdict(list)
for u, v in edges:
    graph[u].append(v)
    graph[v].append(u)        # leave this out for a directed graph
print(dict(graph))
```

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

| | Adjacency list | Adjacency matrix |
| --- | --- | --- |
| Memory | O(V + E) | O(V²) |
| Is there an edge u–v? | O(degree of u) | O(1) |
| List u's neighbours | O(degree of u) | O(V) |

## Breadth-first search (BFS)

BFS explores in rings: first the start node's neighbours, then their neighbours, and so on, using a **queue**. In an unweighted graph it finds the **shortest path** (fewest edges).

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

## Depth-first search (DFS)

DFS follows one path as far as it can, then backtracks. Recursion (or an explicit **stack**) does the backtracking. It is used for finding connected groups, detecting cycles and topological sorting.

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

Both BFS and DFS visit each node and edge once: **O(V + E)** time.

## Grids are graphs

Many puzzles give you a grid. Each cell is a node, and its neighbours are up, down, left and right. Counting islands of `1`s is DFS on a grid:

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

## Topological sort: ordering tasks

In a directed acyclic graph, a topological order puts every task after the tasks it depends on, such as courses after their prerequisites. Kahn's algorithm repeatedly takes a node with no remaining prerequisites.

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

Weighted shortest paths (Dijkstra) and more graph algorithms come in Part 4.

## Common mistakes

- Forgetting to mark nodes as visited, so the search loops forever on a cycle.
- In BFS, marking a node when you **take** it from the queue instead of when you **add** it, so it gets added many times.
- Using DFS when the question asks for the shortest path in an unweighted graph. Use BFS.
- **Python:** very deep recursive DFS can exceed the recursion limit. Switch to an explicit stack.

## Practice

1. Check whether a path exists between two nodes.
2. Return the actual shortest path (not just its length) with BFS by remembering each node's parent.
3. Count the connected groups in an undirected graph.
4. Detect a cycle in a directed graph.
5. Find the shortest number of moves for a knight to reach a square on a chessboard.

## Interview questions

<details><summary>When would you use BFS instead of DFS?</summary>

BFS for the shortest path in an unweighted graph, or anything "closest first" such as levels in a tree. DFS for exploring everything, detecting cycles, topological sort and backtracking problems; it also uses less memory on wide graphs.
</details>

<details><summary>What is the time complexity of BFS and DFS?</summary>

O(V + E) with an adjacency list: each node is visited once and each edge is examined once (twice for undirected graphs). With an adjacency matrix it is O(V²).
</details>

```quiz
[
  {"q": "Which search finds the shortest path in an unweighted graph?", "options": ["DFS", "BFS", "Binary search"], "answer": 1, "why": "BFS explores in order of distance, so the first time it reaches a node is by a shortest path."},
  {"q": "How much memory does an adjacency matrix use for V nodes?", "options": ["O(V)", "O(V + E)", "O(V²)"], "answer": 2, "why": "It stores a true/false cell for every pair of nodes."},
  {"q": "What does Kahn's topological sort return if the graph has a cycle?", "options": ["Every node in any order", "Fewer than all nodes, which signals the cycle", "An infinite loop"], "answer": 1, "why": "Nodes on a cycle never reach in-degree 0, so they are never output."}
]
```
