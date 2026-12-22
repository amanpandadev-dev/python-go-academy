Your assistant is live and a customer writes: "It gave me the wrong price yesterday." Can you find that conversation, see which documents were used, which prompt version ran and what it cost? **Observability** means that the answer is yes. This lesson explains traces from the ground up, then uses the two open-source tools you will meet most often, **Langfuse** and **Opik**.

## The problem it solves

With normal software, an error comes with a message and a line number. An LLM application can fail while everything looks healthy. The status is 200, the reply is fluent, and the content is wrong. The cause may lie five steps earlier, in a search that returned the wrong page.

**An analogy.** An aircraft carries a flight recorder. Nobody reads it on a normal day. After an incident it is the only way to learn what happened, second by second. You cannot install it *after* the incident, so set up tracing before the first user arrives.

## Traces and spans

- A **trace** is one request from beginning to end.
- A **span** (or *observation*) is one step in it, with a start, an end, an input and an output. Spans can contain other spans.
- A **generation** is a span for a model call. It also stores the model, the tokens and the cost.
- A **session** groups the traces of one conversation.
- A **score** is a judgement attached to a trace: a user's thumb, a judge's verdict or a check in code.

```text
trace: "When is my refund?"                 2.9 s   $0.004
├── rewrite question     (generation)       0.4 s
├── retrieve             (span)             0.3 s   → 5 chunks
│   ├── keyword search                      0.1 s
│   └── vector search                       0.2 s
├── answer               (generation)       2.1 s   1,840 in, 160 out
└── check citations      (span)             0.0 s   → pass
```

One look tells you where the time went and what each step saw.

## Build a small tracer

Writing one yourself removes the mystery. A decorator records each call, and a *context variable* remembers which span is the parent:

```python
import functools
import time
from contextvars import ContextVar

current = ContextVar("current", default=None)
traces = []

def observe(fn):
    @functools.wraps(fn)
    def wrapper(*args, **kwargs):
        span = {"name": fn.__name__, "input": args, "children": [], "error": None}
        parent = current.get()
        (parent["children"] if parent else traces).append(span)
        token = current.set(span)                         # spans started now are my children
        start = time.perf_counter()
        try:
            span["output"] = fn(*args, **kwargs)
            return span["output"]
        except Exception as e:
            span["error"] = repr(e)                       # record it, then pass it on
            raise
        finally:
            span["ms"] = (time.perf_counter() - start) * 1000
            current.reset(token)
    return wrapper

def show(span, depth=0):
    print("  " * depth + f"{span['name']}{span['input']} -> {span.get('output', span['error'])}")
    for child in span["children"]:
        show(child, depth + 1)

@observe
def retrieve(q):
    return ["Refunds take 5 days"]

@observe
def generate(q, docs):
    return f"{docs[0]}."

@observe
def answer(q):
    return generate(q, retrieve(q))

answer("When is my refund?")
show(traces[0])
```

```text
answer('When is my refund?',) -> Refunds take 5 days.
  retrieve('When is my refund?',) -> ['Refunds take 5 days']
  generate('When is my refund?', ['Refunds take 5 days']) -> Refunds take 5 days.
```

Why a `ContextVar` and not a global variable? In a web server, many requests run at the same time. A global would mix up their spans, while a context variable has its own value in each task. Langfuse and Opik do the same, and add sending in the background, storage and a web page to explore it.

## Langfuse

Langfuse is open source and can be hosted on your own servers, which matters when prompts contain customer data. Version 3 and later are built on **OpenTelemetry**, the general standard for traces.

```bash
pip install langfuse
export LANGFUSE_PUBLIC_KEY="pk-..." LANGFUSE_SECRET_KEY="sk-..."
export LANGFUSE_BASE_URL="https://your-langfuse-server"
```

```python
# env: local
from langfuse import get_client, observe, propagate_attributes

langfuse = get_client()

@observe(as_type="retriever")
def retrieve(question):
    return ["Refunds take 5 days"]

@observe(as_type="generation")
def generate(question, docs):
    text = f"{docs[0]}."                                  # your model call goes here
    langfuse.update_current_generation(
        model="claude-sonnet-5-6", usage_details={"input": 840, "output": 12})
    return text

@observe()
def answer(question, user, session):
    with propagate_attributes(user_id=user, session_id=session, tags=["refund-bot"], version="prompt-7"):
        text = generate(question, retrieve(question))
        langfuse.score_current_trace(name="has_answer", value=1)
        return text

print(answer("When is my refund?", user="u-17", session="s-1"))
langfuse.flush()                                          # needed in scripts: sending is in the background
```

```text
Refunds take 5 days.
```

