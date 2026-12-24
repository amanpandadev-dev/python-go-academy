"Find the second highest salary." This question is so old that your interviewer was probably asked it, too. It is still used, because it shows in two minutes whether somebody has really worked with SQL, or only read about it: what about equal salaries? What if there is only one?

SQL cannot be learned by reading. So this lesson starts with a desk where you write real queries. The rest explains the few patterns behind nearly all interview tasks.

> **In one sentence:** "I first decide what one row of the answer means, then I join, filter and group until I have it, and I check equal values, NULL and empty groups."

If SELECT and JOIN are new for you, read [the first SQL lesson](#py-sql) before this one.

## Practise here

13 tasks, from easy to hard. Your query is checked twice: with the tables you see, and with hidden ones. So a query that is right by luck is found out.

```visual
sqldesk
```

Stuck on a task for more than ten minutes? Read the pattern below, and then try again. Writing it yourself the second time is what makes it stay.

## The problem it solves

A table is a pile of facts. A manager does not ask for facts, but for answers: "Who is our best customer in each city?" SQL lets you describe the answer, and the database finds a fast way to it.

**An analogy.** You ask a kitchen for "a vegetable soup, no salt, for four". You do not say which pot to use. In SQL you say **what**, not **how**. If you catch yourself thinking "first go through all rows, then remember the largest", stop. Think in sets: "the rows for which no larger one exists".

## The order in which SQL works

You write SELECT first, but it is carried out almost last. This table explains half of all error messages:

| Step | Part | What it does |
| --- | --- | --- |
| 1 | FROM, JOIN | Puts the tables together |
| 2 | WHERE | Throws out rows |
| 3 | GROUP BY | Makes groups |
| 4 | HAVING | Throws out groups |
| 5 | SELECT, window functions | Calculates the columns |
| 6 | DISTINCT | Removes equal rows |
| 7 | ORDER BY | Sorts |
| 8 | LIMIT | Takes the first ones |

So `WHERE COUNT(*) > 1` cannot work: when WHERE runs, there are no groups yet. That is what HAVING is for. And a window function cannot stand in WHERE, because it is calculated later. Put it into a `WITH` block and filter outside.

## Pattern 1: which row survives the join?

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE teams (id INTEGER, name TEXT);
CREATE TABLE people (name TEXT, team_id INTEGER);
INSERT INTO teams VALUES (1,'Data'),(2,'Legal');
INSERT INTO people VALUES ('Asha',1),('Ravi',1),('Dev',NULL);
""")
def show(title, query):
    print(f"{title:28}", db.execute(query).fetchall())

show("inner join", "SELECT t.name, p.name FROM teams t JOIN people p ON p.team_id = t.id")
show("left join", "SELECT t.name, p.name FROM teams t LEFT JOIN people p ON p.team_id = t.id")
show("COUNT(*) is wrong", "SELECT t.name, COUNT(*) FROM teams t LEFT JOIN people p ON p.team_id = t.id GROUP BY t.id, t.name")
show("COUNT(p.name) is right", "SELECT t.name, COUNT(p.name) FROM teams t LEFT JOIN people p ON p.team_id = t.id GROUP BY t.id, t.name")
show("a filter in WHERE", "SELECT t.name, p.name FROM teams t LEFT JOIN people p ON p.team_id = t.id WHERE p.name <> 'Ravi'")
show("the same filter in ON", "SELECT t.name, p.name FROM teams t LEFT JOIN people p ON p.team_id = t.id AND p.name <> 'Ravi'")
```

```text
inner join                   [('Data', 'Asha'), ('Data', 'Ravi')]
left join                    [('Data', 'Asha'), ('Data', 'Ravi'), ('Legal', None)]
COUNT(*) is wrong            [('Data', 2), ('Legal', 1)]
COUNT(p.name) is right       [('Data', 2), ('Legal', 0)]
a filter in WHERE            [('Data', 'Asha')]
the same filter in ON        [('Data', 'Asha'), ('Legal', None)]
```

Look closely at two traps:

- `COUNT(*)` counts rows, and the LEFT JOIN makes one row for Legal, filled with NULL. So it says 1. `COUNT(p.name)` counts only values.
- The filter in `WHERE` threw out Legal, because `NULL <> 'Ravi'` is not true. **A condition on the right table of a LEFT JOIN belongs into ON.** This is one of the most frequent mistakes in real reports.

## Pattern 2: NULL means "unknown"

`NULL = NULL` is not true. It is unknown. The most dangerous consequence:

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE customers (id INTEGER, name TEXT);
CREATE TABLE orders (customer_id INTEGER);
INSERT INTO customers VALUES (1,'Anil'),(2,'Bina');
INSERT INTO orders VALUES (1),(NULL);
""")
print("NOT IN:    ", db.execute("SELECT name FROM customers WHERE id NOT IN (SELECT customer_id FROM orders)").fetchall())
print("NOT EXISTS:", db.execute("SELECT name FROM customers c WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id)").fetchall())
```

```text
NOT IN:     []
NOT EXISTS: [('Bina',)]
```

Bina has no order, but `NOT IN` returns nobody. Why? "Is 2 different from 1 and from *unknown*?" Nobody can say. One single NULL empties the whole answer. **Use NOT EXISTS.** Interviewers wait for this sentence.

## Pattern 3: the best of each group

"The latest order of each customer", "the best paid in each department", "the top three products per city": this is *the* interview pattern. The tool is a window function. It calculates over a group, but keeps every row.

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE pay (team TEXT, name TEXT, salary INTEGER);
INSERT INTO pay VALUES ('Data','Asha',95),('Data','Ravi',70),('Data','Meera',70),('Data','Lata',61),('Backend','Sara',91),('Backend','John',88);
""")
print("team     name   salary  ROW_NUMBER  RANK  DENSE_RANK")
for r in db.execute("""
    SELECT team, name, salary,
           ROW_NUMBER() OVER (PARTITION BY team ORDER BY salary DESC, name),
           RANK()       OVER (PARTITION BY team ORDER BY salary DESC),
           DENSE_RANK() OVER (PARTITION BY team ORDER BY salary DESC)
    FROM pay ORDER BY team, salary DESC, name"""):
    print("{:8} {:6} {:6}  {:10}  {:4}  {:10}".format(*r))
```

