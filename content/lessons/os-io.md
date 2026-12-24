In the year 1999, an engineer asked a famous question: how can one server handle **ten thousand** customers at the same time? The usual way, one thread per customer, broke down long before that. Today, one small machine with nginx or Node.js or Go does it without sweating.

What changed was not the processor. It was the way of **waiting**. This lesson explains file descriptors, blocking, and the trick called `epoll`, which is behind `asyncio`, Node.js, nginx, Redis, and Go's network code.

> **In one sentence:** "Most server work is waiting, so one thread can serve thousands of connections if it never waits for a single one, but asks the operating system which of them are ready."

## See the waiting

Six requests. Each needs a bit of work, then waits for the database, then a bit of work again. Choose the three ways, one after the other. Then move the slider to the right.

```visual
waiting
```

Two facts to keep: the event loop is as fast as many threads, with one thread. And it helps only against **waiting**, not against work.

## The problem it solves

A web server asks a database and gets the answer after 90 milliseconds. In this time, a processor core could execute hundreds of millions of instructions. If the thread simply stands there, it is like a cook who puts water on the stove and looks at it until it boils.

**An analogy.** A restaurant with one waiter per table needs a hundred waiters, and nearly all of them stand around while the guests read the menu. A normal restaurant has a few waiters. They take an order, bring it to the kitchen, and go to the next table. When the kitchen rings the bell, whoever is free brings the food. The bell is `epoll`.

## File descriptors: everything is a file

When a program opens a file, the operating system gives it a small number, the **file descriptor**. The number is the index in a table of open things that the kernel keeps for each process. In Unix systems, nearly everything has one: files, network connections, pipes, the keyboard.

```python
# env: local
import os, socket

r, w = os.pipe()                                      # two ends of a pipe
f = open("/dev/null")
s = socket.socket()
print("numbers:", all(isinstance(x, int) for x in (r, w, f.fileno(), s.fileno())), "| 0, 1, 2 are always input, output, errors")
os.write(w, b"tea")                                   # the same call works for pipes, files and sockets
print(os.read(r, 100))
f.close(); s.close(); os.close(r); os.close(w)
```

```text
numbers: True | 0, 1, 2 are always input, output, errors
b'tea'
```

The table has a limit, often 1,024 per process. A program that forgets to close connections runs into the error **"Too many open files"**. If you hear this in an interview, say two things: raise the limit if the service really has many customers, but first look for the leak.

## Blocking and non-blocking

Reading from a connection where nothing has arrived yet:

- **Blocking** (the default): the thread sleeps until data comes. Simple, but this thread can do nothing else.
- **Non-blocking:** the call returns at once and says "nothing there yet". The thread can do something else, but it must ask again. Asking 10,000 connections in a circle all the time is a waste, too.

So we need a third thing: "Wake me when *any* of these is ready."

## select, poll, epoll

| Call | How it works | With 10,000 connections |
| --- | --- | --- |
| `select`, `poll` | You hand over the whole list each time, and the kernel looks through all of it | Slow: work for each connection, each time |
| `epoll` (Linux), `kqueue` (macOS) | You register each connection once. The kernel keeps a list of those that are ready | Fast: work only for those that have news |

`epoll_wait` returns only the ready ones. If 10,000 are connected and 5 have sent something, you get 5.

This is an entire server with one thread that serves many customers at the same time. Python's `selectors` module uses `epoll` on Linux and `kqueue` on a Mac:

```python
# env: local
import selectors, socket, threading

sel = selectors.DefaultSelector()
listener = socket.create_server(("127.0.0.1", 0), backlog=200)
listener.setblocking(False)
sel.register(listener, selectors.EVENT_READ)

def serve(answers):
    while answers:
        for key, _ in sel.select():                   # sleeps until something is ready
            if key.fileobj is listener:
                conn, _ = listener.accept()           # a new customer
                conn.setblocking(False)
                sel.register(conn, selectors.EVENT_READ)
            else:
                data = key.fileobj.recv(1024)         # does not wait: it IS ready
                if data:
                    key.fileobj.sendall(data.upper()); answers -= 1
                else:
                    sel.unregister(key.fileobj); key.fileobj.close()

server = threading.Thread(target=serve, args=(200,)); server.start()
customers = [socket.create_connection(listener.getsockname()) for _ in range(200)]   # all connected at once
for i, c in reversed(list(enumerate(customers))):     # the last one speaks first
    c.sendall(f"tea {i}".encode())
replies = [c.recv(1024).decode() for c in customers]
server.join()
print(replies[0], "|", replies[199], "|", len(set(replies)), "different answers from one thread")
for c in customers: c.close()
```

```text
TEA 0 | TEA 199 | 200 different answers from one thread
```

Follow the loop: `sel.select()` is the only place where the thread sleeps. Everything after it is short and never waits. This loop is the **event loop**. You have just built the heart of Node.js.

## asyncio: the same loop with nicer words

