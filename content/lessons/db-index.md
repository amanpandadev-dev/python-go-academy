A page of your app needs four seconds. A colleague looks at it for a minute, types one line, and it needs 5 milliseconds. No new server, no cache, no clever code. The line was `CREATE INDEX`.

An index is the cheapest improvement in all of computing, and "What is an index, and what does it cost?" is asked in nearly every backend, data and AI interview. After this lesson, you can say how it works inside, when it does not help, and how to prove it.

> **In one sentence:** "An index is a sorted copy of some columns in the form of a flat tree, so the database reads a handful of pages instead of the whole table; it makes reading faster and every write a bit slower."

## Walk through the tree

Press **Next** and follow the search for 42. Then choose the range. Then "40% of all rows", which has a surprise. Finally, move the slider.

```visual
btree
```

The numbers to remember: with a billion rows, reading everything means ten million pages. The tree needs **five**. The table got a thousand times larger, and the tree only one level higher.

## The problem it solves

A database stores rows in **pages** of usually 8 KB, more or less in the order in which they came. "Where is customer 4711?" Without help, it must read every page and look at every row. This is a **sequential scan** or full table scan.

**An analogy.** You look for "deadlock" in a book of 800 pages. You could read all of it. Or you open the index at the back: the words are sorted, so you find "deadlock ... page 212" in seconds. Two more things are true for the book as well: the index needs paper, and if the author changes the text, the index must be changed, too.

## How it looks inside

The usual index is a **B-tree** (exactly: a B+ tree). Compared with the binary tree of the algorithms course, it has one big difference: a node does not have 2 children, but *hundreds*. Why? Because reading a page costs the same, whether you use one entry of it or three hundred. So you put as many as possible into one page, and the tree gets very flat.

```python
import math

def levels(rows, fan):
    return max(1, math.ceil(math.log(rows, fan)))

for rows in (1_000, 1_000_000, 1_000_000_000):
    print(f"{rows:13,} rows: binary tree {levels(rows, 2):2} levels, B-tree with 300 entries per page {levels(rows, 300)}")
```

```text
        1,000 rows: binary tree 10 levels, B-tree with 300 entries per page 2
    1,000,000 rows: binary tree 20 levels, B-tree with 300 entries per page 3
1,000,000,000 rows: binary tree 30 levels, B-tree with 300 entries per page 4
```

All real entries are in the **leaves**, sorted, and each leaf knows its neighbour. That is why the same index can do three things:

1. Find one value: `id = 42`
2. Read a range: `id BETWEEN 33 AND 45`, find the start and then walk to the right
3. Give rows **already sorted**, so that `ORDER BY` costs nothing

A hash index can only do the first.

## The proof: a real measurement

For this lesson, a table in PostgreSQL 16 was filled with one million orders of 50,000 customers. `EXPLAIN ANALYZE` shows what the database really does:

```tree
SELECT * FROM orders WHERE customer_id = 4711;

WITHOUT INDEX                                  AFTER  CREATE INDEX ON orders (customer_id);
Seq Scan on orders (rows=17)                   Bitmap Heap Scan on orders (rows=17)
  Rows Removed by Filter: 999983                 Heap Blocks: exact=17
  Buffers: 7353 pages                            Buffers: 20 pages
Execution Time: 42.7 ms                        Execution Time: 0.2 ms
```

Read such a plan with three questions:

1. **Which way?** `Seq Scan` reads everything. `Index Scan` and `Bitmap Heap Scan` use an index.
2. **How much for nothing?** "Rows Removed by Filter: 999983" means: a million rows were read to keep 17. This line shouts for an index.
3. **How many pages?** 7,353 against 20. The time changes from run to run. The pages do not.

(The times come from a small test machine with everything in memory. From a disk, the difference is far larger.)

SQLite can show its plan, too, so you can try it here:

```python
import sqlite3, random
random.seed(1)
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INT, day TEXT, amount INT)")
db.executemany("INSERT INTO orders (customer_id, day, amount) VALUES (?,?,?)",
               [(random.randrange(500), f"2026-{random.randrange(1, 13):02}-{random.randrange(1, 29):02}", random.randrange(900)) for _ in range(5000)])

def plan(query):
    return " / ".join(row[3] for row in db.execute("EXPLAIN QUERY PLAN " + query))

q = "SELECT * FROM orders WHERE customer_id = 42 ORDER BY day DESC LIMIT 3"
print("no index:       ", plan(q))
db.execute("CREATE INDEX by_customer ON orders (customer_id)")
print("customer_id:    ", plan(q))
db.execute("CREATE INDEX by_customer_day ON orders (customer_id, day)")
print("both columns:   ", plan(q))
```

```text
no index:        SCAN orders / USE TEMP B-TREE FOR ORDER BY
customer_id:     SEARCH orders USING INDEX by_customer (customer_id=?) / USE TEMP B-TREE FOR ORDER BY
both columns:    SEARCH orders USING INDEX by_customer_day (customer_id=?)
```

SCAN means everything, SEARCH means the index. In the third line, the "TEMP B-TREE FOR ORDER BY" is gone: the rows come out of the index already sorted.

## Several columns: the order decides

An index on `(customer_id, day)` is sorted by customer, and *within* a customer by day. Like a phone book: by last name, then by first name. In a phone book, you quickly find all "Panda", and "Panda, Asha". But all people with the first name "Asha"? You must read the whole book.

| Question | Does the index (customer_id, day) help? |
| --- | --- |
| `customer_id = 42` | Yes |
| `customer_id = 42 AND day > '2026-06-01'` | Yes, both parts |
| `customer_id = 42 ORDER BY day` | Yes, and no sorting |
| `day = '2026-06-01'` | Hardly: the first column is missing |

This is the **leftmost prefix rule**. A simple recipe for the order: first the columns with `=`, then the one with a range or for sorting.

If all columns of the question are *in* the index, the database does not visit the table at all. This is an **index only scan**, and such an index is called *covering*. In the test it needed 4 pages in place of 20.

## When an index does not help

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT COLLATE NOCASE, name TEXT, age INT)")
db.execute("CREATE INDEX by_email ON users (email)")
db.execute("CREATE INDEX by_age ON users (age)")

def way(where):
    return db.execute("EXPLAIN QUERY PLAN SELECT * FROM users WHERE " + where).fetchone()[3]

for where in ("email = 'a@x.example'", "email LIKE 'a%'", "email LIKE '%x.example'", "lower(email) = 'a@x.example'", "age = 30", "age + 1 = 31"):
    print(f"{where:30} {way(where)}")
```

```text
email = 'a@x.example'          SEARCH users USING INDEX by_email (email=?)
email LIKE 'a%'                SEARCH users USING INDEX by_email (email>? AND email<?)
email LIKE '%x.example'        SCAN users
lower(email) = 'a@x.example'   SCAN users
age = 30                       SEARCH users USING INDEX by_age (age=?)
age + 1 = 31                   SCAN users
```

- **A function or a calculation on the column** hides it. The tree is sorted by `age`, not by `age + 1`. Write `age = 30`, or create an index on the expression itself.
- **`LIKE '%word'`**: the beginning is missing, so sorting is of no use. (In PostgreSQL, even `LIKE 'a%'` needs an index with `text_pattern_ops` in most installations.) For searching in texts, there are special indexes.
- **Too many rows fit.** In the test, 2 % of the orders were "open" and 98 % "paid". For "open", PostgreSQL used the index. For "paid", it read the whole table, and it was right.
- **A small table.** Reading three pages is quicker than any tree.
- **Old statistics.** The database *guesses* how many rows will fit. After large changes, `ANALYZE` helps.

Good idea for the case above: a **partial index**, `CREATE INDEX ON orders (day) WHERE status = 'open'`. In the test it had 176 KB, where the full index on two columns had 21 MB.

## The price

Each `INSERT` must also write into every index, and each `UPDATE` of an indexed column as well.

```python
import sqlite3

