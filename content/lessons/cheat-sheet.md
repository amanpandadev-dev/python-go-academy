Everything you use daily, on one page. Bookmark it for revision and for the night before an interview.

::: python
## Syntax

| Task | Python |
| --- | --- |
| Variable | `x = 5` |
| Constant (convention) | `MAX = 100` |
| If | `if a > b: ... elif ...: ... else: ...` |
| One-line choice | `v = a if cond else b` |
| Loop over items | `for x in items:` |
| Loop with index | `for i, x in enumerate(items):` |
| Count 0..n-1 | `for i in range(n):` |
| While | `while cond:` |
| Function | `def add(a, b=0): return a + b` |
| Lambda | `lambda x: x * 2` |
| Class | `class P: def __init__(self, x): self.x = x` |
| Exception | `try: ... except ValueError as e: ... finally: ...` |
| Format | `f"{name}: {price:.2f}"` |
| Read input | `int(input())` |

## Collections

```python
nums = [3, 1, 2]
nums.append(4); nums.pop(); nums.sort(); nums.reverse()
print(nums[0], nums[-1], nums[1:3], len(nums), 2 in nums)

d = {"a": 1}
d["b"] = 2
print(d.get("z", 0), list(d.keys()), list(d.items()), "a" in d)

s = {1, 2}
s.add(3)
print(s | {4}, s & {2, 3}, s - {1})

from collections import Counter, defaultdict, deque
import heapq, bisect

print(Counter("aab").most_common(1), defaultdict(list)["x"])
q = deque([1, 2]); q.appendleft(0); q.pop(); print(q.popleft())
h = [5, 1, 3]; heapq.heapify(h); print(heapq.heappop(h))
print(bisect.bisect_left([1, 3, 5], 4))
```

## Strings

```python
s = "  Hello, World  "
print(s.strip().lower().replace("world", "py"), s.split(","), "-".join(["a", "b"]))
print(s.strip()[::-1], s.count("l"), s.find("World"), "ab" * 3, ord("a"), chr(98))
print(f"{3.14159:.2f} {42:05d} {1234567:,}")
```

## Idioms

```python
a, b = 1, 2
a, b = b, a                                  # swap
squares = [x * x for x in range(5) if x % 2 == 0]
pairs = list(zip([1, 2], ["a", "b"]))
first, *rest = [1, 2, 3]
largest = max(["kiwi", "banana"], key=len)
ordered = sorted([("b", 2), ("a", 2)], key=lambda t: (-t[1], t[0]))
total = sum(x for x in range(10))
print(a, b, squares, pairs, first, rest, largest, ordered, total)
```

## Common gotchas

- `b = a` shares a list; copy with `a.copy()` or `copy.deepcopy(a)`.
- Default arguments are created once: never `def f(x=[])`.
- `[[0] * 3] * 3` repeats one row; use a comprehension.
- `is` for `None` only; `==` for values.
- `list.pop(0)` is O(n); use `deque`.
- Recursion depth limit is about 1,000.
:::

::: go
## Syntax

| Task | Go |
| --- | --- |
| Variable | `x := 5` or `var x int = 5` |
| Constant | `const Max = 100` |
| If with short statement | `if v, err := f(); err != nil { ... }` |
| Loop over items | `for _, x := range items {` |
| Loop with index | `for i, x := range items {` |
| Count 0..n-1 | `for i := 0; i < n; i++ {` or `for i := range n {` |
| While | `for cond {` |
| Function | `func add(a, b int) int { return a + b }` |
| Multiple returns | `func f() (int, error)` |
| Anonymous function | `func(x int) int { return x * 2 }` |
| Struct + method | `type P struct{ X int }; func (p *P) Move() {}` |
| Interface | `type Shape interface { Area() float64 }` |
| Error | `if err != nil { return fmt.Errorf("ctx: %w", err) }` |
| Format | `fmt.Sprintf("%s: %.2f", name, price)` |
| Goroutine | `go f()` |

## Collections

```go
package main

import (
    "fmt"
    "maps"
    "slices"
    "sort"
)

func main() {
    nums := []int{3, 1, 2}
    nums = append(nums, 4)
    nums = nums[:len(nums)-1] // pop
    slices.Sort(nums)
    fmt.Println(nums[0], nums[len(nums)-1], nums[1:3], len(nums), slices.Contains(nums, 2))

    m := map[string]int{"a": 1}
    m["b"] = 2
    v, ok := m["z"]
    delete(m, "a")
    fmt.Println(v, ok, slices.Sorted(maps.Keys(m)))

    set := map[int]bool{1: true}
    set[2] = true
    fmt.Println(set[2], len(set))

    grid := make([][]int, 2)
    for i := range grid {
        grid[i] = make([]int, 3)
    }
    i := sort.SearchInts([]int{1, 3, 5}, 4)
    fmt.Println(grid, i)
}
```

## Strings

```go
package main

import (
    "fmt"
    "strconv"
    "strings"
)

func main() {
    s := "  Hello, World  "
    t := strings.TrimSpace(s)
    fmt.Println(strings.ToLower(t), strings.Split(t, ","), strings.Join([]string{"a", "b"}, "-"))
    fmt.Println(strings.Contains(t, "World"), strings.Index(t, "World"), strings.Repeat("ab", 3))
    n, _ := strconv.Atoi("42")
    fmt.Println(n+1, strconv.Itoa(7), len([]rune("héllo")))
    var b strings.Builder
    b.WriteString("built")
    fmt.Println(b.String(), fmt.Sprintf("%.2f %05d %q", 3.14159, 42, "hi"))
}
```

## Common gotchas

- Slices share arrays: `b := a[:2]` then `append(b, x)` can overwrite `a[2]`.
- Always `x = append(x, ...)`.
- Writing to a nil map panics; create it with `make` or a literal.
- Map iteration order is random.
- Value receivers change a copy; use `*T` receivers to modify.
- A nil pointer inside an interface makes the interface non-nil.
- Unused variables and imports are compile errors.
- `len(s)` counts bytes, not characters.
:::
