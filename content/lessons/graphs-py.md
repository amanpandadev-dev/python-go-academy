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

Cities and roads, people and friendships, web pages and links, tasks that depend on others: things with *connections* between them. In a tree, there is exactly one way from the top to every point. In real life, there are detours, circles and dead ends. This general shape is a **graph**.

**An analogy.** Look at the plan of an underground railway. The stations are the **nodes**, the tracks are the **edges**. The plan does not show how the stations really lie in the city, only what is connected with what. For the question "how do I get from here to there?", that is all you need.

Most tasks with graphs are one of two questions: *Can I get there at all?* And *what is the shortest way?* Both are answered by the same simple procedure, and you know its two ingredients already: a queue and a set.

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

## One rule, two searches

Keep a list of places that you still want to visit. Take one out, note its neighbours, and go on until the list is empty. Whether you take the *oldest* or the *newest* entry makes the whole difference:

```python
from collections import deque

roads = {"A": ["B", "C"], "B": ["D"], "C": ["D", "E"], "D": ["F"], "E": ["F"], "F": []}

def visit(start, newest):
    todo, seen, order = deque([start]), {start}, []
    while todo:
        node = todo.pop() if newest else todo.popleft()
        order.append(node)
        for n in roads[node]:
            if n not in seen:
                seen.add(n)                  # mark it when it is noted, not when it is visited
                todo.append(n)
    return " ".join(order)

print("wide (BFS):", visit("A", newest=False))
print("deep (DFS):", visit("A", newest=True))
```

```text
wide (BFS): A B C D E F
deep (DFS): A C E F D B
```

**BFS** spreads like a wave in water: first everything at distance 1, then 2, then 3. So it finds the way with the fewest steps. **DFS** follows one way to its end, and only then turns back. It needs less memory on wide graphs, and it is good for finding *whether* something is reachable.

The set `seen` is not an optimisation. Without it, the program walks in circles forever as soon as there is one.

## The way, not only the distance

Remember for each node where you came from. At the end, go back along these notes:

```python
from collections import deque

roads = {"Home": ["Park", "Shop"], "Park": ["School"], "Shop": ["Bank"],
         "Bank": ["School"], "School": ["Office"], "Office": []}

def route(graph, start, goal):
    came_from, todo = {start: None}, deque([start])
    while todo:
        node = todo.popleft()
        if node == goal:
            path = []
            while node is not None:
                path.append(node)
                node = came_from[node]
            return path[::-1]
        for n in graph[node]:
            if n not in came_from:           # also serves as "seen"
                came_from[n] = node
                todo.append(n)
    return None

print(route(roads, "Home", "Office"))
print(route(roads, "Office", "Home"))
```

```text
['Home', 'Park', 'School', 'Office']
None
```

There is no way back, because these roads are one-way streets. A graph of this kind is called **directed**. For streets in both directions, add each edge twice. Forgetting this is one of the most common mistakes.

## Building a graph from data

The data usually arrives as a list of pairs:

```python
from collections import defaultdict

pairs = [("Asha", "Ravi"), ("Ravi", "Meera"), ("Sam", "Joe")]
friends = defaultdict(set)
for a, b in pairs:
    friends[a].add(b)
    friends[b].add(a)                        # friendship goes both ways

def group(person):
    todo, seen = [person], {person}
    while todo:
        for f in friends[todo.pop()] - seen:
            seen.add(f)
            todo.append(f)
    return sorted(seen)

print(group("Asha"), group("Joe"))
```

```text
['Asha', 'Meera', 'Ravi'] ['Joe', 'Sam']
```

This representation is called an **adjacency list**, and it is the right one nearly always. The alternative is a table with a row and a column for each node. It needs n × n places, and for a million people with a hundred friends each, nearly all of them would be empty.

## When the steps cost different amounts

BFS counts *steps*. If one road takes five minutes and another fifty, the way with fewer steps is not always the faster one. For this there is **Dijkstra's algorithm**. It is BFS with a heap instead of a queue: always continue with the place that can be reached most cheaply so far. You will find it in the part about patterns.

## Real-world use: in which order?

A data pipeline has steps that need the results of others. You are looking for an order in which everything needed is ready. Python has this built in:

```python
from graphlib import TopologicalSorter, CycleError

needs = {"report": {"clean", "model"}, "model": {"features"}, "features": {"clean"}, "clean": {"load"}}
print(list(TopologicalSorter(needs).static_order()))

try:
    list(TopologicalSorter({"a": {"b"}, "b": {"a"}}).static_order())
except CycleError as e:
    print("circle:", e.args[1])
```

```text
['load', 'clean', 'features', 'model', 'report']
circle: ['a', 'b', 'a']
```

