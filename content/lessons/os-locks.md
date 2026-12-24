Two people have access to the same bank account with ₹ 500. Both stand at a cash machine at the same second. Both machines read "500", both think "enough", both pay out 500. The bank has lost money, although each machine did everything right.

This mistake has a name, **race condition**, and it is one of the nastiest in programming: it appears once in ten thousand runs, never when you search for it, and always on a Friday evening. The cure is a **lock**. And locks bring their own disease, the **deadlock**. This lesson covers both.

> **In one sentence:** "A race condition is a result that depends on the order of steps in different threads; a lock lets only one thread into the critical part; and a deadlock is a circle of threads that wait for each other."

## Make the mistake yourself

`x = x + 1` looks like one step. For the processor it is three: read, add, write. You are the scheduler now. Try to get 6 instead of 7.

```visual
race
```

Then switch on the lock and try again. You will not find an order that breaks it. There are 20 possible orders without the lock, and only **2** of them give the right result. (The test program of this site tries all of them.)

## The problem it solves

Threads share memory. That is their strength, and the source of the problem. Whenever

1. several threads use the same data, and
2. at least one of them *changes* it, and
3. nothing controls the order,

the result depends on luck. The part of the code that must not be interrupted by another thread using the same data is the **critical section**.

**An analogy.** A toilet in a train has a lock. Not because people are bad, but because the room works for one person only. The lock does not make anybody faster. It makes sure that the others wait *outside*. And a good passenger does not read a book in there: keep the critical section short.

## Every possible order, in a program

A real race is hard to show, because it hides. So here is a small machine that tries *every* order of two threads:

```python
def orders(a, b):
    """All ways to mix a steps of thread A with b steps of thread B."""
    if a == b == 0: return [""]
    return ["A" + o for o in (orders(a - 1, b) if a else [])] + ["B" + o for o in (orders(a, b - 1) if b else [])]

def run(order):
    x, note, step = 5, {}, {"A": 0, "B": 0}
    for t in order:
        if step[t] == 0: note[t] = x                  # read
        if step[t] == 1: note[t] += 1                 # add
        if step[t] == 2: x = note[t]                  # write
        step[t] += 1
    return x

results = {o: run(o) for o in orders(3, 3)}
print(len(results), "orders, correct:", [o for o, x in results.items() if x == 7])
```

```text
20 orders, correct: ['AAABBB', 'BBBAAA']
```

Only the two orders in which one thread finishes before the other begins are right. This is exactly what a lock enforces.

## The cure: a lock

A lock (mutex, from "mutual exclusion") has two actions: take and give back. Whoever wants to take it while another thread has it must wait.

```python
# env: local
import threading, time

class Account:
    def __init__(self, money):
        self.money, self.lock = money, threading.Lock()

    def unsafe(self, amount):
        if self.money >= amount:
            time.sleep(0.001)                         # makes the bad luck visible
            self.money -= amount
            return True
        return False

    def safe(self, amount):
        with self.lock:                               # take; give back at the end, also after an error
            return self.unsafe(amount)

for way in ("unsafe", "safe"):
    account = Account(500)
    paid = []
    threads = [threading.Thread(target=lambda: paid.append(getattr(account, way)(500))) for _ in range(5)]
    for t in threads: t.start()
    for t in threads: t.join()
    print(f"{way:6}: paid out {paid.count(True)} times, balance {account.money}")
```

```text
unsafe: paid out 5 times, balance -2000
safe  : paid out 1 times, balance 0
```

- The mistake is between the **check** and the **action**. This pattern, *check then act*, is the most common race of all.
- `with self.lock` gives the lock back even if an exception happens. Never write `acquire()` and `release()` without `finally`.
- The lock belongs to the *data*, not to the function. Every place that touches `money` must use the same lock. One place that forgets it is enough to break everything.

In Go, the tool that finds such mistakes is part of the language: `go test -race`. Mention it in an interview.

```go
package main

import (
	"fmt"
	"sync"
)

type Account struct {
	mu    sync.Mutex // protects money
	money int
}

func (a *Account) Withdraw(amount int) bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.money < amount {
		return false
	}
	a.money -= amount
	return true
}

func main() {
	a := &Account{money: 500}
	var wg sync.WaitGroup
	results := make(chan bool, 5)
	for range 5 {
		wg.Go(func() { results <- a.Withdraw(500) })
	}
	wg.Wait()
	close(results)
	paid := 0
	for ok := range results {
		if ok {
			paid++
		}
	}
	fmt.Println("paid out", paid, "time, balance", a.money)
}
```

```text
paid out 1 time, balance 0
```

## The family of tools

