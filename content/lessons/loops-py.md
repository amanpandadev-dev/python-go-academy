Computers do not get bored. A loop tells them to repeat something ten times, a million times, or until a condition is met. Loops and decisions together are enough to write any program at all.

## The problem it solves

You want to send a message to 500 customers. Writing 500 lines is not an option, and tomorrow there may be 612 customers. You want to say: *for each customer, do this*.

**An analogy.** A cashier has a queue. For each person, she does the same steps: scan, take the money, print a receipt. When the queue is empty, she stops. She does not need to know in advance how many people will come.

## for: once for each element

```python
fruits = ["mango", "banana", "guava"]
for fruit in fruits:
    print("I like", fruit)
print("done")
```

```text
I like mango
I like banana
I like guava
done
```

Read it as English: *for each fruit in fruits*. In each round, the name `fruit` refers to the next element. The indented lines are the **body** of the loop. After the last element, the program goes on below.

You can loop over many things: lists, the characters of a text, the keys of a dictionary, the lines of a file. All of these are called **iterable**.

## range: counting

```python
print(list(range(5)))                         # starts at 0 and stops before 5
print(list(range(2, 6)))
print(list(range(0, 20, 5)))                  # in steps of 5
print(list(range(5, 0, -1)))                  # backwards

for i in range(3):
    print("round", i)
```

```text
[0, 1, 2, 3, 4]
[2, 3, 4, 5]
[0, 5, 10, 15]
[5, 4, 3, 2, 1]
round 0
round 1
round 2
```

`range(5)` has five numbers, and 5 is not one of them. This feels odd for a week and then becomes very practical: `range(len(x))` gives exactly the valid positions of `x`.

## Collecting a result

Most loops follow one pattern: **prepare, repeat, use**. Before the loop, you create a name for the result. Inside, you update it. After the loop, it is finished.

```python
prices = [120, 45, 300, 80]

total = 0                                     # prepare
for p in prices:
    total += p                                # repeat
    print(f"after {p}: total = {total}")
print("Total:", total)                        # use

cheapest = prices[0]
expensive = []
count = 0
for p in prices:
    if p < cheapest:
        cheapest = p                          # the best so far
    if p > 100:
        expensive.append(p)                   # collect
        count += 1                            # count
print(cheapest, expensive, count)
```

```text
after 120: total = 120
after 45: total = 165
after 300: total = 465
after 80: total = 545
Total: 545
45 [120, 300] 2
```

Adding up, counting, finding the best and collecting are the four basic jobs of a loop. Python has short forms for them (`sum`, `len`, `min`, list comprehensions), but you must be able to write them yourself, because real tasks are often a mixture.

Watch the start value. For a sum it is 0. For a product it must be 1, or everything stays 0. For the smallest, use the first element and not 0, or the result will be wrong when all numbers are positive.

## With position, or two lists at once

```python
names = ["Asha", "Ravi", "Meera"]
marks = [91, 78, 85]

for i, name in enumerate(names, start=1):
    print(i, name)

for name, mark in zip(names, marks):
    print(f"{name}: {mark}")

print(dict(zip(names, marks)))
```

```text
1 Asha
2 Ravi
3 Meera
Asha: 91
Ravi: 78
Meera: 85
{'Asha': 91, 'Ravi': 78, 'Meera': 85}
```

People coming from C often write `for i in range(len(names))` and then `names[i]`. It works, but `enumerate` and `zip` are shorter and leave less room for mistakes. `zip` stops when the shorter list ends. If different lengths would be an error, write `zip(names, marks, strict=True)`, and Python will complain.

## while: as long as something is true

Use `while` when you do not know the number of rounds in advance:

```python
savings, year = 10_000, 0
while savings < 20_000:
    savings *= 1.08                           # 8 percent interest
    year += 1
print(f"doubled after {year} years: {savings:.0f}")
```

```text
doubled after 10 years: 21589
```

