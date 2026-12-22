So far, every line of a program ran exactly once, from top to bottom. With `if`, a program can **decide**. It looks at a situation and takes one path or another. This is where programs begin to feel intelligent.

## The problem it solves

A ticket machine must behave differently for a child, an adult and an empty card. Writing three programs would be absurd. One program should ask questions and act on the answers.

**An analogy.** You stand at a fork in the road with a sign: "Lorries to the left, everything else to the right." You read the sign once, choose, and continue. An `if` is such a sign.

## The simplest decision

```python
temperature = 36

if temperature > 35:
    print("It is very hot.")
    print("Drink enough water.")

print("Have a good day.")                     # not indented: always runs
```

```text
It is very hot.
Drink enough water.
Have a good day.
```

There are three things to notice:

1. The **condition** `temperature > 35` is either true or false.
2. The line ends with a **colon**. Forgetting it is the classic beginner's error.
3. The **indented** lines belong to the `if`. They run only if the condition is true. The first line without indentation is outside.

Use four spaces for each level. Your editor does it when you press Tab. Never mix tabs and spaces.

Change the temperature to 20 and run it again. Only the last line remains.

## Two paths, or more

`else` gives the path for "in all other cases". `elif`, short for *else if*, adds more questions in between:

```python
def fare(age):
    if age < 5:
        return 0
    elif age < 12:
        return 50
    elif age < 60:
        return 100
    else:
        return 60

for age in (3, 5, 11, 12, 59, 60):
    print(age, "->", fare(age))
```

```text
3 -> 0
5 -> 50
11 -> 50
12 -> 100
59 -> 100
60 -> 60
```

Python checks from top to bottom and takes the **first** condition that is true. All others are skipped, even if they would be true as well. So the order matters. When we reach `age < 12`, we already know that the age is at least 5, and we do not have to write it again.

What happens if you put `age < 60` first? A child of 3 is also younger than 60, so everybody under 60 would pay 100. When a chain gives strange results, check the order first.

I tested the ages 5, 12 and 60 on purpose. Mistakes sit at the **borders**: is it `<` or `<=`? Always test the value at the border and the ones on both sides.

## `if` chains and separate `if`s

These two look alike and do different things:

```python
score = 95

print("Chain:")
if score >= 90:
    print("  excellent")
elif score >= 50:
    print("  passed")

print("Separate:")
if score >= 90:
    print("  excellent")
if score >= 50:
    print("  passed")
```

```text
Chain:
  excellent
Separate:
  excellent
  passed
```

A chain chooses **one** path. Separate `if`s are **independent** questions, and several can be true. Use a chain for categories that exclude each other, such as grades. Use separate `if`s for things that can happen together, such as "has a coupon" and "is a member".

## Conditions inside conditions

You can put an `if` inside another one. More than two levels become hard to read. There is a simple cure: deal with the special cases first, and leave.

```python
def can_borrow_nested(member, blocked, books):
    if member:
        if not blocked:
            if books < 5:
                return "yes"
            else:
                return "too many books"
        else:
            return "blocked"
    else:
        return "not a member"

def can_borrow(member, blocked, books):
    if not member:
        return "not a member"
    if blocked:
        return "blocked"
    if books >= 5:
        return "too many books"
    return "yes"

for case in [(True, False, 2), (True, False, 5), (True, True, 0), (False, False, 0)]:
    assert can_borrow(*case) == can_borrow_nested(*case)
    print(case, can_borrow(*case))
```

```text
(True, False, 2) yes
(True, False, 5) too many books
(True, True, 0) blocked
(False, False, 0) not a member
```

Both functions do the same. In the second one, each rule stands on its own line and the normal case is at the end. These early exits are called **guard clauses**. In almost every code review, somebody suggests them.

## What counts as true

A condition does not have to be a comparison. Python treats "empty" values as false: `0`, `""`, `[]`, `{}` and `None`. Everything else is true.

