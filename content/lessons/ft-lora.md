Training all weights of a language model needs a machine that costs more than a car. **LoRA** changes less than one percent of the numbers and gets nearly the same result on most tasks. It is the reason why you can fine-tune a model on one graphics card. In this lesson you build LoRA yourself in about 15 lines, and then use the library.

## The problem it solves

A model with 7 billion weights stored as 16-bit numbers takes 14 GB. To *train* it, you also need a gradient and two memory values of the optimizer for each weight. That is roughly 80 to 100 GB. And at the end you have a full 14 GB copy for each task. Ten tasks, ten copies.

**An analogy.** You have a printed textbook and want a version for nurses. You could print the whole book again with changes. Or you put thin transparent sheets with notes on the pages. The book stays the same. For teachers you use other sheets on the same book. LoRA trains the sheets.

## The idea in one formula

A layer of a neural network multiplies its input with a big table of numbers, the matrix `W`. Fine-tuning would change it to `W + change`. LoRA makes two bets:

1. `W` stays frozen. Only the change is trained.
2. The change is *simple*. It does not need a full table; the product of two thin tables, `B × A`, is enough.

If `W` has 4,096 × 4,096 numbers, that is about 16.8 million. With thin tables of width 8 (the **rank**, `r`), you need 4,096 × 8 + 8 × 4,096:

```python
def lora_share(size, rank):
    full, small = size * size, 2 * size * rank
    return full, small, 100 * small / full

for r in (4, 8, 16, 64):
    full, small, pct = lora_share(4096, r)
    print(f"rank {r:>2}: {small:>9,} instead of {full:,} numbers = {pct:.2f} %")
```

```text
rank  4:    32,768 instead of 16,777,216 numbers = 0.20 %
rank  8:    65,536 instead of 16,777,216 numbers = 0.39 %
rank 16:   131,072 instead of 16,777,216 numbers = 0.78 %
rank 64:   524,288 instead of 16,777,216 numbers = 3.12 %
```

## Build it yourself

```python
# env: local
import torch
from torch import nn

class LoRALinear(nn.Module):
    def __init__(self, base: nn.Linear, r=4, alpha=8):
        super().__init__()
        self.base = base
        for p in self.base.parameters():
            p.requires_grad = False                          # the book stays as it is
        self.A = nn.Parameter(torch.randn(r, base.in_features) * 0.01)
        self.B = nn.Parameter(torch.zeros(base.out_features, r))   # zeros: at the start nothing changes
        self.scale = alpha / r

    def forward(self, x):
        return self.base(x) + (x @ self.A.T @ self.B.T) * self.scale

torch.manual_seed(0)
base = nn.Linear(64, 64)
layer = LoRALinear(base)
x = torch.randn(5, 64)
print("same output before training:", torch.allclose(base(x), layer(x)))

# A new task: the old answer plus a simple change.
u, v = torch.randn(64, 1), torch.randn(1, 64)
inputs = torch.randn(512, 64)
goal = base(inputs).detach() + inputs @ v.T @ u.T * 0.1

opt = torch.optim.Adam([layer.A, layer.B], lr=0.01)
for step in range(81):
    loss = ((layer(inputs) - goal) ** 2).mean()
    opt.zero_grad(); loss.backward(); opt.step()
    if step % 20 == 0:
        print(step, round(loss.item(), 4))
trained = sum(p.numel() for p in layer.parameters() if p.requires_grad)
print("trained", trained, "of", sum(p.numel() for p in layer.parameters()), "numbers")
```

```text
same output before training: True
0 0.8868
20 0.1055
40 0.0109
60 0.0016
80 0.0002
trained 512 of 4672 numbers
```

Three details to understand:

- **`B` starts as zeros.** So `B × A` is zero, and the model behaves exactly as before. Training starts from the good model and not from a damaged one.
- **`alpha / r`** scales the change. If you double the rank, the scale halves, so you do not have to look for a new learning rate.
- **The optimizer only gets `A` and `B`.** Gradients and optimizer memory exist only for these. That is where the memory saving comes from.

The loss falls to almost nothing although nine out of ten numbers were never touched. This works because the change we asked for really was simple. Researchers found that the changes in real fine-tuning are usually simple in the same sense: the model already knows language, logic and most of the world, and only needs a small push in one direction.

## The library: PEFT

In real work you do not rewrite layers by hand. The `peft` library finds the right layers in a model and wraps them. The model here is tiny and has random weights, so that the example runs on any computer in seconds. With a real model you would replace the two lines that create it by `AutoModelForCausalLM.from_pretrained("name")`.

