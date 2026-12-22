Backtracking builds a solution one choice at a time and takes a choice back when it leads nowhere. Use it when a problem asks for **all** solutions, or for any arrangement that obeys a set of rules.

## The problem it solves

How many seating plans are there for 10 guests? More than three million. You cannot write them down with nested loops, because you would need one loop per guest. Recursion gives you as many nested loops as you need, and backtracking adds the ability to abandon a hopeless plan early.

**An analogy.** You walk through a maze and unroll a thread behind you. At each fork you choose a path. At a dead end you go back along the thread to the last fork and take the next path. You never draw a complete map. The thread is your memory: it shows only the path you are on.

## How to spot it

- "**All** combinations, permutations, subsets, ways to split"
- Puzzles with rules: sudoku, queens, words in a grid
- The input is **small**, about 10 to 20. A large n means that it is a different pattern
- If only the **number** of ways or the **best** value is asked, think of dynamic programming first

## The template

```python
def search(path, options, complete):
    if complete(path):
        yield path[:]                         # a COPY: path will change again
        return
    for choice in options(path):
        path.append(choice)                   # 1. choose
        yield from search(path, options, complete)  # 2. explore
        path.pop()                            # 3. undo

two_digits = search([], options=lambda p: "ab", complete=lambda p: len(p) == 2)
print(["".join(p) for p in two_digits])
```

```text
['aa', 'ab', 'ba', 'bb']
```

Choose, explore, undo. The state after the undo must be **exactly** the state before the choice. If you change three things, undo three things.

Forgetting the copy is the most common mistake. All results would point to the same list, and in the end that list is empty.

Before you write code, answer three questions: *What is a choice? When is a solution complete? What makes a choice illegal?*

## The three basic shapes

**Subsets**: each element is in or out, 2ⁿ results. **Permutations**: any unused element comes next, n! results. **Combinations**: choose k elements where order does not matter, so only look to the right.

```python
def subsets(items):
    out = []
    def go(start, path):
        out.append(path[:])                   # every state is a valid subset
        for i in range(start, len(items)):
            path.append(items[i])
            go(i + 1, path)                   # only later items: no repeats in another order
            path.pop()
    go(0, [])
    return out

def permutations(items):
    out = []
    def go(path, used):
        if len(path) == len(items):
            out.append(path[:])
            return
        for i, x in enumerate(items):
            if i not in used:
                path.append(x)
                used.add(i)
                go(path, used)
                used.remove(i)
                path.pop()
    go([], set())
    return out

print(subsets("abc"))
print(["".join(p) for p in permutations("abc")])
```

```text
[[], ['a'], ['a', 'b'], ['a', 'b', 'c'], ['a', 'c'], ['b'], ['b', 'c'], ['c']]
['abc', 'acb', 'bac', 'bca', 'cab', 'cba']
```

The key difference is the `start`. **With `start`**, order does not matter, so "ab" and "ba" are the same and only one appears. **Without it**, order matters.

In daily work, use `itertools.combinations`, `permutations` and `product`. In an interview, you are usually expected to write them.

## Draw the tree first

Every backtracking search is a walk through a tree that is never stored. The root is the empty path. Each level is one decision, and each branch is one option. Draw the first two levels on paper for a tiny input before you code. The drawing answers most questions at once: how many branches leave a node, where solutions sit (at every node for subsets, only at the leaves for permutations), and which branches are copies of each other and must be skipped.

It also shows the cost. Three options on each of ten levels make 3¹⁰, about 59,000 leaves, which is easy. Ten options on ten levels make ten billion, which is hopeless without pruning. And a branch that is cut near the root removes a whole subtree, while one that is cut near a leaf saves almost nothing. So **test the strictest rule first**, as high up in the tree as you can.

## Repeated elements

For `[1, 2, 2]`, the simple version returns `[1, 2]` twice, once with each 2. The fix has two parts. **Sort**, so that equal values are neighbours. Then, **at the same level**, skip a value that equals the one before it:

```python
def unique_subsets(nums):
    nums, out = sorted(nums), []
    def go(start, path):
        out.append(path[:])
        for i in range(start, len(nums)):
            if i > start and nums[i] == nums[i - 1]:
                continue                      # this value was already tried in this place
            path.append(nums[i])
            go(i + 1, path)
            path.pop()
    go(0, [])
    return out

print(unique_subsets([2, 1, 2]))
```

