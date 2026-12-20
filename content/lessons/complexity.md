The time and space costs you are expected to know without thinking. n is the number of items.

## Growth at a glance

| Big-O | n = 10 | n = 1,000 | n = 1,000,000 | Fine up to about (1 second) |
| --- | --- | --- | --- | --- |
| O(1) | 1 | 1 | 1 | Any n |
| O(log n) | 3 | 10 | 20 | Any n |
| O(n) | 10 | 1,000 | 10⁶ | 10⁸ |
| O(n log n) | 33 | 10⁴ | 2 × 10⁷ | 10⁶–10⁷ |
| O(n²) | 100 | 10⁶ | 10¹² | 10⁴ |
| O(n³) | 1,000 | 10⁹ | 10¹⁸ | 500 |
| O(2ⁿ) | 1,024 | huge | huge | 20–25 |
| O(n!) | 3.6 × 10⁶ | huge | huge | 10–11 |

The last column is a handy reverse rule: read the input limits in a problem to guess the expected complexity. n ≤ 20 hints at backtracking; n ≤ 10⁵ hints at O(n log n) or better.

::: python
## Python built-ins

| Operation | list | dict / set | deque |
| --- | --- | --- | --- |
| Index `a[i]` | O(1) | — | O(n) |
| Append / add | O(1)* | O(1)† | O(1) both ends |
| Pop from end | O(1) | — | O(1) both ends |
| Insert / pop at front | O(n) | — | O(1) |
| `x in c` | O(n) | O(1)† | O(n) |
| Delete by value / key | O(n) | O(1)† | O(n) |
| Slice of k items | O(k) | — | — |
| Sort | O(n log n) | — | — |
| `min`, `max`, `sum` | O(n) | O(n) | O(n) |

\* amortised † average

| Other | Cost |
| --- | --- |
| `heapq.heappush`, `heappop` | O(log n) |
| `heapq.heapify` | O(n) |
| `bisect.bisect_left` | O(log n) |
| `bisect.insort` | O(n) (the shift) |
| `"".join(parts)` | O(total length) |
| `str` concatenation in a loop | O(n²) |
| `sorted`, `list.sort` | O(n log n) |
:::

::: go
## Go built-ins

| Operation | slice | map | container/list |
| --- | --- | --- | --- |
| Index `s[i]` | O(1) | — | O(n) |
| `append` / insert | O(1)* | O(1)† | O(1) at either end |
| Remove from end | O(1) | — | O(1) |
| Insert / remove at front | O(n) | — | O(1) |
| Find a value | O(n) | O(1)† by key | O(n) |
| Delete | O(n) | O(1)† | O(1) given the element |
| Sub-slice `s[i:j]` | O(1) (shares) | — | — |
| `slices.Sort` | O(n log n) | — | — |

\* amortised † average

| Other | Cost |
| --- | --- |
| `heap.Push`, `heap.Pop` | O(log n) |
| `heap.Init` | O(n) |
| `slices.BinarySearch`, `sort.Search` | O(log n) |
| `slices.Insert` | O(n) |
| `strings.Builder` | O(total length) |
| `+=` on strings in a loop | O(n²) |
| `[]rune(s)`, `len([]rune(s))` | O(n) |
:::

## Data structures

| Structure | Access | Search | Insert | Delete | Notes |
| --- | --- | --- | --- | --- | --- |
| Array / list / slice | O(1) | O(n) | O(n) | O(n) | O(1) at the end |
| Linked list | O(n) | O(n) | O(1)* | O(1)* | *at a known node |
| Stack / queue | — | O(n) | O(1) | O(1) | |
| Hash table | — | O(1) avg | O(1) avg | O(1) avg | O(n) worst |
| Balanced BST | O(log n) | O(log n) | O(log n) | O(log n) | Keeps order |
| Binary heap | O(1) min | O(n) | O(log n) | O(log n) | Pop min |

## Algorithms

| Algorithm | Time | Space |
| --- | --- | --- |
| Binary search | O(log n) | O(1) |
| Merge sort | O(n log n) | O(n) |
| Quick sort | O(n log n) avg, O(n²) worst | O(log n) |
| Heap sort | O(n log n) | O(1) |
| Counting sort | O(n + k) | O(k) |
| BFS, DFS | O(V + E) | O(V) |
| Dijkstra (heap) | O((V + E) log V) | O(V) |
| Topological sort | O(V + E) | O(V) |
| Union-find (both optimisations) | ~O(1) per operation | O(V) |
| Two pointers, sliding window | O(n) | O(1) to O(k) |
| Subsets / permutations | O(n · 2ⁿ) / O(n · n!) | O(n) |
