Real data comes as tables, and real tables are untidy. **pandas** is the tool with which data people spend most of their day: loading, cleaning, filtering, grouping and joining. This lesson follows one small data set from chaos to an answer.

## The problem it solves

NumPy arrays have no column names and only one type. A table of orders has dates, names, prices and gaps. You could use a spreadsheet, but nobody can repeat your clicks next month, and a million rows are too many. With pandas, every step is written down.

**An analogy.** Think of a spreadsheet that you control with sentences in place of a mouse. "Take the rows from Cuttack, group them by month, add up the amounts." Each of these sentences is one line of pandas.

## Series and DataFrame

A **DataFrame** is a table. Each of its columns is a **Series**: values of one type with an **index**, the labels of the rows.

```python
import io
import pandas as pd

csv = """order,date,city,item,qty,price
1,2026-11-03,Cuttack,tea,2,10
2,2026-11-03,puri,Samosa,4,15
3,2026-11-10,Cuttack,samosa,,15
4,2026-12-01,Puri ,tea,1,10
4,2026-12-01,Puri ,tea,1,10
5,2026-12-05,Bhubaneswar,cake,1,n.a.
"""
df = pd.read_csv(io.StringIO(csv), na_values=["n.a."])      # normally: pd.read_csv("orders.csv")
print(df)
print("shape:", df.shape)
print("gaps :", df.isna().sum()[df.isna().sum() > 0].to_dict())
```

```text
   order        date         city    item  qty  price
0      1  2026-11-03      Cuttack     tea  2.0   10.0
1      2  2026-11-03         puri  Samosa  4.0   15.0
2      3  2026-11-10      Cuttack  samosa  NaN   15.0
3      4  2026-12-01        Puri      tea  1.0   10.0
4      4  2026-12-01        Puri      tea  1.0   10.0
5      5  2026-12-05  Bhubaneswar    cake  1.0    NaN
shape: (6, 6)
gaps : {'qty': 1, 'price': 1}
```

Always look first. The four calls for a new data set are `df.head()`, `df.shape`, `df.info()` (types and gaps) and `df.describe()` (numbers at a glance). Can you see the problems? Cities are written in three ways, order 4 appears twice, a quantity and a price are missing.

Also notice that `qty` shows decimals. One gap was enough to turn whole numbers into floats, because the usual marker for "missing" is a float.

## Selecting

```python
import pandas as pd

df = pd.DataFrame({"city": ["Cuttack", "Puri", "Puri"], "item": ["tea", "samosa", "tea"], "qty": [2, 4, 1]})
print(df["qty"].tolist())                     # one column: a Series
print(df[["city", "qty"]].shape)              # several: a DataFrame (note the double brackets)
print(df[df["qty"] > 1]["item"].tolist())     # rows by a condition
print(df[(df["city"] == "Puri") & (df["qty"] < 3)].index.tolist())
print(df.loc[1, "item"], df.iloc[-1, 0])      # by label, by position
print(df.query("city == 'Puri' and qty > 1").shape[0])
```

```text
[2, 4, 1]
(3, 2)
['tea', 'samosa']
[2]
samosa Puri
1
```

`loc` works with **labels** and `iloc` with **positions**. After filtering or sorting, they are no longer the same: the row with the label 5 may be in first place. With `loc`, a slice includes its end. With `iloc`, it does not.

To change values, do it in one step with `loc`. Writing `df[df.qty > 1]["qty"] = 0` changes a temporary copy and has no effect on `df`:

```python
import pandas as pd

df = pd.DataFrame({"city": ["Cuttack", "Puri"], "qty": [2, 4]})
df.loc[df["qty"] > 3, "qty"] = 3              # rows, column, new value
df["total"] = df["qty"] * 10                  # a new column from an old one
print(df.to_dict("records"))
```

```text
[{'city': 'Cuttack', 'qty': 2, 'total': 20}, {'city': 'Puri', 'qty': 3, 'total': 30}]
```

## Cleaning, step by step