```text
[[], [1], [1, 2], [1, 2, 2], [2], [2, 2]]
```

`i > start` is the subtle part. It allows `[2, 2]`, where the second 2 is chosen one level deeper, but forbids starting twice with a 2 at the same level.

## Pruning: stop early

The real power lies in giving up early. See how much work a single check saves:

```python
def ways(numbers, target, prune):
    numbers, calls, found = sorted(numbers), 0, []
    def go(start, left, path):
        nonlocal calls
        calls += 1
        if left == 0:
            found.append(path[:])
        if left <= 0:
            return
        for i in range(start, len(numbers)):
            if prune and numbers[i] > left:
                break                         # sorted: all later ones are too large as well
            path.append(numbers[i])
            go(i + 1, left - numbers[i], path)
            path.pop()
    go(0, target, [])
    return len(found), calls

nums = list(range(1, 21))
print("without pruning (solutions, calls):", ways(nums, 25, False))
print("with pruning    (solutions, calls):", ways(nums, 25, True))
```

```text
without pruning (solutions, calls): (135, 6993)
with pruning    (solutions, calls): (135, 886)
```

The result is the same with a fraction of the calls. Good pruning asks: *can this path still succeed?* Other ways to prune are to stop when even the best possible rest cannot beat the best solution so far (this is called **branch and bound**), and to make the choice with the fewest options first, which is how people solve sudoku.

## Rules in constant time: sudoku

When the check is slow, the whole search is slow. Keep sets of what is already used:

```python
def solve(board):                             # list of lists, 0 means empty
    rows = [set() for _ in range(9)]
    cols = [set() for _ in range(9)]
    boxes = [set() for _ in range(9)]
    empty = []
    for r in range(9):
        for c in range(9):
            v = board[r][c]
            if v:
                rows[r].add(v), cols[c].add(v), boxes[r // 3 * 3 + c // 3].add(v)
            else:
                empty.append((r, c))

    def allowed(r, c):
        return set(range(1, 10)) - rows[r] - cols[c] - boxes[r // 3 * 3 + c // 3]

    def go():
        if not empty:
            return True
        k = min(range(len(empty)), key=lambda i: len(allowed(*empty[i])))   # the hardest cell first
        r, c = empty.pop(k)
        for v in allowed(r, c):
            board[r][c] = v
            rows[r].add(v), cols[c].add(v), boxes[r // 3 * 3 + c // 3].add(v)
            if go():
                return True
            rows[r].remove(v), cols[c].remove(v), boxes[r // 3 * 3 + c // 3].remove(v)
        board[r][c] = 0
        empty.insert(k, (r, c))               # undo everything
        return False

    return go()

puzzle = ["530070000", "600195000", "098000060", "800060003", "400803001",
          "700020006", "060000280", "000419005", "000080079"]
board = [[int(ch) for ch in row] for row in puzzle]
print(solve(board))
for row in board[:3]:
    print(row)
```

```text
True
[5, 3, 4, 6, 7, 8, 9, 1, 2]
[6, 7, 2, 1, 9, 5, 3, 4, 8]
[1, 9, 8, 3, 4, 2, 5, 6, 7]
```

This solver stops at the first solution, because `go` returns `True` and the loop ends. That is the second form of the template. **All** solutions: collect and go on. **One** solution: return `True` and stop.

## What does it cost?

Multiply the number of results by the work for each. Subsets cost O(n × 2ⁿ), permutations O(n × n!). When pruning is involved, an exact formula is usually not possible. Say: *"The worst case is exponential. The checks cut most of it, but I cannot give a better bound."* That is a complete and honest answer. The memory is O(depth), not counting the results.

## In the interview: how it sounds

The question is *Combination sum*: numbers may be used again and again, and must add up to a target.

**You:** "Are all numbers positive? Otherwise there could be infinitely many answers. And [2, 3] and [3, 2] count as one?"

**You:** "A choice is the next number. A path is complete when the rest is 0, and it is dead when the rest is negative."

**You:** "To avoid the same combination in a different order, I only choose numbers from the current position onwards. Because repeats are allowed, I pass `i` and not `i + 1`."

**Interviewer:** "How would you make it faster?"

**You:** "I sort first. When a number is larger than the rest, all following ones are too, so I can leave the loop instead of only skipping one."

**Interviewer:** "And if I only want to know how many combinations there are?"

