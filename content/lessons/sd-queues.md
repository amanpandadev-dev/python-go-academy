At a coffee bar, you order at the counter. The person there does not make your coffee while forty people wait behind you. She writes your order on a cup, puts the cup into a row, and says "Next, please". Two others take one cup after the other. In the rush at 9 o'clock, the row gets longer. At 9:30, it is empty again. No customer was sent away.

This row of cups is a **message queue**. It is one of the most useful parts in system design, and one of the most abused words in interviews.

> **In one sentence:** "A queue separates accepting work from doing work: it takes in peaks, survives failures of the workers, and costs you delay, repeated messages, and one more system to run."

## Watch the rush hour

Between second 10 and 20, three times as many messages come. Change the workers. Then the partitions.

```visual
queue
```

Three facts to find:

1. The peak is not lost. It becomes **delay**.
2. If the workers are slower than the *normal* arrival, the queue never gets empty. A queue does not make you faster.
3. More workers than partitions: the additional ones have nothing to do.

## The problem it solves

A customer places an order. The service must store it, send an email, update the statistics, tell the warehouse, and create a PDF. If it does all of this one after the other:

- The customer waits 4 seconds.
- If the email service is off, the *order* fails.
- On the sale day, all five parts get the peak at once.

With a queue: store the order, put a message "order 77 was placed" into the queue, and answer "Thank you" after 50 ms. The rest happens a moment later.

**When does work belong into a queue?** Ask: "Does the user need the result to go on?" If not, it can go into a queue. The payment check: usually needed. The email: not.

## A queue you can build yourself

```python
from collections import deque

class Queue:
    """Messages come back if the worker does not confirm them in time."""
    def __init__(self, patience=30):
        self.waiting, self.taken, self.patience, self.now = deque(), {}, patience, 0

    def put(self, message):
        self.waiting.append((message, 1))

    def take(self):
        for m, (until, n) in list(self.taken.items()):
            if until <= self.now:                     # no confirmation: somebody else must do it
                del self.taken[m]
                self.waiting.append((m, n + 1))
        if not self.waiting: return None
        m, n = self.waiting.popleft()
        self.taken[m] = (self.now + self.patience, n)
        return m, n

    def confirm(self, message):
        self.taken.pop(message, None)

q = Queue()
q.put("order 77")
print("worker 1 gets", q.take(), "... and crashes")
print("worker 2 asks:", q.take())
q.now = 31
print("after 31 s, worker 2 gets", q.take())
q.confirm("order 77")
q.now = 99
print("later:", q.take())
```

```text
worker 1 gets ('order 77', 1) ... and crashes
worker 2 asks: None
after 31 s, worker 2 gets ('order 77', 2)
later: None
```

- A message is not deleted when somebody **takes** it, but when somebody **confirms** it (acknowledge, "ack"). So a crash loses nothing.
- The number behind the message counts the attempts.
- If worker 1 did not crash, but was only *slow*, then the message is now done **twice**. This cannot be avoided. It is called **at least once**, and nearly all queues work like this.

## Workers must stand repetition

Therefore, the most important rule: **a worker must be idempotent.** The usual way is a table of message ids that were done, written in the same transaction as the result.

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("CREATE TABLE done (id TEXT PRIMARY KEY); CREATE TABLE points (user TEXT PRIMARY KEY, total INT); INSERT INTO points VALUES ('asha', 0);")

def handle(message_id, user, points):
    try:
        with db:                                      # one transaction: both or nothing
            db.execute("INSERT INTO done VALUES (?)", (message_id,))
            db.execute("UPDATE points SET total = total + ? WHERE user = ?", (points, user))
        return "done"
    except sqlite3.IntegrityError:
        return "seen before, skipped"

print(handle("m1", "asha", 10), "|", handle("m1", "asha", 10), "|", handle("m2", "asha", 5))
print("points:", db.execute("SELECT total FROM points").fetchone()[0])
```

```text
done | seen before, skipped | done
points: 15
```

## The message that always fails

One message has a mistake: a field is missing. The worker crashes, the message comes back, the next worker crashes ... This is a **poison message**. After, say, 5 attempts, it is put aside into a **dead letter queue**, and a person is told. Mention it, and mention that *somebody must look into it*. Many companies have dead letter queues with a million messages and nobody who knows.

## Queue or log: RabbitMQ or Kafka?

There are two families. This is the question behind "Why Kafka?".

| | Classic queue (RabbitMQ, SQS) | Log (Kafka) |
| --- | --- | --- |
| Picture | A row of cups: taken means gone | A diary: reading does not delete |
| Who gets a message | One worker | Each *group* of readers, on its own |
| Read again | No | Yes, go back to an earlier place |
| Order | Limited | Strict within a partition |
| Good for | Jobs: "create this PDF" | Events: "order 77 was placed", for many readers |

**How Kafka works, in five sentences.** A **topic** is a diary with a name. It is cut into **partitions**, and each partition is a file in which new entries are written at the end. The **key** of a message (for example the customer id) decides the partition, so all messages of one customer are in one partition and stay in order. Within a **consumer group**, each partition is read by exactly one consumer. Each group remembers its position, the **offset**.

```python
import zlib

