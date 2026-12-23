Every `for` loop in Python runs on the **iterator protocol**. **Generators** are the easy way to write your own iterators: functions that `yield` values one at a time and pause in between. They let you process huge or endless data using almost no memory.

## The problem it solves

You have a file of 50 GB and a laptop with 8 GB of memory. `lines = file.readlines()` is not going to work. But do you really need all the lines *at the same time*? Usually you look at one, do something with it, and never need it again.

**An analogy.** You want to drink water. You can have a tanker deliver the supply for a whole year, and put it into your living room. Or you turn on the tap, and get a glass whenever you want one. A list is the tanker: everything is there, and everything needs space. A **generator** is the tap. It produces the next value only when somebody asks for it. And if nobody asks, nothing happens.

This is called **lazy**, and in this case it is praise.

## The iterator protocol

An **iterable** is anything `for` can loop over (lists, strings, dicts, files). Calling `iter()` on it gives an **iterator**, and `next()` asks the iterator for the next value until it raises `StopIteration`.

```python
nums = [10, 20, 30]
it = iter(nums)
print(next(it), next(it), next(it))
try:
    next(it)
except StopIteration:
    print("finished")
```

A `for` loop is exactly that: call `iter()`, then `next()` until `StopIteration`.

## Writing an iterator class

```python
class Countdown:
    def __init__(self, start):
        self.current = start

    def __iter__(self):
        return self

    def __next__(self):
        if self.current <= 0:
            raise StopIteration
        self.current -= 1
        return self.current + 1

print(list(Countdown(3)))
```

## Generators: the easy way

A function containing `yield` returns a generator. Each `next()` runs the function until the next `yield`, hands out the value, and freezes there with all local variables intact.

```python
def countdown(n):
    while n > 0:
        yield n
        n -= 1

def fibonacci():                     # an endless sequence
    a, b = 0, 1
    while True:
        yield a
        a, b = b, a + b

print(list(countdown(3)))
fib = fibonacci()
print([next(fib) for _ in range(10)])
```

## Generator expressions

Like a list comprehension with round brackets, but lazy: values are produced on demand and never stored all at once.

```python
import sys

squares_list = [n * n for n in range(300_000)]
squares_gen = (n * n for n in range(300_000))
print(sys.getsizeof(squares_list), sys.getsizeof(squares_gen))   # megabytes vs about 200 bytes
print(sum(n * n for n in range(300_000)))                       # no list built
```

## Pipelines

Generators chain together, each step pulling items through one at a time. This processes a log file of any size in constant memory.

```python
def read_lines(lines):
    for line in lines:
        yield line.strip()

def only_errors(lines):
    for line in lines:
        if line.startswith("ERROR"):
            yield line

def numbered(lines):
    for i, line in enumerate(lines, 1):
        yield f"{i}: {line}"

log = ["INFO start", "ERROR disk full", "INFO retry", "ERROR timeout"]
for row in numbered(only_errors(read_lines(log))):
    print(row)
```

## itertools

| Function | Gives |
| --- | --- |
| `count(10)` | 10, 11, 12, ... forever |
| `islice(it, 5)` | The first 5 items of any iterator |
| `chain(a, b)` | All of a, then all of b |
| `groupby(sorted_items, key)` | Runs of items with equal keys |
| `accumulate(nums)` | Running totals |
| `product`, `permutations`, `combinations` | Combinatorics |

```python
from itertools import count, islice, chain, groupby

print(list(islice(count(10, 5), 4)))                 # [10, 15, 20, 25]
print(list(chain([1, 2], "ab")))
words = sorted(["apple", "avocado", "banana", "blueberry", "cherry"])
print({k: list(g) for k, g in groupby(words, key=lambda w: w[0])})
```

## yield from

`yield from` hands over to another iterable, which is handy for recursive generators:

```python
def flatten(items):
    for x in items:
        if isinstance(x, list):
            yield from flatten(x)
        else:
            yield x

print(list(flatten([1, [2, [3, 4]], 5])))
```

## See the laziness

```python
def numbers():
    print("  producing 1")
    yield 1
    print("  producing 2")
    yield 2
    print("  that was all")

g = numbers()
print("nothing has happened yet")
print("got", next(g))
print("in between, we can do something else")
print("got", next(g))
print("the rest:", list(g))
```

```text
nothing has happened yet
  producing 1
got 1
in between, we can do something else
  producing 2
got 2
  that was all
the rest: []
```

`yield` is like a bookmark. The function hands over a value, and freezes in this place, with all its variables. At the next request, it continues exactly there. `return` ends a function, `yield` only pauses it.

## The same work, a different order

```python
def double(xs):
    for x in xs:
        print(f"  double {x}")
        yield 2 * x

def first_above(xs, limit):
    for x in xs:
        if x > limit:
            return x

print(first_above(double([1, 5, 9, 20]), 6))
```

```text
  double 1
  double 5
10
```

The 9 and the 20 were never doubled. The search was satisfied after the second value, and nobody asked for more. With a list, all four would have been calculated first. For calls to a language model, this difference is real money.

## How much memory?

```python
import tracemalloc

def peak(f):
    tracemalloc.start()
    f()
    size = tracemalloc.get_traced_memory()[1]
    tracemalloc.stop()
    return size

n = 200_000
as_list = peak(lambda: sum([x * x for x in range(n)]))
lazy = peak(lambda: sum(x * x for x in range(n)))
print("the list needs more than 1000 times as much memory:", as_list > 1000 * lazy)
```

```text
the list needs more than 1000 times as much memory: True
```

One pair of brackets less, and the memory does not grow with the amount of data any more. The time is about the same, by the way. Lazy saves memory, and saves time only if you do not need everything.

## Used up means used up

