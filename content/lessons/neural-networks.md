A neural network sounds like magic and is made of things that you already know: weighted sums, a bend, and gradient descent. In this lesson you build one from nothing, with NumPy only, and watch it learn something that no linear model can.

## The problem it solves

Linear models draw straight lines. Many problems are not straight. Is a picture a cat? No single pixel answers that, and neither does a weighted sum of pixels. You need *steps*: edges form shapes, shapes form ears, ears and whiskers form a cat. A neural network learns such steps by itself.

**An analogy.** Think of a company. The people at the entrance only see raw details. Each reports a small summary to the next level. The managers combine summaries into larger ones, and at the top somebody decides. At first, everybody reports nonsense. After each decision, the company learns how wrong it was, and everyone adjusts a little, in proportion to their part in the mistake.

## One neuron

A neuron does two things: a weighted sum, and then a bend, the **activation function**:

```python
import numpy as np

def relu(z):
    return np.maximum(z, 0)                   # negative becomes 0, positive stays

def neuron(x, w, b):
    return relu(x @ w + b)

w, b = np.array([2.0, -1.0]), 0.5
print(neuron(np.array([1.0, 1.0]), w, b))     # 2 - 1 + 0.5
print(neuron(np.array([0.0, 3.0]), w, b))     # -2.5 becomes 0
```

```text
1.5
0.0
```

Many neurons side by side form a **layer**. A layer is a matrix multiplication followed by the bend: `relu(X @ W + b)`. Several layers one after another form a network.

### Why the bend is necessary

You know from the linear algebra lesson that two matrix multiplications in a row can be merged into one. Without a bend, a hundred layers are as strong as a single one:

```python
import numpy as np
rng = np.random.default_rng(0)
X, W1, W2 = rng.normal(size=(4, 3)), rng.normal(size=(3, 5)), rng.normal(size=(5, 2))
print("two linear layers equal one:", np.allclose(X @ W1 @ W2, X @ (W1 @ W2)))
print("with ReLU between them     :", np.allclose(np.maximum(X @ W1, 0) @ W2, X @ (W1 @ W2)))
```

```text
two linear layers equal one: True
with ReLU between them     : False
```

Common activation functions: **ReLU** for the inside of a network (simple and fast), its smooth relatives **GELU** and SiLU in transformers, **sigmoid** for a yes-or-no output, and **softmax** for one of several classes.

## A problem that a line cannot solve

XOR is the smallest such problem: the answer is 1 if exactly one of the two inputs is 1. You can draw it on paper and try to separate the two kinds of points with one straight line. It is impossible. Two neurons in a hidden layer are enough. Here with weights chosen by hand:

```python
import numpy as np

X = np.array([[0, 0], [0, 1], [1, 0], [1, 1]])
h1 = np.maximum(X[:, 0] + X[:, 1], 0)         # how many ones?
h2 = np.maximum(X[:, 0] + X[:, 1] - 1, 0)     # is there more than one?
print(h1 - 2 * h2)
```

```text
[0 1 1 0]
```

The hidden layer has turned the inputs into *new features* in which the problem is easy. That is what "deep learning" means: the features are learned and not written by a person. But who finds the weights?

## Learning: backpropagation

Training repeats four steps:

1. **Forward**: compute the prediction.
2. **Loss**: how wrong is it?
3. **Backward**: how much did each weight contribute to the mistake? These are the gradients.
4. **Update**: move each weight a little against its gradient.

Step 3 is called **backpropagation**, and it is nothing but the **chain rule** from school. If a change of `w` changes `z`, and `z` changes the loss, then multiply the two effects. You start at the end and go backwards, layer by layer, and reuse what you have already computed.

```python
# loss = (w * x + b - y)^2,  with x = 2, y = 10
w, b, x, y = 3.0, 1.0, 2.0, 10.0
z = w * x + b                                 # forward: 7
loss = (z - y) ** 2                           # 9

d_loss_z = 2 * (z - y)                        # backward: how does the loss react to z?
d_loss_w = d_loss_z * x                       # and z reacts to w with the factor x
d_loss_b = d_loss_z * 1
print("gradients:", d_loss_w, d_loss_b)

tiny = 1e-6                                   # check: change w a little and look
print("checked  :", round((((w + tiny) * x + b - y) ** 2 - loss) / tiny, 3))
```