class Topic:
    def __init__(self, partitions):
        self.partitions, self.offsets = [[] for _ in range(partitions)], {}

    def write(self, key, value):
        p = zlib.crc32(key.encode()) % len(self.partitions)      # same key, same partition
        self.partitions[p].append((key, value))

    def read(self, group):
        out = []
        for p, entries in enumerate(self.partitions):
            start = self.offsets.get((group, p), 0)
            out += entries[start:]
            self.offsets[group, p] = len(entries)
        return out

t = Topic(3)
for key, value in [("asha", "cart"), ("ravi", "cart"), ("asha", "paid"), ("meera", "cart"), ("asha", "sent")]:
    t.write(key, value)
email = t.read("email")
print("order for asha:", [v for k, v in email if k == "asha"])
print("email again:", t.read("email"), "| statistics gets all", len(t.read("statistics")), "messages")
t.offsets.clear()
print("after going back:", len(t.read("email")), "messages")
```

```text
order for asha: ['cart', 'paid', 'sent']
email again: [] | statistics gets all 5 messages
after going back: 5 messages
```

Everything important is here: the same key keeps its order, groups do not disturb each other, and going back is just another number.

**Order** is the reason for the limit in the picture: if two workers read the same partition, "paid" could overtake "cart". So the number of partitions limits the number of workers in a group. Choose it a bit too large at the start, because changing it later moves keys to other partitions.

(Since version 4.2, from 2026, Kafka also has *share groups* that are ready for production. They let several workers read one partition, like a classic queue, and give up the order for it.)

**When do you not need Kafka?** Often. For some hundred jobs per second in one application, a table in PostgreSQL (`SELECT ... FOR UPDATE SKIP LOCKED`) or Redis is enough, and you already have it. If you say this in the interview, and at which size you would change, you look *more* experienced, not less.

## The gap between database and queue

```tree
1. store the order in the database   ok
2. put the message into the queue    CRASH
```

Now there is an order without an email, for ever. The other way round is not better. Two systems cannot be changed in one step. The solution is the **outbox**: write the message into a *table* in the same transaction as the order. A small program reads this table and puts the messages into the queue. If it crashes, it repeats, and you know already that the workers can stand that. The Go track builds one [step by step](#go-pubsub-outbox).

## When the queue grows

The number to watch is the **age of the oldest message**, not only the length. If it grows:

- Too few workers: add some, automatically, up to the number of partitions.
- One slow partner behind the workers: more workers make it worse. Limit the speed.
- Too much comes in for ever: say no at the entrance, with a clear error (**backpressure**). A queue without a limit only moves the crash to a later time.

```python
def minutes_to_empty(backlog, arriving, per_worker, workers):
    spare = per_worker * workers - arriving
    return "never" if spare <= 0 else f"{backlog / spare / 60:.0f} min"

for workers in (10, 12, 20):
    print(f"{workers} workers: {minutes_to_empty(180_000, 1000, 100, workers)}")
```

```text
10 workers: never
12 workers: 15 min
20 workers: 3 min
```

Ten workers are just enough for the normal day, and so they never get rid of the mountain. Only the *spare* capacity empties a queue.

## In the interview: how it sounds

**Interviewer:** "Why did you put a queue there?"

**You:** "Three reasons. The user does not need the email to go on, so the answer gets faster. If the email provider is down for ten minutes, the messages wait, and no order is lost. And the peak at noon is spread over some minutes. The price: the email can come later, it can be sent twice, so I store which ones were sent, and we have one more system to watch. I use a simple job queue. If more teams want to react to the same event, I would change to a log such as Kafka."

Reason, price, alternative. This works for *every* box in your drawing.

## Common mistakes

| Mistake | Better |
| --- | --- |
| "A queue makes the system faster" | It makes the *answer* faster. The work is the same |
| Expecting each message exactly once | At least once, and idempotent workers |
| Confirming before the work is done | A crash loses the message. Work first, then confirm |
| Expecting global order in Kafka | Order exists only within a partition |
| No dead letter queue, no alarm | Both, and a person who looks |

## Task against the clock

*"Users upload videos (up to 1 GB). Each must be converted into 4 sizes, which takes 10 minutes of computing. On average 1 upload per second, in the evening 5."* Design the way from the upload to "Your video is ready".

```task
minutes: 20
- [2] Upload directly into object storage, only a message goes into the queue
- [2] Estimate: 1 per second x 600 s = 600 workers on average, 3,000 in the evening
- [2] The queue takes the peak: how much delay is acceptable? Workers are added by the age of the oldest message
- [1] Confirm only after storing the result, with a patience longer than 10 minutes or a sign of life
- [1] Repeating is harmless: the same file name for the result
- [1] Broken videos: dead letter queue, message to the user
- [1] The user sees a state: uploaded, in progress, ready
```

## Exercises

1. Which of these belong into a queue? (a) Password check at login, (b) monthly report as PDF, (c) "seat is free?" at booking, (d) thumbnails for a photo.
2. A topic has 6 partitions, and a group has 4 consumers. How are they distributed? And with 8 consumers?
3. Add a dead letter queue to `Queue`: after 3 attempts, the message goes into `dead`.
4. A colleague chooses `country` as the key for 12 partitions. 70 % of the customers live in India. What happens?

<details><summary>Solution to exercise 1</summary>

(b) and (d). For (a) and (c), the user needs the result to go on.
</details>

<details><summary>Solution to exercise 2</summary>

With 4 consumers: two have 2 partitions, and two have 1. With 8: six have one each, and two have nothing to do. They are only useful as a reserve if another one fails.
</details>

<details><summary>Solution to exercise 3</summary>

```python
from collections import deque

