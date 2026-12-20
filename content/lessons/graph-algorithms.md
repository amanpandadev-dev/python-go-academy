The Graphs lesson covered BFS, DFS and topological sort. This lesson adds the algorithms for **weighted** shortest paths and for tracking **connected groups** quickly.

| Problem | Algorithm | Time |
| --- | --- | --- |
| Shortest path, unweighted | BFS | O(V + E) |
| Shortest path, non-negative weights | Dijkstra with a heap | O((V + E) log V) |
| Shortest path, negative weights allowed | Bellman-Ford | O(V × E) |
| Are two nodes connected? Merge groups | Union-find | almost O(1) per operation |
| Minimum spanning tree (cheapest network) | Kruskal (sort edges + union-find) | O(E log E) |

## Dijkstra's algorithm

Keep the best known distance to every node, and a priority queue of (distance, node). Repeatedly take the closest unfinished node and try to improve its neighbours through it. With non-negative weights, the first time a node leaves the queue its distance is final.

## Union-find (disjoint set union)

Each group has a representative ("root"). `find(x)` follows parent links to the root; `union(a, b)` joins two roots. Two tricks make it nearly O(1): **path compression** (point nodes straight at the root while finding) and **union by size** (attach the smaller tree under the larger).

::: python
## Dijkstra

```python
import heapq

def dijkstra(graph, src):                  # graph[u] = [(v, weight), ...]
    dist = {src: 0}
    pq = [(0, src)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist.get(u, float("inf")):
            continue                       # an outdated queue entry
        for v, w in graph[u]:
            nd = d + w
            if nd < dist.get(v, float("inf")):
                dist[v] = nd
                heapq.heappush(pq, (nd, v))
    return dist

roads = {"A": [("B", 4), ("C", 1)], "B": [("D", 1)], "C": [("B", 2), ("D", 5)], "D": []}
print(dijkstra(roads, "A"))                # {'A': 0, 'B': 3, 'C': 1, 'D': 4}
```

## Union-find and Kruskal's minimum spanning tree

```python
class DSU:
    def __init__(self, n):
        self.parent = list(range(n))
        self.size = [1] * n

    def find(self, x):
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]   # path compression
            x = self.parent[x]
        return x

    def union(self, a, b):
        ra, rb = self.find(a), self.find(b)
        if ra == rb:
            return False                                    # already connected
        if self.size[ra] < self.size[rb]:
            ra, rb = rb, ra
        self.parent[rb] = ra
        self.size[ra] += self.size[rb]
        return True

def kruskal(n, edges):                     # edges: (weight, u, v)
    dsu, total, used = DSU(n), 0, []
    for w, u, v in sorted(edges):
        if dsu.union(u, v):
            total += w
            used.append((u, v))
    return total, used

print(kruskal(4, [(1, 0, 1), (4, 0, 2), (3, 1, 2), (2, 1, 3), (5, 2, 3)]))   # (6, [(0, 1), (1, 3), (1, 2)])
```

```quiz-python
[
  {"q": "Why skip a popped entry when d > dist[u]?", "options": ["It is a stale, longer distance", "It is the source", "To avoid negative weights"], "answer": 0, "why": "A shorter distance was already found and pushed later."},
  {"q": "What does DSU.union return when both nodes are already in one group?", "options": ["True", "False", "None"], "answer": 1, "why": "In Kruskal that edge would create a cycle, so it is skipped."},
  {"q": "Which module provides the priority queue in Dijkstra?", "options": ["collections", "heapq", "queue only"], "answer": 1, "why": "heapq gives the smallest distance first."}
]
```
:::

::: go
## Dijkstra

