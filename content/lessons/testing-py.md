Automated tests check that your code does what you expect, every time you change it. A good test suite lets you refactor without fear and documents how the code should behave.

## The problem it solves

You change one line in the calculation of prices. Does everything else still work? You could start the program and click through it. You will do that today, but not at the fiftieth change. A **test** is a small program that checks another one, in a second, as often as you like.

**An analogy.** A climber secures himself every few metres. This costs time, and on a good day he never needs the hook. But because of the hooks, he dares to climb difficult places at all. The greatest gift of tests is not that they find mistakes, but that they allow you to *change* something without fear.

This has become even more important. If an AI writes code for you, tests are the quickest way to find out whether it does what you wanted.

## What to test

- **Normal cases:** typical inputs.
- **Edge cases:** empty input, one item, zero, negative numbers, very large values, duplicates.
- **Error cases:** invalid input should fail in the expected way.

A **unit test** checks one function in isolation; an **integration test** checks several parts working together. Write tests that are fast, independent of each other, and repeatable.

## unittest (built in)

```python
import unittest

def is_palindrome(s):
    clean = [c.lower() for c in s if c.isalnum()]
    return clean == clean[::-1]

class TestPalindrome(unittest.TestCase):
    def test_simple(self):
        self.assertTrue(is_palindrome("racecar"))

    def test_sentence(self):
        self.assertTrue(is_palindrome("A man, a plan, a canal: Panama"))

    def test_not_palindrome(self):
        self.assertFalse(is_palindrome("hello"))

    def test_empty(self):
        self.assertTrue(is_palindrome(""))

    def test_bad_type(self):
        with self.assertRaises(TypeError):
            is_palindrome(None)

unittest.main(argv=["ignored"], exit=False)   # in a real project: python -m unittest
```

## pytest (the most popular choice)

Install with `pip install pytest`. Tests are plain functions using `assert`; pytest finds files named `test_*.py` and prints helpful failure details.

```python
# file: test_calc.py
import pytest
from calc import divide

def test_divide():
    assert divide(10, 2) == 5

@pytest.mark.parametrize("a, b, expected", [(9, 3, 3), (1, 4, 0.25), (-6, 2, -3)])
def test_divide_many(a, b, expected):
    assert divide(a, b) == expected

def test_divide_by_zero():
    with pytest.raises(ZeroDivisionError):
        divide(1, 0)
```

```bash
pytest -q          # run all tests
pytest -k divide   # run tests whose name contains "divide"
```

## Mocking

Replace slow or external parts (network, time, randomness) with fakes, using `unittest.mock`:

```python
from unittest.mock import patch
import random

def roll():
    return random.randint(1, 6)

with patch("random.randint", return_value=6):
    print(roll())        # always 6 while patched
```

## A test needs nothing but assert

```python
def discount(total):
    """10 percent from 1000 on."""
    return total * 0.9 if total > 1000 else total

def test_discount():
    for total, want in [(500, 500), (2000, 1800), (1000, 900), (0, 0)]:
        got = discount(total)
        assert got == want, f"discount({total}) = {got}, want {want}"

try:
    test_discount()
    print("all fine")
except AssertionError as e:
    print("FAILED:", e)
```

```text
FAILED: discount(1000) = 1000, want 900
```

The comfortable values 500 and 2000 are correct. Only the border reveals that `>` should have been `>=`. So do not collect many values, but the *interesting* ones: the border, one before and one after it, zero, empty, negative.

Look at the message, too. It says what was called, what came out and what was expected. With **pytest**, you get this for free: it takes a plain `assert` apart and shows both sides.

## Arrange, act, assert

Every good test has three parts, and tests *one* thing. Its name says what is promised:

