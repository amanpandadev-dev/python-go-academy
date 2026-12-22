Python lists are flexible and slow. **NumPy** gives you arrays that are strict and very fast. pandas, scikit-learn and PyTorch all build on the same ideas, so what you learn here you will use every day.

## The problem it solves

You have a million prices and want to add 18% tax. With a list, Python visits each number, looks up its type, finds the right multiplication and creates a new object. A million times.

**An analogy.** A list is a shelf with a million parcels, each wrapped differently, and each must be opened to see what is inside. A NumPy array is a tray with a million identical slots, side by side. A machine can process the whole tray in one movement.

```python
import time
import numpy as np

prices = list(range(1_000_000))
arr = np.array(prices)

start = time.perf_counter()
a = [p * 1.18 for p in prices]
t_list = time.perf_counter() - start

start = time.perf_counter()
b = arr * 1.18                                # the whole array at once
t_numpy = time.perf_counter() - start
print("same result:", np.allclose(a, b), " NumPy at least 5 times faster:", t_list > 5 * t_numpy)
```

```text
same result: True  NumPy at least 5 times faster: True
```

Working on whole arrays without writing a loop is called **vectorisation**. The loop still exists, but it runs in compiled C code.

The price is strictness. All elements have the **same type**, and the size is fixed.

## Creating arrays

```python
import numpy as np

print(np.array([1, 2, 3]).dtype.kind, np.array([1, 2.5]).dtype)      # mixed: all become float
print(np.zeros(3), np.ones((2, 2)).sum(), np.full(2, 7))
print(np.arange(0, 10, 3), np.linspace(0, 1, 5))

m = np.arange(12).reshape(3, 4)
print(m)
print("shape", m.shape, " axes", m.ndim, " elements", m.size)

rng = np.random.default_rng(seed=42)          # the modern way to make random numbers
print(rng.integers(1, 7, size=5), rng.normal(size=2).round(2))
```

```text
i float64
[0. 0. 0.] 4.0 [7 7]
[0 3 6 9] [0.   0.25 0.5  0.75 1.  ]
[[ 0  1  2  3]
 [ 4  5  6  7]
 [ 8  9 10 11]]
shape (3, 4)  axes 2  elements 12
[1 5 4 3 3] [ 0.94 -1.95]
```

- `arange` is like `range`. `linspace` gives a fixed *number* of points and includes the end.
- `reshape` gives the same numbers another form. With −1 you let NumPy work out one side: `x.reshape(-1, 1)` makes a single column. You will need this for scikit-learn.
- With a **seed**, the "random" numbers are the same each time. Without one, nobody can repeat your experiment.

## Selecting

```python
import numpy as np

m = np.arange(12).reshape(3, 4)
print(m[1, 2], m[0], m[:, 1])                 # one element, a row, a column
print(m[:2, 1:3])                             # rows 0-1, columns 1-2
print(m[-1, ::-1])                            # the last row, backwards
print(m[[0, 2]])                              # rows 0 and 2

temps = np.array([31, 28, 36, 40, 25])
hot = temps > 30                              # an array of True and False
print(hot, temps[hot], hot.sum(), hot.mean())
print(temps[(temps > 26) & (temps < 38)])     # & and brackets, not "and"
print(np.where(temps > 30, "hot", "ok"))
```

```text
6 [0 1 2 3] [1 5 9]
[[1 2]
 [5 6]]
[11 10  9  8]
[[ 0  1  2  3]
 [ 8  9 10 11]]
[ True False  True  True False] [31 36 40] 3 0.6
[31 28 36]
['hot' 'ok' 'hot' 'hot' 'ok']
```

The selection with a condition, called a **mask**, is the most powerful tool here. `temps > 30` compares each element. The result can be used as a filter, counted with `sum`, or turned into a share with `mean`.

For combining conditions, use `&`, `|` and `~`, and put each condition in brackets. The words `and` and `or` do not work on whole arrays.

### Views: a trap

A slice is **not a copy**. It is a window onto the same data:

