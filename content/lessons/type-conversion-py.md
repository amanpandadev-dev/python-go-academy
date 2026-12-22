Data arrives as text: from forms, files, web pages and language models. Before you can calculate with it, you have to **convert** it. This lesson shows how to do that safely, because real data never looks exactly the way you expect.

## The problem it solves

```python
a, b = "2", "3"                               # as if typed into a form
print(a + b)
print(int(a) + int(b))
try:
    print("Age: " + 25)
except TypeError as e:
    print("TypeError:", e)
```

```text
23
5
TypeError: can only concatenate str (not "int") to str
```

In the first line, `+` joins two texts. In the second, it adds two numbers. In the third, Python refuses to guess which one you want. Some languages do guess: in JavaScript, `"Age: " + 25` works, and `"3" - 1` gives 2. Python prefers a clear error today to a wrong number next month.

**An analogy.** Conversion is like changing money at a border. The value stays, but the form changes. You must do it yourself, at the right place. Some things cannot be changed at all, such as a banknote that is torn in half. And sometimes you lose a little on the way.

## The conversion functions

Each type has a function with its own name:

```python
print(int("42"), float("3.5"), str(99) + "%", bool("x"))
print(int(3.99), int(-3.99))                  # cuts off the decimals, does not round
print(round(3.99), float(7))
print(list("abc"), tuple([1, 2]), set("hello") == set("ehlo"))
print(int("ff", 16), int("1010", 2))          # numbers written in base 16 and base 2
```

```text
42 3.5 99% True
3 -3
4 7.0
['a', 'b', 'c'] (1, 2) True
255 10
```

Two of these deserve attention:

- **`int` cuts, it does not round.** `int(3.99)` is 3. If you want to round, use `round`.
- **Conversion creates a new value.** The original stays as it was. `int(text)` alone on a line has no effect, so write `number = int(text)`.

## What works and what does not

`int` and `float` are strict, but they do allow spaces at the ends, a sign and underscores:

```python
for text in ["42", "  42 ", "-7", "1_000", "3.7", "1,000", "", "forty", "2e3"]:
    results = []
    for convert in (int, float):
        try:
            results.append(str(convert(text)))
        except ValueError:
            results.append("ValueError")
    print(f"{text!r:9} int: {results[0]:11} float: {results[1]}")
```

```text
'42'      int: 42          float: 42.0
'  42 '   int: 42          float: 42.0
'-7'      int: -7          float: -7.0
'1_000'   int: 1000        float: 1000.0
'3.7'     int: ValueError  float: 3.7
'1,000'   int: ValueError  float: ValueError
''        int: ValueError  float: ValueError
'forty'   int: ValueError  float: ValueError
'2e3'     int: ValueError  float: 2000.0
```

`int("3.7")` fails, although `int(3.7)` works. For text with a decimal point, go through float: `int(float("3.7"))`. And `"1,000"` fails for both, because the comma means different things in different countries. In India you would write 1,00,000 for a hundred thousand. In Germany, 1,5 means one and a half. Decide what your data uses and remove the commas yourself.

## Converting safely

When data comes from outside, assume that some of it is broken. There are two styles. In Python the usual one is to **try and handle the failure**:

```python
def to_number(text, default=None):
    """Turn text into a float. Return default if it cannot be done."""
    try:
        return float(text.replace(",", "").replace("₹", "").strip())
    except (ValueError, AttributeError):      # not a number, or not text at all
        return default

raw = ["1,250.50", "₹ 899", "n/a", "", None, "12"]
clean = [to_number(x) for x in raw]
print(clean)
print("usable:", sum(x is not None for x in clean), "of", len(raw))
```

```text
[1250.5, 899.0, None, None, None, 12.0]
usable: 3 of 6
```

Look closely at three decisions here.

1. The function returns `None` for a bad value and not 0. A zero would look like a real price, and it would quietly pull down the average.
2. It catches only the errors that we expect. A bare `except:` would also hide spelling mistakes in our own code.
3. We count how much was usable. If only 12 of 1,000 rows survive, you want to know *before* you draw conclusions.

The other style checks first, with `text.isdigit()`. It is weaker than it looks: `"-5".isdigit()` and `"3.5".isdigit()` are both `False`, while `"²".isdigit()` is `True`, and `int("²")` still fails.

## Yes and no from text

Settings files and environment variables contain only text. This is where the most common conversion bug appears:

```python
setting = "False"
if setting:                                   # any text that is not empty counts as True!
    print("debug mode is ON (wrong)")

def to_bool(text):
    value = text.strip().lower()
    if value in {"1", "true", "yes", "on"}:
        return True
    if value in {"0", "false", "no", "off", ""}:
        return False
    raise ValueError(f"not a yes or no: {text!r}")

print(to_bool("False"), to_bool(" YES "))
```

```text
debug mode is ON (wrong)
False True
```

`bool("False")` is `True`, because the text is not empty. So compare with a list of accepted words. And raise an error for anything unknown. If somebody writes "ture", you want to find out at the start and not after a week.

## Dates

A date as text cannot be sorted or subtracted properly. Convert it into a real date object:

```python
from datetime import date, datetime

d = datetime.strptime("22/12/2026", "%d/%m/%Y").date()       # text -> date, with a pattern
print(d, d.year, d.strftime("%d %B %Y"))                       # date -> text
print((date(2027, 1, 1) - d).days, "days to go")
print(date.fromisoformat("2026-12-22") == d)

texts = ["9/1/2026", "10/1/2026"]
print(sorted(texts), "is sorted as text, not as dates")
```

```text
2026-12-22 2026 22 December 2026
10 days to go
True
['10/1/2026', '9/1/2026'] is sorted as text, not as dates
```

As text, "10/1" comes before "9/1", because the character "1" comes before "9". As dates, the ninth of January should be first.

Is 9/1/2026 the ninth of January or the first of September? It depends on the country. The international format `2026-12-22` has no such problem, and it even sorts correctly as text. Use it for everything that you store.

## Between text, lists and JSON

`split` turns text into a list, and `join` turns a list of texts back into one:

```python
import json

line = "Asha, 23, Cuttack"
name, age, city = [part.strip() for part in line.split(",")]
print(name, int(age) + 1, city)
print("-".join(["a", "b", "c"]))
print(", ".join(str(n) for n in [1, 2, 3]))   # join needs texts, so convert each one

person = json.loads('{"name": "Asha", "skills": ["python"], "active": true, "manager": null}')
print(person, type(person["active"]).__name__)
print(json.dumps({"ok": True, "score": None}))
```

```text
Asha 24 Cuttack
a-b-c
1, 2, 3
{'name': 'Asha', 'skills': ['python'], 'active': True, 'manager': None} bool
{"ok": true, "score": null}
```

**JSON** is the format in which programs send data to each other, and you will meet it in every API. It looks like Python, but there are differences: `true` and `null` instead of `True` and `None`, and only double quotation marks. `json.loads` reads the text and gives you real Python values with the right types.

Never use `eval` to turn text into values. It *runs* the text as code. If the text comes from a user, they can run anything on your computer.

## A complete program, line by line

A shop sends a small file. We want the total value of all complete orders, and a list of what went wrong.

```python
text = """item,price,qty
pen,10.50,3
bag,"n/a",1
book,250,two
cup,"1,20",2
lamp,899,1"""

total, problems = 0.0, []
for number, line in enumerate(text.split("\n")[1:], start=2):      # skip the heading; the file's line 2 is first
    parts = line.split(",")
    if len(parts) != 3:
        problems.append((number, "wrong number of columns"))
        continue
    item, price, qty = parts
    try:
        total += float(price) * int(qty)
    except ValueError as e:
        problems.append((number, str(e)))

print("Total:", total)
for number, reason in problems:
    print(f"  line {number}: {reason}")
```

```text
Total: 930.5
  line 3: could not convert string to float: '"n/a"'
  line 4: invalid literal for int() with base 10: 'two'
  line 5: wrong number of columns
```

Read it slowly:

- `text.split("\n")` cuts the text into lines, and `[1:]` drops the first one, which holds only headings.
- `enumerate(..., start=2)` counts along, so that our messages show the same line numbers as an editor.
- `line.split(",")` gives a list of **texts**. At this moment, `"10.50"` is still text.
- If a line does not have three parts, we note the problem, and `continue` moves on to the next line.
- `float(price) * int(qty)` converts and calculates. If either conversion fails, `total` is not touched, because the error happens before the addition is carried out.
- At the end we report **both** the result and the problems.

Two lines could be used and three could not. One of them, `"1,20"`, broke because a comma appears *inside* a value. That is the reason why you should read real CSV files with Python's `csv` module or with pandas, which understand quotation marks. Writing it by hand once, as we did, shows you what these tools do for you.

## A real use

