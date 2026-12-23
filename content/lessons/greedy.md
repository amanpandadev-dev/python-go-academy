A **greedy** algorithm builds a solution step by step, always taking the choice that looks best right now, and never going back. When it works, it is simple and fast. The hard part is knowing **when** it works: you must be able to argue that a locally best choice never ruins the overall answer.

## The problem it solves

Many decisions depend on each other. If you wanted to check all combinations of 50 appointments, the sun would have burned out before you finished. Sometimes there is a wonderfully simple way: at every step, take what looks best *right now*, and never look back.

**An analogy.** You give change for 93 rupees. Nobody calculates all the possibilities. You take the largest note that fits, 50, then 20, 20, 2, 1. Done, and it is optimal. A **greedy** algorithm works like a cashier.

But beware: with other coins, the same rule goes wrong. If there were only coins of 1, 3 and 4, you would pay 6 as 4 + 1 + 1, although 3 + 3 is better. So the real work with greedy algorithms is not the code. It is the question: *why is this allowed?*

## When greedy works, and when it fails

- **Works:** picking the most meetings in one room (always take the meeting that ends first), making change with Indian or US coins, Huffman coding, Dijkstra, Kruskal.
- **Fails:** making change for 6 with coins {1, 3, 4}. Greedy takes 4 + 1 + 1 (3 coins), but 3 + 3 (2 coins) is better. That problem needs dynamic programming.

A common proof idea is the **exchange argument**: take any optimal solution, swap in the greedy choice, and show the result is no worse.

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

## Three rules, one winner

You want to put as many meetings as possible into one room. Three rules sound sensible. Try them on examples before you believe one of them:

```go
package main

import (
    "fmt"
    "slices"
)

type M struct{ From, To int }

func plan(ms []M, less func(a, b M) int) int {
    ms = slices.Clone(ms)
    slices.SortStableFunc(ms, less)
    var taken []M
    for _, m := range ms {
        if !slices.ContainsFunc(taken, func(t M) bool { return m.From < t.To && t.From < m.To }) {
            taken = append(taken, m)
        }
    }
    return len(taken)
}

func main() {
    rules := []struct {
        name string
        less func(a, b M) int
    }{
        {"starts first", func(a, b M) int { return a.From - b.From }},
        {"shortest    ", func(a, b M) int { return (a.To - a.From) - (b.To - b.From) }},
        {"ends first  ", func(a, b M) int { return a.To - b.To }},
    }
    day1 := []M{{0, 10}, {1, 3}, {4, 6}, {7, 9}}
    day2 := []M{{0, 5}, {4, 7}, {6, 11}}
    for _, r := range rules {
        fmt.Println(r.name, plan(day1, r.less), plan(day2, r.less))
    }
}
```

```text
starts first 1 2
shortest     3 1
ends first   3 2
```

"Starts first" fails because of one long meeting that begins early. "Shortest" fails when a short one lies across two longer ones. Only "ends first" is always right, and there is a reason for it. Whatever ends first leaves the most time for the rest. In every perfect plan, you can exchange the first meeting for the one that ends first, and nothing gets worse. This is the **exchange argument**, and it is the usual proof.

If you find no proof, look for a counterexample with a small program. Compare your rule with "try everything" on random small inputs:

```go
package main

import (
    "fmt"
    "math"
    "slices"
)

func greedy(coins []int, amount int) (n int) {
    for _, c := range slices.Backward(coins) {
        n += amount / c
        amount %= c
    }
    return n
}

func best(coins []int, amount int) int {
    dp := make([]int, amount+1)
    for a := 1; a <= amount; a++ {
        dp[a] = math.MaxInt - 1
        for _, c := range coins {
            if c <= a {
                dp[a] = min(dp[a], dp[a-c]+1)
            }
        }
    }
    return dp[amount]
}

func main() {
    for _, coins := range [][]int{{1, 2, 5, 10, 20, 50}, {1, 3, 4}} {
        wrong := 0
        for a := range 200 {
            if greedy(coins, a) != best(coins, a) {
                if wrong++; wrong == 1 {
                    fmt.Println(coins, "first wrong at", a)
                }
            }
        }
        fmt.Println(coins, "wrong for", wrong, "of 200 amounts")
    }
}
```

```text
[1 2 5 10 20 50] wrong for 0 of 200 amounts
[1 3 4] first wrong at 6
[1 3 4] wrong for 49 of 200 amounts
```

## Sorting is half the work

Nearly every greedy algorithm begins with a sort. The question is always the same: *by what?* By the end, by the ratio of value to weight, by the deadline, by the size. If you have found the right order, a simple loop does the rest. So the usual cost is O(n log n).

## Real-world use: spreading work over servers

Eight jobs of different length, three servers. When are all of them finished? Finding the perfect answer is extremely expensive. Two greedy rules come close:

```go
package main

import (
    "fmt"
    "slices"
)

func finish(jobs []int, servers int) int {
    load := make([]int, servers)
    for _, j := range jobs {
        i := 0 // always the one with the least work
        for k := range load {
            if load[k] < load[i] {
                i = k
            }
        }
        load[i] += j
    }
    return slices.Max(load)
}

func main() {
    jobs := []int{2, 3, 4, 6, 2, 2, 7, 10}
    fmt.Println("as they come: ", finish(jobs, 3))
    slices.Sort(jobs)
    slices.Reverse(jobs)
    fmt.Println("longest first:", finish(jobs, 3), "| cannot be better than", 36/3)
}
```

```text
as they come:  16
longest first: 12 | cannot be better than 12
```

"Longest first" is proven to be never more than a third worse than perfect. In practice, this is often the right attitude: a good answer in a millisecond beats a perfect one next week. The scheduler of Kubernetes decides like this too. It takes one pod after the other, scores the machines, and takes the best one. It does not calculate a perfect plan for everybody.

## Exercises

1. Find the minimum number of arrows to burst balloons given as intervals.
2. Assign cookies to children to satisfy the most children.
3. Gas station: find the start index that lets you drive around the circuit.
4. Find the minimum number of platforms a railway station needs.

<details><summary>Solution to exercise 1</summary>

```go
package main

import (
    "cmp"
    "fmt"
    "math"
    "slices"
)

func arrows(b [][2]int) (n int) {
    slices.SortFunc(b, func(x, y [2]int) int { return cmp.Compare(x[1], y[1]) })
    last := math.MinInt
    for _, x := range b {
        if n == 0 || x[0] > last {
            n++
            last = x[1] // shoot as far to the right as this balloon allows
        }
    }
    return n
}

func main() { fmt.Println(arrows([][2]int{{10, 16}, {2, 8}, {1, 6}, {7, 12}})) }
```

```text
2
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "fmt"
    "slices"
)

func happy(children, cookies []int) (n int) {
    slices.Sort(children)
    slices.Sort(cookies)
    for _, c := range cookies {
        if n < len(children) && c >= children[n] {
            n++
        }
    }
    return n
}

func main() { fmt.Println(happy([]int{1, 2, 3}, []int{1, 1}), happy([]int{1, 2}, []int{3, 1, 2})) }
```

```text
1 2
```

The smallest cookie that is enough goes to the most modest child.

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

func station(gas, cost []int) int {
    total, tank, start := 0, 0, 0
    for i := range gas {
        d := gas[i] - cost[i]
        total += d
        if tank += d; tank < 0 {
            start, tank = i+1, 0 // no station up to here can be the start
        }
    }
    if total < 0 {
        return -1
    }
    return start
}

func main() {
    fmt.Println(station([]int{1, 2, 3, 4, 5}, []int{3, 4, 5, 1, 2}), station([]int{2}, []int{3}))
}
```

```text
3 -1
```

If you fail between A and B, every start in between fails as well: you would have arrived there with fuel left over, and it was still not enough.

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import (
    "fmt"
    "slices"
)

func platforms(arrive, leave []int) (most int) {
    slices.Sort(arrive)
    slices.Sort(leave)
    now, j := 0, 0
    for _, a := range arrive {
        for leave[j] < a {
            now--
            j++
        }
        now++
        most = max(most, now)
    }
    return most
}

func main() {
    fmt.Println(platforms([]int{900, 940, 950, 1100, 1500, 1800}, []int{910, 1200, 1120, 1130, 1900, 2000}))
}
```

```text
3
```

Which train leaves does not matter, only *how many* are there. So both lists may be sorted independently.

</details>

```questions
[B] What is a greedy algorithm?
One that takes the choice that looks best at each step and never takes it back.
[B] Does the greedy method always give the best result?
No. It has to be proven for each problem. For coins of 1, 3 and 4, it fails with the amount 6.
[I] Which rule fits the most meetings into one room?
Always take the meeting that ends first among those that still fit. It leaves the most time for the others.
[I] What is an exchange argument?
A proof that shows: any optimal solution can be changed step by step into the greedy one without getting worse.
[I] How do you find out quickly whether a greedy rule is wrong?
Compare it with a program that tries everything on many small random inputs. One difference is enough.
[I] What is the difference between greedy and dynamic programming?
Greedy decides once and moves on. Dynamic programming compares all choices by using stored answers of smaller problems.
[I] How do you know a greedy algorithm is correct?
Prove two things: the greedy choice is part of some optimal solution (often by an exchange argument), and after making it, what remains is a smaller instance of the same problem. If you cannot, look for a counterexample, and fall back to dynamic programming.
[A] When do you use greedy although it is not optimal?
When the perfect solution is too expensive and a bound on the error is known or the result is good enough, for example when distributing jobs over servers.
```

```quiz
[
  {"q": "To fit the most meetings in one room, sort by...", "options": ["Start time", "End time", "Length"], "answer": 1, "why": "Finishing early leaves the most room for the rest."},
  {"q": "What does slices.Reverse do?", "options": ["Returns a reversed copy", "Reverses the slice in place", "Sorts descending"], "answer": 1, "why": "It changes the slice itself."},
  {"q": "Is greedy coin change always optimal?", "options": ["Yes", "No; only for some coin systems", "Only in Go"], "answer": 1, "why": "Coins {1, 3, 4} and amount 6 break it."}
]
```
