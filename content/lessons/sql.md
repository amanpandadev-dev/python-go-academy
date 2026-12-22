Companies keep their data in databases, and **SQL** is the language for asking them questions. It is more than fifty years old, it is used everywhere, and almost every data or AI interview contains an SQL question. In this lesson you run real SQL in your browser, with SQLite.

## The problem it solves

A shop has ten million orders. You do not want to load them all into Python to count those from last week. You want to send a question and get only the answer. The database finds the fastest way by itself.

**An analogy.** In a good library, you do not walk along the shelves. You hand in a slip: "novels by this author, published after 2010, sorted by title". You say **what** you want. The librarian knows **how** to find it. SQL is that slip.

We use this helper in all examples. It builds a small database in memory and prints results as tables:

```python
import sqlite3

SETUP = """
CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, city TEXT);
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, day TEXT, amount INTEGER);
INSERT INTO customers VALUES (1,'Asha','Cuttack'),(2,'Ravi','Puri'),(3,'Meera','Puri'),(4,'John',NULL);
INSERT INTO orders VALUES (1,1,'2026-11-03',500),(2,1,'2026-11-20',300),(3,2,'2026-11-21',700),
                          (4,2,'2026-12-02',100),(5,3,'2026-12-05',900),(6,1,'2026-12-09',200);
"""
db = sqlite3.connect(":memory:")
db.executescript(SETUP)

def show(query, *args):
    cur = db.execute(query, args)
    print(" | ".join(c[0] for c in cur.description))
    for row in cur:
        print(" | ".join(str(v) for v in row))

show("SELECT * FROM customers")
```

```text
id | name | city
1 | Asha | Cuttack
2 | Ravi | Puri
3 | Meera | Puri
4 | John | None
```

Two tables, linked by a number: `orders.customer_id` points to `customers.id`. The **primary key** identifies a row. The pointing column is a **foreign key**. The city is stored once, in one place, and not repeated in each order. This is called **normalisation**, and it means that a move is changed in a single row.

## Choosing rows and columns

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, day TEXT, amount INTEGER);
INSERT INTO orders VALUES (1,1,'2026-11-03',500),(2,1,'2026-11-20',300),(3,2,'2026-11-21',700),
                          (4,2,'2026-12-02',100),(5,3,'2026-12-05',900),(6,1,'2026-12-09',200);
""")
def show(q, *a):
    print([tuple(r) for r in db.execute(q, a)])

show("SELECT id, amount FROM orders WHERE amount >= 500 ORDER BY amount DESC")
show("SELECT id FROM orders WHERE day BETWEEN '2026-11-01' AND '2026-11-30' AND customer_id IN (1, 2)")
show("SELECT id, amount * 1.18 AS with_tax FROM orders LIMIT 2")
show("SELECT DISTINCT customer_id FROM orders ORDER BY customer_id")
show("SELECT id, CASE WHEN amount >= 500 THEN 'large' ELSE 'small' END AS size FROM orders LIMIT 3")
```

```text
[(5, 900), (3, 700), (1, 500)]
[(1,), (2,), (3,)]
[(1, 590.0), (2, 354.0)]
[(1,), (2,), (3,)]
[(1, 'large'), (2, 'small'), (3, 'large')]
```

Read a query as a sentence: *select these columns, from this table, where this holds, sorted by that, only the first n.* Without `ORDER BY`, the order of the rows is **not defined**. It may look right today and be different tomorrow.

## Grouping

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, day TEXT, amount INTEGER);
INSERT INTO orders VALUES (1,1,'2026-11-03',500),(2,1,'2026-11-20',300),(3,2,'2026-11-21',700),
                          (4,2,'2026-12-02',100),(5,3,'2026-12-05',900),(6,1,'2026-12-09',200);
""")
def show(q, *a):
    print([tuple(r) for r in db.execute(q, a)])

show("SELECT COUNT(*), SUM(amount), AVG(amount), MAX(amount) FROM orders")
show("""SELECT customer_id, COUNT(*) AS n, SUM(amount) AS total
        FROM orders GROUP BY customer_id ORDER BY total DESC""")
show("SELECT substr(day, 1, 7) AS month, SUM(amount) FROM orders GROUP BY month")
show("""SELECT customer_id, SUM(amount) AS total
        FROM orders
        WHERE day >= '2026-11-15'        -- filters rows, before grouping
        GROUP BY customer_id
        HAVING SUM(amount) >= 800        -- filters groups, after grouping""")
