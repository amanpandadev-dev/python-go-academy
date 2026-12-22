A trained model on your disk helps nobody. It has to answer many people at the same time, quickly, and at a price you can defend. This lesson explains how to make a model smaller, how servers handle many requests at once, and how to replace a running model without a bad surprise.

## The problem it solves

You load your model in Python and call `generate`. One request takes two seconds. Then ten colleagues try it, and the last one waits twenty seconds, although your expensive graphics card is mostly bored. The card could calculate for many requests together, but your simple loop does one after the other.

**An analogy.** A taxi takes one passenger from start to end. A bus takes forty, and passengers get on and off at each stop. The road and the driver cost the same. Good model servers are buses.

## Making it smaller: quantisation

Weights are usually stored with 16 bits. **Quantisation** stores them with 8 or 4. Here is the whole idea in a few lines. Each number is divided by a step size and rounded to a whole number:

```python
import numpy as np

def quantise(w, bits):
    levels = 2 ** (bits - 1) - 1               # 8 bits: -127 to 127, 4 bits: -7 to 7
    step = np.abs(w).max() / levels
    return np.round(w / step).astype(np.int8), step

rng = np.random.default_rng(0)
w = rng.normal(0, 0.05, size=(512, 512)).astype(np.float32)     # weights of one layer
x = rng.normal(0, 1, size=512)

for bits in (8, 4, 2):
    q, step = quantise(w, bits)
    restored = q * step
    error = np.linalg.norm(w @ x - restored @ x) / np.linalg.norm(w @ x)
    print(f"{bits} bits: {len(np.unique(q)):>3} different values, error of the output {error:.1%}")
```

```text
8 bits: 226 different values, error of the output 1.1%
4 bits:  15 different values, error of the output 19.3%
2 bits:   3 different values, error of the output 95.3%
```

With 8 bits, the output changes by about one percent. With 4 bits, this simple method gets rough, and with 2 it breaks. Real methods are smarter: they use an own step size for each small group of weights, because one extreme value then spoils only its group. Try it:

```python
import numpy as np

def grouped_error(w, x, bits, group):
    levels, parts = 2 ** (bits - 1) - 1, w.reshape(-1, group)
    step = np.abs(parts).max(axis=1, keepdims=True) / levels
    restored = (np.round(parts / step) * step).reshape(w.shape)
    return np.linalg.norm(w @ x - restored @ x) / np.linalg.norm(w @ x)

rng = np.random.default_rng(0)
w = rng.normal(0, 0.05, size=(512, 512)); x = rng.normal(0, 1, size=512)
w[0, 0] = 3.0                                  # one extreme weight, as in real models
for group in (512 * 512, 512, 32):
    print(f"4 bits, one step size per {group:>6} weights: error {grouped_error(w, x, 4, group):.1%}")
```

```text
4 bits, one step size per 262144 weights: error 99.9%
4 bits, one step size per    512 weights: error 14.8%
4 bits, one step size per     32 weights: error 10.2%
```

With one step size for the whole table, a single extreme weight ruins everything: nearly all other weights are rounded to zero. With groups of 32, the damage stays in one group. The remaining error looks large, but a model has many layers whose errors partly cancel out, and it usually still picks the same next word.

What this means in practice:

| Format | Use it when |
| --- | --- |
| 16 bit | You have enough memory and want the reference quality |
| 8 bit | Safe default to halve the memory |
| 4 bit (GPTQ, AWQ, GGUF Q4) | Small cards and laptops. Test the quality on *your* test set |

Quantisation costs little quality in easy tasks and more in hard ones such as long calculations or code. So never trust a general table. Run your own test set again after each change.

## The two phases of an answer

A server has two different jobs per request:

1. **Reading the prompt** (*prefill*). All prompt tokens are calculated together. This determines the **time to first token**.
2. **Writing the answer** (*decode*). One token after the other. This determines the **tokens per second**.

For each token, the model needs the attention tables of all earlier tokens. Calculating them again each time would be slow, so they are kept in the **KV cache**. It is fast but hungry for memory:

```python
def kv_cache_gb(users, tokens, layers=32, heads=8, head_size=128, bytes_per_number=2):
    return 2 * layers * heads * head_size * tokens * users * bytes_per_number / 1e9   # 2: keys and values

for users in (1, 16, 64):
    print(f"{users:>2} conversations with 4,000 tokens: {kv_cache_gb(users, 4000):>5.1f} GB")
```

