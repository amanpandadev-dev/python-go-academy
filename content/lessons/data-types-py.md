Every value in Python has a **type**. The type decides what you can do with it: numbers can be multiplied, text can be turned into capitals, and a yes-or-no value can steer a decision. This lesson covers the basic types and the surprises that wait in each of them.

## The problem it solves

To a computer, everything is stored as zeroes and ones. The same pattern could be a number, a letter or a colour. The type tells Python how to read it, and stops you from doing things that make no sense, such as dividing a name by three.

**An analogy.** In a kitchen, the labels "liquid", "powder" and "solid" tell you which tool to use. You can pour a liquid, but not a potato. A type is a label of this kind, and Python reads it before every operation.

```python
for value in (42, 3.14, "hello", True, None):
    print(repr(value), "is of type", type(value).__name__)
```

```text
42 is of type int
3.14 is of type float
'hello' is of type str
True is of type bool
None is of type NoneType
```

| Type | For | Examples |
| --- | --- | --- |
| `int` | Whole numbers | `0`, `-7`, `1_000_000` |
| `float` | Numbers with a decimal point | `3.14`, `-0.5`, `2e6` |
| `str` | Text | `"hello"`, `'a'`, `""` |
| `bool` | Yes or no | `True`, `False` |
| `NoneType` | "No value" | `None` |

There are also types that hold *several* values, such as lists and dictionaries. They get their own lessons.

## Whole numbers

Whole numbers in Python can be as large as your memory allows. In C, Java or Go, a number that gets too large silently turns into nonsense. In Python it simply grows:

```python
print(2 ** 100)
print(1_000_000)                              # underscores only make it easier to read
print(17 // 5, 17 % 5)                        # how often does 5 fit, and what is left?
print(255, bin(255), hex(255))                # the same number written in other systems
```

```text
1267650600228229401496703205376
1000000
3 2
255 0b11111111 0xff
```

`//` and `%` belong together. 5 fits into 17 three times, and 2 is left over. You will use `%` often: `n % 2 == 0` asks whether a number is even, and `minutes % 60` gives the minutes after the full hours.

## Decimal numbers and a famous surprise

```python
print(0.1 + 0.2)
print(0.1 + 0.2 == 0.3)
print(abs((0.1 + 0.2) - 0.3) < 1e-9)          # compare with a small tolerance

import math
print(math.isclose(0.1 + 0.2, 0.3))
```

```text
0.30000000000000004
False
True
True
```

This is not a bug in Python. Every language that uses the common decimal format does it. A `float` is stored in binary, with a limited number of digits. Just as 1/3 cannot be written completely in our decimal system (0.3333...), 0.1 cannot be written completely in binary. So Python stores the nearest possible value, and tiny errors appear.

Two rules follow:

- **Never compare floats with `==`.** Use `math.isclose`.
- **Never use floats for money.** Count in the smallest unit (paise as whole numbers), or use `Decimal`:

```python
from decimal import Decimal

print(0.10 * 3)
print(Decimal("0.10") * 3)                    # note the text: Decimal(0.10) would copy the error
print(round(2.675, 2), round(0.5), round(1.5), round(2.5))
```

```text
0.30000000000000004
0.30
2.67 0 2 2
```

`round` has two surprises of its own. 2.675 is stored slightly too small, so it is rounded down. And exact halves go to the nearest **even** number, so 0.5 becomes 0 and 2.5 becomes 2. This "banker's rounding" avoids a drift upwards when many numbers are added.

In machine learning you will even use *less* precise numbers on purpose. Large models are often stored with 16, 8 or even 4 bits per number, because it saves memory and the small errors hardly change the result.

## Text

Text is written between single or double quotation marks. Both are equal, so choose the one that does not appear inside. Three marks allow several lines.

```python
name = "Asha"
print(len(name), name[0], name[-1], name[1:3])
print(name.upper(), name.lower().count("a"), name.replace("sh", "nj"))
print("It's fine", 'She said "hi"', "a\tb\nnew line")
print("ab" * 3, "ab" + "cd", "sh" in name)
print(len("नमस्ते"), len("😀"))
```

