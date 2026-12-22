A network that learns the training data is easy to get. A network that works on *new* data takes some craft. This lesson collects the tools that professionals use in nearly every project, and shows what each of them really does.

## The problem it solves

Neural networks have far more adjustable numbers than there are examples. They can learn anything by heart, even random labels. All tools in this lesson answer one of two questions: *how do I train faster and more safely?* and *how do I keep the network from memorising?*

**An analogy.** Think of preparing for an exam. If you learn the answers of old exams by heart, you will fail as soon as the questions change. Good preparation varies the exercises, takes breaks, checks progress with new questions, and stops before you are exhausted. Each of these has a counterpart here.

## Watch two curves

The most important picture in deep learning has two lines: the loss on the training data and the loss on the validation data. We make the problem on purpose, with few examples and a network that is too large:

```python
# env: local
import torch
from torch import nn

def data(n, seed):
    g = torch.Generator().manual_seed(seed)
    X = torch.randn(n, 20, generator=g)
    y = ((X[:, 0] + X[:, 1] * X[:, 2] + 0.8 * torch.randn(n, generator=g)) > 0).float()   # noisy labels
    return X, y

Xa, ya = data(200, 0)
Xb, yb = data(2000, 1)
torch.manual_seed(0)
model = nn.Sequential(nn.Linear(20, 256), nn.ReLU(), nn.Linear(256, 256), nn.ReLU(), nn.Linear(256, 1))
opt, loss_fn = torch.optim.Adam(model.parameters(), lr=1e-3), nn.BCEWithLogitsLoss()

print("step  train  validation")
for step in range(301):
    loss = loss_fn(model(Xa).squeeze(1), ya)
    if step in (0, 10, 25, 50, 100, 300):
        with torch.no_grad():
            print(f"{step:4}  {loss.item():5.2f}  {loss_fn(model(Xb).squeeze(1), yb).item():5.2f}")
    opt.zero_grad()
    loss.backward()
    opt.step()
```

```text
step  train  validation
   0   0.69   0.69
  10   0.50   0.60
  25   0.27   0.61
  50   0.04   0.85
 100   0.00   1.35
 300   0.00   1.73
```

The training loss falls to zero. The validation loss falls for a short time, then turns around and becomes worse than at the beginning. From that turning point on, the network learned only noise, and with growing confidence.

| What you see | What it means | What helps |
| --- | --- | --- |
| Both high | Too weak, or trained too briefly | A larger network, more steps, a better learning rate |
| Training low, validation high | Overfitting | More data, regularisation, stop earlier |
| Both low and close together | Good | Stop, or try a larger model |
| Jumping up and down | Steps too large | A smaller learning rate, a larger batch |

## Tools against memorising

**Early stopping** keeps the weights from the best moment. **Weight decay** pulls all weights a little towards zero in each step. **Dropout** switches off random neurons during training, so that no neuron can rely on a particular neighbour. Let us compare them:

```python
# env: local
import copy
import torch
from torch import nn

def data(n, seed):
    g = torch.Generator().manual_seed(seed)
    X = torch.randn(n, 20, generator=g)
    y = ((X[:, 0] + X[:, 1] * X[:, 2] + 0.8 * torch.randn(n, generator=g)) > 0).float()
    return X, y

sets = [data(200, 0), data(1000, 1), data(5000, 2)]              # train, validation, test
loss_fn = nn.BCEWithLogitsLoss()

def run(dropout=0.0, decay=0.0, stop_early=False, train=sets[0]):
    torch.manual_seed(0)
    model = nn.Sequential(nn.Linear(20, 256), nn.ReLU(), nn.Dropout(dropout),
                          nn.Linear(256, 256), nn.ReLU(), nn.Dropout(dropout), nn.Linear(256, 1))
    opt = torch.optim.AdamW(model.parameters(), lr=1e-3, weight_decay=decay)
    best, best_weights, waited = float("inf"), None, 0
    for step in range(300):
        model.train()
        loss = loss_fn(model(train[0]).squeeze(1), train[1])
        opt.zero_grad()
        loss.backward()
        opt.step()
        if stop_early:
            model.eval()
            with torch.no_grad():
                v = loss_fn(model(sets[1][0]).squeeze(1), sets[1][1]).item()
            if v < best:
                best, best_weights, waited = v, copy.deepcopy(model.state_dict()), 0
            else:
                waited += 1
                if waited >= 20:              # patience: 20 steps without improvement
                    break
    if best_weights:
        model.load_state_dict(best_weights)   # back to the best moment
    model.eval()
    with torch.no_grad():
        out = model(sets[2][0]).squeeze(1)
    return f"loss {loss_fn(out, sets[2][1]).item():.2f}, accuracy {((out > 0) == sets[2][1]).float().mean():.0%}, {step + 1} steps"

print("nothing        :", run())
print("dropout 0.5    :", run(dropout=0.5))
print("weight decay   :", run(decay=1.0))
print("early stopping :", run(stop_early=True))
print("10 x more data :", run(train=data(2000, 3)))
print("data + stopping:", run(train=data(2000, 3), stop_early=True))
```

```text
nothing        : loss 1.74, accuracy 71%, 300 steps
dropout 0.5    : loss 1.43, accuracy 72%, 300 steps
weight decay   : loss 1.39, accuracy 71%, 300 steps
early stopping : loss 0.58, accuracy 70%, 35 steps
10 x more data : loss 1.19, accuracy 77%, 300 steps
data + stopping: loss 0.44, accuracy 79%, 70 steps
```

Read both columns. Early stopping lowers the *loss* a lot, because the network no longer gives confident wrong answers. But the *accuracy* hardly moves with any of the tricks. Only more data raises it clearly, and together with early stopping you get the best of both. Tricks help, and **more data helps most**. If you cannot get more, you can often create more: turn and crop pictures, replace words by synonyms, add noise to sound. This is called **data augmentation**. The change must keep the label true. A turned cat is still a cat, but a turned 6 becomes a 9.

Early stopping costs nothing and even saves time, so use it always. The number of steps you wait is called **patience**.

## Optimisers and learning rates

Plain gradient descent uses the same step size for all weights. **Momentum** adds a memory, like a ball that keeps rolling and does not stop at every small bump. **Adam** also adapts the step size for each weight:

```python
# env: local
import torch

def valley(p):                                # flat in one direction, steep in the other
    return 0.5 * (p[0] ** 2 + 50 * p[1] ** 2)

for name, make in [("SGD", lambda p: torch.optim.SGD(p, lr=0.03)),
                   ("SGD + momentum", lambda p: torch.optim.SGD(p, lr=0.03, momentum=0.9)),
                   ("Adam", lambda p: torch.optim.Adam(p, lr=0.3))]:
    p = torch.tensor([10.0, 1.0], requires_grad=True)
    opt = make([p])
    for _ in range(100):
        opt.zero_grad()
        valley(p).backward()
        opt.step()
    print(f"{name:15} distance to the lowest point: {p.norm().item():.3f}")
```

```text
SGD             distance to the lowest point: 0.476
SGD + momentum  distance to the lowest point: 0.025
Adam            distance to the lowest point: 0.051
```

A simple recommendation: start with **AdamW** and a learning rate of 0.001 for small networks, or around 0.00002 to 0.0001 for fine-tuning large ones.

The learning rate does not have to stay the same. A common **schedule** for transformers rises from zero for the first few percent of the steps (*warm-up*), so that the still random network is not thrown off, and then falls slowly along a cosine curve:

```python
import math

def rate(step, total=1000, warmup=100, top=0.001):
    if step < warmup:
        return top * step / warmup
    progress = (step - warmup) / (total - warmup)
    return top * 0.5 * (1 + math.cos(math.pi * progress))

for step in (0, 50, 100, 400, 700, 1000):
    print(f"step {step:4}: {rate(step):.5f} {'#' * round(rate(step) * 30_000)}")
```

