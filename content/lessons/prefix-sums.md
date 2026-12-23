A **prefix sum** array stores running totals: `prefix[i]` is the sum of the first `i` items. Once it is built in O(n), the sum of any range `[l, r)` is `prefix[r] - prefix[l]`, in O(1). Combined with a hash map, prefix sums also count subarrays with a given sum in O(n).

```text
nums:    [ 3,  1,  4,  1,  5]
prefix:  [0, 3,  4,  8,  9, 14]
sum of nums[1:4] = prefix[4] - prefix[1] = 9 - 3 = 6   (1 + 4 + 1)
```

The extra 0 at the start means the sum from the beginning needs no special case.

## The problem it solves

"How much did we sell from the 3rd to the 17th?" Add up 15 numbers, done. But if a dashboard asks a thousand such questions about ten years of data, you add the same numbers again and again.

**An analogy.** Think of the kilometre stones along a road. Nobody has written down the distance between every two villages. There is only one number at each stone: the distance from the *beginning*. If you want to know how far it is from stone 40 to stone 65, you calculate 65 - 40, and you are finished. **Prefix sums** are such stones for your data. You go through once and write down the running total, and then every question costs one subtraction.

## Range sums

```go
package main

import "fmt"

func main() {
    nums := []int{3, 1, 4, 1, 5}
    prefix := make([]int, len(nums)+1)
    for i, x := range nums {
        prefix[i+1] = prefix[i] + x
    }
    rangeSum := func(l, r int) int { return prefix[r] - prefix[l] } // sum of nums[l:r]
    fmt.Println(prefix, rangeSum(1, 4), rangeSum(0, 5))
}
```

## Count subarrays that sum to k

```go
package main

import "fmt"

func subarraySum(nums []int, k int) int {
    seen := map[int]int{0: 1} // the empty prefix
    total, count := 0, 0
    for _, x := range nums {
        total += x
        count += seen[total-k]
        seen[total]++
    }
    return count
}

func main() {
    fmt.Println(subarraySum([]int{1, 1, 1}, 2), subarraySum([]int{3, 4, 7, 2, -3, 1, 4, 2}, 7))
}
```

## 2D prefix sums

```go
package main

import "fmt"

func main() {
    grid := [][]int{{1, 2, 3}, {4, 5, 6}, {7, 8, 9}}
    R, C := len(grid), len(grid[0])
    P := make([][]int, R+1)
    for i := range P {
        P[i] = make([]int, C+1)
    }
    for r := 0; r < R; r++ {
        for c := 0; c < C; c++ {
            P[r+1][c+1] = grid[r][c] + P[r][c+1] + P[r+1][c] - P[r][c]
        }
    }
    rect := func(r1, c1, r2, c2 int) int {
        return P[r2+1][c2+1] - P[r1][c2+1] - P[r2+1][c1] + P[r1][c1]
    }
    fmt.Println(rect(1, 1, 2, 2)) // 28
}
```

## The extra zero

```go
package main

import "fmt"

func prefix(a []int) []int {
    p := make([]int, len(a)+1) // p[0] = 0: before the first element
    for i, x := range a {
        p[i+1] = p[i] + x
    }
    return p
}

func main() {
    sales := []int{5, 3, 8, 1, 4}
    p := prefix(sales)
    fmt.Println(p)
    fmt.Println("days 1 to 3:", p[4]-p[1]) // sales[1] + sales[2] + sales[3]
    fmt.Println("everything: ", p[5]-p[0])
}
```

```text
[0 5 8 16 17 21]
days 1 to 3: 12
everything:  21
```

`p[i]` means "the sum of the first i elements". So the sum of `a[i:j]` is `p[j] - p[i]`, with exactly the same limits as a Go slice. The zero at the beginning removes the special case for ranges that start at the front. Without it, you would write `if i > 0` everywhere.

## With negative numbers and a map

How many ranges have the sum k? A sliding window fails here if there are negative numbers. With the stones, it is a different question: "At how many earlier stones was the number exactly k smaller?"

```go
package main

import "fmt"

func count(a []int, k int) (n int) {
    seen := map[int]int{0: 1} // the stone before the beginning
    sum := 0
    for _, x := range a {
        sum += x
        n += seen[sum-k]
        seen[sum]++
    }
    return n
}

func main() {
    fmt.Println(count([]int{1, 2, 3}, 3), count([]int{1, -1, 1}, 1), count([]int{0, 0}, 0))
}
```

```text
2 3 3
```

First look, then enter. If you swap the two lines, an empty range counts as well when k is 0.

## The other direction: many changes

Now there are not many questions, but many *changes*: "from day 3 to day 7, 10 guests more". Do not change every day. Note only where it begins and where it ends. At the end, one running total gives you all the days:

```go
package main

import "fmt"

func main() {
    const days = 8
    diff := make([]int, days+1)
    for _, b := range []struct{ from, to, guests int }{{1, 3, 10}, {2, 5, 20}, {5, 7, 5}} {
        diff[b.from] += b.guests
        diff[b.to] -= b.guests // leaves on this day
    }
    guests := 0
    for d := range days {
        guests += diff[d]
        fmt.Print("day ", d, ": ", guests, "  ")
    }
    fmt.Println()
}
```

