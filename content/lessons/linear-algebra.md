Embeddings, neural networks, recommendations, image filters: under the surface, all of them multiply tables of numbers. Linear algebra is the language for that. You need surprisingly little of it, but you need to *see* it. That is what this lesson is for.

## The problem it solves

A flat has a size, a number of rooms and an age. A customer has hundreds of properties. Working with each number alone gives you endless loops and formulas. Linear algebra treats the whole list as **one thing**, a vector, and the whole data set as one table, a matrix. Then a formula with thousands of numbers fits on one line, and a graphics card can calculate it in a moment.

**An analogy.** You can give directions as "5 steps forward, 2 to the right". This pair of numbers is a vector: an arrow with a direction and a length. A list of 300 numbers is the same, an arrow in a space with 300 directions. Nobody can picture that. But all the rules that you can see in two dimensions still hold.

## Vectors

```python
import numpy as np

a = np.array([3, 1])
b = np.array([1, 2])
print("sum     :", a + b)                     # walk along a, then along b
print("scaled  :", 2 * a, -a)                 # twice as long; the opposite direction
print("length  :", np.linalg.norm(np.array([3, 4])))      # Pythagoras: sqrt(9 + 16)
print("distance:", np.linalg.norm(a - b).round(2))
```

```text
sum     : [4 3]
scaled  : [6 2] [-3 -1]
length  : 5.0
distance: 2.24
```

These few operations are already useful. The distance between two customers' vectors says how similar they are. And in a word space, `king - man + woman` lands near `queen`, because directions carry meaning.

## The dot product

Multiply position by position and add up. This is the most important operation in the whole of machine learning:

```python
import numpy as np

flat = np.array([70, 3, 10])                  # square metres, rooms, age
weights = np.array([50, 200, -20])            # what each is worth
print("by hand:", 70 * 50 + 3 * 200 + 10 * -20)
print("dot    :", flat @ weights)

def similarity(u, v):                         # cosine: a dot product without the lengths
    return u @ v / (np.linalg.norm(u) * np.linalg.norm(v))

print(similarity(np.array([1, 0]), np.array([1, 0])),       # same direction
      similarity(np.array([1, 0]), np.array([0, 1])),       # at right angles
      similarity(np.array([1, 0]), np.array([-2, 0])))      # opposite
```

```text
by hand: 3900
dot    : 3900
1.0 0.0 -1.0
```

There are two ways to read it, and both are important:

1. **A weighted sum.** Each property counts with its weight. A linear regression and a single artificial neuron are exactly this.
2. **A measure of agreement.** It is large when both arrows point in the same direction, 0 at a right angle, and negative for opposite directions. Search with embeddings and attention in transformers are exactly this.

## Matrices

A matrix is a table with rows and columns. Its **shape** is (rows, columns). In data work, each row is one example and each column one property:

```python
import numpy as np

X = np.array([[70, 3, 10],                    # flat 1
              [45, 2, 30],                    # flat 2
              [120, 5, 2]])                   # flat 3
w = np.array([50, 200, -20])
print("shape:", X.shape)
print("prices:", X @ w)                       # one dot product per row
print("column of sizes:", X[:, 0])
print("transposed shape:", X[:2].T.shape)     # rows and columns change places
```

```text
shape: (3, 3)
prices: [3900 2050 6960]
column of sizes: [ 70  45 120]
transposed shape: (3, 2)
```

`X @ w` computed three prices at once. With three million flats, the line would be the same.

### Multiplying two matrices

Each entry of the result is the dot product of a **row** on the left with a **column** on the right. So the inner sizes must match:

```text
(n × k) @ (k × m)  →  (n × m)
      └── equal ──┘
```

```python
import numpy as np

A = np.array([[1, 2],
              [3, 4]])
B = np.array([[5, 6],
              [7, 8]])
print(A @ B)
print("top left by hand:", 1 * 5 + 2 * 7)
print("order matters:", np.array_equal(A @ B, B @ A))
print("element by element:\n", A * B)         # something completely different!

try:
    np.ones((2, 3)) @ np.ones((2, 3))
except ValueError as e:
    print("ValueError: inner sizes 3 and 2 do not match")
print((np.ones((2, 3)) @ np.ones((3, 4))).shape)
```

```text
[[19 22]
 [43 50]]
top left by hand: 19
order matters: False
element by element:
 [[ 5 12]
 [21 32]]
ValueError: inner sizes 3 and 2 do not match
(2, 4)
```

