A program that cannot remember anything can only print fixed sentences. **Variables** give it a memory. They are the first real tool of programming, and a clear picture of how they work will save you from many strange bugs later.

## The problem it solves

Suppose a bill uses a price in five places. If you type the number 450 five times and the price changes, you have to find all five, and you will miss one. Give the value a **name** once, and use the name everywhere.

**An analogy.** Think of a name tag on a string. You tie one end to a thing, a value, and from then on you can use the tag to refer to it. Later you can tie the same tag to something else. The tag is not a box that contains the value. That small difference will matter at the end of this lesson.

```python
price = 450
people = 4
total = price * people
print("Total:", total)

price = 500                                   # the tag now points to a new value
print("Total:", total)                        # what do you expect?
print("New total:", price * people)
```

```text
Total: 1800
Total: 1800
New total: 2000
```

Did the second line surprise you? `total` did **not** change when `price` changed. The line `total = price * people` was carried out once, with the values of that moment. It is not a formula that stays connected, as in a spreadsheet. If you want a new total, calculate it again.

## Reading an assignment

The sign `=` does not mean "is equal to". Read it as "**gets**" or "now refers to". Python always works in two steps:

1. Work out the **right** side completely.
2. Attach the name on the **left** to the result.

This makes a line possible that would be nonsense in mathematics:

```python
score = 10
score = score + 5                             # right side first: 10 + 5, then rename
print(score)
score += 5                                    # the same thing, shorter
print(score)
score *= 2
print(score)
```

```text
15
20
40
```

Let us follow it in a table. Doing this by hand is called **tracing**. It is the best way to understand code that confuses you:

| Line | Right side | `score` afterwards |
| --- | --- | --- |
| `score = 10` | 10 | 10 |
| `score = score + 5` | 10 + 5 = 15 | 15 |
| `score += 5` | 15 + 5 = 20 | 20 |
| `score *= 2` | 20 × 2 = 40 | 40 |

In the Code Lab, press **Debug step by step** to see the same table grow while the program runs.

## Choosing names

Python has a few rules. A name may contain letters, digits and underscores. It must not begin with a digit. It must not be one of Python's own words, such as `if`, `for` or `class`. Capital letters count, so `Total` and `total` are two different names.

Beyond the rules, there is good taste, and it matters more:

| Poor | Better | Why |
| --- | --- | --- |
| `x`, `data2` | `ticket_price` | Says what it is |
| `ticketPrice` | `ticket_price` | Python's habit is small letters with underscores |
| `t` | `seconds_left` | Contains the unit |
| `list`, `sum`, `str` | `scores`, `total`, `text` | The first ones hide Python's own functions |

The last row is a real trap:

```python
sum = 10 + 20                                 # allowed, but now the function sum is hidden
try:
    print(sum([1, 2, 3]))
except TypeError as e:
    print("TypeError:", e)
del sum                                       # remove our name, the original is visible again
print(sum([1, 2, 3]))
```

```text
TypeError: 'int' object is not callable
6
```

A good name makes a comment unnecessary. Compare `if a > 18` with `if age_in_years > 18`. You read code far more often than you write it, so spend a few seconds on the name.

## Several names at once

You can give values to several names in one line. This also gives a neat way to **swap** two values:

```python
width, height = 1920, 1080
print(width, height)

width, height = height, width                 # both right-hand values are read first
print(width, height)

first, *rest = [10, 20, 30, 40]               # the star collects what is left
print(first, rest)

a = b = 0                                     # both names refer to the same 0
print(a, b)
```

```text
1920 1080
1080 1920
10 [20, 30, 40]
0 0
```

In many languages you need a third variable for swapping. In Python, the right side is worked out completely before anything on the left changes, so nothing is lost.

## Constants: values that should not change

Python has no lock for variables. Instead there is an agreement. A name in CAPITAL letters says to other programmers: *please do not change this*.

```python
TAX_RATE = 0.18
MAX_SEATS = 40

def final_price(price):
    return price * (1 + TAX_RATE)

print(final_price(100), MAX_SEATS)
```

```text
118.0 40
```

Put constants at the top of the file. A number that appears in the middle of the code without a name is called a **magic number**. When someone finds `if n > 40` a year later, they have no idea what 40 means. `if n > MAX_SEATS` explains itself.

## Types come with the value

You never told Python that `price` is a number. The **value** knows its type, and the name does not. So a name can refer to a number now and to text later:

```python
answer = 42
print(answer, type(answer).__name__)
answer = "forty-two"
print(answer, type(answer).__name__)

age: int = 21                                 # a type hint: information for people and tools
age = "twenty-one"                            # Python does not stop you
print(age)
```

```text
42 int
forty-two str
twenty-one
```

This is called **dynamic typing**. It is quick to write, but it lets mistakes through that other languages would catch early. **Type hints** such as `age: int` help. Python itself ignores them, but your editor and checkers such as `mypy` or `pyright` read them and warn you. In professional AI code you will see them everywhere, and libraries such as Pydantic and FastAPI even use them while the program runs.

## Two names for one thing

Now back to the name tag. What happens if you tie a second tag to the same thing?

