A demo costs a few rupees. The same design with 50,000 users can cost more than the team that built it. This lesson shows where the money and the seconds go, and which changes cut them without hurting quality.

## The problem it solves

LLM bills surprise people because the cost sits in places they do not look. The question a user types is tiny. The system prompt, the tool descriptions, the documents and the history around it are large, and they are sent **every time**.

**An analogy.** Think of a taxi with a meter. You pay for distance (input tokens), and there is a much higher rate for waiting time (output tokens). Going back for something you forgot (sending history again) costs the full distance each time. A monthly pass for the same route (caching) makes the repeated part cheap.

## Measure first

Never optimise from a guess. Record four numbers for every call: input tokens, output tokens, cached tokens and time. Then split them by feature:

```python
from collections import defaultdict

PRICE = {"small": (0.10, 0.50), "medium": (2.00, 10.00)}   # example $ per million: in, out

calls = [("chat", "medium", 9000, 300, 4.1), ("chat", "medium", 12000, 250, 4.6),
         ("title", "medium", 9000, 10, 1.2), ("title", "medium", 12000, 12, 1.3),
         ("route", "small", 400, 5, 0.4)]

totals = defaultdict(lambda: [0, 0.0, 0.0])
for feature, model, tin, tout, seconds in calls:
    pin, pout = PRICE[model]
    t = totals[feature]
    t[0] += 1
    t[1] += (tin * pin + tout * pout) / 1e6
    t[2] += seconds

whole = sum(t[1] for t in totals.values())
for feature, (n, cost, secs) in sorted(totals.items(), key=lambda kv: -kv[1][1]):
    print(f"{feature:6} {n} calls  ${cost:.4f}  {cost / whole:4.0%}  avg {secs / n:.1f}s")
```

```text
chat   2 calls  $0.0475   53%  avg 4.3s
title  2 calls  $0.0422   47%  avg 1.2s
route  1 calls  $0.0000    0%  avg 0.4s
```

Look at `title`. Writing a five-word chat title takes a large share of the bill, because it sends the whole conversation to a medium model. Nobody would have guessed that. Sending only the first message to a small model removes nearly all of it.

## Six ways to spend less

In the order you should usually try them:

1. **Send less.** Remove old history, unused tools and boilerplate. Retrieve 5 good passages instead of 20 average ones.
2. **Cache the stable part.** Explained below. It is often the largest saving for the least work.
3. **Use a smaller model where it is good enough.** Classification, routing and short extraction rarely need the largest one.
4. **Shorten the output.** Output tokens commonly cost about five times as much as input tokens. Ask for a label, not an essay, and use lower effort for easy work.
5. **Batch what can wait.** Overnight jobs through a batch API usually cost about half.
6. **Do not call the model.** Reuse a stored answer, or use ordinary code for ordinary rules.

## Prompt caching

When the model reads your prompt, it does a lot of work per token. If the next request **starts with exactly the same tokens**, the provider can reuse that work. Reading from the cache costs a small fraction of the normal input price, and the reply also starts sooner.

The rule that matters is **exact prefix match**. The cache works from the first token up to the first difference. One changed character near the top, such as a timestamp, makes everything after it uncached.

```python
def common_prefix(a, b):
    n = 0
    for x, y in zip(a, b):
        if x != y:
            break
        n += 1
    return n

RULES = "You are a support agent. " + "Rule. " * 200    # long and stable

bad = [f"Time: 10:0{i}. {RULES} Question {i}" for i in (1, 2)]
good = [f"{RULES} Time: 10:0{i}. Question {i}" for i in (1, 2)]

for name, (a, b) in (("time first", bad), ("time last", good)):
    share = common_prefix(a, b) / len(a)
    print(f"{name}: {share:.0%} of the prompt can be reused")
```

```text
time first: 1% of the prompt can be reused
time last: 99% of the prompt can be reused
```

Same words, different order, and a completely different bill. So order your prompt from most stable to least stable: tools, system prompt, documents, history, and the new question last.

Some providers cache automatically. With Claude you mark where the stable part ends:

```python
# env: api
import anthropic

client = anthropic.Anthropic()
MANUAL = "Section 1. How to change a booking. " * 300      # a long, stable document

for question in ("How do I change a booking?", "Can I change it twice?"):
    r = client.messages.create(
        model="claude-sonnet-5-6",
        max_tokens=800,
        system=[{"type": "text", "text": "Answer from this manual:\n" + MANUAL,
                 "cache_control": {"type": "ephemeral"}}],      # cache up to here
        messages=[{"role": "user", "content": question}],
    )
    u = r.usage
    print("written:", u.cache_creation_input_tokens,
          "read:", u.cache_read_input_tokens, "normal:", u.input_tokens)
```

