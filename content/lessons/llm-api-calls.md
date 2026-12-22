Calling an LLM is an HTTP request with a list of messages in it. This lesson takes you from the first call to code you could put in production: conversations, streaming, errors, retries and running many calls at once.

## The problem it solves

You do not want to run a large model yourself. It needs expensive hardware and constant care. A provider hosts it and gives you an API: you send text, you get text back, and you pay per token.

**An analogy.** It is like ordering at a restaurant through a waiter. You hand over a complete order each time (your request), the kitchen cooks (the model), and the waiter brings back a plate (the response) with a bill attached (the token usage). The waiter does not remember your last visit, so you must say everything that matters again.

## Set up once

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install anthropic openai
export ANTHROPIC_API_KEY="your-key"     # Windows PowerShell: $env:ANTHROPIC_API_KEY="your-key"
```

**Never put a key in your code or in a web page.** Anyone who can read it can spend your money. Read it from an environment variable, add `.env` to `.gitignore`, and set a spending limit in the provider's console. This site never asks for a key, so the examples marked "needs an API key" are for your own machine.

## Your first call, line by line

```python
# env: api
import anthropic

client = anthropic.Anthropic()                    # reads ANTHROPIC_API_KEY

response = client.messages.create(
    model="claude-sonnet-5-6",
    max_tokens=1000,
    system="You are a patient teacher. Answer in two sentences.",
    messages=[
        {"role": "user", "content": "What is a vector database?"},
    ],
)

for block in response.content:                    # a reply is a list of blocks
    if block.type == "text":
        print(block.text)
print(response.stop_reason, response.usage.input_tokens, response.usage.output_tokens)
```

- `client` holds your key and reuses the network connection. Create one and share it.
- `model` names the exact model. Keep it in one constant or a setting, so you can upgrade in one place.
- `max_tokens` is a hard stop on the reply, not a target. If the model reaches it, the text is simply cut.
- `system` sets the role and the rules for the whole conversation.
- `messages` is the conversation, each entry with a `role` of `user` or `assistant`.
- `response.content` is a **list**, because a reply can also hold thinking or tool requests. Code that reads `content[0].text` breaks when the first block is something else, so loop and check the type.
- `stop_reason` says why it stopped. Always look at it: `end_turn` is a normal finish, `max_tokens` means the text was cut, `tool_use` means the model wants you to run something, and `refusal` means it declined.

The same call with OpenAI's Responses API looks slightly different, but the ideas match one to one:

```python
# env: api
from openai import OpenAI

client = OpenAI()                                 # reads OPENAI_API_KEY
response = client.responses.create(
    model="gpt-6-astra",
    instructions="You are a patient teacher. Answer in two sentences.",
    input="What is a vector database?",
    max_output_tokens=1000,
)
print(response.output_text)
print(response.usage.input_tokens, response.usage.output_tokens)
```

## Holding a conversation

The API is **stateless**: it keeps nothing between calls. To continue a chat, append the reply to your list and send the whole list again.

```python
# env: api
import anthropic

client = anthropic.Anthropic()
MODEL = "claude-sonnet-5-6"
history = []

def ask(text):
    history.append({"role": "user", "content": text})
    r = client.messages.create(model=MODEL, max_tokens=1000, messages=history)
    history.append({"role": "assistant", "content": r.content})   # keep every block
    return "".join(b.text for b in r.content if b.type == "text")

print(ask("My name is Asha and I like chess."))
print(ask("What is my name?"))                    # works only because history was sent
print("messages stored:", len(history))
```

Store the full `r.content`, not only the text. If the reply held thinking or tool blocks, the next request needs them.

## Streaming: show words as they arrive

A long answer can take many seconds. With streaming, the first words appear quickly and the user can start reading. The total time is about the same, but it feels much faster. Two numbers describe this: **time to first token** and **tokens per second**.

```python
# env: api
import anthropic

client = anthropic.Anthropic()
with client.messages.stream(
    model="claude-sonnet-5-6",
    max_tokens=1000,
    messages=[{"role": "user", "content": "Explain recursion with an everyday example."}],
) as stream:
    for text in stream.text_stream:
        print(text, end="", flush=True)           # flush shows each piece at once
    final = stream.get_final_message()
print("\n", final.stop_reason, final.usage.output_tokens)
```

Do not stream when a program, not a person, reads the result. You cannot parse half a JSON object, so a plain call is simpler.

## Errors: which to retry

Networks fail and providers get busy, so plan for it.

| Status | Meaning | What to do |
| --- | --- | --- |
| 400 | Your request is wrong | Fix the code. Retrying gives the same error |
| 401, 403 | Bad key or no access | Fix the key or permissions |
| 429 | Too many requests | Wait, then retry. Respect the `retry-after` header |
| 500, 529 | Provider problem or overload | Wait, then retry |
| Timeout | No answer in time | Retry, with a limit |

The rule is short: **retry what might succeed next time, never what cannot**. Wait longer after each failure (**exponential backoff**) and add a random part (**jitter**), so that a thousand clients do not all come back in the same second.

```python
import random

