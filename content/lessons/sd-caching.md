On the day of the big sale, a shop had three servers, a fast cache, and a proud team. At 12:03, somebody restarted the cache to change a setting. It was back after eleven seconds. The shop was back after two hours.

What happened in these eleven seconds is one of the best stories you can tell in a design interview. You will understand it, and prevent it, at the end of this lesson.

> **In one sentence:** "A load balancer spreads requests over several equal servers and avoids the sick ones; a cache keeps answers close, so that the slow database is asked rarely; and both change what happens in a failure."

## Try the failure first

900 requests per second, all green. Now switch off **Server 2**. Then switch it on again and switch off the **cache**. Look at the database.

```visual
lab-scale
```

Two lessons in one picture:

1. With one server less, the other two get 450 instead of 300, and they can only do 400. **Plan so that the system works with one server less.** People call it N+1.
2. The cache answered 90 %. Without it, the database gets **ten times** the work. The better the cache, the harder the fall.

## Part 1: the load balancer

### The problem it solves

One server is not enough, and one server is a single point of failure. So you start three. But which address do the customers get? And who notices that one has died?

**An analogy.** At the bank, one person at the door says "Counter 3, please". She sees which queue is short, and she does not send anybody to a counter that is closed.

### How it chooses

| Rule | How | Good for |
| --- | --- | --- |
| Round robin | One after the other | Requests of similar size |
| Least connections | Whoever has the fewest open requests | Requests of very different length |
| Two random choices | Take two at random, use the less busy one | Many balancers that do not talk to each other |
| Hash of the user | The same user always goes to the same server | Local caches, WebSockets |

A small simulation shows why the rule matters if some requests are slow:

```python
import heapq, random

def simulate(choose, servers=4, requests=4000, seed=1):
    random.seed(seed)
    busy_until, waits, open_jobs, now = [0.0] * servers, [], [[] for _ in range(servers)], 0.0
    for i in range(requests):
        now += random.expovariate(1 / 10)                          # about every 10 ms, a request comes
        work = 200 if random.random() < 0.05 else 20               # 5 % are slow
        for jobs in open_jobs:
            while jobs and jobs[0] <= now: heapq.heappop(jobs)     # forget what is finished
        s = choose(i, [len(j) for j in open_jobs])
        start = max(now, busy_until[s])
        busy_until[s] = start + work
        heapq.heappush(open_jobs[s], busy_until[s])
        waits.append(start - now)
    waits.sort()
    return sum(waits) / len(waits), waits[int(len(waits) * 0.99)]

def two_choices(i, load):
    a, b = random.sample(range(len(load)), 2)
    return a if load[a] <= load[b] else b

rules = {"round robin": lambda i, load: i % len(load),
         "random": lambda i, load: random.randrange(len(load)),
         "two choices": two_choices,
         "least connections": lambda i, load: load.index(min(load))}
for name, rule in rules.items():
    average, p99 = simulate(rule)
    print(f"{name:18} average wait {average:5.1f} ms   99 % wait less than {p99:4.0f} ms")
```

```text
round robin        average wait  90.7 ms   99 % wait less than  567 ms
random             average wait  91.6 ms   99 % wait less than  681 ms
two choices        average wait  33.2 ms   99 % wait less than  325 ms
least connections  average wait  28.5 ms   99 % wait less than  263 ms
```

Round robin does not notice that a server is stuck on a slow request, and keeps sending. The rules that *look* at the load are far better. And "two random choices" is nearly as good as the best, with very little knowledge.

(p99 means: 99 of 100 requests are faster than this. Always talk about p99, not only about the average. The average hides the angry customers.)

### Health checks

The balancer asks each server every few seconds, "Are you well?", at an address such as `/health`. After some failures it sends nothing more there. A subtle trap: if `/health` also checks the database, and the database is slow for a moment, *all* servers look sick, and the balancer switches off the whole shop. So let the check answer the question "Should I get traffic?", not "Is the world all right?"

And the balancer itself? It needs a second copy, too. In the cloud, the provider does this for you.

## Part 2: the cache

### The problem it solves

A database needs milliseconds to read, join and sort. The same product page is asked for 5,000 times per minute. It would be silly to calculate it 5,000 times. A cache such as Redis keeps the finished answer in memory.

Caches are everywhere on the way: browser, CDN, cache server, the memory of the database. In an interview, say *which* one you mean.

### Cache-aside: the pattern you need