```python
cart = []
if cart:
    print("You have", len(cart), "items")
else:
    print("Your cart is empty")

discount = 0
if discount:
    print("A: discount given")
if discount is not None:
    print("B: discount given, it is", discount)
```

```text
Your cart is empty
B: discount given, it is 0
```

`if cart:` is the usual way to ask whether a list contains something. But look at the discount. If 0 is a real value and only `None` means "not given", then `if discount:` gives the wrong answer. Ask precisely what you mean.

## Short forms

For choosing between two *values*, there is a one-line form:

```python
stock = 0
label = "available" if stock > 0 else "sold out"
print(label)

n = 7
print(f"{n} is {'even' if n % 2 == 0 else 'odd'}")
```

```text
sold out
7 is odd
```

Read it as a sentence: "available if there is stock, else sold out". Use it only when it stays short. Nesting several of them is a puzzle and not a program.

When you find yourself writing ten `elif`s that compare the *same* variable, a **dictionary** is often better:

```python
capitals = {"Odisha": "Bhubaneswar", "Kerala": "Thiruvananthapuram", "Goa": "Panaji"}
for state in ("Kerala", "Assam"):
    print(state, "->", capitals.get(state, "not in my list"))
```

```text
Kerala -> Thiruvananthapuram
Assam -> not in my list
```

The rules became **data**. Adding a state needs no new code, and the table could just as well come from a file.

## match: comparing shapes

Since version 3.10, Python has `match`. It looks at the *form* of a value and takes it apart at the same time:

```python
def handle(event):
    match event:
        case {"type": "message", "text": str(text)}:
            return f"reply to: {text}"
        case {"type": "tool_use", "name": "get_order" | "get_refund" as tool}:
            return f"run {tool}"
        case {"type": "error", "code": code} if code >= 500:
            return "try again later"
        case {"type": kind}:
            return f"unknown type {kind}"
        case _:
            return "not an event"

for e in [{"type": "message", "text": "hi"}, {"type": "tool_use", "name": "get_order"},
          {"type": "error", "code": 503}, {"type": "error", "code": 404}, 42]:
    print(handle(e))
```

```text
reply to: hi
run get_order
try again later
unknown type error
not an event
```

`case _` catches everything else. The names inside a pattern, such as `text`, receive the matching part of the value. This is very handy for messages from an API, which often come in several forms. For simple comparisons, stay with `if`.

One trap: `case RED:` does **not** compare with a variable `RED`. It accepts anything and calls it `RED`. Write constants with a dot, such as `Colour.RED`, or use a plain value.

## Thinking in tables

Before you write a complicated decision, make a table. A shop gives 10% off for members and 15% off for orders from 1,000. The discounts do not add up. The better one counts:

| Member? | 1,000 or more? | Discount |
| --- | --- | --- |
| no | no | 0% |
| yes | no | 10% |
| no | yes | 15% |
| yes | yes | 15% |

The table shows all four cases, so you cannot forget one. It also shows a simplification: if the order is large, membership no longer matters. So check the amount first:

```python
def discount(member, total):
    if total >= 1000:
        return 0.15
    if member:
        return 0.10
    return 0.0

table = [(False, 999), (True, 999), (False, 1000), (True, 1000)]
print([discount(m, t) for m, t in table])
```

```text
[0.0, 0.1, 0.15, 0.15]
```

With the table, you also have your test cases. With n yes-or-no questions there are 2ⁿ rows. If the table becomes too large to write down, the rules are probably too complicated, and that is worth telling the person who made them.

## A real use

Every AI application has a layer of plain `if` statements around the model. If the question is empty, do not call the model. If the user has used up the daily limit, say so politely. If the model's confidence is below a threshold, send the case to a person. If the reply is not valid JSON, ask once more. This code is unspectacular, and it is what makes the difference between a demo and a product. A good rule is: **use the model for what cannot be written as a rule, and `if` for everything that can.**

## Saying what you mean