```text
step    0: 0.00000 
step   50: 0.00050 ###############
step  100: 0.00100 ##############################
step  400: 0.00075 ######################
step  700: 0.00025 ########
step 1000: 0.00000
```

## Keeping deep networks stable

**Normalisation.** After each layer, the numbers can drift to very large or very small values. A normalisation layer brings them back to mean 0 and standard deviation 1, followed by a learned scale. **Batch norm** does this over the examples of a batch and is used for images. **Layer norm** does it over the features of each single example and is used in transformers, because it does not depend on the batch.

```python
# env: local
import torch
from torch import nn

x = torch.tensor([[1.0, 2.0, 3.0], [100.0, 200.0, 300.0]])
print("layer norm, per row   :", nn.LayerNorm(3)(x).detach().numpy().round(1).tolist())
print("batch norm, per column:", nn.BatchNorm1d(3)(x).detach().numpy().round(1).tolist())
```

```text
layer norm, per row   : [[-1.2000000476837158, 0.0, 1.2000000476837158], [-1.2000000476837158, 0.0, 1.2000000476837158]]
batch norm, per column: [[-1.0, -1.0, -1.0], [1.0, 1.0, 1.0]]
```

**Residual connections.** In place of `x = layer(x)`, write `x = x + layer(x)`. The layer only has to learn a *correction*, and on the way back, the gradient has a direct road through the plus sign. See what this means for the first layer of a very deep network:

```python
# env: local
import torch
from torch import nn

for residual in (False, True):
    torch.manual_seed(0)
    layers = nn.ModuleList(nn.Sequential(nn.LayerNorm(32), nn.Linear(32, 32), nn.Tanh()) for _ in range(60))
    if not residual:
        layers = nn.ModuleList(nn.Sequential(nn.Linear(32, 32), nn.Tanh()) for _ in range(60))
    x = torch.randn(16, 32)
    for layer in layers:
        x = x + layer(x) if residual else layer(x)
    x.pow(2).mean().backward()
    first = next(layers[0].parameters() if not residual else layers[0][1].parameters())
    print(f"residual={residual}: gradient in the first layer {first.grad.norm().item():.1e}")
```

```text
residual=False: gradient in the first layer 5.9e-16
residual=True: gradient in the first layer 6.7e+00
```

Without the shortcut, practically nothing arrives, so the first layers never learn. With it, networks with hundreds of layers became possible. Every transformer uses it.

**Gradient clipping.** Sometimes a single strange batch produces a huge gradient that ruins everything. `torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)` between `backward()` and `step()` limits its length.

## Do not start from zero

For pictures, text and sound, you almost never train a network from the beginning. You take one that has been trained on millions of examples and adapt it. This is called **transfer learning**, and there are three levels:

1. **Use it as a feature extractor.** Keep the network fixed, take its output (the embedding), and train a small model on top. Often enough, even with a few hundred examples.
2. **Fine-tune** all or some of its weights, with a *small* learning rate, so that its knowledge is not destroyed.
3. **Train your own.** Only with a lot of data and a very special problem.

Go through these levels from top to bottom, and stop as soon as the result is good enough.

## A sensible order of work

1. Look at the data. Look at more data.
2. Run the simplest model as a baseline.
3. Learn ten examples by heart to find bugs.
4. Make the model large enough to overfit the full training data. Now you know that it is strong enough.
5. Then fight the overfitting: more data, augmentation, early stopping, dropout, weight decay.
6. Tune the learning rate first, then the rest.
7. Change **one** thing at a time and write down each run.

## In the interview: how it sounds

**Interviewer:** "Your validation loss rises while the training loss falls. What do you do?"

