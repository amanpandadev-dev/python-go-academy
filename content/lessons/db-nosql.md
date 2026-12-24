"We use MongoDB, because SQL does not scale." If you say this in an interview, you will spend the next ten minutes in deep water. SQL databases carry some of the largest websites in the world. And many teams have moved from a NoSQL store back to PostgreSQL, because they needed a simple join.

There are good reasons for other stores. This lesson gives you the reasons, so that you choose by the *question* that you ask the data, and not by fashion.

> **In one sentence:** "I start with a relational database, and choose another store for one part of the data when one access pattern, the size, or the shape really needs it, and I can say what I give up."

## Compare the five kinds

Choose a question. Press a store to see how the same shop looks inside it, and why it fits or not.

```visual
stores
```

Notice: relational is never the worst, and "made for it" often. That is why it is the default. The others are *specialists*.

## The problem it solves

A relational database promises a lot: any question, any join, transactions over all tables, strict rules. Each promise costs something, and some are hard to keep over many machines. NoSQL stores give up some promises, and get something in return: simpler distribution, or a shape that fits exactly.

**An analogy.** A normal knife cuts bread, cheese and tomatoes. A bread knife is better for bread, and useless for butter. A cook owns both, but nobody starts a kitchen with a bread knife only.

## The five kinds

**Key-value** (Redis, DynamoDB): a giant dictionary. You know the key, you get the value, in under a millisecond with Redis. For sessions, carts, caches, counters, rate limits. You cannot ask: "Which carts contain tea?"

**Document** (MongoDB, Firestore): a value with an inner structure, usually like JSON. What is read together is stored together. For catalogues in which each product has other properties, for content, for settings.

**Wide column** (Cassandra, ScyllaDB, Bigtable): rows are spread over many machines by a **partition key**, and sorted within a partition by a **clustering key**. For enormous amounts of writes that you read by one key: messages of a chat, sensor values, events.

**Graph** (Neo4j): things and the lines between them. For questions that follow many steps: fraud rings, "who knows whom", dependencies.

**Search and vectors** (Elasticsearch, OpenSearch, vector databases, pgvector): for "contains these words" and "is similar to". They are nearly always an *additional* index next to the main store, not the only place of the truth.

## The great difference in design

This is the most important idea of the lesson:

| Relational | Wide column, key-value, often document |
| --- | --- |
| First model the **facts**, then ask any question | First list the **questions**, then build one table for each |
| A new question: write a query, perhaps an index | A new question: perhaps a new table, and copy all data |
| Each fact once | The same fact in several tables, on purpose |

An example. A chat with two questions: "the latest messages of a conversation", and "all conversations of a user, newest first". In a store like Cassandra, these are two tables, and each message is written to both.

```python
from collections import defaultdict
import bisect

class WideColumn:
    """partition key -> rows, sorted by the clustering key"""
    def __init__(self): self.parts = defaultdict(list)
    def write(self, partition, sort_key, value):
        rows = self.parts[partition]
        i = bisect.bisect_left(rows, sort_key, key=lambda r: r[0])
        if i < len(rows) and rows[i][0] == sort_key: rows[i] = (sort_key, value)     # same key: overwrite
        else: rows.insert(i, (sort_key, value))
    def latest(self, partition, n):
        return self.parts[partition][-n:][::-1]                                      # one partition, already sorted

by_conversation, by_user = WideColumn(), WideColumn()
def send(conversation, members, time, text):
    by_conversation.write(conversation, time, text)
    for m in members: by_user.write(m, conversation, (time, text))                   # the copy for the overview

send("c1", ["asha", "ravi"], 1, "Hi!"); send("c1", ["asha", "ravi"], 2, "Tea?"); send("c2", ["asha", "meera"], 3, "Hello")
print("conversation c1:", by_conversation.latest("c1", 2))
print("Asha's overview:", sorted(by_user.parts["asha"], key=lambda r: r[1][0], reverse=True))
```

```text
conversation c1: [(2, 'Tea?'), (1, 'Hi!')]
Asha's overview: [('c2', (3, 'Hello')), ('c1', (2, 'Tea?'))]
```

Reading is one look into one partition, however large everything else is. The price: `send` writes three times for one message, and if one of the writes fails, the tables differ. And "all messages that contain *tea*"? There is no way except reading everything.

## Embed or refer? The document question

In a document store, you decide for each relation: put it *into* the document, or store only an id?

| Embed (inside) | Refer (only the id) |
| --- | --- |
| It is always read together: items of an order | It is used alone or by many: the customer |
| It belongs to exactly one parent | It is shared |
| Few and limited: up to some dozens | Unlimited: comments of a famous post |