class Busy(Exception):
    """Stands for a 429 or 500."""

def with_retries(call, attempts=5, base=0.5, cap=8.0, sleep=lambda s: None):
    for n in range(attempts):
        try:
            return call()
        except Busy as e:
            if n == attempts - 1:
                raise                              # out of attempts: let the caller know
            wait = random.uniform(0, min(cap, base * 2 ** n))
            print(f"attempt {n + 1} failed ({e}), waiting {wait:.2f}s")
            sleep(wait)

random.seed(1)
replies = iter([Busy("429"), Busy("529"), "the answer"])

def flaky():
    item = next(replies)
    if isinstance(item, Exception):
        raise item
    return item

print(with_retries(flaky))
```

```text
attempt 1 failed (429), waiting 0.07s
attempt 2 failed (529), waiting 0.85s
the answer
```

`base * 2 ** n` doubles the ceiling each time, `cap` stops it growing for ever, and `random.uniform` spreads clients out. In real use you pass `sleep=time.sleep`.

You rarely need to write this yourself, because the official SDKs retry for you. Set the limits on purpose, though, and handle what is left:

```python
# env: api
import anthropic

client = anthropic.Anthropic(max_retries=3, timeout=30.0)

def safe_ask(text):
    try:
        r = client.messages.create(
            model="claude-sonnet-5-6", max_tokens=500,
            messages=[{"role": "user", "content": text}],
        )
    except anthropic.RateLimitError:
        return "We are busy right now. Please try again in a minute."
    except anthropic.APIConnectionError:
        return "Could not reach the AI service."
    except anthropic.APIStatusError as e:
        print("log this:", e.status_code, e.request_id)
        return "Something went wrong on our side."
    if r.stop_reason == "max_tokens":
        print("log this: the answer was cut off")
    return "".join(b.text for b in r.content if b.type == "text")

print(safe_ask("Give me one study tip."))
```

The order of the `except` lines matters. `RateLimitError` is a kind of `APIStatusError`, so the specific one must come first.

## Many calls at once

Suppose you must label 1,000 reviews. One after another at two seconds each takes over half an hour. Almost all of that is waiting, so run them concurrently, with a **semaphore** to stay under your rate limit:

```python
# env: api
import asyncio
import anthropic

client = anthropic.AsyncAnthropic()
gate = asyncio.Semaphore(5)                       # at most 5 requests in flight

async def label(review):
    async with gate:
        r = await client.messages.create(
            model="claude-haiku-5-5", max_tokens=200,
            messages=[{"role": "user", "content": f"Reply with only positive or negative:\n{review}"}],
        )
        return "".join(b.text for b in r.content if b.type == "text").strip()

async def main():
    reviews = ["Loved it", "Broke in a day", "Great value"]
    results = await asyncio.gather(*(label(r) for r in reviews), return_exceptions=True)
    for review, result in zip(reviews, results):
        print(review, "->", result)

asyncio.run(main())
```

`return_exceptions=True` matters: without it, one failure throws away the other 999 results. If nobody is waiting for the answer, a **batch API** is better still. You upload all requests, collect results later, and usually pay about half price.

## Sending more than text

A message's content can be a list of parts, which is how you send an image or a PDF next to a question. The file is encoded as base64 text, or referenced by a URL or an uploaded file id.

```python
# env: api
import base64
import anthropic

