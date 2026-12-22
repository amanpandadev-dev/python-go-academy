Operators are the verbs of a program: add, compare, combine. Most are familiar from school. This lesson concentrates on the ones that surprise people, and on writing conditions that are easy to read.

## The problem it solves

A program must answer questions such as "is the customer old enough, and is there a free seat?" Each question is built from small pieces: a calculation, a comparison, and words like *and* and *or*. If you can put these pieces together correctly, you can express any rule.

**An analogy.** Values are nouns and operators are verbs and conjunctions. "Price times quantity is greater than the budget" is a sentence, and `price * quantity > budget` is the same sentence in Python.

## Arithmetic

```python
a, b = 17, 5
print(a + b, a - b, a * b)
print(a / b)                                  # always a decimal number
print(a // b, a % b)                          # whole part and rest
print(a ** 2, 9 ** 0.5)                       # power, and a square root as a power
print(8 / 2)                                  # still 4.0, not 4
```

```text
22 12 85
3.4
3 2
289 3.0
4.0
```

`%` is called **modulo**. It gives the rest of a division. It is far more useful than it looks:

```python
print([n for n in range(10) if n % 3 == 0])   # divisible by 3
print((22 + 5) % 24)                          # five hours after 22:00
days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
print(days[(3 + 10) % 7])                     # ten days after Thursday
seconds = 7384
print(seconds // 3600, seconds % 3600 // 60, seconds % 60)   # hours, minutes, seconds
```

```text
[0, 3, 6, 9]
3
Sun
2 3 4
```

Whenever something goes round in a circle, such as clocks, weekdays, or taking turns, think of `%`.

With negative numbers, Python rounds *down*, not towards zero. So `-7 // 2` is −4 and `-7 % 2` is 1. In C, Java and Go the results are −3 and −1. If you come from one of these languages, remember this one.

## Comparing

A comparison gives `True` or `False`:

```python
x = 7
print(x == 7, x != 7, x > 5, x <= 5)
print(1 <= x <= 10)                           # a chain, as in mathematics
print("apple" < "banana", "Zebra" < "apple")  # text is compared letter by letter
print([1, 2, 3] < [1, 3], (2026, 12) > (2026, 5))
```

```text
True False True False
True
True True
True True
```

- `==` compares, and a single `=` assigns. Mixing them up in an `if` is a syntax error in Python, which protects you.
- Chains like `1 <= x <= 10` are a treat that most languages do not have.
- "Zebra" comes before "apple", because all capital letters come before the small ones. To sort names properly, compare `name.lower()`.
- Lists and tuples are compared from the first element on. That makes sorting by several values very easy.

## and, or, not

| `a` | `b` | `a and b` | `a or b` |
| --- | --- | --- | --- |
| True | True | True | True |
| True | False | False | True |
| False | True | False | True |
| False | False | False | False |

`and` needs both. `or` needs at least one. `not` turns the value around.

```python
age, has_ticket, is_staff = 16, True, False
print(age >= 18 and has_ticket)
print((age >= 18 and has_ticket) or is_staff)
print(not is_staff)
```

```text
False
False
True
```

### They stop early

Python evaluates from left to right and stops as soon as the result is certain. This is called **short-circuiting**, and it protects you:

```python
def check(name, result):
    print("  asking", name)
    return result

print("and:")
print(" ", check("first", False) and check("second", True))
print("or:")
print(" ", check("first", True) or check("second", False))

scores = []
print(len(scores) > 0 and scores[0] > 50)     # scores[0] is never read, so there is no error
```

```text
and:
  asking first
  False
or:
  asking first
  True
False
```

The second question was never asked. So put the check that makes the next one *safe* first, and put cheap checks before expensive ones. If the first condition is "is it in the cache?" and the second calls a paid API, the order saves real money.

### They return a value

`and` and `or` do not always return `True` or `False`. They return the last value they looked at. That gives a common shortcut for default values, and a trap:

```python
name = "" or "guest"
print(name)
limit = 0
print(limit or 10)                            # 0 counts as False, so we get 10
print(limit if limit is not None else 10)     # says exactly what we mean
```