The first call **writes** the cache, which costs a little more than normal input. Later calls **read** it. Entries expire after a few minutes without use, and very short prompts are not cached at all. Always confirm with the usage numbers: if `read` stays at 0, something near the top is changing.

Is it worth it? Here is the break-even with example prices, where a write costs 1.25 times and a read 0.1 times the normal price:

```python
def cached_cost(calls, stable, price=1.0, write=1.25, read=0.10):
    return stable * price * (write + read * (calls - 1))

stable = 10_000
for calls in (1, 2, 10, 100):
    plain = stable * calls
    ratio = cached_cost(calls, stable) / plain
    print(f"{calls:3} calls: cached costs {ratio:.0%} of uncached")
```

```text
  1 calls: cached costs 125% of uncached
  2 calls: cached costs 68% of uncached
 10 calls: cached costs 22% of uncached
100 calls: cached costs 11% of uncached
```

For a single call, caching loses money. From the second call on, it wins.

## Where the time goes

Latency has two parts. **Time to first token** depends on how much input the model must read and on queueing. **Generation time** depends on how many tokens it writes, one after another.

That gives you clear rules. To start sooner, send less input or cache it, and stream the reply. To finish sooner, write less, think less, or use a faster model. For several steps, run the independent ones at the same time.

Report **percentiles**, not averages. An average of 2 seconds can hide the one user in twenty who waits 15:

```python
def percentile(values, p):
    ordered = sorted(values)
    k = max(0, -(-len(ordered) * p // 100) - 1)   # nearest-rank method
    return ordered[int(k)]

times = [1.1, 1.2, 1.2, 1.3, 1.3, 1.4, 1.5, 1.6, 1.9, 14.8]
print(f"average {sum(times) / len(times):.1f}s, p50 {percentile(times, 50)}s, p95 {percentile(times, 95)}s")
```

```text
average 2.7s, p50 1.3s, p95 14.8s
```

The median user is happy. The p95 user has already left.

## Routing and cascades

**Routing** sends each request to the cheapest model that can handle it. A **cascade** tries the cheap model first and moves up when the answer fails a check.

```python
def cascade(question, small, large, good_enough):
    answer = small(question)
    if good_enough(answer):
        return answer, "small"
    return large(question), "large"

small = lambda q: {"text": "42" if "sum" in q else "", "sources": 1 if "sum" in q else 0}
large = lambda q: {"text": "a careful answer", "sources": 3}
check = lambda a: bool(a["text"]) and a["sources"] > 0

for q in ("sum of 40 and 2", "compare these contracts"):
    answer, used = cascade(q, small, large, check)
    print(f"{q!r} -> {used}")
```

```text
'sum of 40 and 2' -> small
'compare these contracts' -> large
```

Everything depends on the check. If it accepts bad answers, you save money and lose users. A cascade also costs **more** when most requests go up, because you pay for both models. Test both on your evaluation set before you decide.

## Set a budget before something goes wrong

A bug in an agent loop can spend a month's money in one night. Put three limits in place early. Set a **spending cap** in the provider's console, which works even if your code is broken. Set a **limit per user** per day, so one person or one script cannot use up everybody's share. And set a **limit per request**: the most steps, the most tokens and the longest time. When a limit is reached, tell the user plainly and record it, because a limit that is hit often is a sign of a bug or of a real need.

## Reusing whole answers

If many people ask the same thing, store the answer. An exact match on the normalised text is safe and simple. **Semantic caching** also reuses answers for questions with a similar meaning, using embeddings, and needs care. "Can I cancel within 24 hours?" and "Can I cancel after 24 hours?" are very similar as text and have different answers. Never share a cache between users when the answer contains private data.

## A real use: cutting a support bot's bill

A bot sends a 6,000-token system prompt, 20 retrieved passages and the full history to a large model. The team works through the list:

1. Logs show 70% of the input is the prompt and passages. They improve ranking and send 5 passages instead of 20. **Quality stays equal** on their 80 test questions.
2. They move the date and the customer's name below the rules and turn on caching.
3. They route "thanks" and "hello" to fixed replies in code.
4. A small model classifies, and only complex questions reach the large one.

