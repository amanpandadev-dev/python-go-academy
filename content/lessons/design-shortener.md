`https://tiny.example/x7Kq2` is short enough for a poster, a text message, or a QR code. Behind it hides an address with 200 characters. "Design a URL shortener" is the first case in most collections, because it looks tiny and touches everything: ids, storage, caches, queues, failures and abuse.

This lesson plays the whole interview, with the plan from [A method, and quick sums](#iv-sd-method). Try it yourself for ten minutes before you read on.

> **In one sentence:** "It is a very large table from short codes to addresses, with a hundred reads for each write, so the design is about unique codes, a cache in front of the table, and counting clicks without slowing down the answer."

## The finished design

4,000 clicks per second. Switch off the parts, one after the other, and find out which one hurts least.

```visual
lab-shortener
```

The **click queue** hurts least: links go on working, only the counting stops. That is a *decision*, not an accident. We come back to it.

## Step 1: questions

| You ask | Assumed answer | What it changes |
| --- | --- | --- |
| How many new links, how many clicks? | 100 million new ones per month, 100 clicks for each | Reading decides |
| How long do links live? | 5 years by default | Size of the storage |
| Own names, such as `/sale`? | Yes | Collisions with a clear error |
| Statistics? | Clicks per day, a minute late is fine | Can go into a queue |
| May a link be changed later? | No, but it can be blocked | Caching is easy |

**Goals:** the answer in under 50 ms on the server. A link must *never* lead to a wrong address. The service is more important than its statistics.

## Step 2: estimate

```python
new_per_month, clicks_each, years = 100_000_000, 100, 5
seconds = 30 * 86_400
writes = new_per_month / seconds
print(f"writes: {writes:.0f} per second, clicks: {writes * clicks_each:,.0f} per second, peak about {3 * writes * clicks_each:,.0f}")
links = new_per_month * 12 * years
print(f"links after {years} years: {links / 1e9:.0f} billion, {links * 500 / 1e12:.0f} TB with 500 bytes each")
for n in (5, 6, 7):
    print(f"{n} characters: {62 ** n:,} codes")
```

```text
writes: 39 per second, clicks: 3,858 per second, peak about 11,574
links after 5 years: 6 billion, 3 TB with 500 bytes each
5 characters: 916,132,832 codes
6 characters: 56,800,235,584 codes
7 characters: 3,521,614,606,208 codes
```

What follows from it:

- 40 writes per second are nothing. 12,000 clicks per second at peak are too many for one simple database, but easy for a cache.
- 6 billion links need **7 characters** (3.5 trillion codes). With 6 characters, there are 57 billion codes. That would be enough, but more than a tenth of them would be in use, so codes would be easy to guess, and random ones would often collide.
- 3 TB fit on one machine. We need copies for safety, but no shards yet. *Say this.* It shows that you do not split without a reason.

## Step 3: interface and data

```tree
POST /links   { "url": "https://...", "name": "sale" }   -> 201 { "short": "https://tiny.example/x7Kq2ab" }
GET  /x7Kq2ab                                            -> 302, Location: https://...
```

**301 or 302?** The favourite detail question. 301 means "moved for good": browsers remember it and never ask us again. That saves load, but we cannot count or block the link any more. 302 means "for now": each click comes to us. With statistics and blocking, choose **302**.

The table: `code` (primary key), `url`, `user_id`, `created_at`, `expires_at`, `blocked`. One question, "give me the row for this code", always by the primary key. So PostgreSQL works, and so does any key-value store.

## Step 4: where do the codes come from?

This is the heart of the interview. Three ways:

| Way | Good | Bad |
| --- | --- | --- |
| **Hash** of the address, first 7 characters | Same address, same code | Collisions must be checked. Two users share a link |
| **Counter** in base 62 | Never a collision, short | Codes can be guessed: after `abc1` comes `abc2` |
| **Random** 7 characters | Cannot be guessed | Rare collisions: try to insert, and repeat |

**Base 62** writes a number with 62 signs in place of 10: 0–9, a–z, A–Z.

```python
import string
SIGNS = string.digits + string.ascii_lowercase + string.ascii_uppercase

def encode(n):
    if n == 0: return SIGNS[0]
    out = ""
    while n:
        n, rest = divmod(n, 62)
        out = SIGNS[rest] + out
    return out

def decode(code):
    n = 0
    for sign in code: n = n * 62 + SIGNS.index(sign)
    return n

for n in (0, 61, 62, 125, 6_000_000_000):
    print(n, "->", encode(n), "->", decode(encode(n)))
```

```text
0 -> 0 -> 0
61 -> Z -> 61
62 -> 10 -> 62
125 -> 21 -> 125
6000000000 -> 6y3o5y -> 6000000000
```

A counter in the database would be one place that every write needs. The trick: each app server fetches a **block** of 1,000 numbers, and uses them up in memory. If it crashes, some numbers are lost, and nobody misses them.

How probable is a collision with random codes?

```python
import secrets, string
SIGNS = string.digits + string.ascii_letters

used, codes = 6_000_000_000, 62 ** 7
print(f"a new random code is taken with a probability of {used / codes:.2%}")
print(f"three times in a row: 1 in {round((codes / used) ** 3):,}")

class Links:
    def __init__(self): self.rows = {}
    def add(self, url, name=None, make=lambda: "".join(secrets.choice(SIGNS) for _ in range(7))):
        if name:
            if name in self.rows: raise ValueError("this name is taken")
            self.rows[name] = url; return name
        for _ in range(5):
            code = make()
            if code not in self.rows:                 # in the database: INSERT, and a unique key decides
                self.rows[code] = url; return code
        raise RuntimeError("no free code found")

links = Links()
unlucky = iter(["aaaaaaa", "aaaaaaa", "bbbbbbb"])
print(links.add("https://one.example", make=lambda: next(unlucky)), links.add("https://two.example", make=lambda: next(unlucky)))
```

```text
a new random code is taken with a probability of 0.17%
three times in a row: 1 in 202,195,613
aaaaaaa bbbbbbb
```

**My choice:** random codes. Links to private documents must not be guessable, and collisions are rare. Important: do not "check, then insert", because of [the race](#iv-os-locks) between the two. Insert, and let the unique key of the database decide.

## Step 5: make reading fast

```tree
click -> load balancer -> app -> cache --hit--> 302
                           |        \--miss--> database copy -> fill the cache -> 302
                           \--> click queue -> worker -> statistics
```

**Cache.** Links do not change, which is a gift: no trouble with old values, except when a link is blocked. Clicks are very unequal: a few links get nearly all of them. How large must the cache be? Let us measure it with a typical distribution:

```python
import random
from collections import OrderedDict
from itertools import accumulate

def hit_rate(links, room, steep, clicks=40_000, seed=1):
    random.seed(seed)
    weights = list(accumulate(1 / (rank + 1) ** steep for rank in range(links)))   # place 1 is the most popular
    cache, hits = OrderedDict(), 0
    for link in random.choices(range(links), cum_weights=weights, k=clicks):
        if link in cache:
            hits += 1
            cache.move_to_end(link)
        else:
            cache[link] = True
            if len(cache) > room: cache.popitem(last=False)
    return hits / clicks

for share in (0.01, 0.1):
    room = int(20_000 * share)
    print(f"room for {share:3.0%} of the links: {hit_rate(20_000, room, 1.0):.0%} hits, with a few very popular links {hit_rate(20_000, room, 1.3):.0%}")
```

```text
room for  1% of the links: 43% hits, with a few very popular links 80%
room for 10% of the links: 69% hits, with a few very popular links 92%
```

One tenth of the links gives most of the hits. How many exactly depends on how unequal the clicks are, and that is an *assumption*. Say so, and say that you would measure it. The picture above assumes 95 %. Also plan for the worse case: with 70 % hits, 30 % of 4,000 clicks still reach the database, so 1,200 per second. These are simple reads by primary key, and two or three copies of the database can share them.

**Counting clicks.** `UPDATE links SET clicks = clicks + 1` on each click would turn 12,000 reads into 12,000 *writes*, all on the same few rows. So: the app puts a message into a queue and answers at once. Workers collect the messages and write "link x7Kq2ab: 4,812 clicks in this minute" as *one* row.

And if the queue is off? Then the app **does not wait**. The click is not counted, and the link works. For statistics this is right. For *billing* by clicks it would be wrong, and you would choose differently.

## Step 6: failures and abuse

| What happens | Our answer |
| --- | --- |
| The cache is empty | Only one request per code fetches from the database. The copies can take the rest for a while |
| The leader database is off | No new links for some minutes. All old ones work from the copies |
| Somebody creates links to fraud pages | Check addresses against known lists, limit new links per user, block afterwards |
| Somebody tries all codes | 7 random characters, and a limit per IP address |
| A code that does not exist, a million times | Cache "does not exist" for a short time |
| A link to our own service | Refuse it. Otherwise it goes in a circle |

**Blocking** is the only change, so it needs care: delete the entry from the cache, and give all entries a TTL, for example 10 minutes. So a blocked link is dead after 10 minutes at the latest, even if the deletion was lost.

**Growing.** Say it, but do not build it: "If we get ten times as many links, I would shard by the code. The code is random, and each question needs only one shard, so it is an ideal key."

## In the interview: how it sounds

**Interviewer:** "Two users shorten the same address. Do they get the same code?"

**You:** "I would give them two different ones. With one shared code, the statistics of both would be mixed, and if one deletes the link, the other loses it. It costs some storage, 500 bytes per link, which our estimate can take. If saving storage was more important and there were no users and statistics, a hash of the address would be good."

## Common mistakes

| Mistake | Better |
| --- | --- |
| Twenty minutes on base 62 | It is a detail. Explain it in one minute |
| 301, together with "we count each click" | 302 |
| Sharding at 3 TB and 40 writes per second | Copies and a cache |
| Counting in the same step as answering | Queue, and grouped writing |
| Check whether the code is free, then insert | Insert, and the unique key decides |
| No word about abuse | Short links are loved by spammers |

## Task against the clock

Do the same for a **paste service**: users store texts of up to 1 MB and get a link. Texts can be private, and disappear after a time that the user chooses.

```task
minutes: 35
- [1] Questions: size, number, how long, private?
- [2] Estimate, with the conclusion that the *texts* decide the storage
- [2] Texts in object storage, only the data about them in the database
- [1] Codes that cannot be guessed, because private texts depend on them
- [2] Expiry: check it when reading, **and** delete in the background
- [1] Cache or CDN for popular public texts, never for private ones without a check
- [1] Limits against abuse: size, number per user
- [2] One request told from left to right, and one failure
```

## Exercises

1. Why is a counter that starts at 1 a problem for a company that wants to keep its number of customers secret?
2. Write a function that counts clicks in groups: `add(code)` collects, `flush()` returns one line per code and starts from zero.
3. The marketing team wants to change the target of a link that is already printed on posters. What changes in the design?

<details><summary>Solution to exercise 1</summary>

Anybody can create one link today and one next week. The difference of the two codes is the number of links in between. Invoice numbers have the same problem. Random codes, or a counter that is scrambled with a secret, solve it.
</details>

<details><summary>Solution to exercise 2</summary>

```python
from collections import Counter

class Clicks:
    def __init__(self): self.now = Counter()
    def add(self, code): self.now[code] += 1
    def flush(self):
        done, self.now = self.now, Counter()          # exchange first, so that no click falls in between
        return done.most_common()

c = Clicks()
for code in ["a", "b", "a", "a", "c", "b"]: c.add(code)
print(c.flush(), c.flush())
```

```text
[('a', 3), ('b', 2), ('c', 1)] []
```

If the program crashes before `flush` has stored the lines, these clicks are lost, unless they are confirmed in the queue only after storing. Then they can be counted twice. Choose which mistake is better. For statistics, both are fine.
</details>

<details><summary>Solution to exercise 3</summary>

Links can change now, so caches can be wrong. 302 must stay (never 301). On a change: write to the database, delete from the cache, and keep the TTL as a safety net, so say "a change is visible after 10 minutes at the latest". Keep a history of who changed what, because a printed code that leads to a new address is interesting for attackers.
</details>

```questions
[B] What does a URL shortener store?
A table from a short code to the long address, with the owner, the creation time, an expiry time and a flag for blocked links.
[B] What is the difference between the status codes 301 and 302 here?
301 is permanent: browsers remember it and do not ask again, so clicks cannot be counted. 302 is temporary: every click reaches the service.
[B] Why 7 characters?
With 62 signs, 7 places give about 3.5 trillion codes. That is enough for billions of links, and so sparse that codes cannot be guessed and random ones hardly collide.
[I] How do you create unique codes on several servers without asking a central counter each time?
Random codes with a unique key in the database, or each server fetches a block of numbers from a counter and uses it up in memory.
[I] Why not increase a counter in the database on each click?
It turns every read into a write, and popular links hit the same row. Send clicks to a queue and write sums per minute.
[I] Which part may fail without the user noticing?
The click counting. Reading links must not depend on it, so the app sends the event without waiting for it.
[I] How do you prevent two users from getting the same own name, such as "sale"?
The name is the primary key. Both try to insert, one succeeds, and the other gets an error, which becomes "this name is taken". No check beforehand is needed.
[A] The service must work in India and in Europe with low delay. What do you change?
Copies of the database and caches in both regions, and routing to the nearest. Reads are local, because links hardly change. Writes go to one leader, which costs some 100 ms, or each region creates codes from its own range. New links need a moment to reach the other region: on a miss, ask the leader once.
[A] How would you delete expired links?
Check the expiry on each read, so that correctness does not depend on the cleaning. In addition, delete in small portions in the background, or use partitions by month and drop whole ones.
```

```quiz
[
  {"q": "100 clicks for each new link. What does the design need most?", "options": ["Fast reading through a cache", "Many shards for writing", "A larger queue"], "answer": 0, "why": "Reading decides. Writing is tiny."},
  {"q": "Marketing wants exact click numbers. Which status code?", "options": ["301", "302", "404"], "answer": 1, "why": "With 301, browsers remember the target and do not come back."},
  {"q": "The click queue is off. What should a click on a link do?", "options": ["Wait until the queue is back", "Show an error", "Lead to the target without counting"], "answer": 2, "why": "The link is more important than its statistics."}
]
```
