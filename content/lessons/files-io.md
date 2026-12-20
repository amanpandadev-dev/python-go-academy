Programs read configuration, save results and exchange data through files. This lesson covers text files, line-by-line reading, paths, CSV and JSON.

## Things to know about files

- Always **close** files. Both languages have a tool that does it for you.
- Text files have an **encoding**; use UTF-8.
- Read huge files **line by line** instead of loading them whole.
- Build paths with the path library, never by gluing strings with `/` or `\`.

::: python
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

## Common mistakes

- Opening a file without `with` and never closing it.
- Leaving out `encoding="utf-8"`, so the file reads differently on Windows.
- `f.read()` on a multi-gigabyte file. Iterate over lines.
- Writing a CSV without `newline=""`, which adds blank lines on Windows.

## Practice

1. Count the lines, words and characters of a text file (like `wc`).
2. Read a CSV of students and write a new CSV with only those who scored above 80.
3. Load a JSON settings file, change one value, and save it back with indentation.

```quiz-python
[
  {"q": "Which mode adds to the end of a file?", "options": ["\"w\"", "\"a\"", "\"r\""], "answer": 1, "why": "\"w\" overwrites; \"a\" appends."},
  {"q": "How does pathlib join a folder and a file name?", "options": ["folder + \"/\" + name", "folder / name", "join(folder, name) only"], "answer": 1, "why": "Path overloads the / operator."},
  {"q": "Which function turns a JSON string into Python objects?", "options": ["json.dumps", "json.loads", "json.parse"], "answer": 1, "why": "loads = load from string; dumps = dump to string."}
]
```
:::

::: go
## Writing and reading text

`os.WriteFile` and `os.ReadFile` handle small files in one call. For line-by-line reading, use `bufio.Scanner`. `defer f.Close()` closes the file when the function returns.

```go
package main

import (
    "bufio"
    "fmt"
    "os"
    "path/filepath"
)

func main() {
    path := filepath.Join(os.TempDir(), "notes.txt") // builds paths for any OS

    if err := os.WriteFile(path, []byte("first line\nsecond line\n"), 0o644); err != nil {
        fmt.Println("write failed:", err)
        return
    }
    data, err := os.ReadFile(path)
    if err != nil {
        fmt.Println("read failed:", err)
        return
    }
    fmt.Print(string(data))

    f, err := os.OpenFile(path, os.O_APPEND|os.O_WRONLY, 0o644)
    if err != nil {
        fmt.Println(err)
        return
    }
    fmt.Fprintln(f, "third line")
    f.Close()

    in, err := os.Open(path)
    if err != nil {
        fmt.Println(err)
        return
    }
    defer in.Close()
    sc := bufio.NewScanner(in) // one line at a time: constant memory
    for n := 1; sc.Scan(); n++ {
        fmt.Println(n, sc.Text())
    }
    fmt.Println(filepath.Ext(path), filepath.Base(path))
}
```

## CSV

```go
package main

import (
    "encoding/csv"
    "fmt"
    "os"
    "path/filepath"
    "strconv"
)

func main() {
    path := filepath.Join(os.TempDir(), "marks.csv")
    f, _ := os.Create(path)
    w := csv.NewWriter(f)
    w.WriteAll([][]string{{"name", "marks"}, {"Asha", "88"}, {"Om", "92"}}) // also flushes
    f.Close()

    in, _ := os.Open(path)
    defer in.Close()
    records, err := csv.NewReader(in).ReadAll()
    if err != nil {
        fmt.Println(err)
        return
    }
    for _, r := range records[1:] { // skip the header
        m, _ := strconv.Atoi(r[1])
        fmt.Println(r[0], m+5)
    }
}
```

## JSON

Struct tags choose JSON key names. Only **exported** fields are encoded.

```go
package main

import (
    "encoding/json"
    "fmt"
    "os"
    "path/filepath"
)

type Config struct {
    Name  string `json:"name"`
    Debug bool   `json:"debug"`
    Ports []int  `json:"ports"`
}

func main() {
    cfg := Config{Name: "shop", Ports: []int{8080, 8081}}
    path := filepath.Join(os.TempDir(), "config.json")
    data, _ := json.MarshalIndent(cfg, "", "  ")
    os.WriteFile(path, data, 0o644)

    var loaded Config
    raw, _ := os.ReadFile(path)
    if err := json.Unmarshal(raw, &loaded); err != nil {
        fmt.Println(err)
        return
    }
    fmt.Println(loaded.Ports[0], loaded.Debug)
}
```

## Common mistakes

- Ignoring errors from `os.Open` and then using a nil file.
- Forgetting `defer f.Close()`, or calling it before checking the error.
- Forgetting to check `sc.Err()` after a `bufio.Scanner` loop; very long lines (over 64 KB) need `sc.Buffer`.
- Unexported (lowercase) struct fields silently missing from JSON.

## Practice

1. Count the lines, words and characters of a text file.
2. Read a CSV of students and write a new CSV with only those who scored above 80.
3. Load a JSON settings file into a struct, change one value, and save it back.

```quiz-go
[
  {"q": "Which type reads a file line by line?", "options": ["bufio.Scanner", "os.Line", "strings.Reader"], "answer": 0, "why": "Scanner splits input into lines by default."},
  {"q": "Why might a struct field be missing from json.Marshal output?", "options": ["It is unexported (lowercase)", "It has a tag", "It is an int"], "answer": 0, "why": "encoding/json only sees exported fields."},
  {"q": "Which function builds a path correctly on every OS?", "options": ["path + \"/\" + name", "filepath.Join", "os.Path"], "answer": 1, "why": "filepath uses the right separator."}
]
```
:::

::: compare
| Task | Python | Go |
| --- | --- | --- |
| Read whole file | `Path(p).read_text()` | `os.ReadFile(p)` |
| Line by line | `for line in f:` | `bufio.Scanner` |
| Always close | `with open(...)` | `defer f.Close()` |
| JSON | `json.loads`, `json.dumps` | `json.Unmarshal`, `json.Marshal` |
| Paths | `pathlib.Path`, `/` | `path/filepath.Join` |
:::