```python
import io
import pandas as pd

csv = """order,date,city,item,qty,price
1,2026-11-03,Cuttack,tea,2,10
2,2026-11-03,puri,Samosa,4,15
3,2026-11-10,Cuttack,samosa,,15
4,2026-12-01,Puri ,tea,1,10
4,2026-12-01,Puri ,tea,1,10
5,2026-12-05,Bhubaneswar,cake,1,n.a.
"""

def clean(raw):
    df = raw.drop_duplicates().copy()
    for col in ("city", "item"):
        df[col] = df[col].str.strip().str.title()          # .str works on the whole column
    df["date"] = pd.to_datetime(df["date"])
    df["price"] = pd.to_numeric(df["price"], errors="coerce")   # what cannot be read becomes NaN
    before = len(df)
    df = df.dropna(subset=["price"])                       # without a price we cannot use the row
    print("rows dropped without a price:", before - len(df))
    df["qty_guessed"] = df["qty"].isna()                   # remember what we made up
    df["qty"] = df["qty"].fillna(1).astype(int)
    df["amount"] = df["qty"] * df["price"]
    return df

df = clean(pd.read_csv(io.StringIO(csv)))
print(df[["order", "city", "item", "qty", "amount", "qty_guessed"]].to_string(index=False))
```

```text
rows dropped without a price: 1
 order    city   item  qty  amount  qty_guessed
     1 Cuttack    Tea    2    20.0        False
     2    Puri Samosa    4    60.0        False
     3 Cuttack Samosa    1    15.0         True
     4    Puri    Tea    1    10.0        False
```

Three habits are worth copying from this function:

1. **Never change the raw file.** Cleaning is code that can be repeated.
2. **Every decision is visible.** We dropped a row and said so. We filled a gap and marked it.
3. **Missing data is a question, not only a nuisance.** *Why* is it missing? If expensive items lack a price more often, dropping them makes everything look cheaper than it is.

For filling gaps, there are several options: a fixed value, the median (robust against outliers), the last known value for time series (`ffill`), or a separate category "unknown". There is no best one in general.

## Group, apply, combine

"The total per city" is the most frequent kind of question. pandas splits the table into groups, calculates for each, and puts the results together:

```python
import pandas as pd

df = pd.DataFrame({"city": ["Cuttack", "Puri", "Cuttack", "Puri", "Puri"],
                   "item": ["Tea", "Samosa", "Samosa", "Tea", "Tea"],
                   "amount": [20, 60, 15, 10, 30]})

print(df.groupby("city")["amount"].sum().to_dict())
print(df.groupby("city").agg(orders=("amount", "size"), total=("amount", "sum"), largest=("amount", "max")))
print(df.pivot_table(index="city", columns="item", values="amount", aggfunc="sum", fill_value=0))

df["share"] = df["amount"] / df.groupby("city")["amount"].transform("sum")     # keeps all rows
print(df["share"].round(2).tolist())
```

```text
{'Cuttack': 35, 'Puri': 100}
         orders  total  largest
city                           
Cuttack       2     35       20
Puri          3    100       60
item     Samosa  Tea
city                
Cuttack      15   20
Puri         60   40
[0.57, 0.6, 0.43, 0.1, 0.3]
```

`agg` gives **one row per group**. `transform` gives **one value per original row**, which is what you need for "the share within its city". Knowing the difference is a typical interview question.

## Joining tables

Information is usually spread over several tables. `merge` connects them by a shared column:

```python
import pandas as pd

orders = pd.DataFrame({"order": [1, 2, 3], "customer": [10, 11, 99], "amount": [50, 20, 70]})
customers = pd.DataFrame({"customer": [10, 11, 12], "name": ["Asha", "Ravi", "Meera"]})

for how in ("inner", "left", "outer"):
    print(how, "->", len(orders.merge(customers, on="customer", how=how)), "rows")

m = orders.merge(customers, on="customer", how="left", indicator=True, validate="many_to_one")
print(m[["order", "name", "_merge"]].to_string(index=False))
```

```text
inner -> 2 rows
left -> 3 rows
outer -> 4 rows
 order name    _merge
     1 Asha      both
     2 Ravi      both
     3  NaN left_only
```

| `how` | Keeps |
| --- | --- |
| `inner` | Only rows with a partner in both tables |
| `left` | All rows from the left table |
| `outer` | Everything |

The third order belongs to customer 99, who is not in the customer table. An `inner` join would drop this order without a word, and your revenue would be too low. The opposite danger is repeats: if a customer appears twice in the customer table, each of their orders is doubled, and the revenue is too high. `validate="many_to_one"` raises an error in that case. **Compare the number of rows before and after every merge.**

