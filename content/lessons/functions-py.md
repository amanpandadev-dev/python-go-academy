A function is a piece of code with a name. You write it once and use it as often as you like. Functions are the most important tool for keeping a program understandable, and the ones you write well will save you work for years.

## The problem it solves

You calculate a price with tax in three places. Then the tax rule changes. You correct two of them and forget the third. Every programmer has done this. The cure is a rule called **DRY**: *don't repeat yourself*. Put the calculation in one place and give it a name.

**An analogy.** A function is like a coffee machine. You put something in (water, beans, the size of the cup), you press a button, and coffee comes out. You do not have to know what happens inside. And if the machine is repaired, you use it exactly as before.

## Define it, then call it

```python
def price_with_tax(price):
    tax = price * 0.18
    return price + tax

print(price_with_tax(100))
bill = price_with_tax(250) + price_with_tax(50)
print(bill)
```

```text
118.0
354.0
```

- `def` starts the definition, followed by the name, the **parameters** in brackets and a colon.
- The indented lines are the body. **They do not run yet.** Python only remembers them.
- `price_with_tax(100)` is a **call**. Now `price` refers to 100 and the body runs.
- `return` ends the function and hands back a value. The call is replaced by that value, so you can calculate with it.

A *parameter* is the name in the definition (`price`), and an *argument* is the value in the call (`100`). In daily speech people mix the two words, but interviewers sometimes ask.

## return is not print

This is the most important difference in this lesson:

```python
def add_print(a, b):
    print(a + b)                              # shows it, but gives nothing back

def add_return(a, b):
    return a + b

x = add_print(2, 3)
y = add_return(2, 3)
print("x is", x)
print("y is", y, "and twice that is", y * 2)
```

```text
5
x is None
y is 5 and twice that is 10
```

`add_print` shows 5 on the screen, and then the number is lost. A function without `return` gives back `None`. As a rule, functions calculate and **return**, and only the outermost part of the program prints. Then you can use the same function in a script, a website or a test.

`return` also ends the function immediately. Everything below it in that path is not carried out. This is how guard clauses work.

## Several results

```python
def statistics(numbers):
    """Return the smallest, the largest and the average."""
    return min(numbers), max(numbers), sum(numbers) / len(numbers)

low, high, average = statistics([4, 8, 15])
print(low, high, average)
print(statistics([1, 2]))                     # in fact it is one tuple
```

```text
4 15 9.0
(1, 2, 1.5)
```

If there are more than three results, return a dictionary or a small class, so that nobody has to remember the order.

The text in three quotation marks is a **docstring**. It explains what the function does. Your editor shows it, `help(statistics)` prints it, and AI frameworks use it to tell a model what a tool is for.

## Default values and named arguments

```python
def greet(name, greeting="Hello", excited=False):
    text = f"{greeting}, {name}"
    return text + "!" if excited else text + "."

print(greet("Asha"))
print(greet("Asha", "Namaste"))
print(greet("Asha", excited=True))            # skip one by using names
print(greet(greeting="Hi", name="Ravi"))      # with names, any order works
```

```text
Hello, Asha.
Namaste, Asha.
Hello, Asha!
Hi, Ravi.
```

Parameters with default values are optional. Named arguments make calls readable: compare `resize(image, 800, 600, True)` with `resize(image, width=800, height=600, keep_ratio=True)`.

You can force the use of names with a star. Everything after it must be named. This is a good idea for yes-or-no options:

```python
def delete(path, *, permanently=False):
    return f"{path} {'deleted' if permanently else 'moved to the bin'}"

print(delete("a.txt", permanently=True))
try:
    delete("a.txt", True)                     # what would True mean here? Not allowed
except TypeError as e:
    print("TypeError:", e)
```

```text
a.txt deleted
TypeError: delete() takes 1 positional argument but 2 were given
```

### The default value trap

Default values are created **once**, when the function is defined, and not at each call. With a list this has strange effects:

```python
def add_wrong(item, basket=[]):
    basket.append(item)
    return basket

print(add_wrong("tea"), add_wrong("milk"))    # both calls share one list!

def add_right(item, basket=None):
    if basket is None:
        basket = []                           # a new list for each call
    basket.append(item)
    return basket

print(add_right("tea"), add_right("milk"))
```

