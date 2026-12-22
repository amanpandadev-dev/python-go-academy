Some graph questions need more than a walk. In which order can tasks be done? Which things belong together while connections keep arriving? What is the cheapest route when roads have different lengths? Three algorithms answer these: **topological sort**, **union-find** and **Dijkstra**.

## The problem it solves

BFS and DFS treat all connections alike and look at a finished graph. Real situations add something: a **direction** ("this must come before that"), **time** (new connections arrive), or a **weight** (cost, distance, delay). Each addition has its own tool.

**Three pictures.** Topological sort is getting dressed: socks before shoes, shirt before jacket, and socks or shirt first does not matter. Union-find is a set of clubs that merge: to see whether two people are in the same club, ask each for the name of their president. Dijkstra is water spreading through pipes of different lengths: it arrives at the nearest place first.

## How to spot it

| Clue | Tool |
| --- | --- |
| "Before", "requires", "depends on", build order | Topological sort |
| "Connected?", with connections that arrive over time | Union-find |
| Groups that merge, or a connection that makes a circle | Union-find |
| Cheapest or fastest, with different non-negative costs | Dijkstra |
| At most k steps, or negative costs | Bellman-Ford |
| Connect everything as cheaply as possible | Minimum spanning tree |

## Topological sort

Count for each task how many requirements are still open. Tasks with zero can start. Finishing one lowers the count of those that depend on it.

```python
from collections import deque

def build_order(needs):                       # task -> tasks that must come first
    open_count = {task: len(before) for task, before in needs.items()}
    unlocks = {task: [] for task in needs}
    for task, before in needs.items():
        for b in before:
            unlocks[b].append(task)
    ready, order = deque(t for t in needs if open_count[t] == 0), []
    while ready:
        task = ready.popleft()
        order.append(task)
        for nxt in unlocks[task]:
            open_count[nxt] -= 1
            if open_count[nxt] == 0:
                ready.append(nxt)
    return order if len(order) == len(needs) else None      # None: there is a circle

print(build_order({"test": ["build"], "deploy": ["test", "docs"], "build": [], "docs": []}))
print(build_order({"a": ["b"], "b": ["a"]}))
```

```text
['build', 'docs', 'test', 'deploy']
None
```

This is **Kahn's algorithm**, in O(tasks + requirements). It detects circles at no extra cost: tasks in a circle never reach zero, so the order is too short.

Several orders can be valid. If you need the first in alphabetical order, replace the queue with a heap. If you want to know how long everything takes when independent tasks run at the same time, process the queue in rounds, as in level-order traversal. The number of rounds is the answer.

## Union-find

Every element points to a parent, and the top of each chain is the group's representative. Two elements are connected if they have the same representative. Two small improvements make it almost constant in time:

```python
class UnionFind:
    def __init__(self, items):
        self.parent = {x: x for x in items}
        self.size = {x: 1 for x in items}
        self.groups = len(self.parent)

    def find(self, x):
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]     # skip a level: the chain gets shorter
            x = self.parent[x]
        return x

    def union(self, a, b):
        a, b = self.find(a), self.find(b)
        if a == b:
            return False                      # already together: this connection makes a circle
        if self.size[a] < self.size[b]:
            a, b = b, a
        self.parent[b] = a                    # the smaller group joins the larger one
        self.size[a] += self.size[b]
        self.groups -= 1
        return True

uf = UnionFind("ABCDE")
for a, b in ["AB", "CD", "BC", "AD"]:
    print(a, b, "joined" if uf.union(a, b) else "makes a circle", "- groups:", uf.groups)
print(uf.find("A") == uf.find("D"), uf.find("A") == uf.find("E"))
```

```text
A B joined - groups: 4
C D joined - groups: 3
B C joined - groups: 2
A D makes a circle - groups: 2
True False
```

`union` returning `False` is more useful than it looks. It answers "which connection is redundant?", and it is the main part of Kruskal's algorithm below.

**Union-find or BFS?** For one question about a finished graph, BFS is simpler. When connections arrive one by one and questions come in between, BFS would start again each time, and union-find just continues. Its limit is that you cannot remove connections.

## Dijkstra's algorithm

A heap holds the places we have heard of, each with the cost of the best known way. Take the cheapest one out. Its cost is now **final**. Then look at where you can go from there.