```python
import json
post = {"id": 1, "title": "Tea", "comments": []}
for n in (10, 1_000, 100_000):
    post["comments"] = [{"user": i, "text": "very nice, thank you!"} for i in range(n)]
    print(f"{n:7,} comments inside: {len(json.dumps(post)) / 1e6:6.2f} MB for each time that the post is read")
```

```text
     10 comments inside:   0.00 MB for each time that the post is read
  1,000 comments inside:   0.05 MB for each time that the post is read
100,000 comments inside:   4.99 MB for each time that the post is read
```

MongoDB has a limit of 16 MB for a document, but long before that, the post is slow. **Lists that grow without a limit do not belong into a document.** A usual compromise: the newest three comments inside, and all of them in their own collection.

## "Schemaless" is not true

A document store does not check the shape (unless you tell it to). But your program still expects one. So the schema has only moved: from the database into the code, and there into all old versions of it.

```python
documents = [{"name": "Asha", "phone": "+91-1"}, {"name": "Ravi", "phones": ["+91-2", "+91-3"]}, {"name": "Meera"}]

def phones(d):
    """Knows all three shapes that three years of code have left behind."""
    if "phones" in d: return d["phones"]
    return [d["phone"]] if "phone" in d else []

print([phones(d) for d in documents])
```

```text
[['+91-1'], ['+91-2', '+91-3'], []]
```

This freedom is nice in the first month. In the third year, it needs discipline: a version number in each document, or rules for validation.

## PostgreSQL can do more than you think

Before you add a second store, ask whether the first one is enough:

| Need | In PostgreSQL |
| --- | --- |
| Documents | `jsonb` columns, with indexes |
| Text search | Built in, good for many cases |
| Vectors for RAG | The extension `pgvector` |
| Job queue | `FOR UPDATE SKIP LOCKED` |
| Cache | Often not needed, because the right index is fast enough |

