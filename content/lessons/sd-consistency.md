You send money to a friend. Your app shows a spinning wheel, then "Error: no answer". Did the money leave or not? You look at your balance: unchanged. You send it again. An hour later, your friend thanks you for the *double* amount.

Nobody wrote bad code here. One message got lost, that was all. As soon as a system consists of more than one machine, such things happen every day, and good engineers plan for them. This lesson covers the four ideas that you need: consistency, quorums, timeouts and retries.

> **In one sentence:** "When machines cannot reach each other, you must choose between a correct answer and an answer at all; and because a lost answer looks the same as a lost request, every retry must be safe to do twice."

## Try it: three copies

Press **Write**, then **Read**. You get an old value, although the write was confirmed. Then set W = 2 and R = 2 and try again. Then switch copies off.

```visual
quorum
```

## The problem it solves

With one machine, life is simple: a value is what was written last. With three copies, there are moments when they do not agree. And cables, switches and machines fail: this is not an exception, but the daily weather of a large system.

**An analogy.** Three friends plan a party and each has a copy of the guest list. Then the phone network fails. Asha gets a call: "May I bring my brother?" She can say "Yes" without being able to tell the others (then the lists differ), or "I cannot decide this now" (then the guest is annoyed). A third way does not exist.

## CAP in plain words

**C**onsistency: every read sees the latest write. **A**vailability: every request to a machine that is on gets a proper answer. **P**artition tolerance: the system goes on when the network between the machines breaks.

You often read "choose two of three". That is misleading, because you cannot choose whether the network breaks. The honest version is: **when the network breaks, choose C or A.**

| When the parts cannot see each other | Good for | Example |
| --- | --- | --- |
| **Refuse** rather than say something wrong (CP) | Money, stock, "who is the leader?" | etcd, ZooKeeper, most SQL systems with synchronous copies |
| **Answer** with what you have (AP) | Likes, carts, profiles, sensor data | Cassandra and DynamoDB with their relaxed settings |

And when the network is *fine*? Then there is a second choice: a fast answer, or one that has asked the other copies first. This extension is called **PACELC**. In daily life, it matters more than CAP, because the network is fine most of the time.

Note: the choice is not made for the company, but for **each piece of data**. In one shop, the payment is strict, and the number of likes is relaxed. This sentence is worth a lot in an interview.

## Levels of consistency

From strict to relaxed:

1. **Strong:** after "saved", everybody sees the new value.
2. **Read your own writes:** *you* see your change at once, others a bit later.
3. **Monotonic reads:** you never go back in time. Without it, a comment appears, disappears on reloading, and appears again.
4. **Eventual:** if nobody writes for a while, all copies become equal. Nothing is promised about "when".

Ask in the interview: "Is it bad if this value is two seconds old?" For most things in an app, the answer is no.

## Quorums: 2 of 3

A **quorum** is a majority vote. With N copies, a write waits for W confirmations, and a read asks R copies. The rule:

> If **W + R > N**, every read meets at least one copy with the latest write.

Why? With 3 copies, 2 have the new value. Whoever asks 2 must meet one of them, because there is only one old one. The groups overlap. Check it in the picture, or let a program try all cases:

```python
from itertools import combinations

def always_fresh(n, w, r):
    copies = range(n)
    return all(set(written) & set(asked) for written in combinations(copies, w) for asked in combinations(copies, r))

for w, r in [(1, 1), (2, 1), (2, 2), (3, 1), (1, 3)]:
    print(f"N=3 W={w} R={r}: always sees the newest: {always_fresh(3, w, r)!s:5}  "
          f"copies that may be off for writing: {3 - w}, for reading: {3 - r}")
```

```text
N=3 W=1 R=1: always sees the newest: False  copies that may be off for writing: 2, for reading: 2
N=3 W=2 R=1: always sees the newest: False  copies that may be off for writing: 1, for reading: 2
N=3 W=2 R=2: always sees the newest: True   copies that may be off for writing: 1, for reading: 1
N=3 W=3 R=1: always sees the newest: True   copies that may be off for writing: 0, for reading: 2
N=3 W=1 R=3: always sees the newest: True   copies that may be off for writing: 2, for reading: 0
```

- W = 2, R = 2 is the usual choice: correct, and one copy may be off.
- W = 3, R = 1: very fast reading, but one dead copy stops all writing.
- W = 1, R = 1: fast, always there, and sometimes old.

How does a reader know which of two answers is newer? Each value has a **version number**. With clocks alone it is dangerous, because the clocks of two machines are never quite equal.

(In real systems there are more traps: two writes at the same time, or a write that fails halfway. For real strictness, databases use a voting protocol such as **Raft**, in which a leader is chosen by a majority and each write is confirmed by a majority. Knowing the name and this sentence is enough for most interviews.)

**Why 3 or 5 copies, and not 4?** With 4, a majority is 3, so only one may fail, as with 3. The fourth copy costs money and brings nothing.

## The lost answer

Back to the money. You send a request and get no answer. Three things may have happened:

1. The request never arrived. *Nothing happened.*
2. The server crashed while it was working. *Perhaps half.*
3. The answer was lost. ***Everything happened.***

From your side, all three look the same. Therefore: **if you repeat, it must be safe to do it twice.** An action with this property is called **idempotent**. "Set the balance to 500" is idempotent. "Subtract 100" is not. To make it so, give each action a unique key:

```python
import random

class Bank:
    def __init__(self): self.balance, self.done = 1000, {}

    def pay(self, amount, key=None):
        if key in self.done:                          # seen before: same answer, no new action
            return self.done[key]
        self.balance -= amount
        if key: self.done[key] = f"paid {amount}"     # in a real bank: in the SAME transaction
        return f"paid {amount}"

def over_bad_network(action, rnd, loss=0.5, tries=10):
    for _ in range(tries):
        if rnd.random() < loss: continue              # the request got lost
        answer = action()
        if rnd.random() < loss: continue              # the answer got lost
        return answer
    return "gave up"

for name, key in [("without key", None), ("with key", "order-77")]:
    bank, rnd = Bank(), random.Random(10)
    print(f"{name:12} {over_bad_network(lambda: bank.pay(100, key), rnd)}, balance {bank.balance}")
```

```text
without key  paid 100, balance 700
with key     paid 100, balance 900
```

The key is created by the **client**, once per *intention*, not per attempt. Payment services such as Stripe and Razorpay work like this.

This also explains a sentence that you should know: **"exactly once" delivery does not exist** between two machines. What exists is "at least once" together with an idempotent receiver, and the *effect* is exactly once.

## Timeouts, retries and how they kill a system

**No call without a timeout.** Otherwise a slow partner holds all your threads until you are down as well. How long? Look at the p99 of the partner, and take a bit more. And the whole chain needs a budget: if the user waits at most 2 seconds, the third service in the row cannot take 5.

**Retries can make everything worse.** A service is overloaded and answers slowly. All clients repeat after 1 second. Now it gets twice the load. Three rules:

1. **Exponential backoff:** wait 1, 2, 4, 8 seconds.
2. **Jitter:** add chance, so that not all come back in the same second.
3. **A limit:** a few attempts, and only for errors that can go away.

```python
import random
from collections import Counter

def busiest(delay, clients=1000, attempts=4, seed=2):
    random.seed(seed)
    moments = Counter()
    for _ in range(clients):
        t = 0.0
        for n in range(attempts):
            t += delay(n)
            moments[int(t * 10)] += 1                 # windows of 100 ms
    return max(moments.values())

print("fixed 1 s:           ", busiest(lambda n: 1.0))
print("1, 2, 4, 8 s:        ", busiest(lambda n: 2.0 ** n))
print("the same with chance:", busiest(lambda n: random.uniform(0, 2.0 ** n)))
```

```text
fixed 1 s:            1000
1, 2, 4, 8 s:         1000
the same with chance: 158
```

The number is the largest crowd within 100 milliseconds. Backoff alone does not help against the crowd: all wait equally long and come back together. **The chance does the work.**

**And only one level may repeat.** If the app, the gateway and the service each try 3 times, one click becomes 27 calls.