```python
import time

class Database:
    def __init__(self): self.rows, self.reads = {"tea": 90}, 0
    def read(self, key): self.reads += 1; return self.rows.get(key)
    def write(self, key, value): self.rows[key] = value

class Shop:
    def __init__(self, db, ttl=60, now=time.monotonic):
        self.db, self.ttl, self.now, self.cache = db, ttl, now, {}

    def price(self, item):
        entry = self.cache.get(item)
        if entry and entry[1] > self.now():           # 1. ask the cache
            return entry[0]
        value = self.db.read(item)                    # 2. a miss: ask the database
        self.cache[item] = (value, self.now() + self.ttl)   # 3. keep it for the next one
        return value

    def change(self, item, price):
        self.db.write(item, price)                    # first the truth ...
        self.cache.pop(item, None)                    # ... then delete the old copy

shop = Shop(Database())
print([shop.price("tea") for _ in range(1000)][-1], "database reads:", shop.db.reads)
shop.change("tea", 95)
print(shop.price("tea"), "database reads:", shop.db.reads)
```

```text
90 database reads: 1
95 database reads: 2
```

Three questions that always follow:

**Why delete, not update, the entry after a change?** Two changes at the same time could write to the cache in the wrong order, and the old price would stay. Deleting is harmless: the next reader gets the truth.

**Why still a TTL (time to live)?** Because the deletion can fail. The TTL is the safety net: at the latest after 60 seconds, the mistake heals itself.

