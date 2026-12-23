A dictionary or map stores **key → value** pairs, such as a word and its meaning, or a product and its price. Looking up a key takes O(1) time on average, however big the collection is, which makes it the most useful data structure in interview problems.

## The problem it solves

You have 100,000 customers in a list, and a call comes in: "I am customer A-4711." With a list, you look at one after the other. A **dictionary** finds them in one step, no matter how many there are.

**An analogy.** You give your coat to the cloakroom in a theatre, and get a number. When you come back, nobody searches through all the coats: the number leads directly to the hook. The number is the **key**, the coat is the **value**. Every number exists only once. If two people had the same one, somebody would go home in the wrong coat.

As soon as you hear "find by name", "count per word" or "group by city", think of a dictionary. JSON, settings, answers from web services and the rows of a table: in Python, all of them are dictionaries.

## Creating and using a dict

`d[key]` raises `KeyError` for a missing key; `d.get(key, default)` does not.

```python
prices = {"apple": 120, "kiwi": 60}
prices["mango"] = 40            # add or update
print(prices["apple"])          # 120
print(prices.get("grape"))      # None: no error for a missing key
print(prices.get("grape", 0))   # 0: your own default
print("kiwi" in prices, len(prices))
del prices["kiwi"]
print(prices)
```

## Looping

Dictionaries remember insertion order (since Python 3.7).

```python
scores = {"Asha": 88, "Om": 92, "Riya": 75}
for name in scores:                     # keys
    print(name)
for name, score in scores.items():      # keys and values
    print(name, score)
for name in sorted(scores):             # sorted by key
    print(name, scores[name])
```

## Counting and grouping

These two patterns solve a huge number of problems. `Counter` counts things; `defaultdict` creates a default value for any missing key.

```python
from collections import Counter, defaultdict

words = "the cat and the hat".split()
counts = {}
for w in words:
    counts[w] = counts.get(w, 0) + 1
print(counts)
print(Counter(words).most_common(1))     # [('the', 2)]

by_letter = defaultdict(list)            # missing keys start as []
for w in words:
    by_letter[w[0]].append(w)
print(dict(by_letter))
```

## Two Sum: the classic dict problem

Find two numbers that add up to a target. Checking every pair is O(n²); remembering what you have seen in a dict makes it O(n).

```python
def two_sum(nums, target):
    seen = {}                         # value -> index
    for i, n in enumerate(nums):
        if target - n in seen:
            return seen[target - n], i
        seen[n] = i
    return None

print(two_sum([2, 7, 11, 15], 9))     # (0, 1)
```

## Nested dictionaries

```python
students = {"Asha": {"age": 21, "city": "Pune"}}
students["Om"] = {"age": 22, "city": "Delhi"}
print(students["Om"]["city"])
```

## Comprehensions and merging

```python
squares = {n: n * n for n in range(5)}
a, b = {"x": 1}, {"y": 2, "x": 9}
print(squares, a | b)       # | merges; the right side wins (Python 3.9+)
```

## Cost of operations

| Operation | Average | Worst case |
| --- | --- | --- |
| `d[k]`, `d[k] = v`, `del d[k]`, `k in d` | O(1) | O(n) when many keys collide |
| Loop over all items | O(n) | O(n) |
| Find a key by its value | O(n) | O(n) |

## Three ways to ask for a missing key

```python
stock = {"tea": 0, "rice": 5}

print(stock.get("sugar"), stock.get("sugar", 0))
print("sugar" in stock, "tea" in stock)
if stock.get("tea"):
    print("never printed: 0 counts as False")

print(stock["sugar"])
```
```text
None 0
False True
KeyError: 'sugar'
```

Which one is right depends on what it *means* when the key is missing. If it must be there, use `stock["sugar"]`: the `KeyError` shows you the mistake at once. If it may be missing, use `.get`. Do not write `.get` everywhere out of fear. Otherwise a `None` travels through your program, and crashes far away from the cause.

