A recursive function solves a problem by calling itself on a **smaller** version of the same problem, until it reaches a case small enough to answer directly (the **base case**). Trees, divide-and-conquer sorting and backtracking are all naturally recursive.

## The problem it solves

Some things contain smaller copies of themselves: folders in folders, comments on comments, boxes in boxes. A loop has trouble with this, because it does not know how deep it goes. A function that calls *itself* follows the shape of the data quite naturally.

**An analogy.** You stand in a long queue and want to know your place. You cannot see the front. So you ask the person before you: "Which place are you?" He does not know either, and asks the one before him. At some time, the question reaches the first one, who says: "I am number 1." Then the answers come back: 2, 3, 4 ... and finally you add one, and know it.

Everything about recursion is in this picture. Everybody does the *same* small thing. There is one who can answer *without* asking. And the real calculation often happens on the way *back*.

## The recipe

1. **Base case:** the smallest input, answered without recursion.
2. **Recursive case:** shrink the problem, call yourself, and combine the result.
3. **Trust the call:** assume the recursive call returns the right answer for the smaller input.

Each call gets its own **frame** on the call stack. Step through "Recursion: factorial" in the Code Lab to watch the frames stack up and unwind.

## Classic examples

```python
def factorial(n):
    return 1 if n <= 1 else n * factorial(n - 1)

def sum_digits(n):
    return n if n < 10 else n % 10 + sum_digits(n // 10)

def reverse(s):
    return s if len(s) <= 1 else reverse(s[1:]) + s[0]

def power(base, exp):               # fast power: O(log exp)
    if exp == 0:
        return 1
    half = power(base, exp // 2)
    return half * half if exp % 2 == 0 else half * half * base

print(factorial(5), sum_digits(4821), reverse("hello"), power(2, 30))
```

## Memoisation

Naive Fibonacci recomputes the same values exponentially many times. Caching each answer makes it O(n). `functools.cache` does it for you.

```python
from functools import cache

calls = 0
def fib_slow(n):
    global calls
    calls += 1
    return n if n < 2 else fib_slow(n - 1) + fib_slow(n - 2)

@cache
def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)

fib_slow(25)
print("slow calls:", calls, "| fast:", fib(90))
```

## Recursion limit

Python allows about 1,000 nested calls, then raises `RecursionError`. Python does not optimise tail calls, so for deep recursion convert to a loop or an explicit stack. `sys.setrecursionlimit` raises the limit but risks crashing the interpreter.

```python
def count_down(n):                   # recursive
    if n == 0:
        return "done"
    return count_down(n - 1)

def count_down_loop(n):              # same work, no stack growth
    while n > 0:
        n -= 1
    return "done"

print(count_down(500), count_down_loop(1_000_000))
```

## Watch it going down and coming back

```python
def total(nums, depth=0):
    pad = "  " * depth
    print(f"{pad}total({nums})")
    if not nums:                       # the one who can answer without asking
        print(f"{pad}-> 0")
        return 0
    result = nums[0] + total(nums[1:], depth + 1)
    print(f"{pad}-> {result}")
    return result

total([4, 9, 2])
```

```text
total([4, 9, 2])
  total([9, 2])
    total([2])
      total([])
      -> 0
    -> 2
  -> 11
-> 15
```

First, the calls are piled up. Nobody has added anything yet. Only when the empty list says "0", the results come back, and each one adds its own number.

## Write one without fear

Do not try to follow all the levels in your head. Answer three questions:

1. What is the **smallest case**, whose answer I know at once?
2. How do I make the task a little **smaller**?
3. If somebody gave me the answer to the smaller task, how would I get **mine** from it?

For the number of files in a folder: an empty folder has 0. Smaller: look at each subfolder. Mine: my own files, plus the sum of what the subfolders report.

```python
def count_files(folder):
    return sum(count_files(x) if isinstance(x, dict) else 1 for x in folder.values())

def deepest(folder):
    return 1 + max((deepest(x) for x in folder.values() if isinstance(x, dict)), default=0)

disk = {"a.txt": 1, "photos": {"1.jpg": 1, "2025": {"2.jpg": 1, "3.jpg": 1}}, "empty": {}}
print(count_files(disk), "files,", deepest(disk), "levels")
```

```text
4 files, 3 levels
```

The third question is the important one: *trust* that the call returns the right answer for the smaller task. This leap of faith is the whole art.

## The tree of calls

If a function calls itself twice, the same work can be done many times. Count it:

```python
from collections import Counter
from functools import cache

calls = Counter()
def fib(n):
    calls[n] += 1
    return n if n < 2 else fib(n - 1) + fib(n - 2)

fib(20)
print("calls:", sum(calls.values()), "| fib(2) was calculated", calls[2], "times")

seen = Counter()
@cache
def fast(n):
    seen[n] += 1
    return n if n < 2 else fast(n - 1) + fast(n - 2)

print(fast(80), "| calls:", sum(seen.values()))
```

```text
calls: 21891 | fib(2) was calculated 4181 times
23416728348467685 | calls: 81
```

`@cache` remembers every answer. 22,000 calls become 21, and even fib(80), which would otherwise take longer than your lifetime, is there at once. This idea has a grand name, **dynamic programming**, and a lesson of its own.

## Trying everything: choose, explore, take back

Recursion is also good for "show me all possibilities". At every step you decide for something, explore what follows, and then take the decision back:

```python
def choices(items, budget, picked=()):
    """All combinations of dishes that cost exactly the budget."""
    if budget == 0:
        yield picked
        return
    for i, (name, price) in enumerate(items):
        if price <= budget:
            yield from choices(items[i + 1:], budget - price, picked + (name,))

menu = [("tea", 20), ("samosa", 30), ("dosa", 50), ("lassi", 30)]
for c in choices(menu, 80):
    print(c)
```

