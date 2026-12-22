Every large language model is a **transformer**. In this lesson you build one: first attention with a few lines of NumPy, then a small but complete model that learns to write. After that, words such as "context window", "heads" and "KV cache" will no longer be mysteries.

## The problem it solves

"The animal did not cross the street because **it** was too tired." What does "it" mean? You know at once: the animal. Replace "tired" by "wide", and "it" is the street. To understand a word, you must look at others, sometimes far away.

Older networks (RNNs) read text word by word and carried a summary along. After a hundred words, the beginning was nearly forgotten. And because each step waited for the one before, a GPU could not work in parallel.

**An analogy.** You sit in a meeting. An RNN is a whisper that goes from one person to the next, and each passes on what they remember. A transformer is a room in which everybody can speak to everybody directly. For each question, you listen most to those who have something relevant to say. That is **attention**.

## Attention

Each word produces three vectors:

- **Query**: what am I looking for?
- **Key**: what do I offer?
- **Value**: what do I pass on if you listen to me?

Compare your query with all keys (a dot product measures agreement), turn the results into shares with softmax, and take the weighted average of the values:

```python
import numpy as np

def softmax(z):
    e = np.exp(z - z.max(axis=-1, keepdims=True))
    return e / e.sum(axis=-1, keepdims=True)

def attention(Q, K, V, mask=None):
    scores = Q @ K.T / np.sqrt(K.shape[-1])   # agreement of each query with each key
    if mask is not None:
        scores = np.where(mask, scores, -np.inf)
    weights = softmax(scores)                 # each row adds up to 1
    return weights @ V, weights

words = ["animal", "street", "it"]
K = np.array([[2.0, 0.0], [0.0, 2.0], [0.5, 0.5]])       # what each word offers: (living, place)
Q = np.array([[1.0, 1.0], [1.0, 1.0], [2.0, 0.0]])       # "it ... tired" looks for something living
V = np.eye(3)
_, w = attention(Q, K, V)
print("'it' listens to:", dict(zip(words, w[2].round(2).tolist())))
```

```text
'it' listens to: {'animal': 0.85, 'street': 0.05, 'it': 0.1}
```

This is the famous formula **softmax(QKᵀ / √d) V**. You have just implemented it. In a real model, Q, K and V are computed from the word vectors with three learned matrices. Here we chose them by hand to see the principle.

**Why divide by √d?** With long vectors, dot products become large. Then softmax gives almost everything to one word, and the gradients vanish. The division keeps the numbers in a healthy range.

It is a soft dictionary lookup. A normal dictionary returns the value of the one key that matches exactly. Attention returns a mixture of all values, weighted by how well each key fits.

## No looking into the future

A language model learns to predict the next word. During training, it sees the whole text. If word 3 could look at word 4, it would simply copy the answer. A **mask** forbids that:

```python
import numpy as np

n = 4
mask = np.tril(np.ones((n, n), dtype=bool))   # a triangle: only yourself and what came before
scores = np.zeros((n, n))
scores[~mask] = -np.inf
e = np.exp(scores)
print((e / e.sum(axis=1, keepdims=True)).round(2))
```

```text
[[1.   0.   0.   0.  ]
 [0.5  0.5  0.   0.  ]
 [0.33 0.33 0.33 0.  ]
 [0.25 0.25 0.25 0.25]]
```

Row 1 sees only itself, and row 4 sees all four. In one pass, the model practises four predictions at once. This is one reason why training is so efficient.

## Several heads, and positions

One attention can follow one kind of relation. **Multi-head attention** runs several smaller ones side by side. One may follow grammar, another names, a third the previous word. Their results are put together again.

And something is still missing. Attention treats the words as a *set*. "Dog bites man" and "man bites dog" would look the same:

```python
import numpy as np

rng = np.random.default_rng(0)
X = rng.normal(size=(3, 4))                   # three words

def simple_attention(X):
    s = X @ X.T / 2
    e = np.exp(s - s.max(axis=1, keepdims=True))
    return (e / e.sum(axis=1, keepdims=True)) @ X

order = [2, 0, 1]
print("same results in another order:", np.allclose(simple_attention(X)[order], simple_attention(X[order])))
position = rng.normal(size=(3, 4))
print("after adding positions       :", np.allclose(simple_attention(X + position)[order],
                                                     simple_attention(X[order] + position)))
```

```text
same results in another order: True
after adding positions       : False
```

So the model is given the **position**. In the simplest form, each place has its own learned vector, which is added to the word vector. Modern models turn the queries and keys by an angle that depends on the position (**RoPE**), so that the *distance* between two words counts.

## The block

A transformer is a pile of identical blocks. Each has two parts, and both have a residual connection and a layer norm, which you know from the last lesson:

```text
x → [ norm → attention    ] + x     words exchange information
  → [ norm → feed-forward ] + x     each word thinks for itself
```

The feed-forward part is a small network with one hidden layer, and it is applied to each word separately. It holds the larger part of the weights, and much of what the model knows about the world seems to be stored there.

## A complete language model

Now everything together. This model reads one character at a time and learns from a tiny text. The structure is that of GPT:

```python
# env: local
import torch
from torch import nn
from torch.nn import functional as F

torch.manual_seed(0)
text = ("the cat sat on the mat. the dog sat on the log. the cat saw the dog. "
        "the dog saw the cat. the cat ran to the mat. the dog ran to the log. ") * 20
chars = sorted(set(text))
encode = {c: i for i, c in enumerate(chars)}
data = torch.tensor([encode[c] for c in text])
CONTEXT, WIDTH, HEADS, LAYERS = 32, 64, 4, 2

class Block(nn.Module):
    def __init__(self):
        super().__init__()
        self.n1, self.n2 = nn.LayerNorm(WIDTH), nn.LayerNorm(WIDTH)
        self.qkv, self.join = nn.Linear(WIDTH, 3 * WIDTH), nn.Linear(WIDTH, WIDTH)
        self.think = nn.Sequential(nn.Linear(WIDTH, 4 * WIDTH), nn.GELU(), nn.Linear(4 * WIDTH, WIDTH))

    def forward(self, x):
        B, T, C = x.shape                     # batch, time (characters), channels
        q, k, v = self.qkv(self.n1(x)).chunk(3, dim=-1)
        split = lambda t: t.view(B, T, HEADS, C // HEADS).transpose(1, 2)      # (B, heads, T, size)
        a = F.scaled_dot_product_attention(split(q), split(k), split(v), is_causal=True)
        x = x + self.join(a.transpose(1, 2).reshape(B, T, C))
        return x + self.think(self.n2(x))

class TinyGPT(nn.Module):
    def __init__(self):
        super().__init__()
        self.token, self.place = nn.Embedding(len(chars), WIDTH), nn.Embedding(CONTEXT, WIDTH)
        self.blocks = nn.Sequential(*(Block() for _ in range(LAYERS)))
        self.norm, self.out = nn.LayerNorm(WIDTH), nn.Linear(WIDTH, len(chars))

    def forward(self, idx):
        x = self.token(idx) + self.place(torch.arange(idx.shape[1]))
        return self.out(self.norm(self.blocks(x)))       # scores for the next character, at every place

model = TinyGPT()
optimizer = torch.optim.AdamW(model.parameters(), lr=0.003)
print("parameters:", sum(p.numel() for p in model.parameters()))
for step in range(301):
    start = torch.randint(len(data) - CONTEXT - 1, (32,))
    x = torch.stack([data[s:s + CONTEXT] for s in start])
    y = torch.stack([data[s + 1:s + CONTEXT + 1] for s in start])               # the same text, one further
    loss = F.cross_entropy(model(x).flatten(0, 1), y.flatten())
    optimizer.zero_grad()
    loss.backward()
    optimizer.step()
    if step in (0, 100, 300):
        print(f"step {step}: loss {loss.item():.2f}")

@torch.no_grad()
def write(prompt, length=50):
    idx = torch.tensor([[encode[c] for c in prompt]])
    for _ in range(length):
        scores = model(idx[:, -CONTEXT:])[0, -1]         # only the last place matters
        idx = torch.cat([idx, scores.argmax().view(1, 1)], dim=1)
    return "".join(chars[i] for i in idx[0])

print(write("the cat "))
```

```text
parameters: 104208
step 0: loss 2.92
step 100: loss 0.15
step 300: loss 0.09
the cat sat on the mat. the dog sat on the log. the cat sa
```

About sixty lines, and it writes words with spaces and full stops in the right places. It started with random characters. Nobody told it what a word is.

Look at the training data: `y` is the same text as `x`, moved by one character. The labels come for free from the text itself. This is called **self-supervised learning**, and it is why language models can learn from trillions of words without anybody labelling them.

What separates this toy from a large model? Tokens in place of characters, thousands of dimensions, dozens of layers, vastly more data, and after that the training to follow instructions. The structure remains recognisable.

## Why long texts are expensive

Every word looks at every other word. Twice the text means four times the comparisons:

```python
for n in (1_000, 10_000, 100_000):
    print(f"{n:7,} tokens: {n * n:18,} comparisons per head and layer")
```

```text
  1,000 tokens:          1,000,000 comparisons per head and layer
 10,000 tokens:        100,000,000 comparisons per head and layer
100,000 tokens:     10,000,000,000 comparisons per head and layer
```

