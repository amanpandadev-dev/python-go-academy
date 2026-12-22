This is the first step. By the end of this lesson you will have run a program, broken it on purpose, and repaired it. You do not need to install anything to begin, because every example on this page runs in your browser.

## What a program is

A computer is very fast and has no common sense at all. It does exactly what it is told, one instruction after another. A **program** is a list of such instructions, saved in a file.

**An analogy.** A program is a recipe for a cook who follows every line literally. If the recipe says "add salt" and does not say how much, a person would guess. This cook stops and complains. That can be annoying at first. But it also means that when something goes wrong, there is always a reason, and you can find it.

**Python** is the language in which we write the recipe. It was designed to be easy to read, and it is the main language of data science and artificial intelligence. The same language runs scripts of five lines and services with millions of users.

## Your first program

Press **Open in Code Lab** on the example below, and then **Run**.

```python
print("Hello, world!")
print("I am learning Python.")
```

```text
Hello, world!
I am learning Python.
```

Let us look at the parts of the first line:

- `print` is a **function**, a ready-made action with a name. This one shows something on the screen.
- The round brackets `( )` tell Python to *carry out* the action. What stands inside them is what the action works with.
- `"Hello, world!"` is **text**. Programmers call it a *string*. The quotation marks show where it begins and ends. They are not printed.

The two lines run from top to bottom. That is the most basic rule of programming: **one line after another, in order**, unless you say otherwise.

Now change something. Put your own name in the text and press Run again. Do this with every example in this course. Reading code teaches you a little. Changing it and seeing what happens teaches you a lot.

## Python as a calculator

`print` can also show the result of a calculation. Numbers have no quotation marks:

```python
print(7 + 5)
print("7 + 5")
print("The answer is", 7 + 5)
print(3 * 4, 10 - 2, 9 / 2)
```

```text
12
7 + 5
The answer is 12
12 8 4.5
```

Compare the first two lines. Without quotation marks, Python calculates. With them, it sees only characters and shows them as they are. This difference between a *number* and a *text that looks like a number* will come up again and again.

The third line gives `print` two things, separated by a comma. It shows both with a space between them.

## Mistakes are normal: read the message

Everybody makes mistakes, including people who have programmed for twenty years. The difference is that they read the error message. Here is a program with a mistake in it. We catch the error so that you can see its text:

```python
code = 'print("Hello"'                        # the closing bracket is missing
try:
    exec(code)
except SyntaxError as e:
    print("SyntaxError:", e.msg)

try:
    pritn("Hello")                            # the name is misspelled
except NameError as e:
    print("NameError:", e)
```

```text
SyntaxError: '(' was never closed
NameError: name 'pritn' is not defined
```

An error message has two useful parts: the **kind** of error and an **explanation**. Python also tells you the line number. You will meet these three first:

| Message | What it usually means |
| --- | --- |
| `SyntaxError` | The line is not valid Python: a missing bracket, quotation mark or colon |
| `NameError` | You used a name that Python does not know, often a typing mistake |
| `IndentationError` | The spaces at the start of a line are wrong |

Read the **last** line of a message first. It says what happened. Then look at the line number. If that line looks fine, look at the line *before* it, because a missing bracket is often noticed one line later.

## Comments: notes for people

Everything after a `#` is ignored by Python. Use it to explain *why* you do something:

```python
# Prices include 18 percent tax, because the shop shows final prices.
price = 100 * 1.18
print(price)          # a comment can also follow code
# print("this line is switched off")
```

```text
118.0
```

A comment such as `# adds 1 to x` beside `x = x + 1` is useless, since the code already says it. Write down what the code *cannot* say: a reason, a rule, a warning.

Putting `#` in front of a line is also a quick way to switch it off while you are testing.

## A slightly larger program

This program uses things that you will learn in the next lessons. Do not worry about the details. Try to guess what each line does before you read the explanation.

```python
name = "Asha"
hours_per_day = 2
days = 30

total = hours_per_day * days
print(name, "will practise for", total, "hours.")

if total >= 50:
    print("That is enough to learn the basics well.")
else:
    print("Try to add a few more minutes each day.")
```

```text
Asha will practise for 60 hours.
That is enough to learn the basics well.
```

The first three lines give names to values. The next one calculates with them. Then the program **decides**: if the total is at least 50, it prints one sentence, and if not, another. Notice the spaces at the start of some lines. In Python they have a meaning. They show which lines belong to the `if`. Many other languages use curly brackets for this.

Now change `hours_per_day` to 1 and run it again. The other sentence appears. Congratulations, you have just tested a program.

## Installing Python on your own computer

You can finish the whole beginner part in the browser. Later you will want Python on your own machine.

