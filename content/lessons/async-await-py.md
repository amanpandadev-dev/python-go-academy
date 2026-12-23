`async` and `await` let one Python thread juggle many tasks that spend most of their time **waiting**: web requests, database queries, timers. While one task waits, the event loop runs another. It does not make number-crunching faster; it makes waiting overlap.

> These examples run in the Code Lab, but they cannot be debugged step by step there. On your own computer, use Python 3.11 or later.

## The problem it solves

Your program asks ten websites, and each needs one second to answer. One after the other, that is ten seconds. And what does the computer do during this time? Nothing. It waits. With `asyncio`, it asks all ten at once, and is finished after about one second.

**An analogy.** You cook rice, boil eggs and make tea. Nobody stands next to the rice for twenty minutes, and only *then* puts on the eggs. You put on the rice, set the eggs on the stove, and pour the tea in the meantime. *One* cook, three dishes, one kitchen. The trick is not to work faster, but to do something else while you wait.

It only helps with *waiting*, though. If you have to chop ten kilos of onions, a clever order does not save you anything. For that, you need more cooks: processes.

## Concurrency vs parallelism

| | Meaning | Python tool |
| --- | --- | --- |
| Concurrency | Many tasks in progress, taking turns | `asyncio` (I/O waits), `threading` |
| Parallelism | Many tasks running at the same instant on several cores | `multiprocessing`, `concurrent.futures.ProcessPoolExecutor` |

The **GIL** (global interpreter lock) lets only one thread run Python bytecode at a time in standard CPython, so threads help with waiting but not with CPU-heavy work. Since Python 3.14, there is an officially supported build without the GIL, which you have to install separately.

## Coroutines and the event loop

`async def` defines a **coroutine**. Calling it does not run it; `await` runs it and waits for its result. `asyncio.run` starts the event loop.

```python
import asyncio
import time

async def fetch(name, seconds):
    print(f"start {name}")
    await asyncio.sleep(seconds)        # a non-blocking wait: other tasks run meanwhile
    print(f"done {name}")
    return f"{name} data"

async def main():
    start = time.perf_counter()
    results = await asyncio.gather(     # run all three concurrently
        fetch("users", 1.0),
        fetch("orders", 1.0),
        fetch("prices", 1.0),
    )
    print(results, f"in {time.perf_counter() - start:.1f}s")   # about 1s, not 3s

asyncio.run(main())
```

## Tasks, timeouts and limits

```python
import asyncio

async def job(n):
    await asyncio.sleep(0.1 * n)
    return n * n

async def slow():
    await asyncio.sleep(5)

async def main():
    task = asyncio.create_task(job(3))          # starts running in the background
    print("task started, doing other work")
    print("result:", await task)

    try:
        await asyncio.wait_for(slow(), timeout=0.5)
    except TimeoutError:
        print("gave up after 0.5s")

    sem = asyncio.Semaphore(2)                  # at most 2 jobs at once
    async def limited(n):
        async with sem:
            return await job(n)
    print(await asyncio.gather(*(limited(n) for n in range(5))))

asyncio.run(main())
```

Python 3.11+ also offers `asyncio.TaskGroup`, which cancels the other tasks if one fails:

```python
import asyncio

async def work(n):
    await asyncio.sleep(0.1)
    return n * 10

async def main():
    async with asyncio.TaskGroup() as tg:
        tasks = [tg.create_task(work(n)) for n in range(3)]
    print([t.result() for t in tasks])

asyncio.run(main())
```

## Blocking code in async programs

A normal blocking call such as `time.sleep(1)` or `requests.get(...)` freezes the whole event loop. Use async libraries (`asyncio.sleep`, `httpx`, `aiohttp`), or push blocking work to a thread with `await asyncio.to_thread(func, args)`.

## Watch the changes

```python
import asyncio

async def cook(dish, minutes):
    print("start ", dish)
    await asyncio.sleep(minutes / 100)      # here the cook goes to something else
    print("ready ", dish)
    return dish

async def main():
    meal = await asyncio.gather(cook("rice", 6), cook("eggs", 4), cook("tea", 2))
    print(meal)

asyncio.run(main())
```

```text
start  rice
start  eggs
start  tea
ready  tea
ready  eggs
ready  rice
['rice', 'eggs', 'tea']
```