```python
a = [1, 2, 3]                                 # a list: a thing that can be changed
b = a                                         # NOT a copy: a second tag on the same list
b.append(4)
print("a:", a)
print("same object?", a is b)

c = a.copy()                                  # a real copy
c.append(5)
print("a:", a, " c:", c, " same?", a is c)
```

```text
a: [1, 2, 3, 4]
same object? True
a: [1, 2, 3, 4]  c: [1, 2, 3, 4, 5]  same? False
```

We changed `b`, and `a` changed as well, because both names refer to **one** list. If you think of variables as boxes, this makes no sense. With name tags it is obvious.

With numbers and text you never notice this, because they cannot be changed. `x = x + 1` creates a *new* number and moves the tag. Lists, dictionaries and sets can be changed in place, so for them the difference matters. Remember: **assignment never copies**.

In the Code Lab, step through this example with the debugger. The arrows show which names point to the same object.

## Empty for now: None

Sometimes a value is not known yet. Python has a special value for "nothing here": `None`.

```python
winner = None
print(winner is None)
winner = "Asha"
print(winner is None)

try:
    print(looser)                             # never given a value (and misspelled)
except NameError as e:
    print("NameError:", e)
```

```text
True
False
NameError: name 'looser' is not defined
```

A name with the value `None` exists. A name that was never assigned does not exist, and using it is an error. Check with `is None` and not with `== None`.

The word "here" matters. `None` is a value that you choose on purpose, and it tells the reader that the program knows about the gap. A missing name is an accident.

## A real use

In a machine learning project you will find a block like this at the top: `LEARNING_RATE = 0.001`, `BATCH_SIZE = 32`, `MODEL_NAME = "..."`. When the team runs fifty experiments, they change values in one place and write them down with the result. If these numbers were scattered through the code, nobody could say later which settings produced the best model. Clear names for important values are not a matter of style. They make work repeatable.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Reading `=` as "equals" | Read "gets". To compare, use `==` |
| Expecting a total to update itself | Calculate it again |
| `b = a` to copy a list | `b = a.copy()` |
| Hiding built-in names such as `list` or `sum` | Choose a more precise name |
| Using a name before it has a value | Give it a start value, or `None` |

## Exercises

1. Trace by hand: `a = 3`, `b = a`, `a = a + 2`, `b = b * a`. What are `a` and `b`?
2. Store a temperature in Celsius, convert it to Fahrenheit (× 9/5 + 32) and print a sentence.
3. What does this print, and why? `x = [0]`, `y = x`, `y = [1]`, `print(x)`.

<details><summary>Solution to exercise 1</summary>

```python
a = 3
b = a
a = a + 2
b = b * a
print(a, b)
```

`a` is 5. `b` stayed at 3 when `a` moved on, so `b` becomes 3 × 5 = 15.
</details>

<details><summary>Solution to exercise 2</summary>

```python
celsius = 32
fahrenheit = celsius * 9 / 5 + 32
print(celsius, "degrees Celsius are", fahrenheit, "degrees Fahrenheit.")
```

</details>

<details><summary>Solution to exercise 3</summary>

It prints `[0]`. `y = [1]` does not change the list. It ties the tag `y` to a new one, and `x` still points to the old one. `y.append(1)` would have changed the shared list. Moving a tag and changing a thing are two different actions.
</details>

```questions
[B] What is a variable in Python?
A name that refers to a value (an object). Assignment connects the name to the object, and the same name can later refer to something else.
[B] What is the difference between = and ==?
= assigns a value to a name. == compares two values and gives True or False.
[B] What are the naming rules?
Letters, digits and underscores, no digit at the start, no reserved words, and capital letters matter. By convention, variables use small letters with underscores and constants use capitals.
[I] What does dynamically typed mean, and is Python strongly typed?
Types belong to values and are checked while the program runs, so a name can refer to different types. Python is also strongly typed: it does not silently mix unrelated types, so "3" + 4 is an error.
[I] What is the difference between is and ==?
== asks whether two values are equal. is asks whether two names refer to the same object. Use is only for None and similar single objects.
[I] What happens in b = a when a is a list?
No copy is made. Both names refer to the same list, so a change through one is visible through the other. Use a.copy() or a[:] for a separate list.
[A] What is the difference between a shallow and a deep copy?
A shallow copy creates a new outer object whose elements are still the same inner objects. copy.deepcopy also copies the inner ones. With nested lists, a change inside an inner list is visible through a shallow copy.
[A] Why can a is b be True for small numbers and False for larger ones?
The standard interpreter keeps the numbers from −5 to 256 ready and reuses them, and it may also share constants within one block of code. This is an implementation detail, so never compare numbers or text with is.
```

```quiz
[
  {"q": "x = 5, y = x, x = 9. What is y?", "options": ["9", "5", "An error"], "answer": 1, "why": "y still refers to the 5. Only the tag x moved."},
  {"q": "Which name follows Python's habits?", "options": ["TicketPrice", "ticket_price", "2nd_price"], "answer": 1, "why": "Small letters with underscores. A name cannot start with a digit."},
  {"q": "a = [1], b = a, b.append(2). What is a?", "options": ["[1]", "[1, 2]", "[2]"], "answer": 1, "why": "Both names refer to the same list."}
]
```
