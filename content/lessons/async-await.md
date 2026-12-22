`async` and `await` let one Python thread juggle many tasks that spend most of their time **waiting**: web requests, database queries, timers. While one task waits, the event loop runs another. It does not make number-crunching faster; it makes waiting overlap.

> These examples run in the Code Lab, but they cannot be debugged step by step there. On your own computer, use Python 3.11 or later.

## Concurrency vs parallelism

| | Meaning | Python tool |
| --- | --- | --- |
| Concurrency | Many tasks in progress, taking turns | `asyncio` (I/O waits), `threading` |
| Parallelism | Many tasks running at the same instant on several cores | `multiprocessing`, `concurrent.futures.ProcessPoolExecutor` |

The **GIL** (global interpreter lock) lets only one thread run Python bytecode at a time in standard CPython, so threads help with waiting but not with CPU-heavy work. Python 3.13 added an experimental build without the GIL.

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

## Common mistakes

- Calling a coroutine without `await`: it never runs, and Python warns "coroutine was never awaited".
- Using `time.sleep` inside `async def`, which blocks every task.
- Expecting `asyncio` to speed up CPU-bound work. Use processes for that.

## Practice

1. Simulate downloading 10 pages that each take a random 0.1–1.0 seconds, concurrently, and print the total time.
2. Add a timeout so any page slower than 0.5 seconds is skipped.
3. Limit the downloads to 3 at a time with a semaphore.

## Interview questions

<details><summary>What is the GIL?</summary>

The global interpreter lock in CPython allows only one thread to execute Python bytecode at a time. It makes the interpreter simpler and single-threaded code fast, but limits CPU-bound threading. I/O-bound threads and asyncio still benefit because waiting releases the lock.
</details>

<details><summary>asyncio, threads or processes?</summary>

asyncio for many I/O-bound tasks with async libraries; threads for I/O-bound work with blocking libraries; processes for CPU-bound work that must use several cores.
</details>

```quiz
[
  {"q": "What does calling an async def function return?", "options": ["Its result", "A coroutine object", "A thread"], "answer": 1, "why": "It runs only when awaited or scheduled."},
  {"q": "Three coroutines each await asyncio.sleep(1) under gather. Total time?", "options": ["About 1 second", "About 3 seconds", "Instant"], "answer": 0, "why": "The waits overlap."},
  {"q": "Which tool speeds up CPU-heavy work across cores?", "options": ["asyncio", "threading", "multiprocessing"], "answer": 2, "why": "Separate processes avoid the GIL."}
]
```
