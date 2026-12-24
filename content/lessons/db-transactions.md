A concert has 5 tickets left. Two people buy one each, in the same second. Both get their ticket and a friendly email. Then somebody looks into the database: 4 tickets left. No error, no crash, no line in a log. Only a chair with two owners.

You know this problem from [the lesson about locks](#iv-os-locks). In a database, it happens even in programs without any threads, because many users come at once. The tool against it is the **transaction**. And the part that nearly everybody gets wrong in interviews is the **isolation level**.

> **In one sentence:** "A transaction makes several changes happen completely or not at all; its isolation level decides which mistakes of simultaneous transactions the database prevents, and the default prevents fewer than most people think."

## Cause the mistake yourself

You decide who may go next. Sell one ticket too many. Then choose **Repeatable read** and try the same order again. Then try "Two doctors", where even this level is not enough.

```visual
isolation
```

This simulator behaves like PostgreSQL. For this lesson, all 150 possible orders were also run on a real PostgreSQL 16, with the same results.

## The problem it solves

Two different dangers, and one tool:

1. **Something breaks in the middle.** The money has left account A, and then the power fails, before it reaches B.
2. **Somebody comes in between.** Two programs read the same number, and both write.

**An analogy.** A notary has a contract in front of him: "Anna gives the house, Ben gives the money." Either both signatures are on it, or the paper goes into the bin. Nobody outside ever sees a contract with one signature. And the notary does not deal with two buyers for the same house at the same time.

## ACID in plain words

| Letter | Meaning | Who takes care of it |
| --- | --- | --- |
| **A**tomicity | All or nothing | The database. After an error, everything is undone |
| **C**onsistency | The rules hold before and after | You write the rules (NOT NULL, UNIQUE, CHECK, foreign keys), the database checks them |
| **I**solation | Simultaneous transactions do not disturb each other | The database, *as far as the level you choose* |
| **D**urability | What is confirmed survives a crash | The database writes a log to disk first (WAL), and only then says "done" |

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("""CREATE TABLE accounts (name TEXT PRIMARY KEY, money INTEGER CHECK (money >= 0));
                    INSERT INTO accounts VALUES ('A', 100), ('B', 0);""")

def transfer(amount):
    try:
        with db:                                      # BEGIN ... COMMIT, or ROLLBACK after an error
            db.execute("UPDATE accounts SET money = money + ? WHERE name = 'B'", (amount,))
            db.execute("UPDATE accounts SET money = money - ? WHERE name = 'A'", (amount,))
        return "done"
    except sqlite3.IntegrityError as e:
        return f"undone: {e}"

for amount in (70, 70):
    print(transfer(amount), db.execute("SELECT * FROM accounts").fetchall())
```

```text
done [('A', 30), ('B', 70)]
undone: CHECK constraint failed: money >= 0 [('A', 30), ('B', 70)]
```

In the second transfer, B had already received the money when the rule `money >= 0` was broken. The database took it back. That is atomicity, together with a rule.

(In real code, you would take the money *first*. The order here is on purpose, to show that it is undone.)

## Four mistakes of simultaneous transactions

| Name | What happens | Example |
| --- | --- | --- |
| **Dirty read** | You read something that is never confirmed | You see a price that is rolled back a moment later |
| **Non-repeatable read** | You read the same row twice and get two values | A report: total at the top does not fit the rows below |
| **Lost update** | Two read, both write, one change disappears | The tickets |
| **Write skew** | Two read the same thing and change *different* rows, and a rule breaks | The two doctors |

A **phantom** is a relative of the second one: the same *search* gives additional rows, because somebody inserted some.

## The isolation levels

In PostgreSQL:

| Level | Idea | Prevents | Price |
| --- | --- | --- | --- |
| **Read committed** (default) | Each *statement* sees what is confirmed now | Dirty reads | None |
| **Repeatable read** | The whole *transaction* sees one snapshot | Also non-repeatable reads, phantoms and lost updates | A transaction can be stopped: repeat it |
| **Serializable** | The result is as if they had run one after the other | All, also write skew | More are stopped. Repeat them |

Three facts that surprise most people:

- The default is **not** the safe one. With read committed, the ticket mistake happens.
- PostgreSQL never shows dirty reads, even if you ask for the level "read uncommitted".
- **The names do not mean the same everywhere.** MySQL (InnoDB) has repeatable read as the default, but there it does *not* stop the lost update of our example. So say which database you mean.

How can a reader see an old value while somebody writes? The database keeps **several versions** of a row. This is **MVCC**, multi-version concurrency control. The result: *readers do not block writers, and writers do not block readers*. Only two writers of the *same row* wait for each other. The old versions must be cleaned up later. In PostgreSQL, this is the job of `VACUUM`.

## Four ways to sell the last ticket correctly

**1. One statement, with a condition.** The best way whenever it is possible:

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("CREATE TABLE concerts (id INTEGER PRIMARY KEY, tickets INTEGER); INSERT INTO concerts VALUES (1, 2);")

def buy():
    with db:
        changed = db.execute("UPDATE concerts SET tickets = tickets - 1 WHERE id = 1 AND tickets > 0").rowcount
    return "ticket" if changed == 1 else "sold out"

print([buy() for _ in range(4)], db.execute("SELECT tickets FROM concerts").fetchone())
```

```text
['ticket', 'ticket', 'sold out', 'sold out'] (0,)
```

There is no reading in the program, so there is no gap between reading and writing. The database locks the row for a moment. **The number of changed rows is the answer.** Remember this pattern. It solves half of all such interview tasks.

**2. Lock the row while you think.** If the program must calculate in between:

```sql
BEGIN;
SELECT tickets FROM concerts WHERE id = 1 FOR UPDATE;   -- everybody else waits here
-- calculate in the program
UPDATE concerts SET tickets = 4 WHERE id = 1;
COMMIT;
```

This is **pessimistic locking**. Keep it short. Never wait for a person or another service while you hold it. And lock several rows in a fixed order, otherwise you get a deadlock.

**3. A version number.** Read without a lock, and check when writing that nobody was faster:

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("CREATE TABLE pages (id INTEGER PRIMARY KEY, text TEXT, version INTEGER); INSERT INTO pages VALUES (1, 'old', 7);")

def save(text, version_i_read):
    with db:
        n = db.execute("UPDATE pages SET text = ?, version = version + 1 WHERE id = 1 AND version = ?", (text, version_i_read)).rowcount
    return "saved" if n else "somebody was faster: load again"

asha = ravi = 7                                       # both opened the page and saw version 7
print("Asha:", save("Asha's text", asha))
print("Ravi:", save("Ravi's text", ravi))
```

```text
Asha: saved
Ravi: somebody was faster: load again
```

This is **optimistic locking**. It is made for forms that are open for minutes, because nobody has to wait. It is bad if everybody changes the same row, because then nearly everybody must start again.

**4. A stricter level, with repeating.** The program must be ready to do it again:

```python
class Conflict(Exception):
    """Stands for the error 40001, 'could not serialize access'."""

def with_retry(work, attempts=5):
    for n in range(1, attempts + 1):
        try:
            return work(), n
        except Conflict:
            if n == attempts: raise                   # in real code: also a short random wait

results = iter([Conflict, Conflict, "ticket 5"])
def work():                                           # the WHOLE transaction, with its reading
    r = next(results)
    if r is Conflict: raise Conflict
    return r

print(with_retry(work))
```

```text
('ticket 5', 3)
```

Repeat the *whole* transaction with the reading, not only the last statement. Otherwise you write a number that was calculated from old values. And do not send emails inside: they would be sent for each attempt.

| Situation | Choose |
| --- | --- |
| Simple change of one row | 1, condition in the UPDATE |
| Calculation in the program, many conflicts | 2, FOR UPDATE |
| A person edits for minutes, few conflicts | 3, version number |
| A rule over several rows | 4, serializable, or 2 on a common row |

## In real work

- **Short transactions.** An open transaction keeps locks, and prevents the cleaning of old versions. The classic: a program opens a transaction, calls a language model for 20 seconds, and then writes. Call first, then open the transaction.
- **"Idle in transaction"** in the list of PostgreSQL connections means that somebody forgot to end one. Set a limit for it.
- **An error ends the transaction.** In PostgreSQL, after an error every further statement fails until ROLLBACK.
- **Constraints are your best friends.** `UNIQUE (concert_id, seat)` makes the double sale of a seat impossible, whatever your code does. A check in the program can be avoided by a race. A rule in the database cannot.

## In the interview: how it sounds

**Interviewer:** "Two users book the last room at the same time. How do you prevent a double booking?"

**You:** "The final decision must be made in the database, because my service runs on several servers. The simplest way is a condition: update the room to 'booked' where it is still free, and check that one row was changed. Whoever gets zero rows is told that it is gone. If bookings are for date ranges, a plain unique key is not enough. In PostgreSQL, an exclusion constraint can forbid overlapping ranges for the same room. I would not hold a lock while the user pays. I would reserve the room for ten minutes, and then confirm or release it."

## Common mistakes

| Mistake | Better |
| --- | --- |
| "It is in a transaction, so it is safe" | With read committed, read-calculate-write still loses updates |
| Check with SELECT, then INSERT | A unique key, and handle the error |
| Serializable without repeating | Users see errors |
| Calls to other services inside a transaction | Before or after it |
| "Isolation levels are the same in every database" | Say which one you mean |

## Task against the clock

*"A wallet app. Users send money to each other. The same user can press the button twice. Two transfers can go in opposite directions at the same moment. A balance may never be negative."* Write the tables and the transaction in SQL.

```task
minutes: 20
- [2] Both changes and the entry in the history are in one transaction
- [2] Never negative: condition in the UPDATE and check of the row count, or a CHECK constraint
- [2] Pressed twice: a unique key for each transfer
- [2] Opposite directions: lock both accounts in a fixed order, for example by id
- [1] Money as whole numbers (paise) or NUMERIC, not as FLOAT
- [1] A history that is only added to, not just a number that is overwritten
- [1] What the program does after a deadlock or serialization error
```

## Exercises

1. Which mistake is it? (a) The sum of an invoice is 100, but the lines read a moment later add up to 120. (b) Two editors save the same article, and the text of the first is gone. (c) A room allows two bookings of one hour per day. Two people check, both see one booking, both add one.
2. Why does the UPDATE with a condition work under read committed, although two run at the same time? Describe what the second one does.
3. Write a transfer that takes the money first, checks the row count, and creates a history entry with a unique key. Show that it is safe to call twice.

<details><summary>Solution to exercise 1</summary>

(a) Non-repeatable read, or a phantom if a new line was added. (b) Lost update: a version number helps. (c) Write skew: both only *insert* new rows, so no row is in conflict. Serializable helps, or locking the row of the room first.
</details>

<details><summary>Solution to exercise 2</summary>

The second UPDATE finds the row locked and waits. When the first has committed, PostgreSQL reads the *new* version of the row and checks the condition again: `tickets > 0`. If it is now false, the row is left out, and the count is 0. The calculation `tickets - 1` also uses the new value, because it happens in the database and not in the program.
</details>

<details><summary>Solution to exercise 3</summary>

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("""CREATE TABLE accounts (id INTEGER PRIMARY KEY, paise INTEGER NOT NULL CHECK (paise >= 0));
CREATE TABLE transfers (key TEXT PRIMARY KEY, from_id INTEGER, to_id INTEGER, paise INTEGER CHECK (paise > 0));
INSERT INTO accounts VALUES (1, 10000), (2, 0);""")

def send(key, a, b, paise):
    try:
        with db:
            db.execute("INSERT INTO transfers VALUES (?,?,?,?)", (key, a, b, paise))
            if db.execute("UPDATE accounts SET paise = paise - ? WHERE id = ? AND paise >= ?", (paise, a, paise)).rowcount != 1:
                raise ValueError("not enough money")
            if db.execute("UPDATE accounts SET paise = paise + ? WHERE id = ?", (paise, b)).rowcount != 1:
                raise ValueError("no such receiver")
        return "sent"
    except ValueError as e:
        return str(e)
    except sqlite3.IntegrityError:
        return "seen before, or not a valid amount"

for args in [("k1", 1, 2, 7000), ("k1", 1, 2, 7000), ("k2", 1, 2, 7000), ("k3", 1, 9, 100)]:
    print(args, "->", send(*args))
print(db.execute("SELECT * FROM accounts").fetchall(), db.execute("SELECT count(*) FROM transfers").fetchone()[0], "transfer")
```

```text
('k1', 1, 2, 7000) -> sent
('k1', 1, 2, 7000) -> seen before, or not a valid amount
('k2', 1, 2, 7000) -> not enough money
('k3', 1, 9, 100) -> no such receiver
[(1, 3000), (2, 7000)] 1 transfer
```

After "not enough money", the entry with `k2` is undone as well, so the user can try again with the same key later. In PostgreSQL, also lock both accounts in the order of their ids at the start.
</details>

## Read the source

[Transaction isolation](https://www.postgresql.org/docs/current/transaction-iso.html) in the PostgreSQL documentation is exact and readable. The Go track shows the same in a program: [Transactions, indexes and migrations](#go-go-transactions).

```questions
[B] What does ACID stand for?
Atomicity: all or nothing. Consistency: the rules hold. Isolation: simultaneous transactions do not disturb each other, depending on the level. Durability: what is confirmed survives a crash.
[B] What do COMMIT and ROLLBACK do?
COMMIT makes all changes of the transaction permanent and visible for others. ROLLBACK undoes all of them.
[B] What is a dirty read?
Reading data that another transaction has changed, but not committed yet. If it is rolled back, you have read something that never existed.
[I] What is a lost update, and how do you prevent it?
Two transactions read the same value, calculate, and write, so one change disappears. Do the calculation in one UPDATE, lock the row with SELECT FOR UPDATE, use a version number, or use repeatable read with repeating in PostgreSQL.
[I] What is the difference between optimistic and pessimistic locking?
Pessimistic: lock first, others wait. Good with many conflicts and short work. Optimistic: no lock, but check a version when writing and start again after a conflict. Good with few conflicts and long editing.
[I] What is MVCC?
The database keeps several versions of a row, and each transaction sees the versions that fit its snapshot. So readers and writers do not block each other. Old versions must be cleaned up.
[I] What is the default isolation level of PostgreSQL, and what does it not prevent?
Read committed. It does not prevent non-repeatable reads, phantoms, lost updates in read-calculate-write programs, or write skew.
[I] Why is a unique constraint better than checking first in the program?
Between the check and the insert, another transaction can insert the same value. The constraint is checked by the database itself in one step.
[A] Explain write skew with an example, and name two cures.
Two doctors both see that two are on call, and each signs off. They change different rows, so there is no conflict, but the rule is broken. Cures: the level serializable with repeating, or both lock a common row, for example the shift, before they check.
[A] A transaction failed with "could not serialize access". What must the program do?
Repeat the whole transaction from the first read, with a limit for the attempts and a short random wait. Actions outside the database, such as emails, must not happen inside, because they would be repeated.
```

```quiz
[
  {"q": "Read committed: a program reads 5, calculates 4 and writes 4. Two do this at once. What is stored?", "options": ["3", "4", "An error"], "answer": 1, "why": "Both write 4. One sale is lost, without any message."},
  {"q": "What is the simplest safe way to take one ticket?", "options": ["SELECT, then UPDATE in one transaction", "UPDATE ... SET tickets = tickets - 1 WHERE id = 1 AND tickets > 0", "A lock in the memory of the server"], "answer": 1, "why": "One statement, no gap. The number of changed rows tells whether it worked."},
  {"q": "Two transactions change different rows and break a common rule. Which level prevents it?", "options": ["Read committed", "Repeatable read", "Serializable"], "answer": 2, "why": "Write skew has no row conflict, so only serializable notices it."}
]
```
