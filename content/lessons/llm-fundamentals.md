Before you call a model, you need a clear picture of what it does. Most surprises in LLM work, such as a wrong letter count, a confident false answer or a bill that is ten times too high, come straight from the ideas on this page.

## The problem it solves

Ordinary programs follow rules you wrote. That works for tax calculations and fails for "read this complaint and tell me what the customer wants", because nobody can write rules for every way a person might phrase it. A large language model (LLM) learns patterns from a huge amount of text instead, so one model can summarise, classify, translate and write code without a new set of rules for each job.

**An analogy.** Think of the suggestion bar on your phone keyboard. It looks at what you have typed and offers likely next words. An LLM does the same job with far more context and far better predictions. It writes a whole answer by predicting one small piece, adding it to the text, and predicting again.

That is the whole mechanism: **predict the next token, append it, repeat**.

## Tokens: the pieces a model reads

Models do not see letters or words. Text is first cut into **tokens**, which are common chunks of characters. A frequent word is usually one token. A rare word, a name or a long number is split into several. In English, one token is about four characters, or roughly three quarters of a word. Hindi, Odia and Tamil usually need more tokens for the same meaning, because those scripts appeared less often in the data used to build the token list.

Tokens matter to you for three reasons:

1. **You pay per token**, for both what you send and what you receive.
2. **Limits are in tokens.** The context window and the maximum reply length are both token counts.
3. **They explain odd mistakes.** Asked how many times "r" appears in "strawberry", a model sees a few chunks, not ten letters. Counting characters is a job for code.

The usual way to build a token list is **byte pair encoding** (BPE). Start with single characters. Find the pair that appears together most often, merge it into one token, and repeat until the list is as big as you want. This small version shows the idea:

```python
from collections import Counter

def learn_merges(text, steps):
    words = [list(w) for w in text.split()]      # start from single letters
    merges = []
    for _ in range(steps):
        pairs = Counter()
        for w in words:
            pairs.update(zip(w, w[1:]))          # count neighbours
        if not pairs:
            break
        (a, b), count = pairs.most_common(1)[0]
        merges.append(a + b)
        for w in words:                          # glue that pair together everywhere
            i = 0
            while i < len(w) - 1:
                if w[i] == a and w[i + 1] == b:
                    w[i:i + 2] = [a + b]
                i += 1
    return merges, words

merges, words = learn_merges("low lower lowest slow slower slowest", 4)
print("learned:", merges)
print("tokens :", words)
```

```text
learned: ['lo', 'low', 'lowe', 'lower']
tokens : [['low'], ['lower'], ['lowe', 's', 't'], ['s', 'low'], ['s', 'lower'], ['s', 'lowe', 's', 't']]
```

Reading it line by line: `words` holds each word as a list of letters. The `Counter` counts neighbouring pairs across all words. The most common pair is joined, and the loop runs again on the shorter lists. After a few rounds, the shared part "low" has become one token on its own. Real tokenizers do this tens of thousands of times on a very large text.

## From tokens to probabilities

For every position, the model produces a score for **each token in its vocabulary**, often more than 100,000 of them. These raw scores are called **logits**. A function called **softmax** turns them into probabilities that add up to 1. The next token is then picked from that list.

How it is picked is called **sampling**, and three settings are common:

| Setting | What it does | Effect |
| --- | --- | --- |
| Temperature | Divides the scores before softmax | Low: nearly always the top choice. High: more variety |
| Top-k | Keeps only the k best tokens | Cuts off unlikely choices |
| Top-p | Keeps the smallest group whose probabilities add up to p | Adapts to how sure the model is |

```python
import math

def softmax(scores, temperature=1.0):
    scaled = [s / temperature for s in scores]
    top = max(scaled)
    exp = [math.exp(s - top) for s in scaled]    # subtracting the max avoids overflow
    total = sum(exp)
    return [e / total for e in exp]

tokens = ["blue", "clear", "grey", "falling"]
scores = [4.0, 3.0, 2.0, 0.0]                    # "The sky is ..."

for t in (0.3, 1.0, 2.0):
    probs = softmax(scores, t)
    print(f"T={t}: " + "  ".join(f"{tok} {p:.0%}" for tok, p in zip(tokens, probs)))
```

```text
T=0.3: blue 96%  clear 3%  grey 0%  falling 0%
T=1.0: blue 66%  clear 24%  grey 9%  falling 1%
T=2.0: blue 47%  clear 29%  grey 17%  falling 6%
```

At 0.3 the model is nearly certain to say "blue". At 2.0 even "falling" gets a real chance. You can move the slider yourself in **Playgrounds → Token sampling**.

