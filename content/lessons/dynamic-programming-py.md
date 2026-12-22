Dynamic programming, or DP, has a frightening reputation and a simple core: **solve each smaller problem once and remember the answer**. This lesson gives you a fixed recipe that turns a slow recursion into a fast solution in four steps.

## The problem it solves

Some recursions solve the same small problem again and again. The Fibonacci numbers are the classic example. For the 30th, the simple recursion makes more than a million calls, although there are only 30 different questions.

**An analogy.** Someone writes 1 + 1 + 1 + 1 + 1 on a sheet and asks for the sum. You count: 5. Then they add another "+ 1". You say 6 at once. You did not count from the beginning, because you remembered the last result. That is dynamic programming.

```python
from functools import lru_cache

calls = 0
def slow(n):
    global calls
    calls += 1
    return n if n < 2 else slow(n - 1) + slow(n - 2)

@lru_cache(None)
def fast(n):
    return n if n < 2 else fast(n - 1) + fast(n - 2)

print(slow(20), "with", calls, "calls")
print(fast(20), "with", fast.cache_info().misses, "calls that did real work")
```

```text
6765 with 21891 calls
6765 with 21 calls that did real work
```

A single added line, `@lru_cache(None)`, made the difference.

## How to spot it

- "**How many ways** ...?", or "the **smallest / largest** ... possible"
- "Is it **possible** to ...?" with a chain of choices
- A choice now changes what is possible later, so greedy is not safe
- The same remaining problem can be reached by different choices

Two conditions must hold. **Overlapping sub-problems**: the same small question comes up many times. **Optimal substructure**: the best answer is made from the best answers of smaller questions.

## The recipe

Take the problem *House robber*: choose numbers with the largest sum, but no two neighbours.

**Step 1: Say what the function means, in one full sentence.** "`best(i)` is the largest sum that I can get from the first `i` houses." This is the most important step. If the sentence is vague, the code will be wrong.

**Step 2: Look at the last choice.** For the last house there are two options. Skip it, and the answer is `best(i - 1)`. Take it, and the answer is its money plus `best(i - 2)`.

**Step 3: Find the smallest cases.** No houses give 0. One house gives its own money.

**Step 4: Write it, then improve it.** The four versions below compute the same thing:

```python
from functools import lru_cache

money = [2, 7, 9, 3, 1]

def v1(i):                                    # plain recursion: O(2^n)
    if i <= 0:
        return 0
    return max(v1(i - 1), money[i - 1] + v1(i - 2))

@lru_cache(None)
def v2(i):                                    # the same with memory (top-down): O(n)
    if i <= 0:
        return 0
    return max(v2(i - 1), money[i - 1] + v2(i - 2))

def v3():                                     # a table from small to large (bottom-up): O(n)
    best = [0] * (len(money) + 1)
    best[1] = money[0]
    for i in range(2, len(money) + 1):
        best[i] = max(best[i - 1], money[i - 1] + best[i - 2])
    print("table:", best)
    return best[-1]

def v4():                                     # only the last two values are needed: O(1) memory
    two_back = one_back = 0
    for m in money:
        two_back, one_back = one_back, max(one_back, two_back + m)
    return one_back

n = len(money)
print(v1(n), v2(n), v3(), v4())
```

```text
table: [0, 2, 7, 11, 11, 12]
12 12 12 12
```

In an interview, go in exactly this order. Version 2 is already a full solution. Offer versions 3 and 4 as improvements.

| | Top-down (memory) | Bottom-up (table) |
| --- | --- | --- |
| Writing it | Easy: the recursion as you think it | You must find the right order |
| Computes | Only the states it needs | All states |
| Limit | Python's recursion depth, about 1,000 | None |
| Saving memory | Difficult | Often easy |

## Counting, best, possible: three similar forms

The type of question changes only how you combine the options:

- **How many ways?** Add them up.
- **The best?** `min` or `max`.
- **Is it possible?** `any` (or).

Watch the same coins answer all three:

```python
coins, amount = [2, 5, 6], 10

ways = [1] + [0] * amount
for c in coins:                               # coins outside: order does not matter
    for a in range(c, amount + 1):
        ways[a] += ways[a - c]

fewest = [0] + [float("inf")] * amount
for a in range(1, amount + 1):
    fewest[a] = min((fewest[a - c] + 1 for c in coins if c <= a), default=float("inf"))

possible = [True] + [False] * amount
for a in range(1, amount + 1):
    possible[a] = any(possible[a - c] for c in coins if c <= a)

print("ways:", ways[amount], " fewest coins:", fewest[amount], " possible:", possible[amount], possible[3])
```

