Programs read configuration, save results and exchange data through files. This lesson covers text files, line-by-line reading, paths, CSV and JSON.

## The problem it solves

When your program ends, all its variables are gone. What should last belongs into a file or a database. Files are also the simplest way in which programs exchange data: the accountant sends a table, the server writes a log, the setting stands in a text file.

**An analogy.** Think of a well. For a glass of water, you take the bucket up once: `read_text()` loads everything into memory. For a swimming pool, you need a hose: a loop over the open file lets the data flow through line by line, and it does not matter how large the pool is. And as with every tap, whoever opens it, closes it again. With `with`, this happens by itself.

## Things to know about files

- Always **close** files. `with` does it for you.
- Text files have an **encoding**; use UTF-8.
- Read huge files **line by line** instead of loading them whole.
- Build paths with the path library, never by gluing strings with `/` or `\`.

## Writing and reading text

```python
from pathlib import Path
import tempfile

folder = Path(tempfile.gettempdir())
path = folder / "notes.txt"                     # / joins paths with pathlib

path.write_text("first line\nsecond line\n", encoding="utf-8")
print(path.read_text(encoding="utf-8"))

with open(path, "a", encoding="utf-8") as f:    # "a" appends, "w" overwrites, "r" reads
    f.write("third line\n")

with open(path, encoding="utf-8") as f:
    for i, line in enumerate(f, 1):             # one line at a time: constant memory
        print(i, line.rstrip())

print(path.exists(), path.suffix, path.stem, path.stat().st_size)
```

## CSV

```python
import csv, tempfile
from pathlib import Path

path = Path(tempfile.gettempdir()) / "marks.csv"
rows = [{"name": "Asha", "marks": 88}, {"name": "Om", "marks": 92}]

with open(path, "w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=["name", "marks"])
    writer.writeheader()
    writer.writerows(rows)

with open(path, newline="", encoding="utf-8") as f:
    for row in csv.DictReader(f):
        print(row["name"], int(row["marks"]) + 5)
```

## JSON

```python
import json, tempfile
from pathlib import Path

config = {"name": "shop", "debug": False, "ports": [8080, 8081]}
path = Path(tempfile.gettempdir()) / "config.json"
path.write_text(json.dumps(config, indent=2))

loaded = json.loads(path.read_text())
print(loaded["ports"][0], type(loaded["debug"]))
```

## Listing folders

```python
from pathlib import Path
import tempfile

folder = Path(tempfile.gettempdir())
txt_files = sorted(p.name for p in folder.glob("*.txt"))
print(len(txt_files) >= 1)
```

## Paths: pathlib does the work

```python
import tempfile
from pathlib import Path

with tempfile.TemporaryDirectory() as d:
    folder = Path(d) / "reports" / "2026"          # / joins paths on every system
    folder.mkdir(parents=True, exist_ok=True)
    file = folder / "january.csv"
    file.write_text("name,marks\nAsha,82\n", encoding="utf-8")

    print(file.name, file.stem, file.suffix, file.parent.name)
    print(file.exists(), file.stat().st_size, "bytes")
    print(file.with_suffix(".json").name)
    print([p.name for p in Path(d).rglob("*.csv")])     # in all subfolders
```

```text
january.csv january .csv 2026
True 19 bytes
january.json
['january.csv']
```

If a file is "not found" although it is there, print `Path("x.csv").resolve()`. Usually, the program runs in a different folder than you think. Relative paths begin where you *started* the program, not where the file with the code lies. `Path(__file__).parent` is the folder of the code.

## Text has an encoding

A file contains bytes. Which letters they mean, depends on the **encoding**:

```python
import tempfile
from pathlib import Path

with tempfile.TemporaryDirectory() as d:
    p = Path(d, "t.txt")
    p.write_text("Café ₹20", encoding="utf-8")
    print(p.read_text(encoding="utf-8"), "|", len(p.read_bytes()), "bytes")
    print(p.read_text(encoding="latin-1"))
```

```text
Café ₹20 | 11 bytes
CafÃ© â¹20
```

If you see `â‚¹` or `Ã©` anywhere, somebody has read UTF-8 with the wrong table. Always write `encoding="utf-8"`. Older Python versions on Windows use a different default, and then your program works for you and not for your colleague. For CSV files from Excel, use `"utf-8-sig"`, which removes an invisible sign at the beginning.

## Never write halfway

If the program crashes while writing, the old file is already gone, and the new one is incomplete. So write a new file next to it, and exchange the two at the end. The exchange is a single step:

```python
import json, os, tempfile
from pathlib import Path

def save(path, data):
    path = Path(path)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, path)                   # all or nothing

with tempfile.TemporaryDirectory() as d:
    p = Path(d, "settings.json")
    save(p, {"theme": "light"})
    try:
        save(p, {"theme": {1, 2}})          # a set cannot become JSON
    except TypeError as e:
        print("failed:", e)
    print("still intact:", json.loads(p.read_text()))
```

```text
failed: Object of type set is not JSON serializable
still intact: {'theme': 'light'}
```

With `open(path, "w")` and `json.dump`, you would now have half a file. The mode `"w"` empties the file at the moment of *opening*, before you have written a single letter.

## JSON Lines: one line per entry

A normal JSON file has to be read as a whole. For large collections, people use one small JSON object per line. You can append to it, and read it line by line. Training data for fine-tuning and logs nearly always have this format:

```python
import json, tempfile
from pathlib import Path

def read_jsonl(path):
    with open(path, encoding="utf-8") as f:
        for number, line in enumerate(f, 1):
            if not line.strip():
                continue
            try:
                yield json.loads(line)
            except json.JSONDecodeError as e:
                print(f"line {number} skipped: {e.msg}")