```python
import heapq

def cheapest(graph, start, goal):
    heap, done = [(0, start, [start])], set()
    while heap:
        cost, node, path = heapq.heappop(heap)
        if node in done:
            continue                          # we already found a cheaper way
        done.add(node)
        print(f"final: {node} costs {cost}")
        if node == goal:
            return cost, path
        for nxt, price in graph[node].items():
            if nxt not in done:
                heapq.heappush(heap, (cost + price, nxt, path + [nxt]))
    return None

graph = {"A": {"B": 4, "C": 1}, "B": {"D": 1}, "C": {"B": 2, "D": 5}, "D": {}}
print(cheapest(graph, "A", "D"))
```

```text
final: A costs 0
final: C costs 1
final: B costs 3
final: D costs 4
(4, ['A', 'C', 'B', 'D'])
```

The direct way A → B costs 4, but A → C → B costs only 3. When the entry with 4 leaves the heap later, B is already done and is skipped.

**Why is the cost final when a node is taken out?** Every other entry in the heap costs at least as much. Any other way to this node would have to go through one of them and could only add more. This argument breaks if costs can be **negative**, because then a longer detour might become cheaper. Say this limit aloud whenever you use the algorithm.

With e connections, the cost is O(e log e). Storing the path in each entry is easy to read but copies lists. In real code, store `came_from` and rebuild the path at the end.

"Cost" does not have to be a distance. Take the *largest* step on the way instead of the sum, and you find the route with the gentlest climb. Take probabilities and multiply them, always choosing the highest, and you find the most reliable connection. The algorithm works as long as extending a path can never make it better.

## At most k steps: Bellman-Ford

"The cheapest flight with at most k stops" breaks Dijkstra, because a more expensive way with fewer stops may be the one you need. Bellman-Ford works in rounds. After round i, you know the best cost with at most i flights:

```python
def cheapest_flight(flights, start, goal, stops):
    inf = float("inf")
    cost = {start: 0}
    for _ in range(stops + 1):                # k stops mean k + 1 flights
        nxt = dict(cost)                      # a copy, so each round adds only one flight
        for a, b, price in flights:
            if cost.get(a, inf) + price < nxt.get(b, inf):
                nxt[b] = cost[a] + price
        cost = nxt
    return cost.get(goal, -1)

flights = [("A", "B", 100), ("B", "C", 100), ("C", "D", 100), ("A", "D", 500), ("B", "D", 350)]
print([cheapest_flight(flights, "A", "D", k) for k in (0, 1, 2)])
```

```text
[500, 450, 300]
```

Without the copy, a round could chain several flights together, and the limit would mean nothing. Bellman-Ford also handles negative costs. If a further round after n − 1 rounds still improves something, there is a circle with a negative total.

## Minimum spanning tree

Connect all villages with cable as cheaply as possible. **Kruskal's algorithm** is greedy: sort all possible connections by price and take each one unless it makes a circle. Union-find gives the answer to that:

```python
def connect_all(places, options):             # options: (price, a, b)
    parent = {p: p for p in places}

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    total, used = 0, []
    for price, a, b in sorted(options):
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[ra] = rb
            total += price
            used.append(a + b)
    return (total, used) if len(used) == len(places) - 1 else None

print(connect_all("ABCD", [(1, "A", "B"), (4, "A", "C"), (3, "B", "C"), (2, "C", "D"), (5, "B", "D")]))
```

```text
(6, ['AB', 'CD', 'BC'])
```

A minimum spanning tree gives the lowest **total** cost. It does not give the shortest way between two particular places. People often mix these up.

## In the interview: how it sounds

The question is *Course schedule*.

**You:** "The pair [a, b] means b comes before a. So there is an arrow from b to a. The question is whether this directed graph has a circle."

**You:** "I count the open requirements of each course. Those with none can be taken now. Taking one lowers the counts of the courses after it. If I can take all, there is no circle."

**Interviewer:** "Why can you be sure that there is a circle if some are left?"

**You:** "Each course that is left still has an open requirement among those that are left. If I follow requirements backwards, I can always go on, but there are only finitely many courses. So at some point I return to one that I have seen."

**Interviewer:** "What would you change to find the number of semesters if there is no limit per semester?"

**You:** "I process the queue in rounds. All courses that are ready now form one semester, and the number of rounds is the answer."

Drawing the arrow in the right direction is half of the solution. Say it aloud, write one example, and check it.

## A real use

