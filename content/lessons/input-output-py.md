A program is only useful if it can take something in and give something back. This lesson covers the simplest way to do both, text on the screen and text from the keyboard, and shows how to make the output look good.

## The problem it solves

The result of a calculation may be right and still be useless, if it appears as `1234567.891234` in the middle of nowhere. People need context, units and a readable form. And a program that always works with the same numbers has to be changed for each new question. Input makes it general.

**An analogy.** Think of a counter in an office. Something is handed in, something happens in the back, and something is handed out. The people in the back never talk to visitors. Keep your programs like that: read at the beginning, calculate in the middle, print at the end.

## More about print

```python
print("a", "b", "c")                          # a space between the parts
print("a", "b", "c", sep="-")                 # another separator
print("Loading", end="... ")                  # no new line at the end
print("done")
print()                                       # an empty line
print("one\ntwo\tthree")                      # \n is a new line, \t a tab
print("C:\\new", r"C:\new")                   # an r in front switches the backslash off
```

```text
a b c
a-b-c
Loading... done

one
two	three
C:\new C:\new
```

`sep` and `end` are **named arguments**. They are optional, and most of the time their default values are what you want.

## f-strings: values inside text

Put an `f` before the quotation mark, and you can write any expression in curly brackets:

```python
name, items, price = "Asha", 3, 249.5
print(f"{name} buys {items} items for {items * price} rupees.")
print(f"{name.upper()} has {len(name)} letters.")
print(f"{items=} {items * price=}")           # with =, you see the name too: ideal for testing
```

```text
Asha buys 3 items for 748.5 rupees.
ASHA has 4 letters.
items=3 items * price=748.5
```

This is the modern way. In older code you will see `"%s" % name` and `"{}".format(name)`. They do the same with more typing. Learn to read them and write f-strings.

### Formatting numbers

After a colon you can say *how* the value should look:

```python
amount = 1234567.891
print(f"{amount:.2f}")                        # two decimals
print(f"{amount:,.2f}")                       # with commas between thousands
print(f"{0.8734:.1%}")                        # as a percentage
print(f"{7:03d}  {255:x}  {5:08b}")           # zeroes in front, hexadecimal, binary
print(f"{1500000000:.2e}")                    # scientific form
```

```text
1234567.89
1,234,567.89
87.3%
007  ff  00000101
1.50e+09
```

These formats only change what you *see*. `amount` itself keeps all its digits. Round at the very end, for display. If you round in the middle of a calculation, small errors add up.

### Making columns

A number after the colon sets the width. `<` aligns left, `>` right and `^` in the middle:

```python
rows = [("Tea", 12, 10.0), ("Samosa", 4, 15.5), ("Paneer roll", 1, 80.0)]

print(f"{'Item':<14}{'Qty':>5}{'Price':>10}")
print("-" * 29)
for item, qty, price in rows:
    print(f"{item:<14}{qty:>5}{price:>10.2f}")
total = sum(q * p for _, q, p in rows)
print(f"{'Total':<14}{'':>5}{total:>10.2f}")
```

```text
Item            Qty     Price
-----------------------------
Tea              12     10.00
Samosa            4     15.50
Paneer roll       1     80.00
Total                  262.00
```

Text usually looks best on the left and numbers on the right, so that the decimal points line up.

## Reading from the keyboard

`input` shows a question, waits for the user, and returns what was typed. **It always returns text**, also when someone types a number.

In the browser there is no keyboard prompt, so the examples here replace `input` with prepared answers. On your own computer, leave out the first two lines:

```python
answers = iter(["Asha", "23"])
input = lambda question="": (a := next(answers), print(question + a))[0]    # only for the browser

name = input("What is your name? ")
age = int(input("How old are you? "))         # text -> number
print(f"Hello {name}, next year you will be {age + 1}.")
```

```text
What is your name? Asha
How old are you? 23
Hello Asha, next year you will be 24.
```

Without `int`, `age + 1` would raise a `TypeError`. This is the most common mistake in first programs.

### When the user types nonsense

People will type "twenty" or just press Enter. A polite program explains the problem and asks again:

