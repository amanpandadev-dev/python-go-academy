Your app is a success. The database gets a larger machine, then the largest one that you can buy. Then it is full again. No machine is larger than the largest. From here on, the data must live on **several** machines.

There are two ways to do this, and they solve different problems: **copies** of the same data (replication) and **splitting** the data (sharding). Candidates mix them up all the time. You will not.

> **In one sentence:** "Replicas are copies: they help with reading and with failures; shards are parts: they help with writing and with size; and most large systems use both."

## The problem it solves

| The problem | Replicas (copies) | Shards (parts) |
| --- | --- | --- |
| Too many **reads** | Yes, each copy answers some | Yes |
| Too many **writes** | No, each copy must do every write | Yes |
| Too much **data** for one disk | No, each copy has everything | Yes |
| A machine **dies** | Yes, another one takes over | No, its part is gone, unless it has copies |

**An analogy.** A popular cookery book: the library buys five copies. Five people can read at the same time, and a lost one is no drama. A huge encyclopedia: volume A–F is on shelf 1, G–M on shelf 2. No shelf must carry everything, but you need to know which shelf to go to.

## Part 1: replicas

The usual form: one **leader** takes all writes. **Followers** copy its changes and answer reads.

```tree
writes -> leader --- changes ---> follower 1  <- reads
                 \-- changes ---> follower 2  <- reads
```

How does the leader confirm a write?

- **Asynchronous:** the leader says "saved" at once, and the copies follow. Fast. But if the leader dies in this moment, the last writes are lost.
- **Synchronous:** the leader waits until a follower has it, too. Safe, but slower, and if the follower is off, nothing goes on.
- **In between:** wait for *one* of several followers.

### Replication lag

The followers are always a little behind, mostly some milliseconds, sometimes minutes. This produces a mistake that every user hates: you change your profile picture, the page loads, and the *old* picture is there. You wrote to the leader and read from a follower.

```python
class Cluster:
    def __init__(self, lag):
        self.lag, self.leader, self.log, self.time, self.last_write = lag, {}, [], 0, {}

    def write(self, user, key, value):
        self.leader[key] = value
        self.log.append((self.time, key, value))
        self.last_write[user] = self.time

    def from_follower(self, key):
        value = None
        for when, k, v in self.log:
            if k == key and when + self.lag <= self.time: value = v
        return value

    def read(self, user, key):
        """Read your own writes: whoever wrote just now reads from the leader."""
        if self.time - self.last_write.get(user, -10**9) <= 5 * self.lag:
            return self.leader.get(key)
        return self.from_follower(key)

c = Cluster(lag=2)
c.write("asha", "photo", "old"); c.time = 100
c.write("asha", "photo", "new"); c.time = 101         # one time unit later, the copy does not have it yet
print("simple read of a follower:", c.from_follower("photo"))
print("Asha reads:", c.read("asha", "photo"), "| Ravi reads:", c.read("ravi", "photo"))
c.time = 110
print("later, Ravi reads:", c.read("ravi", "photo"))
```

```text
simple read of a follower: old
Asha reads: new | Ravi reads: old
later, Ravi reads: new
```

Asha sees her change at once. Ravi sees it a moment later, and does not even notice. This guarantee is called **read your own writes**. Mention it whenever you draw a read replica.

### If the leader dies

A follower becomes the new leader: **failover**. Three difficult points for the interview: How do we know that the leader is dead, and not just slow? (A timeout, and a majority must agree.) What about writes that the new leader does not have? (Lost, with asynchronous copying.) And what if the old leader comes back and believes that it is still in charge? That is **split brain**: two leaders, two truths. So the old one must be locked out before the new one starts.

## Part 2: shards

Now we cut the data. The most important decision is the **shard key**: by what do we cut?

| Way | Example | Good | Bad |
| --- | --- | --- | --- |
| By range | A–F, G–M, or by month | "All orders of March" is on one shard | All *new* data goes to the last shard: a hot spot |
| By hash | `hash(user_id)` | Even distribution | A range question must ask all shards |
| By a directory | A table says who lives where | Full control, large customers can move | The directory must never fail |

A good key has three properties: **many different values**, **even use**, and **the most frequent question needs only one shard**.

For a chat app: by `conversation_id`, because "show this conversation" is the main question. By `country` would be bad: few values, and India would explode. By `created_at` would be bad: all writes go to today.

### The price

Say it before the interviewer does:

- **Joins across shards** are slow or impossible.
- **Transactions across shards** are difficult.
- "The 10 most popular" must ask *all* shards and put the answers together (scatter and gather).
- Unique numbers cannot simply be counted up any more.

So sharding is the **last** step: first indexes, then a cache, then replicas, then a larger machine, then sharding. One modern machine goes surprisingly far.

## Consistent hashing

`hash(key) % 3` says which of three servers has the key. Simple, until you need a fourth one. Try it:

```visual
ring
```

With the division, about **three quarters** of all keys move when the fourth server comes. For a cache, that is a stampede. For a database, it is a night of copying. With the **ring**, only the part of the new server moves.

How the ring works: imagine a clock. Servers and keys get a place on it by their hash. A key belongs to the first server that comes **clockwise**. A new server takes over only a part of its neighbour.

With one point per server, the parts are unequal. So each server gets many points, called **virtual nodes**. Press "100" and look at the bars.

```python
import bisect, hashlib

def place(text):
    return int.from_bytes(hashlib.md5(text.encode()).digest()[:8], "big")

class Ring:
    def __init__(self, servers, points=100):
        self.points, self.ring = points, []
        for s in servers: self.add(s)

    def add(self, server):
        for i in range(self.points):
            bisect.insort(self.ring, (place(f"{server}#{i}"), server))

    def owner(self, key):
        i = bisect.bisect(self.ring, (place(key), ""))
        return self.ring[i % len(self.ring)][1]       # after the last point comes the first

keys = [f"user-{n}" for n in range(10_000)]
ring = Ring(["A", "B", "C"])
before = {k: ring.owner(k) for k in keys}
ring.add("D")
after = {k: ring.owner(k) for k in keys}
moved = [k for k in keys if before[k] != after[k]]
print(f"ring:     {len(moved) / len(keys):.0%} moved, all of them to {set(after[k] for k in moved)}")
print(f"division: {sum(place(k) % 3 != place(k) % 4 for k in keys) / len(keys):.0%} moved")
```

```text
ring:     25% moved, all of them to {'D'}
division: 75% moved
```

- `bisect` finds the next point on the ring with binary search, so it stays fast with thousands of points.
- `i % len(ring)` closes the circle.
- Python's own `hash()` for texts would be wrong here: it gives other values after each start of the program. All servers must agree.

Cassandra and DynamoDB work with this idea. Redis Cluster uses a relative: **16,384 fixed slots**. A key belongs to a slot for ever, and only slots move between servers. Many small parts and a list of who has which one: this is easier to control, and a good answer if you are asked for an alternative.

## Hot shards

Even a perfect hash does not help if *one* key is extremely popular. One star, one very large customer. Ideas: a cache in front, an own shard for this customer, or splitting the key: `star-0` to `star-9`, written at random and added up when reading.

## Unique ids without a central counter

If every shard counts 1, 2, 3, the numbers collide. A well-known solution is the "snowflake" id with 64 bits: time first, then the number of the machine, then a counter.

```python
class Ids:
    def __init__(self, machine):
        self.machine, self.last, self.count = machine, -1, 0
    def next(self, ms):
        self.count = self.count + 1 if ms == self.last else 0
        if self.count >= 4096: raise RuntimeError("more than 4096 ids in one millisecond: wait")
        self.last = ms
        return ms << 22 | self.machine << 12 | self.count      # 41 bits time, 10 machine, 12 counter

a, b = Ids(1), Ids(2)
ids = [a.next(1000), b.next(1000), a.next(1000), a.next(1001)]
print(ids, "unique:", len(set(ids)) == 4, "| later is larger:", ids[3] > max(ids[:3]))
```

```text
[4194308096, 4194312192, 4194308097, 4198502400] unique: True | later is larger: True
```

The ids are unique without asking anybody, and they are sorted by time, which is good for indexes. UUID version 7 follows the same idea and is the standard answer today.

## In the interview: how it sounds

**Interviewer:** "The orders table has five billion rows, and writes are getting slow. What now?"

**You:** "First, do we need all of it? Orders older than a year could move to cheaper storage, and with partitions by month inside one database, the indexes stay small. If the writes of today are still too many for one machine, I shard. The most frequent question is 'orders of this customer', so I take a hash of the customer id as the key. Then one customer's orders are on one shard, and a transaction for one order stays local. The price: 'all orders of today' must ask every shard, so for reports I copy the data into an analytics store. Each shard gets a replica, because more machines mean more failures."

## Common mistakes

| Mistake | Better |
| --- | --- |
| "Replicas help with writes" | Each copy must do every write |
| Sharding as the first idea | Index, cache, replicas, larger machine, then shards |
| Shard key = date | All writes hit the newest shard |
| Forgetting copies of the shards | 10 shards without copies fail 10 times as often |
| `hash % n` with a changing n | A ring, or fixed slots |

## Task against the clock

*"A fitness app stores the heartbeat of 5 million users, one value per second during training, on average 30 minutes per day."* Is one database enough? If not: choose a shard key and defend it.

