A greedy algorithm makes the choice that looks best right now and never takes it back. When that works, nothing is simpler or faster. When it does not, it gives a wrong answer with full confidence. So this chapter is mostly about one question: **how do you know that you may be greedy?**

## The problem it solves

Many problems ask for the best result over a series of choices. Trying every combination takes exponential time. Dynamic programming is faster but still examines many options. A greedy algorithm looks at one option per step.

**An analogy.** You climb a hill in fog and always take the steepest step upwards. On a mountain with one peak, you arrive at the top. In a landscape with many hills, you end up on whichever one is nearest, sure that you have reached the summit. The method is the same in both cases. The *landscape* decides whether it works.

## How to spot it

- "The **most** / **fewest** things", scheduling, assigning, covering
- After **sorting** by some value, one natural choice per step is left
- A choice does not take away options that you might need later
- The input is large (100,000 or more), so DP over amounts would be too slow

A problem is a candidate if two things hold:

1. **Greedy choice property.** There is a best solution that begins with the greedy choice.
2. **Optimal substructure.** After that choice, what is left is a smaller problem of the same kind.

The second one also holds for dynamic programming. The first one makes the difference.

## The template

```python
def greedy(items, order, fits):
    chosen = []
    for item in sorted(items, key=order):     # 1. the order IS the strategy
        if fits(chosen, item):                # 2. can it be added?
            chosen.append(item)               # 3. take it and never look back
    return chosen

meetings = [(1, 10), (2, 3), (3, 5), (4, 6), (6, 8)]
no_clash = lambda chosen, m: not chosen or chosen[-1][1] <= m[0]
print("by end   :", greedy(meetings, lambda m: m[1], no_clash))
print("by start :", greedy(meetings, lambda m: m[0], no_clash))
print("by length:", greedy([(1, 5), (4, 7), (6, 11)], lambda m: m[1] - m[0],
      lambda chosen, m: all(c[1] <= m[0] or m[1] <= c[0] for c in chosen)))
```

```text
by end   : [(2, 3), (3, 5), (6, 8)]
by start : [(1, 10)]
by length: [(4, 7)]
```

All three strategies sound reasonable. Only "by end" is right. "By start" takes the long meeting and stops after one. "By length" takes the short one in the middle, which blocks two others. **Sounding reasonable is not evidence.** You need either a proof or a counterexample.

## Proof 1: the exchange argument

This is the standard proof, and it is easier than it sounds. Take any best solution, and show that you can **swap** the greedy choice into it without making it worse.

> **Claim.** Always taking the meeting that ends first gives the largest number of meetings.
>
> 1. Let G be the meeting that ends first of all. Take any best solution, and let A be its first meeting.
> 2. G ends no later than A, because G ends first of all.
> 3. Replace A with G. The other meetings of the solution start after A ends, so they also start after G ends. Nothing clashes.
> 4. The number of meetings is the same. So there is a best solution that starts with G.
> 5. Remove all meetings that clash with G. What remains is the same kind of problem, only smaller, and the argument repeats.

In an interview, three sentences are enough: *"Take a best solution. Swap its first meeting for the one that ends first. That one ends no later, so nothing else is disturbed, and the count stays the same."*

## Proof 2: greedy stays ahead

Here you show that after each step the greedy solution is **at least as far** as any other. For *Jump game II*, "far" is the farthest position that can be reached with a given number of jumps:

```python
def fewest_jumps(jumps, show=False):
    count = end = farthest = 0
    for i in range(len(jumps) - 1):
        farthest = max(farthest, i + jumps[i])
        if i == end:                          # the range of `count` jumps is used up
            count, end = count + 1, farthest
            if show:
                print(f"with {count} jump(s) you reach any position up to {end}")
    return count

print(fewest_jumps([2, 3, 1, 1, 4, 1, 1], show=True))
```

```text
with 1 jump(s) you reach any position up to 2
with 2 jump(s) you reach any position up to 4
with 3 jump(s) you reach any position up to 8
3
```

