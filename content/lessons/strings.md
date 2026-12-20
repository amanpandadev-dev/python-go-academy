Strings hold text. In both languages strings are **immutable**: you never change a string, you build a new one. The big difference is what a string is made of: Python strings are sequences of characters, while Go strings are sequences of **bytes** that usually hold UTF-8 text.

## Indexing and slicing

```python
s = "Python"
print(s[0], s[-1])        # P n: negative indexes count from the end
print(s[0:3], s[2:])      # Pyt thon: start is included, end is excluded
print(s[::-1])            # nohtyP: a step of -1 reverses
print(len(s))
```

```go
package main

import "fmt"

func main() {
    s := "Golang"
    fmt.Println(s[0], string(s[0]))  // 71 G: indexing gives a byte
    fmt.Println(s[0:2], s[2:])       // Go lang: slicing gives a string
    fmt.Println(s[len(s)-1:])        // no negative indexes in Go
    fmt.Println(len(s))
}
```

## Bytes, runes and Unicode (Go)

`len` in Go counts **bytes**. Letters outside English take more than one byte in UTF-8:

```go
package main

import (
    "fmt"
    "unicode/utf8"
)

func main() {
    s := "naïve ₹5"
    fmt.Println(len(s))                    // 11 bytes
    fmt.Println(utf8.RuneCountInString(s)) // 8 characters
    for i, r := range s {                  // range walks runes, not bytes
        fmt.Printf("%d:%c ", i, r)
    }
    fmt.Println()
    r := []rune(s)                         // convert to index by character
    fmt.Println(string(r[2]))              // ï
}
```

```python
s = "naïve ₹5"
print(len(s))                 # 8: Python counts characters
print(s[2])                   # ï
print(len(s.encode("utf-8"))) # 11 bytes when encoded
```

## Common operations

| Task | Python | Go (`strings` package) |
| --- | --- | --- |
| Upper / lower case | `s.upper()`, `s.lower()` | `strings.ToUpper(s)`, `strings.ToLower(s)` |
| Trim spaces | `s.strip()` | `strings.TrimSpace(s)` |
| Contains | `"ab" in s` | `strings.Contains(s, "ab")` |
| Starts / ends with | `s.startswith("a")` | `strings.HasPrefix(s, "a")`, `HasSuffix` |
| Find position | `s.find("a")` (-1 if missing) | `strings.Index(s, "a")` (-1 if missing) |
| Replace | `s.replace("a", "b")` | `strings.ReplaceAll(s, "a", "b")` |
| Split | `s.split(",")`, `s.split()` | `strings.Split(s, ",")`, `strings.Fields(s)` |
| Join | `"-".join(parts)` | `strings.Join(parts, "-")` |
| Repeat | `"ab" * 3` | `strings.Repeat("ab", 3)` |
| Count | `s.count("a")` | `strings.Count(s, "a")` |

```python
line = "  apple, mango ,kiwi "
parts = [p.strip() for p in line.split(",")]
print(parts)
print(" | ".join(parts).upper())
print("mango" in parts, line.count("a"))
```

```go
package main

import (
    "fmt"
    "strings"
)

func main() {
    line := "  apple, mango ,kiwi "
    parts := strings.Split(line, ",")
    for i, p := range parts {
        parts[i] = strings.TrimSpace(p)
    }
    fmt.Println(parts)
    fmt.Println(strings.ToUpper(strings.Join(parts, " | ")))
    fmt.Println(strings.Count(line, "a"))
}
```

## Building strings efficiently

Because strings are immutable, `s += x` in a loop copies the whole string every time: **O(n²)** for n pieces. Collect pieces and join once.

```python
parts = []
for i in range(5):
    parts.append(str(i))
result = ",".join(parts)          # O(n)
print(result)
```