They start in the order in which you listed them, and finish when they are ready. The results still come back in the *original* order. `await` marks the only places where the change can happen. Between two `await`, nobody interrupts your code. That makes async programs easier to understand than programs with threads.

## One after the other by accident

This looks parallel, but it is not. It is the most common mistake of all:

```python
import asyncio, time

async def fetch(x):
    await asyncio.sleep(0.05)
    return x * 2

async def main():
    t = time.perf_counter()
    a = [await fetch(x) for x in range(4)]              # waits for each one
    slow = time.perf_counter() - t

    t = time.perf_counter()
    b = await asyncio.gather(*(fetch(x) for x in range(4)))
    fast = time.perf_counter() - t
    print(a == b, "| gather is more than twice as fast:", slow > 2 * fast)

asyncio.run(main())
```

```text
True | gather is more than twice as fast: True
```

`await fetch(x)` means "start *and* wait until it is finished". If you want to start several, collect them first, and wait for all of them together.

## When one of them fails

```python
import asyncio

async def load(x):
    await asyncio.sleep(0.01 * x)
    if x == 2:
        raise ValueError("page 2 is broken")
    return f"page {x}"

async def main():
    results = await asyncio.gather(*(load(x) for x in range(1, 4)), return_exceptions=True)
    for r in results:
        print("failed:" if isinstance(r, Exception) else "ok:    ", r)

    try:
        async with asyncio.TaskGroup() as tg:
            for x in range(1, 4):
                tg.create_task(load(x))
    except* ValueError as group:
        print("the group stopped:", group.exceptions)

asyncio.run(main())
```

```text
ok:     page 1
failed: page 2 is broken
ok:     page 3
the group stopped: (ValueError('page 2 is broken'),)
```

Decide what you want. With `return_exceptions=True`, you get everything that worked, together with the errors. That fits for 500 web pages. With a `TaskGroup`, one error stops all the others. That fits if you need *all* the results anyway.

## One bad apple stops everything

There is only one cook. If he stares at a pot without `await`, the whole kitchen stands still:

```python
import asyncio, time

async def heartbeat(beats):
    while True:
        beats.append(1)
        await asyncio.sleep(0.01)

async def measure(work):
    beats = []
    task = asyncio.create_task(heartbeat(beats))
    await asyncio.sleep(0)
    await work()
    task.cancel()
    return len(beats)

async def blocking():
    time.sleep(0.1)                         # nobody else can do anything

async def friendly():
    await asyncio.sleep(0.1)

async def main():
    print("beats while blocking:", await measure(blocking))
    print("more than 3 beats while waiting properly:", await measure(friendly) > 3)

asyncio.run(main())
```

```text
beats while blocking: 1
more than 3 beats while waiting properly: True
```

In a web server, this means: one request with `time.sleep`, `requests.get` or a long calculation stops *all* other users. Use async libraries (`httpx`), or move the call to a thread with `await asyncio.to_thread(...)`.

## A queue with several workers

For thousands of tasks, you do not want to create thousands of tasks at once. A few workers take the next job from a queue:

```python
import asyncio

async def worker(jobs, out):
    while True:
        n = await jobs.get()
        await asyncio.sleep(0.001)
        out.append(n * n)
        jobs.task_done()

async def main():
    jobs, out = asyncio.Queue(maxsize=5), []
    workers = [asyncio.create_task(worker(jobs, out)) for _ in range(3)]
    for n in range(20):
        await jobs.put(n)                   # waits when the queue is full
    await jobs.join()                       # until everything is done
    for w in workers:
        w.cancel()
    print(len(out), sum(out))

asyncio.run(main())
```

```text
20 2470
```

## Real-world use: many calls to a model

Suppose you want to classify 1,000 customer mails. A semaphore limits how many calls run at the same time, so that you do not exceed the limit of the provider, and a time limit protects you from calls that hang:

```python
import asyncio

async def ask(text):                         # stands for a real call
    await asyncio.sleep(0.5 if "slow" in text else 0.005)
    return "complaint" if "broken" in text else "question"

async def classify(texts, limit=5, timeout=0.1):
    gate = asyncio.Semaphore(limit)
    async def one(text):
        async with gate:
            try:
                async with asyncio.timeout(timeout):
                    return await ask(text)
            except TimeoutError:
                return None                  # collect it and try again later
    return await asyncio.gather(*(one(t) for t in texts))

mails = ["it is broken", "how much is it?", "slow one", "where is my parcel?"]
print(asyncio.run(classify(mails)))
```

