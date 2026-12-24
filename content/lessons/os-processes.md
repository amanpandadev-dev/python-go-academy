Your browser has ten tabs open. One of them crashes, and the other nine go on. Your code editor checks your spelling *while* you type. Both work because of two ideas that every operating system has: **processes** and **threads**.

"What is the difference between a process and a thread?" is asked in nearly every basics round. Most candidates say "a thread is a lightweight process" and stop. After this lesson, you can say what is shared, what is not, and which one you would choose.

> **In one sentence:** "A process is a running program with its own memory; threads are workers inside one process that share this memory."

## Try it

Add 1 in a thread. Then start a second thread, and then a second process. Watch who sees the new value.

```visual
threads
```

## The problem it solves

A computer runs hundreds of programs with only a few processor cores. Two questions follow:

1. How do we stop a broken program from destroying the others? **Processes**: each gets its own memory, and the operating system guards the border.
2. How can one program do several things at once, on the same data? **Threads**: several workers inside one process.

**An analogy.** A process is a flat with its own kitchen and its own lock on the door. Threads are the people who live in the flat. They share the kitchen, so they can work together without calling each other. But if one leaves the stove on, all of them have a problem. The neighbours in the next flat do not even notice.

## What is inside

| | Each process has its own | Each thread has its own |
| --- | --- | --- |
| Code and global data | yes | shared |
| Heap (objects, lists) | yes | shared |
| Open files and connections | yes | shared |
| Stack (local variables, calls) | – | yes |
| Position in the code, registers | – | yes |

Learn this table. It answers half of all follow-up questions. A thread needs its own stack because it is in the middle of *its own* function calls.

## Processes do not share memory

```python
# env: local
import multiprocessing, threading

counter = [0]

def add():
    counter[0] += 1
    print("  inside the worker:", counter[0])

if __name__ == "__main__":
    multiprocessing.set_start_method("fork")          # Linux and macOS: start with a copy
    print("process:"); p = multiprocessing.Process(target=add); p.start(); p.join()
    print("  afterwards in the main program:", counter[0])
    print("thread:"); t = threading.Thread(target=add); t.start(); t.join()
    print("  afterwards in the main program:", counter[0])
```

```text
process:
  inside the worker: 1
  afterwards in the main program: 0
thread:
  inside the worker: 1
  afterwards in the main program: 1
```

Line by line:

- `counter` is a list, so both workers change the same kind of object.
- The new **process** changes its own copy. The main program still has 0.
- The **thread** changes the shared list. The main program sees 1.
- `join()` means "wait until it has finished".

(With `fork`, the copy is not made at once. Both processes use the same pages until one of them writes. This is called **copy-on-write**. Newer Python versions start processes in other ways by default, so the line that chooses `fork` is there on purpose.)

If processes want to exchange data, they need a channel: a pipe, a queue, a socket, or a piece of memory that both have asked for. This is **inter-process communication**, IPC.

## The life of a process

```tree
new --> ready --> running --> finished
          ^          |  \
          |          |   \  asks for a file or the network
          |  time    |    v
          +--is up---+  waiting
          ^               |
          +---data is here+
```

- **Ready:** could run, but another one has the core.
- **Running:** has the core now.
- **Waiting:** needs something from outside. It uses *no* processor time.

Interviewers ask: "Can a process go from waiting directly to running?" No. It becomes ready first, and the scheduler decides.

Two special words from Linux: a **zombie** has finished, but its parent has not asked for the result yet, so an entry stays in the table. An **orphan** has lost its parent and is adopted by another process, usually number 1.

## The price of a switch

When a core changes from one thread to another, the operating system stores the registers of the first and loads those of the second. This is a **context switch**. It costs around a microsecond, and afterwards the caches of the processor hold the wrong data, so the new thread starts slowly. Between two *processes*, the memory map changes as well, which costs more.

One switch is nothing. A million per second is a problem. That is why "just start 10,000 threads" is a bad answer.

## How much does starting cost?

```python
# env: local
import multiprocessing, threading, time

def nothing(): pass

def seconds(kind, n=200):
    start = time.perf_counter()
    for _ in range(n):
        w = kind(target=nothing); w.start(); w.join()
    return (time.perf_counter() - start) / n

if __name__ == "__main__":
    multiprocessing.set_start_method("fork")
    t, p = seconds(threading.Thread), seconds(multiprocessing.Process)
    print("a thread is cheaper than a process:", t < p)
    print("by a factor of at least five:", p / t > 5)
```