```text
4 A a sh
ASHA 2 Anja
It's fine She said "hi" a	b
new line
ababab abcd True
6 1
```

- `name[0]` is the **first** character. Counting starts at 0, and −1 is the last.
- `name[1:3]` is a **slice**, from position 1 up to *but not including* 3.
- `\n` starts a new line and `\t` is a tab. A backslash gives the next character a special meaning.
- The word नमस्ते looks like four letters and has the length 6, because vowel signs and the joining sign are counted as separate code points. Never assume that one visible letter is one unit. This matters when you process Indian languages, and it is one reason why language models need more tokens for them.

Text **cannot be changed**. Methods such as `upper` return a *new* text:

```python
word = "cat"
word.upper()                                  # the result is thrown away
print(word)
word = word.upper()                           # keep the result
print(word)
try:
    word[0] = "B"
except TypeError as e:
    print("TypeError:", e)
```

```text
cat
CAT
TypeError: 'str' object does not support item assignment
```

Forgetting to keep the result is one of the most common beginner mistakes. There is no error, just no effect.

## Yes or no: bool

Comparisons produce `True` or `False`. Decisions are built from them.

```python
age = 20
is_adult = age >= 18
print(is_adult, not is_adult, type(is_adult).__name__)
print(True + True + False)                    # True counts as 1, False as 0
answers = ["yes", "no", "yes"]
print(sum(a == "yes" for a in answers))       # counting matches in one line
```

```text
True False bool
2
2
```

`True` and `False` begin with capital letters. That they count as 1 and 0 looks like a curiosity, but it is very practical. The accuracy of a model is just the average of `prediction == truth`.

### Truthiness

Python lets you use *any* value where a yes or no is expected. "Empty" things count as `False`, and everything else counts as `True`:

```python
for value in (0, 0.0, "", [], {}, None, 1, -5, "False", [0], " "):
    print(f"{value!r:8} -> {bool(value)}")
```

```text
0        -> False
0.0      -> False
''       -> False
[]       -> False
{}       -> False
None     -> False
1        -> True
-5       -> True
'False'  -> True
[0]      -> True
' '      -> True
```

Look at the text `"False"`. It counts as `True`, because it is not empty. This causes real bugs when a setting is read from a file, where everything is text. And `[0]` is `True`, since a list with one element is not empty.

## No value: None

`None` means "there is nothing here". It is not 0 and not an empty text. A person with 0 rupees has an account that you know about. A person whose balance is `None` has a balance that you do *not* know.

```python
def find_phone(name):
    phones = {"asha": "98765"}
    return phones.get(name)                   # gives None if the name is missing

result = find_phone("ravi")
if result is None:
    print("not found")
print([1, 2].append(3))                       # append changes the list and returns None
```

```text
not found
None
```

The last line shows another classic. Methods that change something in place usually return `None`. Writing `numbers = numbers.append(3)` therefore destroys your list.

## Checking a type

`type(x)` shows the type. To check in a program, use `isinstance`, which also accepts several types at once:

```python
def describe(x):
    if isinstance(x, bool):                   # must come first: a bool is also an int
        return "yes or no"
    if isinstance(x, (int, float)):
        return "a number"
    return "something else"

print(describe(True), "|", describe(2.5), "|", describe("2.5"))
```

```text
yes or no | a number | something else
```

## A complete program, line by line

Let us put the types together in a small quiz result:

```python
name = "  asha rao "
answers = ["b", "a", None, "d"]               # None: not answered
correct = ["b", "c", "a", "d"]

points = sum(a == c for a, c in zip(answers, correct))
skipped = answers.count(None)
share = points / len(correct)
passed = share >= 0.5

print(name.strip().title())
print(points, "right,", skipped, "skipped,", share * 100, "percent")
print("Passed:", passed)
print(type(name).__name__, type(points).__name__, type(share).__name__, type(passed).__name__)
```

```text
Asha Rao
2 right, 1 skipped, 50.0 percent
Passed: True
str int float bool
```

