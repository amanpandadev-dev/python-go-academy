A picture is a table of numbers. A normal network would treat pixel 1 and pixel 5,000 as two unrelated inputs. **Convolutional neural networks** (CNNs) use what everybody knows about pictures: neighbours belong together, and a cat is a cat, whether it sits on the left or on the right.

## The problem it solves

A colour photo with 224 × 224 pixels has 150,528 numbers. A single normal layer with 1,000 neurons would need 150 million weights. And it would have to learn what an ear looks like separately for every position in the picture.

**An analogy.** You search for a friend in a crowd by moving a small magnifying glass over a photo. You use the *same* glass and look for the *same* face everywhere. A convolution does exactly this. A small pattern slides over the picture and reports at each place how well it fits.

## What a convolution does

The small pattern is called a **filter** or **kernel**. At each position, you multiply it with the pixels below it and add up. It is a dot product, so it measures *agreement*:

```python
import numpy as np

picture = np.array([[0, 0, 0, 9, 9, 9]] * 5)       # dark on the left, bright on the right
kernel = np.array([[-1, 0, 1],
                   [-1, 0, 1],
                   [-1, 0, 1]])                    # reacts to "dark, then bright"

def convolve(img, k):
    h, w = img.shape[0] - k.shape[0] + 1, img.shape[1] - k.shape[1] + 1
    out = np.zeros((h, w), dtype=int)
    for r in range(h):
        for c in range(w):
            out[r, c] = (img[r:r + 3, c:c + 3] * k).sum()
    return out

print(convolve(picture, kernel))
print("turned kernel:\n", convolve(picture, kernel.T))
```

```text
[[ 0 27 27  0]
 [ 0 27 27  0]
 [ 0 27 27  0]]
turned kernel:
 [[0 0 0 0]
 [0 0 0 0]
 [0 0 0 0]]
```

The first filter shouts exactly where the edge is and is silent elsewhere. The turned filter looks for horizontal edges and finds none.

For decades, experts designed such filters by hand. The idea of a CNN is: **let the network learn the numbers in the filter.** They are ordinary weights, and gradient descent finds them.

Two properties make this so economical:

- **Local**: each output looks only at a small region.
- **Shared**: the same nine numbers are used at every position. Whatever is learned in one corner works in all of them.

## Sizes: the formula you need

```text
output = (input + 2 × padding − kernel) / stride + 1      (rounded down)
```

- **Padding** adds a border of zeroes, so that the picture does not shrink. With a 3 × 3 kernel, a padding of 1 keeps the size.
- **Stride** is the step length. With a stride of 2, the output is half as large.

```python
# env: local
import torch
from torch import nn

x = torch.randn(1, 3, 32, 32)                 # batch, channels, height, width
for name, layer in [("3x3, no padding ", nn.Conv2d(3, 16, 3)),
                    ("3x3, padding 1  ", nn.Conv2d(3, 16, 3, padding=1)),
                    ("3x3, stride 2   ", nn.Conv2d(3, 16, 3, padding=1, stride=2)),
                    ("max pooling 2x2 ", nn.MaxPool2d(2))]:
    n = sum(p.numel() for p in layer.parameters())
    print(name, tuple(layer(x).shape), " parameters:", n)
print("a normal layer of this size would need", f"{3 * 32 * 32 * 16 * 32 * 32:,}")
```

```text
3x3, no padding  (1, 16, 30, 30)  parameters: 448
3x3, padding 1   (1, 16, 32, 32)  parameters: 448
3x3, stride 2    (1, 16, 16, 16)  parameters: 448
max pooling 2x2  (1, 3, 16, 16)  parameters: 0
a normal layer of this size would need 50,331,648
```

The shape is **(batch, channels, height, width)**. A colour picture has 3 channels: red, green, blue. A layer with 16 filters produces 16 channels, one map for each pattern. Each filter goes through all input channels at once, so here it has 3 × 3 × 3 + 1 = 28 numbers, and 16 of them make 448.

**Pooling** makes the maps smaller. Max pooling keeps only the strongest answer in each 2 × 2 field. The exact position becomes less important, and the next layer sees a larger part of the picture.

## A complete CNN

