The Graphs lesson covered BFS, DFS and topological sort. This lesson adds the algorithms for **weighted** shortest paths and for tracking **connected groups** quickly.

| Problem | Algorithm | Time |
| --- | --- | --- |
| Shortest path, unweighted | BFS | O(V + E) |
| Shortest path, non-negative weights | Dijkstra with a heap | O((V + E) log V) |
| Shortest path, negative weights allowed | Bellman-Ford | O(V × E) |
| Are two nodes connected? Merge groups | Union-find | almost O(1) per operation |
| Minimum spanning tree (cheapest network) | Kruskal (sort edges + union-find) | O(E log E) |

## The problem it solves

A search in steps finds the way with the *fewest* stations. But one road takes five minutes and another fifty. As soon as the edges have different **weights**, such as time, money or distance, you need more than a simple wave. And there is a second question that comes up all the time: *do these two belong to the same group?* For that, there is a tiny structure with a surprising speed.

**An analogy.** Pour water into a system of pipes of different lengths. The water does not first reach what has the fewest pipes in between, but what is *nearest*. If you note the time at which each junction gets wet, you have the shortest distance to all of them. **Dijkstra's algorithm** is this water. The priority queue always says: "Where does the water arrive next?"

## Dijkstra's algorithm

Keep the best known distance to every node, and a priority queue of (distance, node). Repeatedly take the closest unfinished node and try to improve its neighbours through it. With non-negative weights, the first time a node leaves the queue its distance is final.

## Union-find (disjoint set union)

Each group has a representative ("root"). `find(x)` follows parent links to the root; `union(a, b)` joins two roots. Two tricks make it nearly O(1): **path compression** (point nodes straight at the root while finding) and **union by size** (attach the smaller tree under the larger).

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

## Watch the water

```go
package main

import (
    "container/heap"
    "fmt"
)

type edge struct {
    to   string
    cost int
}

type state struct {
    node string
    cost int
}
type pq []state

func (p pq) Len() int           { return len(p) }
func (p pq) Less(i, j int) bool { return p[i].cost < p[j].cost }
func (p pq) Swap(i, j int)      { p[i], p[j] = p[j], p[i] }
func (p *pq) Push(x any)        { *p = append(*p, x.(state)) }
func (p *pq) Pop() any          { o := *p; x := o[len(o)-1]; *p = o[:len(o)-1]; return x }

func main() {
    g := map[string][]edge{"A": {{"B", 10}, {"C", 3}}, "C": {{"B", 4}, {"D", 8}}, "B": {{"D", 2}}}
    done := map[string]bool{}
    h := &pq{{"A", 0}}
    for h.Len() > 0 {
        s := heap.Pop(h).(state)
        if done[s.node] {
            fmt.Printf("%s at %d: too late, already reached\n", s.node, s.cost)
            continue
        }
        done[s.node] = true
        fmt.Printf("%s at %d\n", s.node, s.cost)
        for _, e := range g[s.node] {
            if !done[e.to] {
                heap.Push(h, state{e.to, s.cost + e.cost})
            }
        }
    }
}
```

```text
A at 0
C at 3
B at 7
D at 9
B at 10: too late, already reached
D at 11: too late, already reached
```

The direct way from A to B costs 10, the detour through C only 7. When a node is taken out of the queue for the first time, its value is final: every other way would have to go through something that is already further away. This is exactly why there must be no *negative* costs. A later edge with -5 would overturn a decision that was already made.

## Union-find: who belongs to whom?

Imagine clubs. Each member knows one person "above", and at the top is the chairperson. Two people are in the same club if they have the same chairperson. If two clubs merge, *one* chairperson gets a new boss:

```go
package main

import "fmt"

type Groups struct{ above, size []int }

func NewGroups(n int) *Groups {
    g := &Groups{make([]int, n), make([]int, n)}
    for i := range n {
        g.above[i], g.size[i] = i, 1
    }
    return g
}

func (g *Groups) Find(x int) int {
    for g.above[x] != x {
        g.above[x] = g.above[g.above[x]] // shorten the way for next time
        x = g.above[x]
    }
    return x
}

func (g *Groups) Join(a, b int) bool {
    a, b = g.Find(a), g.Find(b)
    if a == b {
        return false // they were together already
    }
    if g.size[a] < g.size[b] {
        a, b = b, a
    }
    g.above[b] = a // the smaller joins the larger
    g.size[a] += g.size[b]
    return true
}

func main() {
    g := NewGroups(6)
    fmt.Println(g.Join(0, 1), g.Join(2, 3), g.Join(1, 3), g.Join(0, 2))
    fmt.Println(g.Find(0) == g.Find(3), g.Find(0) == g.Find(4), "size", g.size[g.Find(0)])
}
```

```text
true true true false
true false size 4
```

The last `Join` returns `false`: the two were already connected, so this edge closes a circle. With both tricks, each operation is practically O(1).

## Which one when?

| Question | Take |
| --- | --- |
| Fewest steps | BFS |
| Cheapest way, no negative costs | Dijkstra |
| Negative costs | Bellman-Ford |
| Between all pairs, few nodes | Floyd-Warshall |
| Do they belong together, and new connections keep coming | Union-find |
| Connect everything as cheaply as possible | Kruskal |

## Real-world use: merging customers

One customer has registered three times: once with a mail address, once with a phone number, and once with both. Which accounts are the same person? Each common detail is a connection. Union-find sorts it out in one pass:

```go
package main

import (
    "fmt"
    "maps"
    "slices"
)

type Account struct {
    ID          int
    Mail, Phone string
}

func main() {
    accounts := []Account{{0, "asha@x.in", ""}, {1, "", "98765"}, {2, "ravi@x.in", "11111"}, {3, "asha@x.in", "98765"}}
    above := []int{0, 1, 2, 3}
    var find func(int) int
    find = func(x int) int {
        if above[x] != x {
            above[x] = find(above[x])
        }
        return above[x]
    }
    first := map[string]int{} // who had this detail first?
    for i, a := range accounts {
        for _, d := range []string{a.Mail, a.Phone} {
            if d == "" {
                continue
            }
            if j, ok := first[d]; ok {
                above[find(i)] = find(j)
            } else {
                first[d] = i
            }
        }
    }
    people := map[int][]int{}
    for i := range accounts {
        people[find(i)] = append(people[find(i)], accounts[i].ID)
    }
    fmt.Println(len(people), "people:", slices.SortedFunc(maps.Values(people), slices.Compare))
}
```

```text
2 people: [[0 1 3] [2]]
```

Accounts 0 and 1 have nothing in common. Only account 3 connects them. In real life, be careful with such automatic conclusions: a family can share a phone number.

## Exercises

1. Return the actual shortest path from Dijkstra by storing each node's previous node.
2. Count the number of connected groups with union-find.
3. Detect a cycle in an undirected graph with union-find.
4. Find the cheapest way to connect all cities (Kruskal) from a list of costs.

<details><summary>Solution to exercise 1</summary>

```go
package main

import (
    "fmt"
    "math"
    "slices"
)

type Edge struct {
    To   string
    Cost int
}

func route(g map[string][]Edge, src, goal string) ([]string, int) {
    dist, prev, done := map[string]int{src: 0}, map[string]string{}, map[string]bool{}
    for {
        cur, best := "", math.MaxInt // simple search instead of a heap: fine for small graphs
        for n, d := range dist {
            if !done[n] && d < best {
                cur, best = n, d
            }
        }
        if cur == "" {
            return nil, 0
        }
        if cur == goal {
            path := []string{goal}
            for n := goal; n != src; n = prev[n] {
                path = append(path, prev[n])
            }
            slices.Reverse(path)
            return path, best
        }
        done[cur] = true
        for _, e := range g[cur] {
            if d, ok := dist[e.To]; !ok || best+e.Cost < d {
                dist[e.To], prev[e.To] = best+e.Cost, cur
            }
        }
    }
}

func main() {
    fmt.Println(route(map[string][]Edge{"A": {{"B", 10}, {"C", 3}}, "C": {{"B", 4}}, "B": {{"D", 2}}}, "A", "D"))
}
```

