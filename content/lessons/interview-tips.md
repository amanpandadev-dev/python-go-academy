In a coding interview, the interviewer judges **how you think** as much as whether your code works. A clear, structured approach earns credit even when you do not reach the optimal solution. Practise this routine until it is automatic.

## The six steps

1. **Understand (2–3 minutes).** Repeat the problem in your own words. Ask about the input size, value ranges, duplicates, negative numbers, empty input, and what to return when there is no answer. Write down one or two examples, including an edge case.
2. **Brute force first (1–2 minutes).** Describe the simplest correct idea and its Big-O out loud, even if it is slow. It proves you understand the problem and gives you something to improve.
3. **Optimise (5–10 minutes).** Look for the bottleneck. Ask: would sorting help? A hash map? Two pointers? Is it a graph? Do sub-problems repeat? Use the pattern table below. Agree on the approach with the interviewer before coding.
4. **Code (15–20 minutes).** Write clean code with clear names. Talk as you go: "this map remembers indexes I have seen". Use helper functions for separate steps.
5. **Test (3–5 minutes).** Walk through your example line by line, tracking variables. Then try the edge cases: empty, one item, all equal, very large.
6. **Analyse.** State the final time and space complexity, including recursion stack space, and mention possible further improvements.

## Which pattern fits?

| Clue in the problem | Try |
| --- | --- |
| "Find a pair / count / seen before" | Hash map or set |
| Sorted array, or sorting is allowed | Two pointers, binary search |
| "Contiguous subarray / substring", longest or shortest | Sliding window |
| "Subarray sum equals k" with negatives | Prefix sums + hash map |
| "Next greater / smaller" | Monotonic stack |
| "Top k", "k-th largest", streaming minimum | Heap |
| Tree problems | DFS recursion; BFS for levels |
| Shortest path, unweighted | BFS |
| Weighted shortest path | Dijkstra |
| Dependencies, ordering | Topological sort |
| Connected groups, merging sets | Union-find or DFS |
| "All combinations / permutations" | Backtracking |
| "Number of ways", "min cost", "max profit" | Dynamic programming |
| Input up to about 20 | Exponential is acceptable |

## What to say when you are stuck

- "Let me try a smaller example by hand and look for a pattern."
- "The brute force is O(n²) because of this inner search. Could a hash map make that search O(1)?"
- "Would it help if the input were sorted?"
- Ask for a hint politely. Taking a hint and running with it is much better than silence.

## Language-specific tips

::: python
- Use the standard library confidently: `collections.Counter`, `defaultdict`, `deque`, `heapq`, `bisect`, `itertools`, `functools.cache`.
- Know the costs: `list.pop(0)` and `x in list` are O(n).
- Use `float("inf")` for "infinity" in min/max problems.
- Recursion deeper than about 1,000 calls fails; say so and offer an iterative version.
- Readable beats clever: a clear loop is better than a puzzling one-liner.
:::

::: go
- Know the standard library: `sort`, `slices`, `maps`, `strings`, `strconv`, `container/heap`, `math`.
- Use `math.MaxInt` / `math.MinInt` for "infinity", and the built-in `min` and `max` (Go 1.21+).
- Remember `x = append(x, ...)`, and that sub-slices share memory.
- For recursion with closures, declare the function variable first: `var dfs func(int)`.
- Handle errors explicitly even in interview code if the problem involves parsing; it shows good habits.
:::

## Behavioural basics

- Prepare short stories with the **STAR** shape: Situation, Task, Action, Result.
- Have examples ready of a bug you fixed, a disagreement you resolved, something you learned quickly, and a project you are proud of.
- Ask the interviewer a real question at the end: about the team, the code base or how success is measured.

## A practice plan

1. Work through the practice problems one pattern at a time: arrays, hashing, lists, trees, then DP.
2. For each one, set a 25-minute timer, talk out loud, and write the Big-O before looking at the solution.
3. Revisit the ones you missed after three days, then after a week.
4. Do at least three mock interviews with a friend, taking turns as interviewer.