```python
class Cart:
    def __init__(self): self.items = {}
    def add(self, name, price): self.items[name] = price
    def remove(self, name): del self.items[name]
    def total(self): return sum(self.items.values())

def test_removed_items_do_not_count():
    cart = Cart()                      # arrange
    cart.add("tea", 20)
    cart.add("rice", 60)

    cart.remove("rice")                # act

    assert cart.total() == 20          # assert

test_removed_items_do_not_count()
print("ok")
```

```text
ok
```

When `test_removed_items_do_not_count` fails, you know what is broken before you have opened the file. With `test_cart_2`, you know nothing.

## Preparation once: fixtures

If ten tests need the same data, write a **fixture**. pytest sees the name of the argument, and hands in what the function returns. What stands after `yield` tidies up:

```python
# file: test_store.py
import pytest

@pytest.fixture
def store(tmp_path):                   # tmp_path: a fresh folder, made by pytest
    s = Store(tmp_path / "data.db")
    yield s
    s.close()

def test_starts_empty(store):
    assert store.count() == 0

def test_remembers(store):
    store.add("tea")
    assert store.count() == 1          # its own store, not the one from above
```

Every test gets a new store. Tests that share something influence each other, and then they fail depending on the order.

## Fakes: replace what is slow or random

Do not call a real payment service in a test. The easiest way is to hand in what is needed from outside. Then you do not need any magic:

```python
from datetime import datetime

def greeting(now=datetime.now):
    return "Good morning" if now().hour < 12 else "Hello"

print(greeting(lambda: datetime(2026, 1, 5, 9)), "|", greeting(lambda: datetime(2026, 1, 5, 15)))
```

```text
Good morning | Hello
```

For code that you cannot change, there is `unittest.mock.patch`. It has one rule that everybody gets wrong once: replace the name *where it is used*, not where it is defined. If `shop.py` contains `from mail import send`, you have to patch `shop.send`.

Do not overdo it. If a test replaces everything, it only tests the replacements. For the database, use a real one in a container, or SQLite in memory.

## Decimals and rules

```python
import math, random

print(0.1 + 0.2 == 0.3, math.isclose(0.1 + 0.2, 0.3))      # in pytest: pytest.approx(0.3)

def encode(s): return "".join(f"{ord(c):04x}" for c in s)
def decode(s): return "".join(chr(int(s[i:i + 4], 16)) for i in range(0, len(s), 4))

random.seed(0)
for _ in range(1000):
    text = "".join(chr(random.randrange(32, 60000)) for _ in range(random.randrange(8)))
    assert decode(encode(text)) == text, repr(text)
print("1000 random texts survived the round trip")
```

```text
False True
1000 random texts survived the round trip
```

The second half tests a *rule* instead of single examples: "encode and decode again gives the original". This is called property-based testing. The library `hypothesis` does it far better, and searches for the smallest example that breaks your rule.

## Real-world use: testing something that is never the same

The answer of a language model is different each time. How do you test that? In three layers:

1. **Your own code** around it, with a fake model. That is most of it, and it is completely normal testing.
2. **Rules** that must always hold: is it valid JSON? Is it shorter than 200 words? Does it name a source that exists?
3. **An evaluation** with a fixed collection of questions. Not "right or wrong", but "at least 90 percent".

```python
import json

def extract(model, text):
    raw = model(f"Return JSON with city and price: {text}")
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        return None
    return data if data.get("price", -1) >= 0 else None

good = lambda prompt: '{"city": "Pune", "price": 120}'
chatty = lambda prompt: "Sure! Here is your JSON: {...}"
negative = lambda prompt: '{"city": "Pune", "price": -5}'
print(extract(good, "x"), extract(chatty, "x"), extract(negative, "x"))
```

```text
{'city': 'Pune', 'price': 120} None None
```

Three fakes, no network, no costs, and you know how your program behaves when the model misbehaves. The part about evaluation goes on from here.

## Common mistakes

- Tests that depend on each other's order or shared state.
- Testing implementation details instead of behaviour, so every refactor breaks tests.
- Only testing the happy path.

## Exercises

