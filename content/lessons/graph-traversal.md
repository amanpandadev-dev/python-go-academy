A graph is a set of things and the connections between them: cities and roads, people and friendships, web pages and links. Two ways of walking through it, breadth-first and depth-first, solve a surprising share of interview problems, including many that never mention the word graph.

## The problem it solves

Trees have one path to every node. In a graph, there can be many paths, dead ends and circles. If you walk without a plan, you visit the same places again and again, possibly for ever. A traversal visits everything that can be reached exactly once.

**An analogy.** You explore a building with many rooms. With **depth-first search**, you go through a door, then through the next, as far as you can, and turn back only at a dead end. With **breadth-first search**, you first look into all rooms next to the entrance, then all rooms two doors away, and so on. In both cases you put a chalk mark on each door you have used. Without the chalk, you would walk in circles.

## How to spot it

- A **grid** with walls, land, water, or cells that spread
- "**Connected**", "groups", "can you get from A to B?"
- "**Fewest steps**", "shortest" with equal steps → BFS
- **States** and moves between them: a lock, a puzzle, words that differ in one letter

The last one is the hardest to see. A graph does not have to be given. If you can say *"from this situation I can get to these others"*, then you have one.

## Storing a graph

Usually you get a list of connections. Turn it into a table from each node to its neighbours, the **adjacency list**:

```python
from collections import defaultdict

roads = [("A", "B"), ("A", "C"), ("B", "D"), ("C", "D"), ("D", "E"), ("X", "Y")]
graph = defaultdict(list)
for a, b in roads:
    graph[a].append(b)
    graph[b].append(a)                        # leave this line out if connections go one way

print({k: v for k, v in graph.items()})
```

```text
{'A': ['B', 'C'], 'B': ['A', 'D'], 'C': ['A', 'D'], 'D': ['B', 'C', 'E'], 'E': ['D'], 'X': ['Y'], 'Y': ['X']}
```

Ask whether the graph is **directed** (one way) and whether it can have **circles**. For a grid you need no table: the neighbours of `(r, c)` are the four cells around it, which you compute when you need them.

## Template 1: depth-first search

Use it when you only need to **reach** everything, not in the fewest steps. A loop with a stack avoids Python's recursion limit:

```python
graph = {"A": ["B", "C"], "B": ["A", "D"], "C": ["A", "D"], "D": ["B", "C", "E"], "E": ["D"],
         "X": ["Y"], "Y": ["X"]}

def reachable(graph, start):
    seen, stack = {start}, [start]
    while stack:
        node = stack.pop()
        for nxt in graph[node]:
            if nxt not in seen:
                seen.add(nxt)                 # mark it now, not when it is popped
                stack.append(nxt)
    return seen

def groups(graph):                            # connected components
    left, out = set(graph), []
    while left:
        part = reachable(graph, min(left))
        out.append(sorted(part))
        left -= part
    return out

print(groups(graph))
```

```text
[['A', 'B', 'C', 'D', 'E'], ['X', 'Y']]
```

**Mark a node when you add it, not when you take it out.** Otherwise the same node can enter the stack or queue many times. The result may still be right, but it can become very slow, and with BFS on a large grid it can use up the memory.

The cost is O(nodes + connections), because each node is handled once and each connection is looked at once, or twice if it goes both ways.

## Template 2: breadth-first search

BFS visits nodes in the order of their distance. So the **first** time you reach a node, you have used the fewest steps. No other traversal gives you this for free.

```python
from collections import deque

def shortest_path(graph, start, goal):
    came_from, queue = {start: None}, deque([start])
    while queue:
        node = queue.popleft()
        if node == goal:
            path = []
            while node is not None:           # walk back to the start
                path.append(node)
                node = came_from[node]
            return path[::-1]
        for nxt in graph[node]:
            if nxt not in came_from:          # also serves as "seen"
                came_from[nxt] = node
                queue.append(nxt)
    return None

graph = {"A": ["B", "C"], "B": ["A", "D"], "C": ["A", "D"], "D": ["B", "C", "E"], "E": ["D"], "X": []}
print(shortest_path(graph, "A", "E"), shortest_path(graph, "A", "X"))
```

```text
['A', 'B', 'D', 'E'] None
```

`came_from` does two jobs. It marks visited nodes and lets you rebuild the path. If you need only the distance, store that instead.

BFS is right **only if every step costs the same**. If roads have lengths, the path with the fewest roads may be the longest in kilometres. Then you need Dijkstra, which is in the next lesson.

## Grids

Most graph questions in interviews are grids. Learn this shape by heart:

```python
from collections import deque

def fewest_steps(grid):                       # from top left to bottom right, "#" is a wall
    rows, cols = len(grid), len(grid[0])
    queue, seen = deque([(0, 0, 0)]), {(0, 0)}
    while queue:
        r, c, steps = queue.popleft()
        if (r, c) == (rows - 1, cols - 1):
            return steps
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nr, nc = r + dr, c + dc
            if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] != "#" and (nr, nc) not in seen:
                seen.add((nr, nc))
                queue.append((nr, nc, steps + 1))
    return -1

print(fewest_steps(["..#.",
                    "#...",
                    "..#."]))
```

```text
5
```

Check the borders **before** you read the cell. Python would accept `grid[-1]` without a complaint and give you the last row, which leads to a bug that is hard to find.

## Several starts at once

"How far is each cell from the *nearest* hospital?" Starting a BFS from every cell is slow. Put **all hospitals** into the queue at the beginning. The search then spreads from all of them at the same time, like several stones thrown into a pond:

```python
from collections import deque

def distance_to_nearest(grid):                # "H" marks a hospital
    dist = {(r, c): 0 for r, row in enumerate(grid) for c, v in enumerate(row) if v == "H"}
    queue = deque(dist)
    while queue:
        r, c = queue.popleft()
        for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= nr < len(grid) and 0 <= nc < len(grid[0]) and (nr, nc) not in dist:
                dist[nr, nc] = dist[r, c] + 1
                queue.append((nr, nc))
    return [[dist[r, c] for c in range(len(grid[0]))] for r in range(len(grid))]

for row in distance_to_nearest(["H...", "....", "...H"]):
    print(row)
```

```text
[0, 1, 2, 2]
[1, 2, 2, 1]
[2, 2, 1, 0]
```

One search instead of twelve. *Rotting oranges* is the same idea. A related trick is to **search backwards**: if many places lead to one goal, start at the goal.

## Hidden graphs

A lock has four wheels. Each move turns one wheel by one step. What is the smallest number of moves to open it, if some combinations block the lock? The nodes are the combinations, and each has eight neighbours:

```python
from collections import deque

def open_lock(goal, blocked):
    blocked = set(blocked)
    if "0000" in blocked:
        return -1
    seen, queue = {"0000"}, deque([("0000", 0)])
    while queue:
        code, moves = queue.popleft()
        if code == goal:
            return moves
        for i in range(4):
            for step in (1, -1):
                nxt = code[:i] + str((int(code[i]) + step) % 10) + code[i + 1:]
                if nxt not in seen and nxt not in blocked:
                    seen.add(nxt)
                    queue.append((nxt, moves + 1))
    return -1

print(open_lock("0202", ["0201", "0101", "0102", "1212", "2002"]), open_lock("0009", []))
```

```text
6 1
```

Only the function that lists the neighbours is new. Before you code such a problem, answer: *what is a state, what are its neighbours, and how many states are there?* Here there are 10,000, which is easy.

## BFS or DFS?

| You need | Use |
| --- | --- |
| Fewest steps | BFS |
| Is it reachable? How many groups? | Either |
| Something near the start | BFS |
| Finding a circle, ordering tasks | DFS, or counting requirements (next lesson) |
| All paths | DFS with backtracking |
| Little memory on a wide graph | DFS |

If you are unsure, start with BFS. It answers every question that DFS answers about reachability, and gives the distances as well.

## In the interview: how it sounds

The question is *Number of islands*.

**You:** "Do diagonal cells count as connected? And may I change the grid?" *The second question decides whether you need extra memory for marks.*

**You:** "I see the land cells as nodes and neighbours as connections. The number of islands is the number of connected groups. I scan the grid, and at each unvisited land cell I count one island and mark all of it with a search."

**You:** "Each cell is visited once by the scan and at most once by a search, so it is O(rows × columns)."

**Interviewer:** "Why a stack and not recursion?"

**You:** "One large island of a million cells could be a million calls deep, and Python stops at about a thousand."

**Interviewer:** "And if the land appears one cell at a time and I ask for the count after each?"

**You:** "Then searching again each time is too slow. I would use union-find: a new cell adds one island, and each connection to a different group takes one away."

## A real use

Web crawlers do a BFS over links, with a set of visited addresses. Social networks suggest friends of friends, which is BFS to depth two. Garbage collectors, including Python's cycle collector, walk through references to find what can still be reached. Package managers follow dependencies. In agent systems, a planner searches a graph of states, where each tool call leads to a new one. LangGraph, from earlier in this track, is a graph of steps in the same sense.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Marking when taking out, not when adding | Mark as soon as you add |
| `list.pop(0)` as a queue | `deque.popleft()` |
| BFS with different step costs | Dijkstra |
| Checking the cell before the borders | Borders first |
| Forgetting nodes without connections | Create all nodes first |

