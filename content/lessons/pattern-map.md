There are thousands of interview problems and only about sixteen ideas behind most of them. This part of the course teaches those ideas one at a time. This first lesson gives you the map: how to read a problem, how to guess the pattern from clues, and what to do when you are stuck.

## The problem it solves

Many people prepare by solving hundreds of random problems and memorising the answers. Then the interviewer changes one detail and everything falls apart. If you learn the *pattern* instead, a new problem looks like an old friend in different clothes.

**An analogy.** A doctor does not memorise every patient. They learn which signs point to which illness, and then confirm it with a test. You will do the same: read the signs in the problem, name a likely pattern, and test it on a small example before you write code.

## A method for every problem

Use the same steps each time, also when a problem looks easy. Under stress, a habit is worth more than cleverness.

1. **Repeat the problem in your own words** and ask about limits. Can the list be empty? Are there negative numbers? Repeats? Is it sorted?
2. **Work through a small example by hand.** Notice what you do. Your hand often finds the algorithm first.
3. **Say the simple solution and its cost.** "I could check every pair, which is O(n²)." This gives you something that works, and it shows where the waste is.
4. **Find the repeated work.** Better solutions nearly always come from not computing the same thing twice.
5. **Name the pattern** and explain why it fits.
6. **Write the code** in small, named pieces.
7. **Test it** on your example, then on the edge cases: empty, one element, all equal, already sorted.
8. **State the time and space cost.**

Here are steps 3 and 4 in practice. Question: does any pair in a sorted list add up to a target?

```python
def pair_slow(nums, target):                  # step 3: every pair, O(n²)
    steps = 0
    for i in range(len(nums)):
        for j in range(i + 1, len(nums)):
            steps += 1
            if nums[i] + nums[j] == target:
                return True, steps
    return False, steps

def pair_fast(nums, target):                  # step 4: sorted order lets us skip pairs, O(n)
    i, j, steps = 0, len(nums) - 1, 0
    while i < j:
        steps += 1
        total = nums[i] + nums[j]
        if total == target:
            return True, steps
        if total < target:
            i += 1
        else:
            j -= 1
    return False, steps

nums = list(range(0, 400, 2))                 # 200 even numbers
print("slow:", pair_slow(nums, 399), " fast:", pair_fast(nums, 399))
```

```text
slow: (False, 19900)  fast: (False, 199)
```

The slow version ignored a fact from the problem: the list is **sorted**. An unused fact in the problem statement is usually the key to the better solution.

## Read the limits: they tell you the cost you need

If the problem says how large the input can be, it is telling you which algorithms are fast enough. A computer manages very roughly 10 to 100 million simple steps per second, and Python is at the lower end.

| Largest n | Cost that is fine | Likely idea |
| --- | --- | --- |
| 10 to 12 | O(n!) | Permutations, backtracking |
| 20 to 25 | O(2ⁿ) | Subsets, backtracking |
| 500 | O(n³) | DP over pairs |
| 5,000 | O(n²) | Two loops, 2-D DP |
| 100,000 to 1 million | O(n log n) or O(n) | Sorting, heap, hashing, window |
| 1 billion or more | O(log n) or O(1) | Binary search on the answer, a formula |

```python
import math

def steps(n):
    return {"n": n, "n log n": n * math.log2(n), "n^2": n ** 2}

for n in (1_000, 100_000):
    print(n, {k: f"{v / 2e7:.3g} s" for k, v in steps(n).items()})   # at 20 million steps a second
```

```text
1000 {'n': '5e-05 s', 'n log n': '0.000498 s', 'n^2': '0.05 s'}
100000 {'n': '0.005 s', 'n log n': '0.083 s', 'n^2': '500 s'}
```

With 100,000 elements, O(n²) takes minutes while O(n log n) takes a fraction of a second. So when you see n ≤ 100,000, two nested loops over the input are not an option, and you can say so aloud.

## The map: from clue to pattern

| Clue in the problem | Try this pattern |
| --- | --- |
| Sorted list, pairs, work from both ends | Two pointers |
| Longest or shortest *neighbouring* part with a condition | Sliding window |
| Sums of ranges, many range questions | Prefix sums |
| "Have I seen this?", count, group | Hashing |
| Linked list, cycle, middle | Fast and slow pointers, reversal |
| Next greater or smaller, matching brackets | Stack, monotonic stack |
| Sorted, or "smallest value that is enough" | Binary search |
| Meetings, ranges, calendars | Intervals |
| Repeated best choice, scheduling | Greedy |
| Top k, k-th largest, a stream | Heap |
| Hierarchy, depth, ancestors | Tree traversal |
| Grid, connected cells, fewest steps | Graph search (BFS, DFS) |
| Order with requirements, groups, weighted paths | Topological sort, union-find, Dijkstra |
| *All* combinations or arrangements | Backtracking |
| *Number* of ways, best total, choices that overlap | Dynamic programming |
| Two texts, a grid of costs, a knapsack | Two-dimensional DP |

One word can change the pattern. "Longest **subarray**" means neighbours, so think of a window. "Longest **subsequence**" allows gaps, so think of DP. "**List** all ways" needs backtracking. "**Count** the ways" usually needs DP, because listing them would take far too long.

## Two patterns that look alike

People often confuse these pairs. The question in the middle separates them.

