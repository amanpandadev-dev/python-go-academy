In the last lesson one number was enough to describe where you are. Many problems need two: a row and a column, a position in each of two texts, or an item and the room that is left. The recipe stays the same, and the table gets a second dimension.

## The problem it solves

How similar are two texts? What is the most valuable load for a truck? What is the cheapest path through a grid? In each case the number of possible solutions explodes, while the number of different *situations* stays small: rows × columns.

**An analogy.** Think of a price table for a long distance bus, with towns down the side and towns across the top. Nobody computes each fare from the beginning. The fare from A to D is worked out from fares that are already in the table. Once the table is full, every question is a lookup.

## How to spot it

- A **grid** in which you move only right and down
- **Two texts** or lists that are compared
- **Items** with a weight or price and a **limit**: the knapsack
- A **part of a text** from i to j, such as palindromes

Four families, and each has its own state:

| Family | State | Meaning |
| --- | --- | --- |
| Grid | `(r, c)` | Best way to this cell |
| Two texts | `(i, j)` | Answer for the first i and first j characters |
| Knapsack | `(i, room)` | Best value with the first i items and this room |
| Range | `(i, j)` | Answer for the part from i to j |

## Family 1: grids

"Best way to this cell" can only come from above or from the left. So fill the table row by row. This version has blocked cells:

```python
def count_paths(grid):                        # "#" is blocked
    rows, cols = len(grid), len(grid[0])
    ways = [[0] * cols for _ in range(rows)]
    ways[0][0] = 1
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == "#":
                ways[r][c] = 0
            else:
                if r:
                    ways[r][c] += ways[r - 1][c]
                if c:
                    ways[r][c] += ways[r][c - 1]
    for row in ways:
        print(row)
    return ways[-1][-1]

print(count_paths(["...", ".#.", "..."]))
```

```text
[1, 1, 1]
[1, 0, 1]
[1, 1, 2]
2
```

If you could also move up or left, this would **not** work, because cells would depend on each other in circles. Then it is a graph problem, and you need BFS or Dijkstra. That is a good follow-up question to be ready for.

## Family 2: two texts

Let `t[i][j]` be the answer for the first `i` characters of `a` and the first `j` of `b`. Compare the two last characters:

- **Equal**: use the answer without both, which is the diagonal cell.
- **Different**: try leaving out one or the other.

For the longest common subsequence:

```python
def lcs_table(a, b):
    t = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            if a[i - 1] == b[j - 1]:
                t[i][j] = t[i - 1][j - 1] + 1
            else:
                t[i][j] = max(t[i - 1][j], t[i][j - 1])
    return t

a, b = "bdcab", "abcb"
t = lcs_table(a, b)
print("    ", *(" " + b))
for i, row in enumerate(t):
    print((" " + a)[i], "  ", *row)

i, j, out = len(a), len(b), []                # walk back through the table
while i and j:
    if a[i - 1] == b[j - 1]:
        out.append(a[i - 1])
        i, j = i - 1, j - 1
    elif t[i - 1][j] >= t[i][j - 1]:
        i -= 1
    else:
        j -= 1
print("".join(reversed(out)))
```

```text
       a b c b
     0 0 0 0 0
b    0 0 1 1 1
d    0 0 1 1 1
c    0 0 1 2 2
a    0 1 1 2 2
b    0 1 2 2 3
bcb
```

The row and the column for the empty text (index 0) remove all special cases. This also means that character number i is at position `i - 1`, which is the most common source of errors here.

**Edit distance** has the same table with a different rule. If the characters differ, it is one more than the smallest of three neighbours: above (delete), left (insert) and diagonal (replace). Once you know one of the two, you know both.

## Family 3: the knapsack

Each item can be taken once. For each item and each amount of room, there are two options: leave it, or take it and use the best value for the room that remains.

```python
def knapsack(items, room):                    # items: (name, value, weight)
    best = [[0] * (room + 1) for _ in range(len(items) + 1)]
    for i, (name, value, weight) in enumerate(items, 1):
        for r in range(room + 1):
            best[i][r] = best[i - 1][r]       # leave it
            if weight <= r:
                best[i][r] = max(best[i][r], best[i - 1][r - weight] + value)   # take it
    chosen, r = [], room
    for i in range(len(items), 0, -1):
        if best[i][r] != best[i - 1][r]:      # the value changed: this item was taken
            chosen.append(items[i - 1][0])
            r -= items[i - 1][2]
    return best[-1][-1], chosen[::-1]

print(knapsack([("camera", 60, 1), ("laptop", 100, 2), ("books", 120, 3)], 5))
```