def pages_written(indexes):
    db = sqlite3.connect(":memory:")
    db.execute("CREATE TABLE t (id INTEGER PRIMARY KEY, a INT, b INT, c INT, d INT)")
    for column in "abcd"[:indexes]:
        db.execute(f"CREATE INDEX i_{column} ON t ({column})")
    db.executemany("INSERT INTO t (a, b, c, d) VALUES (?,?,?,?)", [(i * 7919 % 10007,) * 4 for i in range(10000)])
    return db.execute("PRAGMA page_count").fetchone()[0]

for n in (0, 1, 4):
    print(n, "indexes:", pages_written(n), "pages")
```

```text
0 indexes: 49 pages
1 indexes: 76 pages
4 indexes: 157 pages
```

With four indexes, the database is several times as large, and every new row is written five times. So: index what you search for, not everything. PostgreSQL counts how often each index is used (`pg_stat_user_indexes`). Remove those that nobody needs.

**On a running system**, use `CREATE INDEX CONCURRENTLY` in PostgreSQL. The simple form blocks all writing to the table until it is finished.

## Clustered or not?

A favourite question of companies that use MySQL or SQL Server. In a **clustered index**, the table itself *is* the tree: the rows lie in the leaves, sorted by the primary key. There can be only one. All others are secondary indexes, and they point to the primary key. In MySQL (InnoDB), this is always so. In PostgreSQL, the table is a separate heap, and all indexes point into it.

One consequence: random keys, such as UUID version 4, are bad for a clustered table, because new rows go to random places. Keys that grow with time, such as UUID version 7, are better.

## The same idea for vectors

If you build RAG systems, you know another index: **HNSW** in pgvector. It finds *similar* vectors, not equal values, and it is approximate: it may miss some. But the trade is the same: more memory and slower writing, for much faster reading. An interviewer who hears this connection from you will remember it.

## In the interview: how it sounds

**Interviewer:** "This query is slow. What do you do?"

**You:** "I look at the plan with EXPLAIN ANALYZE before I change anything. If I see a sequential scan with many rows removed by the filter, an index is missing or cannot be used, perhaps because of a function on the column. For `WHERE customer_id = ? ORDER BY day DESC LIMIT 20`, I create one index on customer_id and day, so it finds the rows and has them sorted. Then I look at the plan again. If the index is not used although it exists, I check whether the query returns a large part of the table, and whether the statistics are fresh. And I ask how often the table is written, because each index makes that slower."

## Common mistakes

| Mistake | Better |
| --- | --- |
| "An index makes the database faster" | Reading faster, writing slower |
| An index on every column | On the questions that are really asked |
| Two single indexes in place of one on both columns | One composite index, in the right order |
| Forgetting indexes on foreign keys | PostgreSQL does not create them for you. Joins and deletes suffer |
| Guessing | EXPLAIN ANALYZE, before and after |

## Task against the clock

*"A table `messages (id, conversation_id, sender_id, sent_at, text)` has 500 million rows. The app shows the newest 50 messages of a conversation, and counts unread ones. Another page searches for a word in the text."* Which indexes do you create, and why?

```task
minutes: 12
- [2] (conversation_id, sent_at), in this order
- [1] I explained why not the other way round
- [1] No sorting is needed, the database reads 50 entries backwards
- [2] Unread: a partial index or a counter, not a count over everything
- [2] The word search needs a text index or a search system, LIKE '%word%' would read everything
- [1] I named the price: each new message writes into every index
- [1] I would prove it with EXPLAIN ANALYZE
```

## Exercises

1. There is an index on `(country, city, age)`. For which questions does it help fully, partly, or not at all? (a) `country = 'IN' AND city = 'Puri'`, (b) `city = 'Puri'`, (c) `country = 'IN' AND age > 30`, (d) `country = 'IN' ORDER BY city`.
2. Repair this query so that an index on `created_at` can be used: `WHERE date(created_at) = '2026-12-24'`.
3. A column `is_active` is true for 95 % of the users. A colleague wants an index on it. What do you say?

<details><summary>Solution to exercise 1</summary>

(a) Fully. (b) Not, or hardly: the first column is missing. (c) Partly: the tree finds all rows of the country, and `age` is only checked in the index entries, because `city` lies between them. (d) Fully, also the sorting.
</details>

<details><summary>Solution to exercise 2</summary>

```sql
WHERE created_at >= '2026-12-24' AND created_at < '2026-12-25'
```

Now the column stands alone, and it is a range. The form with `<` the next day is also safer than `BETWEEN ... AND '2026-12-24 23:59:59'`, which misses the last second.
</details>

<details><summary>Solution to exercise 3</summary>

For "active", the database would ignore it, because nearly everything fits. For "not active", it could help. A partial index is better: `CREATE INDEX ON users (id) WHERE NOT is_active`. It contains only 5 % of the rows. But first the question: does anybody search for inactive users at all?
</details>

## Read the source

[Use The Index, Luke](https://use-the-index-luke.com/) is a free book only about this topic, and the best there is. [Using EXPLAIN](https://www.postgresql.org/docs/current/using-explain.html) in the PostgreSQL documentation teaches you to read plans.

```questions
[B] What is an index?
A sorted copy of one or more columns, usually as a B-tree, with pointers to the rows. It lets the database find rows without reading the whole table.
[B] What does an index cost?
Storage, and time for each insert, delete and update of the indexed columns, because the index must be changed as well.
[B] What is a full table scan?
The database reads every page of the table. It is normal for small tables and for questions that need a large part of the rows.
[B] How do you find out whether an index is used?
With EXPLAIN. EXPLAIN ANALYZE also runs the query and shows the real rows, pages and times.
[I] Why do databases use B-trees and not binary trees?
A page can hold hundreds of entries and is read as a whole. With hundreds of children per node, the tree is only three to five levels high, so few pages are read.
[I] What is the leftmost prefix rule?
An index on (a, b, c) helps for conditions on a, on a and b, or on all three, because it is sorted in this order. A condition on b alone cannot use the sorting.
[I] Why does a database sometimes ignore an index?
Because a large part of the rows fits and reading the table is cheaper, because the column is inside a function, because the table is small, or because the statistics are old.
[I] What is a covering index?
One that contains all columns that a query needs. Then the table itself does not have to be read: an index only scan.
[A] What is the difference between a clustered and a non-clustered index?
In a clustered index, the rows themselves are stored in the leaves in the order of the key, so there can be only one per table. Others contain only the key and a pointer. InnoDB always clusters by the primary key. PostgreSQL stores tables as a heap.
[A] How do you add an index to a large table in production?
In PostgreSQL with CREATE INDEX CONCURRENTLY, which does not block writes, takes longer and cannot run inside a transaction. If it fails, an invalid index is left and must be dropped. Do it at a quiet time, and watch disk space.
```

```quiz
[
  {"q": "Which index is best for WHERE user_id = 7 ORDER BY created_at DESC LIMIT 10?", "options": ["(created_at, user_id)", "(user_id, created_at)", "One index on each column"], "answer": 1, "why": "It jumps to the user and reads ten entries backwards, already sorted."},
  {"q": "WHERE lower(email) = 'a@x.example' is slow, although email has an index. Why?", "options": ["Indexes do not work with text", "The tree is sorted by email, not by lower(email)", "The table is too small"], "answer": 1, "why": "Create an index on lower(email), or store the emails in lower case."},
  {"q": "A table is written 5,000 times per second and read rarely. What about indexes?", "options": ["As many as possible", "Only the few that are really needed", "None, not even a primary key"], "answer": 1, "why": "Each index makes every write more expensive."}
]
```