After every step they run the same 80 questions. Step 4 fails at first, because the small model sends refund disputes the wrong way. They add three examples and it passes. Without the test set, that would have reached customers.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Optimising without logs | Measure cost per feature first |
| A timestamp or user name at the top of the prompt | Move it to the end |
| Judging a cheaper model on three examples | Run the evaluation set |
| Reporting average latency | Use p50 and p95 |
| Counting cost per call | Count cost per solved task, including retries |

The last row deserves a second look. A model that costs half as much but fails twice as often, and triggers retries and support tickets, is the expensive one.

## Exercises

1. Reorder these for caching: user question, today's date, tool definitions, company policy, conversation history.
2. With 1.25 for a write and 0.1 for a read, how many calls make caching cheaper if the entry expires and must be written again every 5 calls?
3. Write an exact-match answer cache with a time limit.

<details><summary>Solution to exercise 1</summary>

Tool definitions, company policy, conversation history, today's date, user question. The date changes daily, so it goes after everything stable. History only grows at its end, so its earlier part stays an exact prefix.
</details>

<details><summary>Solution to exercise 2</summary>

Each group of 5 calls costs 1.25 + 4 × 0.1 = 1.65 instead of 5, which is 33%. Caching is already cheaper from the second call in a group: 1.35 instead of 2.
</details>

<details><summary>Solution to exercise 3</summary>

```python
import time

class AnswerCache:
    def __init__(self, ttl=3600, clock=time.time):
        self.data, self.ttl, self.clock = {}, ttl, clock

    def key(self, q, version):
        return version, " ".join(q.lower().split())    # a new prompt version is a new key

    def get(self, q, version):
        hit = self.data.get(self.key(q, version))
        return hit[0] if hit and self.clock() - hit[1] < self.ttl else None

    def put(self, q, version, answer):
        self.data[self.key(q, version)] = (answer, self.clock())

now = [0]
c = AnswerCache(ttl=60, clock=lambda: now[0])
c.put("Opening hours?", "v1", "9 to 6")
print(c.get("  opening   HOURS?", "v1"), c.get("Opening hours?", "v2"))
now[0] = 61
print(c.get("Opening hours?", "v1"))
```

Including the prompt version stops old answers from surviving a prompt change.
</details>

```questions
[B] Which usually costs more, input or output tokens?
Output tokens, commonly several times more per token. Total cost can still be dominated by input, because prompts, documents and history are long and sent on every call.
[B] What is time to first token?
The delay between sending a request and receiving the first piece of the reply. It depends on input length, caching and queueing, and it is what makes streaming feel fast.
[B] Name three ways to cut LLM cost.
Send fewer tokens, cache the stable prefix, and use a smaller model where tests show it is good enough. Batching offline work and storing repeated answers also help.
[I] How does prompt caching work, and what breaks it?
The provider keeps the processed state of a prompt prefix and reuses it for a request that starts with exactly the same tokens. Any change before the cached point breaks it, such as a timestamp, a reordered tool list or a different model. Entries also expire.
[I] Why use p95 latency instead of the average?
An average hides slow requests. p95 is the time that 95% of requests beat, so it shows what the unlucky users feel, and multi-step agents hit that slow tail more often.
[I] What is the risk of semantic caching?
Two questions can be similar in wording and need different answers, for example "within" and "after" 24 hours. It can also leak private answers between users. Use a strict threshold, limit it to public questions and test false hits.
[A] Your LLM feature costs three times the plan. Walk through your approach.
Break the cost down by feature, model and token type from logs. Check for waste such as long history, retries, loops and an uncached prefix. Fix those first since they do not change quality. Then test smaller models or lower effort against the evaluation set, add routing, and set budgets and alerts. Track cost per successful task throughout.
[A] When does a model cascade cost more than using the large model directly?
When the small model's answers are often rejected. The expected cost is small plus check plus escalation rate times large, so it wins only if the escalation rate is below 1 minus (small plus check) divided by large. It also adds latency to every escalated request.
```

```quiz
[
  {"q": "Where should today's date go in a cached prompt?", "options": ["At the top", "After the stable content", "It does not matter"], "answer": 1, "why": "Anything after the first difference cannot be reused."},
  {"q": "Average latency is 2 s and p95 is 15 s. What do you know?", "options": ["All users wait 2 s", "At least 1 in 20 waits about 15 s or more", "The model is broken"], "answer": 1, "why": "p95 shows the slow tail that the average hides."},
  {"q": "You make a single call with a long prompt. Does writing a cache help?", "options": ["Yes", "No, the write costs extra and is never read", "Only with streaming"], "answer": 1, "why": "It pays off from the second matching call."}
]
```