This example was tested with sending switched off (`LANGFUSE_TRACING_ENABLED=false`), so the code is checked but not the connection to a server. With your own keys the trace appears in the web page.

Three details matter in practice. `flush()` is necessary in short scripts and serverless functions, or the program ends before the data is sent. `user_id` should be an internal id and not an email address. And `version` lets you compare the prompt before and after a change.

For LangChain and LangGraph you need no decorators. One callback records every step:

```python
# env: docs
from langfuse.langchain import CallbackHandler

handler = CallbackHandler()
agent.invoke({"messages": [("user", "Where is order 1042?")]}, config={"callbacks": [handler]})
```

## Opik

Opik, from Comet, is also open source and can be self-hosted. The basic use is nearly the same, and it comes with many ready-made evaluation metrics:

```python
# env: local
# pip install opik        then: opik configure
import opik
from opik.evaluation.metrics import Contains

@opik.track(type="tool")
def retrieve(question):
    return ["Refunds take 5 days"]

@opik.track
def answer(question):
    return f"{retrieve(question)[0]}."

text = answer("When is my refund?")
score = Contains(track=False).score(output=text, reference="5 days")
print(text, "| contains the fact:", score.value)
```

```text
Refunds take 5 days. | contains the fact: 1.0
```

This one was also tested with sending switched off (`OPIK_TRACK_DISABLE=true`). Opik also has metrics that use a judge model, such as `Hallucination`, `AnswerRelevance`, `ContextPrecision` and `ContextRecall`. They call a model, so they cost money for every row.

### Which one?

| | Langfuse | Opik |
| --- | --- | --- |
| Tracing | Yes, based on OpenTelemetry | Yes |
| Prompt versions | A strong feature | Yes |
| Evaluation | Datasets, experiments, judges, human review | Large library of ready metrics, experiments, test integration |
| Self-hosting | Yes. Several services, including ClickHouse | Yes. Several services, including ClickHouse |

Both change quickly, so check the current documentation and licence. A fair way to decide takes one day: instrument the *same* small app with both, load 200 traces, and see in which one your team finds a bad answer faster. LangSmith, Arize Phoenix and MLflow are other options. Because OpenTelemetry is the common base, changing later is possible.

## What to look at each day

```python
from collections import defaultdict

traces = [
    {"v": "p6", "ms": 1900, "cost": .004, "ok": 1}, {"v": "p6", "ms": 2100, "cost": .004, "ok": 1},
    {"v": "p6", "ms": 2000, "cost": .005, "ok": 0}, {"v": "p7", "ms": 2200, "cost": .009, "ok": 1},
    {"v": "p7", "ms": 9800, "cost": .031, "ok": 0}, {"v": "p7", "ms": 2300, "cost": .010, "ok": 0},
]
by = defaultdict(list)
for t in traces:
    by[t["v"]].append(t)
for v, ts in by.items():
    n = len(ts)
    print(f"{v}: pass {sum(t['ok'] for t in ts)}/{n}  cost ${sum(t['cost'] for t in ts) / n:.4f}"
          f"  slowest {max(t['ms'] for t in ts) / 1000:.1f}s")
```

```text
p6: pass 2/3  cost $0.0043  slowest 2.1s
p7: pass 1/3  cost $0.0167  slowest 9.8s
```

Prompt 7 costs more, has a very slow case and passes less often. The next click is on the 9.8-second trace. Watch these groups:

- **Quality**: judge scores on a sample, thumbs, repeated questions, requests for a person
- **Cost**: per day, per user, per solved task, and the share of cached tokens
- **Speed**: p50 and p95, time to first token, the slowest step
- **Behaviour**: steps per run, tool errors, limits reached, replies cut off

Set alerts on **changes**, such as cost per hour at twice last week's level. Quality can also fall when nobody touched your code: a provider updates a model, users ask new kinds of questions, or a document changes. That is called **drift**, and only monitoring shows it.

## From a trace to a better product

1. A low score or a complaint points to a trace.
2. You open it and find the first step that went wrong.
3. You add the input and the right answer to a **dataset**.
4. You change something and run an **experiment** on the whole dataset.
5. You release, and compare versions in the traces.

Both tools support this loop. The tool is not the important part. Many teams collect millions of traces that nobody reads. Reading twenty a week, together, improves a product more than any dashboard.

A simple habit makes this work. Pick ten random traces and ten with low scores each week, and read them with the whole team, including someone who knows the customers. Write down one thing to fix. After two months you will know your product better than any metric can tell you.

## Privacy

Traces hold what people typed: names, health details, sometimes passwords. Decide before you start:

- **Mask** personal data *before* it leaves your application
- Set how long traces are kept, and delete them automatically
- Limit who can read them
- Host it yourself if the data may not leave your company

