A graph is a set of **nodes** (vertices) joined by **edges**. Road maps, social networks, course prerequisites and web links are all graphs; trees and linked lists are special cases. If you can turn a problem into a graph, breadth-first and depth-first search can usually solve it. Run them step by step in **Playgrounds → Graph BFS and DFS**.

| Kind | Meaning | Example |
| --- | --- | --- |
| Undirected | Edges go both ways | Friendships |
| Directed | Edges have a direction | Prerequisites, follows |
| Weighted | Edges carry a cost | Road distances |
| DAG | Directed, no cycles | Task dependencies |

The usual way to store a graph is an **adjacency list**: each node maps to its neighbours. It uses O(V + E) memory. An **adjacency matrix** (a V × V grid) uses O(V²) but answers "is there an edge?" in O(1).

**BFS** explores in rings using a queue, and finds the shortest path (fewest edges) in an unweighted graph. **DFS** follows one path as deep as it can, then backtracks; it finds connected groups, cycles and topological orders. Both are O(V + E).

## The problem it solves

Cities and roads, people and friendships, services that call each other, tasks that depend on others: things with *connections* between them. In a tree, there is exactly one way to every point. In real life there are detours, circles and dead ends. This general shape is a **graph**.

**An analogy.** Look at the plan of an underground railway. The stations are the **nodes**, the tracks are the **edges**. The plan does not show how the stations really lie in the city, only what is connected with what. For the question "how do I get from here to there?", that is all you need.

Both basic questions, *can I get there?* and *what is the shortest way?*, are answered by the same simple procedure: a list of places still to visit, and a set of places already seen.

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

## One rule, two searches

```go
package main

import (
    "fmt"
    "slices"
)

var roads = map[string][]string{
    "A": {"B", "C"}, "B": {"D"}, "C": {"D", "E"}, "D": {"F"}, "E": {"F"},
}

func visit(start string, newest bool) (order []string) {
    todo, seen := []string{start}, map[string]bool{start: true}
    for len(todo) > 0 {
        i := 0
        if newest {
            i = len(todo) - 1
        }
        node := todo[i]
        todo = slices.Delete(todo, i, i+1)
        order = append(order, node)
        for _, n := range roads[node] {
            if !seen[n] {
                seen[n] = true // mark it when it is noted, not when it is visited
                todo = append(todo, n)
            }
        }
    }
    return order
}

func main() {
    fmt.Println("wide (BFS):", visit("A", false))
    fmt.Println("deep (DFS):", visit("A", true))
}
```

```text
wide (BFS): [A B C D E F]
deep (DFS): [A C E F D B]
```

Taking the *oldest* entry spreads like a wave in water: first everything at distance 1, then 2, then 3. Taking the *newest* follows one way to its end. The set `seen` is not an optimisation: without it, a circle keeps the program running forever.

## The way, not only the distance

Remember for each node where you came from, and go back along these notes at the end:

```go
package main

import (
    "fmt"
    "slices"
)

func route(g map[string][]string, start, goal string) []string {
    from, todo := map[string]string{start: ""}, []string{start}
    for len(todo) > 0 {
        node := todo[0]
        todo = todo[1:]
        if node == goal {
            var path []string
            for n := goal; n != ""; n = from[n] {
                path = append(path, n)
            }
            slices.Reverse(path)
            return path
        }
        for _, n := range g[node] {
            if _, ok := from[n]; !ok { // also serves as "seen"
                from[n] = node
                todo = append(todo, n)
            }
        }
    }
    return nil
}

func main() {
    g := map[string][]string{"Home": {"Park", "Shop"}, "Park": {"School"}, "Shop": {"Bank"}, "Bank": {"School"}, "School": {"Office"}}
    fmt.Println(route(g, "Home", "Office"))
    fmt.Println(route(g, "Office", "Home") == nil)
}
```

```text
[Home Park School Office]
true
```

There is no way back, since these are one-way streets. Such a graph is **directed**. For streets in both directions, enter each edge twice. Forgetting this is one of the most common mistakes.

## Finding a circle

Service A waits for B, B waits for C, and C waits for A: nothing starts. A depth-first search with three colours finds such circles. White means unknown, grey means "I am just on this way", black means finished. If you meet a *grey* node, you have walked in a circle:

```go
package main

import (
    "fmt"
    "maps"
    "slices"
)

func cycle(g map[string][]string) []string {
    state := map[string]int{} // 0 white, 1 grey, 2 black
    var path []string
    var walk func(string) []string
    walk = func(n string) []string {
        state[n] = 1
        path = append(path, n)
        for _, next := range g[n] {
            if state[next] == 1 {
                return append(slices.Clone(path[slices.Index(path, next):]), next)
            }
            if state[next] == 0 {
                if c := walk(next); c != nil {
                    return c
                }
            }
        }
        state[n] = 2
        path = path[:len(path)-1]
        return nil
    }
    for _, n := range slices.Sorted(maps.Keys(g)) {
        if state[n] == 0 {
            if c := walk(n); c != nil {
                return c
            }
        }
    }
    return nil
}

func main() {
    fmt.Println(cycle(map[string][]string{"api": {"db", "auth"}, "auth": {"mail"}, "mail": {"api"}}))
    fmt.Println(cycle(map[string][]string{"api": {"db", "cache"}, "cache": {"db"}}))
}
```