```text
 1 conversations with 4,000 tokens:   0.5 GB
16 conversations with 4,000 tokens:   8.4 GB
64 conversations with 4,000 tokens:  33.6 GB
```

The numbers belong to a typical 8-billion model. The model itself needs 16 GB, and 64 conversations need twice as much again. So the memory for the *conversations* often limits how many users one card can serve. Shorter prompts help twice: less time to read, and less memory.

## Continuous batching

A server like **vLLM** calculates one token for all active requests in each step. When one answer is finished, a waiting request takes its place at once. A small simulation shows why this matters:

```python
def one_by_one(lengths):
    return sum(lengths)

def fixed_groups(lengths, size):
    return sum(max(lengths[i:i + size]) for i in range(0, len(lengths), size))   # all wait for the longest

def continuous(lengths, size):
    waiting, active, steps = list(lengths), [], 0
    while waiting or active:
        while waiting and len(active) < size:
            active.append(waiting.pop(0))
        active = [n - 1 for n in active if n > 1]
        steps += 1
    return steps

answers = [20, 300, 25, 40, 280, 30, 35, 20, 50, 260, 30, 25]          # tokens per answer
print("one by one:       ", one_by_one(answers), "steps")
print("fixed groups of 4:", fixed_groups(answers, 4), "steps")
print("continuous, 4:    ", continuous(answers, 4), "steps")
```

```text
one by one:        1115 steps
fixed groups of 4: 840 steps
continuous, 4:     335 steps
```

One step with four requests takes only a little longer than one step with one request, because the card calculates in parallel. That is where the large gain comes from.

## Starting a real server

vLLM speaks the same API format as many commercial providers, so your existing client code only needs another address:

```bash
pip install vllm
vllm serve Qwen/Qwen3-0.6B --max-model-len 4096 \
  --enable-lora --lora-modules tickets=./ticket-model
```

```python
# env: docs
from openai import OpenAI

client = OpenAI(base_url="http://localhost:8000/v1", api_key="not-needed-locally")
answer = client.chat.completions.create(
    model="tickets",                               # the name of the adapter
    messages=[{"role": "user", "content": "The bus came two hours late"}],
    max_tokens=5, temperature=0,
)
print(answer.choices[0].message.content)
```

`--enable-lora` lets one base model serve several adapters. On a laptop without an NVIDIA card, use **Ollama** or **llama.cpp**. They work with quantised files in the GGUF format and run on normal processors and on Apple chips.

## Own server or paid API?

| Own server | Paid API |
| --- | --- |
| Fixed price per hour, also at night | You pay per token |
| Data stays with you | Data goes to a provider, under a contract |
| You handle failures, updates and scaling | They do |
| Any model, any adapter | Only what is offered |

The deciding number is **utilisation**: which share of the hour is the card really busy? A card that is busy 5 % of the time makes each token twenty times as expensive as the full card. If your traffic is small or comes in waves, a paid API is usually cheaper, even if its price per token looks high.

## Replacing a running model

Never switch everybody at once. Three careful steps:

1. **Shadow.** The new model gets a copy of real requests. Its answers are stored but not shown. You compare quality and speed without any risk.
2. **Canary.** 5 % of users get the new model. Decide by user id, so that one person does not jump between two models.
3. **Full switch**, with the old model ready for a quick return.

```python
import hashlib

def model_for(user_id, share_new):
    n = int(hashlib.md5(user_id.encode()).hexdigest(), 16) % 1000
    return "tickets-v2" if n < share_new * 1000 else "tickets-v1"

users = [f"u{i}" for i in range(10_000)]
print(sum(model_for(u, 0.05) == "tickets-v2" for u in users), "of 10,000 users get the new model")
print({model_for("u42", 0.05) for _ in range(5)})
moved_back = sum(model_for(u, 0.05) == "tickets-v2" and model_for(u, 0.20) == "tickets-v1" for u in users)
print(moved_back, "users lose the new model when the share grows")
```

```text
474 of 10,000 users get the new model
{'tickets-v1'}
0 users lose the new model when the share grows
```