```python
import numpy as np

a = np.array([1, 2, 3, 4])
window = a[1:3]
window[0] = 99
print("a after changing the slice:", a)

b = np.array([1, 2, 3, 4])
part = b[1:3].copy()                          # now it is separate
part[0] = 99
print("b with a copy             :", b)
print(np.shares_memory(a, window), np.shares_memory(b, part), np.shares_memory(b, b[b > 1]))
```

```text
a after changing the slice: [ 1 99  3  4]
b with a copy             : [1 2 3 4]
True False False
```

NumPy does this for speed. With lists, a slice is always a copy, so this surprises everybody once. A selection with a mask or a list of positions *does* copy.

## Axes: along which direction?

`sum`, `mean`, `max` and many others accept `axis`. The rule to remember: **the axis you name disappears.**

```python
import numpy as np

marks = np.array([[80, 60, 70],               # Asha: three subjects
                  [90, 40, 50]])              # Ravi
print("all        :", marks.mean())
print("per subject:", marks.mean(axis=0))     # axis 0 (people) disappears: 3 numbers remain
print("per person :", marks.mean(axis=1))     # axis 1 (subjects) disappears: 2 numbers remain
print("best subject of each person:", marks.argmax(axis=1))
print("shapes:", marks.shape, marks.sum(axis=1).shape, marks.sum(axis=1, keepdims=True).shape)
```

```text
all        : 65.0
per subject: [85. 50. 60.]
per person : [70. 60.]
best subject of each person: [0 0]
shapes: (2, 3) (2,) (2, 1)
```

`argmax` gives the **position** of the largest value. In classification, this turns the scores of all classes into the predicted class. `keepdims=True` keeps the axis with length 1, which you often need for the next step.

## Broadcasting

What happens when shapes differ? NumPy stretches the smaller one, if possible:

```python
import numpy as np

X = np.array([[170, 65], [160, 50], [180, 80]], dtype=float)     # height, weight
print(X - X.mean(axis=0))                     # (3, 2) minus (2,): the row is used for every line

row = np.array([1, 2, 3])
col = np.array([[10], [20]])
print(row + col)                              # (3,) and (2, 1) become (2, 3)

try:
    np.ones((3, 2)) + np.ones(3)
except ValueError as e:
    print("ValueError:", e)
print((np.ones((3, 2)) + np.ones((3, 1))).shape)
```

```text
[[  0.   0.]
 [-10. -15.]
 [ 10.  15.]]
[[11 12 13]
 [21 22 23]]
ValueError: operands could not be broadcast together with shapes (3,2) (3,) 
(3, 2)
```

**The rule:** write the shapes one below the other, aligned on the **right**. In each position, the numbers must be equal, or one of them must be 1 or missing.

```text
(3, 2)          (3, 2)
   (2)  works      (3)  fails: 2 and 3
```

Broadcasting is what makes `(X - mean) / std` work for a whole table in one line. It is also the source of quiet errors. If `y` has the shape (100,) and `prediction` the shape (100, 1), then `y - prediction` is a table of 100 × 100 numbers, and the average of it is nonsense. **Print shapes when a result looks odd.**

## Loops you no longer need

```python
import numpy as np

x = np.array([1.0, 4.0, 9.0])
print(np.sqrt(x), np.exp([0, 1]).round(2), np.clip([-5, 3, 50], 0, 10))
print(np.cumsum([1, 2, 3]), np.diff([5, 8, 6]))

scores = np.array([0.2, 0.9, 0.5, 0.7])
top2 = np.argsort(-scores)[:2]                # positions of the two best
print(top2, scores[top2])

values, counts = np.unique(["a", "b", "a"], return_counts=True)
print(dict(zip(values.tolist(), counts.tolist())))
print(np.concatenate([[1, 2], [3]]), np.column_stack([[1, 2], [3, 4]]).tolist())
```

```text
[1. 2. 3.] [1.   2.72] [ 0  3 10]
[1 3 6] [ 3 -2]
[1 3] [0.9 0.7]
{'a': 2, 'b': 1}
[1 2 3] [[1, 3], [2, 4]]
```

`np.argsort(-scores)[:k]` is the "top k" of semantic search. Together with a matrix multiplication, a small search engine fits on two lines.