And note the tea. "0 pieces" and "not in our shop" are different things. `if key in d` asks about the key, `if d.get(key)` about the value.

## Counting and grouping, the short way

```python
from collections import Counter, defaultdict

sales = [("Pune", 100), ("Delhi", 70), ("Pune", 50), ("Agra", 30)]

total = Counter()
by_city = defaultdict(list)
for city, amount in sales:
    total[city] += amount            # missing keys count as 0
    by_city[city].append(amount)     # missing keys become []

print(total.most_common(2))
print(dict(by_city))
```

```text
[('Pune', 150), ('Delhi', 70)]
{'Pune': [100, 50], 'Delhi': [70], 'Agra': [30]}
```

One trap of `defaultdict`: even *looking* creates the key. `by_city["Goa"]` adds an empty list. If you only want to look, use `"Goa" in by_city`.

## Going through, changing, merging

```python
prices = {"tea": 20, "rice": 60, "oil": 180}
for name, p in prices.items():
    print(name, p, end="; ")
print()

print({n: round(p * 1.1) for n, p in prices.items() if p < 100})
defaults = {"theme": "light", "size": 12}
user = {"size": 16}
print(defaults | user)               # the right side wins

print(sorted(prices, key=prices.get, reverse=True)[:2])
print(max(prices, key=prices.get))
```

```text
tea 20; rice 60; oil 180;
{'tea': 22, 'rice': 66}
{'theme': 'light', 'size': 16}
['oil', 'rice']
oil
```

If you add or delete keys while you go through a dictionary, you get `RuntimeError: dictionary changed size during iteration`. Go through a copy of the keys instead: `for k in list(d):`.

Dictionaries remember the order in which the keys were added. That is reliable. It is not *sorted*, though.

## Nested data from outside

Answers from web services are dictionaries in lists in dictionaries. Take them apart step by step, and expect that something is missing:

```python
answer = {
    "user": {"name": "Asha", "address": None},
    "orders": [{"id": 1, "total": 120}, {"id": 2}],
}

city = (answer["user"].get("address") or {}).get("city", "unknown")
print(city)
print(sum(o.get("total", 0) for o in answer["orders"]))
```

```text
unknown
120
```

Why `or {}`? Here the key `address` exists, but its value is `None`. `.get("address", {})` would return this `None`, because the default is only for *missing* keys.

## What can be a key?

Everything that never changes its value: text, numbers, tuples of these. A list cannot, because Python finds the hook by the content of the key. If the content changed afterwards, the coat would hang on a hook that nobody can find.

## Real-world use: join two lists

Documents have an id, and the search returns only ids with a score. Build an index once, and then every lookup is instant:

```python
docs = [{"id": "d1", "title": "Refunds"}, {"id": "d2", "title": "Delivery"}]
hits = [("d2", 0.91), ("d1", 0.40), ("d9", 0.35)]

by_id = {d["id"]: d for d in docs}
for doc_id, score in hits:
    doc = by_id.get(doc_id)
    if doc is None:
        print("missing in the index:", doc_id)
        continue
    print(f"{score:.2f} {doc['title']}")
```

```text
0.91 Delivery
0.40 Refunds
missing in the index: d9
```

With 10,000 documents and 10,000 hits, a loop in a loop would need up to 100 million steps. The index needs 20,000. You will find this pattern in every RAG system.

## Common mistakes

- `d[key]` on a missing key raises `KeyError`. Use `get`, `in` or `defaultdict`.
- A list as a key raises `TypeError: unhashable type`. Use a tuple.
- Adding or removing keys while looping over the same dict raises `RuntimeError`. Loop over `list(d)`.

## Exercises

1. Count how often each character appears in a string and print the most common.
2. Group a list of words by their length.
3. Find the items that appear in both of two lists.
4. Find the first non-repeating number in a list in O(n).
5. Invert a dictionary so values become keys (decide what happens to duplicate values).

<details><summary>Solution to exercise 1</summary>