## Time

```python
import pandas as pd

s = pd.DataFrame({"date": pd.to_datetime(["2026-11-03", "2026-11-10", "2026-12-01", "2026-12-05"]),
                  "amount": [80, 15, 10, 45]})
print(s.groupby(s["date"].dt.strftime("%Y-%m"))["amount"].sum().to_dict())
print(s["date"].dt.day_name().tolist())
s["previous"] = s["amount"].shift(1)          # the value of the row before
s["mean_of_2"] = s["amount"].rolling(2).mean()
print(s[["amount", "previous", "mean_of_2"]].to_string(index=False))
```

```text
{'2026-11': 95, '2026-12': 55}
['Tuesday', 'Tuesday', 'Tuesday', 'Saturday']
 amount  previous  mean_of_2
     80       NaN        NaN
     15      80.0       47.5
     10      15.0       12.5
     45      10.0       27.5
```

`shift` and `rolling` create useful inputs for forecasts, such as "sales yesterday" and "average of the last 7 days". Sort by date first. And never use values from the future: a rolling mean that includes the day you want to predict is a leak.

## From long to wide and back

The same data can be stored in two shapes. In the **long** form, each row is one measurement: city, month, amount. In the **wide** form, there is one row per city and a column for each month. People like to read the wide form, and most tools for charts, grouping and models prefer the long one.

```python
import pandas as pd

wide = pd.DataFrame({"city": ["Cuttack", "Puri"], "Nov": [35, 60], "Dec": [0, 40]})
long = wide.melt(id_vars="city", var_name="month", value_name="amount")
print(long.to_string(index=False))
print(long.pivot(index="city", columns="month", values="amount").shape)
```

```text
   city month  amount
Cuttack   Nov      35
   Puri   Nov      60
Cuttack   Dec       0
   Puri   Dec      40
(2, 2)
```

`melt` goes from wide to long, and `pivot` goes back. If a month appears as a *column name*, a question like "in which month did we sell most?" is awkward, because the answer is hidden in the headings. After `melt`, it is an ordinary column, and `groupby` does the rest. When a task feels strangely difficult in pandas, the table often has the wrong shape.

## Fast and slow ways

```python
import time
import numpy as np
import pandas as pd

df = pd.DataFrame({"qty": np.arange(20_000), "price": 2.0})

def timed(f):
    start = time.perf_counter()
    f()
    return time.perf_counter() - start

rows = timed(lambda: df.apply(lambda r: r["qty"] * r["price"], axis=1))
whole = timed(lambda: df["qty"] * df["price"])
print("columns at once are over 20 times faster:", rows > 20 * whole)
```

```text
columns at once are over 20 times faster: True
```

`apply(axis=1)` and `iterrows` are Python loops in disguise. Look for a way that works on whole columns: arithmetic, `np.where`, `.str`, `.dt`, `map` with a dictionary, or `groupby`.

If the data does not fit into memory, load only the columns you need (`usecols`), use the type `category` for text with few different values, read in pieces (`chunksize`), or save it as Parquet, which is smaller and faster than CSV. For even larger data there are DuckDB, Polars and Spark.

## Checking your work

A wrong table looks exactly like a right one. So write your expectations down, and let the program check them:

```python
import pandas as pd

df = pd.DataFrame({"order": [1, 2, 3], "amount": [20.0, 60.0, 15.0], "city": ["Puri", "Puri", "Cuttack"]})

assert df["order"].is_unique, "an order appears twice"
assert df["amount"].between(0, 100_000).all(), "an impossible amount"
assert set(df["city"]) <= {"Puri", "Cuttack", "Bhubaneswar"}, "an unknown city"
assert abs(df.groupby("city")["amount"].sum().sum() - df["amount"].sum()) < 1e-9
print("all checks passed")
```

```text
all checks passed
```

The last check compares the sum of the groups with the total. It fails when a city is missing, because `groupby` quietly ignores rows whose key is empty. Checks like these take minutes to write and save you from presenting a wrong number.

When you hand over a result, also say how many rows went in, how many were removed, and why. "Based on 4,812 of 5,000 orders; 188 had no price" is a sentence that builds trust. A table without it raises questions, or worse, it raises none and is wrong. Keep the cleaning function, the checks and this count together in one file, and next month's report is a single command.