**What if the cache is full?** It throws something out, usually by LRU, the rule from [the lesson about memory](#iv-os-memory).

| Pattern | Writing | Price |
| --- | --- | --- |
| Cache-aside | To the database, delete from the cache | The first reader waits |
| Write-through | To both, one after the other | Each write is slower |
| Write-back | To the cache, to the database later | Data is lost if the cache dies |

### How much does a cache help?

```python
def time_and_load(hit, requests=900, cache_ms=1, db_ms=15):
    return cache_ms + (1 - hit) * db_ms, requests * (1 - hit)

for hit in (0, 0.5, 0.9, 0.99):
    ms, load = time_and_load(hit)
    print(f"hits {hit:4.0%}: average {ms:5.2f} ms, database {load:4.0f} per second")
```

```text
hits   0%: average 16.00 ms, database  900 per second
hits  50%: average  8.50 ms, database  450 per second
hits  90%: average  2.50 ms, database   90 per second
hits  99%: average  1.15 ms, database    9 per second
```

Look at the step from 90 % to 99 %. For the user, it is hardly a difference. For the database, it is **ten times less** work. And in the other direction: if the hit rate falls from 99 % to 98 %, the load of the database *doubles*.

## The three famous cache accidents

**1. The stampede.** This is the story from the beginning. The cache is empty, 900 requests per second all miss, all go to the database, the database gets slow, so nothing gets into the cache, so all go to the database. It cannot recover alone.

The cure: only *one* request may fetch a missing entry, and all others wait for its result.

```python
import asyncio

class Once:
    """All callers that ask for the same key at the same time share one call."""
    def __init__(self): self.running = {}
    async def get(self, key, load):
        if key not in self.running:
            self.running[key] = asyncio.ensure_future(load(key))
            self.running[key].add_done_callback(lambda _: self.running.pop(key, None))
        return await asyncio.shield(self.running[key])

async def main():
    calls = 0
    async def from_database(key):
        nonlocal calls
        calls += 1
        await asyncio.sleep(0.02)
        return f"page of {key}"
    once = Once()
    pages = await asyncio.gather(*(once.get("tea", from_database) for _ in range(900)))
    print(len(pages), "answers,", calls, "database call")

asyncio.run(main())
```

```text
900 answers, 1 database call
```

In Go, this is the package `singleflight`. In addition: a limit for the number of requests that reach the database, and warming up the cache before it gets traffic.

**2. All expire at once.** You load 10,000 products at midnight with a TTL of 1 hour. At one o'clock, all of them expire in the same second. The cure is a bit of chance: `ttl = 3600 + random(0, 600)`.

**3. The hot key.** A cricket star posts a photo. One single entry gets 100,000 requests per second, and all of them go to the *same* cache server. The cure: keep this one entry for a second in the memory of each app server.

And a small one: people ask again and again for things that do **not exist**. Each time it is a miss. Cache the answer "does not exist" as well, for a short time.

## What should not be cached

Things that must be exact at this moment, such as the balance before a payment. Things that are asked for once. And anything personal under a key without the user's id: that is how people see the orders of strangers.

## In the interview: how it sounds

**Interviewer:** "Your database is at its limit. What do you do?"

**You:** "First I look at which queries cause the load. Often it is one without an index, and then I need no cache at all. If the queries are good and it is simply a lot of reading, I add a cache for the most popular ones, with cache-aside and a TTL. I would ask how old the data may be: for a product description, minutes are fine, for the stock at checkout I ask the database. I make sure that the database survives an empty cache: one fetch per key, and a limit on the number of requests. If that is not enough, the next step is read replicas."

"First the index" is the sentence that separates experience from vocabulary.

## Common mistakes

| Mistake | Better |
| --- | --- |
| Cache as the first idea | First the query and its index |
| No answer to "what if the cache dies?" | Collapse of equal requests, limits, slow warm-up |
| Capacity for exactly the normal load | It must work with one server less |
| Sessions in the memory of one server | In a shared store, so any server can answer |
| Only the average time | p99 |

## Task against the clock

*"A news site: 20,000 requests per second, 95 % of them for the 50 newest articles. Editors correct articles, and a correction must be visible within 30 seconds."* Design the way of reading.

```task
minutes: 20
- [1] I asked whether pages are personal (logged in) or the same for all
- [2] Same for all: CDN or cache in front, with numbers for what is left behind it
- [2] A TTL of at most 30 s, or deleting on change with the TTL as a safety net
- [2] Stampede for the top article prevented
- [1] Several servers, and enough of them if one fails
- [1] Health checks
- [1] What users see when the database is off: the old article is better than an error
```

## Exercises

1. 1,200 requests per second at peak, one server takes 400. How many servers do you need, if one may fail and none should be more than 70 % full in normal times?
2. Add a TTL with a random part to `Shop`, and show that 1,000 entries do not expire in the same second.
3. In what order do you write if the price changes: first delete from the cache and then write to the database, or the other way round? Find an order of events in which the wrong way keeps the old price.

<details><summary>Solution to exercise 1</summary>

```python
import math
peak, one = 1200, 400
print("70 % rule:", math.ceil(peak / (one * 0.7)), "| works with one less:", math.ceil(peak / one) + 1)
```

```text
70 % rule: 5 | works with one less: 4
```

Five, the larger of the two. With five, each has 240 (60 %). If one fails, four have 300 each (75 %).
</details>

<details><summary>Solution to exercise 2</summary>

```python
import random
from collections import Counter

random.seed(3)
def expiry(now, ttl=3600, spread=600):
    return now + ttl + random.uniform(0, spread)

fixed = Counter(3600 for _ in range(1000))
mixed = Counter(int(expiry(0)) for _ in range(1000))
print("without chance, most in one second:", max(fixed.values()))
print("with chance:   ", max(mixed.values()))
```

```text
without chance, most in one second: 1000
with chance:    6
```
</details>

<details><summary>Solution to exercise 3</summary>

Wrong way: (1) the writer deletes the entry. (2) A reader misses, and reads the *old* price from the database. (3) The writer stores the new price in the database. (4) The reader puts the old price into the cache. It stays there until the TTL. So: first the database, then delete. Even then a rare race remains (a reader that read before the write and stores after the deletion), and the TTL heals it.
</details>

## Read the source

[Redis documentation on key eviction](https://redis.io/docs/latest/develop/reference/eviction/), and [the paper by Facebook, "Scaling Memcache"](https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala), which describes the stampede in a real system.

```questions
[B] What does a load balancer do?
It spreads requests over several servers, notices with health checks which ones are sick, and leaves them out. So the system can grow and survive the failure of a server.
[B] What is a cache hit, a miss, and the hit rate?
Hit: the answer is in the cache. Miss: it is not, so the slow source is asked. The hit rate is the share of hits.
[B] What is cache-aside?
The application asks the cache first. On a miss, it reads from the database and stores the result in the cache. On a change, it writes to the database and deletes the entry.
[B] What is a TTL in a cache?
The time after which an entry expires. It limits how old data can get, and it heals forgotten deletions.
[I] What is a cache stampede, and how do you prevent it?
Many requests miss the same entry at the same moment and all ask the database. Let only one request fetch it while the others wait, spread the expiry times, renew popular entries before they expire, and limit the requests to the database.
[I] Why delete the cache entry after a write instead of updating it?
Two writers could update the cache in the wrong order and leave an old value. After a deletion, the next reader gets the current value from the database.
[I] When is "least connections" better than round robin?
When requests take very different times. Round robin sends new requests to a server that is still busy with slow ones.
[I] The hit rate falls from 99 to 98 percent. Is that bad?
For the database, yes. The misses rise from 1 to 2 percent, so its load doubles. Look at misses, not at hits.
[A] What do you do about a hot key?
One entry gets more requests than a single cache server can take. Keep it for a second or so in the memory of each app server, or store several copies under different keys and choose one at random.
[A] The health check includes the database. What can go wrong?
A short problem of the database makes all servers look sick at once, and the balancer removes all of them. The check for traffic should test the server itself. Problems of shared parts belong into monitoring and into the answers of the application.
```

```quiz
[
  {"q": "The hit rate is 95 percent, and the cache is suddenly empty. How much more work does the database get?", "options": ["5 percent more", "Twice as much", "20 times as much"], "answer": 2, "why": "It had 5 percent of the requests, and now gets 100 percent."},
  {"q": "What is the first step if a database is too slow?", "options": ["A cache", "Look at the queries and their indexes", "Sharding"], "answer": 1, "why": "One missing index is the most frequent reason, and the cheapest to repair."},
  {"q": "Why add a random part to the TTL?", "options": ["So that not all entries expire at the same moment", "To make the keys unique", "To save memory"], "answer": 0, "why": "Otherwise the database gets the load of all entries in one second."}
]
```