```python
from collections import Counter

print(Counter("mississippi").most_common(1))
```

```text
[('i', 4)]
```

`i` and `s` both occur four times. `most_common` then takes the one that appeared first.

</details>

<details><summary>Solution to exercise 2</summary>

```python
from collections import defaultdict

groups = defaultdict(list)
for w in ["tea", "rice", "egg", "milk"]:
    groups[len(w)].append(w)
print(dict(groups))
```

```text
{3: ['tea', 'egg'], 4: ['rice', 'milk']}
```

</details>

<details><summary>Solution to exercise 3</summary>

```python
def common(a, b):
    in_a = dict.fromkeys(a)
    return [x for x in dict.fromkeys(b) if x in in_a]

print(common([1, 2, 3, 4], [3, 5, 3, 1]))
```

```text
[3, 1]
```

This keeps the order of the second list. If the order does not matter, `set(a) & set(b)` is enough.

</details>

<details><summary>Solution to exercise 4</summary>

```python
from collections import Counter

def first_single(nums):
    count = Counter(nums)
    return next((n for n in nums if count[n] == 1), None)

print(first_single([4, 5, 4, 7, 5]))
```

```text
7
```

</details>

<details><summary>Solution to exercise 5</summary>

```python
from collections import defaultdict

city_of = {"Asha": "Pune", "Ravi": "Delhi", "Meera": "Pune"}
people_in = defaultdict(list)
for name, city in city_of.items():
    people_in[city].append(name)
print(dict(people_in))
```

```text
{'Pune': ['Asha', 'Meera'], 'Delhi': ['Ravi']}
```

`{v: k for k, v in d.items()}` would be shorter, but of two people in the same city, only the last one would remain.

</details>

```questions
[B] What is the difference between d["x"] and d.get("x")?
If the key is missing, the first raises a `KeyError`, and the second returns None or a default that you give.
[B] Does a dictionary keep its order?
Yes, the order in which the keys were added. This has been guaranteed since Python 3.7.
[B] What do keys(), values() and items() return?
Live views of the keys, the values and the pairs. They show later changes, and they are not copies.
[B] Why is a dictionary lookup O(1) on average?
The key's hash is turned into a position in an internal array, so Python jumps straight to the right place instead of searching. Only when many keys land in the same place does it degrade.
[I] Why can a list not be a key?
Keys must be hashable, which means their value never changes. A list can change, and then it could no longer be found.
[I] What does Counter offer that a normal dictionary does not?
Missing keys count as 0, `most_common` returns the top entries, and counters can be added to and subtracted from each other.
[I] What is the risk of defaultdict?
Reading a missing key creates it. So the dictionary grows by mere asking, and `len` is wrong. Use `in` or `get` for looking.
[A] What makes dictionary lookups slow in the worst case?
Many keys with the same position in the table. Then Python has to compare one after the other, up to O(n). For text, Python uses a random starting value per process, so that attackers cannot provoke this easily.
```

```quiz
[
  {"q": "What does prices.get(\"grape\", 0) return in Python when grape is missing?", "options": ["None", "0", "KeyError"], "answer": 1, "why": "get returns the default you pass when the key is missing."},
  {"q": "What is the time cost of Two Sum using a map?", "options": ["O(n²)", "O(n log n)", "O(n)"], "answer": 2, "why": "One pass over the list, with O(1) map lookups."},
  {"q": "What does Counter(\"aab\") give?", "options": ["{'a': 2, 'b': 1}", "['a', 'a', 'b']", "3"], "answer": 0, "why": "Counter maps each item to how many times it appears."}
]
```

::: compare
| | Python dict | Go map |
| --- | --- | --- |
| Create | `{"a": 1}` | `map[string]int{"a": 1}` |
| Missing key | `KeyError` (or `get` default) | Zero value; `v, ok := m[k]` |
| Delete | `del d[k]` | `delete(m, k)` |
| Order | Insertion order | Random |
| Count things | `Counter` | `m[k]++` |
:::