That is the O(n²) of attention. When a model writes, it adds one token at a time. Without a trick, it would compute everything again for each one. The **KV cache** stores the keys and values of all earlier tokens, so that only the new one has to be computed. This makes writing fast, and it needs a lot of memory: often the cache, and not the weights, decides how many users fit on one GPU.

You have already used an effect of this. *Prompt caching* at an API means that the provider keeps the KV cache of the beginning of your prompt. Now you also see why the beginning must be exactly the same: every key and value depends on all tokens before it.

## Three families

| Family | Sees | Good for | Examples |
| --- | --- | --- | --- |
| Encoder | All words in both directions | Classification, embeddings, reranking | BERT |
| Decoder | Only earlier words | Writing | GPT, Claude, Llama |
| Encoder-decoder | Input in both directions, output step by step | Translation | T5, the original transformer |

An embedding model for your RAG system is usually an encoder or a related type. The model that writes the answer is a decoder.

## In the interview: how it sounds

**Interviewer:** "Explain self-attention to me."

**You:** "Each token makes a query, a key and a value. The query is compared with all keys by a dot product, divided by the square root of the dimension, and softmax turns this into weights. The output is the weighted average of the values. So each token collects information from those that are relevant for it, at any distance."

**Interviewer:** "What does it cost?"

**You:** "Quadratic time in the length of the text. During generation, a KV cache avoids repeated work, so each new token costs only linear time, at the price of memory that grows with the length."

**Interviewer:** "Why several heads?"

**You:** "One softmax tends to focus on one kind of relation. Several heads can follow different relations at the same time, for the same total cost, because each works in a smaller space."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| "Attention explains the model's decision" | Weights show where information flows, not why. Take care with such claims |
| Forgetting the mask in a decoder | It would copy the answer in training and fail in use |
| No positions | The order of words is lost |
| Softmax over the wrong axis | Over the keys: each row adds up to 1 |
| Treating the context window as memory | It is the input of this one call |

## Exercises

1. A model has a width of 768 and 12 heads. How large is one head?
2. In the TinyGPT, what is the shape of `model(x)` for 32 texts with 32 characters each?
3. Why does a text of 2,000 tokens need about four times as long to *read* as one of 1,000, but only about twice as long to *write*?

<details><summary>Solution to exercise 1</summary>

768 / 12 = 64. The heads share the width, so more heads do not mean more work.
</details>

<details><summary>Solution to exercise 2</summary>

(32, 32, number of characters). For each of the 32 texts and each of the 32 places, there is one score for each possible next character.
</details>

<details><summary>Solution to exercise 3</summary>

Reading compares all tokens with each other, so the attention part grows with the square. When writing with a KV cache, each new token is compared with the earlier ones only once, and most of the time for each token goes into parts that do not depend on the length, so the time grows roughly with the number of tokens. In practice, reading is also done in parallel and is therefore much faster per token than writing.
</details>

```questions
[B] What is attention?
A mechanism in which each token computes how relevant all other tokens are for it, and then takes a weighted average of their information.
[B] What are query, key and value?
The query says what a token looks for, the key what it offers, and the value what it passes on. All three are computed from the token's vector with learned matrices.
[B] Why does a transformer need position information?
Attention treats its input as a set. Without positions, sentences with the same words in another order would look the same.
[I] Why are the scores divided by the square root of the dimension?
The size of dot products grows with the dimension. Large values push softmax to extremes, where gradients become tiny. The division keeps the variance stable.
[I] What is the difference between an encoder and a decoder?
An encoder lets each token see all others and produces representations. A decoder uses a causal mask, so each token sees only earlier ones, which suits generating text.
[I] What is a KV cache?
Stored keys and values of earlier tokens, so that generation computes only the new token at each step. It saves time and costs memory that grows with length, layers and users.
[A] How do multi-query and grouped-query attention save memory?
Several query heads share one set of keys and values, all of them in multi-query and groups of them in grouped-query attention. The KV cache shrinks by that factor with little loss of quality.
[A] What does FlashAttention do?
It computes exact attention in blocks that fit into the fast memory of the GPU and never stores the full score matrix. The number of operations stays quadratic, but memory use becomes linear and the reduced data transfer makes it several times faster.
```

```quiz
[
  {"q": "What does each row of the attention weights add up to?", "options": ["0", "1", "The number of tokens"], "answer": 1, "why": "Softmax turns scores into shares."},
  {"q": "What does the causal mask prevent?", "options": ["Long texts", "Looking at later tokens", "Repeated words"], "answer": 1, "why": "Otherwise the model could copy the answer while training."},
  {"q": "Where do the labels for training a language model come from?", "options": ["People write them", "From the text itself, moved by one token", "From a dictionary"], "answer": 1, "why": "The next token is always known in existing text."}
]
```
