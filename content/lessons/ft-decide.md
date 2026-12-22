Fine-tuning means you take a model that already works and continue its training on your own examples. It sounds like the obvious way to "teach the model our company". Most of the time it is the wrong first step. This lesson helps you decide, and then shows how to build the thing that decides the result: the data.

## The problem it solves

Your support assistant answers correctly, but each time in a different style. You added ten rules and eight examples to the prompt. Now the prompt is 3,000 tokens long, each call is slow and expensive, and the format still breaks once in fifty answers. You have a **behaviour** problem that instructions alone do not fix. That is where fine-tuning is strong.

**An analogy.** A new employee is smart and well educated. If she does not know today's price list, you hand her the price list. That is **retrieval (RAG)**. If she does not know what to do, you explain the task. That is **prompting**. If she knows what to do but it takes weeks of practice until it comes out fast and in your house style, you train her. That is **fine-tuning**. Nobody makes an employee learn a price list by heart that changes every Monday.

## What to try first

| The problem | The right tool | Why |
| --- | --- | --- |
| The model does not know our facts | RAG | Facts change, and answers need a source |
| It misunderstands the task | A better prompt with examples | Takes minutes, costs nothing |
| The output is not valid JSON | Structured output | The API can force the format |
| Style or format is right 95 % of the time, you need 99.5 % | Fine-tuning | Behaviour is learned from many examples |
| A large model is good but too slow or expensive | Fine-tune a small one | It only has to do this one task |
| The data may not leave the building | Fine-tune an open model | You run it yourself |

Ask three questions before you start:

1. **Do I have a test set?** Without a number you cannot know if training helped. Build this first, it is needed in any case.
2. **Did the best possible prompt fail on it?** If you never tried a good prompt with five examples, do that today.
3. **Do I have, or can I make, a few hundred excellent examples?** If two experts do not agree on the right answers, a model cannot learn them.

Three times yes: go on.

## Does it pay off? Calculate it

A small model of your own is cheaper per call but costs money to train, and to run even when nobody calls. Compare with real numbers:

```python
def monthly_cost(calls, tokens_in, tokens_out, price_in, price_out, fixed=0):
    """Prices are per million tokens."""
    return calls * (tokens_in * price_in + tokens_out * price_out) / 1e6 + fixed

for calls in (10_000, 100_000, 1_000_000):
    big = monthly_cost(calls, 3000, 200, price_in=3.0, price_out=15.0)       # long prompt, large model
    small = monthly_cost(calls, 300, 200, 0.0, 0.0, fixed=900)               # own small model on a rented GPU
    print(f"{calls:>9,} calls: large {big:>8,.0f}   own small model {small:>6,.0f}")
```

```text
   10,000 calls: large      120   own small model    900
  100,000 calls: large    1,200   own small model    900
1,000,000 calls: large   12,000   own small model    900
```

The prices are examples; put in the current ones. The pattern is what counts. With few calls, fine-tuning for cost reasons is a waste. With many calls and a narrow task, it can save most of the bill. Also note `tokens_in`: the fine-tuned model does not need the long prompt, because the examples are now inside its weights.

## What the training data looks like

One example is one conversation, in the same form as an API call. It is stored as **JSONL**: one JSON object per line.

```python
import json

SYSTEM = "You sort bus tickets. Answer with one word: refund, delay or other."
raw = [
    ("I want my money back for yesterday's trip", "refund"),
    ("The 7 pm bus came at 9", "delay"),
    ("Do you sell monthly passes?", "other"),
]

def example(question, answer):
    return {"messages": [
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": question},
        {"role": "assistant", "content": answer},
    ]}

lines = [json.dumps(example(q, a)) for q, a in raw]
print(lines[0])
print(len(lines), "examples")
```

```text
{"messages": [{"role": "system", "content": "You sort bus tickets. Answer with one word: refund, delay or other."}, {"role": "user", "content": "I want my money back for yesterday's trip"}, {"role": "assistant", "content": "refund"}]}
3 examples
```

- The **system** message must be exactly the one you will use later. The model learns the combination of instruction and answer.
- The **user** message should look like real input, with typing mistakes and half sentences. Clean textbook questions teach the model to handle clean textbook questions.
- The **assistant** message is the perfect answer. The model will copy everything about it: length, tone, and also your mistakes.