```text
(220, ['laptop', 'books'])
```

Two problems look different and are the same: "can the numbers be split into two groups with equal sums?" and "in how many ways can you put + and − before the numbers to reach a target?" Learn to ask: *is there a limit, and does every item use up a part of it?*

### One row is enough, if you go the right way

Each row depends only on the row before. So keep one row, but mind the direction:

```python
def one_row(items, room, backwards):
    best = [0] * (room + 1)
    for value, weight in items:
        rooms = range(room, weight - 1, -1) if backwards else range(weight, room + 1)
        for r in rooms:
            best[r] = max(best[r], best[r - weight] + value)
    return best[room]

print("backwards, each item once    :", one_row([(10, 2)], 6, True))
print("forwards, items used again   :", one_row([(10, 2)], 6, False))
```

```text
backwards, each item once    : 10
forwards, items used again   : 30
```

Going **backwards**, `best[r - weight]` still holds the value from *before* this item, so the item is used once. Going **forwards**, it may already include this item, so the item can be used many times. Both are useful, and coin change is the forward version. If you can explain this difference, you have understood the knapsack.

### A warning about the cost

O(items × room) looks harmless. But if the room is a billion, so is the table. The cost depends on the *value* of a number and not on how much input there is. This is called **pseudo-polynomial**. With huge limits and few items, use other methods.

## Family 4: ranges

For palindromes and similar questions, the state is a part of the text from `i` to `j`. The answer depends on **shorter** parts, so fill the table by length, or move `i` from right to left:

```python
def palindromes(s):                           # count all parts that are palindromes
    n, count = len(s), 0
    ok = [[False] * n for _ in range(n)]
    for i in range(n - 1, -1, -1):            # i goes down, so ok[i + 1] is ready
        for j in range(i, n):
            if s[i] == s[j] and (j - i < 2 or ok[i + 1][j - 1]):
                ok[i][j] = True
                count += 1
    return count

print(palindromes("aaa"), palindromes("abcba"))
```

```text
6 7
```

When you are not sure about the order, write the recursion with `@lru_cache`. It finds the right order by itself. Then you can convert it if you need to:

```python
from functools import lru_cache

def matrix_cost(sizes):                       # cheapest way to multiply a chain of matrices
    @lru_cache(None)
    def cost(i, j):                           # matrices i..j; matrix k is sizes[k] x sizes[k + 1]
        if i == j:
            return 0
        return min(cost(i, k) + cost(k + 1, j) + sizes[i] * sizes[k + 1] * sizes[j + 1]
                   for k in range(i, j))      # where is the last multiplication?
    return cost(0, len(sizes) - 2)

print(matrix_cost([10, 100, 5, 50]))
```

```text
7500
```

Multiplying from the left costs 7,500 steps here, and from the right it would cost 75,000. Libraries such as `numpy.linalg.multi_dot` do this calculation for you.

## In the interview: how it sounds

The question is *Edit distance*.

**You:** "I may insert, delete and replace, and each costs 1. I want the smallest number of steps from word a to word b."

**You:** "I define `d(i, j)` as the distance between the first i characters of a and the first j of b. If the last characters are equal, nothing has to be done for them, and it is `d(i-1, j-1)`. If not, the last step was a deletion, an insertion or a replacement, so it is one plus the smallest of three neighbours."

**You:** "If one word is empty, the distance is the length of the other one. That fills the first row and column."

**You:** "There are n × m states with constant work, so O(n × m) time. Each row needs only the one before, so O(m) memory is enough."

**Interviewer:** "What do you lose when you keep only one row?"

**You:** "The way back. I would know the distance but not the steps. If they are needed, I keep the full table."

While you explain, draw a small table for "cat" and "cut" and fill in some cells. A picture is worth more here than any other explanation.

## A real use

Biologists compare DNA sequences with the same table and different prices (the Needleman-Wunsch algorithm). `git diff` searches for a longest common subsequence of lines. Speech recognition systems are measured by the **word error rate**, which is edit distance over words divided by the length of the right text. You will use it if you ever evaluate a voice bot. In LLM evaluation, ROUGE-L is based on the longest common subsequence between an answer and a reference. The knapsack plans loads, budgets and cloud resources, and it also describes a daily problem in RAG: which documents fit into a limited number of tokens and bring the most relevance?

## Common mistakes