```text
team     name   salary  ROW_NUMBER  RANK  DENSE_RANK
Backend  Sara       91           1     1           1
Backend  John       88           2     2           2
Data     Asha       95           1     1           1
Data     Meera      70           2     2           2
Data     Ravi       70           3     2           2
Data     Lata       61           4     4           3
```

- `PARTITION BY team` starts the counting again for each team.
- **ROW_NUMBER** gives each row its own number, also for equal salaries. For "exactly one row per customer".
- **RANK** gives equal ones the same place and then leaves a gap: 1, 2, 2, 4. As in sports.
- **DENSE_RANK** leaves no gap: 1, 2, 2, 3. For "the second highest *salary*".

**Always ask: "What should happen with equal values?"** The answer decides which of the three you need. The question alone gives you a point.

The older way without window functions is also worth knowing: "the rows for which no better one exists", with `NOT EXISTS (... AND other.salary > p.salary)`.

## Pattern 4: compare with the row before

`LAG` looks at the previous row, `LEAD` at the next, and `SUM(...) OVER (ORDER BY day)` adds up as it goes.

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("CREATE TABLE sales (day TEXT, income INTEGER); INSERT INTO sales VALUES ('12-01',100),('12-02',150),('12-02',50),('12-03',90);")
q = """SELECT day, income, SUM(income) OVER (ORDER BY day) AS total,
              SUM(income) OVER (ORDER BY day ROWS UNBOUNDED PRECEDING) AS row_by_row
       FROM sales"""