```python
import asyncio, time

async def request(n):
    await asyncio.sleep(0.09)                         # stands for the database: "continue here when it is ready"
    return n * n

async def main():
    start = time.perf_counter()
    results = await asyncio.gather(*(request(n) for n in range(1000)))
    seconds = time.perf_counter() - start
    print(sum(results), "| 1000 waits of 90 ms, all together in less than 2 s:", seconds < 2)

asyncio.run(main())
```

```text
332833500 | 1000 waits of 90 ms, all together in less than 2 s: True
```

`await` means: "I must wait here. Loop, take somebody else, and come back to me later."

**The one big rule: never block the loop.** One `time.sleep(5)`, one slow calculation, or one library that is not made for `asyncio`, and *all* customers stand still for that time. This program shows it:

```python
import asyncio, time

async def heartbeat(beats):
    for _ in range(5):
        beats.append(time.perf_counter())
        await asyncio.sleep(0.01)

async def rude():
    await asyncio.sleep(0.015)
    time.sleep(0.2)                                   # blocks everybody

async def polite():
    await asyncio.sleep(0.015)
    await asyncio.sleep(0.2)

async def longest_gap(other):
    beats = []
    await asyncio.gather(heartbeat(beats), other())
    return max(b - a for a, b in zip(beats, beats[1:]))

async def main():
    print("rude:   a gap of more than 150 ms:", await longest_gap(rude) > 0.15)
    print("polite: a gap of more than 150 ms:", await longest_gap(polite) > 0.15)

asyncio.run(main())
```

```text
rude:   a gap of more than 150 ms: True
polite: a gap of more than 150 ms: False
```

For heavy work, use a process pool or a thread: `await asyncio.to_thread(function)`.

## How Go does it

In Go you write simple, blocking code with one goroutine per customer. Behind the scenes, the runtime parks the goroutine and registers the connection with `epoll`. So you get the simple style *and* the efficiency.

```go
package main

import (
	"bufio"
	"fmt"
	"net"
	"strings"
	"sync"
)

func main() {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		panic(err)
	}
	go func() {
		for {
			conn, err := ln.Accept()
			if err != nil {
				return
			}
			go func() { // one goroutine per customer
				defer conn.Close()
				line, _ := bufio.NewReader(conn).ReadString('\n') // looks blocking, but no thread waits
				fmt.Fprint(conn, strings.ToUpper(line))
			}()
		}
	}()
	var wg sync.WaitGroup
	var mu sync.Mutex
	good := 0
	for i := range 200 {
		wg.Go(func() {
			c, err := net.Dial("tcp", ln.Addr().String())
			if err != nil {
				return
			}
			defer c.Close()
			fmt.Fprintf(c, "tea %d\n", i)
			answer, _ := bufio.NewReader(c).ReadString('\n')
			if answer == fmt.Sprintf("TEA %d\n", i) {
				mu.Lock()
				good++
				mu.Unlock()
			}
		})
	}
	wg.Wait()
	fmt.Println(good, "correct answers")
}
```

```text
200 correct answers
```

## Which one for which work?

| Work | Good choice | Why |
| --- | --- | --- |
| Many connections, mostly waiting (API, chat, calls to models) | Event loop or goroutines | Waiting costs nearly nothing |
| A few dozen connections, old libraries | Threads | Simple, and good enough |
| Heavy calculation | Processes, or threads in Go | Only more cores help |
| Both | An event loop in front, a pool of workers behind | Each does what it is good at |

## In real work

- **AI services** are the perfect case: a call to a language model takes seconds, and your server only waits. One Python process with `asyncio` can hold hundreds of such calls.
- **Redis** handles commands in one thread with an event loop. That is why one slow command, such as `KEYS *` on a large database, stops everybody.
- **"FastAPI hangs under load":** very often a blocking library was called inside `async def`. Either use an async library, or write a normal `def`. FastAPI then runs it in a thread pool.

A newer way in Linux is `io_uring`: the program puts orders into a shared list, and the kernel puts the results into another. It also works for files on disk, which `epoll` does not support. It is enough to know the name and this sentence.

## In the interview: how it sounds

**Interviewer:** "How can Node.js handle thousands of connections with one thread?"

**You:** "Because the connections mostly wait. The thread never waits for a single one. It registers all sockets with the operating system, through `epoll` on Linux, and sleeps until some of them are ready. Then it runs the short piece of code for each and goes back. The limit is work, not connections: if one handler calculates for 200 milliseconds, all others wait for 200 milliseconds. For that, you use worker threads or several processes."

## Common mistakes

| Mistake | Better |
| --- | --- |
| "Async makes my code faster" | It makes *waiting* cheap. Calculation takes just as long |
| `time.sleep` or `requests.get` inside `async def` | `await asyncio.sleep`, an async HTTP client, or `to_thread` |
| "epoll reads the data" | It only says who is ready. Reading is your job |
| Ten thousand threads for ten thousand customers | Memory and switches. Use a loop or goroutines |
| Forgetting to close connections | "Too many open files" after some hours |

## Task against the clock

*"Our service calls a language model (4 seconds per answer) and then formats the text (2 milliseconds). It has 8 threads and gets 20 requests per second. Users complain."* Explain the problem with numbers and suggest a solution.