| Mistake | Fix |
| --- | --- |
| `[[0] * cols] * rows` | All rows are the same list. Use a list comprehension |
| Mixing up index i and character i − 1 | Keep a row and column for "empty" |
| Wrong direction in the one-row knapsack | Backwards: once. Forwards: many times |
| Grid DP when all four directions are allowed | BFS or Dijkstra |
| Ignoring that the limit can be huge | Check room × items first |

## Exercises

1. Return the side length of the largest square of 1s in a grid.
2. Each document has a number of tokens and a relevance. Choose the best ones for a limit of tokens.
3. Return the length of the longest common *substring*, meaning neighbouring characters, of two texts.

<details><summary>Solution to exercise 1</summary>

```python
def largest_square(grid):
    best = 0
    prev = [0] * (len(grid[0]) + 1)
    for row in grid:
        cur = [0]
        for c, v in enumerate(row):
            cur.append(1 + min(prev[c], prev[c + 1], cur[c]) if v else 0)
        best = max(best, *cur)
        prev = cur
    return best

print(largest_square([[1, 0, 1, 0, 0], [1, 0, 1, 1, 1], [1, 1, 1, 1, 1], [1, 0, 0, 1, 0]]))
```

A square that ends at a cell is limited by the squares above, to the left and on the diagonal.
</details>

<details><summary>Solution to exercise 2</summary>

```python
def pick(docs, limit):                        # (id, relevance, tokens)
    best = [(0, ())] * (limit + 1)
    for doc, relevance, tokens in docs:
        for r in range(limit, tokens - 1, -1):
            value, ids = best[r - tokens]
            best[r] = max(best[r], (value + relevance, ids + (doc,)))
    return best[limit]

print(pick([("a", 9, 700), ("b", 6, 400), ("c", 5, 500), ("d", 2, 100)], 1000))
```

This is the 0/1 knapsack. With real relevance scores, greedy by relevance is usually close enough and much simpler, so measure before you use it.
</details>

<details><summary>Solution to exercise 3</summary>

```python
def common_substring(a, b):
    best, prev = 0, [0] * (len(b) + 1)
    for x in a:
        cur = [0]
        for j, y in enumerate(b):
            cur.append(prev[j] + 1 if x == y else 0)   # a difference breaks the run
        best = max(best, *cur)
        prev = cur
    return best

print(common_substring("photograph", "tomography"))
```

The state is "ending here", so the answer is the maximum of the whole table.
</details>

## Problems to practise

```problems
dp-two-dimensional
```

```questions
[B] When does a DP need two dimensions?
When two independent values describe the situation, such as a row and a column, a position in each of two texts, or an item and the room that is left.
[B] What is the 0/1 knapsack problem?
Choose items with a value and a weight so that the total value is as large as possible and the weight stays within a limit. Each item is taken whole or not at all.
[B] What is edit distance?
The smallest number of insertions, deletions and replacements that turn one text into another.
[I] Why does the one-row knapsack go backwards?
Going backwards, the smaller amounts still hold the values from before the current item, so it is used at most once. Going forwards, they may already contain it, which allows repeated use.
[I] How do you recover the solution and not only its value?
Keep the full table, or remember the choice in each cell, and walk back from the last cell to see which option produced each value.
[I] Why can you not use grid DP when all four moves are allowed?
Cells would depend on each other in circles, so there is no order in which to fill the table. Use BFS for equal costs or Dijkstra for different ones.
[A] What does pseudo-polynomial mean?
The running time is polynomial in the numeric value of the input but not in its length in bits. The knapsack takes O(n × W), and W can be exponential in the number of bits needed to write it. The problem is NP-hard, which is consistent with this.
[A] How do you get the actual alignment of two long texts with little memory?
Hirschberg's algorithm. Compute the last row for the first half forwards and for the second half backwards with linear memory, find the best splitting point, and solve both halves recursively. O(n × m) time and O(min(n, m)) memory.
```

```quiz
[
  {"q": "What is wrong with t = [[0] * 3] * 3?", "options": ["Nothing", "All three rows are the same list", "It is too slow"], "answer": 1, "why": "Changing one row changes all of them."},
  {"q": "In the LCS table the last characters are equal. Which cell do you use?", "options": ["Above", "Left", "Diagonal, plus 1"], "answer": 2, "why": "Both characters are used up, so go back one in each text."},
  {"q": "Coins can be used many times. Which direction does the one-row loop take?", "options": ["Forwards", "Backwards"], "answer": 0, "why": "Then smaller amounts may already include the same coin."}
]
```