```python
answers = iter(["twenty", "-4", "20"])
input = lambda question="": (a := next(answers), print(question + a))[0]    # only for the browser

def ask_number(question, low, high):
    while True:                               # repeat until we get a good answer
        text = input(question)
        try:
            number = int(text)
        except ValueError:
            print(f"  '{text}' is not a whole number.")
            continue
        if low <= number <= high:
            return number                     # leaves the loop and the function
        print(f"  Please enter a number from {low} to {high}.")

print("Accepted:", ask_number("Your age? ", 0, 120))
```

```text
Your age? twenty
  'twenty' is not a whole number.
Your age? -4
  Please enter a number from 0 to 120.
Your age? 20
Accepted: 20
```

Keep this function. It can be used in almost any small program. Notice that the messages say what was wrong *and* what is expected.

## Several values in one line

Coding contests and data files often put many numbers in one line. Split the text and convert each part:

```python
line = "4 8 15 16"                            # as if it came from input()
numbers = [int(part) for part in line.split()]
print(numbers, sum(numbers))
a, b = map(int, "3 5".split())                # exactly two values
print(a * b)
print(*numbers)                               # the star hands over the elements one by one
print(*numbers, sep=", ")
```

```text
[4, 8, 15, 16] 43
15
4 8 15 16
4, 8, 15, 16
```

In contests with a hundred thousand lines, `input()` is slow. Read everything at once with `sys.stdin.read().split()`, collect the results in a list, and print them with one `"\n".join(...)`.

## Output for programs, not for people

Print is for people and for quick tests. When *another program* reads your output, use a fixed format such as JSON or CSV. And use the `logging` module for messages about what your program is doing:

```python
import json
import logging
import sys

print(json.dumps({"name": "Asha", "score": 91}))

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s", stream=sys.stdout, force=True)
logging.info("model loaded")
logging.warning("only %d rows left after cleaning", 12)
logging.debug("this is hidden, because the level is INFO")
```

```text
{"name": "Asha", "score": 91}
INFO: model loaded
WARNING: only 12 rows left after cleaning
```

Why not print everywhere? Log messages have a level, a time and a place of origin. You can switch the details on and off without changing the code. In a real service, nobody watches the screen, and the logs are searched when something goes wrong.

## A complete program, line by line

This program splits a restaurant bill. It has the three parts from the beginning of this lesson: read, calculate, show.

```python
answers = iter(["1840", "10", "4"])
input = lambda question="": (a := next(answers), print(question + a))[0]    # only for the browser

# 1. read
bill = float(input("Bill amount: "))
tip_percent = float(input("Tip in percent: "))
people = int(input("Number of people: "))

# 2. calculate
tip = bill * tip_percent / 100
total = bill + tip
each = total / people

# 3. show
print("-" * 28)
for label, value in [("Bill", bill), ("Tip", tip), ("Total", total), ("Each person pays", each)]:
    print(f"{label:<18}{value:>10,.2f}")
```

```text
Bill amount: 1840
Tip in percent: 10
Number of people: 4
----------------------------
Bill                1,840.00
Tip                   184.00
Total               2,024.00
Each person pays      506.00
```

- The three calls of `input` convert at once. The amount may have decimals, so it is a `float`. The number of people cannot be 2.5, so it is an `int`.
- The calculation has no `print` in it. That is on purpose. Later you can move these lines into a function and use them on a website, where nobody types into a terminal.
- `"-" * 28` draws a line, because multiplying a text repeats it.
- The loop prints four rows with one format: `<18` puts the label on the left in 18 columns, and `>10,.2f` puts the number on the right in 10 columns, with commas and two decimals.

What happens if someone enters 0 people? `total / people` stops with a `ZeroDivisionError`. Use `ask_number` from above with a lower limit of 1, and the problem cannot occur. **Check input at the door, so that the rest of the program can rely on it.** This rule holds for a script of ten lines and for a large web service alike.

## Why does my output not appear?