```python
squares = (n * n for n in range(4))
print(sum(squares), sum(squares))

class Squares:                        # can be used as often as you like
    def __init__(self, n): self.n = n
    def __iter__(self):
        for i in range(self.n):
            yield i * i

s = Squares(4)
print(sum(s), sum(s))
```

```text
14 0
14 14
```

The second sum of the generator is 0, without any error. This is a mean mistake: a function goes through your data to count it, and the next one finds nothing. If you need the values several times, make a list of them, or write a class with `__iter__` that begins anew each time.

## Tidying up

If somebody stops early, a generator is closed. A `finally` runs then too. So a generator can hold a file or a connection open safely:

```python
def rows():
    print("open")
    try:
        yield from ["a", "b", "c"]
    finally:
        print("closed")

for r in (g := rows()):
    print(r)
    if r == "b":
        break
g.close()
```

```text
open
a
b
closed
```

## Real-world use: an answer in pieces

Language models send their answers word by word. That is a generator. If you process it lazily too, the first sentence can be read aloud or shown while the model is still writing the fourth:

```python
def model_stream():                       # stands for a real answer
    yield from ["Refunds ", "take 5", " days. ", "Shipping", " is free", ". Bye"]

def sentences(chunks):
    buffer = ""
    for chunk in chunks:
        buffer += chunk
        while ". " in buffer:
            sentence, buffer = buffer.split(". ", 1)
            yield sentence + "."
    if buffer:
        yield buffer

for s in sentences(model_stream()):
    print("speak:", s)
```

```text
speak: Refunds take 5 days.
speak: Shipping is free.
speak: Bye
```

The pieces do not care about sentences: one of them contains the end of the first sentence, another one only a full stop. That is why you need the buffer. You will find this pattern again in the lessons about streaming.

## Common mistakes

- A generator can be used **once**. Looping over it a second time gives nothing.
- `len()` does not work on a generator; convert with `list()` if you really need the length.
- Calling a generator function does not run it; nothing happens until you iterate.

## Exercises

1. Write a generator `chunks(items, size)` that yields lists of `size` items.
2. Write an endless generator of prime numbers and take the first 20 with `islice`.
3. Read a large text in a pipeline: strip lines, skip blanks, yield word counts.
4. Write `my_range(start, stop, step)` as a generator.

<details><summary>Solution to exercise 1</summary>

```python
from itertools import islice

def chunks(items, size):
    it = iter(items)
    while part := list(islice(it, size)):
        yield part

print(list(chunks("abcdefg", 3)))
```

```text
[['a', 'b', 'c'], ['d', 'e', 'f'], ['g']]
```

It works with everything you can loop over, also with an endless stream. Since Python 3.12, there is `itertools.batched`.

</details>

<details><summary>Solution to exercise 2</summary>

```python
from itertools import count, islice

def primes():
    found = []
    for n in count(2):
        if all(n % p for p in found if p * p <= n):
            found.append(n)
            yield n

print(list(islice(primes(), 20)))
```

```text
[2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71]
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
text = "tea and rice\n\n  oil  \nmilk and sugar\n"

lines = (line.strip() for line in text.splitlines())
filled = (line for line in lines if line)
counts = (len(line.split()) for line in filled)
print(list(counts))
```

```text
[3, 1, 3]
```

With a file, replace `text.splitlines()` by the open file. Then only one line is in memory at any time.

</details>

<details><summary>Solution to exercise 4</summary>

```python
def my_range(start, stop, step=1):
    if step == 0:
        raise ValueError("step must not be 0")
    while (start < stop) if step > 0 else (start > stop):
        yield start
        start += step

print(list(my_range(1, 10, 3)), list(my_range(5, 0, -2)))
```

```text
[1, 4, 7] [5, 3, 1]
```

A detail: the `ValueError` only comes at the first `next`, not at the call, because the body does not run before that.

</details>

```questions
[B] What does yield do?
It hands a value to the caller and pauses the function. At the next request, the function continues after the `yield`.
[B] How often can you loop over a generator?
Once. After that it is empty, and further loops give nothing, without an error.
[I] What is the difference between [x for x in xs] and (x for x in xs)?
The first builds the whole list at once. The second creates a generator that calculates one value at a time.
[I] How does a for loop work internally?
It calls `iter()` on the object, then `next()` again and again, and stops when `StopIteration` is raised.
[I] What does yield from do?
It passes on all values of another iterable. It is shorter than a loop with `yield`, and also passes on return values.
[I] When is a list better than a generator?
When you need the values several times, need their number or an index, or when there are only a few.
[I] What is the difference between an iterable and an iterator?
An iterable can produce an iterator (`__iter__`); an iterator produces values one at a time (`__next__`) and remembers its position. A list is iterable but not an iterator; `iter(list)` is an iterator. Iterators are also iterable (they return themselves).
[I] Why use a generator instead of returning a list?
A generator produces values lazily, so memory stays constant however many values there are, results can start arriving immediately, and endless sequences become possible.
[A] What is the difference between a generator and a coroutine?
Both can pause. A generator produces values for a loop. A coroutine pauses with `await` while it waits for something, and the event loop decides when it continues.
```

```quiz
[
  {"q": "What does a function containing yield return when called?", "options": ["The first value", "A generator object", "None"], "answer": 1, "why": "Nothing runs until you iterate."},
  {"q": "What exception ends an iterator?", "options": ["StopIteration", "EndOfData", "IndexError"], "answer": 0, "why": "for loops catch StopIteration to finish."},
  {"q": "How much memory does (n * n for n in range(10**6)) use?", "options": ["About as much as the list", "A small constant amount", "Nothing; it errors"], "answer": 1, "why": "Generator expressions produce values on demand."}
]
```