```text
[api auth mail api]
[]
```

In the second graph, `db` is reached twice, but on two different ways. That is no circle. With only two colours, you would raise a false alarm.

## Real-world use

Go refuses circular imports with exactly this method. Terraform builds a graph out of all your resources, sorts it, and creates everything at the same time that does not depend on each other. Deadlock detection in PostgreSQL looks for a circle among the transactions that wait for each other. And you, too, draw a graph when you sketch which service calls which. If there is a circle in it, a failure can come back to its origin.

## Common mistakes

- Forgetting to mark nodes as visited, so the search loops forever on a cycle.
- Ranging over a `map[string][]string` graph and expecting the same visiting order every run: sort the keys if order matters.
- Using DFS when the question asks for the shortest path in an unweighted graph.

## Exercises

1. Check whether a path exists between two nodes.
2. Return the actual shortest path with BFS by remembering each node's parent.
3. Count the connected groups in an undirected graph.
4. Find the fewest moves for a knight to reach a square on a chessboard.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

func reachable(g map[string][]string, start, goal string) bool {
    todo, seen := []string{start}, map[string]bool{start: true}
    for len(todo) > 0 {
        n := todo[len(todo)-1]
        todo = todo[:len(todo)-1]
        if n == goal {
            return true
        }
        for _, x := range g[n] {
            if !seen[x] {
                seen[x] = true
                todo = append(todo, x)
            }
        }
    }
    return false
}

func main() {
    g := map[string][]string{"A": {"B"}, "B": {"C"}, "C": {"A"}, "D": nil}
    fmt.Println(reachable(g, "A", "C"), reachable(g, "A", "D"))
}
```

```text
true false
```

</details>

<details><summary>Solution to exercise 2</summary>

The function `route` from the section "The way, not only the distance" is the solution. The map `from` records the way, and at the same time it replaces the set of visited nodes.

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

func groups(g map[int][]int) (count int) {
    seen := map[int]bool{}
    for start := range g {
        if seen[start] {
            continue
        }
        count++ // nobody has reached it: a new group
        seen[start] = true
        for todo := []int{start}; len(todo) > 0; {
            n := todo[0]
            todo = todo[1:]
            for _, x := range g[n] {
                if !seen[x] {
                    seen[x] = true
                    todo = append(todo, x)
                }
            }
        }
    }
    return count
}

func main() {
    fmt.Println(groups(map[int][]int{1: {2}, 2: {1}, 3: nil, 4: {5}, 5: {4}}))
}
```

```text
3
```

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import "fmt"

type Pos struct{ R, C int }

func knight(start, goal Pos) int {
    steps, todo := map[Pos]int{start: 0}, []Pos{start}
    for len(todo) > 0 {
        p := todo[0]
        todo = todo[1:]
        if p == goal {
            return steps[p]
        }
        for _, d := range []Pos{{1, 2}, {2, 1}, {-1, 2}, {-2, 1}, {1, -2}, {2, -1}, {-1, -2}, {-2, -1}} {
            q := Pos{p.R + d.R, p.C + d.C}
            if _, seen := steps[q]; !seen && q.R >= 0 && q.R < 8 && q.C >= 0 && q.C < 8 {
                steps[q] = steps[p] + 1
                todo = append(todo, q)
            }
        }
    }
    return -1
}

func main() { fmt.Println(knight(Pos{0, 0}, Pos{7, 7}), knight(Pos{0, 0}, Pos{1, 1})) }
```

```text
6 4
```

Nobody has drawn this graph. The neighbours are calculated when they are needed.

</details>

```questions
[B] What are nodes and edges?
Nodes are the things, edges are the connections between them.
[B] What is a directed graph?
One in which the edges have a direction, such as one-way streets or "depends on".
[I] Why does BFS find the way with the fewest steps?
It visits all nodes at distance 1 first, then those at distance 2, and so on. The first arrival is always on a shortest way.
[I] Why do you need three states to find a circle in a directed graph?
A node that is finished may be met again on another way without a circle. Only a node on the current path shows one.
[I] How do you store a graph in Go?
Usually as `map[K][]K` or, if the nodes are numbered, as `[][]int`. A matrix only pays off for small or very dense graphs.
[I] What is a topological order used for?
To put tasks in an order in which everything needed comes first: builds, migrations, starting services.
[I] When would you use BFS instead of DFS?
BFS for the shortest path in an unweighted graph, or anything "closest first". DFS for exploring everything, detecting cycles, topological sort and backtracking; it also uses less memory on wide graphs.
[A] What are the costs of BFS and DFS?
Both need O(V + E) time. In memory, BFS holds the widest level, and DFS the deepest path.
```

```quiz
[
  {"q": "Which search finds the shortest path in an unweighted graph?", "options": ["DFS", "BFS", "Binary search"], "answer": 1, "why": "BFS explores in order of distance, so the first time it reaches a node is by a shortest path."},
  {"q": "How much memory does an adjacency matrix use for V nodes?", "options": ["O(V)", "O(V + E)", "O(V²)"], "answer": 2, "why": "It stores a true/false cell for every pair of nodes."},
  {"q": "What does Kahn's topological sort return if the graph has a cycle?", "options": ["Every node in any order", "Fewer than all nodes, which signals the cycle", "An infinite loop"], "answer": 1, "why": "Nodes on a cycle never reach in-degree 0, so they are never output."}
]
```