for r in db.execute(q): print(r)
```

```text
('12-01', 100, 100, 100)
('12-02', 150, 300, 250)
('12-02', 50, 300, 300)
('12-03', 90, 390, 390)
```

Here is a trap that even experienced people miss. There are two rows for 12-02, and `total` shows 300 for *both*. Without further words, a window with ORDER BY includes all rows with the **same** value. With `ROWS UNBOUNDED PRECEDING` it goes row by row. The clean way: first one row per day with GROUP BY, then the window.

## Pattern 5: islands

"Who logged in on three days in a row?" The trick is beautiful. Number the days of a person, and subtract the number from the date:

| Day | Number | Day − number |
| --- | --- | --- |
| 1 Dec | 1 | **30 Nov** |
| 2 Dec | 2 | **30 Nov** |
| 3 Dec | 3 | **30 Nov** |
| 7 Dec | 4 | 3 Dec |

Days in a row give the *same* result, so they form a group. Count each group. Remove double days first, otherwise the numbers do not fit. This is task 13. In PostgreSQL you write `day - n::int`, in SQLite `date(day, '-' || n || ' days')`.

## Pattern 6: rows into columns

`SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END)` adds only some of the rows. With several of them in one SELECT, each status becomes a column. PostgreSQL has a nicer form: `SUM(amount) FILTER (WHERE status = 'paid')`.

## In the interview: how it sounds

**Interviewer:** "Give me the second highest salary."

**You:** "Do you mean the second person, or the second different salary? ... The salary. So with 95, 91, 91 the answer is 91. I take the largest salary that is smaller than the largest. If everybody earns the same, `MAX` of nothing gives NULL, which I would find right. For the *n*-th salary, I would use DENSE_RANK instead. Shall I write that version?"

```sql
SELECT MAX(salary) FROM employees
WHERE salary < (SELECT MAX(salary) FROM employees);
```

Write slowly, and say what one row of each step means. Then test aloud with three small rows. That is worth more than speed.

## Common mistakes

| Mistake | Better |
| --- | --- |
| `NOT IN` with a list that can contain NULL | `NOT EXISTS` |
| Filter on the right table in WHERE after a LEFT JOIN | Put it into ON |
| `COUNT(*)` after a LEFT JOIN | `COUNT(right_table.id)` |
| Sums that are too high after two joins | Each order is repeated for each item *and* each payment. Group first, then join |
| `DISTINCT` to repair double rows | Find out why they are double. Usually the join is wrong |
| Relying on an order without ORDER BY | There is none, even if it looks like it |

## Task against the clock

Do these three on the SQL desk without a hint: task 7, task 9 and task 12.

```task
minutes: 25
- [2] Task 7 is green, and I used RANK, not ROW_NUMBER, because of equal salaries
- [2] Task 9 is green
- [2] Task 12 is green
- [1] Before writing, I said aloud what one row of the answer is
- [1] I asked myself what happens with equal values
- [1] I asked myself what happens with NULL
- [1] I can explain why a window function cannot stand in WHERE
```

## Exercises

1. What do `COUNT(*)`, `COUNT(email)` and `COUNT(DISTINCT email)` give for the emails `a`, `a`, `b`, NULL?
2. A table contains some rows twice. Delete the copies, and keep the row with the smallest id.
3. A report joins `orders` with `items` and `payments` and shows too much income. Explain it with one order, two items and two payments, and repair it.

<details><summary>Solution to exercise 1</summary>

4, 3 and 2. `COUNT(*)` counts rows. The other two do not see NULL.
</details>

<details><summary>Solution to exercise 2</summary>

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("CREATE TABLE c (id INTEGER PRIMARY KEY, email TEXT); INSERT INTO c VALUES (1,'a'),(2,'b'),(3,'a'),(4,'a'),(5,'b');")
db.execute("DELETE FROM c WHERE id NOT IN (SELECT MIN(id) FROM c GROUP BY email)")
print(db.execute("SELECT * FROM c").fetchall())
db.execute("CREATE UNIQUE INDEX one_email ON c (email)")      # so that it cannot happen again
```