```task
minutes: 15
- [2] Estimate: 9 billion values per day, about 100,000 writes per second
- [1] Conclusion: too many single writes for one machine. Splitting, and writing in groups
- [2] Key: user id (with a time part inside the shard), because the question is "show my training"
- [1] Why not the date: all writes would go to one shard
- [1] What gets harder: questions about all users
- [1] A copy of each shard
- [1] How to add machines later: ring or fixed slots
- [1] Old values can be summarized, for example one per minute after 30 days
```

## Exercises

1. Which problem is solved by what? (a) Nightly reports slow down the shop. (b) The disk is full. (c) The machine room has a power cut.
2. Add `remove(server)` to `Ring` and check that only the keys of the removed server move.
3. A leader with asynchronous copying dies. The new leader misses the last 20 orders. What do you tell the business, and what do you change?

<details><summary>Solution to exercise 1</summary>

(a) A read replica only for reports. (b) First remove or move old data. Then a larger disk, then shards. (c) A replica in another place, with a tested failover.
</details>

<details><summary>Solution to exercise 2</summary>

```python
import bisect, hashlib

def place(text): return int.from_bytes(hashlib.md5(text.encode()).digest()[:8], "big")

class Ring:
    def __init__(self, servers, points=100):
        self.ring = sorted((place(f"{s}#{i}"), s) for s in servers for i in range(points))
    def owner(self, key):
        return self.ring[bisect.bisect(self.ring, (place(key), "")) % len(self.ring)][1]
    def remove(self, server):
        self.ring = [p for p in self.ring if p[1] != server]

r = Ring("ABCD")
keys = [f"user-{n}" for n in range(5000)]
before = {k: r.owner(k) for k in keys}
r.remove("B")
moved = {before[k] for k in keys if before[k] != r.owner(k)}
print("keys moved away from:", moved, "| new owners:", sorted({r.owner(k) for k in keys if before[k] == "B"}))
```

```text
keys moved away from: {'B'} | new owners: ['A', 'C', 'D']
```

The work of B is shared by *all* others, because its 100 points were scattered around the ring. With one point, a single neighbour would get everything.
</details>

<details><summary>Solution to exercise 3</summary>

Honest answer: these 20 orders were confirmed to customers, and we do not have them. They may be in the log of the old leader, so do not delete it. Compare with the payment provider and repair by hand. For the future: at least one follower must confirm each order before we say "saved". This costs some milliseconds per order. For likes and views, asynchronous copying can stay.
</details>

## Read the source

[PostgreSQL on replication](https://www.postgresql.org/docs/current/high-availability.html), [Redis Cluster and its slots](https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/), and the paper that made the ring famous, [Dynamo by Amazon](https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf).

```questions
[B] What is the difference between replication and sharding?
Replication stores the same data on several machines and helps with reads and failures. Sharding stores different parts on different machines and helps with writes and size.
[B] What does the leader do, and what do the followers do?
The leader takes all writes and sends the changes to the followers. The followers copy them and can answer reads.
[B] What is replication lag?
The time by which a follower is behind the leader. In this time, a read from the follower can give an old value.
[B] What makes a good shard key?
Many different values, even use, and the most frequent question needs only one shard.
[I] A user changes a setting and sees the old value after reloading. Why, and what helps?
The write went to the leader and the read to a follower that is behind. After a write, let this user read from the leader for a short time, or wait until the follower has reached the position of the write.
[I] What is the difference between synchronous and asynchronous replication?
Synchronous: a write is confirmed only when a follower has it, so nothing is lost, but writing is slower and depends on the follower. Asynchronous: confirmed at once, and the last writes can be lost in a failure.
[I] Which problem does consistent hashing solve?
With hash modulo n, nearly all keys move when n changes. On a ring, a new server only takes over keys from its neighbours, about 1/n of all.
[I] What are virtual nodes for?
Each server gets many points on the ring. So the parts become more equal, and when a server fails, its work is spread over all others.
[A] What is split brain, and how is it prevented?
After a network problem, two machines believe that they are the leader and both accept writes. Prevention: only a majority may choose a leader, each leadership has a number that grows, and storage refuses writes with an old number (fencing).
[A] One customer causes 40 percent of the load of a shard. What are your options?
Give this customer an own shard through a directory, split the customer's data with a second part of the key, put a cache in front for reads, or limit the rate. The choice depends on whether the load is reading or writing.
```

```quiz
[
  {"q": "The database cannot keep up with writing. What helps?", "options": ["More read replicas", "Sharding", "A CDN"], "answer": 1, "why": "Every replica must do all writes as well. Only splitting reduces the writes per machine."},
  {"q": "With hash % n, you go from 9 to 10 servers. About how many keys move?", "options": ["10 percent", "50 percent", "90 percent"], "answer": 2, "why": "A key stays only if both remainders are equal, which is true for about one in ten."},
  {"q": "What is a bad shard key for an app that records events?", "options": ["Hash of the user id", "The date", "The device id"], "answer": 1, "why": "All new events would go to the same shard."}
]
```
