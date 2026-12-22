Two pointers are two positions that move through data according to a rule. Used well, they replace two nested loops with a single pass and need no extra memory.

## The problem it solves

Checking every pair in a list takes O(n²) steps. With 100,000 elements there are about five billion pairs. Most of those pairs can be ruled out without looking at them, if you know something about the order of the data.

**An analogy.** You and a friend search a long shelf of books sorted by weight, looking for two books that together weigh exactly 2 kg. You stand at the light end, your friend at the heavy end. If your two books are too light together, you move on to a heavier one. If they are too heavy, your friend moves to a lighter one. You never have to go back, and you meet in the middle.

## How to spot it

- The data is **sorted**, or sorting it does not lose anything you need
- You look for a **pair or triple** with a condition
- You compare **both ends**, as in a palindrome
- You must change a list **in place** with O(1) extra memory
- You walk through **two sorted lists** at the same time

A quick check tells you whether the pattern applies: name the element that each step rules out, and say why it can never be needed again. If you cannot finish that sentence, two pointers are probably the wrong tool, and a hash table or a full search is the honest choice.

There are three forms, and each has its own template.

## Form 1: from both ends

```python
def pair_sum(nums, target):                   # nums is sorted
    i, j = 0, len(nums) - 1
    while i < j:
        total = nums[i] + nums[j]
        if total == target:
            return i, j
        if total < target:
            i += 1                            # need more: only the left side can grow
        else:
            j -= 1                            # need less: only the right side can shrink
    return None

print(pair_sum([1, 3, 4, 6, 8, 11], 10))
```

```text
(2, 3)
```

Follow it by hand. 1 + 11 = 12 is too large, so `j` moves to 8. 1 + 8 = 9 is too small, so `i` moves to 3. 3 + 8 = 11 is too large, so `j` moves to 6. 3 + 6 = 9 is too small. 4 + 6 = 10 is found.

**Why is it safe to skip pairs?** This is what interviewers want to hear. When 1 + 11 is too large, 11 is too large with *every* other partner too, because 1 is the smallest number still available. So 11 can be dropped for good. Each step removes one number that cannot be part of the answer, and after at most n steps nothing is left.

## Form 2: a reader and a writer

Both pointers start on the left. The reader looks at every element. The writer marks where the next element to keep belongs. Everything before the writer is finished.

```python
def remove_duplicates(nums):                  # sorted; returns how many different values there are
    if not nums:
        return 0
    write = 1
    for read in range(1, len(nums)):
        if nums[read] != nums[write - 1]:     # different from the last one we kept
            nums[write] = nums[read]
            write += 1
    return write

data = [1, 1, 2, 2, 2, 5, 7, 7]
n = remove_duplicates(data)
print(n, data[:n])
```

```text
4 [1, 2, 5, 7]
```

Why not simply delete elements with `nums.pop(i)`? Each deletion shifts everything behind it, which costs O(n), so the whole function would cost O(n²). Deleting while you loop over a list is also a famous source of skipped elements. The writer never gets ahead of the reader, so nothing unread is overwritten.

Moving zeroes, removing a value and compressing text all use this form. Only the condition in the `if` changes.

## Form 3: two lists

One pointer per list. Compare the two front elements and move the one that cannot be useful any longer.

```python
def common(a, b):                             # both sorted
    i = j = 0
    out = []
    while i < len(a) and j < len(b):
        if a[i] == b[j]:
            if not out or out[-1] != a[i]:    # do not repeat a value
                out.append(a[i])
            i, j = i + 1, j + 1
        elif a[i] < b[j]:
            i += 1                            # a[i] is smaller than everything left in b
        else:
            j += 1
    return out

print(common([1, 2, 2, 4, 6, 9], [2, 2, 3, 6, 8, 9]))
```

```text
[2, 6, 9]
```

This is O(n + m) with no extra memory. If one list is tiny and the other huge, binary search for each element of the tiny list is faster. If the lists are not sorted, use a set.

## Three numbers: fix one, search for two

For "find three numbers with sum 0", sort the list, fix the first number, and use form 1 on the rest. That is O(n²) instead of O(n³). The hard part is avoiding repeated answers:

```python
def closest_three(nums, target):              # the sum of three numbers that is closest to target
    nums = sorted(nums)
    best = sum(nums[:3])
    for i in range(len(nums) - 2):
        lo, hi = i + 1, len(nums) - 1
        while lo < hi:
            total = nums[i] + nums[lo] + nums[hi]
            if abs(total - target) < abs(best - target):
                best = total
            if total < target:
                lo += 1
            elif total > target:
                hi -= 1
            else:
                return total                  # cannot get closer than equal
    return best

print(closest_three([-1, 2, 1, -4], 1), closest_three([0, 3, 7, 12], 11))
```

```text
2 10
```

Here we need only one sum, so repeats do no harm. In **Three Sum** you must return all different triples, so you skip equal neighbours for the first number and again after each match. Try it in the problem list below.

## Reversal: a small trick worth knowing

Swapping from both ends reverses a list or a part of it in place. Several problems turn into a few reversals. To rotate `[1, 2, 3, 4, 5]` by two places, reverse everything to get `[5, 4, 3, 2, 1]`, then reverse the first two and the last three: `[4, 5, 1, 2, 3]`. The same idea reverses the order of words in a text: reverse the whole text, then each word.