```go
package main

import (
    "fmt"
    "strings"
)

func main() {
    var b strings.Builder           // grows one buffer instead of copying
    for i := 0; i < 5; i++ {
        if i > 0 {
            b.WriteString(",")
        }
        fmt.Fprintf(&b, "%d", i)
    }
    fmt.Println(b.String())
}
```

## Changing one character

```python
s = "cat"
s = "b" + s[1:]           # build a new string: bat
chars = list("cat")
chars[0] = "h"
print(s, "".join(chars))  # bat hat
```

```go
package main

import "fmt"

func main() {
    s := "cat"
    b := []byte(s)   // copy into a byte slice, which can change
    b[0] = 'b'
    r := []rune("café")
    r[3] = 'e'
    fmt.Println(string(b), string(r))
}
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

```go
package main

import (
    "fmt"
    "unicode"
)

func isPalindrome(s string) bool {
    var clean []rune
    for _, r := range s {
        if unicode.IsLetter(r) || unicode.IsDigit(r) {
            clean = append(clean, unicode.ToLower(r))
        }
    }
    for i, j := 0, len(clean)-1; i < j; i, j = i+1, j-1 {
        if clean[i] != clean[j] {
            return false
        }
    }
    return true
}

func isAnagram(a, b string) bool {
    if len(a) != len(b) {
        return false
    }
    count := map[rune]int{}
    for _, r := range a {
        count[r]++
    }
    for _, r := range b {
        count[r]--
        if count[r] < 0 {
            return false
        }
    }
    return true
}

func main() {
    fmt.Println(isPalindrome("A man, a plan, a canal: Panama"), isAnagram("listen", "silent"))
}
```

## Cost of string operations

| Operation | Cost |
| --- | --- |
| Length | O(1) |
| Index one character | O(1) (Go: by byte) |
| Slice of length k | O(k) in Python (copies); O(1) in Go (shares bytes) |
| Search / replace / split | O(n) |
| Concatenate in a loop | O(n²) total; use join / Builder for O(n) |

## Common mistakes

- **Python:** `s[0] = "x"` raises `TypeError`: strings cannot be changed.
- **Python:** `s.strip` without brackets refers to the method instead of calling it.
- **Go:** using `len(s)` as the number of characters in non-English text.
- **Go:** slicing in the middle of a multi-byte character produces broken text. Convert to `[]rune` first.
- **Go:** `strings.Split("", ",")` returns `[""]`, one empty string, not an empty slice.

## Practice

1. Count how often each word appears in a sentence, ignoring case and punctuation.
2. Reverse the words of a sentence: `"I love Go"` → `"Go love I"`.
3. Compress repeated letters: `"aaabcc"` → `"a3b1c2"`.
4. Check whether one string is a rotation of another (`"waterbottle"` and `"erbottlewat"`).
5. Find the first character that does not repeat.

## Interview questions

<details><summary>Why are strings immutable?</summary>

Immutable strings can be shared safely between variables and threads, used as dictionary or map keys, and cached. Their hash never changes, which hash tables rely on.
</details>

<details><summary>What is the difference between a byte and a rune in Go?</summary>

A `byte` (`uint8`) is one byte of the UTF-8 encoding. A `rune` (`int32`) is one Unicode character. English letters take one byte each; letters such as `é` or `₹` take two or three bytes but are one rune.
</details>

```quiz
[
  {"q": "What does len(\"héllo\") return in Go?", "options": ["5", "6", "10"], "answer": 1, "why": "é takes 2 bytes in UTF-8, and len counts bytes."},
  {"q": "What is \"Python\"[1:4] in Python?", "options": ["Pyth", "yth", "ytho"], "answer": 1, "why": "The slice includes index 1 and stops before index 4."},
  {"q": "What is the most efficient way to build a long string from many pieces in Go?", "options": ["s += piece in a loop", "strings.Builder", "fmt.Println"], "answer": 1, "why": "strings.Builder grows one buffer instead of copying the whole string each time."}
]
```
