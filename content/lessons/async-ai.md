Programs that work with language models spend most of their life **waiting**. A call takes two seconds, and the processor has nothing to do in the meantime. Asynchronous code uses that time for other calls. This lesson shows how to do it, and how to avoid the mistakes that stop a whole service.

## The problem it solves

You want to classify 50 reviews, and each call takes 2 seconds. One after another, that is 100 seconds. All at the same time, it would be about 2.

**An analogy.** A cook puts rice on the stove. He does not stand there and stare at it for 15 minutes. He cuts vegetables, starts the sauce, and comes back when the rice is ready. There is still only **one** cook. He just never waits idly. That is `async`. *Two* cooks working at the same time would be *parallelism*, which is something else.

So async helps when you **wait** (network, database, disk). It does not help when you **calculate**. Cutting vegetables does not get faster because you have more pots.

## The three words

```python
import asyncio

async def ask(question, seconds):             # stands in for a model call
    print("sent    ", question)
    await asyncio.sleep(seconds)              # waiting: others may run now
    print("received", question)
    return f"answer to {question}"

async def main():
    results = await asyncio.gather(ask("A", 0.3), ask("B", 0.1), ask("C", 0.2))
    print(results)

asyncio.run(main())
```

```text
sent     A
sent     B
sent     C
received B
received C
received A
['answer to A', 'answer to B', 'answer to C']
```

- `async def` creates a function that can pause.
- `await` marks the place where it pauses until something is ready.
- `asyncio.gather` starts several and waits for all.

Look at the order. All three were sent first. B was ready first, because it was the quickest. But `results` is in the order of the **calls**, so you always know which answer belongs to which question.

`asyncio.run(main())` starts the event loop, runs `main` until it is finished, and closes the loop. You call it **once**, at the bottom of your program. Inside a web framework such as FastAPI you do not call it at all, because the framework already runs a loop.

### What happens inside

There is a list of tasks and a manager, called the **event loop**. It runs a task until it reaches an `await` that has to wait. Then it takes the next one. When the network reports that data has arrived, the paused task goes back on the list. Only one task runs at any moment, so you do not need locks for simple variables.

This also explains the most important rule. A task that never reaches an `await` never gives the others a chance.

## The mistake that stops everything

```python
import asyncio
import time

async def good(name):
    await asyncio.sleep(0.2)

async def bad(name):
    time.sleep(0.2)                           # blocks the only cook

async def measure(f):
    start = time.perf_counter()
    await asyncio.gather(*(f(i) for i in range(5)))
    return time.perf_counter() - start

async def main():
    print("good is about 0.2 s:", 0.15 < await measure(good) < 0.6)
    print("bad is about 1.0 s :", await measure(bad) > 0.9)

asyncio.run(main())
```

```text
good is about 0.2 s: True
bad is about 1.0 s : True
```

Both functions are `async`, and both look alike. But `time.sleep` holds on to the loop, so the five tasks run one after another. The same happens with `requests.get`, normal database drivers, reading large files and long calculations.

What you can do:

- Use an async library: `httpx.AsyncClient` in place of `requests`, `AsyncAnthropic` in place of `Anthropic`.
- Move blocking code to a thread: `await asyncio.to_thread(slow_function, arg)`.
- Move heavy calculations to another process.

## A limit on how many run at once

Starting 10,000 calls together does not work. The provider refuses most of them with error 429, or you run out of connections. A **semaphore** is a doorkeeper who lets in only a certain number:

```python
import asyncio

running = most = 0

async def call(i, gate):
    global running, most
    async with gate:                          # wait here if 3 are already inside
        running += 1
        most = max(most, running)
        await asyncio.sleep(0.02)
        running -= 1
        return i * i

async def main():
    gate = asyncio.Semaphore(3)
    results = await asyncio.gather(*(call(i, gate) for i in range(10)))
    print(results)
    print("never more than", most, "at the same time")

asyncio.run(main())
```

```text
[0, 1, 4, 9, 16, 25, 36, 49, 64, 81]
never more than 3 at the same time
```

Which number is right? Start with about 5 to 10, look at your rate limits, and increase it until errors appear.

## Errors and time limits

Without preparation, the first error in `gather` reaches you, and the results of the others are lost. With `return_exceptions=True`, errors come back as normal results, and you can sort them:

```python
import asyncio

async def label(text):
    if text == "":
        raise ValueError("empty text")
    if text == "slow":
        await asyncio.sleep(5)
    return text.upper()

async def safe(text):
    async with asyncio.timeout(0.1):          # give up after a tenth of a second
        return await label(text)

async def main():
    texts = ["good", "", "slow", "fine"]
    results = await asyncio.gather(*(safe(t) for t in texts), return_exceptions=True)
    for text, r in zip(texts, results):
        print(f"{text!r:7}", "failed: " + type(r).__name__ if isinstance(r, Exception) else r)

asyncio.run(main())
```

```text
'good'  GOOD
''      failed: ValueError
'slow'  failed: TimeoutError
'fine'  FINE
```

**Every call to the outside world needs a time limit.** Without one, a single connection that hangs can hold a user's request for ever.

If the tasks belong together, and one failure makes the others pointless, use a `TaskGroup`. When one fails, it cancels the rest and tidies up:

```python
import asyncio

async def step(name, fail=False):
    try:
        await asyncio.sleep(0.01 if fail else 1)
        if fail:
            raise RuntimeError("no connection")
    except asyncio.CancelledError:
        print(name, "was cancelled")
        raise                                 # always pass this one on

async def main():
    try:
        async with asyncio.TaskGroup() as tg:
            tg.create_task(step("load profile"))
            tg.create_task(step("load orders", fail=True))
    except* RuntimeError as group:
        print("failed:", [str(e) for e in group.exceptions])

asyncio.run(main())
```

```text
load profile was cancelled
failed: ['no connection']
```

## Take results as they come

For a progress bar, or to save results early, do not wait for the last one:

```python
import asyncio

async def work(i, seconds):
    await asyncio.sleep(seconds)
    return i

async def main():
    tasks = [asyncio.create_task(work(i, s)) for i, s in enumerate([0.09, 0.01, 0.05])]
    done = 0
    for finished in asyncio.as_completed(tasks):
        done += 1
        print(f"{done}/{len(tasks)} finished: task {await finished}")

asyncio.run(main())
```

```text
1/3 finished: task 1
2/3 finished: task 2
3/3 finished: task 0
```

Keep a reference to tasks that you create, as in the list `tasks`. Python may delete a task that nobody refers to, in the middle of its work.

## Streams

A language model sends its answer in pieces. An async generator produces values with `yield`, and `async for` takes them:

```python
import asyncio

async def stream(text):
    for word in text.split():
        await asyncio.sleep(0.01)
        yield word + " "

async def main():
    answer = ""
    async for piece in stream("Refunds take five days"):
        answer += piece                           # here you would send it to the browser
    print(answer.strip())

asyncio.run(main())
```

```text
Refunds take five days
```

## A complete example: a careful batch

Now all the parts together: a limit, a time limit, another try, and results that survive a failure.

```python
import asyncio

calls = 0

async def model(text):                        # a stand-in that fails now and then
    global calls
    calls += 1
    await asyncio.sleep(0.005)
    if calls % 4 == 0:
        raise ConnectionError("overloaded")
    return "positive" if "love" in text else "negative"

async def classify(text, gate, tries=3):
    for attempt in range(tries):
        try:
            async with gate, asyncio.timeout(2):
                return await model(text)
        except (ConnectionError, TimeoutError):
            if attempt == tries - 1:
                return None                   # give up on this one, but keep the rest
            await asyncio.sleep(0.01 * 2 ** attempt)      # outside the gate: do not block others

async def main():
    reviews = ["love it", "broke", "love the colour", "too small", "I love this", "bad"]
    gate = asyncio.Semaphore(2)
    labels = await asyncio.gather(*(classify(r, gate) for r in reviews))
    print(labels)
    print("some calls were repeated:", calls > len(reviews))

asyncio.run(main())
```

```text
['positive', 'negative', 'positive', 'negative', 'positive', 'negative']
some calls were repeated: True
```

Look at the position of the waiting time. The pause before the next try is **outside** of `async with gate`. If it were inside, a waiting task would occupy a place that others could use.

## Async, threads or processes?

| Situation | Use |
| --- | --- |
| Many network calls, and async libraries exist | `asyncio` |
| Network calls with a blocking library | Threads (`ThreadPoolExecutor`, `asyncio.to_thread`) |
| Heavy calculation in Python | Processes (`ProcessPoolExecutor`) |
| Heavy calculation in NumPy or PyTorch | They already use several cores or a GPU |
| A small script with three calls | Nothing. Keep it simple |

Async has a price. It spreads through your code, because a function that awaits must itself be async. Do not begin with it until waiting really is the problem.

## In the interview: how it sounds

