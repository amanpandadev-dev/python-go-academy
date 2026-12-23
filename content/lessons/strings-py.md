Strings hold text. Strings are **immutable**: you never change a string in place, you build a new one.

## The problem it solves

Names, messages, web pages, log files, prompts for a language model: most data in the world is text. In Python, a **string** holds it. You will cut it, clean it, search in it and join it, every single day. Whoever masters ten string methods needs far fewer loops than somebody who does everything by hand.

**An analogy.** A string is like a printed page. You can read it, copy a part of it, or print a new page. You cannot erase a letter on the paper. So `name.upper()` does not change `name`. It gives you a *new* page, and if you do not keep it, it falls into the bin.

## Indexing and slicing

A Python string is a sequence of Unicode characters. Index from 0, or from the end with negative numbers. A slice `[start:end:step]` includes `start` and stops before `end`.

```python
s = "Python"
print(s[0], s[-1])        # P n: negative indexes count from the end
print(s[0:3], s[2:])      # Pyt thon: start is included, end is excluded
print(s[::-1])            # nohtyP: a step of -1 reverses
print(len(s))
```

## Unicode just works

`len` counts characters, whatever the language. Encoding to bytes is only needed for files and networks.

```python
s = "naïve ₹5"
print(len(s))                 # 8: Python counts characters
print(s[2])                   # ï
print(len(s.encode("utf-8"))) # 11 bytes when encoded
```

## Common methods

| Task | Code |
| --- | --- |
| Upper / lower / title case | `s.upper()`, `s.lower()`, `s.title()` |
| Trim spaces | `s.strip()`, `s.lstrip()`, `s.rstrip()` |
| Contains | `"ab" in s` |
| Starts / ends with | `s.startswith("a")`, `s.endswith(".py")` |
| Find position | `s.find("a")` (-1 if missing), `s.index("a")` (raises) |
| Replace | `s.replace("a", "b")` |
| Split / join | `s.split(",")`, `s.split()`, `"-".join(parts)` |
| Count | `s.count("a")` |
| Check kind | `s.isdigit()`, `s.isalpha()`, `s.isalnum()`, `s.isspace()` |

```python
line = "  apple, mango ,kiwi "
parts = [p.strip() for p in line.split(",")]
print(parts)
print(" | ".join(parts).upper())
print("mango" in parts, line.count("a"))
```

## Building strings efficiently

`s += x` in a loop copies the whole string each time: O(n²) for n pieces. Collect pieces in a list and join once.

```python
parts = []
for i in range(5):
    parts.append(str(i))
result = ",".join(parts)          # O(n)
print(result)
```

## Changing one character

```python
s = "cat"
s = "b" + s[1:]           # build a new string: bat
chars = list("cat")
chars[0] = "h"
print(s, "".join(chars))  # bat hat
```

## Classic string problems

```python
def is_palindrome(s):
    clean = [c.lower() for c in s if c.isalnum()]
    return clean == clean[::-1]

def is_anagram(a, b):
    return sorted(a) == sorted(b)

print(is_palindrome("A man, a plan, a canal: Panama"), is_anagram("listen", "silent"))
```

## Cost of string operations

| Operation | Cost |
| --- | --- |
| Length, index one character | O(1) |
| Slice of length k | O(k) (makes a copy) |
| `in`, find, replace, split | O(n) |
| Concatenate in a loop | O(n²) total; `"".join` is O(n) |

## The result has to be kept

This is the mistake that every beginner makes once:

```python
name = "  asha rao "
name.strip()
name.title()
print(repr(name))          # nothing has happened

name = name.strip().title()
print(repr(name))
```

```text
'  asha rao '
'Asha Rao'
```

`repr` shows the quotes, and so the spaces too. When a comparison "should work" and does not, print both sides with `repr`. In nine of ten cases, there is an invisible space or a line break at the end.

You can write several methods in a row. Read them from the left to the right: first remove the spaces, then make the first letters large.

## Cutting text without counting

Searching for a position and cutting with numbers is tedious and easily goes wrong. These methods do it for you:

```python
key, _, value = "name = Asha Rao".partition("=")
print([key.strip(), value.strip()])

print("photo.old.jpg".rsplit(".", 1))       # only the last dot
print("report.txt".removesuffix(".txt"), "v1.2".removeprefix("v"))
print("a,b,,c".split(","), "  a  b ".split())
print("xxhixx".strip("x"), "banana.na".rstrip(".na"))
```

```text
['name', 'Asha Rao']
['photo.old', 'jpg']
report 1.2
['a', 'b', '', 'c'] ['a', 'b']
hi b
```

Two traps are in here. `split(",")` keeps empty parts, while `split()` without an argument divides at any amount of space and drops them. And `rstrip(".na")` does not remove the *ending* `.na`, but all the characters `.`, `n` and `a` from the end, which leaves only `b`. For a fixed ending, use `removesuffix`.

## f-strings: more than filling in

After a colon, you say how a value should look:

```python
items = [("Tea", 20, 3), ("Masala dosa", 85.5, 1)]
for name, price, n in items:
    print(f"{name:<14}{n:>3}{price * n:>10.2f}")

share = 0.1234
big = 1234567
print(f"{share:.1%} | {big:,} | {7:03} | {255:x}")
print(f"{share=}")                 # name and value, ideal when you search for a mistake
```

```text
Tea             3     60.00
Masala dosa     1     85.50
12.3% | 1,234,567 | 007 | ff
share=0.1234
```

`<` means left, `>` right, the number is the width, and `.2f` means two places after the point.

## What is a character?