1. Go to **python.org/downloads** and install the latest version. On Windows, tick **Add python.exe to PATH** in the first window. This is the step that people forget most often.
2. Open a terminal (on Windows: PowerShell) and type `python --version`. On a Mac or Linux it is `python3 --version`. You should see a number that starts with 3.
3. Install a code editor. **VS Code** is free and popular. Add its Python extension.
4. Make a folder, create a file `hello.py` with a `print` line in it, and run it:

```bash
python hello.py          # on Mac and Linux: python3 hello.py
```

If you type only `python`, you get the **interactive shell**. It shows `>>>`, waits for a line and shows the result at once. It is perfect for trying something small. Leave it with `exit()`.

### One environment per project

Different projects need different versions of libraries. So professionals create a separate **virtual environment** for each one. It is a folder that holds the libraries of this project only:

```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install requests               # installs a library, only in this environment
```

You do not need this today. Remember that it exists. When you reach the AI lessons, you will do it for each project.

## What happens when you press Run

Python reads your file and first checks whether the whole text is valid. That is why a syntax error in the last line stops the program before the first line has run. Then it translates the text into simple internal steps called *bytecode*, and a program called the **interpreter** carries them out one at a time. In C or Go, a compiler translates the whole program into machine code before you can start it. That makes those programs faster. Python saves you the waiting and lets you try things quickly, and heavy calculations are done by libraries written in C.

On this website, the interpreter itself runs inside your browser. Nothing you write is sent to a server.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Forgetting quotation marks: `print(Hello)` | Text needs them: `print("Hello")` |
| `Print("Hi")` with a capital letter | Python distinguishes capital and small letters: `print` |
| Spaces at the start of a line for no reason | Begin at the left edge unless the line belongs to an `if` or similar |
| Curly quotation marks copied from a document: “Hi” | Type the straight ones: `"Hi"` |
| Naming your file `random.py` or `math.py` | It hides Python's own library with that name. Choose another |

## Exercises

1. Print your name, your city and your goal on three lines.
2. A bus ticket costs 450 rupees. Print the cost for 4 people with a sentence around it.
3. This line has three mistakes: `Print('Good morning`. Find them.

<details><summary>Solution to exercise 1</summary>

```python
print("Ravi")
print("Cuttack")
print("I want to become an AI engineer.")
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
print("Four tickets cost", 450 * 4, "rupees.")
```

Let Python calculate. If you type 1800 yourself, you must change it by hand when the price changes.
</details>

<details><summary>Solution to exercise 3</summary>

`Print` must be written with a small p. The closing quotation mark is missing, and so is the closing bracket. The correct line is `print('Good morning')`. The single quotation marks are not a mistake: they are allowed, as long as both ends use the same kind.
</details>

```questions
[B] What is Python, and what is it used for?
A general-purpose language that is easy to read. It is used for data analysis, machine learning, web services, automation and scripts.
[B] What is the difference between an interpreter and a compiler?
An interpreter carries out the program step by step while it runs. A compiler translates the whole program into machine code first. Python's usual version compiles to bytecode, which the interpreter then runs.
[B] What does indentation do in Python?
It shows which lines belong together, such as the lines inside an if or a function. Wrong indentation is an error and not only bad style.
[I] What is a virtual environment, and why use one?
A separate folder with its own Python packages for one project. It prevents projects from breaking each other through different library versions, and it lets you list exactly what a project needs.
[I] Why is Python slower than C or Go, and why is it still used for AI?
The interpreter does extra work for each step and checks types while the program runs. In AI the heavy calculations run in libraries written in C, C++ or CUDA, so Python only directs the work.
[I] What does if __name__ == "__main__" do?
The code below it runs only when the file is started directly and not when another file imports it. So one file can serve as both a program and a library.
[A] What is the GIL?
The global interpreter lock allows only one thread at a time to run Python bytecode in the standard build. Threads still help while waiting for a network or disk. For parallel calculation you use processes or libraries that release the lock. Newer versions also offer a build without it.
[A] What happens between typing python app.py and the first line of output?
Python starts, sets up its paths and built-ins, reads the file, parses it into a syntax tree, compiles that to bytecode, and runs the bytecode from top to bottom. Imported modules are compiled as well and stored in __pycache__, so later starts are faster.
```

```quiz
[
  {"q": "What does print(\"2 + 3\") show?", "options": ["5", "2 + 3", "An error"], "answer": 1, "why": "The quotation marks make it text, so nothing is calculated."},
  {"q": "You see: NameError: name 'pritn' is not defined. What should you do?", "options": ["Reinstall Python", "Correct the spelling of print", "Add quotation marks"], "answer": 1, "why": "Python does not know a function with that name."},
  {"q": "What does Python do with text after a #?", "options": ["Prints it", "Ignores it", "Checks its spelling"], "answer": 1, "why": "It is a comment for people."}
]
```
