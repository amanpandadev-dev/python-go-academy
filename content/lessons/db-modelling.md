Asha moves from Cuttack to Puri. The support team changes her city. Next week, a parcel goes to Cuttack anyway. The address was stored in three places, and only two were changed.

You can write clean code, and still fight every day, if the tables are wrong. **Data modelling** means deciding which facts belong together. In interviews it comes as "What is normalisation?", or as a task: "Design the tables for a food delivery app."

> **In one sentence:** "I store each fact once, in the table of the thing it describes, connect tables with keys, let the database guard the rules, and copy data only when a measured question needs it."

## See three things go wrong

One big table looks practical. Try the three changes. Then press "Three tables" and try them again.

```visual
normal
```

## The problem it solves

If a fact is stored twice, the two copies will differ one day. The only question is when. The three accidents have names: **update anomaly**, **delete anomaly** and **insert anomaly**. Normalisation is a recipe that removes them.

**An analogy.** Your friends' phone numbers are in your phone, on a paper at the fridge, and in an old notebook. One friend gets a new number. Which of the three do you trust in a year? One list is better, and all others say "see phone".

## From words to tables

The method for the interview, with a food delivery app. Take the sentence: "A **customer** orders several **dishes** from one **restaurant**, and a **rider** brings them."

1. **Nouns become tables:** customers, restaurants, dishes, riders, orders.
2. **Ask about numbers:** a customer has many orders, and an order has one customer. This is **one to many**: the key goes to the "many" side, so `orders.customer_id`.
3. **Many to many:** an order has many dishes, and a dish is in many orders. This needs its own table in the middle: `order_items (order_id, dish_id, quantity, price)`.
4. **Rules become constraints.**

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys = ON")                # only SQLite needs this line
db.executescript("""
CREATE TABLE customers   (id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE);
CREATE TABLE restaurants (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE dishes      (id INTEGER PRIMARY KEY, restaurant_id INTEGER NOT NULL REFERENCES restaurants,
                          name TEXT NOT NULL, price INTEGER NOT NULL CHECK (price > 0));
CREATE TABLE orders      (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers,
                          status TEXT NOT NULL CHECK (status IN ('new','cooking','on the way','delivered','cancelled')));
CREATE TABLE order_items (order_id INTEGER REFERENCES orders ON DELETE CASCADE, dish_id INTEGER REFERENCES dishes,
                          quantity INTEGER NOT NULL CHECK (quantity > 0), price INTEGER NOT NULL,
                          PRIMARY KEY (order_id, dish_id));
INSERT INTO customers VALUES (1,'Asha','+91-1'); INSERT INTO restaurants VALUES (1,'Dosa Corner');
INSERT INTO dishes VALUES (1,1,'Masala dosa',90),(2,1,'Tea',20); INSERT INTO orders VALUES (1,1,'new');
INSERT INTO order_items VALUES (1,1,2,90),(1,2,1,20);
""")

def attempt(sql):
    try:
        with db: db.execute(sql)
        return "ok"
    except sqlite3.IntegrityError as e:
        return f"refused: {e}"

print("order for nobody:   ", attempt("INSERT INTO orders VALUES (2, 99, 'new')"))
print("same phone again:   ", attempt("INSERT INTO customers VALUES (2,'Ravi','+91-1')"))
print("quantity minus 3:   ", attempt("INSERT INTO order_items VALUES (1,1,-3,90)"))
print("price goes up:      ", attempt("UPDATE dishes SET price = 120 WHERE id = 1"))
print("the old order still costs", db.execute("SELECT SUM(quantity * price) FROM order_items WHERE order_id = 1").fetchone()[0])
```

```text
order for nobody:    refused: FOREIGN KEY constraint failed
same phone again:    refused: UNIQUE constraint failed: customers.phone
quantity minus 3:    refused: CHECK constraint failed: quantity > 0
price goes up:       ok
the old order still costs 200
```

Look at `price` in `order_items`. It is also in `dishes`. Is this not the double fact that we wanted to avoid? No! They are **two different facts**: "what the dish costs today", and "what Asha paid on that evening". If you had only the first, all old invoices would change with each new price. Interviewers love this point.

## Keys

- **Primary key:** identifies a row. Unique, never NULL, and it should never change. So a phone number or an email is a bad one.
- **Foreign key:** points to a row of another table. The database guarantees that this row exists.
- **Natural or artificial?** A natural key comes from the real world, such as the number of a passport. An artificial one (`id`) means nothing, and so never has to change. The usual choice: an artificial primary key, and a UNIQUE rule on the natural one.
- **Counting numbers or UUIDs?** Numbers are small and fast, but show how many orders you have, and need a central counter. UUIDs can be created anywhere. Version 7 grows with time, which is good for indexes.

## The normal forms, without Latin

You will be asked for 1NF, 2NF and 3NF. The rule behind all of them fits into one sentence that many teachers use: *every column depends on the key, the whole key, and nothing but the key.*

| Form | Forbidden | Example | Repair |
| --- | --- | --- | --- |
| **1NF** | Lists in one field | `dishes = "dosa, tea"` | One row for each value |
| **2NF** | A column depends on only *a part* of the key | In `order_items (order_id, dish_id)`: the name of the dish | Move it to `dishes` |
| **3NF** | A column depends on another column that is not the key | In `customers`: `postcode` *and* `city`, if the postcode decides the city | An own table for postcodes |
| **BCNF** | A stricter 3NF: *every* column on which others depend must be a key | Rare in practice | Split again |

Let a program find such a dependency. "Does A decide B?" means: whenever A is equal, B is equal, too.

```python
rows = [("order 1", "Asha", "Cuttack", "Tea", 90), ("order 2", "Ravi", "Puri", "Milk", 60),
        ("order 3", "Asha", "Cuttack", "Honey", 350), ("order 4", "Asha", "Cuttack", "Milk", 60)]