```

```text
[(6, 2700, 450.0, 900)]
[(1, 3, 1000), (3, 1, 900), (2, 2, 800)]
[('2026-11', 1500), ('2026-12', 1200)]
[(2, 800), (3, 900)]
```

`GROUP BY` makes one row from each group. Every selected column must either be in `GROUP BY` or inside a function such as `SUM`. Otherwise the database would not know which of the many values to show.

**WHERE or HAVING?** This question comes up in nearly every interview. The answer lies in the order in which a query is carried out, which is different from how it is written:

```text
FROM / JOIN  →  WHERE  →  GROUP BY  →  HAVING  →  SELECT  →  ORDER BY  →  LIMIT
```

`WHERE` sees single rows. `HAVING` sees finished groups. The order also explains why you cannot use a name from `SELECT` in `WHERE`: at that moment, it does not exist yet.

## Joining

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, city TEXT);
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER);
INSERT INTO customers VALUES (1,'Asha','Cuttack'),(2,'Ravi','Puri'),(3,'Meera','Puri'),(4,'John',NULL);
INSERT INTO orders VALUES (1,1,500),(2,1,300),(3,2,700),(4,3,900);
""")
def show(q, *a):
    for r in db.execute(q, a):
        print("  ", tuple(r))

print("inner join:")
show("SELECT c.name, o.amount FROM customers c JOIN orders o ON o.customer_id = c.id")
print("left join, all customers:")
show("""SELECT c.name, COUNT(o.id) AS n, COALESCE(SUM(o.amount), 0) AS total
        FROM customers c LEFT JOIN orders o ON o.customer_id = c.id
        GROUP BY c.id ORDER BY total DESC""")
print("customers without an order:")
show("SELECT c.name FROM customers c LEFT JOIN orders o ON o.customer_id = c.id WHERE o.id IS NULL")
```

```text
inner join:
   ('Asha', 500)
   ('Asha', 300)
   ('Ravi', 700)
   ('Meera', 900)
left join, all customers:
   ('Meera', 1, 900)
   ('Asha', 2, 800)
   ('Ravi', 1, 700)
   ('John', 0, 0)
customers without an order:
   ('John',)
```

- An **inner join** keeps only pairs. John has disappeared.
- A **left join** keeps every row of the left table. Where a partner is missing, the columns are `NULL`.
- `COUNT(o.id)` counts 0 for John, since `COUNT(column)` ignores `NULL`. `COUNT(*)` would count 1, because the row exists. This is a classic mistake.
- `COALESCE` returns the first value that is not `NULL`.

The last query, a left join with `IS NULL`, finds things that are **missing**: customers without orders, or products without reviews. Learn this pattern.

### NULL is not a value

`NULL` means "unknown". Is an unknown city different from Puri? Also unknown. So `city <> 'Puri'` does not return John, and `city = NULL` never returns anything. Write `IS NULL`. And take care with `NOT IN`: if the list contains a single `NULL`, the result is always empty. Use `NOT EXISTS` for that.

## Queries built from queries

A **CTE** (common table expression) gives a name to an intermediate result. Long queries become readable from top to bottom:

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, city TEXT);
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER);
INSERT INTO customers VALUES (1,'Asha','Cuttack'),(2,'Ravi','Puri'),(3,'Meera','Puri');
INSERT INTO orders VALUES (1,1,500),(2,1,300),(3,2,700),(4,3,900),(5,2,100);
""")
rows = db.execute("""
WITH totals AS (
    SELECT customer_id, SUM(amount) AS total FROM orders GROUP BY customer_id
), average AS (
    SELECT AVG(total) AS value FROM totals
)
SELECT c.name, t.total, ROUND(t.total - a.value, 1) AS above_average
FROM totals t
JOIN customers c ON c.id = t.customer_id
CROSS JOIN average a
WHERE t.total >= a.value
ORDER BY t.total DESC
""").fetchall()
print(rows)
```

```text
[('Meera', 900, 66.7)]
```

## Window functions

`GROUP BY` folds rows together. A **window function** calculates over a group and **keeps every row**. It is the difference between `agg` and `transform` in pandas:

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE sales (city TEXT, item TEXT, day TEXT, amount INTEGER);
INSERT INTO sales VALUES ('Puri','tea','01',50),('Puri','cake','02',90),('Puri','samosa','03',90),
  ('Cuttack','tea','01',70),('Cuttack','cake','02',20),('Cuttack','samosa','03',40);
""")
print("rank within each city:")
for r in db.execute("""
    SELECT city, item, amount,
           ROW_NUMBER() OVER (PARTITION BY city ORDER BY amount DESC, item) AS row_no,
           RANK()       OVER (PARTITION BY city ORDER BY amount DESC)       AS rank_no
    FROM sales ORDER BY city, row_no"""):
    print("  ", r)