`@` is matrix multiplication and `*` multiplies position by position. Mixing them up gives wrong numbers, often without any error.

**When your code fails, print the shapes.** Most bugs in deep learning are shape bugs. Experienced people write the shapes as comments: `X  # (batch, features)`.

## What a matrix does

A matrix is not only a table. It is also a **machine that moves vectors**. Feed in an arrow, and a changed arrow comes out. The columns tell you where the basic directions go:

```python
import numpy as np

stretch = np.array([[2, 0], [0, 1]])          # twice as wide
turn = np.array([[0, -1], [1, 0]])            # a quarter turn to the left
v = np.array([1, 1])
print("stretch:", stretch @ v)
print("turn   :", turn @ v)
print("first stretch, then turn:", turn @ stretch @ v)      # read from right to left
print("as a single matrix      :", (turn @ stretch) @ v)
```

```text
stretch: [2 1]
turn   : [-1  1]
first stretch, then turn: [-1  2]
as a single matrix      : [-1  2]
```

Two steps can be merged into one matrix. This has a consequence for neural networks. Ten layers that only multiply by matrices are no stronger than **one** layer, since they can all be merged. That is why networks need a bend between the layers, a non-linear function such as ReLU. You will meet this again in the deep learning part.

## Solving equations

"2 teas and 1 samosa cost 35. 1 tea and 3 samosas cost 55." As a matrix equation this is A x = b:

```python
import numpy as np

A = np.array([[2, 1],
              [1, 3]])
b = np.array([35, 55])
x = np.linalg.solve(A, b)
print("tea and samosa:", x, " check:", A @ x)

same = np.array([[1, 2], [2, 4]])             # the second row is twice the first
print("rank:", np.linalg.matrix_rank(same), "of 2: the second equation says nothing new")
```

```text
tea and samosa: [10. 15.]  check: [35. 55.]
rank: 1 of 2: the second equation says nothing new
```

The **rank** counts how many rows carry new information. If two columns of your data say the same, such as a height in cm and in inches, a regression cannot decide which one deserves the weight. This is called **multicollinearity**, and it makes weights unstable.

In real data there are more equations than unknowns, and no exact solution exists. Then you look for the x with the *smallest error*. That is linear regression, and `np.linalg.lstsq` calculates it.

## The main directions of data

Some vectors are only stretched by a matrix and not turned. They are called **eigenvectors**, and the factor of the stretching is the **eigenvalue**. For data, they show the directions in which it spreads the most. **PCA** uses them to describe data with fewer numbers:

```python
import numpy as np

rng = np.random.default_rng(0)
height = rng.normal(165, 8, 500)
weight = 0.9 * height - 85 + rng.normal(0, 3, 500)      # strongly connected to height
X = np.column_stack([height, weight])
X = X - X.mean(axis=0)                                   # move the centre to zero

U, S, Vt = np.linalg.svd(X, full_matrices=False)
share = S ** 2 / (S ** 2).sum()
print("share of the spread per direction:", share.round(3))
one_number = X @ Vt[0]                                   # each person as ONE number
back = np.outer(one_number, Vt[0])
print("average error after going back:", np.abs(X - back).mean().round(2))
```

```text
share of the spread per direction: [0.967 0.033]
average error after going back: 1.15
```

Two columns became one, with almost no loss, because height and weight largely say the same. With 1,000 columns you can often keep 50.

The tool is the **SVD** (singular value decomposition). It splits any matrix into simple parts, sorted by importance. If you keep only the most important parts, you get the best possible approximation of a given size.

### Why this matters for LLMs: LoRA

A layer of a language model can have 4,096 × 4,096 ≈ 16.8 million numbers. For fine-tuning, you do not change them all. You learn a small correction as the product of two thin matrices:

```python
d, r = 4096, 8
full = d * d
lora = d * r + r * d
print(f"{full:,} numbers versus {lora:,}: {lora / full:.2%}")
```

```text
16,777,216 numbers versus 65,536: 0.39%
```

Such a product has at most rank 8. The method, called **LoRA**, relies on the fact that the necessary change is simple. You will use it in the fine-tuning part, and now you know why it works.

## Beyond tables: tensors

A vector has one axis and a matrix has two. A colour picture needs three (height, width, colour), and a pile of 32 pictures needs four. Such a block of numbers with any number of axes is called a **tensor**. There is no new mathematics in it. It is a way to hand many matrices to the computer at once.

