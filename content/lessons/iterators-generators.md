Every `for` loop in Python runs on the **iterator protocol**. **Generators** are the easy way to write your own iterators: functions that `yield` values one at a time and pause in between. They let you process huge or endless data using almost no memory.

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

squares_list = [n * n for n in range(1_000_000)]
squares_gen = (n * n for n in range(1_000_000))
print(sys.getsizeof(squares_list), sys.getsizeof(squares_gen))   # megabytes vs about 200 bytes
print(sum(n * n for n in range(1_000_000)))                       # no list built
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

## Common mistakes

- A generator can be used **once**. Looping over it a second time gives nothing.
- `len()` does not work on a generator; convert with `list()` if you really need the length.
- Calling a generator function does not run it; nothing happens until you iterate.

## Practice

1. Write a generator `chunks(items, size)` that yields lists of `size` items.
2. Write an endless generator of prime numbers and take the first 20 with `islice`.
3. Read a large text in a pipeline: strip lines, skip blanks, yield word counts.
4. Write `my_range(start, stop, step)` as a generator.

## Interview questions

<details><summary>What is the difference between an iterable and an iterator?</summary>

An iterable can produce an iterator (`__iter__`); an iterator produces values one at a time (`__next__`) and remembers its position. A list is iterable but not an iterator; `iter(list)` is an iterator. Iterators are also iterable (they return themselves).
</details>

<details><summary>Why use a generator instead of returning a list?</summary>

A generator produces values lazily, so memory stays constant however many values there are, results can start arriving immediately, and endless sequences become possible.
</details>

```quiz
[
  {"q": "What does a function containing yield return when called?", "options": ["The first value", "A generator object", "None"], "answer": 1, "why": "Nothing runs until you iterate."},
  {"q": "What exception ends an iterator?", "options": ["StopIteration", "EndOfData", "IndexError"], "answer": 0, "why": "for loops catch StopIteration to finish."},
  {"q": "How much memory does (n * n for n in range(10**6)) use?", "options": ["About as much as the list", "A small constant amount", "Nothing; it errors"], "answer": 1, "why": "Generator expressions produce values on demand."}
]
```