A language model returns `"Total: Rs. 1,240.00 (approx.)"` when you ask for an amount. You need the number. A professional solution has layers. First ask the model for JSON with a numeric field (you will learn this in the structured output lesson). Then convert with a function like `to_number`. Then check that the result makes sense: is it positive, and is it below a million? Then count and log the failures. Each layer is simple. Together they turn untidy text into data you can trust.

## In the interview: how it sounds

**Interviewer:** "You receive a CSV file from a customer, and the amount column contains text. What do you do?"

**You:** "I look at the different values first, since I want to know what is in there: commas, currency signs, empty cells, or words like 'n/a'. Then I write one function that converts a cell or returns `None`."

**Interviewer:** "Why not 0 for the bad ones?"

**You:** "Because 0 is a real amount. It would lower the average and nobody would notice. With `None` I can count the bad rows and report them."

**Interviewer:** "And if 20% are bad?"

**You:** "Then I stop and ask. Perhaps the customer uses a comma as the decimal sign, and I would be throwing away good data. A program should not hide a question that a person has to answer."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Calculating with the text from `input()` | Convert first: `int(input(...))` |
| `int("3.7")` | `int(float("3.7"))` |
| `bool(text)` for settings | Compare with accepted words |
| Turning bad values into 0 | Use `None` and count them |
| `eval(text)` | `json.loads` or `ast.literal_eval` |

## Exercises

1. Turn `"08:45"` into the number of minutes since midnight.
2. Compute the average of `["10", "x", "20", ""]` and ignore what is not a number.
3. A function should turn `"25%"` into 0.25 and `"0.25"` into 0.25.

<details><summary>Solution to exercise 1</summary>

```python
hours, minutes = "08:45".split(":")
print(int(hours) * 60 + int(minutes))
```

`int("08")` is 8. A leading zero is fine in text, although you may not write `08` as a number in Python code.
</details>

<details><summary>Solution to exercise 2</summary>

```python
def numbers(texts):
    out = []
    for t in texts:
        try:
            out.append(float(t))
        except ValueError:
            pass
    return out

values = numbers(["10", "x", "20", ""])
print(sum(values) / len(values) if values else "no numbers")
```

The check at the end avoids a division by zero when nothing was usable.
</details>

<details><summary>Solution to exercise 3</summary>

```python
def fraction(text):
    text = text.strip()
    return float(text[:-1]) / 100 if text.endswith("%") else float(text)

print(fraction("25%"), fraction("0.25"))
```

</details>

```questions
[B] How do you convert text to a number?
With int() or float(). They raise ValueError if the text is not a valid number.
[B] What does int(3.9) return?
3. int cuts off the decimal part towards zero. Use round() for rounding.
[B] Why does "5" + 5 raise an error?
Python does not convert between text and numbers on its own. You decide: int("5") + 5 or "5" + str(5).
[I] What is the difference between implicit and explicit conversion?
Implicit conversion happens by itself, as in 1 + 2.5, where the int becomes a float. Explicit conversion is written by you, as in int("5"). Python does the first only between numeric types.
[I] What do LBYL and EAFP mean?
Look before you leap means checking first. Easier to ask forgiveness than permission means trying and handling the error. For conversion, Python code usually prefers the second, because checks such as isdigit miss cases.
[I] Why is eval dangerous?
It runs the text as Python code. Text from outside could delete files or read secrets. Use json.loads for JSON, or ast.literal_eval for simple Python values.
[A] How would you load a CSV file with millions of untrusted rows?
Read it in chunks, define the expected type for each column, and convert with a rule for failures. Put rejected rows in a separate file with the reason. Report the rejection rate per column and stop if it passes a limit. Keep the raw file so that you can repeat the import.
[A] Which types can json.dumps not handle, and what do you do?
Dates, sets, Decimal, bytes and your own classes, for example. Pass a default function that converts them, such as isoformat for dates, or let Pydantic produce the JSON. Also note that dictionary keys become text and tuples become lists, so a round trip can change types.
```

```quiz
[
  {"q": "What is \"3\" * 2?", "options": ["6", "\"33\"", "An error"], "answer": 1, "why": "Multiplying text repeats it."},
  {"q": "DEBUG = \"0\" was read from a file. What is bool(DEBUG)?", "options": ["False", "True"], "answer": 1, "why": "The text is not empty. Compare with accepted words."},
  {"q": "A price cannot be read. What should the function return?", "options": ["0", "None", "-1"], "answer": 1, "why": "0 and -1 look like real numbers and spoil later calculations."}
]
```