**Interviewer:** "Your chatbot becomes slow when ten people use it at once, although the processor is almost idle. What do you suspect?"

**You:** "Something blocks the event loop. An idle processor means that we are waiting, and if everybody waits together, one request is holding up the others. I would look for a blocking call inside an `async def`: `requests`, a synchronous database driver, or `time.sleep`."

**Interviewer:** "How do you find it?"

**You:** "Asyncio's debug mode logs each step that holds the loop for longer than 100 milliseconds. With the name in hand, I replace the library or move the call to a thread."

## A real use

A RAG endpoint has to rewrite the question, search in two systems, rerank and generate. The keyword search and the vector search do not depend on each other, so `gather` runs both, and the user waits for the slower one and not for the sum. An evaluation of 500 test questions with 10 at a time takes minutes in place of an hour. And an agent that wants three independent tool results can fetch them together.

Add up the waiting times in your own project before you change anything. If three steps take 0.3, 0.4 and 2 seconds, and the long one needs the results of the other two, then running the first two together saves only 0.3 seconds. The rest must be won elsewhere, for example with streaming or a faster model.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Forgetting `await` | You get a coroutine object and a warning, not a result |
| `await` in a loop, one after the other | `gather` or a `TaskGroup` |
| Blocking calls in `async def` | An async library or `to_thread` |
| No limit | A semaphore |
| Catching `CancelledError` and going on | Tidy up and raise it again |

## Exercises

1. Two calls take 1 s and 3 s. How long do they take one after the other, and with `gather`?
2. Write `first_answer(coros)` that returns the fastest result and cancels the others.
3. Why does this not save time: `for r in reviews: labels.append(await classify(r, gate))`?

<details><summary>Solution to exercise 1</summary>

4 seconds one after the other. With `gather` 3 seconds, because the longest decides.
</details>

<details><summary>Solution to exercise 2</summary>

```python
import asyncio

async def first_answer(coros):
    tasks = [asyncio.create_task(c) for c in coros]
    done, pending = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
    for t in pending:
        t.cancel()
    return done.pop().result()

async def server(name, seconds):
    await asyncio.sleep(seconds)
    return name

async def main():
    print(await first_answer([server("slow", 0.2), server("fast", 0.01)]))

asyncio.run(main())
```

This is called hedging: you ask two servers and take the quicker one. It costs twice as much, so use it only for the slowest few percent.
</details>

<details><summary>Solution to exercise 3</summary>

Each `await` waits for its result before the next call is started. There is never more than one call on its way. Create all of them first, and wait afterwards.
</details>

```questions
[B] What is the difference between concurrency and parallelism?
Concurrency means dealing with several things by switching between them. Parallelism means doing several things at the same moment, on several cores.
[B] What does await do?
It pauses the current function until the result is ready and lets the event loop run other tasks meanwhile.
[B] For which kind of work is asyncio useful?
For work that mostly waits, such as network calls and databases. It does not speed up calculations.
[I] What happens if you call a blocking function in a coroutine?
The event loop stops until it returns, so all other tasks wait. Use an async library or asyncio.to_thread.
[I] How do you limit the number of simultaneous calls?
With asyncio.Semaphore(n) around the call, or with a fixed number of workers that take jobs from a queue.
[I] What does return_exceptions=True do in gather?
Exceptions are returned as results in their positions, so one failure does not lose the others.
[A] What is structured concurrency?
Tasks live inside a block, such as asyncio.TaskGroup, which does not end before all of them have ended. If one fails, the others are cancelled and the errors are collected. No task can be forgotten in the background.
[A] How do you apply backpressure in an async pipeline?
Put a queue with a maximum size between the steps. A fast producer then waits at put() when the queue is full, so memory stays bounded. Combine it with a fixed number of workers, limits per external service, and a plan for shutting down: stop taking new work, finish the queue, cancel after a deadline.
```

```quiz
[
  {"q": "Ten calls of 2 seconds each run with a semaphore of 5. How long does it take?", "options": ["About 2 s", "About 4 s", "About 20 s"], "answer": 1, "why": "Two rounds of five."},
  {"q": "What is result after result = ask(\"A\", 1) without await?", "options": ["The answer", "A coroutine object", "None"], "answer": 1, "why": "The function has not even started to run."},
  {"q": "Which task profits from asyncio?", "options": ["Resizing 1,000 images", "Calling an API 1,000 times", "Sorting a list"], "answer": 1, "why": "It is mostly waiting."}
]
```