```text
['tea', 'milk'] ['tea', 'milk']
['tea'] ['milk']
```

This is one of the most popular Python interview questions. Remember: **never use a list, dictionary or set as a default value.** Use `None`.

## Any number of arguments

```python
def average(*numbers):                        # collects them in a tuple
    return sum(numbers) / len(numbers) if numbers else 0

def tag(name, **attributes):                  # collects named ones in a dictionary
    parts = "".join(f' {k}="{v}"' for k, v in attributes.items())
    return f"<{name}{parts}>"

print(average(4, 8), average(1, 2, 3, 4), average())
print(tag("img", src="cat.png", width=200))

numbers, options = [3, 4, 5], {"src": "dog.png"}
print(average(*numbers), tag("img", **options))        # the other way round: unpack in a call
```

```text
6.0 2.5 0
<img src="cat.png" width="200">
4.0 <img src="dog.png">
```

In a **definition**, `*` and `**` collect. In a **call**, they unpack. You will often see `*args, **kwargs` in library code. It means "accept anything and pass it on".

## What happens to the things you pass in?

The parameter becomes another name for **the same object**. There is no copy. So what you do inside decides what is visible outside:

```python
def change(numbers, n):
    numbers.append(99)                        # changes the shared list
    n = n + 1                                 # only moves the local name
    numbers = ["new"]                         # also only moves the local name

data, count = [1, 2], 10
change(data, count)
print(data, count)

def with_item(numbers, item):                 # safer: returns something new
    return numbers + [item]

print(with_item(data, 7), data)
```

```text
[1, 2, 99] 10
[1, 2, 99, 7] [1, 2, 99]
```

Functions that quietly change what you give them cause bugs that are hard to find. So either *return* a new value or *change* the object and return nothing, as `list.sort` does. Do not do both.

A function that depends only on its inputs and changes nothing outside is called a **pure function**. It is easy to test, easy to reuse, and safe to run in parallel. Write as many of these as you can.

## Type hints

```python
def split_bill(total: float, people: int = 2) -> float:
    """Return each person's share, rounded to two decimals."""
    if people < 1:
        raise ValueError("people must be at least 1")
    return round(total / people, 2)

print(split_bill(1000, 3), split_bill.__annotations__["return"].__name__)
```

```text
333.33 float
```

`total: float` and `-> float` tell the reader and the editor what goes in and what comes out. Python does not check them. But pydantic, FastAPI and LangChain *do* read them. In those libraries, your type hints become input checks and tool descriptions. So get used to writing them.

## Functions that call themselves

A function may call itself. This is **recursion**. It needs a simplest case that stops:

```python
def countdown(n):
    if n == 0:                                # the simplest case
        return "go!"
    return f"{n} " + countdown(n - 1)         # a smaller version of the same problem

print(countdown(5))
```

```text
5 4 3 2 1 go!
```

Without the first two lines, it would go on until Python stops it at about 1,000 levels. Recursion has its own lesson in the algorithms part.

## How to cut a program into functions

A good function does **one** thing, and its name says which. If you need the word "and" to describe it, it is probably two. Look at this small program. The main part reads like a summary:

```python
def parse(line):
    name, *marks = line.split(",")
    return name, [int(m) for m in marks]

def grade(marks):
    average = sum(marks) / len(marks)
    return "pass" if average >= 50 else "fail"

def report(text):
    return {name: grade(marks) for name, marks in map(parse, text.splitlines())}

print(report("Asha,80,90\nRavi,30,45"))
```

```text
{'Asha': 'pass', 'Ravi': 'fail'}
```

Each part can be tested alone. If the file format changes, you change `parse`, and nothing else is affected.

Practical signs that a function should be split: it is longer than your screen, it has more than four or five parameters, or it contains comments such as "step 2: ...". Every such comment is the name of a function that is missing.

## A real use