```text
[A C B D] 9
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import "fmt"

func groups(n int, edges [][2]int) int {
    above := make([]int, n)
    for i := range above {
        above[i] = i
    }
    find := func(x int) int {
        for above[x] != x {
            above[x] = above[above[x]]
            x = above[x]
        }
        return x
    }
    for _, e := range edges {
        if a, b := find(e[0]), find(e[1]); a != b {
            above[a] = b
            n-- // two groups became one
        }
    }
    return n
}

func main() { fmt.Println(groups(5, [][2]int{{0, 1}, {1, 2}, {3, 4}})) }
```

```text
2
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

func hasCycle(n int, edges [][2]int) bool {
    above := make([]int, n)
    for i := range above {
        above[i] = i
    }
    var find func(int) int
    find = func(x int) int {
        if above[x] != x {
            above[x] = find(above[x])
        }
        return above[x]
    }
    for _, e := range edges {
        a, b := find(e[0]), find(e[1])
        if a == b {
            return true // both were connected already
        }
        above[a] = b
    }
    return false
}

func main() {
    fmt.Println(hasCycle(3, [][2]int{{0, 1}, {1, 2}}), hasCycle(3, [][2]int{{0, 1}, {1, 2}, {2, 0}}))
}
```

```text
false true
```

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import (
    "cmp"
    "fmt"
    "slices"
)

type Road struct{ Cost, A, B int }

func connect(n int, roads []Road) (total int, used []Road) {
    slices.SortFunc(roads, func(x, y Road) int { return cmp.Compare(x.Cost, y.Cost) })
    above := make([]int, n)
    for i := range above {
        above[i] = i
    }
    find := func(x int) int {
        for above[x] != x {
            x = above[x]
        }
        return x
    }
    for _, r := range roads {
        if a, b := find(r.A), find(r.B); a != b {
            above[a] = b
            total += r.Cost
            used = append(used, r)
        }
    }
    return total, used
}

func main() {
    fmt.Println(connect(4, []Road{{1, 0, 1}, {4, 0, 2}, {2, 1, 2}, {7, 2, 3}, {3, 1, 3}}))
}
```

```text
6 [{1 0 1} {2 1 2} {3 1 3}]
```

Take the cheapest road first, and leave out every road that connects what is already connected.

</details>

```questions
[B] What is a weighted graph?
One in which each edge has a cost, for example a distance, a time or a price.
[B] What does Dijkstra's algorithm calculate?
The cheapest way from one node to all others, provided that no cost is negative.
[I] Why does Dijkstra use a priority queue?
It always needs the unfinished node with the smallest distance. A heap provides it in O(log n).
[I] What do find and union do?
`find` returns the representative of a group, `union` joins two groups. Two elements belong together if they have the same representative.
[I] How does union-find detect a circle in an undirected graph?
If an edge connects two nodes that already have the same representative, it closes a circle.
[I] What is a minimum spanning tree?
The cheapest set of edges that connects all nodes. It has n-1 edges and no circle.
[I] Why does Dijkstra fail with negative weights?
It finalises the closest node first, assuming no later path can be shorter. A negative edge discovered later could make it shorter, breaking that assumption. Bellman-Ford relaxes every edge V - 1 times and handles negatives (and detects negative cycles).
[I] What is the complexity of union-find with both optimisations?
O(α(n)) per operation, where α is the inverse Ackermann function, which is at most 4 for any realistic n: effectively constant.
[A] What does A* do better than Dijkstra?
It adds an estimate of the remaining distance and so searches in the direction of the goal. The result stays correct if the estimate is never too high.
```

```quiz
[
  {"q": "Which package gives Dijkstra its priority queue in Go?", "options": ["container/list", "container/heap", "sort"], "answer": 1, "why": "container/heap keeps the smallest distance on top."},
  {"q": "What does path compression do?", "options": ["Shortens edges", "Points nodes closer to their root during Find", "Removes duplicate edges"], "answer": 1, "why": "Later Finds take fewer steps."},
  {"q": "Can Dijkstra handle negative edge weights?", "options": ["Yes", "No; use Bellman-Ford", "Only in Go"], "answer": 1, "why": "A finished node could later get a shorter path through a negative edge."}
]
```
