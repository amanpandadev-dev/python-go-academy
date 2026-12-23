Programs read configuration, save results and exchange data through files. This lesson covers text files, line-by-line reading, paths, CSV and JSON.

## The problem it solves

When your program ends, all its variables are gone. What should last, belongs into a file or a database. Files are also the simplest way in which programs exchange data: the accountant sends a table, the server writes a log, the setting stands in a text file.

**An analogy.** Reading a file is like emptying a well. For a glass of water, you take the bucket up once: `os.ReadFile` loads everything into memory. For a swimming pool, you need a hose: a **stream** lets the data flow through in small portions, and it does not matter how large the pool is.

And as with every tap: whoever opens it, closes it again.

## Things to know about files

- Always **close** files. `defer` does it for you.
- Text files have an **encoding**; use UTF-8.
- Read huge files **line by line** instead of loading them whole.
- Build paths with the path library, never by gluing strings with `/` or `\`.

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

## The bucket and the hose

```go
package main

import (
    "bufio"
    "fmt"
    "os"
    "path/filepath"
    "strings"
)

func main() {
    dir, _ := os.MkdirTemp("", "demo")
    defer os.RemoveAll(dir)
    path := filepath.Join(dir, "marks.txt")

    if err := os.WriteFile(path, []byte("Asha 82\nRavi 75\n"), 0o644); err != nil {
        fmt.Println(err)
        return
    }
    all, _ := os.ReadFile(path) // the bucket
    fmt.Println(len(all), "bytes")

    f, err := os.Open(path) // the hose
    if err != nil {
        fmt.Println(err)
        return
    }
    defer f.Close()
    sc := bufio.NewScanner(f)
    for sc.Scan() {
        name, marks, _ := strings.Cut(sc.Text(), " ")
        fmt.Println(name, "->", marks)
    }
    if err := sc.Err(); err != nil {
        fmt.Println("reading:", err)
    }
}
```

```text
16 bytes
Asha -> 82
Ravi -> 75
```

As a rule of thumb: the bucket for settings and small files, the hose for everything whose size you do not know. The last number, `0o644`, holds the rights: the owner may write, everybody else may read. For files with secrets use `0o600`.

Use `filepath.Join` for paths, and never glue them together with `"/"`. It takes care of the differences between the systems.

## Does the file exist?

Do not ask first, and then open. Between the two, the file can disappear. Just try it, and look at the error:

```go
package main

import (
    "errors"
    "fmt"
    "io/fs"
    "os"
)

func load(path string) string {
    b, err := os.ReadFile(path)
    switch {
    case errors.Is(err, fs.ErrNotExist):
        return "no settings yet, using the defaults"
    case errors.Is(err, fs.ErrPermission):
        return "not allowed to read " + path
    case err != nil:
        return "problem: " + err.Error()
    }
    return string(b)
}

func main() {
    fmt.Println(load("/does/not/exist.txt"))
}
```

```text
no settings yet, using the defaults
```

## Never write halfway

If your program crashes while it writes the settings, the old file is already overwritten, and the new one is incomplete. The solution is an old trick. Write a *new* file next to it, and rename it at the end. Renaming is a single step, so there is always either the complete old or the complete new version:

```go
package main

import (
    "fmt"
    "os"
    "path/filepath"
)

func save(path string, data []byte) error {
    tmp, err := os.CreateTemp(filepath.Dir(path), ".tmp-*")
    if err != nil {
        return err
    }
    defer os.Remove(tmp.Name()) // does nothing after a successful rename
    if _, err := tmp.Write(data); err != nil {
        tmp.Close()
        return err
    }
    if err := tmp.Sync(); err != nil { // really on the disk?
        tmp.Close()
        return err
    }
    if err := tmp.Close(); err != nil {
        return err
    }
    return os.Rename(tmp.Name(), path)
}

func main() {
    dir, _ := os.MkdirTemp("", "demo")
    defer os.RemoveAll(dir)
    path := filepath.Join(dir, "settings.json")
    fmt.Println(save(path, []byte(`{"dark":true}`)))
    b, _ := os.ReadFile(path)
    left, _ := os.ReadDir(dir)
    fmt.Println(string(b), len(left), "file in the folder")
}
```

```text
<nil>
{"dark":true} 1 file in the folder
```

Notice that the error of `Close` is checked as well. When you *write*, some systems report a full disk only then. When you read, a simple `defer f.Close()` is enough.

## Large JSON, piece by piece

A file with a million JSON lines does not have to fit into memory:

```go
package main

import (
    "encoding/json"
    "fmt"
    "io"
    "strings"
)

type Event struct {
    User string `json:"user"`
    Paid int    `json:"paid"`
}

func main() {
    input := `{"user":"asha","paid":100}
{"user":"ravi","paid":40}
{"user":"asha","paid":60}`
    dec := json.NewDecoder(strings.NewReader(input)) // or an open file
    total := map[string]int{}
    for {
        var e Event
        err := dec.Decode(&e)
        if err == io.EOF {
            break
        }
        if err != nil {
            fmt.Println("line is broken:", err)
            return
        }
        total[e.User] += e.Paid
    }
    fmt.Println(total)
}
```

```text
map[asha:160 ravi:40]
```

At any time, only one event is in memory. It makes no difference whether the file has three lines or three hundred million.

## Real-world use: a path from outside

Your program lets users download files: `/files?name=report.pdf`. An attacker asks for `../../etc/passwd`, and leaves your folder. Since Go 1.24, there is `os.Root`, which locks a program into one folder:

```go
package main

import (
    "fmt"
    "os"
    "path/filepath"
)