```text
gradients: -12.0 -6.0
checked  : -12.0
```

The second way, wiggling a weight and looking at what happens, is easy to understand, but it needs one run for *each* weight. Backpropagation gets all gradients in one backward pass. Without this trick, networks with billions of weights could not be trained.

## The complete network

```python
import numpy as np

rng = np.random.default_rng(1)
n = 600                                       # two spirals: impossible for a straight line
t = np.linspace(0.3, 3, n // 2)
X = np.vstack([np.column_stack([t * np.cos(2 * t + s), t * np.sin(2 * t + s)]) for s in (0, np.pi)])
X += rng.normal(0, 0.05, X.shape)
y = np.repeat([0, 1], n // 2)

sizes = [2, 32, 32, 1]
W = [rng.normal(0, np.sqrt(2 / a), (a, b)) for a, b in zip(sizes, sizes[1:])]
B = [np.zeros(b) for b in sizes[1:]]

def forward(X):
    values = [X]
    for i, (w, b) in enumerate(zip(W, B)):
        z = values[-1] @ w + b
        values.append(np.maximum(z, 0) if i < len(W) - 1 else 1 / (1 + np.exp(-z)))
    return values                             # keep all of them: the way back needs them

rate = 0.3
for step in range(3001):
    values = forward(X)
    p = values[-1].ravel()
    if step % 1000 == 0:
        loss = -np.mean(y * np.log(p + 1e-9) + (1 - y) * np.log(1 - p + 1e-9))
        print(f"step {step:4}: loss {loss:.3f}, accuracy {np.mean((p > 0.5) == y):.0%}")
    delta = (p - y)[:, None] / n              # sigmoid with cross-entropy: prediction minus truth
    for i in reversed(range(len(W))):
        grad_w, grad_b = values[i].T @ delta, delta.sum(axis=0)
        if i:
            delta = (delta @ W[i].T) * (values[i] > 0)     # through the weights, then through ReLU
        W[i] -= rate * grad_w
        B[i] -= rate * grad_b
```

```text
step    0: loss 0.840, accuracy 50%
step 1000: loss 0.001, accuracy 100%
step 2000: loss 0.000, accuracy 100%
step 3000: loss 0.000, accuracy 100%
```

This is a real neural network in about 25 lines. Take your time with the backward part. For each layer, from the last to the first:

- `values[i].T @ delta`: the gradient of a weight is "what came in" times "how wrong it was at the output".
- `delta @ W[i].T`: the error is passed back through the same weights through which the signal came.
- `* (values[i] > 0)`: ReLU let through only positive values, so only there does the error flow back.

Everything that PyTorch does is a larger and faster version of this loop.

### Two details that decide between success and failure

**Starting values.** If all weights began at 0, all neurons of a layer would compute the same, get the same gradient, and stay the same for ever. Random numbers break the symmetry. Their size matters too: if they are too large, the signals explode from layer to layer, and if they are too small, they fade away. The factor `sqrt(2 / inputs)` is called *He initialisation* and fits ReLU.

**Scaled inputs.** If one input is around 100,000 and another one around 0.01, the learning rate cannot suit both. Standardise your inputs.

If you want to see learning happen, change the loop so that it prints every 50 steps, and then play. Use 4 neurons in place of 32. Use a rate of 5. Use a single hidden layer. Ten minutes of breaking this small network teach more than an hour of reading about large ones.

## How large should it be?

Count the numbers it can adjust:

```python
sizes = [784, 128, 64, 10]                    # small pictures of digits, 28 x 28
total = 0
for a, b in zip(sizes, sizes[1:]):
    print(f"layer {a} -> {b}: {a * b + b:,} parameters")
    total += a * b + b
print(f"total: {total:,}")
```

```text
layer 784 -> 128: 100,480 parameters
layer 128 -> 64: 8,256 parameters
layer 64 -> 10: 650 parameters
total: 109,386
```

Each connection has a weight, and each neuron has one more number, the **bias** `b`. In theory, a single hidden layer can approximate any reasonable function, if it is wide enough (the *universal approximation theorem*). In practice, several layers need far fewer neurons, since each level can build on the one before.