with tempfile.TemporaryDirectory() as d:
    p = Path(d, "events.jsonl")
    with open(p, "a", encoding="utf-8") as f:       # "a" appends
        for e in [{"user": "asha", "paid": 100}, {"user": "ravi", "paid": 40}]:
            f.write(json.dumps(e) + "\n")
        f.write('{"user": "sam", "paid":\n')        # the program was killed here
    print(sum(e["paid"] for e in read_jsonl(p)))
```

```text
line 3 skipped: Expecting value
140
```

One broken line costs you one entry, not the whole file. The line number in the message saves you a long search.

## Real-world use: files from strangers

Three rules when a file comes from outside:

- **Never open a pickle file** from somebody you do not trust. `pickle.load` can execute any program. This also holds for older model files with the ending `.pt` or `.pkl`. The format `safetensors` was created for this reason.
- **Check the name.** If a user asks for `../../etc/passwd`, they leave your folder.
- **Check the size** before you read everything into memory.

```python
from pathlib import Path

def safe_path(base, name):
    base = Path(base).resolve()
    target = (base / name).resolve()
    if not target.is_relative_to(base):
        raise PermissionError(f"{name!r} leaves the folder")
    return target

print(safe_path("/srv/files", "report.pdf"))
try:
    safe_path("/srv/files", "../../etc/passwd")
except PermissionError as e:
    print("refused:", e)
```

```text
/srv/files/report.pdf
refused: '../../etc/passwd' leaves the folder
```

## Common mistakes

- Opening a file without `with` and never closing it.
- Leaving out `encoding="utf-8"`, so the file reads differently on Windows.
- `f.read()` on a multi-gigabyte file. Iterate over lines.
- Writing a CSV without `newline=""`, which adds blank lines on Windows.

## Exercises

1. Count the lines, words and characters of a text file (like `wc`).
2. Read a CSV of students and write a new CSV with only those who scored above 80.
3. Load a JSON settings file, change one value, and save it back with indentation.

<details><summary>Solution to exercise 1</summary>

```python
import io

def count(file):
    lines = words = chars = 0
    for line in file:
        lines += 1
        words += len(line.split())
        chars += len(line)
    return lines, words, chars

print(count(io.StringIO("tea and rice\nñ\n")))
```

```text
(2, 4, 15)
```

The function takes an *open* file. So you can test it with a `StringIO`, without a disk. In real use: `with open("text.txt", encoding="utf-8") as f: print(count(f))`.

</details>

<details><summary>Solution to exercise 2</summary>

```python
import csv, io

source = io.StringIO('name,marks\nAsha,82\nRavi,75\n"Rao, Meera",91\n')
target = io.StringIO()
reader = csv.DictReader(source)
writer = csv.DictWriter(target, fieldnames=reader.fieldnames, lineterminator="\n")
writer.writeheader()
writer.writerows(row for row in reader if int(row["marks"]) > 80)
print(target.getvalue())
```

```text
name,marks
Asha,82
"Rao, Meera",91
```

For real files, open them with `newline=""`, otherwise there are empty lines on Windows. The name with the comma shows why `line.split(",")` is not enough.

</details>

<details><summary>Solution to exercise 3</summary>

```python
import json, tempfile
from pathlib import Path

with tempfile.TemporaryDirectory() as d:
    p = Path(d, "settings.json")
    p.write_text('{"theme": "light", "size": 12}', encoding="utf-8")
    settings = json.loads(p.read_text(encoding="utf-8"))
    settings["theme"] = "dark"
    p.write_text(json.dumps(settings, indent=2), encoding="utf-8")
    print(p.read_text(encoding="utf-8"))
```

```text
{
  "theme": "dark",
  "size": 12
}
```

</details>

```questions
[B] What do the modes r, w and a mean?
Read, write and append. `w` empties an existing file immediately, `a` adds at the end.
[B] Why should you always give an encoding?
Bytes can be read in several ways. With `encoding="utf-8"`, your program works the same on every computer.
[B] How do you read a very large file?
With a loop over the open file. It gives one line after the other, and only this one is in memory.
[I] What is the difference between json.load and json.loads?
`load` reads from an open file, `loads` from a string. `dump` and `dumps` write in the same way.
[I] What is JSON Lines, and when do you use it?
One JSON object per line. It can be appended to and read piece by piece, which suits logs, data sets and streams.
[I] How do you replace a file without the risk of losing it?
Write a temporary file in the same folder, then call `os.replace`. Readers see either the old or the new version.
[A] Why is loading a pickle file from strangers dangerous?
Pickle can contain instructions that run code while loading. Use JSON, Parquet or, for model weights, safetensors.
```

```quiz
[
  {"q": "Which mode adds to the end of a file?", "options": ["\"w\"", "\"a\"", "\"r\""], "answer": 1, "why": "\"w\" overwrites; \"a\" appends."},
  {"q": "How does pathlib join a folder and a file name?", "options": ["folder + \"/\" + name", "folder / name", "join(folder, name) only"], "answer": 1, "why": "Path overloads the / operator."},
  {"q": "Which function turns a JSON string into Python objects?", "options": ["json.dumps", "json.loads", "json.parse"], "answer": 1, "why": "loads = load from string; dumps = dump to string."}
]
```

::: compare
| Task | Python | Go |
| --- | --- | --- |
| Read whole file | `Path(p).read_text()` | `os.ReadFile(p)` |
| Line by line | `for line in f:` | `bufio.Scanner` |
| Always close | `with open(...)` | `defer f.Close()` |
| JSON | `json.loads`, `json.dumps` | `json.Unmarshal`, `json.Marshal` |
| Paths | `pathlib.Path`, `/` | `path/filepath.Join` |
:::