## Exercises

1. In a grid of 0s and 1s, return the size of the largest group of 1s.
2. Can the nodes of a graph be painted with two colours so that neighbours always differ?
3. A knight stands on an empty 8 × 8 board. What is the smallest number of moves from one cell to another?

<details><summary>Solution to exercise 1</summary>

```python
def largest_group(grid):
    cells = {(r, c) for r, row in enumerate(grid) for c, v in enumerate(row) if v}
    best = 0
    while cells:
        stack, size = [cells.pop()], 0
        while stack:
            r, c = stack.pop()
            size += 1
            for n in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                if n in cells:
                    cells.remove(n)
                    stack.append(n)
        best = max(best, size)
    return best

print(largest_group([[1, 1, 0], [0, 1, 0], [1, 0, 1]]))
```

A set of remaining cells replaces both the border check and the visited marks.
</details>

<details><summary>Solution to exercise 2</summary>

```python
def two_colours(graph):
    colour = {}
    for start in graph:
        if start in colour:
            continue
        colour[start], stack = 0, [start]
        while stack:
            node = stack.pop()
            for nxt in graph[node]:
                if nxt not in colour:
                    colour[nxt] = 1 - colour[node]
                    stack.append(nxt)
                elif colour[nxt] == colour[node]:
                    return False
    return True

print(two_colours({1: [2, 4], 2: [1, 3], 3: [2, 4], 4: [1, 3]}), two_colours({1: [2, 3], 2: [1, 3], 3: [1, 2]}))
```

Such a graph is called bipartite. A circle with an odd length makes it impossible.
</details>

<details><summary>Solution to exercise 3</summary>

```python
from collections import deque

def knight(start, goal):
    jumps = [(1, 2), (2, 1), (-1, 2), (-2, 1), (1, -2), (2, -1), (-1, -2), (-2, -1)]
    seen, queue = {start}, deque([(start, 0)])
    while queue:
        (r, c), moves = queue.popleft()
        if (r, c) == goal:
            return moves
        for dr, dc in jumps:
            n = (r + dr, c + dc)
            if 0 <= n[0] < 8 and 0 <= n[1] < 8 and n not in seen:
                seen.add(n)
                queue.append((n, moves + 1))

print(knight((0, 0), (7, 7)), knight((0, 0), (1, 1)))
```

</details>

## Problems to practise

```problems
graph-traversal
```

```questions
[B] What is the difference between BFS and DFS?
BFS uses a queue and visits nodes in the order of their distance from the start. DFS uses a stack or recursion and follows one path to its end before trying another. Both take O(nodes + connections).
[B] Why does BFS find the shortest path when all steps cost the same?
It finishes all nodes at distance d before any at distance d + 1. So the first time it reaches a node, no shorter way can exist.
[B] What are an adjacency list and an adjacency matrix?
A list stores the neighbours of each node and uses O(nodes + connections) memory. A matrix stores a yes or no for each pair, uses O(nodes²), and answers "are these two connected?" in O(1). Most real graphs have few connections, so the list is better.
[I] When should a node be marked as visited?
When it is added to the queue or stack. If you wait until it is taken out, it can be added many times, which costs time and memory.
[I] What is multi-source BFS?
You put all starting nodes into the queue at distance 0. The search then finds the distance to the nearest start for every node in a single pass.
[I] How do you detect a circle in an undirected and in a directed graph?
Undirected: a visited neighbour that is not the node you came from. Directed: a neighbour that is still on the current path, tracked with three states (new, in progress, done), or nodes that are left over in Kahn's algorithm.
[A] What is bidirectional BFS, and when does it help?
Search from the start and from the goal at once, always expanding the smaller side, until they meet. With b neighbours per node and distance d, it visits about 2 × b^(d/2) nodes instead of b^d. It needs a known goal and steps that can be reversed.
[A] How do you find shortest paths when connections cost only 0 or 1?
Use a deque: put a neighbour reached at cost 0 at the front and one at cost 1 at the back. The nodes still leave in the order of their distance, so it takes O(nodes + connections) without a heap. This is called 0-1 BFS.
```

```quiz
[
  {"q": "You need the fewest moves in a maze. Which search?", "options": ["DFS", "BFS", "Either"], "answer": 1, "why": "BFS reaches each cell first by a shortest way."},
  {"q": "When do you mark a node as visited?", "options": ["When you add it", "When you take it out", "At the end"], "answer": 0, "why": "Otherwise it can be added several times."},
  {"q": "Find the distance of every cell to the nearest exit. How?", "options": ["One BFS from each cell", "One BFS that starts at all exits", "DFS from the first exit"], "answer": 1, "why": "All exits spread together, so the first arrival comes from the nearest."}
]
```