`make`, npm, pip, Airflow and dbt all sort tasks topologically before they start, and they report a circle as an error. Spreadsheets do the same for formulas. Dijkstra and its faster relative **A\***, which adds an estimate of the remaining distance, run in map apps and games. Internet routers use Dijkstra in the OSPF protocol. Union-find groups duplicate customer records ("same phone" and "same email" both join two records) and finds connected regions in images. In deep learning, automatic differentiation goes through the operations of a network in reverse topological order. You will build that yourself in the deep learning part.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| The arrow points the wrong way | Write one example pair and say it aloud |
| Dijkstra with negative costs | Bellman-Ford |
| Marking as done when pushing in Dijkstra | Mark it when it is taken out |
| Using a spanning tree for shortest ways | Dijkstra |
| No path shortening in union-find | Chains can become O(n) long |

## Exercises

1. Tasks have durations and requirements, and independent ones run in parallel. When is everything finished?
2. Customer records share phones or emails. Join all records that belong together.
3. In the union-find class, why does the smaller group join the larger one?

<details><summary>Solution to exercise 1</summary>

```python
from functools import lru_cache

def finish(duration, needs):
    @lru_cache(None)
    def done(task):
        return duration[task] + max((done(b) for b in needs.get(task, ())), default=0)
    return max(done(t) for t in duration)

print(finish({"build": 3, "docs": 5, "test": 4, "deploy": 1},
             {"test": ("build",), "deploy": ("test", "docs")}))
```

Each task starts when the last of its requirements is finished. This is the critical path of a project plan. It assumes that there is no circle.
</details>

<details><summary>Solution to exercise 2</summary>

```python
def merge_records(records):                   # id -> set of phones and emails
    parent = {r: r for r in records}

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    owner = {}
    for r, contacts in records.items():
        for c in contacts:
            if c in owner:
                parent[find(r)] = find(owner[c])
            owner[c] = r
    groups = {}
    for r in records:
        groups.setdefault(find(r), []).append(r)
    return sorted(groups.values())

print(merge_records({1: {"98", "a@x"}, 2: {"77"}, 3: {"a@x", "55"}, 4: {"55"}}))
```

</details>

<details><summary>Solution to exercise 3</summary>

An element gets one step further from the top only when its group joins a group that is at least as large. Then its own group at least doubles. That can happen at most log₂ n times, so no chain is longer than log₂ n.
</details>

## Problems to practise

```problems
graph-algorithms
```

```questions
[B] What is a topological order?
An order of the nodes of a directed graph in which each node comes after everything it depends on. It exists exactly when the graph has no circle.
[B] What does union-find do?
It keeps elements in separate groups. find returns a group's representative and union joins two groups. Both are nearly constant in time with path shortening and union by size.
[B] What does Dijkstra's algorithm compute, and what does it need?
The lowest cost from one start to all other nodes. All costs must be zero or more.
[I] Why does Dijkstra fail with negative costs?
It treats the cost of a node as final when the node is taken out, since other ways could only add more. A negative connection could still make a detour cheaper.
[I] How does Kahn's algorithm detect a circle?
Nodes in a circle always have an open requirement, so they never enter the queue. If fewer nodes come out than exist, there is a circle.
[I] When do you prefer union-find to BFS?
When connections are added over time and you ask about connectivity in between, or when you must find connections that create a circle. For a single question on a fixed graph, BFS is enough.
[A] How does A* differ from Dijkstra?
It orders the heap by the cost so far plus an estimate of the rest. If the estimate is never too high, the result is still optimal. A good one, such as the straight-line distance, leads to far fewer visited nodes. With an estimate of zero it is Dijkstra.
[A] What do you use for shortest paths between all pairs?
Floyd-Warshall takes O(n³), is three short loops, and allows negative costs but no negative circles. For sparse graphs with non-negative costs, running Dijkstra from each node takes O(n × e log n) and is faster. With negative costs, Johnson's algorithm first changes the weights so that Dijkstra can be used.
```

```quiz
[
  {"q": "Roads have different lengths and you want the shortest route. What fits?", "options": ["BFS", "Dijkstra", "Topological sort"], "answer": 1, "why": "BFS counts roads, not kilometres."},
  {"q": "union(a, b) returns False. What does that mean?", "options": ["An error", "They were already in the same group", "They cannot be joined"], "answer": 1, "why": "So the connection a–b would make a circle."},
  {"q": "Kahn's algorithm returns 7 of 9 tasks. Why?", "options": ["Two tasks have no requirements", "There is a circle", "The queue was too small"], "answer": 1, "why": "Tasks in or behind a circle never become ready."}
]
```