```python
# env: local
import torch
from sklearn.datasets import load_digits
from sklearn.model_selection import train_test_split
from torch import nn

torch.manual_seed(0)
X, y = load_digits(return_X_y=True)
Xa, Xb, ya, yb = train_test_split(X / 16, y, test_size=0.3, stratify=y, random_state=0)
Xa, Xb = (torch.tensor(a, dtype=torch.float32).reshape(-1, 1, 8, 8) for a in (Xa, Xb))
ya, yb = torch.tensor(ya), torch.tensor(yb)

cnn = nn.Sequential(
    nn.Conv2d(1, 16, 3, padding=1), nn.ReLU(),       # 16 maps of 8 x 8: small strokes
    nn.MaxPool2d(2),                                 # 4 x 4
    nn.Conv2d(16, 32, 3, padding=1), nn.ReLU(),      # 32 maps: combinations of strokes
    nn.MaxPool2d(2),                                 # 2 x 2
    nn.Flatten(), nn.Linear(32 * 2 * 2, 10))         # decide
plain = nn.Sequential(nn.Flatten(), nn.Linear(64, 80), nn.ReLU(), nn.Linear(80, 10))

def train(model, epochs=20):
    opt = torch.optim.AdamW(model.parameters(), lr=0.003)
    for _ in range(epochs):
        for idx in torch.randperm(len(Xa)).split(32):
            loss = nn.functional.cross_entropy(model(Xa[idx]), ya[idx])
            opt.zero_grad()
            loss.backward()
            opt.step()

def accuracy(model, X):
    model.eval()
    with torch.no_grad():
        return (model(X).argmax(1) == yb).float().mean().item()

moved = torch.roll(Xb, 1, dims=3)                    # the same digits, one pixel to the right
for name, m in (("CNN", cnn), ("plain", plain)):
    train(m)
    print(f"{name:5} {sum(p.numel() for p in m.parameters()):5} parameters: {accuracy(m, Xb):.1%},"
          f" shifted by one pixel: {accuracy(m, moved):.0%}")
```

```text
CNN    6090 parameters: 98.1%, shifted by one pixel: 64%
plain  6010 parameters: 96.9%, shifted by one pixel: 42%
```

Both have a similar number of parameters, and both do well on normal pictures. Then we move the digits by **one** pixel. A person would not even notice. The plain network loses much more than the CNN, because it had learned each pixel at its fixed place. The CNN is not perfect here either. With augmentation in training, random small shifts, both would become more robust.

## What do the layers learn?

If you look inside a CNN that was trained on photos, you find a clear order. The first layer has filters for edges and colours. The next ones react to corners and textures, then to parts such as eyes and wheels, and the last ones to whole objects. Nobody programmed this order. It arises because it is useful.

It also explains why **transfer learning** works so well. Edges and textures are useful for *all* pictures. You can take over the first layers and only train the last ones for your purpose:

```python
# env: docs
# pip install torchvision        (downloads the pretrained weights the first time)
import torch
from torch import nn
from torchvision.models import ResNet18_Weights, resnet18

weights = ResNet18_Weights.DEFAULT
model = resnet18(weights=weights)
for p in model.parameters():
    p.requires_grad = False                   # freeze everything
model.fc = nn.Linear(model.fc.in_features, 4) # a new head for our 4 classes (trainable)
prepare = weights.transforms()                # the same preparation as in the original training
optimizer = torch.optim.AdamW(model.fc.parameters(), lr=1e-3)
```

Use exactly the same preparation as in the original training (size, scaling, colour order). A wrong one is the most frequent reason for poor results with ready-made models.

You can look for yourself. Take the output of the first layer for one digit and print its 16 maps as small tables. Some light up at vertical strokes, others at horizontal ones, and a few seem to do nothing at all. That is normal. Not every filter finds a job, and this is why networks can often be made much smaller after training without losing accuracy, which is called *pruning*.

## Milestones worth knowing

- **LeNet** (1998) read handwritten digits on cheques.
- **AlexNet** (2012) won a large picture competition by a wide margin and started the deep learning wave.
- **VGG** (2014) used only small 3 × 3 filters, but many of them.
- **ResNet** (2015) introduced residual connections and made more than 100 layers possible.
- **U-Net** marks every single pixel and is used in medicine. **YOLO** finds objects and their positions in real time.
- **Vision transformers** (since 2020) cut the picture into small squares and treat them like words. With very much data they are as good or better. With little data, CNNs often keep the advantage, because the knowledge about neighbours is built in.

Convolutions are not only for pictures. In one dimension, they work on sound, sensor data and time series.