**The circuit breaker** is the last piece: after several failures in a row, stop asking for half a minute, and use the plan B at once. The lesson [Design: an LLM gateway](#iv-llm-gateway) builds one.

## An action over two services

"Take the money, then reserve the seat", with two services and two databases. If the second step fails, the money is gone. A common transaction over both is rarely possible. The usual solution is a **saga**: each step has an *opposite* step.

```tree
take money ok -> reserve seat FAILED -> give money back
```

It is not a real transaction: for a moment, the money is away and there is no seat. So the app says "Your booking is being processed", which is true. And each step must be idempotent, because it may be repeated.

## In the interview: how it sounds

**Interviewer:** "Is your system consistent or available?"

**You:** "Different for each kind of data. The number of seats that are left is strict: I would rather show an error than sell a seat twice, so the write goes to the leader, with a condition. The description of the film can be a minute old, so it comes from a cache or a replica, and it is there even if the leader is off. For the payment, I use a key per booking, so that a retry never pays twice. If the payment service does not answer, the booking stays 'pending', and a job asks for the result later."

## Common mistakes

| Mistake | Better |
| --- | --- |
| "I choose CA" | The network will break. The question is what you do then |
| One answer for the whole system | Decide for each piece of data |
| A retry without a key | It pays twice |
| "Eventual consistency means that data gets lost" | It means that copies are different for a while |
| Backoff without chance | The crowd comes back together |
| No timeout | One slow service stops all |

## Task against the clock

*"A cinema app. 200 people want seat F7. The payment service answers after 0.3 to 20 seconds, and sometimes not at all."* Describe the way of a booking, and what each person sees.

```task
minutes: 20
- [2] The seat is held for one person, for a limited time, by a conditional write or a unique key
- [1] The hold ends by itself, for example after 10 minutes
- [2] Payment with an idempotency key per booking
- [2] No answer: state "pending", ask the payment service later, do not guess
- [1] If the payment comes after the hold has ended: give back the money, or the seat if it is still free
- [1] The others see "being booked", which may be some seconds old
- [1] A timeout that is shorter than the patience of a person
```

## Exercises

1. N = 5. Give a W and R with which two copies may be off for reading *and* writing, and each read sees the newest value.
2. Which are idempotent? (a) `DELETE /orders/7`, (b) `x = x + 1`, (c) "send an email", (d) `status = 'paid'`.
3. Write `retry(action, attempts, base)` with backoff and jitter. It must not repeat errors of the kind `ValueError`.
4. A service calls three others, one after the other, each with a timeout of 3 seconds and 2 attempts. How long does a user wait at worst? How do you get below 2 seconds?

<details><summary>Solution to exercise 1</summary>

W = 3 and R = 3: 3 + 3 = 6 > 5. Two may be off in both cases. That is why important systems use 5 copies: one can be in maintenance while another one fails.
</details>

<details><summary>Solution to exercise 2</summary>

(a) Yes: after the second time, the order is just as gone, even if the answer is now 404. (b) No. (c) No, the customer gets two emails. Remember a key for each email that was sent. (d) Yes.
</details>

<details><summary>Solution to exercise 3</summary>

```python
import random

def retry(action, attempts=4, base=0.5, sleep=lambda s: None, rnd=random.random):
    for n in range(attempts):
        try:
            return action()
        except ValueError:
            raise                                     # our own mistake: it will not go away
        except (TimeoutError, ConnectionError):
            if n == attempts - 1:
                raise
            sleep(rnd() * base * 2 ** n)

pauses, answers = [], iter([TimeoutError, ConnectionError, "ok"])
def action():
    a = next(answers)
    if a == "ok": return a
    raise a

print(retry(action, sleep=pauses.append, rnd=lambda: 1.0), "after pauses", pauses)
```

```text
ok after pauses [0.5, 1.0]
```

`sleep` and `rnd` are parameters, so that the test needs no waiting and no luck. In real use, pass `time.sleep`.
</details>

<details><summary>Solution to exercise 4</summary>

3 services × 2 attempts × 3 s = 18 seconds, plus pauses. Ways out: call them at the same time if they do not depend on each other. Set the timeouts near the p99 of each service, for example 300 ms. Give the whole request a deadline that is handed on, so nobody works on an answer that no one waits for any more. And decide which of the three is optional.
</details>

## Read the source

[The Raft website](https://raft.github.io/) shows the voting as an animation. [Exponential backoff and jitter](https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/) by AWS has the measurements behind the example above.

```questions
[B] What does the CAP theorem say?
If the network between the copies breaks, a system can either stay consistent and refuse some requests, or stay available and give answers that may be old. It cannot do both.
[B] What is eventual consistency?
The copies may differ for a while. If no new writes come, all become equal at some time. It is not promised when.
[B] What does idempotent mean?
Doing it several times has the same effect as doing it once. Setting a value is idempotent, adding is not.
[B] Why does every network call need a timeout?
Without it, a partner that hangs keeps your threads or connections busy, until your own service cannot answer any more.
[I] What does W + R > N mean?
With N copies, W confirmations per write and R copies per read, the two groups overlap in at least one copy. So a read always meets the latest confirmed write.
[I] Why add chance (jitter) to the waiting time of retries?
Clients that failed at the same moment would all come back at the same moment. The chance spreads them out.
[I] A payment request ends in a timeout. What do you know, and what do you do?
Nothing certain: it may have been executed. Repeat it with the same idempotency key, or ask for the status. Until then, the state is pending.
[I] Why do people say that exactly-once delivery is impossible?
A sender without an answer cannot know whether the message arrived. It can stay silent (at most once) or repeat (at least once). With an idempotent receiver, repeated delivery has the effect of exactly once.
[A] What is a saga?
A sequence of local transactions in several services. If a step fails, opposite steps undo the earlier ones. There is no isolation in between, so states such as "pending" must be visible, and every step must be idempotent.
[A] Why use an odd number of copies for voting?
A majority of 4 is 3, so one may fail, just as with 3 copies. A majority of 5 is 3, so two may fail. An even number costs one more machine without more safety.
```

```quiz
[
  {"q": "The network between two data centres breaks. What must a system decide?", "options": ["Between speed and memory", "Between refusing requests and possibly wrong answers", "Between SQL and NoSQL"], "answer": 1, "why": "That is the real choice in the CAP theorem."},
  {"q": "N = 3, W = 1, R = 2. Does each read see the newest value?", "options": ["Yes", "No"], "answer": 1, "why": "1 + 2 = 3 is not more than 3. The two that are asked can both be old."},
  {"q": "The client creates a new idempotency key for each attempt. What happens?", "options": ["It works as wished", "The protection is lost", "The requests get faster"], "answer": 1, "why": "The server must recognize the repetition, so the key belongs to the intention."}
]
```
