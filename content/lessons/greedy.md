A **greedy** algorithm builds a solution step by step, always taking the choice that looks best right now, and never going back. When it works, it is simple and fast. The hard part is knowing **when** it works: you must be able to argue that a locally best choice never ruins the overall answer.

## When greedy works, and when it fails

- **Works:** picking the most meetings in one room (always take the meeting that ends first), making change with Indian or US coins, Huffman coding, Dijkstra, Kruskal.
- **Fails:** making change for 6 with coins {1, 3, 4}. Greedy takes 4 + 1 + 1 (3 coins), but 3 + 3 (2 coins) is better. That problem needs dynamic programming.

A common proof idea is the **exchange argument**: take any optimal solution, swap in the greedy choice, and show the result is no worse.

::: python
## Interval scheduling: most meetings in one room

Sort by end time and take every meeting that starts after the last chosen one ends.

```python
def max_meetings(meetings):               # (start, end) pairs
    chosen, last_end = [], float("-inf")
    for start, end in sorted(meetings, key=lambda m: m[1]):
        if start >= last_end:
            chosen.append((start, end))
            last_end = end
    return chosen

print(max_meetings([(1, 3), (2, 5), (4, 6), (6, 7), (5, 8), (8, 9)]))
```

## Jump game and the cost of being greedy

```python
def can_reach_end(jumps):                 # jumps[i] = max steps forward from i
    reach = 0
    for i, j in enumerate(jumps):
        if i > reach:
            return False                  # stuck before i
        reach = max(reach, i + j)
    return True

def greedy_coins(amount, coins):          # correct only for "canonical" coin systems
    used = []
    for c in sorted(coins, reverse=True):
        while amount >= c:
            amount -= c
            used.append(c)
    return used

print(can_reach_end([2, 3, 1, 1, 4]), can_reach_end([3, 2, 1, 0, 4]))
print(greedy_coins(93, [1, 2, 5, 10, 20, 50]), greedy_coins(6, [1, 3, 4]))   # the second is not optimal
```

## Merging intervals

```python
def merge(intervals):
    out = []
    for s, e in sorted(intervals):
        if out and s <= out[-1][1]:
            out[-1][1] = max(out[-1][1], e)     # overlaps: extend
        else:
            out.append([s, e])
    return out

print(merge([(1, 3), (2, 6), (8, 10), (9, 12), (15, 18)]))
```

```quiz-python
[
  {"q": "To fit the most meetings in one room, sort by...", "options": ["Start time", "End time", "Length"], "answer": 1, "why": "Finishing early leaves the most room for the rest."},
  {"q": "Greedy change for 6 with coins {1, 3, 4} gives 3 coins. The best is...", "options": ["3 coins", "2 coins", "1 coin"], "answer": 1, "why": "3 + 3; greedy is not always optimal."},
  {"q": "What does merge([(1,3),(2,6)]) return?", "options": ["[[1, 3], [2, 6]]", "[[1, 6]]", "[[2, 3]]"], "answer": 1, "why": "Overlapping intervals combine."}
]
```
:::

::: go
## Interval scheduling: most meetings in one room

```go
package main

import (
    "fmt"
    "sort"
)

func maxMeetings(meetings [][2]int) [][2]int {
    sort.Slice(meetings, func(i, j int) bool { return meetings[i][1] < meetings[j][1] })
    var chosen [][2]int
    lastEnd := -1 << 31
    for _, m := range meetings {
        if m[0] >= lastEnd {
            chosen = append(chosen, m)
            lastEnd = m[1]
        }
    }
    return chosen
}

func main() {
    fmt.Println(maxMeetings([][2]int{{1, 3}, {2, 5}, {4, 6}, {6, 7}, {5, 8}, {8, 9}}))
}
```

## Jump game and greedy coins

```go
package main

import (
    "fmt"
    "slices"
)

func canReachEnd(jumps []int) bool {
    reach := 0
    for i, j := range jumps {
        if i > reach {
            return false
        }
        reach = max(reach, i+j)
    }
    return true
}

func greedyCoins(amount int, coins []int) []int { // correct only for canonical coin systems
    c := slices.Clone(coins)
    slices.Sort(c)
    slices.Reverse(c)
    var used []int
    for _, coin := range c {
        for amount >= coin {
            amount -= coin
            used = append(used, coin)
        }
    }
    return used
}

func main() {
    fmt.Println(canReachEnd([]int{2, 3, 1, 1, 4}), canReachEnd([]int{3, 2, 1, 0, 4}))
    fmt.Println(greedyCoins(93, []int{1, 2, 5, 10, 20, 50}), greedyCoins(6, []int{1, 3, 4}))
}
```

## Merging intervals

```go
package main

import (
    "fmt"
    "sort"
)

func merge(intervals [][2]int) [][2]int {
    sort.Slice(intervals, func(i, j int) bool { return intervals[i][0] < intervals[j][0] })
    var out [][2]int
    for _, iv := range intervals {
        if n := len(out); n > 0 && iv[0] <= out[n-1][1] {
            out[n-1][1] = max(out[n-1][1], iv[1])
        } else {
            out = append(out, iv)
        }
    }
    return out
}

func main() {
    fmt.Println(merge([][2]int{{1, 3}, {2, 6}, {8, 10}, {9, 12}, {15, 18}}))
}
```

```quiz-go
[
  {"q": "To fit the most meetings in one room, sort by...", "options": ["Start time", "End time", "Length"], "answer": 1, "why": "Finishing early leaves the most room for the rest."},
  {"q": "What does slices.Reverse do?", "options": ["Returns a reversed copy", "Reverses the slice in place", "Sorts descending"], "answer": 1, "why": "It changes the slice itself."},
  {"q": "Is greedy coin change always optimal?", "options": ["Yes", "No; only for some coin systems", "Only in Go"], "answer": 1, "why": "Coins {1, 3, 4} and amount 6 break it."}
]
```
:::

## Practice

1. Find the minimum number of arrows to burst balloons given as intervals.
2. Assign cookies to children to satisfy the most children.
3. Gas station: find the start index that lets you drive around the circuit.
4. Find the minimum number of platforms a railway station needs.

## Interview questions

<details><summary>How do you know a greedy algorithm is correct?</summary>

Prove two things: the greedy choice is part of some optimal solution (often by an exchange argument), and after making it, what remains is a smaller instance of the same problem. If you cannot, look for a counterexample, and fall back to dynamic programming.
</details>