With one jump, nobody gets beyond position 2. With two jumps, nobody gets beyond the farthest position that is reachable from 0 to 2. So at each number of jumps, greedy covers everything that any plan could cover. That means it cannot need more jumps than the best plan.

## When greedy fails

Look for a counterexample **before** you look for a proof. It takes a minute and is often enough. Use small inputs in which a tempting first choice blocks two good ones.

**Coins.** Taking the largest coin first works for Indian rupees and most real currencies, since they were designed that way. It fails for other sets of coins:

```python
def greedy_coins(coins, amount):
    used = []
    for c in sorted(coins, reverse=True):
        while amount >= c:
            amount -= c
            used.append(c)
    return used if amount == 0 else None

def best_coins(coins, amount):                # dynamic programming
    best = [[]] + [None] * amount
    for a in range(1, amount + 1):
        options = [best[a - c] + [c] for c in coins if c <= a and best[a - c] is not None]
        best[a] = min(options, key=len) if options else None
    return best[amount]

for coins, amount in [([1, 2, 5, 10, 20, 50], 93), ([1, 3, 4], 6), ([4, 6], 8)]:
    print(coins, amount, "greedy:", greedy_coins(coins, amount), " best:", best_coins(coins, amount))
```

```text
[1, 2, 5, 10, 20, 50] 93 greedy: [50, 20, 20, 2, 1]  best: [50, 20, 20, 2, 1]
[1, 3, 4] 6 greedy: [4, 1, 1]  best: [3, 3]
[4, 6] 8 greedy: None  best: [4, 4]
```

The third line is worse than the second. Greedy finds **no** answer although one exists.

**The knapsack.** You can carry 50 kg. If you may take *part* of an item (sand, oil), greedy by value per kilogram is optimal. If each item is all or nothing (paintings), it is not:

```python
items = [("A", 60, 10), ("B", 100, 20), ("C", 120, 30)]          # name, value, weight

def fractional(items, room):
    value = 0
    for name, v, w in sorted(items, key=lambda x: x[1] / x[2], reverse=True):
        part = min(w, room)
        value += v * part / w
        room -= part
    return value

def whole_greedy(items, room):
    value = 0
    for name, v, w in sorted(items, key=lambda x: x[1] / x[2], reverse=True):
        if w <= room:
            value, room = value + v, room - w
    return value

def whole_best(items, room):
    best = [0] * (room + 1)
    for name, v, w in items:
        for r in range(room, w - 1, -1):
            best[r] = max(best[r], best[r - w] + v)
    return best[room]

print("parts allowed:", fractional(items, 50))
print("whole items  : greedy", whole_greedy(items, 50), " best", whole_best(items, 50))
```

```text
parts allowed: 240.0
whole items  : greedy 160  best 220
```

A small change in the rules moves the problem from greedy to DP. With parts, there is never wasted room. With whole items, taking A leaves 20 kg empty, and greedy cannot take A back.

## Test it by machine

When you are not sure, compare greedy with a slow but certain solution on many small random inputs. This is a real working technique, and we used it to check the solutions on this site:

```python
import itertools
import random

def greedy_count(meetings, key):
    count, last = 0, float("-inf")
    for s, e in sorted(meetings, key=key):
        if s >= last:
            count, last = count + 1, e
    return count

def brute(meetings):                          # try every subset
    for size in range(len(meetings), 0, -1):
        for group in itertools.combinations(sorted(meetings), size):
            if all(a[1] <= b[0] for a, b in zip(group, group[1:])):
                return size
    return 0

def first_failure(key, rounds=300):
    rng = random.Random(1)
    for _ in range(rounds):
        m = [(s, s + rng.randint(1, 5)) for s in (rng.randint(0, 8) for _ in range(4))]
        if greedy_count(m, key) != brute(m):
            return sorted(m)
    return "no failure found"

print("by start:", first_failure(lambda m: m[0]))
print("by end  :", first_failure(lambda m: m[1]))
```

```text
by start: [(0, 1), (0, 4), (1, 4), (4, 6)]
by end  : no failure found
```

