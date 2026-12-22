A stack keeps things that are waiting, and the latest one is served first. A **monotonic stack** adds one rule, that its values always rise or always fall, and with that it finds the next larger or smaller element for every position in a single pass.

## The problem it solves

"For each day, how long until a warmer one?" The simple way looks ahead from every day, which is O(n²). In a long cold spell, hundreds of days look over the same future days again and again. A stack lets them wait together and be answered together.

**An analogy.** People stand in a line and look to the right. Each wants to know who the next taller person is. A short person behind a taller one is hidden and never matters to anyone further left. When a very tall person arrives, everybody shorter who was still waiting gets the answer at once and can go home. The people still waiting always get shorter from left to right. That line is the stack.

## How to spot it

- **Matching** or nesting: brackets, tags, undo, expressions → a plain stack
- "**Next greater**", "next smaller", "previous greater", "how long until" → a monotonic stack
- The largest **area** or width limited by lower neighbours → a monotonic stack
- The **maximum of each window** → a monotonic deque

## A plain stack: the latest first

Use a stack when the most recent open thing must be closed first. This one simplifies a file path:

```python
def simplify(path):
    stack = []
    for part in path.split("/"):
        if part == "..":
            if stack:
                stack.pop()                   # go up one folder
        elif part and part != ".":
            stack.append(part)
    return "/" + "/".join(stack)

print(simplify("/home//asha/./docs/../music/"), simplify("/../a"))
```

```text
/home/asha/music /a
```

In Python a list is a stack: `append` adds and `pop` removes at the end, both in O(1). Never use `pop(0)`, which shifts the whole list.

## The monotonic stack template

Store **positions**, not values. With the position you can always get the value, but not the other way round, and you often need the distance.

```python
def next_greater(nums):
    answer = [None] * len(nums)
    waiting = []                              # positions whose values fall from bottom to top
    for i, x in enumerate(nums):
        while waiting and nums[waiting[-1]] < x:
            answer[waiting.pop()] = x         # x is the first larger value for this position
        waiting.append(i)
        print(f"x={x}  still waiting: {[nums[j] for j in waiting]}")
    return answer

print(next_greater([5, 3, 4, 1, 6]))
```

```text
x=5  still waiting: [5]
x=3  still waiting: [5, 3]
x=4  still waiting: [5, 4]
x=1  still waiting: [5, 4, 1]
x=6  still waiting: [6]
[6, 4, 6, 6, None]
```

Read the printout from top to bottom. The 4 answers the 3. The 1 has to wait. The 6 answers 1, 4 and 5 in one sweep. What is left on the stack at the end has no larger element, so its answer stays `None`.

**Why O(n)?** Each position is pushed once and popped at most once. The `while` loop may do many pops in one step, but over the whole run there are at most n.

## Which way round?

This confuses everybody at first. Ask one question: *which new value answers the waiting ones?*

| You look for | Pop while the top is | Values from bottom to top |
| --- | --- | --- |
| Next **greater** | smaller than the new value | falling |
| Next **smaller** | larger than the new value | rising |

For the **previous** greater element, read the answer at the moment of the push. After the smaller ones are popped, whatever is now on top is the previous greater one.

Decide what happens with **equal** values. With `<`, equal values keep waiting for something strictly larger. With `<=`, they answer each other. Try your choice on `[2, 2]` before you go on.

## Both borders at once: rectangles

For the largest rectangle in a histogram, take each bar as the full height. The rectangle stretches left and right until a lower bar stops it. So you need the previous smaller and the next smaller bar for each position. Written as two passes, it is easy to follow:

```python
def largest_rectangle(heights):
    n = len(heights)
    left, right, stack = [-1] * n, [n] * n, []
    for i, h in enumerate(heights):
        while stack and heights[stack[-1]] >= h:
            right[stack.pop()] = i            # the first lower (or equal) bar on the right
        if stack:
            left[i] = stack[-1]               # the previous lower bar
        stack.append(i)
    areas = [h * (right[i] - left[i] - 1) for i, h in enumerate(heights)]
    print("areas:", areas)
    return max(areas, default=0)

print(largest_rectangle([2, 1, 5, 6, 2, 3]))
```

```text
areas: [2, 6, 10, 6, 8, 3]
10
```

The bar of height 5 can use the 6 beside it, so it gets 5 × 2 = 10. The version in the problem list does the same in one pass. First understand this one, then shorten it.

What about equal heights? For `[3, 3]`, the first bar stops at the second one and gets only 3, but the second bar sees all the way to the left and gets 6. At least one of the equal bars finds the full width, so the maximum is right.

## A deque for moving windows

For the maximum of each window of size k, elements also leave on the **other** side when they get too old. So use a double-ended queue. A new value removes all smaller ones at the back, since they are older *and* smaller and can never be the maximum again. The front is always the current maximum. This solves each window in O(1) on average. A heap would need O(log n), and it would keep old values that you have to skip.

## Expressions

Compilers use stacks to evaluate arithmetic. Here is a small calculator for `+`, `-` and brackets. When a bracket opens, put the current state aside. When it closes, take it back:

```python
def calculate(text):
    total, sign, number, stack = 0, 1, 0, []
    for ch in text + "+":                     # the extra sign finishes the last number
        if ch.isdigit():
            number = number * 10 + int(ch)
        elif ch in "+-":
            total += sign * number
            number, sign = 0, 1 if ch == "+" else -1
        elif ch == "(":
            stack.append((total, sign))       # remember what is outside
            total, sign = 0, 1
        elif ch == ")":
            total += sign * number
            outer, outer_sign = stack.pop()
            total, number, sign = outer + outer_sign * total, 0, 1
    return total

print(calculate("10 - (2 + 3) + 4"), calculate("-(1 - (4 - 6))"))
```