```text
a thread is cheaper than a process: True
by a factor of at least five: True
```

The exact numbers depend on your computer, so the program prints only the comparison. Add `print(t, p)` to see yours. The lesson: threads are cheap, but not free. So real programs keep a **pool** of workers and use them again.

```python
# env: local
from concurrent.futures import ThreadPoolExecutor
import threading, time

def work(n):
    time.sleep(0.01)                                  # stands for a call to a database
    return n * n, threading.current_thread().name

with ThreadPoolExecutor(max_workers=3) as pool:
    results = list(pool.map(work, range(9)))
print([square for square, _ in results])
print(len({name for _, name in results}), "threads did 9 jobs")
```

```text
[0, 1, 4, 9, 16, 25, 36, 49, 64]
3 threads did 9 jobs
```

## Python and the GIL

Python has a special rule, and AI and backend interviews love it. In the usual version of Python, only **one thread at a time** may run Python code. The lock that ensures this is called the **GIL**, the global interpreter lock.

| Your work | What helps in Python | Why |
| --- | --- | --- |
| Mostly waiting: network, files, databases | Threads or `asyncio` | A waiting thread gives the GIL away |
| Mostly calculating in Python code | Several processes | Each process has its own GIL |
| Calculating in NumPy or PyTorch | Often threads are fine | These libraries release the GIL while they calculate |

Two additions that show you are up to date. First, there is an official build of Python without the GIL, "free-threaded", supported since version 3.14, but it is not the default. Second, the GIL does **not** make your code safe: `x += 1` is several steps, and a switch can happen in between. The lesson about locks shows it.

## The same idea in Go

Go has **goroutines**. They look like threads, but the Go program manages them itself and spreads many of them over a few real threads. Each starts with a stack of about 2 KB, so 100,000 are possible.

```go
package main

import (
	"fmt"
	"sync"
	"time"
)

func main() {
	var wg sync.WaitGroup
	start := time.Now()
	for range 100_000 {
		wg.Go(func() { time.Sleep(50 * time.Millisecond) })
	}
	wg.Wait()
	fmt.Println("100000 goroutines waited 50 ms each. Less than 5 s in total:", time.Since(start) < 5*time.Second)
}
```

```text
100000 goroutines waited 50 ms each. Less than 5 s in total: true
```

One after the other, this would take 5,000 seconds.

## In real work

- **Browsers** use processes for tabs. A bad website cannot read the memory of your bank's tab, and a crash stays local.
- **PostgreSQL** starts one process per connection. That is robust, and it is the reason why 5,000 direct connections hurt and a connection pool helps.
- **Web servers in Python** often run several processes, one per core, each with threads or an event loop inside.
- **A container** is not a small virtual machine. It is a normal process with a restricted view of the system.

## In the interview: how it sounds

**Interviewer:** "You must resize 10,000 images. Threads or processes?"

**You:** "First I ask where the time goes. If the resizing happens in Python code, I use processes, one per core, because of the GIL. More processes than cores do not help, since the work is calculation, not waiting. If a C library does it and releases the GIL, threads are enough and save the copying of data. If most of the time is the *download* of the images, it is waiting, and I would use many threads or asyncio. I would measure with 100 images first."

You did not just name one. You named the *reason* that decides.

## Common mistakes

| Mistake | Better |
| --- | --- |
| "A thread is a lightweight process", and nothing else | Say what is shared and what is not |
| "Threads are always faster" | For calculations in Python they are not |
| "More threads, more speed" | For calculation: about as many as cores. For waiting: more |
| "The GIL makes Python thread-safe" | It protects the interpreter, not your data |
| Mixing up concurrent and parallel | Concurrent: several tasks in progress. Parallel: really at the same moment, on several cores |

## Task against the clock

Explain aloud: "What happens when I open a second tab in the browser and it crashes?" Then draw the memory of a process with three threads.

```task
minutes: 8
- [2] Process: own memory, protected by the operating system
- [2] Threads share heap, globals and open files
- [2] Each thread has its own stack and position
- [1] A crash in one process does not touch the other
- [1] A crash of one thread usually ends the whole process
- [1] I named the price: more memory, and communication over channels
- [1] I gave a real example besides the browser
```

## Exercises