"No failure found" is not a proof. But a wrong strategy usually fails within a few hundred tries, and the failing input shows you *why*.

## Greedy or dynamic programming?

| | Greedy | Dynamic programming |
| --- | --- | --- |
| Looks at | One choice per step | All choices per state |
| Takes back a choice? | Never | It compares all of them |
| Needs | A proof of the greedy choice | Only optimal substructure |
| Typical cost | O(n log n) for sorting | States × choices |
| Example | Fractional knapsack, meetings | 0/1 knapsack, coin change |

Ask: ***can a choice that is good now hurt me later?*** For meetings, finishing earlier never hurts. For coins, taking a 4 can leave a remainder that is hard to pay. If you are in doubt and the input is small enough, use DP. It is right in both cases.

Weights are the usual switch. "The most meetings" is greedy. "The meetings with the highest total **pay**" is DP, because one well-paid long meeting can be worth more than three short ones.

## Common shapes of greedy

- **Sort and take**: meetings, cookies, arrows and balloons
- **Keep the best so far**: buying and selling a stock, jump game
- **Restart after a failure**: gas station, where every start before the failure is ruled out at once
- **Two passes**: candy, one pass for each neighbour
- **Extend a limit**: partition labels
- **Always take the smallest with a heap**: Huffman coding, joining ropes, Dijkstra, minimum spanning trees

The last shape is worth seeing in code. Joining two ropes costs the sum of their lengths. In which order is it cheapest?

```python
import heapq

def join_ropes(ropes):
    heap, cost = list(ropes), 0
    heapq.heapify(heap)
    while len(heap) > 1:
        a, b = heapq.heappop(heap), heapq.heappop(heap)   # always the two shortest
        cost += a + b
        heapq.heappush(heap, a + b)
    return cost

print(join_ropes([4, 3, 2, 6]))
```

```text
29
```

Ropes that are joined early are paid for again in each later join, so the short ones should go first. Exactly this idea, applied to letters and how often they occur, is **Huffman coding**, which is used in ZIP and JPEG files.

## In the interview: how it sounds

The question is *Gas station*.

**You:** "I start with an empty tank, and I need a station from which I can drive the whole circle. Trying each start is O(n²)."

**You:** "First, if all gas together is less than all costs together, it is impossible. If it is enough, there is an answer."

**You:** "Suppose I start at A and run dry on the way to B + 1. Could a station between A and B be a better start? I arrived there with a tank of at least zero. Starting there means exactly zero, so I would run dry at the same place or earlier. So I can skip all of them and try B + 1."

**Interviewer:** "And when you reach the end of the list, how do you know that the rest of the circle works?"

**You:** "Because the total is not negative, and all the parts that I skipped were negative. So the part from my start to the end has enough left over to cover them."

This is a proof in plain words. No symbols are needed. What matters is that you **say why the skipped options cannot win**.

## A real use

Operating systems choose the next process by a greedy rule such as "shortest first", which gives the lowest average waiting time. Network routers forward packets along shortest paths found by Dijkstra's algorithm. Kubernetes places containers on machines one at a time by a score. That is greedy without a guarantee, since perfect packing is far too slow to compute. A language model with greedy decoding always takes the most likely next token, and may miss a better sentence as a whole, for the same reason that coins fail. In practice a greedy result that is *good enough and instant* often beats a perfect one that arrives too late. Just say clearly which of the two you have.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| "It looks right" as the only reason | Give an exchange argument or test against brute force |
| Sorting by the wrong value | Try a small counterexample for each candidate order |
| Greedy for coins in general | DP, unless the coin set is known to work |
| Ignoring weights | Weighted scheduling needs DP |
| Showing only examples that work | Look for one that breaks it |

## Exercises

1. You have notes of 5, 10 and 20 rupees. Lemonade costs 5. Customers pay with one note each, in order. You start with no change. Can you serve everyone? Is it greedy, and why?
2. Find a counterexample to this rule for the 0/1 knapsack: "always take the most valuable item that fits".
3. Tasks have a duration and must run one after another. Which order gives the smallest average finishing time? Prove it.