```text
ways: 3  fewest coins: 2  possible: True False
```

The start value also differs. There is **one** way to pay 0, namely with no coins. It needs **0** coins. And it **is** possible.

### The order of the loops matters

When you count combinations, the coins go in the **outer** loop. Then each coin is dealt with once, and 2 + 6 and 6 + 2 count as one. If the amount is in the outer loop, both count, because at each amount any coin can come last:

```python
def combinations(coins, amount):
    ways = [1] + [0] * amount
    for c in coins:
        for a in range(c, amount + 1):
            ways[a] += ways[a - c]
    return ways[amount]

def sequences(coins, amount):
    ways = [1] + [0] * amount
    for a in range(1, amount + 1):
        ways[a] = sum(ways[a - c] for c in coins if c <= a)
    return ways[amount]

print(combinations([1, 2], 3), "combinations: 1+1+1, 1+2")
print(sequences([1, 2], 3), "sequences   : 1+1+1, 1+2, 2+1")
```

```text
2 combinations: 1+1+1, 1+2
3 sequences   : 1+1+1, 1+2, 2+1
```

This is a favourite trap. *Climbing stairs* counts sequences, and *Coin change II* counts combinations.

## "Ending here"

Sometimes "the best among the first i" is not enough. For the largest subarray sum, you need the best run that **ends exactly at i**, since only such a run can be extended. Then the answer is the largest of all of them, not the last one.

The longest increasing subsequence works in the same way. Here is a version that also returns the numbers themselves:

```python
def longest_increasing(nums):
    length = [1] * len(nums)                  # length[i]: the longest one ENDING at i
    before = [None] * len(nums)               # the position we came from
    for i in range(len(nums)):
        for j in range(i):
            if nums[j] < nums[i] and length[j] + 1 > length[i]:
                length[i], before[i] = length[j] + 1, j
    i = max(range(len(nums)), key=length.__getitem__)
    out = []
    while i is not None:                      # walk back
        out.append(nums[i])
        i = before[i]
    return out[::-1]

print(longest_increasing([10, 9, 2, 5, 3, 7, 101, 18]))
```

```text
[2, 5, 7, 101]
```

The table gives the **value**. If you need the actual choices, remember where each value came from and walk back at the end.

## Finding the state

The **state** is everything that you need to know about the past in order to decide about the future. The rule: *if two different histories lead to the same possibilities from now on, they must have the same state.* For house robber, the position is enough. If you may buy and sell a stock with one day of rest after each sale, you also need to know whether you hold a share:

```python
def with_rest_day(prices):
    hold, sold, free = float("-inf"), 0, 0    # best money in each of three situations
    for p in prices:
        hold, sold, free = max(hold, free - p), hold + p, max(free, sold)
    return max(sold, free)

print(with_rest_day([1, 2, 3, 0, 2]))
```

```text
3
```

`hold` means "I own a share", `sold` means "I sold today", and `free` means "I own nothing and may buy". Whenever a rule depends on your last action, make that action part of the state.

**The cost of any DP is the number of states times the work per state.** With this sentence you can state the cost before you have written any code.

## In the interview: how it sounds

The question is *Word break*.

**You:** "Can the text be cut completely into words from the list? May words be used more than once?" **Interviewer:** "Yes."

**You:** "Always taking the longest word is tempting, but it fails: with 'aaa', 'aa' and 'ab', the text 'aaab' would lose its solution."

**You:** "I define `ok(i)` as: the first i characters can be cut into words. Then I look at the last word. If it starts at j, I need that `ok(j)` is true and the text from j to i is a word. The empty text is always possible."

**You:** "There are n states and up to n positions for each, so O(n²), times the length of the word for comparing. If words are short, I only try the last 20 or so positions."

**Interviewer:** "How would you return one actual solution?"

**You:** "For each i, I store the j that worked, and walk back from the end."

Definition, last step, smallest case, cost. Say these four things, and the code is just typing.

## A real use