func main() {
    dir, _ := os.MkdirTemp("", "uploads")
    defer os.RemoveAll(dir)
    os.WriteFile(filepath.Join(dir, "report.pdf"), []byte("fine"), 0o600)

    root, err := os.OpenRoot(dir)
    if err != nil {
        fmt.Println(err)
        return
    }
    defer root.Close()
    for _, name := range []string{"report.pdf", "../../etc/passwd"} {
        f, err := root.Open(name)
        if err != nil {
            fmt.Println(name, "-> refused")
            continue
        }
        f.Close()
        fmt.Println(name, "-> ok")
    }
}
```

```text
report.pdf -> ok
../../etc/passwd -> refused
```

Do not try to filter out `..` yourself. There are many ways to write it, and links in the folder can lead outside too.

## Common mistakes

- Ignoring errors from `os.Open` and then using a nil file.
- Forgetting `defer f.Close()`, or calling it before checking the error.
- Forgetting to check `sc.Err()` after a `bufio.Scanner` loop; very long lines (over 64 KB) need `sc.Buffer`.
- Unexported (lowercase) struct fields silently missing from JSON.

## Exercises

1. Count the lines, words and characters of a text file.
2. Read a CSV of students and write a new CSV with only those who scored above 80.
3. Load a JSON settings file into a struct, change one value, and save it back.

<details><summary>Solution to exercise 1</summary>

```go
package main

import (
    "bufio"
    "fmt"
    "io"
    "strings"
    "unicode/utf8"
)

func count(r io.Reader) (lines, words, chars int, err error) {
    sc := bufio.NewScanner(r)
    for sc.Scan() {
        lines++
        words += len(strings.Fields(sc.Text()))
        chars += utf8.RuneCountInString(sc.Text())
    }
    return lines, words, chars, sc.Err()
}

func main() {
    fmt.Println(count(strings.NewReader("tea and rice\nñ\n")))
}
```

```text
2 4 13 <nil>
```

The function takes an `io.Reader`, not a path. So it works with a file, with the keyboard and, as here, with a string in a test. The line breaks are not counted as characters.

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "encoding/csv"
    "fmt"
    "io"
    "os"
    "strconv"
    "strings"
)

func main() {
    in := csv.NewReader(strings.NewReader("name,marks\nAsha,82\nRavi,75\n\"Rao, Meera\",91\n"))
    out := csv.NewWriter(os.Stdout)
    defer out.Flush() // without it, nothing may arrive
    head, _ := in.Read()
    out.Write(head)
    for {
        row, err := in.Read()
        if err == io.EOF {
            break
        }
        if err != nil {
            fmt.Println(err)
            return
        }
        if n, err := strconv.Atoi(row[1]); err == nil && n > 80 {
            out.Write(row)
        }
    }
}
```

```text
name,marks
Asha,82
"Rao, Meera",91
```

The name with the comma shows why you should not split CSV with `strings.Split`.

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import (
    "encoding/json"
    "fmt"
    "os"
    "path/filepath"
)

type Settings struct {
    Theme string `json:"theme"`
    Size  int    `json:"size"`
}

func main() {
    dir, _ := os.MkdirTemp("", "s")
    defer os.RemoveAll(dir)
    path := filepath.Join(dir, "settings.json")
    os.WriteFile(path, []byte(`{"theme":"light","size":12}`), 0o600)

    b, err := os.ReadFile(path)
    if err != nil {
        fmt.Println(err)
        return
    }
    var s Settings
    if err := json.Unmarshal(b, &s); err != nil {
        fmt.Println(err)
        return
    }
    s.Theme = "dark"
    b, _ = json.MarshalIndent(s, "", "  ")
    fmt.Println(os.WriteFile(path, b, 0o600))
    b, _ = os.ReadFile(path)
    fmt.Println(string(b))
}
```

```text
<nil>
{
  "theme": "dark",
  "size": 12
}
```

</details>

```questions
[B] What is the difference between os.ReadFile and os.Open?
`ReadFile` loads the whole file into memory and closes it again. `Open` gives you an open file that you read piece by piece and have to close.
[B] What does defer f.Close() do?
It closes the file when the function ends, no matter which way it leaves. Write it directly after the check of the error.
[B] Why use a CSV reader instead of splitting at commas?
Fields can contain commas, quotes and line breaks. The package `encoding/csv` knows these rules.
[I] How do you check whether a file exists?
Try to open it and test the error with `errors.Is(err, fs.ErrNotExist)`. Asking first and opening later leaves a gap in between.
[I] How do you replace a file safely?
Write a temporary file in the same folder, sync and close it, and then rename it over the old one.
[I] What is a path traversal attack?
A user sends a name such as `../../secret` and leaves the allowed folder. In Go, `os.Root` prevents it.
[A] Why should a function take an io.Reader instead of a file name?
It then works with files, network connections, compressed data and strings, and can be tested without a disk.
[A] What does Flush do on a buffered writer, and what happens without it?
It writes the rest of the buffer to its destination. Without it, the last part is missing in the file.
```

```quiz
[
  {"q": "Which type reads a file line by line?", "options": ["bufio.Scanner", "os.Line", "strings.Reader"], "answer": 0, "why": "Scanner splits input into lines by default."},
  {"q": "Why might a struct field be missing from json.Marshal output?", "options": ["It is unexported (lowercase)", "It has a tag", "It is an int"], "answer": 0, "why": "encoding/json only sees exported fields."},
  {"q": "Which function builds a path correctly on every OS?", "options": ["path + \"/\" + name", "filepath.Join", "os.Path"], "answer": 1, "why": "filepath uses the right separator."}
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
