In the last lesson you wrote the backward pass by hand. **PyTorch** does it for you, on one processor or on a thousand graphics cards. It is the standard library for deep learning, and nearly every open model you will ever use is written in it.

## The problem it solves

Our network had two hidden layers, and the backward part already needed careful thought. A modern model has hundreds of layers of different kinds. Deriving all gradients by hand is hopeless. PyTorch **records** what you compute and derives the gradients on its own. And it can run everything on a GPU, which is often ten to a hundred times faster.

**An analogy.** It is like walking through a cave with a thread. While you go forward, PyTorch lays out a thread through every operation. When you call `backward()`, it follows the thread back and hands out to each weight its share of the mistake.

These examples run on your own computer. A graphics card is not necessary for them.

```bash
pip install torch
```

## Tensors

A tensor is a NumPy array with two extra abilities: it can live on a GPU, and it can remember gradients.

```python
# env: local
import numpy as np
import torch

x = torch.tensor([[1.0, 2.0], [3.0, 4.0]])
print(x.shape, x.dtype, x.device)
print(x @ x.T, x.mean(dim=0))                 # dim is what NumPy calls axis
print(torch.from_numpy(np.ones(2)).dtype, x.numpy().shape)

device = "cuda" if torch.cuda.is_available() else "mps" if torch.backends.mps.is_available() else "cpu"
x = x.to(device)                              # moves the data; returns a new tensor
```

```text
torch.Size([2, 2]) torch.float32 cpu
tensor([[ 5., 11.],
        [11., 25.]]) tensor([2., 3.])
torch.float64 (2, 2)
```

Almost everything from the NumPy lesson works the same way: slices, broadcasting, masks. `mps` is the graphics part of Apple computers. Notice the default type: PyTorch uses `float32`, and NumPy `float64`. Mixing them causes the error "expected Float but found Double", which you repair with `.float()`.

## Automatic gradients

```python
# env: local
import torch

w = torch.tensor(3.0, requires_grad=True)     # please watch this one
b = torch.tensor(1.0, requires_grad=True)
loss = (w * 2.0 + b - 10.0) ** 2              # forward: PyTorch records each step
loss.backward()                               # backward: fills in .grad
print(w.grad, b.grad)

loss = (w * 2.0 + b - 10.0) ** 2
loss.backward()
print("second time:", w.grad, "- gradients are ADDED up!")

with torch.no_grad():                         # no recording: for predictions and updates
    w -= 0.01 * w.grad
print(w)
```

```text
tensor(-12.) tensor(-6.)
second time: tensor(-24.) - gradients are ADDED up!
tensor(3.2400, requires_grad=True)
```

The numbers −12 and −6 are the same as those from our calculation by hand.

The second part shows the most famous trap in PyTorch. `backward()` **adds** to the gradients that are already there. If you forget to reset them, each step contains all earlier ones. Hence the line `optimizer.zero_grad()` in every training loop.

## The training loop

Here is the spiral from the last lesson again. Compare it with the version by hand:

```python
# env: local
import torch
from torch import nn

torch.manual_seed(0)
t = torch.linspace(0.3, 3, 300)
X = torch.cat([torch.stack([t * torch.cos(2 * t + s), t * torch.sin(2 * t + s)], 1) for s in (0, torch.pi)])
X = X + 0.05 * torch.randn_like(X)
y = torch.cat([torch.zeros(300), torch.ones(300)])

model = nn.Sequential(nn.Linear(2, 32), nn.ReLU(), nn.Linear(32, 32), nn.ReLU(), nn.Linear(32, 1))
loss_fn = nn.BCEWithLogitsLoss()              # contains the sigmoid
optimizer = torch.optim.Adam(model.parameters(), lr=0.01)

for step in range(301):
    logits = model(X).squeeze(1)              # 1. forward
    loss = loss_fn(logits, y)                 # 2. loss
    optimizer.zero_grad()                     # 3. forget the old gradients
    loss.backward()                           # 4. backward
    optimizer.step()                          # 5. update
    if step % 100 == 0:
        accuracy = ((logits > 0) == y).float().mean()
        print(f"step {step}: loss {loss.item():.3f}, accuracy {accuracy:.0%}")
```

```text
step 0: loss 0.698, accuracy 51%
step 100: loss 0.002, accuracy 100%
step 200: loss 0.001, accuracy 100%
step 300: loss 0.000, accuracy 100%
```

**Learn these five lines by heart.** You will find them in the training of a small classifier and in that of a large language model.

Three details:

- The last layer has **no** sigmoid. `BCEWithLogitsLoss` works on the raw scores, the *logits*, because that is numerically safer. The same holds for `CrossEntropyLoss` with several classes: never put a softmax in front of it.
- **Adam** is an optimiser that adapts the step size for each weight. It is a good default. Its variant **AdamW** is the standard for transformers.
- `loss.item()` turns a tensor with one element into a normal number. If you store the tensor itself in a list, you keep the whole recorded thread alive, and the memory fills up.