A useful exercise is to rewrite a loop step by step. Distances from one point to many:

```python
import numpy as np

points = np.array([[0, 0], [3, 4], [6, 8]])
me = np.array([0, 0])

slow = []
for p in points:
    total = 0
    for a, b in zip(p, me):
        total += (a - b) ** 2
    slow.append(total ** 0.5)

fast = np.sqrt(((points - me) ** 2).sum(axis=1))      # subtract, square, add per row, root
print([float(s) for s in slow], fast)

all_pairs = np.sqrt(((points[:, None] - points[None, :]) ** 2).sum(axis=2))
print(all_pairs)
```

```text
[0.0, 5.0, 10.0] [ 0.  5. 10.]
[[ 0.  5. 10.]
 [ 5.  0.  5.]
 [10.  5.  0.]]
```

Read the fast line from the inside out, and note the shape after each step: (3, 2), (3, 2), (3,), (3,). In the last example, `None` adds an axis: (3, 1, 2) minus (1, 3, 2) gives (3, 3, 2), which are all pairs.

## A small project: a recommendation in ten lines

Five people have rated four films. A 0 means "not seen". Which film should we suggest to the first person?

```python
import numpy as np

films = np.array(["Space", "Comedy", "Drama", "Robots"])
R = np.array([[5, 1, 0, 0],                   # Asha: has not seen Drama and Robots
              [5, 1, 2, 5],
              [4, 2, 1, 5],
              [1, 5, 4, 1],
              [2, 4, 5, 2]], dtype=float)

me = R[0]
seen = me > 0                                                    # compare only films that I know
others = R[1:]
distance = np.sqrt(((others[:, seen] - me[seen]) ** 2).sum(axis=1))
weight = 1 / (1 + distance)                                      # near people count more
guess = weight @ others / weight.sum()                           # a weighted average for each film
guess[seen] = -np.inf                                            # do not suggest what I have seen
print("distances:", distance.round(2))
print("suggest  :", films[guess.argmax()], round(float(guess.max()), 2))
```

```text
distances: [0.   1.41 5.66 4.24]
suggest  : Robots 4.33
```

Follow the shapes. `others[:, seen]` is (4, 2): four people, two films that Asha knows. Subtracting `me[seen]` with the shape (2,) uses broadcasting. After `sum(axis=1)` there are four distances. `weight @ others` is (4,) @ (4, 4), which gives four numbers, one guess for each film.

The first two of the others have a similar taste, so they count more, and both liked Robots. This method is called **collaborative filtering**. You have used a mask, broadcasting, an axis, a matrix product and `argmax`, in other words nearly everything from this lesson.

## Missing values and number types

```python
import numpy as np

x = np.array([1.0, np.nan, 3.0])
print(x.mean(), np.nanmean(x), np.isnan(x).sum(), np.nan == np.nan)

small = np.array([250], dtype=np.uint8)       # whole numbers from 0 to 255
print(small + np.array([10], dtype=np.uint8))  # no error: it starts again at 0
big = np.ones(1_000_000)
print(big.nbytes // 1_000_000, "MB as float64,", big.astype(np.float32).nbytes // 1_000_000, "MB as float32")
```

```text
nan 2.0 1 False
[4]
8 MB as float64, 4 MB as float32
```

- `nan` means "not a number" and infects every calculation. It is not even equal to itself, so test with `np.isnan`.
- Integers of fixed size **overflow silently**. Image data is `uint8`, so convert it to float before you calculate.
- `float32` needs half the memory, and neural networks use it almost always. For a million embeddings with 1,536 numbers each, the difference is 6 GB or 12 GB.

## In the interview: how it sounds

**Interviewer:** "Standardise the columns of a table without a loop."

**You:** "`(X - X.mean(axis=0)) / X.std(axis=0)`. The mean over axis 0 has one value per column. Its shape (d,) is stretched over the shape (n, d)."

**Interviewer:** "What can go wrong?"

**You:** "A column with only one value has a standard deviation of 0, so I would divide by zero. I would replace such zeroes with 1. And for machine learning, the mean and the deviation must come from the training data only, or information from the test set leaks in."