```python
# env: local
import torch
from transformers import LlamaConfig, LlamaForCausalLM
from peft import LoraConfig, get_peft_model

torch.manual_seed(0)
model = LlamaForCausalLM(LlamaConfig(vocab_size=1000, hidden_size=128, intermediate_size=256,
                                     num_hidden_layers=2, num_attention_heads=4))
config = LoraConfig(
    r=8,
    lora_alpha=16,
    lora_dropout=0.05,                             # switches parts off at random, against memorising
    target_modules=["q_proj", "v_proj"],           # which layers get the thin tables
    task_type="CAUSAL_LM",
)
model = get_peft_model(model, config)
model.print_trainable_parameters()
print([n for n, p in model.named_parameters() if p.requires_grad][0])
model.save_pretrained("my-adapter")

import os
print(sorted(f for f in os.listdir("my-adapter") if f.startswith("adapter")))
print(os.path.getsize("my-adapter/adapter_model.safetensors") // 1024, "KB")
```

```text
trainable params: 8,192 || all params: 592,512 || trainable%: 1.3826
base_model.model.model.layers.0.self_attn.q_proj.lora_A.default.weight
['adapter_config.json', 'adapter_model.safetensors']
33 KB
```

Only the adapter is saved. For a 7-billion model, that is some 20 to 200 MB instead of 14 GB. You can keep one adapter for each customer or task, and even load several on one base model at the same time.

`q_proj` and `v_proj` are two of the four attention tables you know from the transformer lesson. `target_modules="all-linear"` puts adapters on all linear layers and is a good default today. It trains a bit slower and usually learns better.

## Settings that matter

| Setting | Start with | What it does |
| --- | --- | --- |
| `r` | 16 | How complex the change may be. More for broad tasks, less for a simple format |
| `lora_alpha` | equal to `r` or twice `r` | How strongly the change acts |
| `target_modules` | `"all-linear"` | Where adapters are placed |
| Learning rate | 1e-4 to 2e-4 | Higher than in full fine-tuning, because the tables start at zero |
| Epochs | 1 to 3 | More leads to memorising, especially with few examples |

Change one thing at a time. If the validation loss falls and then rises again, the model has started to memorise: stop earlier or add data. Playing with `r` between 8 and 64 rarely saves a project; better data often does.

## QLoRA: an even smaller machine

LoRA saves memory for gradients and optimizer. But the frozen weights still take 14 GB. **Quantisation** stores each weight with 4 bits instead of 16. The table gets a little inexact, but it is frozen anyway, and the adapter learns to work with it. LoRA on a 4-bit base is called **QLoRA**.

```python
def gigabytes(billions, bits):
    return billions * 1e9 * bits / 8 / 1e9

print(f"{'model':>6} {'16 bit':>8} {'8 bit':>7} {'4 bit':>7}")
for size in (1, 7, 13, 70):
    print(f"{size:>5}B {gigabytes(size, 16):>7.1f} {gigabytes(size, 8):>7.1f} {gigabytes(size, 4):>7.1f}")
```

```text
 model   16 bit   8 bit   4 bit
    1B     2.0     1.0     0.5
    7B    14.0     7.0     3.5
   13B    26.0    13.0     6.5
   70B   140.0    70.0    35.0
```

Add a few GB for the adapter training and the data. A 7-billion model with QLoRA fits on a card with 8 to 12 GB, for example on a free cloud notebook. The code needs an NVIDIA card:

```python
# env: docs
import torch
from transformers import AutoModelForCausalLM, BitsAndBytesConfig
from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training

quant = BitsAndBytesConfig(
    load_in_4bit=True,
    bnb_4bit_quant_type="nf4",                 # a number format made for the typical spread of weights
    bnb_4bit_compute_dtype=torch.bfloat16,     # calculations still use 16 bits
)
model = AutoModelForCausalLM.from_pretrained("Qwen/Qwen3-4B", quantization_config=quant, device_map="auto")
model = prepare_model_for_kbit_training(model)
model = get_peft_model(model, LoraConfig(r=16, lora_alpha=32, target_modules="all-linear", task_type="CAUSAL_LM"))
```

## Merging: when the adapter becomes part of the model

An adapter adds two small multiplications to each layer. For the fastest answers, add the change into the weights once: `W_new = W + B × A × scale`. Afterwards you have a normal model. Let us prove that nothing changes, using the class from above in a short form:

```python
# env: local
import torch

torch.manual_seed(1)
W, A, B, scale = torch.randn(6, 6), torch.randn(2, 6), torch.randn(6, 2), 2.0
x = torch.randn(3, 6)

with_adapter = x @ W.T + (x @ A.T @ B.T) * scale
merged = W + (B @ A) * scale
print(torch.allclose(with_adapter, x @ merged.T, atol=1e-5))
```

```text
True
```

In PEFT, `model.merge_and_unload()` does this. Merge when one task gets all the traffic. Keep adapters separate when many customers share one base model.