| Tool | What it allows | Use it for |
| --- | --- | --- |
| Mutex | One thread | Protecting data |
| Semaphore | Up to N threads | "At most 10 calls to this service at once" |
| Read-write lock | Many readers *or* one writer | Data that is read very often and changed rarely |
| Condition variable | Wait until something is true | "Wake me when the queue is not empty" |
| Atomic operation | One small step that cannot be cut | Counters |
| Queue / channel | Hand the data over, do not share it | Often the best answer of all |

**Mutex or semaphore?** A favourite question. A mutex has an *owner*: who took it must give it back. A semaphore is a counter: one thread can take and another can give.

## Deadlock

Now two locks. Each thread needs both. Bring them to a stop:

```visual
deadlock
```

The recipe is: one step of A, one step of B, one step of A, one step of B. Each has one lock and waits for the other, for ever. The program does not crash. It is just silent.

A deadlock needs **four conditions at the same time**. Learn them with the bathroom and the hair dryer: you have the bathroom, your sister has the dryer, both want both.

| Condition | Meaning | Break it by |
| --- | --- | --- |
| Mutual exclusion | Only one can use it | Sharing or copying the data |
| Hold and wait | I keep mine while I wait for yours | Taking all at once, or none |
| No preemption | Nobody can take it away from me | A timeout: give up, release everything, try again |
| Circular wait | A waits for B, and B for A | **A fixed order for all locks** |

If one of the four is missing, there is no deadlock. In practice, the last one is used most: *everybody takes the locks in the same order*. Switch it on in the picture.

```python
# env: local
import threading

class Account:
    def __init__(self, number, money):
        self.number, self.money, self.lock = number, money, threading.Lock()

def transfer(a, b, amount):
    first, second = sorted((a, b), key=lambda account: account.number)   # the fixed order
    with first.lock, second.lock:
        if a.money >= amount:
            a.money -= amount
            b.money += amount

x, y = Account(1, 1000), Account(2, 1000)
def many(a, b):
    for _ in range(20_000): transfer(a, b, 1)

threads = [threading.Thread(target=many, args=pair) for pair in ((x, y), (y, x), (x, y), (y, x))]
for t in threads: t.start()
for t in threads: t.join(timeout=60)
print("finished:", not any(t.is_alive() for t in threads), "| sum:", x.money + y.money)
```

```text
finished: True | sum: 2000
```

Without `sorted`, a transfer from x to y and one from y to x at the same moment take the locks in opposite orders. That is the picture above, with money.

(What if somebody transfers from an account to itself? `with first.lock, second.lock` would wait for itself for ever. A real program checks this first. Exercise 3 asks for it.)

## In real work

- **Databases** have the same problem and solve it for you: PostgreSQL notices the circle after about a second and ends one of the transactions with "deadlock detected". Your program must then *repeat* it. And you should update rows in a fixed order, for example by id.
- **Several servers:** a lock in memory protects only one process. If three copies of your service run, the protection must be in the shared place: a transaction, a condition in the update (`UPDATE ... SET money = money - 500 WHERE money >= 500`), or a unique key.
- **A slow call inside a lock**, for example to a network service, is a classic. Everybody waits for the slowest server in the world. Get the data first, then take the lock.

## In the interview: how it sounds

**Interviewer:** "Your service hangs. Processor use is zero. What do you do?"

**You:** "Zero processor use and no progress sounds like a deadlock, or like waiting for something outside. I would look at what the threads are doing: a stack dump, `py-spy dump` in Python or SIGQUIT in Go. If two threads each wait for a lock that the other one holds, I look for the two places in the code that take them in different orders, and give both the same order. If all threads wait for a database connection instead, it is not a deadlock of locks, but an empty pool, maybe with a leak."

## Common mistakes

| Mistake | Better |
| --- | --- |
| "`x += 1` is one line, so it is safe" | It is read, add, write |
| Protecting only the writing | Reading must use the lock as well, or you see half-finished data |
| One lock for the whole program | Correct, but everybody waits. Lock per account, not per bank |
| Many small locks without an order | Deadlock. Write the order into a comment |
| "It ran 1,000 times without an error" | A race needs bad luck. Think, use a race detector, test under load |

## Task against the clock

*"Ticket shop: 1 seat is left, and 100 people press 'buy' at the same moment. Your service runs on 3 servers."* Explain the problem and give a solution. Then: when can a deadlock happen if somebody buys 2 seats at once?

```task
minutes: 12
- [2] I named the race: check and act are two steps
- [2] A lock in memory is not enough, because there are 3 servers
- [2] The protection is in the database: transaction with a row lock, conditional update, or a unique key
- [1] The 99 others get a clear answer, not an error page
- [2] Two seats: person A locks seat 5 then 6, person B 6 then 5. Fixed order by seat number
- [1] I said what the program does if the database ends a transaction because of a deadlock
```