## In the interview: how it sounds

**Interviewer:** "Find the three best-selling items in each city."

**You:** "First I add up the amounts per city and item. Then I sort by amount and take the first three rows of each city: `df.groupby(['city', 'item'], as_index=False)['amount'].sum().sort_values('amount', ascending=False).groupby('city').head(3)`."

**Interviewer:** "And if two items share third place?"

**You:** "`head` picks one of them more or less at random. If both should appear, I use a rank: `groupby('city')['amount'].rank(method='min', ascending=False) <= 3`. I would ask which one is wanted."

The question about ties is a small sign that you think about data and not only about commands.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| `df[cond]["x"] = 1` | `df.loc[cond, "x"] = 1` |
| `and` between conditions | `&` with brackets |
| Not counting rows around a merge | Compare `len`, use `validate` |
| Filling gaps with 0 by habit | Ask why they are missing |
| `iterrows` for calculations | Whole columns |

## Exercises

1. From a table with `name` and `mark`, add a column `result` with "pass" from 50.
2. Find customers who have never ordered.
3. For each city, find the date of the first order.

<details><summary>Solution to exercise 1</summary>

```python
import numpy as np
import pandas as pd
df = pd.DataFrame({"name": ["Asha", "Ravi"], "mark": [72, 41]})
df["result"] = np.where(df["mark"] >= 50, "pass", "fail")
print(df["result"].tolist())
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
import pandas as pd
orders = pd.DataFrame({"customer": [10, 11, 10]})
customers = pd.DataFrame({"customer": [10, 11, 12], "name": ["Asha", "Ravi", "Meera"]})
print(customers[~customers["customer"].isin(orders["customer"])]["name"].tolist())
```

This is called an anti join.
</details>

<details><summary>Solution to exercise 3</summary>

```python
import pandas as pd
df = pd.DataFrame({"city": ["Puri", "Cuttack", "Puri"],
                   "date": pd.to_datetime(["2026-12-05", "2026-11-03", "2026-11-20"])})
print(df.groupby("city")["date"].min().dt.strftime("%Y-%m-%d").to_dict())
```

</details>

```questions
[B] What is the difference between a Series and a DataFrame?
A Series is one column with an index. A DataFrame is a table of several Series that share the index.
[B] What is the difference between loc and iloc?
loc selects by label and includes the end of a slice. iloc selects by position and excludes it.
[B] How do you find missing values?
df.isna().sum() counts them per column.
[I] What is the difference between agg and transform after groupby?
agg returns one row for each group. transform returns a result with the same length as the original, so it can be stored as a new column.
[I] Explain the kinds of joins.
inner keeps rows with a partner in both tables, left keeps all left rows, right all right rows, and outer keeps everything. Missing partners become NaN.
[I] Why does the number of rows grow after a merge?
The key is repeated in the other table, so each match creates a row. Check for uniqueness, or use validate.
[A] How do you deal with missing data for a model?
First ask why it is missing: at random, depending on other columns, or depending on the missing value itself. Then drop, fill with a statistic from the training data only, add an indicator column, or use a model that handles gaps. Compare the results, since each choice can bias them.
[A] A pandas job needs 60 GB but the machine has 16. What are your options?
Load only the needed columns and rows, choose smaller types and categories, and convert to Parquet. Process in chunks with partial aggregates. Or use a tool that streams or uses the disk, such as DuckDB or Polars in lazy mode, and Spark if the data is spread over a cluster.
```

```quiz
[
  {"q": "You want each order's share of its city's total as a new column. What do you use?", "options": ["agg", "transform", "merge"], "answer": 1, "why": "It returns one value for each original row."},
  {"q": "An inner join of 1,000 orders gives 990 rows. What happened?", "options": ["10 orders have no matching customer", "10 customers are repeated", "Nothing special"], "answer": 0, "why": "Rows without a partner were dropped silently."},
  {"q": "What does pd.to_numeric(col, errors=\"coerce\") do with \"n/a\"?", "options": ["Raises an error", "Makes it NaN", "Makes it 0"], "answer": 1, "why": "What cannot be converted becomes a missing value."}
]
```