```text
('tea', 'samosa', 'lassi')
('samosa', 'dosa')
('dosa', 'lassi')
```

## When a loop is better

Python keeps every open call in memory, and stops at about 1,000 levels with a `RecursionError`. So:

- **Depth is small and the data is nested** → recursion: JSON, folders, trees.
- **Depth grows with the amount of data** → a loop. Adding up a list of 100,000 numbers recursively does not work.

Raising the limit with `sys.setrecursionlimit` only moves the problem. If you need depth, take a list as your own stack, as in the lesson about stacks.

## Real-world use: cutting a long text

Before a document goes into a vector database, it is cut into pieces. You want to cut at paragraphs. If a paragraph is still too long, at sentences, and only in an emergency between words:

```python
def split(text, limit, separators=("\n\n", ". ", " ")):
    if len(text) <= limit or not separators:
        return [text]
    sep, *finer = separators
    pieces, current = [], ""
    for part in text.split(sep):
        candidate = current + sep + part if current else part
        if len(candidate) <= limit:
            current = candidate
            continue
        if current:
            pieces.append(current)
        *done, current = split(part, limit, tuple(finer))    # finer, only for this part
        pieces += done
    return pieces + [current] if current else pieces

doc = "Refunds take 5 days.\n\nYou can return items within 14 days. Used items are excluded. Shipping is free.\n\nThanks."
for piece in split(doc, 45):
    print(len(piece), repr(piece))
```

```text
20 'Refunds take 5 days.'
35 'You can return items within 14 days'
42 'Used items are excluded. Shipping is free.'
7 'Thanks.'
```

LangChain's `RecursiveCharacterTextSplitter` works by the same principle, and its name now makes sense to you.

## Exercises

1. Write `is_palindrome(s)` recursively.
2. Flatten a nested list such as `[1, [2, [3, 4]], 5]`.
3. Solve Tower of Hanoi for 3 discs and print each move.
4. Count the ways to climb n stairs taking 1 or 2 steps, with memoisation.

<details><summary>Solution to exercise 1</summary>

```python
def is_palindrome(s):
    return len(s) < 2 or (s[0] == s[-1] and is_palindrome(s[1:-1]))

print(is_palindrome("racecar"), is_palindrome("tea"), is_palindrome(""))
```

```text
True False True
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
def flatten(items):
    out = []
    for x in items:
        out += flatten(x) if isinstance(x, list) else [x]
    return out

print(flatten([1, [2, [3, 4]], 5]))
```

```text
[1, 2, 3, 4, 5]
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
def hanoi(n, start="A", goal="C", spare="B"):
    if n == 0:
        return 0
    moves = hanoi(n - 1, start, spare, goal)       # the smaller tower out of the way
    print(f"disc {n}: {start} -> {goal}")
    return moves + 1 + hanoi(n - 1, spare, goal, start)

print(hanoi(3), "moves")
```

```text
disc 1: A -> C
disc 2: A -> B
disc 1: C -> B
disc 3: A -> C
disc 1: B -> A
disc 2: B -> C
disc 1: A -> C
7 moves
```

To move the largest disc, all the smaller ones have to be on the spare place. That is the same task again, with one disc less.

</details>

<details><summary>Solution to exercise 4</summary>

```python
from functools import cache

@cache
def ways(n):
    return 1 if n < 2 else ways(n - 1) + ways(n - 2)

print([ways(n) for n in range(1, 8)], ways(50))
```

```text
[1, 2, 3, 5, 8, 13, 21] 20365011074
```

The last step was either a single or a double one. So the ways to n are the ways to n-1 plus the ways to n-2.

</details>

```questions
[B] What is the base case?
The case that a recursive function answers without calling itself. Without it, the recursion never ends.
[B] What happens if a recursion is too deep in Python?
A `RecursionError`, by default at about 1,000 levels.
[I] How do you convince yourself that a recursive function is right?
Check the base case. Then assume that the call for the smaller input is right, and check only that your step is correct and that the input really becomes smaller.
[I] What does @functools.cache do?
It remembers the result for each argument. Repeated calls are answered from memory. The arguments must be hashable.
[I] What is backtracking?
A search that tries a choice, explores everything that follows, and takes the choice back before it tries the next one.
[I] Can every recursion be written as a loop?
Yes, with your own stack for the open tasks. For nested data, the recursive form is usually easier to read.
[I] Recursion or iteration?
Recursion is clearer for naturally recursive structures (trees, divide and conquer, backtracking). Iteration avoids call overhead and stack limits. Any recursion can be rewritten with an explicit stack.
[I] What is the space complexity of recursion?
At least O(depth), because every active call keeps a frame on the stack. Recursive factorial uses O(n) space even though it stores no data structure.
[A] What is tail recursion, and does Python optimise it?
The recursive call is the very last action, so its frame would no longer be needed. Some languages reuse it. Python does not, on purpose, to keep complete error messages.
```

```quiz
[
  {"q": "What happens without a reachable base case?", "options": ["The function returns None", "RecursionError", "An infinite loop with no error"], "answer": 1, "why": "Python stops after about 1,000 nested calls."},
  {"q": "What does @cache do to fib?", "options": ["Runs it in parallel", "Remembers answers so each n is computed once", "Limits recursion depth"], "answer": 1, "why": "Memoisation turns exponential time into linear time."},
  {"q": "Does Python optimise tail recursion?", "options": ["Yes", "No", "Only with @cache"], "answer": 1, "why": "Use a loop for deep tail-recursive logic."}
]
```