```task
minutes: 10
- [2] 8 threads / 4 s = only 2 requests per second
- [2] 20 per second x 4 s = 80 requests are open at the same time
- [2] It is waiting, not work: asyncio, or many more threads
- [1] Processor: 20 x 2 ms = 40 ms per second, so one core is enough
- [1] A limit for the calls to the model, for example a semaphore
- [1] A timeout
- [1] I warned about blocking libraries in async code
```

## Exercises

1. A thread needs 1 MB of real memory in your service. How much do 10,000 connections cost with one thread each, and with 20 KB per connection in an event loop?
2. Run 100 calls with at most 10 at the same time, with `asyncio`. Prove the limit.
3. A service shows "Too many open files" after about 9 hours. Which questions do you ask?
4. Why does `epoll` not help with reading 1,000 normal files from disk?

<details><summary>Solution to exercise 1</summary>

10 GB against 200 MB. In addition, the switches between 10,000 threads cost time. The numbers per connection are assumptions. Measure your own.
</details>

<details><summary>Solution to exercise 2</summary>

```python
import asyncio

async def main():
    gate, now, most = asyncio.Semaphore(10), 0, 0

    async def call(n):
        nonlocal now, most
        async with gate:
            now += 1
            most = max(most, now)
            await asyncio.sleep(0.005)
            now -= 1
        return n

    results = await asyncio.gather(*(call(n) for n in range(100)))
    print(len(results), "answers, at most", most, "at the same time")

asyncio.run(main())
```

```text
100 answers, at most 10 at the same time
```

There is no lock around `now += 1`. In an event loop, a switch can happen only at an `await`, and there is none between reading and writing.
</details>

<details><summary>Solution to exercise 3</summary>

Does the number of open descriptors rise slowly and steadily? That is a leak, not many customers. (On Linux: `ls /proc/<pid>/fd | wc -l`.) What are they: files, connections to the database, connections to another service? (`lsof -p <pid>`.) Are they in the state CLOSE-WAIT? Then our program forgets to close, often on the path of an error. In Python, use `with`, and one shared HTTP client instead of a new one for each request.
</details>

<details><summary>Solution to exercise 4</summary>

For the kernel, a normal file is *always* ready, so `epoll` refuses it or says "ready" at once. The reading then blocks while the disk works. So event loops use a small pool of threads for files, or `io_uring` on newer Linux systems.
</details>

## Read the source

[The manual page of `epoll`](https://man7.org/linux/man-pages/man7/epoll.7.html), [Python's `selectors`](https://docs.python.org/3/library/selectors.html), and the essay that started it all, [The C10K problem](http://www.kegel.com/c10k.html).

```questions
[B] What is a file descriptor?
A small number that stands for an open file, connection or pipe of a process. The kernel keeps the table behind it. 0, 1 and 2 are input, output and errors.
[B] What is the difference between blocking and non-blocking reading?
Blocking: the thread sleeps until data is there. Non-blocking: the call returns at once, with data or with "nothing yet".
[B] What does an event loop do?
It waits for news from many connections at once, runs the short piece of code for each that is ready, and waits again. One thread serves many connections.
[I] Why is epoll faster than select with many connections?
With select, the whole list is handed over and searched each time. With epoll, each connection is registered once, and the kernel returns only those that are ready.
[I] When does asyncio not help?
When the work is calculation. The event loop has one thread, so a long calculation stops everybody. Use processes or a thread pool for that.
[I] What does "never block the event loop" mean?
No handler may wait or calculate for a long time without giving control back, because in this time no other connection is served. Typical sins are time.sleep, blocking HTTP or database libraries, and large JSON files.
[I] What causes "Too many open files"?
The limit of descriptors per process was reached. Either there are really many connections and the limit is too low, or the program does not close what it opens.
[A] How does Go combine blocking code with epoll?
A goroutine that reads from a connection without data is parked by the runtime, and the connection is registered with the network poller, which uses epoll. The thread takes another goroutine. When data arrives, the goroutine becomes ready again.
[A] What is the difference between level-triggered and edge-triggered epoll?
Level-triggered reports a connection as long as there is something to read. Edge-triggered reports only the change, so you must read until nothing is left, otherwise the rest stays unnoticed. It saves calls and is easier to get wrong.
[A] Why can a single slow command stop Redis for all clients?
Redis executes commands one after the other in one thread. A command that goes through millions of keys keeps this thread busy, and all others wait. Use SCAN in small steps instead of KEYS.
```

```quiz
[
  {"q": "What does epoll_wait return?", "options": ["The data of all connections", "The connections that are ready", "The next free thread"], "answer": 1, "why": "It only says who has news. Reading comes afterwards."},
  {"q": "A handler in an asyncio server calculates for 300 ms. What do the other customers notice?", "options": ["Nothing, asyncio uses other cores", "They wait up to 300 ms", "They get an error"], "answer": 1, "why": "One thread runs the loop. While it calculates, nobody else is served."},
  {"q": "50 requests per second, each waits 2 seconds. How many are open at the same time?", "options": ["25", "50", "100"], "answer": 2, "why": "Requests per second x seconds = 100."}
]
```
