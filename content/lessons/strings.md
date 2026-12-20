Strings hold text. Strings are **immutable**: you never change a string in place, you build a new one.

::: python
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

## Common mistakes

- `s[0] = "x"` raises `TypeError`: strings cannot be changed.
- `s.upper()` returns a new string; `s.upper()` on its own line changes nothing. Write `s = s.upper()`.
- `s.strip` without brackets refers to the method instead of calling it.

## Practice

1. Count how often each word appears in a sentence, ignoring case and punctuation.
2. Reverse the words of a sentence: `"I love Python"` → `"Python love I"`.
3. Compress repeated letters: `"aaabcc"` → `"a3b1c2"`.
4. Check whether one string is a rotation of another (`"waterbottle"` and `"erbottlewat"`).
5. Find the first character that does not repeat.

## Interview questions

<details><summary>Why are Python strings immutable?</summary>

Immutable strings can be shared safely, used as dictionary keys, and cached (Python "interns" many small strings). Their hash never changes, which hash tables rely on.
</details>

```quiz-python
[
  {"q": "What is \"Python\"[1:4] in Python?", "options": ["Pyth", "yth", "ytho"], "answer": 1, "why": "The slice includes index 1 and stops before index 4."},
  {"q": "What is the fastest way to build a long string from many pieces?", "options": ["s += piece in a loop", "\"\".join(pieces)", "print each piece"], "answer": 1, "why": "join computes the total size once and copies each piece once."},
  {"q": "What does \"hello\".find(\"z\") return?", "options": ["None", "-1", "It raises ValueError"], "answer": 1, "why": "find returns -1 when missing; index raises ValueError."}
]
```
:::

::: go
## Indexing and slicing

A Go string is a read-only sequence of **bytes**, usually holding UTF-8 text. Indexing gives a byte; slicing gives a string. There are no negative indexes.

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

## Bytes, runes and Unicode

`len` counts **bytes**. Letters outside English take two to four bytes in UTF-8. Range over the string, or convert to `[]rune`, to work with characters.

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

## The strings package

| Task | Code |
| --- | --- |
| Upper / lower case | `strings.ToUpper(s)`, `strings.ToLower(s)` |
| Trim spaces | `strings.TrimSpace(s)`, `strings.Trim(s, "!")` |
| Contains | `strings.Contains(s, "ab")` |
| Starts / ends with | `strings.HasPrefix(s, "a")`, `strings.HasSuffix(s, ".go")` |
| Find position | `strings.Index(s, "a")` (-1 if missing) |
| Replace | `strings.ReplaceAll(s, "a", "b")` |
| Split / join | `strings.Split(s, ",")`, `strings.Fields(s)`, `strings.Join(parts, "-")` |
| Count, repeat | `strings.Count(s, "a")`, `strings.Repeat("ab", 3)` |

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

`s += x` in a loop copies the whole string each time. `strings.Builder` grows one buffer instead.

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

Convert to `[]byte` (for ASCII) or `[]rune` (for any text), change it, and convert back.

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
| Length, index one byte | O(1) |
| Substring `s[i:j]` | O(1) (shares the same bytes) |
| Contains, Index, Replace, Split | O(n) |
| Concatenate in a loop | O(n²) total; `strings.Builder` is O(n) |
| `[]rune(s)` | O(n) |

## Common mistakes

- Using `len(s)` as the number of characters in non-English text.
- Slicing in the middle of a multi-byte character produces broken text. Convert to `[]rune` first.
- `strings.Split("", ",")` returns `[""]`, one empty string, not an empty slice.
- Comparing case-insensitively with `ToLower` on both sides; `strings.EqualFold(a, b)` is simpler and faster.

## Practice

1. Count how often each word appears in a sentence, ignoring case and punctuation.
2. Reverse the words of a sentence: `"I love Go"` → `"Go love I"`.
3. Reverse a string that contains non-English letters correctly.
4. Compress repeated letters: `"aaabcc"` → `"a3b1c2"`.
5. Find the first character that does not repeat.

## Interview questions

<details><summary>What is the difference between a byte and a rune?</summary>

A `byte` (`uint8`) is one byte of the UTF-8 encoding. A `rune` (`int32`) is one Unicode character. English letters take one byte each; letters such as `é` or `₹` take two or three bytes but are one rune.
</details>

<details><summary>Why is taking a substring cheap in Go?</summary>

Strings are immutable, so `s[i:j]` can safely point into the same bytes instead of copying them. It is O(1). The catch: a tiny substring keeps the whole original string in memory.
</details>

```quiz-go
[
  {"q": "What does len(\"héllo\") return in Go?", "options": ["5", "6", "10"], "answer": 1, "why": "é takes 2 bytes in UTF-8, and len counts bytes."},
  {"q": "What is the most efficient way to build a long string from many pieces in Go?", "options": ["s += piece in a loop", "strings.Builder", "fmt.Println"], "answer": 1, "why": "strings.Builder grows one buffer instead of copying the whole string each time."},
  {"q": "What does for _, r := range s give you?", "options": ["Each byte", "Each rune (character)", "Each word"], "answer": 1, "why": "Ranging over a string decodes UTF-8 into runes."}
]
```
:::

::: compare
| | Python | Go |
| --- | --- | --- |
| Made of | Characters | Bytes (UTF-8) |
| `len("é")` | 1 | 2 |
| Last character | `s[-1]` | `s[len(s)-1:]` (bytes) |
| Methods | `s.upper()` | `strings.ToUpper(s)` |
| Build many pieces | `"".join(parts)` | `strings.Builder` |
:::