**You:** "That is overfitting. The first step is free: I keep the weights from the best validation point. Then I ask for more or more varied data, since that is the strongest remedy, or I create it by augmentation. After that I add dropout or weight decay, or use a smaller model. If a pretrained model exists for this kind of data, I would switch to that, because it needs far fewer examples."

**Interviewer:** "The loss rises, but the accuracy on the validation data stays the same. How can that be?"

**You:** "The network becomes more confident in its wrong answers. The loss punishes that, while the accuracy only counts right and wrong. If I use the probabilities, I stop at the lowest loss, or calibrate afterwards."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Judging by the training loss | Always plot both curves |
| Changing five settings at once | One at a time, with notes |
| Dropout still on when predicting | `model.eval()` |
| Fine-tuning with a large learning rate | 10 to 100 times smaller than from scratch |
| Augmentation that changes the label | Check a few examples by eye |

## Exercises

1. Which kinds of augmentation fit (a) photos of dogs, (b) handwritten digits, (c) customer reviews?
2. You double the batch size. What often has to change with it?
3. Training and validation loss are both high and flat from the start. Name three possible reasons.

<details><summary>Solution to exercise 1</summary>

(a) Mirroring, cropping, brightness, small rotations. (b) Small shifts and rotations, but no mirroring and no half turns, since 6 and 9 would be confused. (c) Translating to another language and back, or paraphrasing with a model, followed by a check that the mood has stayed the same.
</details>

<details><summary>Solution to exercise 2</summary>

The learning rate. A larger batch gives a more reliable gradient, so larger steps are possible. A common rule is to double it as well for SGD, and to increase it more carefully for Adam. There are also fewer steps per epoch.
</details>

<details><summary>Solution to exercise 3</summary>

The learning rate is far too small or too large. The inputs are not scaled. Labels and inputs no longer belong together after a shuffle. The gradient does not arrive, for example because a layer is frozen or was not registered. Test with ten examples first.
</details>

```questions
[B] What is early stopping?
Ending the training when the validation loss has not improved for some time, and keeping the weights from the best point.
[B] What does dropout do?
During training it switches off random neurons in each step, so the network cannot rely on single ones. For predictions all neurons are active.
[B] What is data augmentation?
Creating additional training examples by changing existing ones in ways that keep the label right, such as mirroring a photo.
[I] What is the difference between batch norm and layer norm?
Batch norm normalises each feature over the batch, layer norm normalises all features of one example. Layer norm does not depend on the batch size, so it suits transformers and generation of text.
[I] Why do residual connections help?
The layer learns a correction to its input, and the gradient can flow back through the addition without being weakened. That makes very deep networks trainable.
[I] What is transfer learning?
Using a network trained on a large general data set for a new task, either as a fixed feature extractor or by continuing the training with a small learning rate.
[A] What is the difference between Adam with L2 regularisation and AdamW?
In Adam, an L2 term is added to the gradient and then scaled by the adaptive step size, so weights with large gradients are decayed less. AdamW applies the decay directly to the weights, separate from the gradient, which works as intended and generalises better.
[A] How do you find a good learning rate?
Run a range test: raise the rate step by step over a few hundred batches and plot the loss. Choose a value somewhat below the point where the loss begins to rise sharply. Use warm-up and decay, and check again when the batch size or the model changes.
```

```quiz
[
  {"q": "Training loss 0.01, validation loss 1.4. What helps most?", "options": ["More layers", "More data", "More epochs"], "answer": 1, "why": "The network memorises, so give it more variety."},
  {"q": "Which optimiser is the usual start for transformers?", "options": ["Plain SGD", "AdamW", "None"], "answer": 1, "why": "It adapts step sizes and handles weight decay properly."},
  {"q": "You have 300 labelled photos. What do you do?", "options": ["Train a large network from zero", "Use a pretrained model", "Give up"], "answer": 1, "why": "It already knows edges, shapes and textures."}
]
```