```python
def flip(chars, i, j):
    while i < j:
        chars[i], chars[j] = chars[j], chars[i]
        i, j = i + 1, j - 1

text = list("sky is blue")
flip(text, 0, len(text) - 1)
print("after one flip:", "".join(text))
start = 0
for k in range(len(text) + 1):
    if k == len(text) or text[k] == " ":
        flip(text, start, k - 1)
        start = k + 1
print("after each word:", "".join(text))
```

```text
after one flip: eulb si yks
after each word: blue is sky
```

## A real use

Database systems use form 3 all the time. In a **merge join**, two tables sorted by the same key are joined in one pass with a pointer in each. Git's comparison of two sorted file lists, the merge step of merge sort, and matching two exports by customer number work the same way. When you must compare two files that are too large for memory, sort both on disk and walk through them with two pointers. You need only one line of each file in memory at any time.

## In the interview: how it sounds

The question is *Container with most water*. Here is how a good answer goes.

**You:** "I choose two lines, and the amount is the distance times the shorter height. May heights be zero, and are there always at least two lines?" *You repeat the problem and check the limits.*

**You:** "The simple way is to try every pair, which is O(n²). It is correct, but it wastes work." *You have a working answer after one minute.*

**You:** "The widest container uses both ends. From there, any other one is narrower, so it is only better if it is higher. The shorter side limits the height. If I keep it and move the taller side, the width shrinks and the height cannot grow. So the shorter side is finished, and I move it."

**Interviewer:** "What if both are equal?"

**You:** "Then it does not matter which one I move. A better container would need both sides to be higher, so both of these are finished."

*You then write eight lines, test them on `[1, 1]` and on the given example, and say: O(n) time, O(1) memory.*

Notice where the time went: into the reason and not into the code. If you only say "I use two pointers here", the next question will be "why does that work?", so answer it before it is asked.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Using form 1 on unsorted data | Sort first, or use hashing |
| Sorting when the answer needs the original positions | Keep `(value, position)` pairs, or use hashing |
| `while i <= j` when a pair needs two elements | Use `i < j` |
| Forgetting to move a pointer in one branch | Every branch must move at least one, or it loops for ever |
| Repeated answers in Three Sum | Skip equal neighbours after sorting |

## Exercises

1. Write `count_pairs_below(nums, limit)`: in a sorted list, how many pairs have a sum below `limit`? Aim for O(n).
2. Write `remove_value(nums, x)` in place with a reader and a writer.
3. Why does form 1 fail on `[3, 1, 2]` with the target 3?

<details><summary>Solution to exercise 1</summary>

```python
def count_pairs_below(nums, limit):
    i, j, count = 0, len(nums) - 1, 0
    while i < j:
        if nums[i] + nums[j] < limit:
            count += j - i                    # nums[i] fits with everything up to j
            i += 1
        else:
            j -= 1
    return count

print(count_pairs_below([1, 2, 3, 4, 5], 6))
```

If the smallest works with the largest, it works with everything in between, so count them all at once.
</details>

<details><summary>Solution to exercise 2</summary>

```python
def remove_value(nums, x):
    write = 0
    for v in nums:
        if v != x:
            nums[write] = v
            write += 1
    return write

data = [3, 2, 2, 3, 4]
n = remove_value(data, 3)
print(data[:n])
```

</details>

<details><summary>Solution to exercise 3</summary>

3 + 2 = 5 is too large, so `j` moves to 1. 3 + 1 = 4 is too large, so `j` meets `i` and the search ends. The answer 1 + 2 was lost, because dropping an element is only safe when the list is sorted.
</details>

## Problems to practise

```problems
two-pointers
```

```questions
[B] What is the two-pointer technique?
Two positions move through the data by a rule, often from both ends of a sorted list. Each step rules out elements, so one pass replaces two nested loops.
[B] When do you prefer a hash table to two pointers?
When the data is not sorted and you need the original positions, or when sorting costs too much. The hash table takes O(n) extra memory.
[B] What is the reader and writer form used for?
For changing a list in place: removing values, removing repeats or moving zeroes. The writer marks where the next kept element goes.
[I] Why is it correct to move the left pointer when the sum is too small?
The left number is already paired with the largest number still available. If that is too small, it is too small with every other one, so it cannot be part of an answer.
[I] What is the cost of Three Sum, and how do you avoid repeated triples?
O(n²) after sorting. Skip the first number if it equals the one before, and after a match skip equal values at the inner pointers.
[I] In Container With Most Water, why move the shorter side?
The shorter side limits the amount. Any narrower container that keeps it can hold no more, so this side can be dropped safely.
[A] How would you find four numbers with a given sum?
Fix two numbers and use two pointers for the rest: O(n³). Alternatively, store all pair sums in a hash table and look for the complement, which is O(n²) on average but needs O(n²) memory and care with overlapping positions.
[A] How do you intersect two sorted files that do not fit into memory?
Read both in blocks and advance the one with the smaller key, holding one block of each. If they are not sorted, use an external merge sort first or split both by a hash of the key and compare the parts.
```

```quiz
[
  {"q": "In a sorted list, the sum of both ends is too large. What moves?", "options": ["The left pointer", "The right pointer", "Both"], "answer": 1, "why": "Only a smaller right value can lower the sum."},
  {"q": "What does the writer pointer mark?", "options": ["The largest value", "Where the next kept element goes", "The middle"], "answer": 1, "why": "Everything before it is finished."},
  {"q": "Which condition does the both-ends form need?", "options": ["Positive numbers", "Sorted data", "No repeats"], "answer": 1, "why": "Order is what makes it safe to drop an element."}
]
```