```text
['complaint', 'question', None, 'question']
```

The time limit is *inside* the gate. If it were outside, the waiting time in front of the gate would count too, and the last mails would fail although nothing was wrong with them.

## Common mistakes

- Calling a coroutine without `await`: it never runs, and Python warns "coroutine was never awaited".
- Using `time.sleep` inside `async def`, which blocks every task.
- Expecting `asyncio` to speed up CPU-bound work. Use processes for that.

## Exercises

1. Simulate downloading 10 pages that each take a random 0.1–1.0 seconds, concurrently, and print the total time.
2. Add a timeout so any page slower than 0.5 seconds is skipped.
3. Limit the downloads to 3 at a time with a semaphore.

<details><summary>Solution to exercise 1</summary>

```python
import asyncio, random, time

async def download(i):
    await asyncio.sleep(random.uniform(0.01, 0.1))      # shortened for the example
    return i

async def main():
    start = time.perf_counter()
    pages = await asyncio.gather(*(download(i) for i in range(10)))
    print(pages, "in less than 0.3 s:", time.perf_counter() - start < 0.3)

asyncio.run(main())
```

```text
[0, 1, 2, 3, 4, 5, 6, 7, 8, 9] in less than 0.3 s: True
```

It takes only as long as the slowest page, not as long as all of them together.

</details>

<details><summary>Solution to exercise 2</summary>

```python
import asyncio

async def download(i):
    await asyncio.sleep(0.2 if i % 4 == 0 else 0.01)
    return i

async def safe(i):
    try:
        return await asyncio.wait_for(download(i), timeout=0.05)
    except TimeoutError:
        return None

async def main():
    results = await asyncio.gather(*(safe(i) for i in range(10)))
    print([r for r in results if r is not None])

asyncio.run(main())
```

```text
[1, 2, 3, 5, 6, 7, 9]
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
import asyncio

running = most = 0

async def download(i, gate):
    global running, most
    async with gate:
        running += 1
        most = max(most, running)
        await asyncio.sleep(0.005)
        running -= 1

async def main():
    gate = asyncio.Semaphore(3)
    await asyncio.gather(*(download(i, gate) for i in range(10)))
    print("at most", most, "at the same time")

asyncio.run(main())
```

```text
at most 3 at the same time
```

No lock is needed for the counters, because there is no `await` between reading and writing.

</details>

```questions
[B] What does async def create?
A coroutine function. Calling it only creates a coroutine, which runs when it is awaited or started as a task.
[B] What does await do?
It waits for a result, and lets other tasks run in the meantime.
[B] For which kind of work does asyncio help?
For work that mostly waits: network, databases, files over the network. Not for heavy calculations.
[I] What is the difference between await f() and asyncio.create_task(f())?
`await f()` runs it and waits for the end. `create_task` starts it in the background, and the current code continues.
[I] What happens if you call time.sleep in a coroutine?
The whole event loop stands still, and no other task makes any progress. Use `await asyncio.sleep`.
[I] What does a semaphore do?
It limits how many tasks may be in a certain section at the same time, for example to respect the limit of a service.
[I] What is the GIL?
The global interpreter lock in CPython allows only one thread to execute Python bytecode at a time. It makes the interpreter simpler and single-threaded code fast, but limits CPU-bound threading. I/O-bound threads and asyncio still benefit because waiting releases the lock.
[I] asyncio, threads or processes?
asyncio for many I/O-bound tasks with async libraries; threads for I/O-bound work with blocking libraries; processes for CPU-bound work that must use several cores.
[A] Why should you keep a reference to a task from create_task?
The event loop holds tasks only weakly. A task that nobody refers to can be removed before it is finished. A `TaskGroup` avoids this problem.
```

```quiz
[
  {"q": "What does calling an async def function return?", "options": ["Its result", "A coroutine object", "A thread"], "answer": 1, "why": "It runs only when awaited or scheduled."},
  {"q": "Three coroutines each await asyncio.sleep(1) under gather. Total time?", "options": ["About 1 second", "About 3 seconds", "Instant"], "answer": 0, "why": "The waits overlap."},
  {"q": "Which tool speeds up CPU-heavy work across cores?", "options": ["asyncio", "threading", "multiprocessing"], "answer": 2, "why": "Separate processes avoid the GIL."}
]
```
