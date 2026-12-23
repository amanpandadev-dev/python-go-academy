Python manages memory for you: you create values, and a **garbage collector** frees the ones nothing refers to any more. Knowing roughly how this works explains surprising bugs (shared data, leaks) and slow programs (too many allocations).

## The problem it solves

In C, the programmer has to give back every piece of memory by hand. If he forgets it, the program grows until it dies. If he does it too early, it reads rubbish. Python does the tidying up for you, and most of the time you will never think about it. Until a data frame does not fit, or a server needs a little more memory every day. Then you need a picture of what happens inside.

**An analogy.** Objects are balloons, and names are strings. As long as somebody holds at least *one* string, the balloon stays. If the last one lets go, it flies away at once. That is **reference counting**. There is one special case: two balloons that are tied to *each other*, and nobody holds either of them. They would hang in the air forever. For these, somebody comes by now and then and looks: the **garbage collector**.

## Stack and heap

- The **stack** holds each function call's local variables. It is fast, and it is cleared automatically when the function returns.
- The **heap** holds values that must outlive the function that created them, or whose size is not known in advance. The garbage collector cleans it.

## Garbage collection

A value is **reachable** if your program can still get to it through some variable. Everything unreachable is garbage and can be freed. You do not call `free`; you just stop referring to things.

## Everything is an object on the heap

In Python every value is an object, and variables are references to objects. `id(x)` shows an object's identity.

```python
a = [1, 2, 3]
b = a                        # a second reference to the same list
print(id(a) == id(b))
b = None                     # one reference fewer; the list is still alive through a
```

## Reference counting plus a cycle collector

CPython keeps a **reference count** on every object and frees it the moment the count drops to zero. Objects that refer to each other in a cycle never reach zero, so a separate **cycle collector** (the `gc` module) finds and frees them.

```python
import sys, gc

x = []
print(sys.getrefcount(x))    # at least 2: x, plus the temporary argument

class Node:
    def __init__(self):
        self.other = None

a, b = Node(), Node()
a.other, b.other = b, a      # a reference cycle
del a, b                     # unreachable, but the counts are not zero
print("collected:", gc.collect() >= 2)
```

## Memory-friendly habits

```python
import sys

print(sys.getsizeof([0] * 1000), sys.getsizeof(range(1000)))   # list vs lazy range

class PointSlots:
    __slots__ = ("x", "y")   # no per-object __dict__: much smaller for millions of objects
    def __init__(self, x, y):
        self.x, self.y = x, y

class Point:
    def __init__(self, x, y):
        self.x, self.y = x, y

print(hasattr(PointSlots(1, 2), "__dict__"), hasattr(Point(1, 2), "__dict__"))
```

- Use generators instead of building huge lists.
- Use `__slots__` for classes with millions of instances.
- Watch for caches and global lists that keep growing: memory "leaks" in Python are usually references you forgot about.
- `tracemalloc` (standard library) shows which lines allocate the most memory.

## Count the strings

```python
import sys

class Balloon:
    def __del__(self):
        print("  pop!")

a = Balloon()
b = a
print("strings:", sys.getrefcount(a) - 1)      # the call itself holds one too
del a
print("a is gone, b still holds it")
b = None
print("end")
```

```text
strings: 2
a is gone, b still holds it
  pop!
end
```

`del a` does not delete the object. It cuts one string. This is also why `del df` sometimes frees nothing: in a notebook, `Out[5]` or another variable still holds the table.

## is and ==

```python
a = [1, 2]
b = [1, 2]
c = a
print(a == b, a is b, a is c)

def add(item, basket):
    basket.append(item)          # changes the object of the caller

mine = []
add("tea", mine)
print(mine)
```

```text
True False True
['tea']
```

`==` asks "do they look the same?", `is` asks "is it the same balloon?". Use `is` only for `None`, `True` and `False`. And when you pass something to a function, you hand over a string, not a copy. If the function changes the object, everybody sees it.

## How large is it?

An `int` in Python needs 28 bytes, not 4. It is a complete object, with a type and a counter. For a few values, this does not matter. For millions, it does. (In the Code Lab, you will see smaller numbers for the list, because Python in the browser uses 32-bit addresses.)

```python
import sys
from array import array

n = 100_000
numbers = list(range(1000, 1000 + n))
as_list = sys.getsizeof(numbers) + sum(map(sys.getsizeof, numbers))
as_array = sys.getsizeof(array("i", numbers))
print(f"list: {as_list / n:.0f} bytes per number, array: {as_array / n:.0f}")
```

```text
list: 36 bytes per number, array: 4
```

`getsizeof` only counts the outer object, so for lists you have to add the elements. An array stores the bare numbers next to each other. NumPy does the same, and that is one of the two reasons why it is so much faster.

For many small objects of your own, `__slots__` helps. It removes the dictionary that every object normally carries around:

```python
import tracemalloc

class Normal:
    def __init__(self, x, y): self.x, self.y = x, y

class Slim:
    __slots__ = ("x", "y")
    def __init__(self, x, y): self.x, self.y = x, y

def cost(cls, n=20_000):
    tracemalloc.start()
    keep = [cls(i, i) for i in range(n)]
    size = tracemalloc.get_traced_memory()[0]
    tracemalloc.stop()
    return size / len(keep)

print("the slim one needs less:", cost(Slim) < cost(Normal))
```

```text
the slim one needs less: True
```

`@dataclass(slots=True)` does it with one word.

## Finding a leak

