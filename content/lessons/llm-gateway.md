Your company has five products that use language models. Each team has its own key, its own retry code and its own idea of logging. One Friday, a script with a small mistake runs in a circle and spends the budget of a month in one night. Nobody can say which team it was, and the provider blocks the shared key, so all five products stop.

The answer to this Friday is a **gateway**: one door through which all calls go. "Design an LLM gateway" is a popular question for AI engineers with some experience, because it mixes classic backend work with the special problems of models.

> **In one sentence:** "A gateway is one door in front of several models: it knows who is calling, limits them, answers repeats from a cache, switches to another model when one fails, and writes down the cost."

If you do not know the general method yet, read [the six steps of a system design interview](#py-design-method) first. This lesson uses them.

## Play with the finished design

Before you read on: raise the traffic until something turns red. Then switch off Model A. Then the cache. Then the gateway.

```visual
lab-gateway
```

You found three facts that you will need in the interview. A fallback works only if it has **enough room** for the whole traffic. The cache protects money *and* capacity. And the gateway itself is now the most important machine in the company.

## Step 1: clarify the task

| Question | Assumed answer | What it changes |
| --- | --- | --- |
| Who calls it? | 5 internal products, 20 developers | Keys per team, not per end user |
| Which models? | Two providers, later one of our own | One common request format |
| How much traffic? | 60 requests per second at peak | A few machines are enough |
| Is streaming needed? | Yes, for chat | Fallback only before the first word |
| May prompts be stored? | Not the ones with customer data | Logs without text by default |

**Goals:** adds less than 20 ms, keeps working when one provider is down, and no team can spend more than its budget.

## Step 2: estimate

```python
peak, average_share = 60, 0.3                         # requests per second; the average is 30 % of the peak
per_day = peak * average_share * 86_400
tokens_in, tokens_out = 1_500, 400
price_in, price_out = 250, 1_250                      # rupees per million tokens, invented for this example

cost = per_day * (tokens_in * price_in + tokens_out * price_out) / 1e6
print(f"{per_day:,.0f} requests per day, {cost:,.0f} rupees per day")
print(f"open at the same time at peak: {peak * 4:.0f} requests, if an answer takes 4 s")
print(f"30 % from the cache saves {0.3 * cost:,.0f} rupees per day")
```

```text
1,555,200 requests per day, 1,360,800 rupees per day
open at the same time at peak: 240 requests, if an answer takes 4 s
30 % from the cache saves 408,240 rupees per day
```

What do the numbers say? The request rate is small. But 240 requests are open at the same time, because models are slow. So the gateway must **wait cheaply**: with `asyncio` in Python or goroutines in Go, not with one operating system thread per request. And the money is large, so limits and the cache pay for themselves.

(Little's law: open requests = requests per second × seconds per request. Learn it. It is useful in every design interview.)

## Step 3: the path of a request

```tree
app -> [1 who are you?] -> [2 may you?] -> [3 seen before?] -> [4 which model?] -> provider
            key              limit, budget       cache              route, retry, fallback
                                                                         |
app <--------------------------- answer <------------------ [5 write down: tokens, cost, time]
```

The order matters. Cheap checks come first. The limit comes before the cache, so that a wild script is stopped even if it repeats one question. Now we build each box.

## Box 1: keys

Applications never see the provider's key. Each team gets its own key *from us*. The gateway stores only a hash of it, so a stolen database is useless.

```python
import hashlib, secrets

teams = {}                                            # hash of the key -> team

def new_key(team):
    key = "gw_" + secrets.token_urlsafe(24)
    teams[hashlib.sha256(key.encode()).hexdigest()] = {"team": team, "active": True}
    return key                                        # shown once, never stored

def who(key):
    entry = teams.get(hashlib.sha256(key.encode()).hexdigest())
    return entry["team"] if entry and entry["active"] else None

key = new_key("search")
print(who(key), who("gw_guess"))
for entry in teams.values():
    entry["active"] = False                           # one team blocked, and all others continue
print(who(key))
```

```text
search None
None
```

A simple SHA-256 is enough here, because the key is long and random. For passwords, which people choose, you need a slow function such as Argon2.

## Box 2: limits

The classic tool is the **token bucket**. Imagine a bucket with room for 5 coins. Every second, 2 new coins fall in. Each request takes one. An empty bucket means: wait. So short bursts are fine, and the long-term rate is limited.

```python
class Bucket:
    def __init__(self, rate, size, now):
        self.rate, self.size, self.coins, self.last = rate, size, size, now

    def take(self, now, cost=1):
        self.coins = min(self.size, self.coins + (now - self.last) * self.rate)
        self.last = now
        if self.coins >= cost:
            self.coins -= cost
            return 0                                  # go ahead
        return (cost - self.coins) / self.rate        # seconds to wait

b = Bucket(rate=2, size=5, now=0)
print("burst at second 0:", [b.take(0) for _ in range(7)])
print("one second later: ", [b.take(1) for _ in range(3)])
```

```text
burst at second 0: [0, 0, 0, 0, 0, 0.5, 0.5]
one second later:  [0, 0, 0.5]
```

The five requests of the burst pass, then the caller hears "wait half a second", which goes into the HTTP answer as `429` with a `Retry-After` header.

For models, requests are the wrong unit. One request can have 100 tokens or 100,000. So use a **second bucket that counts tokens**. The length of the answer is not known at the start, so take the maximum that the caller allows, and give back what was not used.

With several copies of the gateway, the buckets must live in one place, usually Redis, and "read, calculate, write" must be one step (a Lua script). Otherwise two copies spend the same coin.

The same bucket in Go needs a lock, because many goroutines use it at once:

```go
package main

import (
	"fmt"
	"sync"
	"time"
)

type Bucket struct {
	mu          sync.Mutex
	rate, coins float64
	size        float64
	last        time.Time
}

// Take returns how long the caller must wait. Zero means: go ahead.
func (b *Bucket) Take(now time.Time, cost float64) time.Duration {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.coins = min(b.size, b.coins+now.Sub(b.last).Seconds()*b.rate)
	b.last = now
	if b.coins >= cost {
		b.coins -= cost
		return 0
	}
	return time.Duration((cost - b.coins) / b.rate * float64(time.Second))
}

func main() {
	start := time.Now()
	b := &Bucket{rate: 2, size: 5, coins: 5, last: start}
	var wg sync.WaitGroup
	var mu sync.Mutex
	passed := 0
	for range 100 { // 100 callers at the same moment
		wg.Go(func() {
			if b.Take(start, 1) == 0 {
				mu.Lock()
				passed++
				mu.Unlock()
			}
		})
	}
	wg.Wait()
	fmt.Println("passed:", passed, " next one waits:", b.Take(start, 1))
}
```

```text
passed: 5  next one waits: 500ms
```

## Box 3: the cache

The safe version stores the answer under a key made of **everything that influences it**.

```python
import hashlib, json

def cache_key(team, request):
    relevant = {k: request.get(k) for k in ("model", "messages", "temperature", "max_tokens", "tools")}
    text = json.dumps([team, relevant], sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(text.encode()).hexdigest()[:12]

a = {"model": "a", "messages": [{"role": "user", "content": "Opening hours?"}], "temperature": 0}
b = {"temperature": 0, "messages": a["messages"], "model": "a"}       # same content, other order
print(cache_key("search", a) == cache_key("search", b))
print(cache_key("search", a) == cache_key("support", a))              # other team: no sharing
print(cache_key("search", a) == cache_key("search", {**a, "temperature": 1}))
```

```text
True
False
False
```

Why is the team part of the key? Because an answer can contain data that another team must not see. Say this in the interview.

A **semantic cache** goes further and also accepts *similar* questions, with embeddings. It finds more, but "How do I cancel my order?" and "How do I cancel my account?" are similar, and their answers are not. Use it only for harmless topics, with a high threshold, and measure the wrong hits.

## Box 4: retry, fallback, circuit breaker

First decide what kind of error it is:

| Error | Do this |
| --- | --- |
| Timeout, connection broken, 5xx | Try again once, after a short random wait, then use the other model |
| 429 from the provider | Respect its `Retry-After`, or use the other model now |
| 400, bad request | Do **not** repeat. It will fail everywhere. Tell the caller |
| 401, our key is wrong | Do not repeat. Wake somebody up |

If a provider is down, asking it first each time costs seconds. A **circuit breaker** remembers: after some failures it skips this provider for a while, then lets one request test it.

```python
import asyncio

class Breaker:
    def __init__(self, limit=3, pause=30):
        self.limit, self.pause, self.fails, self.open_until = limit, pause, 0, 0
    def allows(self, now):
        return now >= self.open_until
    def report(self, ok, now):
        self.fails = 0 if ok else self.fails + 1
        if self.fails >= self.limit:
            self.open_until = now + self.pause

class BadRequest(Exception): pass

async def ask(models, breakers, prompt, now, timeout=0.05):
    tried = []
    for name, call in models:
        if not breakers[name].allows(now):
            tried.append(f"{name}: skipped"); continue
        try:
            answer = await asyncio.wait_for(call(prompt), timeout)
            breakers[name].report(True, now)
            return answer, tried + [f"{name}: ok"]
        except BadRequest:
            raise                                     # the caller's mistake: no fallback
        except (TimeoutError, ConnectionError) as e:
            breakers[name].report(False, now)
            tried.append(f"{name}: {type(e).__name__}")
    raise RuntimeError(f"no model answered: {tried}")

async def slow_model(prompt): await asyncio.sleep(1)  # hangs, as real outages often do
async def good_model(prompt): return "Tea is a drink."

async def main():
    models, breakers = [("A", slow_model), ("B", good_model)], {"A": Breaker(), "B": Breaker()}
    for second in (0, 1, 2, 3, 40):
        answer, tried = await ask(models, breakers, "What is tea?", now=second)
        print(f"second {second:2}: {answer}  {tried}")

asyncio.run(main())
```

```text
second  0: Tea is a drink.  ['A: TimeoutError', 'B: ok']
second  1: Tea is a drink.  ['A: TimeoutError', 'B: ok']
second  2: Tea is a drink.  ['A: TimeoutError', 'B: ok']
second  3: Tea is a drink.  ['A: skipped', 'B: ok']
second 40: Tea is a drink.  ['A: TimeoutError', 'B: ok']
```

At second 3, the gateway no longer wastes time on A. At second 40 it tests A again. It still hangs, so the pause starts anew.

**Streaming** adds one rule: you can change the model only *before the first word* was sent. After that, the user has already seen half a sentence. End with a clear error, or let the user ask again.

## Box 5: write it down

For each request: time, team, model, tokens in and out, cost, duration, cache hit, fallback used, and an id that also appears in the answer. **Not the text**, unless a team has agreed, because prompts contain personal data. From this table come the bill per team, the alarm "cost today is three times yesterday's", and the answer to "why was it slow?".

Write the log after the answer has been sent, through a queue. A slow log database must never slow down the answers.

## Step 5: break your own design

| What happens | Our answer |
| --- | --- |
| The gateway is down | At least 3 copies in different zones behind a load balancer. They keep no state |
| Redis is down | A decision: let requests through with a small local limit. For most internal tools this is better than stopping everything |
| Provider A is down | Breaker, then B. B must have a quota for *all* the traffic, agreed before the bad day |
| One team runs wild | Its own bucket is empty. The others notice nothing |
| B answers differently from A | Prompts are tested with both models before a release |

## Step 6: buy or build?

Say it yourself before the interviewer asks: there are finished gateways, open source and paid. "I would first try a finished one, because keys, limits and logs are not our special skill. I would build only if our rules about data do not allow it." This sentence shows judgement. You must still understand the parts, because you will operate them.

## In the interview: how it sounds

**Interviewer:** "Your gateway is a single point of failure. Isn't it better without one?"

**You:** "Without it, we have five single points of failure: each product with its own key, own retries, and no overview. With it, we have one, and we can make that one strong. It keeps no state, so I run three copies in different zones. For the worst case, the client library can call a provider directly with an emergency key that has a very small budget. I would discuss this door with the security team, because it goes around the logs."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Retry at every level: client 3 times, gateway 3 times, library 3 times | 27 calls for one question. Retry in one place |
| Limit by requests only | Also limit tokens and money |
| A cache key without the system prompt, temperature or tools | Everything that changes the answer belongs to the key |
| No timeout | A hanging provider fills the gateway with open requests |
| Storing all prompts "for later" | Store numbers. Store text only with a reason and an end date |

## Task against the clock

*"Design a gateway for 200 developers. Three providers. One team works with medical data that must stay in India."* Draw the boxes, and talk while you draw.

```task
minutes: 35
- [2] I asked questions first, at least about traffic, streaming and data rules
- [2] An estimate that includes requests open at the same time, or cost
- [1] Own keys per team, provider keys hidden
- [2] Limits with a token bucket, and shared state for several copies
- [1] Cache key with team and all settings
- [2] Timeout, one retry, fallback, breaker, and errors that are not repeated
- [2] Medical team: routing by rule, only to models in the allowed region, and **no** fallback outside it
- [1] Logs without text, cost per team
- [1] I named the gateway as a risk and said how to protect it
- [1] Buy or build
```

## Exercises

1. A caller may send 60,000 tokens per minute. It sends one request with 80,000. What does the bucket above do, and what should it do?
2. Write `cost_report(rows)`: for rows `(team, model, tokens_in, tokens_out)`, return the cost per team, highest first.
3. The fallback model has a quota of 20 requests per second, and the peak is 60. Provider A fails at the peak. What do you do with the other 40?
4. The team wants to cache answers for the question "What is the status of my order?". What do you say?

<details><summary>Solution to exercise 1</summary>

With `size = 60_000`, the bucket never has 80,000 coins, so it tells the caller to wait, and after waiting it says the same again, for ever. Refuse such a request at once with a clear message: "80,000 is more than your limit of 60,000 per minute". An error that cannot go away by waiting must not look like "try again later".
</details>

<details><summary>Solution to exercise 2</summary>

```python
from collections import Counter

PRICE = {"a": (250, 1250), "b": (400, 1600)}          # rupees per million tokens, invented

def cost_report(rows):
    total = Counter()
    for team, model, tokens_in, tokens_out in rows:
        price_in, price_out = PRICE[model]
        total[team] += (tokens_in * price_in + tokens_out * price_out) / 1e6
    return [(team, round(cost, 2)) for team, cost in total.most_common()]

print(cost_report([("search", "a", 900_000, 100_000), ("support", "b", 500_000, 400_000), ("search", "a", 100_000, 20_000)]))
```

```text
[('support', 840.0), ('search', 400.0)]
```

An unknown model raises a `KeyError`. That is good: a new model without a price should be noticed, not counted as free.
</details>

<details><summary>Solution to exercise 3</summary>

Decide by importance. Give each team a class: chat with customers first, internal tools next, nightly jobs last. Nightly work goes into a queue and runs later. Internal tools get a clear 429 with a time. Chat gets the 20 places. In addition, use a third, smaller model for simple questions. The real mistake happened earlier: the quota was never tested. Switch A off on purpose once a month, on a quiet morning.
</details>

<details><summary>Solution to exercise 4</summary>

No. The question is the same, and the right answer is different for each customer and changes with time. A cache with this text as a key would show one customer the order of another. Cache only what is true for everybody, such as opening hours, and let the order status come from the order system.
</details>

```questions
[B] What is an LLM gateway?
One service between applications and model providers. It checks keys, limits usage, caches answers, repeats or switches when a provider fails, and records cost and time.
[B] Why should applications not hold the provider's key?
If one application leaks it, everybody is affected, and nobody knows who used it. With own keys per team you can limit, count and block each one separately.
[B] How does a token bucket work?
Coins fall into a bucket at a fixed rate up to a maximum. Each request takes coins. If there are not enough, the caller waits. So bursts are possible, but the average is limited.
[I] Why are requests per minute not enough as a limit for language models?
The work and the cost depend on tokens. One request can be a thousand times larger than another, so tokens and money need their own limits.
[I] What belongs in the key of an exact cache?
Everything that changes the answer: model, all messages with the system prompt, settings such as temperature, tools, and the team or user group whose data may be in the answer.
[I] Which errors should be repeated, and which not?
Repeat timeouts, broken connections and 5xx, once, with a random wait. Follow Retry-After for 429. Never repeat 400 or 401, because the result will be the same.
[I] What does a circuit breaker do that retries do not?
It remembers. After several failures it stops asking a broken provider for some time, so requests do not lose seconds and the provider can recover. Then it lets single requests test whether it works again.
[A] How do you do a fallback while streaming?
Only before the first token was sent. So wait for the first token with a short timeout, then start sending. If the stream breaks later, end with a clear error, because another model would continue differently.
[A] How do you enforce limits with five copies of the gateway?
Keep the counters in shared storage such as Redis and update them in one atomic step, for example a Lua script. To save calls, each copy can reserve small portions. Decide in advance whether requests pass or stop when Redis is down.
[A] When is a semantic cache dangerous?
When small differences in wording mean different answers, when answers are personal, or when facts change. It needs a high threshold, a separation by user group, an expiry time, and regular checks of a sample of hits.
```

```quiz
[
  {"q": "60 requests per second, each takes 4 seconds. How many are open at the same time?", "options": ["15", "60", "240"], "answer": 2, "why": "Little's law: 60 x 4 = 240."},
  {"q": "The provider answers 400 (bad request). What should the gateway do?", "options": ["Try three more times", "Send it to the fallback model", "Give the error to the caller"], "answer": 2, "why": "The request itself is wrong. Repeating costs time and money."},
  {"q": "Why is the team part of the cache key?", "options": ["To make the key longer", "So that one team never gets an answer with data of another", "To count requests"], "answer": 1, "why": "A shared answer can leak data."},
  {"q": "Provider A fails, and B has a third of the needed quota. What was the mistake?", "options": ["The fallback was never planned for the full load", "The timeout was too short", "The cache was missing"], "answer": 0, "why": "A fallback without room only moves the outage."}
]
```
