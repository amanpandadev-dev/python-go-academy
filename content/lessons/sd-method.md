"Design Instagram." You have 45 minutes. Two thousand engineers have worked on the real one for more than ten years. So nobody expects you to finish. What, then, is tested?

The interviewer wants to see how you *think* with a colleague about a large, unclear task: do you ask, do you calculate, do you know what a choice costs? This lesson gives you a plan for the 45 minutes, and the small sums that make your answers believable. All later design lessons use it.

> **In one sentence:** "First I find out what is needed, then I estimate the size, draw the simplest thing that works, look for the part that breaks first, and improve exactly that."

## Start with the simplest system

One server, one database. Raise the traffic. Which box turns red first, and at which number?

```visual
lab-web
```

It is the database, at 100 requests per second, although the app server could do 150. Why? Each request makes 3 queries. **The weakest part decides**, and it is not always the one you look at. Your whole job in this round is to find the next weakest part, again and again.

## The problem it solves

Without a plan, most candidates do this: they hear "Instagram", and after 30 seconds they draw Kafka, Redis, and twelve microservices. Then the interviewer asks "How many photos per day?", and there is silence.

**An analogy.** A doctor who prescribes a pill before asking what hurts is a bad doctor, even if the pill is good. Ask first, then examine, then treat. And start with the mild medicine.

## The plan for 45 minutes

| Minutes | Step | Your sentence |
| --- | --- | --- |
| 0 – 6 | 1. What is needed? | "Before I draw anything, I have a few questions." |
| 6 – 10 | 2. How big is it? | "Let me estimate the traffic and the storage." |
| 10 – 14 | 3. Interface and data | "These are the main calls, and this is what we store." |
| 14 – 20 | 4. The simple design | "This would work for the first thousand users." |
| 20 – 38 | 5. The weak points | "With our numbers, this part breaks first. There are two ways ..." |
| 38 – 45 | 6. Failure and look back | "What happens if this box is off? What would I do next?" |

## Step 1: what is needed

There are two kinds of requirements:

- **Functional:** what can a user do? Choose *three*, and say aloud what you leave out: "I take posting a photo, following, and the feed. I leave out stories and chat. Is that fine?"
- **Non-functional:** how well must it work? How many users? How fast? May it be down for a minute? May a like appear two seconds late? May a photo ever get lost?

The most valuable question is: **"More reading or more writing?"** For Instagram, perhaps 100 readers for each post. This one number leads you to caches and copies. A system for sensor data is the other way round and gets a completely different design.

## Step 2: how big is it

You need only four numbers and a bit of courage to round:

| Remember | Value |
| --- | --- |
| Seconds in a day | 86,400, so about **100,000** |
| 1 million per day | about **12 per second** |
| Peak | 2 to 5 times the average |
| Powers of ten | thousand KB = MB, thousand MB = GB, TB, PB |

And a feeling for speed. These are orders of magnitude, not measurements:

| Action | Time | If memory took one second ... |
| --- | --- | --- |
| Read from memory | 100 ns | 1 second |
| Read from a fast disk (SSD) | 100 µs | 17 minutes |
| Round trip in the same data centre | 500 µs | 1.4 hours |
| Read from a spinning disk | 10 ms | 1 day |
| Round trip India – USA | 200 ms | 23 days |

This table is the reason for nearly every cache in the world.

Now an estimate for our photo app:

```python
def estimate(users_per_day, reads_each, writes_each, bytes_each, years=5, copies=3, peak=3):
    seconds = 86_400
    reads, writes = users_per_day * reads_each / seconds, users_per_day * writes_each / seconds
    per_day = users_per_day * writes_each * bytes_each
    return {
        "reads per second": f"{reads:,.0f} (peak {reads * peak:,.0f})",
        "writes per second": f"{writes:,.0f} (peak {writes * peak:,.0f})",
        "reads per write": f"{reads_each / writes_each:,.0f}",
        "new data per day": f"{per_day / 1e12:,.1f} TB",
        f"after {years} years with {copies} copies": f"{per_day * 365 * years * copies / 1e15:,.1f} PB",
        "outgoing data at peak": f"{reads * peak * bytes_each * 8 / 1e9:,.0f} Gbit/s",
    }

for name, value in estimate(users_per_day=10_000_000, reads_each=50, writes_each=0.5, bytes_each=500_000).items():
    print(f"{name:32} {value}")
```

```text
reads per second                 5,787 (peak 17,361)
writes per second                58 (peak 174)
reads per write                  100
new data per day                 2.5 TB
after 5 years with 3 copies      13.7 PB
outgoing data at peak            69 Gbit/s
```

**An estimate without a conclusion is a waste of time.** So say what follows:

- 100 reads per write: we need copies for reading and a cache.
- Petabytes of photos: they do not belong into the database, but into object storage. The database keeps only the address.
- Tens of gigabits per second: our servers should not send the photos at all. A CDN does it.

In three sentences, the numbers have designed half of the system.