**You:** "Then I would not list them. The rest and the position describe everything that matters, and the same pair comes up again and again. That is dynamic programming."

The last answer connects two patterns. It is one of the best things you can show.

## A real use

Regular expression engines, including Python's `re`, use backtracking. That is why a badly written expression can take minutes on a short text, a known security problem called ReDoS. Package managers use it to find versions that fit together, and when pip says it is "looking at multiple versions", it is going back and trying again. Timetables, crew plans and chip layouts use solvers built on the same idea with much better pruning. In an AI context, **tree of thoughts** lets a model explore several lines of reasoning and give up the weak ones.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Saving `path` instead of a copy | `path[:]` |
| Undoing only a part of the change | Undo in reverse order, all of it |
| Repeats when the input has equal values | Sort, and skip at the same level |
| Permutations where combinations are asked | Use `start` |
| Checking the rules only at the end | Check at every choice |

## Exercises

1. A phone keypad has letters on the digits 2 to 9. Return all texts for "23".
2. Cut a text into parts so that each part is a palindrome. Return all ways.
3. Return all ways to turn "25525511135" into a valid IP address with four parts.

<details><summary>Solution to exercise 1</summary>

```python
from itertools import product
KEYS = {"2": "abc", "3": "def", "4": "ghi", "5": "jkl", "6": "mno", "7": "pqrs", "8": "tuv", "9": "wxyz"}

def texts(digits):
    out = []
    def go(i, path):
        if i == len(digits):
            out.append(path)
            return
        for ch in KEYS[digits[i]]:
            go(i + 1, path + ch)              # a new string: nothing to undo
    if digits:
        go(0, "")
    return out

print(texts("23"), texts("23") == ["".join(p) for p in product("abc", "def")])
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
def cuts(s):
    if not s:
        return [[]]
    return [[s[:i]] + rest
            for i in range(1, len(s) + 1) if s[:i] == s[:i][::-1]
            for rest in cuts(s[i:])]

print(cuts("aab"))
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
def addresses(s):
    out = []
    def go(start, parts):
        if len(parts) == 4:
            if start == len(s):
                out.append(".".join(parts))
            return
        for size in (1, 2, 3):
            part = s[start:start + size]
            if len(part) == size and int(part) <= 255 and (size == 1 or part[0] != "0"):
                go(start + size, parts + [part])
    go(0, [])
    return out

print(addresses("25525511135"), addresses("0000"))
```

</details>

## Problems to practise

```problems
backtracking
```

```questions
[B] What is backtracking?
A depth-first search through partial solutions. You make a choice, go on, and undo it if it fails or after you have explored it.
[B] Why must you copy the path when you save it?
The same list keeps changing. Without a copy, all saved results point to one list, which is empty at the end.
[B] How many subsets and permutations do n elements have?
2ⁿ subsets and n! permutations. So these solutions work only for small n.
[I] How do you avoid repeated results when the input has equal values?
Sort, and at each level skip a value that equals the previous one if that one was already tried at the same level (i > start).
[I] What is pruning?
Giving up a partial solution as soon as it cannot become valid or better than the best one found. It does not change the worst case but often removes most of the work.
[I] When do you use dynamic programming instead?
When only a count or a best value is asked and different paths lead to the same remaining problem. Then you store the result of each state instead of listing every path.
[A] How would you speed up a sudoku solver?
Choose the empty cell with the fewest options first, use bit masks for rows, columns and boxes, and after each choice fill all cells with a single option (constraint propagation). Knuth's dancing links solve it as an exact cover problem.
[A] What is a ReDoS attack?
A regular expression with nested repetition, such as (a+)+$, can be matched against a text in exponentially many ways. A backtracking engine tries them all when the text fails to match. Avoid such patterns, limit the input length, set a timeout, or use an engine without backtracking such as RE2.
```

```quiz
[
  {"q": "All your saved results are empty lists. Why?", "options": ["The base case is wrong", "You saved path and not a copy", "The input is empty"], "answer": 1, "why": "Every entry is the same list, and the undo steps emptied it."},
  {"q": "What does passing start do?", "options": ["Makes it faster only", "Keeps the same combination from appearing in another order", "Allows repeats"], "answer": 1, "why": "Only elements further right can follow."},
  {"q": "n = 100,000 and all solutions are not asked for. Is backtracking a good idea?", "options": ["Yes", "No"], "answer": 1, "why": "It is exponential, so look for greedy, DP or a window."}
]
```