```text
9 -3
```

## A real use

Your program itself runs on a stack: each function call is pushed and removed when it returns, and that is why the last called function finishes first. A browser's back button, undo in an editor, and checking that HTML or JSON is properly nested use a plain stack. Monotonic stacks appear in trading software ("how many days has the price been below today's?", known as the *stock span*), in monitoring ("since when is this value higher than ever?") and in text layout.

## In the interview: how it sounds

The question is *Daily temperatures*.

**You:** "For each day I return the number of days until a warmer one, or 0. Strictly warmer, or is equal enough?" **Interviewer:** "Strictly."

**You:** "Looking ahead from each day is O(n²). The worst case is a list that keeps falling."

**You:** "Let me look at it from the other side. When a warm day arrives, it answers *all* earlier days that are cooler and still waiting. The ones still waiting must get cooler from left to right. If one were warmer than an earlier one, it would already have answered that one. So I can keep them on a stack, with the coolest on top."

**Interviewer:** "There is a while loop inside the for loop. Is it not O(n²)?"

**You:** "Each day is pushed once and popped at most once. So all rounds of the inner loop *together* are at most n."

The turning point was the change of view: from "who answers me?" to "**whom do I answer?**" Try it whenever each element has to search ahead. It is the thought that leads to nearly every monotonic stack.

Then test equal temperatures, `[50, 50, 60]`. The answer must be `[2, 1, 0]`, which shows that you used the right comparison.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Storing values when you need distances | Store positions |
| Popping from an empty stack | Check `while stack and ...` first |
| Forgetting what is left at the end | Give a default answer, or add a final value that empties the stack |
| `<` or `<=` by guesswork | Test with equal values |
| `list.pop(0)` for a queue | `collections.deque` |

## Exercises

1. For each price, count the days in a row up to today with a price not higher than today's (the stock span).
2. Remove all pairs of equal neighbours again and again: "abbaca" becomes "ca".
3. Remove `k` digits from a number so that the rest is as small as possible.

<details><summary>Solution to exercise 1</summary>

```python
def spans(prices):
    out, stack = [], []                       # positions with falling prices
    for i, p in enumerate(prices):
        while stack and prices[stack[-1]] <= p:
            stack.pop()
        out.append(i - stack[-1] if stack else i + 1)
        stack.append(i)
    return out

print(spans([100, 80, 60, 70, 60, 75, 85]))
```

This is the *previous greater* element, read at the time of the push.
</details>

<details><summary>Solution to exercise 2</summary>

```python
def collapse(s):
    stack = []
    for ch in s:
        stack.pop() if stack and stack[-1] == ch else stack.append(ch)
    return "".join(stack)

print(collapse("abbaca"))
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
def remove_digits(number, k):
    stack = []
    for d in number:
        while k and stack and stack[-1] > d:  # a smaller digit further left is always better
            stack.pop()
            k -= 1
        stack.append(d)
    if k:
        stack = stack[:-k]                    # the digits already rise: remove from the end
    return "".join(stack).lstrip("0") or "0"

print(remove_digits("1432219", 3), remove_digits("10200", 1), remove_digits("12", 2))
```

A monotonic stack combined with a greedy choice.
</details>

## Problems to practise

```problems
monotonic-stack
```

```questions
[B] What is a stack, and where is it used?
A structure in which the last element added is the first one removed. Examples are function calls, undo, bracket matching and depth-first search.
[B] How do you check that brackets match?
Push each opening bracket. For a closing one, the top of the stack must be its partner. At the end the stack must be empty.
[B] What is a monotonic stack?
A stack whose values always rise or always fall. Before you push, you remove the elements that would break the order, and each removal answers a question about the next larger or smaller element.
[I] Why is the monotonic stack O(n)?
Each element is pushed once and removed at most once, so there are at most 2n stack operations in total, although a single step may remove many.
[I] Why store positions rather than values?
From a position you can get the value, compute distances and write into the answer at the right place. From a value you can do none of these.
[I] How do you get the maximum of each sliding window in O(n)?
Keep positions in a deque with falling values. Remove smaller ones at the back before adding, and remove the front when it leaves the window. The front is the maximum.
[A] How does the largest rectangle under a histogram extend to a grid of 0s and 1s?
Treat each row as the ground of a histogram whose heights count the 1s above it without a gap. Update the heights row by row and solve each histogram in O(columns), so the total is O(rows × columns).
[A] How would you build a queue from two stacks, and what does it cost?
Push onto the first. To remove, take from the second, and if it is empty, first move everything over from the first, which reverses the order. Each element moves at most once, so the cost is O(1) amortised, although a single removal can take O(n).
```

```quiz
[
  {"q": "You look for the next greater element. When do you pop?", "options": ["While the top is smaller than the new value", "While the top is larger", "Never"], "answer": 0, "why": "The new value is the answer for all smaller waiting ones."},
  {"q": "What remains on the stack at the end?", "options": ["Elements without a next greater one", "The answers", "Nothing"], "answer": 0, "why": "No later value was large enough to remove them."},
  {"q": "Which structure gives the maximum of each window in O(n)?", "options": ["A heap", "A monotonic deque", "A plain stack"], "answer": 1, "why": "Old elements leave at the front, smaller ones at the back."}
]
```