Give a complicated condition a name before you use it. `is_weekend = day in ("Sat", "Sun")` followed by `if is_weekend and not is_holiday:` can be read aloud. Avoid double negatives: `if not is_not_ready` makes everybody stop and think. And when both branches of an `if` end with the same line, move that line below the `if`, because it does not depend on the decision. Such small steps cost seconds and make the rule visible to the next reader, who is often you.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| No colon at the end of the line | `if x > 3:` |
| `if x = 3:` | `==` compares |
| Wrong order in an `elif` chain | Most specific condition first |
| `if x == True:` | `if x:` |
| Not testing the border values | Test just below, at, and just above |

## Exercises

1. Return the largest of three numbers without using `max`.
2. Give a grade: from 90 an A, from 75 a B, from 50 a C, and below that an F. Marks outside 0 to 100 are invalid.
3. A triangle has three side lengths. Return "invalid", "equilateral", "isosceles" or "scalene".

<details><summary>Solution to exercise 1</summary>

```python
def largest(a, b, c):
    best = a
    if b > best:
        best = b
    if c > best:
        best = c
    return best

print(largest(3, 9, 5), largest(7, 7, 2))
```

"The best so far" is an idea you will use for lists of any length.
</details>

<details><summary>Solution to exercise 2</summary>

```python
def grade(marks):
    if not 0 <= marks <= 100:
        return "invalid"
    if marks >= 90:
        return "A"
    if marks >= 75:
        return "B"
    if marks >= 50:
        return "C"
    return "F"

print([grade(m) for m in (100, 90, 89, 75, 50, 49, 0, 101, -1)])
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
def triangle(a, b, c):
    a, b, c = sorted((a, b, c))
    if a <= 0 or a + b <= c:                  # the two short sides must be longer than the long one
        return "invalid"
    if a == c:                                # sorted: if first and last are equal, all are
        return "equilateral"
    if a == b or b == c:
        return "isosceles"
    return "scalene"

print(triangle(3, 3, 3), triangle(3, 5, 3), triangle(3, 4, 5), triangle(1, 2, 3))
```

Sorting first reduces the number of cases. That is a useful trick for many problems.
</details>

```questions
[B] What is the difference between if, elif and else?
if asks the first question. elif asks another one only if all before it were false. else covers the rest. At most one branch of the chain runs.
[B] Why is indentation important in Python?
It decides which lines belong to a block. Other languages use brackets for this.
[B] What is a conditional expression?
A one-line choice between two values: a if condition else b.
[I] What is a guard clause?
A check at the beginning of a function that leaves at once in a special case. It avoids deep nesting and keeps the main path simple.
[I] When do you replace an if chain with a dictionary?
When every branch only maps a value of the same variable to another value or function. The rules become data that is easy to extend and test.
[I] How does match differ from a switch in C?
It compares the structure of a value and can take it apart into names, with extra conditions. There is no fall-through into the next case.
[A] Your function has 12 nested conditions. How do you make it maintainable?
Write a decision table to find overlaps and gaps. Use guard clauses for invalid cases, named boolean variables or small functions for the parts, and data or a strategy per case where rules differ by type. Cover each row of the table with a test before you change the code.
[A] How does Python evaluate if x: for your own class?
It calls __bool__ if it is defined, or else __len__, where 0 means false. Without either, the object is true. NumPy arrays and pandas Series with more than one element raise an error, because it is unclear whether any or all elements are meant.
```

```quiz
[
  {"q": "x = 15. if x > 10: A, elif x > 5: B. What runs?", "options": ["A", "A and B", "B"], "answer": 0, "why": "Only the first true branch of a chain runs."},
  {"q": "Which values should you test for if age >= 18?", "options": ["5 and 50", "17, 18 and 19", "Only 18"], "answer": 1, "why": "Mistakes sit at the border."},
  {"q": "items = []. What does if items: do?", "options": ["Runs the block", "Skips the block", "Raises an error"], "answer": 1, "why": "An empty list counts as false."}
]
```