print("best item per city:")
for r in db.execute("""
    WITH ranked AS (SELECT *, ROW_NUMBER() OVER (PARTITION BY city ORDER BY amount DESC, item) AS n FROM sales)
    SELECT city, item, amount FROM ranked WHERE n = 1 ORDER BY city"""):
    print("  ", r)

print("running total and change:")
for r in db.execute("""
    SELECT day, amount, SUM(amount) OVER (ORDER BY day) AS running,
           amount - LAG(amount) OVER (ORDER BY day) AS change
    FROM sales WHERE city = 'Puri'"""):
    print("  ", r)
```

```text
rank within each city:
   ('Cuttack', 'tea', 70, 1, 1)
   ('Cuttack', 'samosa', 40, 2, 2)
   ('Cuttack', 'cake', 20, 3, 3)
   ('Puri', 'cake', 90, 1, 1)
   ('Puri', 'samosa', 90, 2, 1)
   ('Puri', 'tea', 50, 3, 3)
best item per city:
   ('Cuttack', 'tea', 70)
   ('Puri', 'cake', 90)
running total and change:
   ('01', 50, 50, None)
   ('02', 90, 140, 40)
   ('03', 90, 230, 0)
```

`PARTITION BY` forms the groups and `ORDER BY` gives the order inside them. "The top n per group" with `ROW_NUMBER` is probably the most frequent advanced SQL question of all. `ROW_NUMBER` breaks ties, `RANK` gives equal places and then skips, and `DENSE_RANK` does not skip.

## SQL from Python, safely

Never build a query by gluing text together:

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("CREATE TABLE users (name TEXT, secret TEXT); INSERT INTO users VALUES ('asha','A1'),('ravi','R2');")

typed = "x' OR '1'='1"                        # what an attacker types into the name field
print("glued:", db.execute(f"SELECT secret FROM users WHERE name = '{typed}'").fetchall())
print("safe :", db.execute("SELECT secret FROM users WHERE name = ?", (typed,)).fetchall())
```

```text
glued: [('A1',), ('R2',)]
safe : []
```

The first version handed over all secrets. The attacker's text became part of the command. This is **SQL injection**, and it has been one of the most harmful mistakes on the web for decades. With a **parameter** (`?`, or `%s` in other drivers), the text is always treated as a value. The same care is needed when a language model writes SQL for you: use an account that can only read, and allow only `SELECT`.

Parameters also make repeated queries faster, because the database can reuse its plan. In larger projects you will meet an **ORM** such as SQLAlchemy, which turns rows into Python objects and always uses parameters. It is comfortable for simple reading and writing. For reports and difficult questions, plain SQL is usually clearer, and you should be able to read the SQL that an ORM produces. Otherwise you will not notice when one harmless line of Python sends a thousand queries, one for each row. This is known as the N+1 problem.

## Why is it slow? Indexes

Without help, the database reads the whole table. An **index** is a sorted list with pointers, like the one at the back of a book:

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER)")
db.executemany("INSERT INTO orders (customer_id, amount) VALUES (?, ?)", ((i % 1000, i) for i in range(20_000)))
question = "EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id = 7"
print("before:", db.execute(question).fetchone()[3])
db.execute("CREATE INDEX idx_customer ON orders (customer_id)")
print("after :", db.execute(question).fetchone()[3])
```

```text
before: SCAN orders
after : SEARCH orders USING INDEX idx_customer (customer_id=?)
```

**SCAN** means reading everything, and **SEARCH** means jumping to the right place. For the first check of a slow query, look at its plan with `EXPLAIN`. Index the columns that you filter and join by. But do not index everything: each index costs space and slows down every insert. An index on `(city, day)` helps for the city alone and for both together, but not for the day alone, just as a phone book sorted by surname does not help you find a first name.

## All or nothing: transactions

A transfer takes money from one account and adds it to another. If the program crashes in between, money vanishes. A **transaction** bundles several changes. Either all of them happen, or none:

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("CREATE TABLE acc (name TEXT, money INTEGER CHECK (money >= 0)); INSERT INTO acc VALUES ('a',100),('b',0);")

def transfer(amount):
    try:
        with db:                              # commits at the end, or rolls back after an error
            db.execute("UPDATE acc SET money = money + ? WHERE name = 'b'", (amount,))
            db.execute("UPDATE acc SET money = money - ? WHERE name = 'a'", (amount,))
        return "ok"
    except sqlite3.IntegrityError:
        return "refused"

for amount in (60, 500):
    print(transfer(amount), db.execute("SELECT * FROM acc").fetchall())
```

```text
ok [('a', 40), ('b', 60)]
refused [('a', 40), ('b', 60)]
```