A `while` loop needs three things: a start value, a condition, and a **change** inside the loop that will make the condition false at some point. If you forget the change, the loop never ends. In a terminal, stop it with Ctrl + C. The Code Lab on this site stops such programs by itself.

**Rule of thumb:** if you can say "for each", use `for`. If you say "until", use `while`.

## break, continue and else

`break` leaves the loop at once. `continue` skips the rest of this round and goes on with the next one:

```python
for n in [3, -1, 8, 0, 5]:
    if n < 0:
        continue                              # ignore negative numbers
    if n == 0:
        print("found the end mark")
        break                                 # stop completely
    print("processing", n)

def first_divisor(n):
    for d in range(2, int(n ** 0.5) + 1):
        if n % d == 0:
            break
    else:                                     # runs only if there was no break
        return f"{n} is prime"
    return f"{n} is divisible by {d}"

print(first_divisor(29), "|", first_divisor(91))
```

```text
processing 3
processing 8
found the end mark
29 is prime | 91 is divisible by 7
```

The `else` of a loop is rarely used and often misunderstood. Read it as "**no break**". It is useful for searches: if we got through without finding anything, do this.

Why is it enough to test divisors up to the square root? If n = a × b, one of the two is not larger than √n. So if there is no small divisor, there is no large one either. This turns a million steps into a thousand.

## Loops inside loops

The inner loop runs **completely** for each round of the outer one:

```python
for row in range(1, 4):
    for col in range(1, 6):
        print(f"{row * col:3}", end="")
    print()                                   # a new line after each row

pairs = 0
people = ["A", "B", "C", "D"]
for i in range(len(people)):
    for j in range(i + 1, len(people)):       # starts after i: each pair only once
        pairs += 1
print("handshakes:", pairs)
```

```text
  1  2  3  4  5
  2  4  6  8 10
  3  6  9 12 15
handshakes: 6
```

Count the work: 3 rows with 5 columns make 15 steps. With 1,000 × 1,000 there are a million, and with three nested loops a billion. When a program is slow, look at nested loops first.

`range(i + 1, ...)` is an important little pattern. It visits each pair once and never pairs an element with itself.

## Short form: comprehensions

Building a list in a loop is so common that Python has a compact form for it:

```python
numbers = [1, 2, 3, 4, 5, 6]

squares = []
for n in numbers:
    if n % 2 == 0:
        squares.append(n * n)
print(squares)

print([n * n for n in numbers if n % 2 == 0])          # the same
print({n: n * n for n in range(4)})                    # a dictionary
print({word[0] for word in ["ant", "ape", "bee"]} == {"a", "b"})   # a set
print(sum(n * n for n in numbers))                     # no list is built at all
```

```text
[4, 16, 36]
[4, 16, 36]
{0: 0, 1: 1, 2: 4, 3: 9}
True
91
```

Read from the middle: *for each n in numbers, if n is even, take n × n*. Use a comprehension when it fits on one line and you can read it aloud. If you need two conditions and two loops, write a normal loop.

## Two traps

**Changing a list while you loop over it.** Elements move, and some are skipped:

```python
nums = [1, 2, 2, 3]
for n in nums:
    if n == 2:
        nums.remove(n)
print("wrong :", nums)                        # one 2 is still there

nums = [1, 2, 2, 3]
nums = [n for n in nums if n != 2]            # build a new list instead
print("right :", nums)
```

```text
wrong : [1, 2, 3]
right : [1, 3]
```

After the first 2 is removed, the second one moves into its place, and the loop has already passed that position.

**Building text with `+=`.** Text cannot be changed, so each step creates a new one. For a few parts it does not matter. For thousands, collect them in a list and use `"".join(parts)` at the end.

## Following a loop

If a loop puzzles you, make a table with one row for each round. This is for `total = 0`, `for p in [120, 45, 300]: total += p`:

| Round | `p` | `total` before | `total` after |
| --- | --- | --- | --- |
| 1 | 120 | 0 | 120 |
| 2 | 45 | 120 | 165 |
| 3 | 300 | 165 | 465 |