1. Which are shared between two threads of one process: a global list, a local variable, an open file, the heap?
2. Write `best_workers(cores, wait_ms, work_ms)`: how many threads keep all cores busy, if each task waits and works for the given times?
3. A service with 8 worker processes needs 400 MB each. A colleague wants 64 processes, because "we get more traffic". What do you ask?
4. What does this print, and why? Two processes are started, each appends its name to a global list, and at the end the main program prints the list.

<details><summary>Solution to exercise 1</summary>

The global list, the open file and the heap are shared. The local variable lives on the stack of its thread and is not shared. A trap: if the local variable *points to* an object on the heap and another thread has a pointer to the same object, both see changes to the object.
</details>

<details><summary>Solution to exercise 2</summary>

```python
import math

def best_workers(cores, wait_ms, work_ms):
    return math.ceil(cores * (1 + wait_ms / work_ms))

print(best_workers(8, 0, 10))         # only calculation
print(best_workers(8, 90, 10))        # mostly waiting
```

```text
8
80
```

A thread that waits 90 of 100 milliseconds uses its core for a tenth of the time, so ten threads per core are possible. This is a starting point for measurements, not a law.
</details>

<details><summary>Solution to exercise 3</summary>

"What limits us now?" 64 processes need 25.6 GB of memory. If the processor is the limit and the machine has 8 cores, 64 processes only cause more switching. If the processes mostly wait for a database, threads or an event loop inside each process are cheaper. And does the database accept 8 times as many connections?
</details>

<details><summary>Solution to exercise 4</summary>

An empty list. Each process changed its own copy. To collect results, let the workers *return* them, for example with `ProcessPoolExecutor.map`, or use a queue for processes.
</details>

## Read the source

[The Linux manual on `clone`](https://man7.org/linux/man-pages/man2/clone.2.html) shows that Linux creates processes and threads with the same call, and only the list of shared things differs. For Python: [thread states and the GIL](https://docs.python.org/3/glossary.html#term-global-interpreter-lock).

```questions
[B] What is the difference between a process and a thread?
A process is a running program with its own memory. Threads run inside a process, share its heap, globals and open files, and have only their own stack and position in the code. Threads are cheaper to start and to switch, but one faulty thread can damage the whole process.
[B] What does a thread have for itself?
Its stack with local variables, its registers and the position in the code. Everything else belongs to the process.
[B] What is a context switch?
The core stops one thread, stores its registers, and loads those of another. It costs about a microsecond, plus the time until the processor's caches are warm again.
[B] In which states can a process be?
New, ready, running, waiting, finished. From waiting it goes to ready, never directly to running.
[I] When do you use processes and when threads in Python?
Threads or asyncio for work that waits, such as network calls. Processes for calculations in Python code, because each process has its own GIL.
[I] What is the GIL, and does it make programs thread-safe?
A lock that lets only one thread run Python code at a time in the usual build. It protects the interpreter, not your logic: `x += 1` can still lose an update. There is an official build without it since 3.13, supported since 3.14.
[I] How can two processes exchange data?
Pipes, queues, sockets, files, or shared memory. The first ones copy the data and are simple. Shared memory is fastest and needs locks.
[I] What is a zombie process?
A process that has finished, while its parent has not read the result yet. It uses no memory or time, only an entry in the process table. Thousands of them show a bug in the parent.
[A] What does fork do, and why is it fast even for large programs?
It creates a new process that looks like a copy. The memory pages are shared and marked as read-only. Only when one side writes, that page is copied: copy-on-write.
[A] Why can a Go program have 100,000 goroutines, but hardly 100,000 threads?
A goroutine starts with about 2 KB of stack, and the Go runtime switches between goroutines without asking the operating system. Threads need more memory each, and every switch goes through the kernel.
```

```quiz
[
  {"q": "Two threads of one process: which of these do they NOT share?", "options": ["The heap", "The stack", "Open files", "Global variables"], "answer": 1, "why": "Each thread is inside its own function calls, so it needs its own stack."},
  {"q": "Your Python program calculates prime numbers in pure Python. What uses all 8 cores?", "options": ["8 threads", "8 processes", "asyncio with 8 tasks"], "answer": 1, "why": "In the usual build, the GIL lets one thread at a time run Python code. Each process has its own."},
  {"q": "A process waits for the network, and the data arrives. What is its next state?", "options": ["Running", "Ready", "Finished"], "answer": 1, "why": "It becomes ready. The scheduler decides when it runs."}
]
```