The first answer is syntax. The second shows that you have done it with real data.

## A real use

An image of 1,000 × 1,000 pixels is an array with the shape (1000, 1000, 3). Making it brighter is `np.clip(img * 1.2, 0, 255)`. Cropping is a slice. Turning it grey is a dot product with three weights: `img @ [0.299, 0.587, 0.114]`. In a RAG system, the matrix of all chunk embeddings is one array, and a question is answered with `matrix @ q`. The same few operations appear again and again.

## Reading other people's NumPy

Dense lines such as `(a[:, None] - b).argmin(0)` look like magic. Take them apart. Copy the line, split it into steps, and print the **shape** after each one. Then say in words what each axis means: "one row per customer, one column per shop". When the words fit the shapes, you have understood the line. Do the same for your own code, above all when you come back to it after a few weeks and have forgotten what you were thinking. If a line needs more than three operations, give the intermediate results a name. It costs nothing in speed and saves the next reader ten minutes.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| A Python loop over an array | Look for an operation on the whole array |
| `and` between conditions | `&` with brackets |
| Changing a slice by accident | `.copy()` |
| Wrong axis | "The axis I name disappears" |
| (n,) and (n, 1) mixed | Print the shapes, use `reshape` or `ravel` |

## Exercises

1. Create the multiplication table from 1 to 5 without a loop.
2. Replace all negative numbers in an array by 0, in two ways.
3. Given predicted and true labels, compute the accuracy.

<details><summary>Solution to exercise 1</summary>

```python
import numpy as np
n = np.arange(1, 6)
print(n[:, None] * n)
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
import numpy as np
x = np.array([3, -1, 4, -5])
print(np.where(x < 0, 0, x), np.maximum(x, 0))
```

The second one is the ReLU function of neural networks.
</details>

<details><summary>Solution to exercise 3</summary>

```python
import numpy as np
y_true = np.array([1, 0, 1, 1])
y_pred = np.array([1, 1, 1, 0])
print((y_true == y_pred).mean())
```

</details>

```questions
[B] Why is NumPy faster than Python lists?
Its elements have one type and lie next to each other in memory, and the loops run in compiled code that can use the processor's vector instructions.
[B] What is the shape of an array?
A tuple with the length of each axis, for example (100, 3) for 100 rows and 3 columns.
[B] What does axis=0 mean in a mean over a table?
The rows are averaged away, so one value per column remains.
[I] Explain broadcasting.
Shapes are compared from the right. Axes are compatible if they are equal or one of them is 1 or missing. The smaller array is then used repeatedly without being copied.
[I] What is the difference between a view and a copy?
A view shares its memory with the original, as slices do, so changes appear in both. A copy is independent. Masks and lists of positions create copies.
[I] What is vectorisation?
Replacing explicit Python loops with operations on whole arrays. It is shorter and usually much faster.
[A] What are strides?
The number of bytes to move in memory to get to the next element along each axis. Transposing or slicing only changes the strides and the starting point, so no data is copied. The memory order also explains why going along rows is faster than along columns in the default layout.
[A] An operation runs out of memory because of a huge temporary array. What do you do?
Process the data in blocks, write in place with out= or +=, use float32, avoid broadcasting to full pair tables, for example through (a − b)² = a² − 2ab + b², use einsum for combined operations, or memory-map the file with np.memmap.
```

```quiz
[
  {"q": "X has the shape (50, 4). What is the shape of X.sum(axis=1)?", "options": ["(4,)", "(50,)", "(50, 4)"], "answer": 1, "why": "Axis 1 disappears."},
  {"q": "a = np.array([1, 2, 3]), b = a[:2], b[0] = 9. What is a[0]?", "options": ["1", "9"], "answer": 1, "why": "A slice is a view of the same memory."},
  {"q": "Which shapes can NOT be added?", "options": ["(3, 4) and (4,)", "(3, 4) and (3,)", "(3, 4) and (3, 1)"], "answer": 1, "why": "From the right, 4 and 3 do not match."}
]
```