> **Check your model's documentation.** Some newer models no longer accept these settings. Setting `temperature`, `top_p` or `top_k` on current Claude models, for example, returns an error. Many older tutorials still pass `temperature=0` in the first example. On such models you steer behaviour with clear instructions and an *effort* setting instead.

Top-p is a common interview question, so it is worth writing once:

```python
import random

def top_p_filter(probs, p):
    """Keep the smallest set of tokens whose total probability reaches p."""
    ranked = sorted(probs.items(), key=lambda kv: kv[1], reverse=True)
    kept, total = {}, 0.0
    for token, prob in ranked:
        kept[token] = prob
        total += prob
        if total >= p:
            break
    return {t: pr / total for t, pr in kept.items()}   # rescale to add up to 1

probs = {"blue": 0.60, "clear": 0.25, "grey": 0.10, "falling": 0.05}
nucleus = top_p_filter(probs, 0.8)
print({t: round(v, 2) for t, v in nucleus.items()})

random.seed(7)
picks = random.choices(list(nucleus), weights=nucleus.values(), k=10)
print(picks.count("blue"), "of 10 picks were blue")
```

```text
{'blue': 0.71, 'clear': 0.29}
10 of 10 picks were blue
```

## The context window

The **context window** is the most tokens a model can handle in one request, counting your instructions, the conversation so far, any documents, and the reply. Current large models offer up to about a million tokens. Three facts about it surprise people:

- **The model has no memory between requests.** A chat app feels continuous because it sends the whole conversation again each time. If you leave a message out, the model never saw it.
- **Longer is not free.** You pay for every input token on every turn, so a long chat costs more with each message.
- **Longer is not always better.** Models can miss a detail buried in a large amount of text. Sending the five right paragraphs usually beats sending the whole manual, which is the reason retrieval (RAG) exists.

## Why models make things up

A model is trained to produce *likely* text. Likely and true overlap often, but they are different goals. When the training data had little on a topic, the most likely-sounding answer can be false, and it comes out in the same confident tone. This is called **hallucination**.

You cannot switch it off, but you can reduce it a lot:

- Put the facts in the prompt and tell the model to answer only from them.
- Give it permission to say "I don't know".
- Ask for the source passage behind each claim, then check in code that the passage exists.
- Use tools for arithmetic, dates and anything that changes.

A model also has a **knowledge cutoff**. It knows nothing after its training data ended unless you supply it.

## How a model is made, in one minute

1. **Pre-training.** The model predicts the next token over a huge amount of text. The result continues text well but does not follow instructions reliably.
2. **Instruction tuning.** It is trained on examples of requests with good answers.
3. **Preference training.** Answers are compared, and the model is adjusted towards the ones people (or another model following written principles) preferred. RLHF and DPO are two methods.

Many current models also **think before answering**: they write reasoning tokens first, which helps on hard problems. Those tokens count towards your output cost and your reply limit.

## A real use: estimating a bill before you build

Suppose a support bot handles 20,000 chats a month. Each chat has 6 turns, a 1,500-token system prompt, and about 100 tokens in each question and 200 in each answer. Because history is sent again each turn, the input grows:

```python
def chat_cost(turns, system, user, reply, price_in, price_out):
    """Prices are per million tokens."""
    tokens_in = tokens_out = history = 0
    for _ in range(turns):
        tokens_in += system + history + user     # everything so far is sent again
        tokens_out += reply
        history += user + reply
    cost = (tokens_in * price_in + tokens_out * price_out) / 1_000_000
    return tokens_in, tokens_out, cost

t_in, t_out, cost = chat_cost(6, 1500, 100, 200, price_in=2.0, price_out=10.0)
print(f"one chat: {t_in} tokens in, {t_out} out, ${cost:.4f}")
print(f"20,000 chats: ${cost * 20_000:,.0f} a month")
naive = 6 * (1500 + 100)
print(f"forgetting the history would estimate {naive} input tokens instead of {t_in}")
```

```text
one chat: 14100 tokens in, 1200 out, $0.0402
20,000 chats: $804 a month
forgetting the history would estimate 9600 input tokens instead of 14100
```

The prices are examples. Check your provider's price page, since they change often.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Asking the model to count letters or multiply large numbers | Let it call a tool or write code |
| Assuming it remembers yesterday's chat | Store the history yourself and send what matters |
| Treating a confident tone as proof | Ask for sources and verify them |
| Estimating cost from one turn | Include the history that is sent again |
| Passing `temperature` to every model | Read the model's page first |

## Exercises