## How many examples?

There is no exact number, but there is a useful order of magnitude. For a narrow format or classification task, 100 to 500 good examples often show a clear effect. For a style across many topics, plan 500 to 2,000. Quality beats quantity: 300 checked examples are better than 5,000 copied ones, because the model learns the noise as well.

Find out if you need more with a small experiment. Train with 25 %, 50 % and 100 % of the data. If the test score still rises between 50 % and 100 %, more data helps. If it is flat, better data or a different task description helps.

## Checking the data

Most failed fine-tunings fail here. Write a check and run it on every version of the data set:

```python
from collections import Counter

data = [
    {"q": "Where is my refund?", "a": "refund"},
    {"q": "where is my refund? ", "a": "delay"},          # same question, other answer
    {"q": "Bus was 2 hours late", "a": "delay"},
    {"q": "Bus was 2 hours late", "a": "delay"},          # copy
    {"q": "", "a": "other"},                              # empty
    {"q": "Can I bring a dog?", "a": "Other."},           # wrong label
]
LABELS = {"refund", "delay", "other"}

def check(data):
    seen, problems, clean = {}, [], []
    for i, row in enumerate(data):
        key = " ".join(row["q"].lower().split())
        if not key:
            problems.append((i, "empty question"))
        elif row["a"] not in LABELS:
            problems.append((i, f"unknown label {row['a']!r}"))
        elif key in seen:
            same = seen[key] == row["a"]
            problems.append((i, "copy" if same else f"contradiction: also labelled {seen[key]!r}"))
        else:
            seen[key] = row["a"]
            clean.append(row)
    return clean, problems

clean, problems = check(data)
for p in problems:
    print(p)
print("kept", len(clean), Counter(r["a"] for r in clean))
```

```text
(1, "contradiction: also labelled 'refund'")
(3, 'copy')
(4, 'empty question')
(5, "unknown label 'Other.'")
kept 2 Counter({'refund': 1, 'delay': 1})
```

The contradiction in row 1 is the most valuable find. It is a question to your experts, not to the computer: which label is right? Often you discover that the *task* was never clearly defined.

Look at the balance as well. If 95 % of the examples say "delay", the model learns that "delay" is a good guess. Add examples of the rare classes, or remove some of the frequent one.

## Splitting without cheating

You need three parts: **training** (the model learns from it), **validation** (you compare settings with it) and **test** (you look at it once at the end). Random splitting has a trap. If one customer wrote five similar messages, some land in training and some in test, and the test becomes too easy. Split by customer instead:

```python
import hashlib
from collections import Counter

def part_of(customer_id):
    """The same customer always lands in the same part, today and next month."""
    n = int(hashlib.sha256(customer_id.encode()).hexdigest(), 16) % 100
    return "test" if n < 10 else "validation" if n < 20 else "train"

customers = [f"customer-{i}" for i in range(1000)]
print(Counter(part_of(c) for c in customers))
print(part_of("customer-7"), part_of("customer-7"))
```

```text
Counter({'train': 808, 'test': 103, 'validation': 89})
train train
```

Because the part follows from the name, new data can be added later without old test customers slipping into the training set.

## Where do the examples come from?

- **Real logs.** The best source. Take real inputs and let an expert correct the answers. Remove names, phone numbers and everything else that identifies a person *before* training. A model can repeat its training data word for word.
- **A large model as teacher.** Let a strong model answer your real inputs, check the answers, and train a small model with them. This is called **distillation**. Read the terms of the provider first: some do not allow training competing models with their output.
- **Written by hand.** Slow, but the best way to cover rare and dangerous cases, for example "I will sue you".

Include cases where the right answer is a refusal or a question back. If every example contains a confident answer, the model learns to be confident about everything.

## In the interview: how it sounds

**Interviewer:** "Our bot gives outdated prices. Should we fine-tune it every week?"

**You:** "No, that is a knowledge problem. I would put the prices into a database and fetch them for each question. Then an update takes a second, we can show the source, and we can delete a wrong price. Fine-tuning does not store facts reliably, and removing one again is nearly impossible."

**Interviewer:** "So when would you?"

**You:** "When the behaviour is the problem. For example, the answers must follow a strict medical note style, and with the best prompt we reach 93 % on our test set but need 99. I would collect 500 checked notes, train a LoRA adapter, and compare both on the same test set, including cost and speed."