Each additional store must be run, backed up, secured and **kept in sync**. The last one is the worst. If an order is in PostgreSQL and in Elasticsearch, one of them will be behind. Decide which one is the truth, and fill the other from its changes, for example with [an outbox](#iv-sd-queues).

## How to decide in the interview

Ask four questions, in this order:

1. **Which questions will be asked?** Many different ones: relational. One or two, always by the same key: perhaps another.
2. **Do several things have to change together?** Money, stock: relational.
3. **How much, really?** Thousands of writes per second and some terabytes are fine for one good PostgreSQL machine. A hundred thousand writes per second are not.
4. **May an answer be old?** If yes, you have more freedom.

| Case | A reasonable choice | The reason to say aloud |
| --- | --- | --- |
| Orders and payments | PostgreSQL | Transactions and rules |
| Sessions, rate limits | Redis | Known key, may expire |
| Product catalogue with very different properties | PostgreSQL with `jsonb`, or MongoDB | Shape differs, read as a whole |
| Chat history of 100 million users | Cassandra or ScyllaDB | Enormous writing, always by conversation |
| Questions about company documents | pgvector next to the data | Similarity, and the rights are in the same database |
| Reports over years | A columnar store such as BigQuery, ClickHouse or DuckDB | Reads few columns of very many rows |

The last line is a sixth kind that is often forgotten. Normal databases store row by row, which is good for "order 77". **Columnar** stores put each column together, which is good for "the sum over all rows".

## In the interview: how it sounds

**Interviewer:** "Would you use SQL or NoSQL for a social network?"

**You:** "Not one for everything. Users, follows and settings are relational and not very large, so PostgreSQL. The posts can start there as well. The feed is read a hundred times more often than it is written, always by user, so I would keep the ids of the newest posts for each user in Redis. If direct messages reach a hundred thousand per second, I would move *them* to a wide column store, partitioned by conversation. I give up joins there, and I do not need them. For searching posts, I add a search index that is filled from the changes. It may be some seconds behind."

A store for each *part*, a reason, and a price. "It depends" is a good beginning only if you then say on what.

## Common mistakes

| Mistake | Better |
| --- | --- |
| "NoSQL is faster" | For which question? A primary key lookup is fast everywhere |
| "SQL does not scale" | It scales far: indexes, replicas, partitions, shards |
| "NoSQL has no transactions" | MongoDB and DynamoDB have them, with limits and costs |
| Choosing the store before knowing the questions | List the questions first |
| The search index as the only copy | It must be possible to build it again |
| Five stores in a small project | One, and a good reason for the second |

## Task against the clock

*"A company has 50,000 temperature sensors, one value per second. The app shows the last hour of a sensor. Once a day, there is a report with the average of each sensor. There are also 200 users and their rights."* Choose the store or stores.

```task
minutes: 12
- [2] Estimate: 50,000 writes per second, 4.3 billion per day
- [2] Sensor values: wide column or time series store, partition = sensor **and** day, sorted by time
- [1] I explained why the day is part of the key: otherwise one partition grows for ever
- [1] Users and rights: relational
- [2] Report: columnar store, or averages that are calculated while the values come in
- [1] Old values expire or are summarized
- [1] I said what I give up
```

## Exercises

1. Choose for each: embed or refer? (a) address in an order, (b) author of a blog post, (c) the 10 options of a survey question, (d) followers of a user.
2. In a wide column store, the partition key for a logging system is the day. What goes wrong? Improve it.
3. A colleague suggests MongoDB, "because our data is JSON". Which three questions do you ask?

<details><summary>Solution to exercise 1</summary>

(a) Embed: it is a fact of that order, and must not change later. (b) Refer, perhaps with the name copied for display. (c) Embed: few, and always read together. (d) Refer, in an own table: there can be millions.
</details>

<details><summary>Solution to exercise 2</summary>

All writes of today go to *one* partition, so to the same few machines. All others have nothing to do: a **hot partition**. Better: (service, day) as the partition key, or (day, number from 0 to 15), written at random. Reading a whole day then needs 16 partitions, which is fine.
</details>

<details><summary>Solution to exercise 3</summary>

"Do we search and join by fields inside the JSON?" If yes, these belong into columns. "Must several documents change together?" "What does it give us that `jsonb` in our PostgreSQL does not?" Arriving as JSON says nothing about how data should be stored. Nearly everything arrives as JSON today.
</details>

## Read the source

[Data modeling](https://www.mongodb.com/docs/manual/data-modeling/) in the MongoDB documentation, and [the data modeling introduction of Cassandra](https://cassandra.apache.org/doc/latest/cassandra/developing/data-modeling/intro.html), which begins with the questions, not with the data. For CAP and quorums, see [Consistency and failure](#iv-sd-consistency).

```questions
[B] What is the difference between SQL and NoSQL databases?
SQL databases store tables with a fixed schema, answer flexible questions with joins, and have transactions over all tables. NoSQL is a group of different stores that give up some of this for a special shape, simple distribution or one very fast access pattern.
[B] Name four kinds of NoSQL stores with an example.
Key-value: Redis. Document: MongoDB. Wide column: Cassandra. Graph: Neo4j.
[B] When is a key-value store a good choice?
When you always know the key and read the whole value: sessions, carts, caches, counters and rate limits.
[B] What does it mean to embed data in a document store?
Related data is stored inside the same document, so that one read gets everything. It fits small, limited data that belongs to one parent.
[I] Why do you design tables from the questions in Cassandra?
There are no joins, and efficient reading works only by the partition key. So each question gets a table that already has the answer in the right order, and data is stored several times.
[I] What are a partition key and a clustering key?
The partition key decides which machines store the row. The clustering key sorts the rows inside the partition. Good questions read one partition and a range in it.
[I] What is the difference between row stores and column stores?
Row stores keep all fields of a row together, which is good for reading and changing single records. Column stores keep each column together, so sums over millions of rows read only the needed columns and compress well.
[I] Can PostgreSQL replace a document store?
Often. jsonb columns store documents, can be indexed and take part in transactions. A document store is worth it when nearly everything is documents and its way of distributing over many machines is needed.
[A] How do you keep a search index in sync with the main database?
Define the database as the truth. Write changes into an outbox in the same transaction, or read the change log of the database, and let a worker update the index. Expect a delay, make the worker idempotent, and be able to rebuild the index completely.
[A] What is a hot partition, and how do you avoid it?
One partition key gets much more traffic than others, so a few machines are overloaded while the rest is idle. Choose a key with many evenly used values, or add a number to the key and read from several parts.
```

```quiz
[
  {"q": "'Show the latest 50 messages of this chat', billions of messages, 100,000 writes per second. What fits?", "options": ["Graph database", "Wide column store with the conversation as partition key", "Columnar store"], "answer": 1, "why": "Enormous writing, always read by one key and in order."},
  {"q": "What is a good reason against a second store in a small project?", "options": ["Two stores must be kept in sync and operated", "It is not modern", "SQL is always faster"], "answer": 0, "why": "The work is not the installation, but the years after it."},
  {"q": "The comments of a popular video: inside the video document?", "options": ["Yes, one read is best", "No, the list can grow without a limit"], "answer": 1, "why": "The document would get larger with each comment, and it is read every time."}
]
```