## Exercises

1. Which of the four conditions does each of these break? (a) A timeout, (b) a fixed order, (c) taking all locks in one step.
2. Limit a program to 3 downloads at the same time with a semaphore, and prove that it works.
3. Make `transfer` safe for `a is b`, for negative amounts, and return whether it worked.
4. Your colleague writes: `if not file_exists("report"): create("report")`. What can happen, and what is the cure?

<details><summary>Solution to exercise 1</summary>

(a) No preemption, together with hold and wait: whoever waits too long gives everything back. (b) Circular wait. (c) Hold and wait.
</details>

<details><summary>Solution to exercise 2</summary>

```python
# env: local
import threading, time

gate, guard = threading.Semaphore(3), threading.Lock()
now = most = 0

def download(n):
    global now, most
    with gate:                                        # at most three get in
        with guard:
            now += 1
            most = max(most, now)
        time.sleep(0.01)
        with guard:
            now -= 1

threads = [threading.Thread(target=download, args=(n,)) for n in range(12)]
for t in threads: t.start()
for t in threads: t.join()
print("most at the same time:", most)
```

```text
most at the same time: 3
```

The counters are shared as well, so they need their own lock.
</details>

<details><summary>Solution to exercise 3</summary>

```python
import threading

class Account:
    def __init__(self, number, money):
        self.number, self.money, self.lock = number, money, threading.Lock()

def transfer(a, b, amount):
    if a is b or amount <= 0:
        return False                                  # checked before any lock is taken
    first, second = sorted((a, b), key=lambda account: account.number)
    with first.lock, second.lock:
        if a.money < amount:
            return False
        a.money -= amount
        b.money += amount
        return True

x, y = Account(1, 100), Account(2, 0)
print(transfer(x, x, 10), transfer(x, y, -5), transfer(x, y, 500), transfer(x, y, 40), x.money, y.money)
```

```text
False False False True 60 40
```
</details>

<details><summary>Solution to exercise 4</summary>

Check then act again: two programs both see "does not exist", and both create it. One overwrites the other. The cure is one step that cannot be cut: "create only if it does not exist", in Python `open("report", "x")`. The operating system guarantees that only one of them wins. The other gets an error and knows it.
</details>

```questions
[B] What is a race condition?
A result that depends on the order in which threads happen to run. It needs shared data, at least one writer, and no control of the order.
[B] What is a critical section?
The part of the code that uses shared data and must be executed by only one thread at a time.
[B] What are the four conditions for a deadlock?
Mutual exclusion, hold and wait, no preemption, and circular wait. All four must be true, so breaking one of them prevents it.
[B] What is the difference between a mutex and a semaphore?
A mutex lets one thread in and has an owner who must give it back. A semaphore is a counter that lets up to N in, and another thread may give it back.
[I] Why is x += 1 not safe with threads?
It is read, add and write. If a second thread reads between the reading and writing of the first, one of the two additions is lost.
[I] How do you prevent deadlocks in practice?
Give all locks a fixed order and always take them in this order. Hold few locks, for a short time, and never call foreign code while you hold one. Use timeouts as a safety net.
[I] What is the difference between a deadlock and starvation?
In a deadlock, a circle of threads waits and none of them can ever go on. In starvation, the others go on, but one thread is never chosen.
[I] When is a read-write lock worth it?
When data is read very often, the reading takes some time, and changes are rare. For very short sections, its own cost is higher than the gain.
[A] Your service runs on three servers. Is a mutex enough to sell the last ticket only once?
No, it protects one process only. The decision must be made in the shared database: a conditional update that checks the number of changed rows, a row lock in a transaction, or a unique constraint on the seat.
[A] What is optimistic locking?
You read a version number with the data, calculate without a lock, and write only if the version is still the same. If not, you start again. It is good when conflicts are rare, and bad when many change the same row.
```

```quiz
[
  {"q": "Which way out of a deadlock is used most in program code?", "options": ["Restarting every hour", "A fixed order for taking locks", "More threads"], "answer": 1, "why": "With a common order, a circle cannot form."},
  {"q": "'if seat_is_free(): book_seat()' without protection. What is it called?", "options": ["Check then act", "Busy waiting", "Aging"], "answer": 0, "why": "Between the check and the action, another thread can book the seat."},
  {"q": "At most 10 requests at once may go to a partner's system. What fits?", "options": ["A mutex", "A semaphore with 10", "A read-write lock"], "answer": 1, "why": "It counts and lets up to 10 in."}
]
```