```go
package main

import (
    "container/heap"
    "fmt"
)

type Edge struct {
    To     string
    Weight int
}

type item struct {
    node string
    dist int
}
type pq []item

func (p pq) Len() int            { return len(p) }
func (p pq) Less(i, j int) bool  { return p[i].dist < p[j].dist }
func (p pq) Swap(i, j int)       { p[i], p[j] = p[j], p[i] }
func (p *pq) Push(x any)         { *p = append(*p, x.(item)) }
func (p *pq) Pop() any           { old := *p; x := old[len(old)-1]; *p = old[:len(old)-1]; return x }

func dijkstra(graph map[string][]Edge, src string) map[string]int {
    dist := map[string]int{src: 0}
    h := &pq{{src, 0}}
    for h.Len() > 0 {
        cur := heap.Pop(h).(item)
        if d, ok := dist[cur.node]; ok && cur.dist > d {
            continue // stale entry
        }
        for _, e := range graph[cur.node] {
            nd := cur.dist + e.Weight
            if d, ok := dist[e.To]; !ok || nd < d {
                dist[e.To] = nd
                heap.Push(h, item{e.To, nd})
            }
        }
    }
    return dist
}

func main() {
    roads := map[string][]Edge{
        "A": {{"B", 4}, {"C", 1}},
        "B": {{"D", 1}},
        "C": {{"B", 2}, {"D", 5}},
    }
    fmt.Println(dijkstra(roads, "A"))
}
```

## Union-find and Kruskal's minimum spanning tree

```go
package main

import (
    "fmt"
    "sort"
)

type DSU struct{ parent, size []int }

func NewDSU(n int) *DSU {
    d := &DSU{make([]int, n), make([]int, n)}
    for i := range d.parent {
        d.parent[i], d.size[i] = i, 1
    }
    return d
}

func (d *DSU) Find(x int) int {
    for d.parent[x] != x {
        d.parent[x] = d.parent[d.parent[x]] // path compression
        x = d.parent[x]
    }
    return x
}

func (d *DSU) Union(a, b int) bool {
    ra, rb := d.Find(a), d.Find(b)
    if ra == rb {
        return false
    }
    if d.size[ra] < d.size[rb] {
        ra, rb = rb, ra
    }
    d.parent[rb] = ra
    d.size[ra] += d.size[rb]
    return true
}

func main() {
    edges := [][3]int{{1, 0, 1}, {4, 0, 2}, {3, 1, 2}, {2, 1, 3}, {5, 2, 3}} // weight, u, v
    sort.Slice(edges, func(i, j int) bool { return edges[i][0] < edges[j][0] })
    d, total := NewDSU(4), 0
    for _, e := range edges {
        if d.Union(e[1], e[2]) {
            total += e[0]
        }
    }
    fmt.Println("MST weight:", total) // 6
}
```

```quiz-go
[
  {"q": "Which package gives Dijkstra its priority queue in Go?", "options": ["container/list", "container/heap", "sort"], "answer": 1, "why": "container/heap keeps the smallest distance on top."},
  {"q": "What does path compression do?", "options": ["Shortens edges", "Points nodes closer to their root during Find", "Removes duplicate edges"], "answer": 1, "why": "Later Finds take fewer steps."},
  {"q": "Can Dijkstra handle negative edge weights?", "options": ["Yes", "No; use Bellman-Ford", "Only in Go"], "answer": 1, "why": "A finished node could later get a shorter path through a negative edge."}
]
```
:::

## Practice

1. Return the actual shortest path from Dijkstra by storing each node's previous node.
2. Count the number of connected groups with union-find.
3. Detect a cycle in an undirected graph with union-find.
4. Find the cheapest way to connect all cities (Kruskal) from a list of costs.

## Interview questions

<details><summary>Why does Dijkstra fail with negative weights?</summary>

It finalises the closest node first, assuming no later path can be shorter. A negative edge discovered later could make it shorter, breaking that assumption. Bellman-Ford relaxes every edge V - 1 times and handles negatives (and detects negative cycles).
</details>

<details><summary>What is the complexity of union-find with both optimisations?</summary>

O(α(n)) per operation, where α is the inverse Ackermann function, which is at most 4 for any realistic n: effectively constant.
</details>