In the interview, do it by hand, and round: "10 million users with 50 photos are 500 million per day. 1 million per day is 12 per second, so about 6,000 per second, and at peak perhaps 20,000." Nobody minds that it is not exact.

## Step 3: interface and data

Write the calls, only the main ones:

```tree
POST /photos            { caption }           -> { photo_id, upload_url }
GET  /feed?after=<id>                         -> { photos: [...], next: <id> }
POST /users/{id}/follow                       -> 204
```

Two details that experienced people notice. The photo is uploaded directly to the object storage with a temporary address, so it does not pass through our server. And the feed uses `after=<id>` instead of `page=7`, because new photos arrive all the time and would shift the pages.

Then the tables: `users`, `photos (id, user_id, url, caption, created_at)`, `follows (follower_id, followed_id)`. Then ask yourself: **which question will be asked most often, and which index does it need?** Here: "the latest photos of the people that I follow".

**SQL or NoSQL?** Do not make a religion out of it. "I start with PostgreSQL, because the data has clear relations and it easily takes thousands of reads per second. If one table gets too large for one machine, I would consider splitting it or a store such as Cassandra for that table only."

## Step 4: the simple design

```tree
app/browser -> load balancer -> app servers (no state) -> database
                    |                    |
                    |                    +-> cache
                    +-- photos: CDN <- object storage
```

Explain *one request* from left to right: "Asha opens her feed. The request goes to ..." A drawing with a story is understood. A drawing with twelve boxes is not.

**No state** in the app servers means that no server remembers anything about Asha. Then every server can answer every request, and one can be switched off at any time. The sessions live in the cache or in the token of the user.

## Step 5: find the weak point

Now walk through the path with your numbers. For each box, ask: how much can it take, and how much does it get?

```python
def weakest(parts, load):
    """parts: name -> (calls per request, calls per second it can take)"""
    use = {name: calls * load / can for name, (calls, can) in parts.items()}
    name = max(use, key=use.get)
    calls, can = parts[name]
    return name, f"{use[name]:.0%} used", f"full at {can / calls:,.0f} requests per second"

parts = {"app server": (1, 150), "database": (3, 300)}
print(weakest(parts, 60))
parts["database"] = (0.3, 300)                        # a cache answers 90 % of the queries
print(weakest(parts, 60))
```

```text
('database', '60% used', 'full at 100 requests per second')
('app server', '40% used', 'full at 150 requests per second')
```

After the cache, the *app server* is the weakest. Repair one part, and another becomes the weakest. This is normal, and it is the story that you tell.

For each weak point, give **two ways and your choice with its price**: "The feed is calculated on each visit. We could calculate it when somebody posts, and store it for each follower. Reading gets very fast. The price: a star with 50 million followers causes 50 million writes. So I would do the first for normal users, and mix it for stars."

This pattern, *two ways, a price, a choice*, is what gives points.

## Step 6: what if it breaks

Point at each box and ask "What if this one is off?" A part that takes everything down with it is a **single point of failure**. For each one: a second copy, or a plan how to live without it for a while ("without the cache we are slower", "without the recommendations we show the popular photos").

How much failure is allowed? You often hear "nines":

```python
minutes = 365 * 24 * 60
for percent in (99, 99.9, 99.99):
    print(f"{percent:5} % available: {minutes * (1 - percent / 100):7.0f} minutes off per year")
one = 0.999
print(f"three parts in a row with 99.9 % each: {one ** 3:.2%}")
print(f"two copies side by side with 99 % each: {1 - (1 - 0.99) ** 2:.2%}")
```

```text
   99 % available:    5256 minutes off per year
 99.9 % available:     526 minutes off per year
99.99 % available:      53 minutes off per year
three parts in a row with 99.9 % each: 99.70%
two copies side by side with 99 % each: 99.99%
```

Parts in a row multiply their failures. Copies side by side multiply their *safety*, if they do not fail for the same reason. (Two copies in the same burning room are one copy.)

## In the interview: how it sounds

**Interviewer:** "Design a service where users can upload and share photos."

**You:** "Before I draw, I have some questions. Is it like Instagram, with followers and a feed, or more like sending a link? ... Good, a feed. How many users should I assume, ten million a day? I would look at three functions: upload, follow, and feed, and leave out comments and chat. For the qualities: a photo must never get lost, a feed may be a few seconds old, and it should appear in under half a second. I assume far more reading than writing. Do you agree? Then let me estimate."

You have drawn nothing, and you have already collected points.

## Common mistakes

| Mistake | Better |
| --- | --- |
| Drawing immediately | Five minutes of questions |
| Numbers without a conclusion | "This means that ..." after each one |
| Buzzwords: "Then we use Kafka" | First the problem, then the tool, then its price |
| Designing for a billion users when it says ten thousand | One database is a *good* answer for ten thousand |
| Silence while thinking | Think aloud. Ask "Shall I go deeper here, or go on?" |
| Defending the design against every hint | A hint is a gift. "Good point, then I would change ..." |