```text
guest
10
0
```

If 0 or an empty text is a valid value, do not use `or` for the default.

## The mistake that everybody makes once

"Is the colour red or blue?" sounds like `colour == "red" or "blue"`. It is wrong, and Python does not complain:

```python
colour = "green"
print(bool(colour == "red" or "blue"))        # read as: (colour == "red") or ("blue")
print(colour == "red" or colour == "blue")    # correct
print(colour in ("red", "blue"))              # correct and shorter
```

```text
True
False
False
```

The first version is always true, because the text "blue" is not empty. Each side of `or` must be a complete question. For several options, use `in`.

## in, not in, is

```python
print("py" in "python", 3 in [1, 2, 3], "x" not in {"a": 1})
a, b = [1, 2], [1, 2]
print(a == b, a is b)                         # equal content, but two different objects
value = None
print(value is None)
```

```text
True True True
True False
True
```

`==` asks "do they look the same?", and `is` asks "are they the very same object?". Identical twins are equal but not the same person. Use `is` only with `None`.

## Which one goes first?

Multiplication comes before addition, as at school. The full order for daily use, from strongest to weakest: `**`, then `* / // %`, then `+ -`, then comparisons, then `not`, then `and`, then `or`.

```python
print(2 + 3 * 4, (2 + 3) * 4)
print(-2 ** 2, (-2) ** 2)                     # the power binds more strongly than the minus sign
print(True or False and False)                # and before or
print((True or False) and False)
```

```text
14 20
-4 4
True
False
```

Do not learn the table by heart. **When you hesitate, use brackets.** They cost nothing, and the next reader does not have to hesitate either.

## Bits

Six operators work on the binary digits of whole numbers: `&` (and), `|` (or), `^` (different), `~` (invert), `<<` and `>>` (shift). In everyday work you rarely need them, but they appear in interviews and in permission flags:

```python
READ, WRITE, RUN = 1, 2, 4                    # binary 001, 010, 100
rights = READ | WRITE                         # combine
print(rights, bool(rights & WRITE), bool(rights & RUN))
print(5 << 1, 5 >> 1)                         # double and halve
print(6 & 1 == 0, (6 & 1) == 0)               # careful: == is stronger than &
```

```text
3 True False
10 2
True True
```

You will also meet `&` and `|` in pandas and NumPy, where they combine whole columns of conditions. The last line explains why you need brackets there.

## A complete program, line by line

A parking garage charges 40 rupees for the first two hours and 15 for each further hour that has begun. A full day never costs more than 200. How much is it for 5 hours and 10 minutes?

```python
hours, minutes = 5, 10

total_minutes = hours * 60 + minutes
started_hours = (total_minutes + 59) // 60    # round up to full hours
extra = max(0, started_hours - 2)
price = min(200, 40 + extra * 15)

is_expensive = price > 100 and started_hours <= 6
print(started_hours, "hours are charged")
print("extra hours:", extra)
print("price:", price, "| expensive:", is_expensive)
```

```text
6 hours are charged
extra hours: 4
price: 100 | expensive: False
```

- First we turn everything into **one unit**, minutes. Mixing units is a frequent source of errors.
- `(total_minutes + 59) // 60` is a well-known trick for rounding **up** with whole numbers. `//` always rounds down, so we first add one less than the divisor. For exactly 300 minutes we get 359 // 60 = 5, and for 301 we get 360 // 60 = 6.
- `max(0, ...)` prevents a negative number of extra hours for a short visit.
- `min(200, ...)` is the daily limit. Using `min` for an *upper* limit feels the wrong way round at first. Read it as "the smaller of the two": 200 or the calculated price.
- The last condition combines two comparisons with `and`.

Now test the borders, because that is where mistakes hide. Try 2 hours and 0 minutes, 2 hours and 1 minute, and 24 hours. You should get 40, 55 and 200. If you check only one ordinary case, you learn very little.

## A real use