`diff` and Git compare two versions of a file with a DP. Spelling correction uses edit distance. Route planners and speech recognition use the Viterbi algorithm, which is DP over states. In language models, the tokenizer called Unigram chooses the most likely way to split a word with exactly the word break table from above, but with probabilities. In reinforcement learning, the value of a state is defined by the best next step plus the value of the state after it, which is DP again under the name of the Bellman equation. And every time you write `@lru_cache` over a slow function in a web service, you use the same idea.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| No clear sentence for the state | Write it as a comment above the table |
| Starting at 0 when values can be negative | Start with −infinity or the first element |
| Returning the last entry when the answer can end anywhere | Return the maximum of the table |
| Loops in the wrong order | Ask whether order counts |
| `@lru_cache` with a list as a parameter | Use positions or tuples |

## Exercises

1. Climb n stairs with 1, 2 or 3 steps at a time. In how many ways?
2. Each step has a price, and you pay when you step on it. You climb one or two steps at a time and may start at step 0 or 1. What is the lowest cost to get past the end?
3. House robber, but the houses stand in a circle, so the first and the last are neighbours.

<details><summary>Solution to exercise 1</summary>

```python
def climb(n):
    a, b, c = 0, 0, 1                         # ways for n-2, n-1 and n
    for _ in range(n):
        a, b, c = b, c, a + b + c
    return c

print([climb(n) for n in range(6)])
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
def cheapest(prices):
    two_back = one_back = 0                   # cost to stand before a step, not yet paid
    for i in range(2, len(prices) + 1):
        two_back, one_back = one_back, min(one_back + prices[i - 1], two_back + prices[i - 2])
    return one_back

print(cheapest([10, 15, 20]), cheapest([1, 100, 1, 1, 1, 100, 1, 1, 100, 1]))
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
def rob(money):
    two_back = one_back = 0
    for m in money:
        two_back, one_back = one_back, max(one_back, two_back + m)
    return one_back

def rob_circle(money):
    if len(money) == 1:
        return money[0]
    return max(rob(money[1:]), rob(money[:-1]))   # leave out the first or the last

print(rob_circle([2, 3, 2]), rob_circle([1, 2, 3, 1]), rob_circle([5]))
```

At least one of the two must stay untouched, so try both. Turning a new problem into one you have already solved is often the fastest way.
</details>

## Problems to practise

```problems
dynamic-programming
```

```questions
[B] What is dynamic programming?
Solving a problem through smaller problems of the same kind, where each is solved once and its answer is stored for later use.
[B] What are memoization and tabulation?
Memoization is recursion that stores results as it goes, so it works top-down. Tabulation fills a table from the smallest cases upwards, so it works bottom-up.
[B] Which two properties does a DP problem have?
Overlapping sub-problems, so storing pays off, and optimal substructure, so best answers can be built from smaller best answers.
[I] How do you find the cost of a DP solution?
Multiply the number of different states by the work for each state. For coin change that is amount × number of coins.
[I] What is the difference between divide and conquer and DP?
Divide and conquer splits into separate parts, as merge sort does, and nothing is computed twice. In DP, the parts overlap, so results are stored.
[I] Why does the order of loops matter when you count ways to pay?
With coins outside, each coin type is decided once, so combinations are counted. With the amount outside, any coin can come last at each amount, so different orders count separately.
[A] Explain the O(n log n) solution for the longest increasing subsequence.
Keep, for each length, the smallest possible last value. This list is always sorted. For each number, binary search finds the first entry that is not smaller and replaces it, or appends the number if there is none. The length of the list is the answer, though its contents need not be a real subsequence.
[A] How do you choose a good state?
Include exactly what future decisions depend on. Two histories with the same future must share a state. If something is missing, the results are wrong, and if there is too much, there are too many states. Look for a value that you can compute from others, or that can be dropped because only its best value matters.
```

```quiz
[
  {"q": "What is the first step of the recipe?", "options": ["Create a table", "Say in one sentence what the function means", "Find the loops"], "answer": 1, "why": "Everything else follows from the definition."},
  {"q": "A DP has 1,000 states and 50 options for each. What does it cost?", "options": ["1,050 steps", "50,000 steps", "1,000⁵⁰ steps"], "answer": 1, "why": "States times work per state."},
  {"q": "best[i] is the best run that ends at i. What is the final answer?", "options": ["best[-1]", "max(best)", "sum(best)"], "answer": 1, "why": "The best run can end anywhere."}
]
```