```text
[(1, 'a'), (2, 'b')]
```

`NOT IN` is safe here, because an id is never NULL. In real life: first run it as a SELECT and look at what would be deleted. And add the unique index, otherwise you will do the same next month.
</details>

<details><summary>Solution to exercise 3</summary>

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("""CREATE TABLE items (order_id INTEGER, price INTEGER); CREATE TABLE payments (order_id INTEGER, amount INTEGER);
INSERT INTO items VALUES (1,100),(1,200); INSERT INTO payments VALUES (1,250),(1,50);""")
print("wrong:", db.execute("SELECT SUM(price), SUM(amount) FROM items JOIN payments USING (order_id)").fetchone())
print("right:", db.execute("""
  WITH i AS (SELECT order_id, SUM(price) AS price FROM items GROUP BY order_id),
       p AS (SELECT order_id, SUM(amount) AS amount FROM payments GROUP BY order_id)
  SELECT i.price, p.amount FROM i JOIN p USING (order_id)""").fetchone())
```

```text
wrong: (600, 600)
right: (300, 300)
```

Two items times two payments are four rows, so everything is counted twice. This is called **fan-out**. Bring each side to one row per order first, then join.
</details>

## Read the source

[The PostgreSQL tutorial on window functions](https://www.postgresql.org/docs/current/tutorial-window.html) is short and good. [The page about SELECT](https://www.postgresql.org/docs/current/sql-select.html) describes the order of the steps.

```questions
[B] What is the difference between WHERE and HAVING?
WHERE removes rows before they are grouped. HAVING removes groups afterwards, so it can use COUNT or SUM.
[B] What is the difference between INNER JOIN and LEFT JOIN?
INNER JOIN keeps only rows with a partner on both sides. LEFT JOIN keeps all rows of the left table and fills the missing right side with NULL.
[B] What is the difference between UNION and UNION ALL?
UNION removes equal rows, which needs extra work. UNION ALL keeps everything. Use UNION ALL unless you really want to remove duplicates.
[B] How do you find duplicates?
Group by the columns that should be unique and keep the groups with HAVING COUNT(*) > 1.
[I] What is the difference between ROW_NUMBER, RANK and DENSE_RANK?
For equal values, ROW_NUMBER still counts on, RANK gives the same place and leaves a gap, and DENSE_RANK gives the same place without a gap.
[I] Why can NOT IN give an empty answer?
If the list contains a NULL, the comparison is unknown for every value that is not in the list, so no row passes. NOT EXISTS does not have this problem.
[I] What is the difference between a window function and GROUP BY?
GROUP BY makes one row out of each group. A window function calculates over the group and keeps all rows, so you can compare each row with its group.
[I] Why can a sum be too high after a join?
If one order has several partners in two tables, each combination becomes a row and values are counted several times. Aggregate each table to one row per key first, then join.
[A] How do you find days in a row for each user?
Take the different days, number them for each user, and subtract the number from the day. Days in a row give the same date, so group by it and count.
[A] A window with SUM and ORDER BY day shows the same total for two rows of one day. Why?
The default frame is RANGE up to the current row, and it includes all rows with an equal sort value. Write ROWS UNBOUNDED PRECEDING, or aggregate to one row per day first.
```

```quiz
[
  {"q": "Which step comes first when a query is carried out?", "options": ["SELECT", "WHERE", "FROM"], "answer": 2, "why": "First the tables are put together, then rows are filtered."},
  {"q": "Salaries: 95, 70, 70, 61. Which function gives the 61 the place 3?", "options": ["ROW_NUMBER", "RANK", "DENSE_RANK"], "answer": 2, "why": "ROW_NUMBER and RANK give 4 here."},
  {"q": "You need exactly one row per customer, the latest order. What fits?", "options": ["ROW_NUMBER and then n = 1", "DISTINCT", "RANK and then place = 1"], "answer": 0, "why": "With two orders at the same time, RANK would return both."}
]
```