Python tidies up what nobody holds. It cannot know that you no longer *need* something. The usual suspects are a dictionary as a cache that only grows, a list of "all events so far", and functions that are registered somewhere and never signed off. `tracemalloc` shows which *line* created the memory:

```python
import tracemalloc

cache = {}
def handle(request_id):
    cache[request_id] = bytearray(1000)       # never removed
    return len(cache[request_id])

tracemalloc.start()
before = tracemalloc.take_snapshot()
for i in range(2000):
    handle(i)
after = tracemalloc.take_snapshot()
top = after.compare_to(before, "lineno")[0]
print("line", top.traceback[0].lineno, "grew by more than 1.5 MB:", top.size_diff > 1.5e6)
tracemalloc.stop()
```

```text
line 5 grew by more than 1.5 MB: True
```

You compare two snapshots, one before and one after the work. What has grown and did not come back, is your suspect. For caches, use `functools.lru_cache(maxsize=1000)` with a limit.

## Real-world use: large tables

If a pandas table does not fit, you rarely need a larger computer. Read only the columns you need (`usecols`), choose smaller types (`float32`, `category` for texts that repeat), or work in pieces (`chunksize`). Store in Parquet instead of CSV: it is smaller, and individual columns can be loaded. If that is still not enough, tools such as DuckDB or Polars work with data that is larger than the memory.

For models, the same calculation applies: a model with 7 billion numbers of 2 bytes each needs 14 GB for the weights alone. With 4 bits per number, it is about 3.5 GB. This is what the lesson about quantisation is about.

## Common mistakes

- Assuming `b = a` copies a list or object.
- Unbounded caches (`@cache` on a function called with ever-new arguments).
- Relying on `__del__` for cleanup; use `with` and context managers instead.

## Exercises

1. Predict what this prints, then run it: `a = [1]; b = a; a = a + [2]; print(a, b)`. And what if the third step is `a += [2]`?
2. Write a function that remembers the last 100 results, but not more.
3. Build two objects that refer to each other, delete the names, and show that `gc.collect()` finds them.

<details><summary>Solution to exercise 1</summary>

```python
a = [1]; b = a; a = a + [2]
print(a, b)
a = [1]; b = a; a += [2]
print(a, b)
```

```text
[1, 2] [1]
[1, 2] [1, 2]
```

`a + [2]` creates a new list, and `a` lets go of the old one. `+=` changes the existing list, and `b` sees it too.

</details>

<details><summary>Solution to exercise 2</summary>

```python
from functools import lru_cache

@lru_cache(maxsize=100)
def slow_square(n):
    return n * n

for i in range(500):
    slow_square(i)
print(slow_square.cache_info().currsize)
```

```text
100
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
import gc

class Node:
    pass

gc.disable()                          # so that it does not run on its own
a, b = Node(), Node()
a.other, b.other = b, a
del a, b
print("found:", gc.collect() >= 2)
gc.enable()
```

```text
found: True
```

Their counters never reach 0, because each one holds the other. Only the garbage collector sees that nobody from outside can reach them.

</details>

```questions
[B] What does del x do?
It removes the name x, not necessarily the object. The object disappears when no reference to it is left.
[B] What is the difference between is and ==?
`==` compares the content, `is` checks whether both names refer to the same object. Use `is` for `None`.
[B] Does Python copy an object when you pass it to a function?
No, it passes a reference. If the function changes a list, the caller sees the change.
[I] How does Python free memory?
By counting references: at zero, the object is freed immediately. A garbage collector additionally finds groups that only refer to each other.
[I] What does __slots__ change?
Objects have fixed fields instead of a dictionary. They need less memory, and unknown attributes raise an error.
[I] How do you find a memory leak in Python?
Take two snapshots with `tracemalloc`, before and after some work, and compare which lines have grown.
[I] How does garbage collection decide what to free?
It starts from the "roots" (global variables and every goroutine's or thread's stack), follows all references, and marks what it reaches. Anything not marked is unreachable and its memory can be reused. CPython additionally frees objects immediately when their reference count reaches zero.
[I] Can a garbage-collected program leak memory?
Yes: if it keeps references it no longer needs, such as an ever-growing cache, a global list, a sub-slice pinning a huge array, or a goroutine blocked forever, the collector must keep that memory.
[A] Why does the memory of a Python process often not shrink after you delete objects?
Python keeps freed blocks for later objects, and can only return whole areas to the system. One remaining small object can hold an area. For very large jobs, a separate process that ends is the reliable way.
```

```quiz
[
  {"q": "When does CPython free an object without cycles?", "options": ["At program exit", "When its reference count reaches zero", "Every 10 seconds"], "answer": 1, "why": "Reference counting frees it immediately."},
  {"q": "What does the gc module's cycle collector handle?", "options": ["Objects that refer to each other in a cycle", "Integers", "Files"], "answer": 0, "why": "Cycles keep reference counts above zero."},
  {"q": "What does __slots__ save?", "options": ["CPU time only", "The per-object __dict__", "Disk space"], "answer": 1, "why": "Attributes are stored in fixed slots."}
]
```

::: compare
| | Python (CPython) | Go |
| --- | --- | --- |
| Main strategy | Reference counting + cycle collector | Concurrent mark and sweep |
| Pointers | Every variable is a reference | Explicit `*T`, no arithmetic |
| Stack or heap | Objects always on the heap | Compiler decides (escape analysis) |
| Tuning | `gc` module | `GOGC`, `GOMEMLIMIT` |
:::