## In the interview: how it sounds

**Interviewer:** "Explain LoRA to me in one minute."

**You:** "We freeze the original weights and train only a change. We assume the change is simple enough to be written as the product of two thin matrices of rank r. For a 4,096 by 4,096 layer and rank 8, that is 0.4 percent of the numbers. One matrix starts at zero, so training begins at the original model. We save memory for gradients and optimizer, and the result is a small file that we can exchange or merge."

**Interviewer:** "When is LoRA not enough?"

**You:** "When the model has to learn something very different and large, such as a new language or a whole new domain of knowledge from millions of documents. Then full training, or a much higher rank, is better. For style, format and classification I have not needed it."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Loss does not move at all | Check `print_trainable_parameters()`. If it says 0, `target_modules` has the wrong names |
| Learning rate copied from full fine-tuning | Use one that is about ten times higher |
| Adapter loaded on a different base model | An adapter only fits the exact base it was trained on. Store the name and version with it |
| Rank 256 with 200 examples | The model memorises them. Start with 16 |
| Comparing only the training loss | Compare the answers on the test set |

## Exercises

1. A layer has 1,024 inputs and 4,096 outputs. How many numbers does LoRA with rank 16 train, and which share is that?
2. What would happen if both `A` and `B` started with zeros?
3. Change the training example so that the goal needs a change of rank 3, and compare LoRA with `r=1` and `r=4`.

<details><summary>Solution to exercise 1</summary>

```python
full = 1024 * 4096
small = 16 * 1024 + 4096 * 16
print(small, full, f"{100 * small / full:.2f} %")
```

`A` has 16 × 1,024 numbers, `B` has 4,096 × 16.
</details>

<details><summary>Solution to exercise 2</summary>

Nothing would ever be learned. The gradient of `A` contains `B` as a factor and the gradient of `B` contains `A`. If both are zero, both gradients are zero. One random and one zero table is the trick: no change at the start, but a way to learn.
</details>

<details><summary>Solution to exercise 3</summary>

```python
# env: local
import torch

torch.manual_seed(0)
x = torch.randn(512, 32)
goal = x @ (torch.randn(32, 3) @ torch.randn(3, 32)) * 0.1       # a change of rank 3

for r in (1, 4):
    A = (torch.randn(r, 32) * 0.01).requires_grad_()
    B = torch.zeros(32, r, requires_grad=True)
    opt = torch.optim.Adam([A, B], lr=0.01)
    for _ in range(1500):
        loss = ((x @ A.T @ B.T - goal) ** 2).mean()
        opt.zero_grad(); loss.backward(); opt.step()
    print("rank", r, "error", round(loss.item(), 4))
```

Rank 1 is too simple for this change and stays at a high error. Rank 4 is enough and gets close to zero.
</details>

```questions
[B] What does LoRA do?
It freezes the weights of a model and trains only a small change, written as the product of two thin matrices per layer.
[B] Why is LoRA cheaper than full fine-tuning?
Gradients and optimizer memory are only needed for the small matrices, often less than one percent of all weights, and the saved file is small.
[B] What is an adapter?
The trained small matrices with their settings. It is loaded on top of the base model it was trained with.
[I] What does the rank r control?
The width of the two matrices and so how complex the learned change can be. 8 to 32 is a normal range.
[I] Why is one of the two matrices initialised with zeros?
The product is then zero, so the model starts with its original behaviour, while the other random matrix still allows gradients to flow.
[I] What is QLoRA?
LoRA on a base model whose frozen weights are stored with 4 bits. It lowers the memory again, so a 7-billion model can be trained on one ordinary graphics card.
[A] When do you merge an adapter and when do you keep it separate?
Merge for one task with high traffic, to avoid the extra calculation and to simplify serving. Keep separate when many tasks or customers share one base, because servers can load many adapters on one copy of the base model.
[A] A LoRA training shows falling training loss but worse answers than before. How do you search for the cause?
Check that training and use share the same chat template and system prompt, that the loss is computed only on the answers, that validation loss is still falling, and that the examples are correct. Then test a lower learning rate or fewer epochs, and look at real outputs instead of the loss alone.
```

```quiz
[
  {"q": "Which weights does LoRA change?", "options": ["All of them", "None of the original ones; it trains added small matrices", "Only the last layer"], "answer": 1, "why": "The base stays frozen."},
  {"q": "You trained an adapter on model version 1. Can you load it on version 2?", "options": ["Yes, always", "No, it fits only the base it was trained on"], "answer": 1, "why": "It is a change relative to exactly those weights."},
  {"q": "What does the Q in QLoRA save?", "options": ["Memory for the frozen weights", "Training examples", "The optimizer"], "answer": 0, "why": "They are stored with 4 bits."}
]
```