```python
import re

RULES = [(re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+"), "[EMAIL]"),
         (re.compile(r"(?<!\d)(?:\d[ -]?){13,16}(?!\d)"), "[CARD]"),        # before phone numbers
         (re.compile(r"(?<!\d)(?:\+91[ -]?)?[6-9]\d{9}(?!\d)"), "[PHONE]")]

def mask(text):
    for pattern, label in RULES:
        text = pattern.sub(label, text)
    return text

print(mask("I am asha@example.com, call 9876543210, card 4111 1111 1111 1111, order 1042"))
```

```text
I am [EMAIL], call [PHONE], card [CARD], order 1042
```

Patterns miss names and addresses, so treat this as a first layer. Langfuse accepts a mask function when you create the client, which applies it everywhere.

## A real use: the wrong price

Back to the customer. You search by user id and find the trace. The model quoted ₹899 and the price is ₹999. The generation shows ₹899 in the *input*, so the model was faithful. The retrieve span shows a chunk from a page dated 2024. The cause is an old page that was never removed from the index. It took four minutes. Without the trace, the team would have spent a day rewriting a prompt that was never the problem.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Adding tracing after the launch | Add it with the first prototype |
| Logging only the final answer | Record retrieval, tools and the full prompt |
| No version on traces | Store prompt, model and code version |
| Forgetting `flush()` in scripts | Call it before the program ends |
| Storing personal data for ever | Mask it and set a time limit |

## Exercises

1. Extend the small tracer so that `show` also prints the total number of spans.
2. The p95 latency doubles, but the p50 stays the same. What do you look at?
3. List what you would record for one tool call, and what you would leave out.

<details><summary>Solution to exercise 1</summary>

```python
def count(span):
    return 1 + sum(count(c) for c in span["children"])

tree = {"children": [{"children": []}, {"children": [{"children": []}]}]}
print(count(tree))
```

</details>

<details><summary>Solution to exercise 2</summary>

Most requests are fine and a few are much slower. Filter for the slowest 5% and look for what they share: more agent steps, one tool that times out, very long inputs, retries after rate limits, or one customer with a huge document.
</details>

<details><summary>Solution to exercise 3</summary>

Record the tool name, the arguments, the length and first part of the result, the duration, the error, the attempt number and the trace id. Leave out secrets, access tokens, full personal records and huge results, for which a size and an id are enough.
</details>

```questions
[B] What is a trace, and what is a span?
A trace is the full record of one request. A span is one step inside it, with input, output and timing. Spans can be nested.
[B] Why do LLM applications need more than normal logs?
They can fail with a successful status and fluent text. You need the retrieved documents, the full prompt, tool calls, versions, tokens and scores to see why an answer was wrong.
[B] What are Langfuse and Opik?
Open-source platforms for LLM applications that record traces, manage prompts and datasets, and run evaluations. Both can be self-hosted.
[I] What would you put on a dashboard for an LLM product?
Quality from sampled judges and user signals, cost per solved task, p50 and p95 latency with time to first token, tool error rate, steps per run and cut-off replies, each split by version.
[I] How do you trace without slowing down requests?
Send data in the background in batches, set short timeouts, drop data instead of blocking when the server is down, and sample heavy traffic while keeping all errors. Flush before a short-lived process ends.
[I] How do traces improve quality?
They show the first step that failed. Those cases go into a dataset, and changes are tested against it before release. The traces then confirm the effect by version.
[A] Quality dropped last Tuesday although nobody deployed. How do you investigate?
Compare traces before and after by model version, topic, language, retrieval scores and tool errors. Check for provider changes, edited documents, new user groups or an expired key that causes a fallback. Rerun the fixed evaluation set: if its score fell, the system or model changed, and if not, the traffic did.
[A] How would you design tracing for a company with strict data rules?
Self-host in the approved region, mask before export and test the masking, encrypt, restrict access by role, log who reads traces, and set short retention with deletion on request. Keep metadata such as tokens and timing longer than content. Agree on all of this with the privacy team before collecting data.
```

```quiz
[
  {"q": "The answer is wrong and the wrong number was already in the retrieved text. What failed?", "options": ["The model", "Retrieval or the source document", "The tracer"], "answer": 1, "why": "The model repeated what it was given."},
  {"q": "Your script sends no traces, but the web server does. What is missing?", "options": ["A session id", "flush() before the script ends", "A score"], "answer": 1, "why": "Data is sent in the background, and the script ended first."},
  {"q": "When should personal data be masked?", "options": ["Before it leaves your application", "When someone complains", "After a year"], "answer": 0, "why": "Once stored elsewhere, it has already leaked."}
]
```