In the second transfer, account b had already received the money when the rule `money >= 0` failed. The rollback took it back. The guarantees behind this are known as **ACID**: atomicity, consistency, isolation, durability.

## In the interview: how it sounds

**Interviewer:** "Find the second-highest salary."

**You:** "Can several people share the highest one, and what should I return if there is no second?" *Always clarify ties.*

**You:** "I would use `DENSE_RANK() OVER (ORDER BY salary DESC)` in a CTE and take the rows with rank 2. Equal salaries share a rank, and it also works for the n-th highest and per department, if I add `PARTITION BY`. The short version is `SELECT MAX(salary) FROM staff WHERE salary < (SELECT MAX(salary) FROM staff)`, which returns `NULL` if there is none."

Two solutions, and the reason for preferring one of them.

Practise by writing the question in one plain sentence first. If you cannot say it, you cannot query it.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| `= NULL` | `IS NULL` |
| `COUNT(*)` after a left join | `COUNT(right_table.id)` |
| A condition on the right table in `WHERE` after a left join | Put it into `ON`, or it becomes an inner join |
| f-strings in queries | Parameters |
| `SELECT *` in programs | Name the columns you need |

## Exercises

Use the tables `customers` and `orders` from the beginning.

1. The total amount per city, highest first.
2. For each customer, the date of the latest order.
3. All months with a total of more than 1,000.

<details><summary>Solution to exercise 1</summary>

```sql
SELECT c.city, SUM(o.amount) AS total
FROM orders o JOIN customers c ON c.id = o.customer_id
GROUP BY c.city ORDER BY total DESC;
```

</details>

<details><summary>Solution to exercise 2</summary>

```sql
SELECT c.name, MAX(o.day) AS latest
FROM customers c LEFT JOIN orders o ON o.customer_id = c.id
GROUP BY c.id;
```

If you also need the *amount* of that order, `MAX` is not enough. Use `ROW_NUMBER` and take row 1.
</details>

<details><summary>Solution to exercise 3</summary>

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("""CREATE TABLE orders (day TEXT, amount INTEGER);
INSERT INTO orders VALUES ('2026-11-03',500),('2026-11-20',300),('2026-11-21',700),('2026-12-02',100),('2026-12-05',900),('2026-12-09',200);""")
print(db.execute("""SELECT substr(day,1,7) AS month, SUM(amount) FROM orders
                    GROUP BY month HAVING SUM(amount) > 1000""").fetchall())
```

Both months are above 1,000. Change the limit to 1,200 and December disappears, because `>` excludes the border. Always ask whether "more than" or "at least" is meant.
</details>

```questions
[B] What are a primary key and a foreign key?
A primary key identifies each row uniquely. A foreign key refers to the primary key of another table and connects the two.
[B] What is the difference between WHERE and HAVING?
WHERE filters rows before grouping. HAVING filters groups after the aggregates are computed.
[B] What is the difference between an inner and a left join?
An inner join returns only matching pairs. A left join returns all rows of the left table, with NULL where nothing matches.
[I] In which order is a query evaluated?
FROM and JOIN, WHERE, GROUP BY, HAVING, SELECT, ORDER BY, LIMIT.
[I] What does an index do, and what does it cost?
It lets the database find rows without reading the whole table, usually with a B-tree. It takes space and slows down inserts, updates and deletes.
[I] What is a window function?
A function that computes over related rows without folding them together, for example a rank within a group, a running total or the previous value.
[A] Explain ACID.
Atomicity: all changes or none. Consistency: the rules of the schema hold afterwards. Isolation: transactions running at the same time do not disturb each other, to the degree of the chosen level. Durability: committed changes survive a crash.
[A] A query became slow as the table grew. How do you proceed?
Read the plan with EXPLAIN ANALYZE, compare estimated and actual row counts, and look for full scans, large sorts and nested loops over many rows. Then add a fitting composite or covering index, rewrite conditions that prevent its use, such as functions on the column, update the statistics, select fewer columns, use keyset pagination, and consider partitions or pre-computed summaries.
```

```quiz
[
  {"q": "Which condition finds customers without a city?", "options": ["city = NULL", "city IS NULL", "city = ''"], "answer": 1, "why": "NULL is unknown, so comparing with = never gives true."},
  {"q": "You want groups with more than 5 rows. Where does the condition go?", "options": ["WHERE", "HAVING", "ORDER BY"], "answer": 1, "why": "The count exists only after grouping."},
  {"q": "What prevents SQL injection?", "options": ["Checking for quotation marks", "Parameters", "A longer password"], "answer": 1, "why": "The database never reads the value as a command."}
]
```