In an AI project, you will write functions such as `load_documents(path)`, `split(text, size)`, `search(question, k)` and `build_prompt(question, chunks)`. Each has clear inputs and outputs. When the answers are bad, you can call `search` alone and see whether the right text is found. When a better search method appears, you replace one function. Teams that write everything in one long notebook cell cannot do any of this, and they usually find out in the week before the deadline.

## In the interview: how it sounds

**Interviewer:** "What is wrong with `def add(item, basket=[])`?"

**You:** "The empty list is created once, when Python reads the definition. All calls that do not pass a basket share it, so items from earlier calls are still in it. I would write `basket=None` and create a new list inside."

**Interviewer:** "Is it ever useful?"

**You:** "Some people use it as a simple cache. But that hides the state, so I would choose `functools.lru_cache`, which says what it does."

**Interviewer:** "And how do you decide whether a function is too long?"

**You:** "I try to describe it in one sentence without the word 'and'. If I cannot, I look for the parts and name them. Another sign is a test that needs a lot of preparation, because then the function probably does several things at once."

The first answer shows knowledge, and the last one shows judgement. Interviewers look for both.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| `print` instead of `return` | Return the value and print outside |
| Forgetting the brackets: `f` instead of `f()` | Without them, you refer to the function itself |
| `def f(x, items=[])` | `items=None`, then create the list |
| Changing an argument by surprise | Return a new object |
| Doing too much in one function | Split at every "and" |

## Exercises

1. Write `is_palindrome(text)` that ignores spaces and capital letters.
2. Write `clamp(x, low, high)` that keeps a value within limits.
3. Write `apply_twice(f, x)` that applies a function two times.

<details><summary>Solution to exercise 1</summary>

```python
def is_palindrome(text):
    clean = "".join(ch.lower() for ch in text if ch.isalnum())
    return clean == clean[::-1]

print(is_palindrome("Never odd or even"), is_palindrome("Python"))
```

Return the comparison itself. `if ...: return True else: return False` says the same with four times as much code.
</details>

<details><summary>Solution to exercise 2</summary>

```python
def clamp(x, low, high):
    return max(low, min(x, high))

print(clamp(15, 0, 10), clamp(-3, 0, 10), clamp(7, 0, 10))
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
def apply_twice(f, x):
    return f(f(x))

print(apply_twice(lambda n: n * 3, 2), apply_twice(str.upper, "hi"))
```

A function is a value like any other, so you can pass it on. The next lesson builds on this.
</details>

```questions
[B] What is the difference between a parameter and an argument?
A parameter is the name in the function's definition. An argument is the value that you pass in the call.
[B] What does a function return if it has no return statement?
None.
[B] What is a docstring?
A text at the beginning of a function that describes it. Tools, editors and help() read it.
[I] Why is a list as a default value dangerous?
The default is created once, at definition, and is shared by all calls that do not pass their own. Use None and create the list inside.
[I] What do *args and **kwargs do?
They collect any number of positional arguments into a tuple and of named arguments into a dictionary. In a call, the stars unpack a sequence or a dictionary.
[I] Does Python pass arguments by value or by reference?
Neither in the classic sense. The parameter becomes a new name for the same object. Changes to a mutable object are visible outside, but giving the parameter a new value is not.
[A] What is a pure function, and why does it matter?
Its result depends only on its inputs, and it changes nothing outside. It can be tested without preparation, cached, and run in parallel. Keep input and output at the edges of a program and pure logic in the middle.
[A] What are positional-only and keyword-only parameters?
Parameters before a / can only be passed by position, and those after a * only by name. The first lets a library rename parameters later, and the second forces readable calls and prevents mix-ups of options.
```

```quiz
[
  {"q": "def f(x): x * 2. What does f(4) return?", "options": ["8", "None", "An error"], "answer": 1, "why": "There is no return, so the result is lost."},
  {"q": "def f(a, b=2, *, c=3). Which call is wrong?", "options": ["f(1)", "f(1, 5, c=4)", "f(1, 5, 4)"], "answer": 2, "why": "c must be passed by name, because it follows the star."},
  {"q": "What is the best description of a good function?", "options": ["It does everything in one place", "It does one thing, and its name says which", "It has no parameters"], "answer": 1, "why": "Then it is easy to test and to reuse."}
]
```