## Tasks beyond "what is it?"

| Task | Output |
| --- | --- |
| Classification | One label for the picture |
| Detection | Boxes with labels |
| Segmentation | A label for each pixel |
| Embedding | A vector, for "find similar pictures" |

Today, multimodal language models can answer many questions about pictures directly. They are flexible and need no training. A small CNN is thousands of times cheaper per picture, runs on a camera without a network, and answers in milliseconds. For "is the bottle on the assembly line closed?", at 50 bottles per second, it remains the right choice.

## In the interview: how it sounds

**Interviewer:** "Why use a CNN for images and not a fully connected network?"

**You:** "There are two reasons. Each output looks only at a small region, which fits because neighbouring pixels belong together. And the same filter is used at all positions, so a pattern is learned once and recognised everywhere. Together they cut the number of weights by several orders of magnitude, and with it the danger of overfitting."

**Interviewer:** "What is the receptive field?"

**You:** "The part of the input that can influence one output value. With one 3 × 3 layer it is 3 × 3, with two it is 5 × 5. Pooling and strides make it grow faster. If it is smaller than the object, the network can never see the whole object at once."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Wrong order of axes | PyTorch wants (batch, channels, height, width) |
| Whole numbers from 0 to 255 as input | Convert to float and scale |
| Other preparation than the pretrained model | Use its own `transforms` |
| Near-identical pictures in training and test | Split by object, patient or video, not by picture |
| Training from zero with 500 pictures | A pretrained network |

## Exercises

1. The input is 28 × 28, the kernel 5 × 5, no padding, stride 1. What is the output size? And after 2 × 2 pooling?
2. How many parameters has `Conv2d(32, 64, 3)`?
3. A network recognises cows on meadows perfectly and fails for a cow on a beach. Why?

<details><summary>Solution to exercise 1</summary>

28 − 5 + 1 = 24, so 24 × 24. After pooling, 12 × 12.
</details>

<details><summary>Solution to exercise 2</summary>

Each of the 64 filters has 32 × 3 × 3 = 288 weights and one bias. 64 × 289 = 18,496. The size of the picture does not matter.
</details>

<details><summary>Solution to exercise 3</summary>

In the training pictures, cows always stood on grass. Green was the easiest clue, so the network learned "green means cow". This is called a *shortcut* or a spurious correlation. Collect more varied pictures, and test on purpose with unusual backgrounds.
</details>

```questions
[B] What is a convolution?
A small filter slides over the input and computes a weighted sum at each position. It shows where a pattern occurs.
[B] What does pooling do?
It makes a feature map smaller, for example by keeping the maximum of each 2 × 2 field, which lowers cost and makes the exact position less important.
[B] What are channels?
The layers of values at each position. A colour picture has three, and each filter of a layer produces one new channel.
[I] How do you compute the output size of a convolution?
(input + 2 × padding − kernel) / stride + 1, rounded down.
[I] What is a receptive field?
The region of the input that can affect one output value. It grows with depth, kernel size, stride and pooling.
[I] How do you adapt a pretrained network to a new task?
Replace the last layer, freeze the rest and train the new layer. If that is not enough, unfreeze further layers and continue with a small learning rate.
[A] What is a 1 × 1 convolution good for?
It mixes channels at each position without looking at neighbours. It is used to reduce or increase the number of channels cheaply, as in bottleneck blocks, and in depthwise separable convolutions, which split spatial filtering from channel mixing.
[A] How do CNNs and vision transformers differ?
CNNs have locality and shared filters built in, which helps with little data. Vision transformers split the picture into patches and relate all of them with attention, so they see the whole picture from the first layer, but they need more data or strong pretraining. Hybrids combine both.
```

```quiz
[
  {"q": "A 3 × 3 filter on 1 channel is used on a picture of 1,000 × 1,000. How many weights does it have?", "options": ["9 (plus a bias)", "1,000,000", "9,000,000"], "answer": 0, "why": "The same nine numbers are used everywhere."},
  {"q": "Which padding keeps the size with a 3 × 3 kernel and stride 1?", "options": ["0", "1", "2"], "answer": 1, "why": "n + 2 − 3 + 1 = n."},
  {"q": "What do the first layers of a trained CNN usually detect?", "options": ["Faces", "Edges and colours", "Whole scenes"], "answer": 1, "why": "Complex patterns are built from simple ones."}
]
```