names = ["order", "customer", "city", "product", "price"]

def decides(a, b):
    seen = {}
    return all(seen.setdefault(r[a], r[b]) == r[b] for r in rows)

for a in range(5):
    print(f"{names[a]:9} decides", [names[b] for b in range(5) if b != a and decides(a, b)])
```

```text
order     decides ['customer', 'city', 'product', 'price']
customer  decides ['city']
city      decides ['customer']
product   decides ['price']
price     decides ['product']
```

`customer` decides `city`, and `product` decides `price`. These are exactly the two tables that we split off.

But be careful: here, `city` also decides `customer`, and `price` decides `product`. This is pure chance, because the table has only four rows. **Data can refute a rule, but it can never prove one.** Whether two customers can live in one city is a question for people, not for a program.

## When copies are right: denormalisation

Normal forms protect *writing*. *Reading* sometimes gets slow, because of many joins. Then you may copy, on purpose:

| Copy | Why it can be right | Price |
| --- | --- | --- |
| Number of likes in `posts` | Counting a million rows for each view is absurd | Must be changed together with each like |
| The delivery address in the order | It is a fact of that evening | None, it is not really a copy |
| A table for reports, filled each night | The shop is not slowed down by the boss | One day old |

The rule: **first normal, then measure, then copy with a plan who keeps the copy fresh.** In data warehouses, it is common to go further: one large table of facts (sales) in the middle, and small tables around it (day, product, shop). This is called a **star schema**, and data teams will ask for it.

## Details that show experience

- **Money** is a whole number of paise, or `NUMERIC`. Never `FLOAT`: `0.1 + 0.2` is not `0.3`.
- **Times** with a time zone: `timestamptz` in PostgreSQL. Store the moment, and show it in the user's zone.
- **Status** as text with a CHECK, or as its own table. Not as "magic" numbers.
- **Deleting:** often you only set `deleted_at`. But then *every* query must think of it, and a unique email blocks a new registration. A partial unique index helps. And if a user has the right to be deleted, this is not enough.
- **History:** a balance alone cannot answer "why?". Store the movements, and calculate the balance from them.
- **JSON columns** are good for things that really differ for each row, such as product properties. They are bad for fields that you search and join.
- **Index on foreign keys.** PostgreSQL does not create it for you.

## In the interview: how it sounds

**Interviewer:** "Design the tables for a library."

**You:** "First, one question: can the library have several copies of the same book? ... Yes. Then I need two tables: `books` for the title and author, and `copies` for the thing on the shelf, with a barcode. Members borrow a *copy*, so `loans` has copy_id, member_id, borrowed_at, due_at and returned_at. A copy can be lent only once at a time, so I add a unique index on copy_id for loans where returned_at is NULL. An author can have several books, and a book several authors, so there is a table in the middle. The most frequent questions are 'is this book available?' and 'what does this member have?', so I index loans by member and copies by book."

The question about the copies is what makes this answer good. Most candidates put `borrowed_by` into `books`.

## Common mistakes

| Mistake | Better |
| --- | --- |
| `tags = "red,blue"` in one field | A table, or an array type if you never join it |
| `product1, product2, product3` | One row for each product |
| Taking the price from `products` for old invoices | Store the price of that day in the item |
| One table for everything with `type` and 40 empty columns | Separate tables, or JSON for the special part |
| Rules only in the program | NOT NULL, UNIQUE, CHECK and foreign keys as well |
| Starting with copies "for speed" | Normal first, then measure |

## Task against the clock

*"Tables for a cinema: films, halls with seats, shows, bookings. One booking can have several seats. A seat may be sold only once for each show."*

```task
minutes: 20
- [1] I asked at least two questions, for example about prices and cancellation
- [2] films, halls, seats, shows, bookings, and a table for booked seats
- [2] UNIQUE (show_id, seat_id) on the booked seats
- [1] The seat belongs to a hall, the show connects film, hall and time
- [1] The price paid is stored with the booked seat
- [1] A state for "reserved until", so that unpaid seats become free
- [1] What happens to the unique rule after a cancellation: delete the row, or a partial index
- [1] The index for the main question: free seats of a show
```

## Exercises

1. Which normal form is broken? (a) `students (id, name, courses = "math, art")`, (b) `results (student_id, course_id, course_name, points)` with the key (student_id, course_id), (c) `employees (id, name, department_id, department_name)`.
2. Friends in a social network: `friendships (a, b)`. How do you prevent that (1,2) and (2,1) are both stored?
3. A shop wants to know: "What did this product cost on 3 March?" Design a table for it, and write the query.

<details><summary>Solution to exercise 1</summary>

(a) 1NF: a list in one field. (b) 2NF: the course name depends only on `course_id`, a part of the key. (c) 3NF: the name of the department depends on `department_id`, which is not the key.
</details>

<details><summary>Solution to exercise 2</summary>

With the rule that the smaller id comes first: `CHECK (a < b)` and `PRIMARY KEY (a, b)`. This also forbids being your own friend. The program sorts the two ids before it writes. To find all friends of a person, you ask for `a = 7 OR b = 7`, so you need a second index on `b`. If the connection has a direction, as with "follows", both rows are allowed and mean different things.
</details>

<details><summary>Solution to exercise 3</summary>

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("""CREATE TABLE prices (product_id INTEGER, valid_from TEXT, price INTEGER NOT NULL, PRIMARY KEY (product_id, valid_from));
INSERT INTO prices VALUES (1,'2026-01-01',90),(1,'2026-03-01',95),(1,'2026-06-01',110);""")
q = "SELECT price FROM prices WHERE product_id = ? AND valid_from <= ? ORDER BY valid_from DESC LIMIT 1"
for day in ("2026-02-10", "2026-03-03", "2026-12-24", "2025-12-31"):
    print(day, db.execute(q, (1, day)).fetchone())
```