png = base64.b64decode(                            # a 1-pixel image; use open("bill.png","rb").read()
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==")
client = anthropic.Anthropic()
r = client.messages.create(
    model="claude-sonnet-5-6", max_tokens=1000,
    messages=[{"role": "user", "content": [
        {"type": "image", "source": {"type": "base64", "media_type": "image/png",
                                     "data": base64.b64encode(png).decode()}},
        {"type": "text", "text": "What is the total on this bill? Say if you cannot read it."},
    ]}],
)
print("".join(b.text for b in r.content if b.type == "text"))
```

Images are billed as tokens too, and large ones cost more, so shrink a photo to the size at which you can still read it comfortably. Put the image before the question.

## What to log for every call

When a user says "the bot gave a strange answer yesterday", you need to find that call. Log these from the first day: a request id, the model name, the prompt version, input and output token counts, the time taken, the stop reason, and any error. Be careful with the message text itself, since it can hold personal data. Decide who may read it, mask what you can, and delete it after a set time.

A simple health view follows from those fields: calls per minute, error rate, slowest 5% of calls, and cost per day. Most production surprises, such as a loop that calls the model for ever, show up in one of those four numbers before a customer notices.

## A real use: a small command-line assistant

Put the pieces together: stored history, streaming, and a limit on how much history you send.

```python
# env: api
import anthropic

client = anthropic.Anthropic()

def chat(lines, keep=10):
    history = []
    for line in lines:                            # swap for: iter(input, "quit")
        history.append({"role": "user", "content": line})
        window = history[-(2 * keep - 1):]        # an odd count, so it starts with a user turn
        with client.messages.stream(model="claude-sonnet-5-6", max_tokens=1000,
                                    messages=window) as s:
            for t in s.text_stream:
                print(t, end="", flush=True)
            history.append({"role": "assistant", "content": s.get_final_message().content})
        print()
    return history

print(len(chat(["Hello", "Tell me a fact about bees"])), "messages")
```

A conversation must start with a user message, so the window takes an odd number of items from the end.

Try it with a real question and watch the token counts grow with every turn. Then lower `keep` to 2, ask about something you said five turns ago, and see it fail. That small experiment teaches more about context than any definition.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Reading `content[0].text` | Loop over blocks and check `type` |
| Ignoring `stop_reason` | Handle `max_tokens` and `refusal` |
| Retrying a 400 | Fix the request |
| Creating a client per request | Share one |
| Setting `max_tokens` very low on a thinking model | Thinking uses the same budget, so leave room |
| Hard-coding the key | Use an environment variable |

## Exercises

1. Extend `with_retries` so a new `BadRequest` exception is never retried.
2. Write `trim(history, limit)` that drops the oldest messages until the estimated size (characters ÷ 4) fits, and always starts with a user message.
3. If each call takes 2 seconds, how long do 1,000 calls take with a semaphore of 5? Of 50? What stops you from choosing 1,000?

<details><summary>Solution to exercise 1</summary>

```python
class Busy(Exception):
    """Stands for a 429 or 500."""

class BadRequest(Exception):
    """Stands for a 400."""

def with_retries(call, attempts=5):
    for n in range(attempts):
        try:
            return call()
        except Busy:                          # only this one is worth another try
            if n == attempts - 1:
                raise
            print("busy, trying again")

def wrong():
    print("called")
    raise BadRequest("max_tokens is missing")

try:
    with_retries(wrong)
except BadRequest as e:
    print("gave up at once:", e)
```

Nothing special is needed for `BadRequest`. We catch only what we want to retry, and everything else passes through. Catching `Exception` here would be the mistake.
</details>

<details><summary>Solution to exercise 2</summary>

```python
def trim(history, limit):
    size = lambda ms: sum(len(m["content"]) for m in ms) // 4
    out = list(history)
    while out and (size(out) > limit or out[0]["role"] != "user"):
        out.pop(0)
    return out

h = [{"role": "user", "content": "a" * 400}, {"role": "assistant", "content": "b" * 400},
     {"role": "user", "content": "c" * 40}]
print([m["role"] for m in trim(h, 150)], len(trim(h, 1000)))
```

After dropping the first user message, the assistant reply is now first, so it goes too.
</details>

<details><summary>Solution to exercise 3</summary>

About 1,000 ÷ 5 × 2 = 400 seconds, and 40 seconds with 50. The provider's rate limits (requests and tokens per minute) stop you from going higher: beyond them you only collect 429 errors and spend time retrying.
</details>

```questions
[B] What are the roles in a chat request?
A system instruction sets behaviour for the whole conversation, user messages carry the person's input, and assistant messages carry earlier model replies. Some APIs pass the system text as a separate parameter.
[B] What does "the API is stateless" mean for your code?
The provider keeps nothing between plain calls. You store the conversation and send the relevant part every time. Some providers offer optional server-side conversation storage, but your app still decides what to keep.
[B] Why use streaming?
Users see the first words quickly, so the app feels faster although total time is similar. It suits chat. It does not suit output that another program must parse as a whole.
[I] Which API errors should you retry?
Rate limits (429), server errors (500 and overload) and timeouts, with exponential backoff, jitter and a limit on attempts. Never retry 400 or 401, because the same request will fail the same way.
[I] Why add jitter to backoff?
Without it, clients that failed together retry together and overload the service again. A random wait spreads them out. This is known as avoiding a thundering herd.
[I] What does a stop reason of max_tokens tell you?
The reply was cut at your limit, so it may be incomplete and any JSON is probably invalid. Raise the limit, ask for a shorter answer, or continue the generation. On models that think first, thinking counts towards the same limit.
[A] How would you process 100,000 documents overnight?
Use the batch API if latency does not matter, since it is cheaper and avoids rate-limit handling. Give each item an id, save results as they arrive so a restart can skip finished ones, retry only failures, and sample the output for quality before running everything.
[A] A user double-clicks and your endpoint calls the model twice. How do you prevent a double charge or a double action?
Send an idempotency key from the client, store it with the result, and return the stored result for a repeat. For actions such as payments, enforce the key at the system that performs the action, because the model call is not the only thing that can be repeated.
```

```quiz
[
  {"q": "Which error should you not retry?", "options": ["429", "400", "529"], "answer": 1, "why": "A 400 means the request itself is wrong, so it will fail again."},
  {"q": "Why loop over response.content?", "options": ["It is a list of blocks of different types", "It is one long string", "It is a dictionary"], "answer": 0, "why": "Text, thinking and tool requests arrive as separate blocks."},
  {"q": "What does asyncio.Semaphore(5) do here?", "options": ["Retries 5 times", "Limits requests in flight to 5", "Waits 5 seconds"], "answer": 1, "why": "It caps concurrency so you stay under the rate limit."}
]
```