1. Change the BPE example to learn 8 merges. Which whole words become single tokens?
2. Write `top_k_filter(probs, k)` that keeps the k most likely tokens and rescales them.
3. Extend `chat_cost` so that only the last 2 turns of history are sent. How much cheaper is a 6-turn chat?

<details><summary>Solution to exercise 1</summary>

```python
from collections import Counter

def learn_merges(text, steps):
    words = [list(w) for w in text.split()]
    for _ in range(steps):
        pairs = Counter()
        for w in words:
            pairs.update(zip(w, w[1:]))
        if not pairs:
            break
        a, b = pairs.most_common(1)[0][0]
        for w in words:
            i = 0
            while i < len(w) - 1:
                if w[i] == a and w[i + 1] == b:
                    w[i:i + 2] = [a + b]
                i += 1
    return words

words = learn_merges("low lower lowest slow slower slowest", 8)
print(words)
print("single tokens:", ["".join(w) for w in words if len(w) == 1])
```

With more merges, longer and longer pieces become single tokens. In a real vocabulary, common words get their own token in this way, and rare ones stay split.
</details>

<details><summary>Solution to exercise 2</summary>

```python
def top_k_filter(probs, k):
    ranked = sorted(probs.items(), key=lambda kv: kv[1], reverse=True)[:k]
    total = sum(p for _, p in ranked)
    return {t: p / total for t, p in ranked}

print(top_k_filter({"blue": 0.6, "clear": 0.25, "grey": 0.1, "falling": 0.05}, 2))
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
def chat_cost_window(turns, system, user, reply, price_in, price_out, keep):
    tokens_in = tokens_out = 0
    for turn in range(turns):
        history = min(turn, keep) * (user + reply)   # at most `keep` earlier turns
        tokens_in += system + history + user
        tokens_out += reply
    return (tokens_in * price_in + tokens_out * price_out) / 1_000_000

full = chat_cost_window(6, 1500, 100, 200, 2.0, 10.0, keep=99)
short = chat_cost_window(6, 1500, 100, 200, 2.0, 10.0, keep=2)
print(f"full ${full:.4f}, last 2 turns ${short:.4f}, saving {1 - short / full:.0%}")
```

The saving is modest here because the system prompt dominates. With long answers it would be large.
</details>

```questions
[B] What is a token?
A chunk of text the model reads and writes as one unit. Frequent words are often one token and rare words are split into several. In English a token averages about four characters. Billing, context limits and reply limits are all counted in tokens.
[B] What is the context window?
The maximum number of tokens in one request, including instructions, history, documents and the reply. Anything outside it is invisible to the model, and nothing carries over between requests unless you send it again.
[B] What does temperature do?
It divides the logits before softmax. A low value sharpens the distribution so the top token nearly always wins; a high value flattens it and adds variety. Some newer models do not accept the setting at all.
[I] What is the difference between top-k and top-p?
Top-k keeps a fixed number of tokens. Top-p keeps the smallest set whose probabilities add up to p, so it keeps few tokens when the model is sure and more when it is not. That makes top-p adapt to the situation.
[I] Why do LLMs hallucinate, and how do you reduce it?
They are trained to produce likely text, which is not always true text. Reduce it by supplying the facts, allowing "I don't know", asking for the source passage, checking citations in code, and using tools for exact work.
[I] Is output repeatable if temperature is 0?
Mostly, not always. The top token is chosen each time, but hosted models can still vary because of floating-point ordering on GPUs, request batching and model updates. Write tests that check properties of the answer rather than an exact string.
[A] Why does a long conversation get more expensive with every turn, and what can you do?
The API is stateless, so all earlier turns are sent as input again, and total input grows roughly with the square of the number of turns. Options are prompt caching for the stable part, keeping a window of recent turns, summarising older ones, and storing facts outside the prompt to fetch when needed.
[A] If a model has a million-token window, why use retrieval at all?
Cost and latency grow with input, models can miss details in very long inputs, most company data is larger than any window, and retrieval lets you enforce per-user access and cite sources. Long context is still useful for a few whole documents that must be read together.
```

```quiz
[
  {"q": "Why might a model miscount the letters in a word?", "options": ["It reads tokens, not letters", "It was trained on numbers only", "The context window is too small"], "answer": 0, "why": "The word arrives as a few chunks, so individual letters are not visible."},
  {"q": "You lower the temperature. What happens to the most likely token?", "options": ["Its probability rises", "Its probability falls", "Nothing"], "answer": 0, "why": "Dividing by a small number widens the gaps between scores."},
  {"q": "How does a chatbot remember your earlier message?", "options": ["The model saves it", "The app sends the history again", "It is stored in the tokens"], "answer": 1, "why": "Each request is independent, so the app must resend what matters."}
]
```