class Queue:
    def __init__(self, patience=30, most=3):
        self.waiting, self.taken, self.dead = deque(), {}, []
        self.patience, self.most, self.now = patience, most, 0

    def put(self, message): self.waiting.append((message, 1))

    def take(self):
        for m, (until, n) in list(self.taken.items()):
            if until <= self.now:
                del self.taken[m]
                if n >= self.most: self.dead.append(m)    # tried often enough
                else: self.waiting.append((m, n + 1))
        if not self.waiting: return None
        m, n = self.waiting.popleft()
        self.taken[m] = (self.now + self.patience, n)
        return m, n

q = Queue()
q.put("broken order")
for t in (0, 31, 62, 93):
    q.now = t
    print(f"second {t:2}: {q.take()}  dead: {q.dead}")
```

```text
second  0: ('broken order', 1)  dead: []
second 31: ('broken order', 2)  dead: []
second 62: ('broken order', 3)  dead: []
second 93: None  dead: ['broken order']
```
</details>

<details><summary>Solution to exercise 4</summary>

All messages from India go into one partition, so one worker gets 70 % of the work, and most of the others have nothing to do. More workers do not help. A better key is the customer id: many values, evenly spread, and the order of one customer is kept, which is the only order that anybody needs here.
</details>

## Read the source

[The Kafka documentation, chapter Design](https://kafka.apache.org/documentation/#design), [RabbitMQ on confirmations](https://www.rabbitmq.com/docs/confirms), and [the outbox pattern](https://microservices.io/patterns/data/transactional-outbox.html).

```questions
[B] What is a message queue good for?
It separates accepting work from doing it. Answers get faster, peaks are spread over time, and work survives when a worker or a partner fails.
[B] What does acknowledging a message mean?
The worker tells the queue that the work is done. Only then the message is removed. Without a confirmation, it is given to somebody else after a while.
[B] What is a dead letter queue?
A place for messages that failed several times. They no longer block the others, and a person can look at them.
[B] What does at least once mean?
Each message arrives, but possibly more than once. So the receiver must be able to handle repetitions.
[I] Why can a consumer group not use more consumers than partitions?
In a normal group, each partition is read by exactly one consumer, so that the order is kept. Additional consumers get no partition. Share groups lift this limit and give up the order.
[I] How does Kafka keep messages in order?
Only within a partition. Messages with the same key go to the same partition, so choose as the key the thing whose order matters, for example the customer or the order.
[I] What is the difference between a classic queue and Kafka?
In a queue, a message goes to one worker and is then deleted. Kafka is a log: messages stay for a set time, several groups read them independently, and each can go back.
[I] Which number shows best that a queue has a problem?
The age of the oldest message, because it is the delay that users notice. The length alone says little without the speed of the workers.
[A] What is the outbox pattern, and which problem does it solve?
A database and a queue cannot be changed in one step, so a crash in between loses a message or creates a false one. With the outbox, the message is written into a table in the same transaction, and a separate process sends it, at least once.
[A] When would you use a table in PostgreSQL as a queue?
With up to some hundreds or a few thousand jobs per second, in one application that already has the database. Workers use FOR UPDATE SKIP LOCKED. The advantage is that job and data are stored in one transaction. With more load, many independent readers, or long storage, use a real queue or log.
```

```quiz
[
  {"q": "Arrival: 1,000 per second. Workers: together 1,000 per second. After a failure, 100,000 messages wait. When is the queue empty?", "options": ["After 100 seconds", "After 1,000 seconds", "Never"], "answer": 2, "why": "There is no spare capacity. The mountain stays."},
  {"q": "When should a worker confirm a message?", "options": ["Directly after taking it", "After the result is stored", "Before starting the work"], "answer": 1, "why": "Otherwise a crash loses the work."},
  {"q": "Which key keeps the events of one order in the right sequence?", "options": ["A random number", "The order id", "The time"], "answer": 1, "why": "Same key, same partition, and within a partition the order is kept."}
]
```