## Common mistakes

| Mistake | What to do instead |
| --- | --- |
| Fine-tuning to add facts | RAG |
| No score before the training | Measure the best prompt first. That is the number to beat |
| Different system prompt in training and in use | Keep it in one file that both use |
| Test examples that are near copies of training examples | Split by customer, document or date |
| Training on personal data | Remove it first, and write down where the data came from |

## Exercises

1. A shop wants a bot that knows its 20,000 products and answers in the style of a friendly sailor. What would you use for which part?
2. Extend `check` so that it also reports questions longer than 500 characters.
3. Your data has 900 "delay" examples and 30 "refund" examples. Write code that keeps at most three times as many of any class as of the rarest class.

<details><summary>Solution to exercise 1</summary>

The products are facts that change, so use RAG or a product search as a tool. The sailor style is behaviour. Try a prompt with three examples first; that is probably enough. Only if the style drifts in long conversations, or the prompt gets too expensive, fine-tune with some hundred answers in that style, and keep the product search.
</details>

<details><summary>Solution to exercise 2</summary>

```python
def too_long(data, limit=500):
    return [(i, f"{len(row['q'])} characters") for i, row in enumerate(data) if len(row["q"]) > limit]

print(too_long([{"q": "short"}, {"q": "x" * 700}]))
```

Do not delete long questions blindly. If real users write long messages, the model must see some. Usually you find pasted e-mails with signatures, which you can shorten.
</details>

<details><summary>Solution to exercise 3</summary>

```python
import random
from collections import Counter, defaultdict

def balance(rows, factor=3, seed=0):
    groups = defaultdict(list)
    for r in rows:
        groups[r["a"]].append(r)
    most = factor * min(len(g) for g in groups.values())
    rng = random.Random(seed)
    out = [r for g in groups.values() for r in rng.sample(g, min(len(g), most))]
    rng.shuffle(out)
    return out

rows = [{"q": str(i), "a": "delay"} for i in range(900)] + [{"q": str(i), "a": "refund"} for i in range(30)]
print(Counter(r["a"] for r in balance(rows)))
```

Balance only the training data. The test set must keep the real proportions, otherwise its score says nothing about real life. And 30 examples are few: collecting more refunds is better than throwing delays away.
</details>

```questions
[B] What is fine-tuning?
Continuing the training of an existing model on your own examples, so that a certain behaviour, style or format becomes part of its weights.
[B] When is RAG the better choice?
When the model lacks facts, when facts change, when answers need a source, or when single facts must be deleted again.
[B] In which form is training data for chat models stored?
As JSONL: one conversation per line with system, user and assistant messages, in the same structure as an API call.
[I] What should you do before you fine-tune?
Build a test set, find the best prompt with examples, use structured output for formats, and measure. That score is the number that fine-tuning has to beat.
[I] How many examples do you need?
Often 100 to 500 checked ones for a narrow task and 500 to 2,000 for a broad style. Train with a quarter, half and all of the data to see if more would still help.
[I] What is distillation?
A strong model produces answers for real inputs, they are checked, and a small model is trained on them. The small model gets good at this one task and is much cheaper to run.
[A] How can a test set be contaminated and how do you prevent it?
Near copies, several messages of one customer, or later versions of the same document are in both parts. Split by customer, document or time, search for near duplicates with embeddings, and fix the split by hashing the group id.
[A] How do you handle personal data in training sets?
Collect only what is needed with a legal basis, remove or replace identifying details before training, record the origin of each example, and test if the model repeats training text. Deleting a person's data from a trained model usually means training again without it.
```

```quiz
[
  {"q": "The bot does not know the new opening hours. What helps?", "options": ["Fine-tuning", "Retrieval", "A higher temperature"], "answer": 1, "why": "This is a changing fact."},
  {"q": "What must exist before fine-tuning starts?", "options": ["A test set and a score for the best prompt", "A GPU cluster", "A million examples"], "answer": 0, "why": "Otherwise nobody can say if the training helped."},
  {"q": "Two examples have the same question and different answers. What do you do?", "options": ["Keep both", "Ask an expert which is right", "Delete the longer one"], "answer": 1, "why": "A contradiction shows that the task is not clearly defined."}
]
```