<details><summary>Solution to exercise 1</summary>

```python
def lemonade(notes):
    five = ten = 0
    for n in notes:
        if n == 5:
            five += 1
        elif n == 10:
            five, ten = five - 1, ten + 1
        elif ten:                             # give 10 + 5 before 5 + 5 + 5
            five, ten = five - 1, ten - 1
        else:
            five -= 3
        if five < 0:
            return False
    return True

print(lemonade([5, 5, 5, 10, 20]), lemonade([5, 5, 10, 10, 20]))
```

Give the 10 first when you can, because a 10 is only useful as change for a 20, while a 5 is useful for everything. Keeping the more flexible note never hurts. That is the exchange argument.
</details>

<details><summary>Solution to exercise 2</summary>

Room for 10 kg. X has the value 100 and weighs 10 kg. Y and Z have the value 60 each and weigh 5 kg each. Greedy takes X and gets 100. The best is Y and Z with 120.
</details>

<details><summary>Solution to exercise 3</summary>

Shortest first. Suppose that in some order a longer task L stands directly before a shorter one S. Swap them. The tasks before and after finish at the same times as before. The pair started at time t: before the swap they finished at t + L and t + L + S, and after it at t + S and t + S + L. Since S < L, the sum got smaller. So any order with a longer task directly before a shorter one can be improved, and only the sorted order cannot.
</details>

## Problems to practise

```problems
greedy
```

```questions
[B] What is a greedy algorithm?
It builds a solution step by step, takes the choice that looks best at each step, and never changes an earlier choice.
[B] Give an example where greedy works and one where it fails.
It works for the most meetings in one room, sorted by end time. It fails for the fewest coins with 1, 3 and 4 for the amount 6: greedy takes 4 + 1 + 1, and the best is 3 + 3.
[B] Which two properties make greedy correct?
The greedy choice property, meaning that some best solution contains the greedy choice, and optimal substructure, meaning that the rest is a smaller problem of the same kind.
[I] What is an exchange argument?
A proof that takes any best solution and swaps the greedy choice into it without making it worse. Repeating this turns the best solution into the greedy one, so the greedy one is also best.
[I] How do you choose between greedy and dynamic programming?
Ask whether a choice that is good now can hurt later. If it can, as with whole items in a knapsack or weighted meetings, use DP. If you can prove that it cannot, greedy is simpler and faster.
[I] Why is the fractional knapsack greedy and the 0/1 knapsack not?
With parts allowed, the room is always filled completely with the best value per kilogram. With whole items, an early choice can leave room that nothing fills, and greedy cannot undo it.
[A] Prove that in the gas station problem no station before the failure can be the start.
If a trip from A first fails on the way to B + 1, then at every station between them the tank was at least zero. Starting at such a station gives a tank that is not larger at any later point, so it also fails by B + 1. Thus the next candidate is B + 1. If the total gas covers the total cost, the last candidate completes the circle.
[A] Greedy for set cover is not optimal. Why is it still used?
Finding the best set cover is NP-hard. Taking the set that covers the most new elements each time gives a result within a factor of about ln(n) of the best, runs fast, and in general no polynomial algorithm can do essentially better unless P = NP. When you use it, say that it is an approximation.
```

```quiz
[
  {"q": "What is the fastest way to reject a greedy idea?", "options": ["A long proof", "One small counterexample", "A larger test"], "answer": 1, "why": "A single failing input is enough."},
  {"q": "Meetings now have different pay and you want the highest total. What fits?", "options": ["Greedy by end time", "Greedy by pay", "Dynamic programming"], "answer": 2, "why": "One valuable long meeting can beat several short ones, so you must compare."},
  {"q": "An exchange argument shows that...", "options": ["Greedy is fast", "The greedy choice can replace another choice at no loss", "All solutions are equal"], "answer": 1, "why": "So some best solution contains the greedy choice."}
]
```