| Pair | Ask yourself |
| --- | --- |
| Sliding window or prefix sums | Does a longer part always have a larger sum? With negative numbers it does not, so use prefix sums |
| Greedy or DP | Can a good local choice ever hurt later? If so, use DP |
| BFS or DFS | Do I need the *fewest steps*? Then use BFS |
| Heap or sorting | Do I need only k elements, or does data keep arriving? Then use a heap |
| Two pointers or hashing | Is it sorted, or may I sort it? Hashing needs memory but no order |

## A worked decision

> *"Given a list of positive prices and a budget, find the longest run of neighbouring days whose total stays within the budget. There can be 200,000 days."*

Read the clues. "Longest run of neighbouring days" suggests a window. "Positive" means that adding a day always raises the total, so a window is valid. 200,000 days rules out O(n²). The choice is clear before any code is written:

```python
def longest_within(prices, budget):
    left = total = best = 0
    for right, p in enumerate(prices):
        total += p
        while total > budget:                 # too expensive: drop days on the left
            total -= prices[left]
            left += 1
        best = max(best, right - left + 1)
    return best

print(longest_within([4, 2, 1, 7, 8, 1, 2, 8, 1, 0], 8))
```

```text
3
```

Now change one word: prices may be **negative** (refunds). The window breaks, because dropping a day could raise the total. A good interviewer asks exactly this kind of question next, so always know which condition your pattern depends on.

## When you are stuck

Say what you are thinking. Silence gives the interviewer nothing to help with. Then try these in order:

1. Solve a smaller version: one element, two elements, no repeats.
2. Ask what you would do if the input were **sorted**.
3. Ask which single table or structure would make the slow step fast.
4. Work backwards from the last step of the answer.
5. Code the simple solution. A correct O(n²) answer with a clear explanation beats an unfinished O(n) one.

## How to practise

Study one pattern at a time. Read its lesson, then solve its problems. Give each problem 20 to 30 minutes before you open the solution. If you needed the solution, close it, write the code from memory, and come back to the problem after three days and again after two weeks. Solving fifty problems twice teaches more than solving a hundred once. When you know several patterns, mix them, because in an interview nobody tells you which lesson the question belongs to.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Coding after ten seconds | Do an example by hand first |
| Forcing a favourite pattern | Check the condition it depends on |
| Ignoring a fact such as "sorted" or "positive" | Ask how each fact can help |
| Reading the solution after two minutes | Give it at least 20 |
| Never repeating a problem | Return after days and weeks |

## Exercises

Name the pattern and the clue. No code is needed.

1. "Return the 10 most common words of a very large file."
2. "How many different ways are there to pay 100 rupees with these coins?"
3. "Find the smallest screen width at which the text fits on 5 lines."

<details><summary>Solution to exercise 1</summary>

Hashing to count, then a heap of size 10. The clues are "most common" (counting) and "10 of many" (top k).
</details>

<details><summary>Solution to exercise 2</summary>

Dynamic programming. "How many ways" with choices that lead to the same remaining amount again and again.
</details>

<details><summary>Solution to exercise 3</summary>

Binary search on the answer. "Smallest value that is enough", and if a width works, every larger width works too.
</details>

## Problems to practise

```problems
basics
```

```questions
[B] What should you do before you write any code in an interview?
Repeat the problem, ask about limits and edge cases, work through a small example, and describe a simple solution with its cost. Then improve it.
[B] What is the difference between a subarray and a subsequence?
A subarray consists of neighbouring elements. A subsequence keeps the order but may skip elements. A window fits the first, and DP often fits the second.
[B] Which edge cases do you always test?
Empty input, one element, all elements equal, already sorted or reversed, negative numbers and zero, and the largest size.
[I] How do input limits help you choose an algorithm?
They show the highest cost that is acceptable. For n up to 20, exponential solutions are fine. For 5,000, O(n²) is fine. For 100,000 or more you need about O(n log n).
[I] How do you decide between BFS and DFS?
BFS finds the fewest steps in an unweighted graph and uses memory for a whole level. DFS is simpler for connectivity, cycles and paths, and uses memory for the depth.
[I] What do you say when you cannot find a good solution?
Explain the simple one and its bottleneck, say what you have tried, and ask for a hint about a specific point. Then code the simple version correctly.
[A] How do you show that your solution is correct?
For loops, name an invariant that holds before and after each step. For greedy, use an exchange argument. For DP, show that the recurrence covers all last steps. For recursion, use induction on the size.
[A] An interviewer accepts O(n log n) and asks for better. How do you think about it?
Ask what a lower limit could be: you must read the input, so O(n) is the floor for most problems. Then see whether sorting is really needed, or whether hashing, counting, a bounded value range or a linear pass with a stack gives the same information.
```

```quiz
[
  {"q": "\"Count the ways to climb n steps\" suggests...", "options": ["Backtracking", "Dynamic programming", "Two pointers"], "answer": 1, "why": "Counting with overlapping sub-problems is DP. Backtracking would list every way."},
  {"q": "n can be 200,000. Which cost is acceptable?", "options": ["O(n²)", "O(n log n)", "O(2ⁿ)"], "answer": 1, "why": "O(n²) would be 40 billion steps."},
  {"q": "\"Longest subarray with sum k\", and numbers may be negative. What fits?", "options": ["Sliding window", "Prefix sums with a hash table", "Greedy"], "answer": 1, "why": "With negative numbers, a longer window does not always have a larger sum."}
]
```