Do it on paper for your first ten loops. Then let the debugger in the Code Lab do it. After a while, you will see the table in your head, and that is the moment when programming becomes much easier.

## A real use

Training a neural network is a loop inside a loop. The outer one goes through the data several times (the *epochs*), and the inner one takes small portions (the *batches*). Each round makes a prediction, measures the error and adjusts the weights a little. Around it is a `break`: if the error on the validation data has not improved for five epochs, stop. This is called *early stopping*. You already know every piece of Python that this needs.

## A last habit

Before you run a loop, ask three questions. What is true **before** the first round? What does each round change? What is true **after** the last one? Also think about zero rounds: what does your code do with an empty list? A sum gives 0, which is fine. An average divides by zero, and `prices[0]` does not exist. Many programs work for months and then fail on the first day without any data.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Expecting `range(5)` to contain 5 | It ends at 4 |
| Endless `while` | Something inside must change the condition |
| The start value inside the loop | Put it before, or it is reset in each round |
| Changing the list you loop over | Build a new one |
| `return` one level too deep | Then the function ends in the first round |

## Exercises

1. Print the numbers from 1 to 15. For multiples of 3 print "Fizz", for multiples of 5 "Buzz", and for both "FizzBuzz".
2. Add up the digits of a number with a `while` loop.
3. Count how often each word appears in a sentence, without `Counter`.

<details><summary>Solution to exercise 1</summary>

```python
for n in range(1, 16):
    if n % 15 == 0:
        word = "FizzBuzz"
    elif n % 3 == 0:
        word = "Fizz"
    elif n % 5 == 0:
        word = "Buzz"
    else:
        word = n
    print(word, end=" ")
```

The most special case must come first. If you test for 3 first, 15 becomes "Fizz".
</details>

<details><summary>Solution to exercise 2</summary>

```python
n, total = 4827, 0
while n > 0:
    total += n % 10
    n //= 10
print(total)
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
counts = {}
for word in "the cat and the hat and the bat".split():
    counts[word] = counts.get(word, 0) + 1
print(counts)
```

</details>

```questions
[B] What is the difference between for and while?
for goes through the elements of a collection. while repeats as long as a condition is true. Use while when the number of rounds is unknown.
[B] What do break and continue do?
break leaves the loop at once. continue skips the rest of the current round.
[B] What does range(2, 10, 3) produce?
2, 5 and 8. It starts at 2, moves in steps of 3 and stops before 10.
[I] What does else after a loop mean?
It runs when the loop ended without break. It suits searches, where it handles the case that nothing was found.
[I] Why should you not change a list while looping over it?
Removing or inserting moves elements, so some are skipped or visited twice. Build a new list or loop over a copy.
[I] What is the difference between a list comprehension and a generator expression?
[...] builds the whole list in memory. (...) produces one element at a time. For sums or large data, the generator saves memory, but it can be used only once.
[A] How does a for loop work inside?
Python calls iter() on the object to get an iterator and then next() again and again, until StopIteration is raised. Any object with __iter__ and __next__, or a generator function, works in a for loop.
[A] A loop over a million rows is slow. What are your options?
Measure first. Move work out of the loop, use sets or dictionaries for lookups, and use built-in functions. For numbers, replace the loop with NumPy or pandas operations, which run in C. For waiting on a network, use async or threads, and for heavy calculation use processes, Numba or C.
```

```quiz
[
  {"q": "How often does the body of for i in range(3, 8) run?", "options": ["5 times", "8 times", "6 times"], "answer": 0, "why": "For 3, 4, 5, 6 and 7."},
  {"q": "You multiply all numbers of a list. What is the start value?", "options": ["0", "1", "The length"], "answer": 1, "why": "With 0, the product always stays 0."},
  {"q": "An outer loop has 4 rounds and an inner one 5. How often does the inner body run?", "options": ["9", "20", "5"], "answer": 1, "why": "The inner loop runs completely in each outer round."}
]
```