Sometimes `print` seems to do nothing. Python collects output in a small buffer before it writes it, and in some environments, such as Docker containers or long training jobs, you see the lines late or all at once. `print("step 1", flush=True)` writes immediately. Starting Python with `python -u` does this for the whole program. If a program crashes and the last lines are missing, this buffer is often the reason.

## A real use

While a model is being trained, which can take hours, the script prints one line for each round: `epoch 07/50  loss 0.3412  accuracy 87.3%  12.4s`. The columns line up, so the eye finds at once whether the loss goes down. The code behind it is a single f-string: `f"epoch {e:02d}/{n}  loss {loss:.4f}  accuracy {acc:.1%}  {t:.1f}s"`. A small effort in formatting saves a lot of effort in reading.

## In the interview: how it sounds

**Interviewer:** "A script prints its progress. What would you change before it runs on a server?"

**You:** "I would replace `print` with logging. Then each message has a time and a level, and we can switch the details off without touching the code. I would write the result itself to a file or return it, and not mix it with messages."

**Interviewer:** "What must never appear in the logs?"

**You:** "Passwords, keys, and personal data such as phone numbers. Logs are copied to many places and kept for a long time, and more people can read them than the database."

**Interviewer:** "And how do you show money to users?"

**You:** "I store whole paise and format only at the very end, with thousands separators and two decimals. Rounding earlier would lose small amounts in every step."

Small questions like these tell the interviewer whether you have worked on something that other people depend on.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Calculating with the result of `input()` | `int(input(...))` or `float(...)` |
| Forgetting the `f`: `"Hi {name}"` | `f"Hi {name}"` |
| Rounding in the middle of a calculation | Only when you print |
| `print` inside functions that should give a result | `return` the value, print outside |
| Printing passwords or keys while testing | Never. Logs are kept for a long time |

## Exercises

1. Print a multiplication table of 7 from 1 to 5 with aligned columns.
2. Given the text `"72 85 90"`, print the average with one decimal.
3. Print a progress bar of 20 characters for 65%.

<details><summary>Solution to exercise 1</summary>

```python
for i in range(1, 6):
    print(f"7 x {i} = {7 * i:>2}")
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
marks = [int(x) for x in "72 85 90".split()]
print(f"Average: {sum(marks) / len(marks):.1f}")
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
share = 0.65
filled = round(share * 20)
print(f"[{'#' * filled}{'.' * (20 - filled)}] {share:.0%}")
```

</details>

```questions
[B] What does input() return?
Always a string. Convert it with int() or float() if you need a number.
[B] What is an f-string?
A string with an f in front, in which expressions in curly brackets are replaced by their values. A format can follow after a colon, such as {x:.2f}.
[B] How do you print without a new line at the end?
Use print("text", end="").
[I] What is the difference between print and return?
print shows something to people. return hands a value back to the code that called the function, so it can be used further. A function that only prints cannot be reused in a calculation.
[I] Why use logging instead of print?
Log messages have levels, times and sources, can go to files or services, and can be switched on and off without changing code.
[I] What are str() and repr() for?
str gives a readable form for people, repr an exact form for programmers, often valid Python code. In an f-string, !r uses repr, which shows quotation marks and hidden characters.
[A] How do you read a very large input quickly?
Read from sys.stdin directly, for example line by line for constant memory, or all at once if it fits. Collect the output and write it once, because each print call is slow. For files, iterate over the file object, which reads in buffered blocks.
[A] What are stdin, stdout and stderr?
Three standard channels of a process. Normal output goes to stdout and messages about problems to stderr, so a user can send the data to a file or another program and still see the errors. A pipe connects one program's stdout to the next one's stdin.
```

```quiz
[
  {"q": "What does f\"{3.14159:.2f}\" give?", "options": ["3.14", "3.1", "3.142"], "answer": 0, "why": ".2f means two digits after the point."},
  {"q": "A user types 5. What is the type of input()'s result?", "options": ["int", "str", "float"], "answer": 1, "why": "input always returns text."},
  {"q": "print(*[1, 2, 3], sep=\"-\") shows...", "options": ["[1, 2, 3]", "1-2-3", "1 2 3"], "answer": 1, "why": "The star hands over three values, and sep joins them."}
]
```