1. Write tests for a `fizzbuzz(n)` function, including 0 and negative numbers.
2. Use `pytest.mark.parametrize` to test a `celsius_to_fahrenheit` function with five cases.
3. Mock `datetime` or `random` to test a function that depends on them.

<details><summary>Solution to exercise 1</summary>

```python
def fizzbuzz(n):
    if n < 1:
        raise ValueError("n must be at least 1")
    return "Fizz" * (n % 3 == 0) + "Buzz" * (n % 5 == 0) or str(n)

def test_fizzbuzz():
    for n, want in {1: "1", 3: "Fizz", 5: "Buzz", 15: "FizzBuzz", 7: "7"}.items():
        assert fizzbuzz(n) == want
    for bad in (0, -3):
        try:
            fizzbuzz(bad)
        except ValueError:
            continue
        raise AssertionError(f"{bad} was accepted")

test_fizzbuzz()
print("ok")
```

```text
ok
```

What should happen for 0? The exercise forces you to decide. This is an underestimated benefit of tests. In pytest, write `with pytest.raises(ValueError):`.

</details>

<details><summary>Solution to exercise 2</summary>

```python
# file: test_temperature.py
import pytest

def celsius_to_fahrenheit(c):
    return c * 9 / 5 + 32

@pytest.mark.parametrize("c, f", [(0, 32), (100, 212), (-40, -40), (37, 98.6), (36.6, 97.88)])
def test_celsius_to_fahrenheit(c, f):
    assert celsius_to_fahrenheit(c) == pytest.approx(f)
```

`pytest -v` lists five separate tests. If one fails, the others still run.

</details>

<details><summary>Solution to exercise 3</summary>

```python
import random
from unittest.mock import patch

def draw_winner(names):
    return random.choice(names)

with patch("random.choice", side_effect=lambda xs: xs[-1]):
    assert draw_winner(["Asha", "Ravi"]) == "Ravi"
print("ok, and afterwards the real one is back:", draw_winner(["Asha"]))
```

```text
ok, and afterwards the real one is back: Asha
```

</details>

```questions
[B] What does assert do?
It checks a condition and raises an `AssertionError` if it is false. pytest builds readable messages from it.
[B] How does pytest find tests?
It collects files named `test_*.py` or `*_test.py`, and in them functions that begin with `test`.
[I] What is a fixture?
A function that prepares something for tests, and tidies up afterwards. Tests ask for it by using its name as a parameter.
[I] What is the difference between a unit test and an integration test?
A unit test checks one small part alone and is fast. An integration test checks whether several parts work together, for example code and database.
[I] What is the rule for the target of patch?
Patch the name in the module that uses it, since an import with `from` creates a copy of the name there.
[I] What makes a test flaky, and what helps?
Real time, randomness, shared state, order and network. Hand in the clock, set a seed, use fresh data for each test and replace the network.
[I] What makes a good unit test?
It is fast, independent of other tests, repeatable (no reliance on time, network or random values unless controlled), tests one behaviour, and has a name and failure message that explain what broke.
[I] What is test-driven development (TDD)?
Writing a failing test first, then the simplest code that passes it, then refactoring: "red, green, refactor". It keeps code testable and its design driven by real use.
[A] What does 100 percent coverage prove?
That every line was executed, not that its result was checked. Changing the code on purpose and looking whether a test fails, called mutation testing, tells you more.
```

```quiz
[
  {"q": "Which assertion checks that an exception is raised in unittest?", "options": ["assertError", "assertRaises", "expectException"], "answer": 1, "why": "Use it as a context manager around the call."},
  {"q": "Which files does pytest collect by default?", "options": ["All .py files", "test_*.py and *_test.py", "Only tests.py"], "answer": 1, "why": "Naming conventions let pytest find tests."},
  {"q": "What does parametrize do?", "options": ["Runs one test with many sets of inputs", "Makes tests faster", "Skips a test"], "answer": 0, "why": "One test function covers a whole table of cases."}
]
```