The first axis is usually the **batch**, the number of examples that are processed together. For text, the shape is often `(batch, words, features)`. When you multiply such a tensor by a matrix, the operation is carried out on the last axes and repeated for all the others:

```python
import numpy as np

texts = np.zeros((32, 10, 64))                # 32 texts, 10 words each, 64 numbers per word
layer = np.zeros((64, 8))
print((texts @ layer).shape)                  # each word now has 8 numbers
```

```text
(32, 10, 8)
```

If you can say in words what each axis means, you can follow almost any piece of deep learning code. If you cannot, stop and find out before you read on.

## In the interview: how it sounds

**Interviewer:** "What does a dot product mean?"

**You:** "Two things. As a calculation, it is a weighted sum: the inputs times their importance. As geometry, it measures how much two vectors point in the same direction. In semantic search I use the second meaning. With vectors of length 1, it equals the cosine similarity, so finding the best documents is one matrix multiplication followed by a top k."

One idea, two views, one use. That is all it takes.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| `A * B` where `A @ B` is meant | `*` works position by position |
| Not checking shapes | Print them, and write them as comments |
| `np.linalg.inv(A) @ b` | `np.linalg.solve(A, b)` is faster and more exact |
| PCA without centring or scaling | Subtract the mean, and scale if the units differ |
| Comparing vectors of different length by the dot product | Normalise, or use cosine |

Working through two or three small products by hand is worth the time, because you will then *see* why the inner sizes must match.

## Exercises

1. What is the shape of `(100 × 768) @ (768 × 2)`, and what could it mean?
2. Compute the cosine similarity of `[1, 2]` and `[2, 4]`, first by thinking.
3. Compute all pairwise similarities of 4 vectors in one line.

<details><summary>Solution to exercise 1</summary>

100 × 2. It could be 100 texts, each with an embedding of 768 numbers, turned into two scores per text, for example "positive" and "negative".
</details>

<details><summary>Solution to exercise 2</summary>

1. The second is twice the first, so both point in the same direction.
</details>

<details><summary>Solution to exercise 3</summary>

```python
import numpy as np
X = np.array([[1, 0], [0.6, 0.8], [0, 1], [-1, 0]])
X = X / np.linalg.norm(X, axis=1, keepdims=True)
print((X @ X.T).round(2))
```

Row i and column j hold the similarity of vectors i and j. The diagonal is 1, because each vector agrees with itself. This table is the heart of attention in transformers.
</details>

```questions
[B] What are a vector and a matrix?
A vector is an ordered list of numbers and can be seen as an arrow. A matrix is a table of numbers with rows and columns.
[B] When can you multiply two matrices?
When the number of columns of the first equals the number of rows of the second. (n × k) times (k × m) gives n × m.
[B] What is a dot product?
The sum of the products of matching positions. It is a weighted sum and measures how much two vectors point in the same direction.
[I] What do the eigenvectors of a covariance matrix tell you?
The directions in which the data varies, ordered by their eigenvalues. PCA projects the data onto the first few.
[I] What is the rank of a matrix?
The number of independent rows or columns. A lower rank means that some of them can be computed from others.
[I] Why normalise vectors before a similarity search?
With length 1, the dot product equals the cosine similarity, so long vectors have no unfair advantage and the search needs only one matrix multiplication.
[A] What is the SVD, and where is it used?
It writes any matrix as U Σ Vᵀ: a rotation, a stretching and another rotation. Keeping the k largest singular values gives the best approximation of rank k. It is used for PCA, latent semantic analysis, recommendations, compression and least squares.
[A] Why does LoRA work with a low rank?
The change needed to adapt a model to a task appears to be concentrated in few directions. So the update can be written as a product of two thin matrices, which cuts the trained numbers by a large factor. The original weights stay fixed, and the update can be merged into them later.
```

```quiz
[
  {"q": "X has the shape (32, 10) and W the shape (10, 4). What is the shape of X @ W?", "options": ["(32, 4)", "(10, 10)", "An error"], "answer": 0, "why": "The inner tens match, and the outer sizes remain."},
  {"q": "Two vectors are at a right angle. What is their dot product?", "options": ["1", "0", "-1"], "answer": 1, "why": "They have nothing in common in their direction."},
  {"q": "Why does a stack of purely linear layers not help?", "options": ["It is too slow", "It can be merged into a single matrix", "It overfits"], "answer": 1, "why": "A product of matrices is again one matrix."}
]
```