```text
2026-02-10 (90,)
2026-03-03 (95,)
2026-12-24 (110,)
2025-12-31 None
```

The primary key (product_id, valid_from) is also the right index for this question. Only `valid_from` is stored. With an additional `valid_to`, gaps and overlaps become possible.
</details>

## Read the source

[Constraints](https://www.postgresql.org/docs/current/ddl-constraints.html) in the PostgreSQL documentation, and the wiki page [Don't Do This](https://wiki.postgresql.org/wiki/Don%27t_Do_This), a collection of typical mistakes with reasons.

```questions
[B] What are a primary key and a foreign key?
A primary key identifies each row of a table: unique and never NULL. A foreign key is a column that points to such a row in another table, and the database makes sure that it exists.
[B] How do you store a many-to-many relation?
With a table in the middle that has a foreign key to each side. The pair is usually the primary key, and the table can carry its own facts, for example a quantity.
[B] What is normalisation, and why do we do it?
Splitting tables so that each fact is stored once. It prevents that copies differ after changes, that facts get lost with a deletion, and that facts cannot be stored without another one.
[B] Explain 1NF, 2NF and 3NF in short.
1NF: no lists in one field. 2NF: no column depends on only a part of the key. 3NF: no column depends on another column that is not a key.
[I] When is denormalisation right?
When a frequent question is measured to be too slow because of joins or counting, when old data is acceptable, and when it is clear who keeps the copy fresh. Also for reports and data warehouses.
[I] Why is the price stored in the order item, although the product has a price?
They are different facts: the price of today, and the price paid at that time. Otherwise a price change would alter old invoices.
[I] Natural or artificial primary key?
Usually an artificial id, because real-world values can change or be entered wrongly. The natural value gets its own unique constraint.
[I] What are the advantages and disadvantages of UUIDs as keys?
They can be created on any machine without a central counter and do not show numbers of orders. They are larger, and random ones make indexes less efficient. Version 7 is sorted by time and avoids this.
[A] What is soft delete, and what problems does it bring?
Rows are marked with deleted_at and not removed. Every query must filter them, unique rules get in the way, tables keep growing, and it does not satisfy a legal request for deletion. Partial indexes, views or an archive table help.
[A] What is a star schema?
A model for analysis: one large fact table, for example sales, with keys to small dimension tables such as day, product and shop. The dimensions are denormalised on purpose, so that questions need few and simple joins.
```

```quiz
[
  {"q": "In order_items (order_id, dish_id, quantity, dish_name), which form is broken?", "options": ["1NF", "2NF", "None"], "answer": 1, "why": "dish_name depends only on dish_id, a part of the key."},
  {"q": "A student takes many courses, a course has many students. What do you need?", "options": ["course_id in students", "A list of ids in courses", "A table enrolments (student_id, course_id)"], "answer": 2, "why": "Many-to-many always needs a table in the middle."},
  {"q": "How do you store ₹ 19.99?", "options": ["FLOAT", "1999 as a whole number of paise, or NUMERIC", "TEXT"], "answer": 1, "why": "FLOAT cannot store most decimal fractions exactly."}
]
```