Build tools, package managers and the scheduler Airflow do exactly this. In LangGraph you describe an agent as a graph too, and there circles are even wanted: the agent calls a tool, looks at the result, and goes back.

## Common mistakes

- Forgetting to mark nodes as visited, so the search loops forever on a cycle.
- Using DFS when the question asks for the shortest path in an unweighted graph.
- Very deep recursive DFS exceeds Python's recursion limit. Switch to an explicit stack.

## Exercises

1. Check whether a path exists between two nodes.
2. Return the actual shortest path with BFS by remembering each node's parent.
3. Count the connected groups in an undirected graph.
4. Find the fewest moves for a knight to reach a square on a chessboard.

<details><summary>Solution to exercise 1</summary>

```python
def reachable(graph, start, goal):
    todo, seen = [start], {start}
    while todo:
        node = todo.pop()
        if node == goal:
            return True
        for n in graph.get(node, []):
            if n not in seen:
                seen.add(n)
                todo.append(n)
    return False

g = {"A": ["B"], "B": ["C"], "C": ["A"], "D": []}
print(reachable(g, "A", "C"), reachable(g, "A", "D"))
```

```text
True False
```

</details>

<details><summary>Solution to exercise 2</summary>

Use the function `route` from the section "The way, not only the distance". The heart of it is one dictionary: `came_from[neighbour] = node`. It records the way *and* replaces the set of visited nodes.

</details>

<details><summary>Solution to exercise 3</summary>

```python
def groups(graph):
    seen, count = set(), 0
    for start in graph:
        if start in seen:
            continue
        count += 1                            # a node nobody has reached: a new group
        todo = [start]
        seen.add(start)
        while todo:
            for n in graph[todo.pop()]:
                if n not in seen:
                    seen.add(n)
                    todo.append(n)
    return count

print(groups({1: [2], 2: [1], 3: [], 4: [5], 5: [4]}))
```

```text
3
```

</details>

<details><summary>Solution to exercise 4</summary>

```python
from collections import deque

def knight(start, goal, size=8):
    todo, seen = deque([(start, 0)]), {start}
    while todo:
        (r, c), steps = todo.popleft()
        if (r, c) == goal:
            return steps
        for dr, dc in [(1, 2), (2, 1), (-1, 2), (-2, 1), (1, -2), (2, -1), (-1, -2), (-2, -1)]:
            p = (r + dr, c + dc)
            if 0 <= p[0] < size and 0 <= p[1] < size and p not in seen:
                seen.add(p)
                todo.append((p, steps + 1))

print(knight((0, 0), (7, 7)), knight((0, 0), (1, 1)))
```

```text
6 4
```

Nobody has drawn this graph. The neighbours are *calculated* when they are needed. This works for many puzzles: a state is a node, a move is an edge.

</details>

```questions
[B] What are nodes and edges?
Nodes are the things, edges are the connections between them. For example, cities and roads.
[B] What is the difference between a directed and an undirected graph?
In a directed one, an edge goes only one way, such as following somebody. In an undirected one, it holds in both directions, such as a friendship.
[I] Why does BFS find the shortest way in steps?
It visits all nodes at distance 1 first, then those at distance 2, and so on. So the first time it reaches a node is on a shortest way.
[I] Why do you mark a node when adding it to the queue and not when taking it out?
Otherwise several neighbours can add the same node before it is visited, and it is processed more than once.
[I] Adjacency list or matrix?
The list needs memory only for existing edges and is right for most graphs. The matrix answers "is there an edge?" at once, and suits small or very dense graphs.
[I] What is a topological order?
An order of the nodes in which every edge points forward, for example tasks after everything they depend on. It exists only if there is no circle.
[I] When would you use BFS instead of DFS?
BFS for the shortest path in an unweighted graph, or anything "closest first". DFS for exploring everything, detecting cycles, topological sort and backtracking; it also uses less memory on wide graphs.
[A] What are the time and memory costs of BFS and DFS?
Both take O(V + E) time, since each node and each edge is looked at once. In memory, BFS holds the widest level and DFS the deepest path.
```

```quiz
[
  {"q": "Which search finds the shortest path in an unweighted graph?", "options": ["DFS", "BFS", "Binary search"], "answer": 1, "why": "BFS explores in order of distance, so the first time it reaches a node is by a shortest path."},
  {"q": "How much memory does an adjacency matrix use for V nodes?", "options": ["O(V)", "O(V + E)", "O(V²)"], "answer": 2, "why": "It stores a true/false cell for every pair of nodes."},
  {"q": "What does Kahn's topological sort return if the graph has a cycle?", "options": ["Every node in any order", "Fewer than all nodes, which signals the cycle", "An infinite loop"], "answer": 1, "why": "Nodes on a cycle never reach in-degree 0, so they are never output."}
]
```