```text
day 0: 0  day 1: 10  day 2: 30  day 3: 20  day 4: 20  day 5: 5  day 6: 5  day 7: 0
```

With this **difference array**, each booking costs two steps, no matter whether it lasts a night or a year. "Is the hotel ever overbooked?" is then a single pass.

## Real-world use: counters that only go up

You have used this idea already, in the lesson about metrics. A Prometheus counter such as `requests_total` is nothing else than a prefix sum over time. The program only ever counts up. The question "how many requests were there between 14:00 and 14:05?" is a subtraction of two values. That is why you can ask about any time range later, and why a missed measurement does no harm. If the program had sent "requests in the last 10 seconds" instead, a lost packet would be a lost truth.

## Exercises

1. Find the index where the sum of items to the left equals the sum to the right (pivot index).
2. Product of the array except self, without division (prefix and suffix products).
3. Count subarrays whose sum is divisible by k.
4. Answer many "how many 1s in this rectangle?" queries on a grid.

<details><summary>Solution to exercise 1</summary>

```go
package main

import "fmt"

func pivot(a []int) int {
    total := 0
    for _, x := range a {
        total += x
    }
    left := 0
    for i, x := range a {
        if left == total-left-x {
            return i
        }
        left += x
    }
    return -1
}

func main() { fmt.Println(pivot([]int{1, 7, 3, 6, 5, 6}), pivot([]int{1, 2, 3})) }
```

```text
3 -1
```

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import "fmt"

func products(a []int) []int {
    out := make([]int, len(a))
    left := 1
    for i, x := range a {
        out[i] = left
        left *= x
    }
    right := 1
    for i := len(a) - 1; i >= 0; i-- {
        out[i] *= right
        right *= a[i]
    }
    return out
}

func main() { fmt.Println(products([]int{1, 2, 3, 4}), products([]int{2, 0, 5})) }
```

```text
[24 12 8 6] [0 10 0]
```

It also works with a zero in it, where dividing the total product would fail.

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import "fmt"

func divisible(a []int, k int) (n int) {
    seen := map[int]int{0: 1}
    rest := 0
    for _, x := range a {
        rest = ((rest+x)%k + k) % k // never negative
        n += seen[rest]
        seen[rest]++
    }
    return n
}

func main() { fmt.Println(divisible([]int{4, 5, 0, -2, -3, 1}, 5)) }
```

```text
7
```

If two stones have the same rest, the distance between them is divisible by k.

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import "fmt"

type Grid [][]int

func NewGrid(g [][]int) Grid {
    p := make(Grid, len(g)+1)
    p[0] = make([]int, len(g[0])+1)
    for r, row := range g {
        p[r+1] = make([]int, len(row)+1)
        for c, x := range row {
            p[r+1][c+1] = x + p[r][c+1] + p[r+1][c] - p[r][c]
        }
    }
    return p
}

// Count returns the ones in rows r1..r2-1 and columns c1..c2-1.
func (p Grid) Count(r1, c1, r2, c2 int) int {
    return p[r2][c2] - p[r1][c2] - p[r2][c1] + p[r1][c1]
}

func main() {
    g := NewGrid([][]int{{1, 0, 1}, {1, 1, 0}, {0, 1, 1}})
    fmt.Println(g.Count(0, 0, 3, 3), g.Count(1, 1, 3, 3), g.Count(0, 2, 1, 3))
}
```

```text
6 3 1
```

The corner at the top left was subtracted twice, so it has to be added once again.

</details>

```questions
[B] What is a prefix sum?
The running total up to a certain place. With all of them stored, the sum of any range is one subtraction.
[B] What do preparation and questions cost?
The preparation is O(n) once. After that, each question is O(1).
[B] Why does the array have one element more?
The first entry is 0, the sum of nothing. So ranges that start at the beginning are no special case.
[I] What is a difference array?
The reverse idea: note a change only at the beginning and behind the end of a range, and calculate the values with one running total afterwards.
[I] What is the disadvantage of prefix sums?
If one value changes, all later sums are wrong. For data that changes often, use a Fenwick tree or a segment tree.
[I] What does the map in "count ranges with sum k" store?
How often each running total has occurred so far. A range with the sum k ends here for each earlier total of sum - k.
[I] Why does subarray-sum-equals-k need a hash map rather than a sliding window?
With negative numbers, growing the window can decrease the sum, so the window rule "shrink when too big" breaks. Prefix sums with a map work for any integers.
[A] How do you support both changes and range questions quickly?
With a Fenwick tree. Both operations cost O(log n), because every entry covers a section whose length is a power of two.
```

```quiz
[
  {"q": "How long does building a prefix array take?", "options": ["O(1)", "O(n)", "O(n²)"], "answer": 1, "why": "One pass over the input."},
  {"q": "What does seen[total-k] return when the key is missing?", "options": ["A panic", "0", "-1"], "answer": 1, "why": "Missing map keys read as the zero value."},
  {"q": "After building it, a range sum query costs...", "options": ["O(1)", "O(log n)", "O(n)"], "answer": 0, "why": "One subtraction."}
]
```