The last line is a nice property of this method. When you raise the share, users are only added. Nobody switches back and forth.

## In the interview: how it sounds

**Interviewer:** "Our own model is too slow. What do you do?"

**You:** "I first ask which *slow*. If the first token comes late, I look at the prompt length, at waiting requests and at prefix caching for the part that is the same in all prompts. If the text runs slowly, I look at the model size, the quantisation and the batch size. If both are fine for one user but bad at noon, it is a capacity problem: continuous batching, then a second copy of the server. I measure before I change anything, at the 95th percentile and not on average."

**Interviewer:** "Would you quantise to 4 bits?"

**You:** "If memory is the limit, yes, but only after the test set confirms it. I would run our 200 test questions on both versions, look at the ones where they differ, and check long answers separately, because small errors add up over many tokens."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Running `generate` in a web endpoint | Use a server that does continuous batching |
| Quality checked before quantisation only | Run the test set on exactly the version that goes live |
| Another chat template on the server than in training | Save the tokenizer with its template next to the model |
| No limit on output length | Always set `max_tokens` |
| Only average response time measured | Look at p95 and at the time to first token |

## Exercises

1. A model has 13 billion weights and you have a card with 24 GB. Which formats fit, if you want to keep 8 GB for the cache?
2. In the batching simulation, what happens with a group size of 12?
3. A card costs 1.50 per hour and produces 1,500 tokens per second at full load. What does a million tokens cost at 100 %, 20 % and 5 % utilisation?

<details><summary>Solution to exercise 1</summary>

16 bit needs 26 GB: no. 8 bit needs 13 GB plus 8 GB: 21 GB, it fits. 4 bit needs 6.5 GB and leaves more room for users. I would start with 8 bit and take 4 bit only if more conversations are needed and the test set shows no loss.
</details>

<details><summary>Solution to exercise 2</summary>

All twelve start at once, and the longest answer decides: 300 steps, for fixed groups as well as for continuous batching. The advantage of the continuous method appears when more requests come than fit into one group, which is the normal state of a busy server.
</details>

<details><summary>Solution to exercise 3</summary>

```python
for share in (1.0, 0.2, 0.05):
    tokens_per_hour = 1500 * 3600 * share
    print(f"{share:>4.0%} busy: {1.50 / tokens_per_hour * 1e6:.2f} per million tokens")
```

The hardware did not change. Only the empty hours made it expensive.
</details>

```questions
[B] What is quantisation?
Storing the weights of a model with fewer bits, for example 4 instead of 16. The model gets smaller and often faster, with a small loss of quality.
[B] What is the time to first token?
The time from the request until the first piece of the answer appears. It mainly depends on the prompt length and on the waiting queue.
[B] What is a canary release?
A new version is given to a small share of users first. If its measures are fine, the share grows step by step.
[I] What is the KV cache?
It keeps the keys and values of all earlier tokens so that they are not calculated again for each new token. It grows with the length and the number of conversations.
[I] What is continuous batching?
The server calculates one token for all active requests per step, and fills free places at once. Short answers do not wait for long ones.
[I] When is an own server cheaper than a paid API?
When the card is busy most of the time. With little or uneven traffic, the empty hours make each token expensive.
[A] How would you reduce the time to first token for a chatbot with a 3,000-token system prompt?
Use prefix caching so the common part is calculated once, move the changing parts to the end, shorten the prompt, and if behaviour allows it, fine-tune so that the examples are no longer needed. Add capacity if requests wait in a queue.
[A] How do you compare two models in production safely?
Shadow traffic first, then a canary by hashed user id, with the same quality, cost and latency measures for both, a rule fixed in advance for stopping, and an automatic way back.
```

```quiz
[
  {"q": "What often limits the number of users per graphics card?", "options": ["The disk", "Memory for the KV cache", "The network"], "answer": 1, "why": "Each conversation needs its own cache."},
  {"q": "Why decide by user id who gets the new model?", "options": ["It is faster", "Each person always sees the same version", "It hides the test"], "answer": 1, "why": "Jumping between versions confuses users and the statistics."},
  {"q": "You changed from 16 to 4 bits. What comes next?", "options": ["Go live", "Run the test set again", "Train again"], "answer": 1, "why": "The loss of quality depends on the task."}
]
```