A shop gives free delivery to members who spend at least 500, and to everybody who spends at least 1,000, but never for furniture. In Python: `(is_member and total >= 500 or total >= 1000) and not has_furniture`. It works, but it is hard to read. Give the parts names:

```python
total, is_member, has_furniture = 700, True, False

enough = total >= (500 if is_member else 1000)
free_delivery = enough and not has_furniture
print(free_delivery)
```

```text
True
```

Splitting a long condition into named steps is one of the simplest ways to write better code. Each part can be checked alone, and the last line reads almost like the rule itself.

One more habit helps with all of these: read a condition aloud. If you stumble while reading, the next person will too. `if not (age < 18)` is correct, and `if age >= 18` says the same without a detour. `not (a and b)` is the same as `not a or not b`, and `not (a or b)` is the same as `not a and not b`. These two rules are named after De Morgan, and they help you to turn a confusing condition into a simple one.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| `x == "a" or "b"` | `x in ("a", "b")` |
| `value or default` when 0 is valid | `value if value is not None else default` |
| `is` for numbers and text | `==` |
| `^` for powers | `**`. The sign `^` works on bits |
| Relying on the order of operators | Brackets |

## Exercises

1. Is a year a leap year? It is divisible by 4 but not by 100, or it is divisible by 400.
2. Get the last digit of a number, and then the number without its last digit.
3. A lift carries at most 8 people and 600 kg. Write the condition. Use `persons` and `weight`.

<details><summary>Solution to exercise 1</summary>

```python
for year in (2024, 2025, 1900, 2000):
    print(year, year % 4 == 0 and year % 100 != 0 or year % 400 == 0)
```

Test the special cases 1900 (no) and 2000 (yes), and not only the simple ones.
</details>

<details><summary>Solution to exercise 2</summary>

```python
n = 4827
print(n % 10, n // 10)
```

Repeating this until the number is 0 visits all digits. It is a common interview question.
</details>

<details><summary>Solution to exercise 3</summary>

```python
persons, weight = 7, 640
print(persons <= 8 and weight <= 600)
```

Both limits must hold, so it is `and`. "At most" includes the limit itself, so it is `<=`.
</details>

```questions
[B] What does the modulo operator do?
It gives the rest of a division. It is used to test divisibility, take digits, and go round in circles such as hours or weekdays.
[B] What is the difference between == and is?
== compares values. is checks whether both names refer to the same object. Use is for None.
[B] What does 7 / 2 give, and what does 7 // 2 give?
3.5 and 3. The single slash always gives a float.
[I] What is short-circuit evaluation?
and stops at the first false value, or stops at the first true one. The rest is not evaluated, so earlier conditions can protect later ones.
[I] What do "" or "x" and 0 and 5 return?
"x" and 0. These operators return one of their operands and not always a bool.
[I] Why is value or default sometimes a bug?
It replaces every value that counts as False, including 0, an empty text and an empty list. If those are valid, check for None instead.
[A] How do you make your own class work with + and ==?
Define the special methods __add__ and __eq__. Return NotImplemented for types you do not support, so that Python can try the other operand. If you define __eq__, define __hash__ as well when objects should be usable as keys, and keep both consistent.
[A] How do you check whether a number is a power of two?
n > 0 and n & (n - 1) == 0. A power of two has a single 1 bit. Subtracting 1 turns that bit off and all lower bits on, so the two numbers share no bit.
```

```quiz
[
  {"q": "What is -7 // 2 in Python?", "options": ["-3", "-4", "-3.5"], "answer": 1, "why": "Python rounds down, and −4 is below −3.5."},
  {"q": "Which condition is right for \"red or blue\"?", "options": ["c == \"red\" or \"blue\"", "c in (\"red\", \"blue\")", "c == (\"red\" or \"blue\")"], "answer": 1, "why": "The first is always true, and the third only checks red."},
  {"q": "items = []. Is len(items) > 0 and items[0] == 1 safe?", "options": ["Yes", "No, it raises an error"], "answer": 0, "why": "and stops after the first part is false."}
]
```