Begin with something small. First make sure that it can learn ten examples by heart. If it cannot, there is a bug, and more data will not help.

## In the interview: how it sounds

**Interviewer:** "Explain backpropagation."

**You:** "It computes how much every weight contributed to the error, using the chain rule. In the forward pass I store the output of each layer. Then I go backwards. At the output, the error is prediction minus truth. For each layer, the gradient of the weights is the stored input times the error, and the error for the layer before is the current one, sent back through the weights and multiplied by the slope of the activation."

**Interviewer:** "What is the vanishing gradient problem?"

**You:** "On the way back, the error is multiplied by the slope in each layer. The slope of a sigmoid is at most 0.25, so after ten layers hardly anything is left, and the first layers learn nothing. ReLU has a slope of 1 for positive values. Good initialisation, normalisation and residual connections help as well."

## A real use

The router that decides whether a message goes to billing or support can be a network with one hidden layer on top of text embeddings: 1,536 inputs, 64 neurons, 5 outputs, fewer than 100,000 parameters. It trains in seconds on a laptop and answers in microseconds. The same kind of small network sits, thousands of times, inside each large language model. In every transformer block there is a "feed-forward" part, which is exactly `linear → activation → linear`.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| All weights start at zero | Random values of the right size |
| Unscaled inputs | Standardise |
| No activation between layers | It stays a linear model |
| A sigmoid in all hidden layers | ReLU or GELU |
| Making it larger before it works | Learn ten examples by heart first |

## Exercises

1. How many parameters has a layer with 100 inputs and 50 neurons?
2. Remove the ReLU in the complete network by hand. What accuracy do you expect?
3. Why do we keep all intermediate values in `forward`, and what does it cost?

<details><summary>Solution to exercise 1</summary>

100 × 50 weights + 50 biases = 5,050.
</details>

<details><summary>Solution to exercise 2</summary>

Without the bend, it is logistic regression, however many layers it has. A straight line cannot separate two spirals, so the accuracy stays somewhere around 50 to 65%. Try it: replace `np.maximum(z, 0)` with `z`, and remove the factor `(values[i] > 0)`.
</details>

<details><summary>Solution to exercise 3</summary>

The gradient of each weight is "input of the layer times error", so the inputs are needed on the way back. This costs memory, and it is why *training* a model needs several times more memory than *using* it. When you only predict, you can throw the values away.
</details>

```questions
[B] What does an artificial neuron compute?
A weighted sum of its inputs plus a bias, followed by an activation function.
[B] Why do neural networks need activation functions?
Without them, all layers could be merged into a single linear one, and the network could only learn straight relations.
[B] What are the steps of training?
Forward pass, loss, backward pass for the gradients, and an update of the weights. This is repeated many times.
[I] What is backpropagation?
An efficient use of the chain rule that computes the gradients of all weights in one backward pass, reusing the results of later layers.
[I] What are vanishing and exploding gradients?
Gradients that become tiny or huge while they are multiplied through many layers. ReLU, good initialisation, normalisation, residual connections and gradient clipping help.
[I] Why are weights initialised randomly?
With equal values, all neurons in a layer would receive the same gradient and learn the same thing. The size of the random values is chosen so that signals keep a similar strength from layer to layer.
[A] What does the universal approximation theorem say, and what does it not say?
One hidden layer with enough neurons can approximate any continuous function on a bounded region. It does not say how many neurons are needed, that training will find the weights, or that the result works on new data.
[A] Why is the gradient of softmax with cross-entropy so simple?
The derivative of the logarithm cancels with that of the exponential, which leaves predicted probability minus true label for each class. That is cheap, numerically stable if both are computed together, and does not vanish when the model is confidently wrong.
```

```quiz
[
  {"q": "What does relu(-3) return?", "options": ["-3", "0", "3"], "answer": 1, "why": "Negative values become 0."},
  {"q": "A layer goes from 10 to 5 neurons. How many parameters are there?", "options": ["50", "55", "15"], "answer": 1, "why": "50 weights and 5 biases."},
  {"q": "In which direction does backpropagation work?", "options": ["From the input to the output", "From the loss back to the first layer", "In random order"], "answer": 1, "why": "Each layer needs the error of the one behind it."}
]
```