```python
for text in ["tea", "né", "नमस्ते", "👍🏽"]:
    print(text, len(text), len(text.encode("utf-8")))

a, b = "é", "e\u0301"              # one character, or e plus an accent
print(a, b, a == b)

import unicodedata
print(unicodedata.normalize("NFC", b) == a)
```

```text
tea 3 3
né 2 3
नमस्ते 6 18
👍🏽 2 8
é é False
True
```

`len` counts Unicode characters, not bytes, and sometimes also not what you see. The same `é` can be stored in two ways. If you compare names from different sources, normalise them first, and use `casefold()` instead of `lower()`: it also handles special letters of other languages.

## Real-world use: cleaning text before you store it

Text from people and web pages is messy. This small function is used in nearly every data project, for example before you cut a document into pieces for a search:

```python
import re

def clean(text: str) -> str:
    text = text.replace("\u00a0", " ")            # spaces that do not break, from web pages
    text = re.sub(r"[ \t]+", " ", text)           # many spaces become one
    text = re.sub(r" ?\n ?", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)        # at most one empty line
    return text.strip()

raw = "  Refund\u00a0policy \n\n\n\n You  have   14 days. \n"
print(repr(clean(raw)))
```

```text
'Refund policy\n\nYou have 14 days.'
```

`re.sub(pattern, new, text)` replaces everything that matches a pattern. `[ \t]+` means "one or more spaces or tabs". Regular expressions are powerful and quickly become unreadable. Try the normal methods first.

## Common mistakes

- `s[0] = "x"` raises `TypeError`: strings cannot be changed.
- `s.upper()` returns a new string; `s.upper()` on its own line changes nothing. Write `s = s.upper()`.
- `s.strip` without brackets refers to the method instead of calling it.

## Exercises

1. Count how often each word appears in a sentence, ignoring case and punctuation.
2. Reverse the words of a sentence: `"I love Python"` → `"Python love I"`.
3. Compress repeated letters: `"aaabcc"` → `"a3b1c2"`.
4. Check whether one string is a rotation of another (`"waterbottle"` and `"erbottlewat"`).
5. Find the first character that does not repeat.

<details><summary>Solution to exercise 1</summary>

```python
from collections import Counter
import re

text = "The cat saw the dog. The dog ran!"
print(Counter(re.findall(r"[a-z']+", text.lower())))
```

```text
Counter({'the': 3, 'dog': 2, 'cat': 1, 'saw': 1, 'ran': 1})
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
print(" ".join(reversed("I love Python".split())))
```

```text
Python love I
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
from itertools import groupby

def compress(s):
    return "".join(f"{ch}{len(list(group))}" for ch, group in groupby(s))

print(compress("aaabcc"), repr(compress("")))
```

```text
a3b1c2 ''
```

`groupby` puts equal neighbours into one group.

</details>

<details><summary>Solution to exercise 4</summary>

```python
def is_rotation(a, b):
    return len(a) == len(b) and b in a + a

print(is_rotation("waterbottle", "erbottlewat"), is_rotation("tea", "eta"))
```

```text
True False
```

If you write the word twice in a row, every rotation is somewhere inside.

</details>

<details><summary>Solution to exercise 5</summary>

```python
from collections import Counter

def first_single(s):
    count = Counter(s)
    return next((ch for ch in s if count[ch] == 1), None)

print(first_single("swiss"), first_single("aabb"))
```

```text
w None
```

</details>

```questions
[B] Why does s.upper() not change s?
Strings cannot be changed. The method returns a new string, which you have to store: `s = s.upper()`.
[B] What is the difference between find and index?
Both search for a text. If it is missing, `find` returns -1 and `index` raises a `ValueError`. If you only want to know whether it is there, write `"x" in s`.
[B] How do you reverse a string?
`s[::-1]`. The slice goes through the text with a step of -1.
[B] Why are Python strings immutable?
Immutable strings can be shared safely, used as dictionary keys, and cached (Python "interns" many small strings). Their hash never changes, which hash tables rely on.
[I] Why is "".join(parts) better than += in a loop?
Each `+=` may copy everything so far, so the work can grow with the square of the length. `join` calculates the size once and copies every part once.
[I] What is the difference between str and bytes?
`str` holds characters, `bytes` holds raw numbers from 0 to 255. `encode` turns text into bytes and `decode` turns bytes into text. Files and networks carry bytes.
[I] What does an r in front of a string do?
It makes a raw string: backslashes are ordinary characters. That is useful for regular expressions and Windows paths.
[A] Why can two strings look the same and still be different?
The same letter can be stored as one character or as a letter plus an accent, and there are invisible characters. Normalise with `unicodedata.normalize`.
```

```quiz
[
  {"q": "What is \"Python\"[1:4] in Python?", "options": ["Pyth", "yth", "ytho"], "answer": 1, "why": "The slice includes index 1 and stops before index 4."},
  {"q": "What is the fastest way to build a long string from many pieces?", "options": ["s += piece in a loop", "\"\".join(pieces)", "print each piece"], "answer": 1, "why": "join computes the total size once and copies each piece once."},
  {"q": "What does \"hello\".find(\"z\") return?", "options": ["None", "-1", "It raises ValueError"], "answer": 1, "why": "find returns -1 when missing; index raises ValueError."}
]
```

::: compare
| | Python | Go |
| --- | --- | --- |
| Made of | Characters | Bytes (UTF-8) |
| `len("é")` | 1 | 2 |
| Last character | `s[-1]` | `s[len(s)-1:]` (bytes) |
| Methods | `s.upper()` | `strings.ToUpper(s)` |
| Build many pieces | `"".join(parts)` | `strings.Builder` |
:::