## Task against the clock

*"Design a service for parking tickets in a city: scan a number plate, pay by app."* Do steps 1 to 4 only.

```task
minutes: 20
- [2] At least five questions, one of them about reading and writing
- [1] Three functions chosen, and I said what I leave out
- [2] An estimate with a peak
- [2] **Conclusion:** the load is small, so one database with a copy is enough
- [1] Three or four calls with their data
- [1] Tables, and the index for "has this plate paid now?"
- [2] A drawing with one request told from left to right
- [1] What happens if the inspector has no network
```

## Exercises

1. A chat app: 50 million users per day, 40 messages each, 200 bytes per message. Estimate messages per second, and storage per year without copies.
2. A page takes 800 ms: 20 queries of 30 ms, one after the other, and 200 ms of work. Name three ways to get below 300 ms, with numbers.
3. Your system has five parts in a row with 99.9 % each. The customer wants 99.9 % for the whole. What do you answer?

<details><summary>Solution to exercise 1</summary>

```python
messages = 50_000_000 * 40
print(f"{messages / 86_400:,.0f} per second, peak about {3 * messages / 86_400:,.0f}")
print(f"{messages * 200 / 1e9:,.0f} GB per day, {messages * 200 * 365 / 1e12:,.0f} TB per year")
```

```text
23,148 per second, peak about 69,444
400 GB per day, 146 TB per year
```

By hand: 2 billion per day, 1 million is 12 per second, so 24,000 per second. What follows: many *writes*, more than one database machine takes comfortably, so the messages must be split over several.
</details>

<details><summary>Solution to exercise 2</summary>

(a) One query with a join in place of 20: about 30 + 200 = 230 ms. This is the "N+1" problem, and it is the best solution, because the work disappears. (b) Send the queries at the same time: about 30 + 200 = 230 ms as well, but the database has the same work as before. (c) A cache for the results: with hits, about 200 ms, and the price is old data. The remaining 200 ms are your own code: measure them next.
</details>

<details><summary>Solution to exercise 3</summary>

0.999⁵ = 99.5 %, which is almost 44 hours off per year instead of 9. Either each part must be better, for example two copies of each side by side, or some parts must not stop the whole: if the recommendations are off, the shop still sells. Making parts optional is often cheaper than making them perfect.
</details>

## Where to go next

For AI systems, the Python track has [the same method with models, tokens and evaluation](#py-design-method). The next lesson takes the first repair that nearly every design needs: several servers, and a cache.

```questions
[B] What are functional and non-functional requirements?
Functional: what the system does, for example upload a photo. Non-functional: how well, for example speed, availability, number of users, and how old data may be.
[B] How many seconds does a day have, and why do you need this in an interview?
86,400, rounded to 100,000. With it you turn "per day" into "per second": one million per day is about 12 per second.
[B] What is a single point of failure?
A part whose failure takes the whole system down, because there is no second copy and no way around it.
[B] What does it mean that a server has no state?
It remembers nothing about a user between two requests. So every server can answer every request, and servers can be added or removed at any time.
[I] What is the difference between vertical and horizontal scaling?
Vertical: a larger machine. Simple, but with a limit and still one machine. Horizontal: more machines. No fixed limit and safer, but the work and the data must be distributed.
[I] When would you choose SQL, and when NoSQL?
SQL as the default: relations, transactions, flexible questions. A NoSQL store when one access pattern has a size or write load that one SQL machine cannot take, and you can live with simpler questions or weaker guarantees.
[I] Why page with "after=<id>" and not with page numbers?
New entries shift the pages, so entries appear twice or get lost. And a large offset is slow, because the database must walk through all skipped rows. With an id and an index, it jumps directly to the right place.
[I] What do three parts with 99.9 percent each give in a row?
About 99.7 percent, because the probabilities multiply. The more parts a request needs, the lower the availability.
[A] How do you decide between two designs in the interview?
Name the requirement that decides, for example fast reading. Say what each design costs in memory, writes, complexity and failure cases, use your estimated numbers, choose one, and say at which size or change you would choose the other one.
[A] The interviewer says: now there are 100 times as many users. What do you do?
Do not start again. Multiply the numbers, go through the path, and find the part that breaks first. Repair it, then look for the next. Usually it is the database for reads (cache, copies), then for writes (queue, splitting).
```

```quiz
[
  {"q": "5 million requests per day are about how many per second on average?", "options": ["6", "60", "600"], "answer": 1, "why": "1 million per day is about 12 per second."},
  {"q": "What should come directly after an estimate?", "options": ["The next estimate", "What it means for the design", "The choice of a cloud provider"], "answer": 1, "why": "A number that changes nothing was not worth the time."},
  {"q": "'Design a tool for 200 employees.' What is a strong answer?", "options": ["Microservices with Kafka", "One server and one database with a backup, and a reason", "Sharding by employee"], "answer": 1, "why": "A design that fits the size shows more judgement than a large one."}
]
```
