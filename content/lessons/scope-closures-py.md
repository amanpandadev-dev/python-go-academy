Where does a name exist, and for how long? Can a function remember something after it has finished? This lesson answers both questions. It is the bridge from writing simple functions to understanding decorators, callbacks and the frameworks you will use later.

## The problem it solves

Large programs have thousands of names. If every `i` and `total` were visible everywhere, functions would destroy each other's values all the time. So each function gets a private area. That raises a new question: how does a function reach something that lies outside?

**An analogy.** Think of rooms in a house. What lies on your own desk, you find at once. If it is not there, you look in the living room, then in the storage room that the whole house shares. From your room you can *see* what is in the living room. But visitors in the living room cannot see your desk.

## Local names

Names that are created inside a function exist only there, and only while it runs:

```python
def cook():
    secret = "cumin"
    return f"curry with {secret}"

print(cook())
try:
    print(secret)
except NameError as e:
    print("NameError:", e)
```

```text
curry with cumin
NameError: name 'secret' is not defined
```

Each call gets a fresh set of local names. Two functions can both use `total` without disturbing each other. That is a great relief: when you write a function, you do not have to know any names in the rest of the program.

## The LEGB rule

When Python meets a name, it looks in four places, in this order:

1. **L**ocal: inside the current function
2. **E**nclosing: in the functions around it
3. **G**lobal: at the top level of the file
4. **B**uilt-in: Python's own names, such as `print` and `len`

```python
colour = "global blue"

def outer():
    colour = "enclosing green"
    def inner():
        colour = "local red"
        return colour
    def inner_without():
        return colour                         # not found here, so look one level out
    return inner(), inner_without()

print(outer(), colour, len("abc"))
```

```text
('local red', 'enclosing green') global blue 3
```

The first match wins, and the search stops. This also explains why naming a variable `list` causes trouble: your global name is found before the built-in one.

Unlike in C, Java or Go, `if` and `for` do **not** create their own area. A name that is created inside a loop is still there after it:

```python
for i in range(3):
    last = i * 10
print(i, last)
```

```text
2 20
```

## Reading is allowed, writing is not

A function may *read* outer names freely. But as soon as it *assigns* a name anywhere in its body, that name is local for the **whole** function:

```python
count = 0

def broken():
    print(count)                              # local, because of the next line, and empty so far
    count = count + 1

try:
    broken()
except UnboundLocalError as e:
    print("UnboundLocalError:", e)

def works(count):                             # better: take it in, give it back
    return count + 1

count = works(count)
print(count)
```

```text
UnboundLocalError: cannot access local variable 'count' where it is not associated with a value
1
```

This surprises nearly everybody. Python decides when it reads the *definition* which names are local. The line `count = ...` made it local, so the `print` above it finds nothing.

There is a word `global` that allows writing to a global name. Try to avoid it. A function that changes global values gives different results depending on what ran before. Such a program is hard to test and impossible to run in parallel. Pass values in and return values out.

## Functions are values

In Python a function is an object like a number or a list. You can store it, put it in a dictionary, pass it to another function, and return it:

```python
def add(a, b):
    return a + b

def multiply(a, b):
    return a * b

operations = {"+": add, "*": multiply, "max": max}
print(operations["*"](6, 7), operations["max"](3, 9))

words = ["banana", "fig", "cherry"]
print(sorted(words, key=len))                 # we pass len itself, without brackets
print(sorted(words, key=lambda w: w[-1]))     # a small function without a name
```

```text
42 9
['fig', 'banana', 'cherry']
['banana', 'fig', 'cherry']
```

`key=len` hands over the function. `key=len()` would call it at once, which is an error. The dictionary replaces a long `if` chain.

A `lambda` is a function in one line, for places where it is used only once. If it needs a name or more than one step, write a `def`.

## A function that remembers: closures

Here comes the interesting part. An inner function can keep using names from the outer one **even after the outer one has finished**:

```python
def make_multiplier(factor):
    def multiply(x):
        return x * factor                     # factor comes from outside
    return multiply                           # return the function itself, without calling it

double = make_multiplier(2)
triple = make_multiplier(3)
print(double(10), triple(10))
print(double.__closure__[0].cell_contents)    # the remembered value
```

```text
20 30
2
```

`make_multiplier(2)` has ended. Normally its names would be gone. But `multiply` still needs `factor`, so Python keeps it. A function together with its remembered names is called a **closure**. Think of a backpack: when the inner function leaves the house, it takes along what it needs.

Each call of `make_multiplier` packs a new backpack. That is why `double` and `triple` do not disturb each other.

### Changing what is remembered

To *change* a remembered name, declare it with `nonlocal`:

```python
def make_counter():
    count = 0
    def step():
        nonlocal count                        # without this line: UnboundLocalError
        count += 1
        return count
    return step

visits, clicks = make_counter(), make_counter()
print(visits(), visits(), visits(), clicks())
```

```text
1 2 3 1
```

This is a small object with a private state, without a class. If you need more than one or two actions on the state, a class is clearer.

## What closures are good for

**Configuration.** Set something once and use it many times:

```python
def make_prompt(role, max_words):
    def build(question):
        return f"You are {role}. Answer in at most {max_words} words.\nQuestion: {question}"
    return build

teacher = make_prompt("a patient teacher", 50)
print(teacher("What is a loop?"))
```

```text
You are a patient teacher. Answer in at most 50 words.
Question: What is a loop?
```

**Remembering results.** This is the core of a cache:

```python
def remember(f):
    results = {}
    def wrapper(x):
        if x not in results:
            print("  calculating", x)
            results[x] = f(x)
        return results[x]
    return wrapper

@remember                                     # the same as: slow_square = remember(slow_square)
def slow_square(x):
    return x * x

print(slow_square(12))
print(slow_square(12))
```

```text
  calculating 12
144
144
```

A function that takes a function and returns an improved one is a **decorator**. The `@` line is only a short way of writing it. You have now seen everything that decorators consist of: functions as values, and closures. `@tool` in LangChain, `@app.get` in FastAPI and `@observe` in Langfuse work in this way.

## The loop trap

This example appears in many interviews:

```python
functions = []
for n in range(3):
    functions.append(lambda: n)
print([f() for f in functions])               # not 0, 1, 2

functions = []
for n in range(3):
    functions.append(lambda n=n: n)           # keeps the current value as a default
print([f() for f in functions])
```

```text
[2, 2, 2]
[0, 1, 2]
```

A closure remembers the **name**, not the value it had at that moment. All three functions share one `n`, and after the loop it is 2. A default value is worked out when the function is *created*, so it catches the current number. `functools.partial(f, n)` does the same more clearly.

## Tools from the standard library

```python
from functools import lru_cache, partial, reduce

int_from_binary = partial(int, base=2)        # fill in one argument now
print(int_from_binary("1010"))

@lru_cache(maxsize=1000)
def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)

print(fib(80), fib.cache_info().hits > 0)
print(list(map(str.upper, ["a", "b"])), list(filter(None, [0, 1, "", "x"])))
print(reduce(lambda a, b: a * b, [1, 2, 3, 4]))
```

```text
10
23416728348467685 True
['A', 'B'] [1, 'x']
24
```

Prefer a comprehension to `map` and `filter` when you would need a lambda. `[x * 2 for x in xs]` is easier to read than `list(map(lambda x: x * 2, xs))`.

A practical test for your own code: copy a function into an empty file. Does it still work if you pass in its arguments? If it needs names that are not there, it depends on its surroundings, and you have found something that should probably become a parameter.

## In the interview: how it sounds

**Interviewer:** "What is a closure?"

**You:** "An inner function that remembers names from the function around it, also after that function has returned. For example, `make_multiplier(2)` returns a function that still knows the 2."

**Interviewer:** "What is it good for?"

**You:** "For setting something up once, such as a limit or a connection, and getting back a simple function. Decorators are built on it too. If there is more state or several operations, I would use a class."

A short definition, an example, a use, and a limit. This form works for nearly every "what is" question.

## A real use

In a web service, a function `rate_limiter(limit=5)` returns another function that decides for each user whether a request is allowed. The configuration sits in the closure. In machine learning, a *learning rate schedule* is often a closure: you pass the number of warm-up steps once, and you get back a function that the training loop calls with the current step. And whenever you give a framework a callback, such as "call this when a new token arrives", the callback usually remembers something from its surroundings.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Assigning an outer name inside a function | Pass it in and return it |
| Using `global` for convenience | Parameters, or a class |
| Calling a function instead of passing it: `key=len()` | `key=len` |
| Closures in a loop that all see the last value | `lambda n=n: ...` or `partial` |
| Long lambdas | A `def` with a name |

## Exercises

1. Write `make_power(n)` that returns a function computing xⁿ.
2. Write a counter that starts at a given number and moves in given steps.
3. What does this print? `x = 1`, then a function `f` that does `x = 2` and prints `x`, then call `f()` and print `x`.

<details><summary>Solution to exercise 1</summary>

```python
def make_power(n):
    return lambda x: x ** n

square, cube = make_power(2), make_power(3)
print(square(5), cube(2))
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
def make_counter(start=0, step=1):
    current = start - step
    def advance():
        nonlocal current
        current += step
        return current
    return advance

c = make_counter(10, 5)
print(c(), c(), c())
```

</details>

<details><summary>Solution to exercise 3</summary>

It prints 2 and then 1. The assignment inside `f` creates a new local name `x`. The global one is not touched.
</details>

```questions
[B] What is scope?
The part of a program in which a name can be used. Names created in a function are local to it.
[B] What does LEGB stand for?
Local, enclosing, global, built-in. This is the order in which Python looks for a name.
[B] What is a lambda?
A small function without a name that consists of one expression, such as lambda x: x * 2.
[I] What is a closure?
A function that keeps access to names of the function around it, even after that one has returned.
[I] What is the difference between global and nonlocal?
Both allow assignment to an outer name. global means a name at the top level of the file. nonlocal means a name in the nearest enclosing function.
[I] Why do lambdas created in a loop all return the last value?
They remember the variable and not its value. When they are called, the loop has finished. Bind the current value as a default argument.
[A] How does Python know that a name is local before the function runs?
The compiler looks at the whole body. If the name is assigned anywhere, without global or nonlocal, it is treated as local everywhere in the function. Reading it before the assignment raises UnboundLocalError.
[A] When can a closure cause a memory leak?
As long as the inner function is alive, everything it refers to stays alive, for example a large data frame captured by a callback in a long-lived registry. Capture only what you need, remove callbacks, or use weak references.
```

```quiz
[
  {"q": "A function assigns total = 0, and there is also a global total. What happens to the global one?", "options": ["It becomes 0", "Nothing", "An error"], "answer": 1, "why": "The function creates its own local name."},
  {"q": "What do you pass to sorted to sort by length?", "options": ["key=len()", "key=len", "key=\"len\""], "answer": 1, "why": "You hand over the function itself."},
  {"q": "What does a closure remember?", "options": ["A copy of all global values", "The names it uses from the enclosing function", "Its last result"], "answer": 1, "why": "Python keeps exactly those names alive."}
]
```