## Your own model as a class

For anything beyond a simple chain, write a class. In `__init__` you create the parts, and in `forward` you say how the data flows:

```python
# env: local
import torch
from torch import nn

class Net(nn.Module):
    def __init__(self, inputs, hidden, classes):
        super().__init__()                    # necessary, or nothing is registered
        self.first = nn.Linear(inputs, hidden)
        self.second = nn.Linear(hidden, hidden)
        self.out = nn.Linear(hidden, classes)

    def forward(self, x):
        h = torch.relu(self.first(x))
        h = h + torch.relu(self.second(h))    # a shortcut: a residual connection
        return self.out(h)

model = Net(64, 32, 10)
print(model(torch.randn(5, 64)).shape)
print("parameters:", sum(p.numel() for p in model.parameters()))
print([name for name, _ in model.named_parameters()][:3])
```

```text
torch.Size([5, 10])
parameters: 3466
['first.weight', 'first.bias', 'second.weight']
```

Call the model with `model(x)` and not with `model.forward(x)`. The first also runs PyTorch's own preparations. The class finds its layers by itself, because you stored them as attributes. If you keep layers in a normal Python list, they are *not* found and never trained. Use `nn.ModuleList`.

## Data in portions

Real data does not fit into one step. A `DataLoader` shuffles it and hands out **mini-batches**:

```python
# env: local
import torch
from sklearn.datasets import load_digits
from sklearn.model_selection import train_test_split
from torch import nn
from torch.utils.data import DataLoader, TensorDataset

torch.manual_seed(0)
X, y = load_digits(return_X_y=True)           # 1,797 pictures of digits with 8 x 8 pixels
Xa, Xb, ya, yb = train_test_split(X / 16, y, test_size=0.25, stratify=y, random_state=0)
to = lambda a, kind: torch.tensor(a, dtype=kind)
train = DataLoader(TensorDataset(to(Xa, torch.float32), to(ya, torch.long)), batch_size=32, shuffle=True)
valid = DataLoader(TensorDataset(to(Xb, torch.float32), to(yb, torch.long)), batch_size=256)

model = nn.Sequential(nn.Linear(64, 64), nn.ReLU(), nn.Dropout(0.2), nn.Linear(64, 10))
loss_fn = nn.CrossEntropyLoss()
optimizer = torch.optim.AdamW(model.parameters(), lr=0.003)

def evaluate():
    model.eval()                              # switches dropout off
    with torch.no_grad():                     # saves memory and time
        right = sum((model(a).argmax(1) == b).sum().item() for a, b in valid)
    return right / len(yb)

for epoch in range(1, 16):
    model.train()                             # switches dropout on
    for a, b in train:
        loss = loss_fn(model(a), b)
        optimizer.zero_grad()
        loss.backward()
        optimizer.step()
    if epoch in (1, 5, 15):
        print(f"epoch {epoch:2}: validation accuracy {evaluate():.1%}")
```

```text
epoch  1: validation accuracy 82.0%
epoch  5: validation accuracy 94.0%
epoch 15: validation accuracy 96.9%
```

- An **epoch** is one pass through all training data. A **batch** is the portion for one step.
- Labels for `CrossEntropyLoss` are whole numbers (`torch.long`), not one-hot vectors.
- **`model.eval()` and `model.train()`** switch layers that behave differently in training, such as dropout and batch normalisation. Forgetting `eval()` gives results that are worse and change from call to call.

## Saving and loading

```python
# env: local
import io
import torch
from torch import nn

model = nn.Linear(3, 1)
file = io.BytesIO()                           # normally a path such as "model.pt"
torch.save(model.state_dict(), file)          # the weights only
file.seek(0)
other = nn.Linear(3, 1)                       # build the same structure first
other.load_state_dict(torch.load(file, weights_only=True))
x = torch.ones(1, 3)
print(torch.equal(model(x), other(x)))
```

```text
True
```

Save the `state_dict`, a dictionary of the weights, and not the whole object. `weights_only=True` prevents that a file from the internet runs code while it is being loaded. Most open models come as **safetensors** files, which contain nothing but numbers. For a training that takes days, also save the state of the optimiser and the step number, so that you can continue after a crash.

## Reproducible runs

If you train twice and get different results, you cannot tell whether a change helped. Randomness enters in three places: the starting weights, the order of the data, and layers such as dropout. `torch.manual_seed(0)` at the top fixes all three on a CPU. On a GPU, some operations still differ slightly from run to run.

Do not trust a single seed either. If version B is better than A by half a percent, repeat both with three to five seeds and compare the averages and their spread. Many published "improvements" are smaller than the difference between two seeds. Note the seed, the settings and the version of the data together with each result, even if it is only in a simple table.

## When it does not work

Go through this list from top to bottom. It is ordered by how often each point is the reason:

1. **Print the shapes.** `(32,)` against `(32, 1)` gives a wrong loss through broadcasting, with only a warning.
2. **Learn one batch by heart.** Train on the same 10 examples for 200 steps. The loss must go to almost 0. If it does not, there is a bug.
3. **The learning rate.** Try 10 times more and 10 times less. If the loss becomes `nan`, it is too large.
4. Is `zero_grad()` there? `eval()` for the validation?
5. Look at the **data** as it goes in: are pictures and labels still in the same order after shuffling?

"CUDA out of memory" means a smaller batch, half precision (`torch.autocast`), or a smaller model.

## In the interview: how it sounds

**Interviewer:** "What happens in `loss.backward()`?"

**You:** "During the forward pass, PyTorch builds a graph of all operations on tensors that need gradients. `backward` goes through this graph from the loss to the leaves, applies the chain rule at each operation, and adds the result to `.grad` of every parameter. It does not change the weights. That is done by `optimizer.step()`."

**Interviewer:** "Why are gradients added and not replaced?"

**You:** "It allows *gradient accumulation*. If a batch of 64 does not fit into memory, I run four batches of 16, divide each loss by four, call `backward` each time, and call `step` once at the end. And if a weight is used in several places, its gradients must be added anyway."

## A real use

When you load an open language model with the `transformers` library, you get an `nn.Module` like the ones above. `model.parameters()`, `.to("cuda")`, `eval()`, `no_grad()` and the five lines of the training loop work unchanged. Fine-tuning in the coming part of this course is this lesson with a larger model.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| `zero_grad()` forgotten | Once per step, before `backward()` |
| Softmax before `CrossEntropyLoss` | Pass the raw scores |
| No `eval()` and `no_grad()` for predictions | Both, always |
| Storing `loss` in a list | `loss.item()` |
| Model on the GPU, data on the CPU | Move both to the same `device` |

## Exercises

1. Write a training step with gradient accumulation over 4 small batches.
2. A model for 3 classes returns `[2.0, 1.0, 0.1]`. What do you do to get probabilities?
3. How do you keep some layers from being trained?

<details><summary>Solution to exercise 1</summary>

```python
# env: local
import torch
from torch import nn

torch.manual_seed(0)
model, loss_fn = nn.Linear(4, 1), nn.MSELoss()
X, y = torch.randn(64, 4), torch.randn(64, 1)

loss_fn(model(X), y).backward()               # one large batch
large = model.weight.grad.clone()
model.zero_grad()
for a, b in zip(X.split(16), y.split(16)):    # four small ones
    (loss_fn(model(a), b) / 4).backward()
print(torch.allclose(large, model.weight.grad, atol=1e-6))
```

</details>

<details><summary>Solution to exercise 2</summary>

`torch.softmax(scores, dim=-1)`, only for display or for a threshold. For the most likely class, `argmax` on the raw scores is enough, because softmax does not change the order.
</details>

<details><summary>Solution to exercise 3</summary>

Set `p.requires_grad = False` for their parameters, and pass only the others to the optimiser. This is called *freezing*. It is used when you put a new head on a ready-made model.
</details>

```questions
[B] What is a tensor?
A multi-dimensional array, similar to a NumPy array, that can live on a GPU and take part in automatic differentiation.
[B] What are the five steps of a PyTorch training loop?
Forward pass, loss, zero_grad, backward, and optimizer.step.
[B] What are an epoch and a batch?
An epoch is one pass through all training data. A batch is the group of examples used for one update.
[I] What is the difference between model.eval() and torch.no_grad()?
eval switches layers such as dropout and batch normalisation to prediction mode. no_grad stops the recording of operations, which saves memory. For predictions you want both.
[I] Why do you pass logits to CrossEntropyLoss?
It computes log-softmax itself in a numerically stable way. A softmax before it would be applied twice, which flattens the gradients.
[I] What does requires_grad do?
It tells PyTorch to record operations on this tensor, so that backward can compute its gradient.
[A] How do you reduce GPU memory in training?
A smaller batch with gradient accumulation, mixed precision, gradient checkpointing, which recomputes activations, freezing or LoRA, memory-efficient attention, 8-bit optimisers, and finally splitting the model over several GPUs.
[A] What does torch.compile do?
It captures the model's operations as a graph and compiles them into optimised kernels, which reduces Python overhead and fuses operations. The first run is slower, and changing input shapes can trigger new compilations.
```

```quiz
[
  {"q": "You forget zero_grad(). What happens?", "options": ["An error", "Gradients of earlier steps are added", "Nothing"], "answer": 1, "why": "backward adds to what is there."},
  {"q": "Which call changes the weights?", "options": ["loss.backward()", "optimizer.step()", "model(x)"], "answer": 1, "why": "backward only computes the gradients."},
  {"q": "Validation results change with every run on the same data. What is likely missing?", "options": ["model.eval()", "A GPU", "More epochs"], "answer": 0, "why": "Dropout is still switching neurons off at random."}
]
```