- `name` is text with untidy spaces. `strip` removes them at the ends, and `title` makes the first letters capital. Each returns a new text, so we can chain them.
- `answers` uses `None` for a question without an answer. An empty text would also work, but `None` says clearly: *nothing was given*.
- `zip` pairs the first answer with the first solution, and so on. Each comparison `a == c` gives `True` or `False`, and `sum` counts the `True` values as 1.
- `points / len(correct)` divides two whole numbers and gives a **float**.
- `share >= 0.5` gives a **bool**, which we store under a name that reads like a statement.

The last line prints four different types. You never declared any of them. They follow from the values and the operations, and with practice you will know them without looking.

## A real use

A user form sends you `"25"`, `"2.5e3"`, `""` or `"n/a"` for an age or an amount. All of it is text. Before a model or a database can use it, every column must have the right type, and "missing" must be `None` and not 0. If missing incomes become 0, a model learns that these people are poor. A large share of real data work is this kind of cleaning, and it begins with asking: *what type is this, and what type should it be?*

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Comparing floats with `==` | `math.isclose(a, b)` |
| Money as float | Whole paise, or `Decimal` |
| `word.upper()` without keeping the result | `word = word.upper()` |
| `x = x.append(1)` | `x.append(1)` alone |
| Treating 0 or `""` as "missing" by accident | Check `is None` |

## Exercises

1. A film lasts 137 minutes. Print it as hours and minutes.
2. Print the middle character of a word with an odd length.
3. Predict, then run: `bool("0")`, `7 // 2 * 2 + 7 % 2`, `"5" * 3`.

<details><summary>Solution to exercise 1</summary>

```python
minutes = 137
print(minutes // 60, "h", minutes % 60, "min")
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
word = "level"
print(word[len(word) // 2])
```

The length is 5, and 5 // 2 is 2. Because counting starts at 0, position 2 is the third character, the middle.
</details>

<details><summary>Solution to exercise 3</summary>

```python
print(bool("0"), 7 // 2 * 2 + 7 % 2, "5" * 3)
```

The text "0" is not empty, so it is `True`. The second is always the number itself: (how often it fits) × 2 + the rest. The third repeats the text: "555".
</details>

```questions
[B] Name Python's basic types.
int for whole numbers, float for decimal numbers, str for text, bool for True and False, and NoneType with the single value None.
[B] What is the difference between / and //?
/ always gives a float. // divides and rounds down to a whole number.
[B] Which values count as False?
False, None, zero of any numeric type, and empty containers such as "", [], {} and set().
[I] Why is 0.1 + 0.2 not equal to 0.3?
Floats are stored in binary with limited precision, and 0.1 and 0.2 have no exact binary form. The small errors add up. Compare with math.isclose, and use Decimal or whole numbers for money.
[I] What does it mean that strings are immutable?
A string cannot be changed after it is created. Methods return new strings. This allows strings to be dictionary keys and to be shared safely.
[I] Why does isinstance(True, int) return True?
bool is a subclass of int, with True equal to 1 and False equal to 0. Check for bool first if you must tell them apart.
[A] How does Python store integers of any size?
As an array of 30-bit digits with a sign and a length. Operations cost more as numbers grow: addition is linear in the number of digits, and multiplication uses Karatsuba's method for large ones. Libraries such as NumPy use fixed sizes, which are faster but can overflow.
[A] What is the difference between code points, characters and bytes?
A Python string is a sequence of Unicode code points. One visible character can consist of several, such as a letter with a vowel sign. Bytes appear when you encode the text, for example in UTF-8, which uses one to four bytes per code point. Normalise text with unicodedata before you compare it.
```

```quiz
[
  {"q": "What is 17 % 5?", "options": ["3", "2", "3.4"], "answer": 1, "why": "5 fits three times, which makes 15, and 2 remain."},
  {"q": "name = \"Asha\", then name.upper(). What is name now?", "options": ["ASHA", "Asha", "None"], "answer": 1, "why": "upper returns a new text, and we did not keep it."},
  {"q": "What is bool(\"False\")?", "options": ["False", "True", "An error"], "answer": 1, "why": "Every text that is not empty counts as True."}
]
```
