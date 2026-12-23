Strings hold text. Strings are **immutable**: you never change a string in place, you build a new one.

## The problem it solves

Names, addresses, web pages, log files, JSON: most data in the world is text. A **string** holds it. You will cut it, search in it, join it and compare it, and you should know two things about it that surprise almost every beginner in Go. It is made of bytes and not of letters. And it can never be changed.

**An analogy.** A string is like a printed page. You can read it, copy a part of it, or print a new page. But you cannot erase a letter on the paper. If you want to work on a text, you need a pencil and a draft. In Go, the draft is a `strings.Builder` or a slice of bytes or runes, and at the end you print it.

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

## Cutting text without counting

Beginners search for a position and then cut with numbers. `strings.Cut` does both, and it also tells you whether the separator was there:

```go
package main

import (
    "fmt"
    "strings"
)

func main() {
    user, domain, ok := strings.Cut("asha@example.com", "@")
    fmt.Println(user, domain, ok)

    line := "  name = Asha Rao  "
    key, value, _ := strings.Cut(line, "=")
    fmt.Printf("%q %q\n", strings.TrimSpace(key), strings.TrimSpace(value))

    fmt.Println(strings.TrimSuffix("photo.jpg", ".jpg"), strings.TrimPrefix("v1.2", "v"))
    fmt.Println(strings.TrimRight("photo.jpg", ".jpg"))
}
```

```text
asha example.com true
"name" "Asha Rao"
photo 1.2
photo
```

The last line is a trap. `TrimRight` removes *all characters from the list*, in any order, until one does not fit. With another file name, it could eat a part of the name too: `"ping.jpg"` would become `"pin"`. For a fixed ending, always use `TrimSuffix`.

## Comparing

`==` compares byte by byte, and is exact. For names typed by people, that is often too strict:

```go
package main

import (
    "fmt"
    "strings"
)

func main() {
    fmt.Println("Asha" == "asha", strings.EqualFold("Asha", "ASHA"))
    fmt.Println("apple" < "banana", "Zebra" < "apple", "10" < "9")
}
```

```text
false true
true true true
```

Texts are sorted by their bytes. All capital letters come before the small ones, and "10" comes before "9", because the comparison begins with the first character. Sort numbers as numbers.

## Why a Builder

Every `s += "x"` creates a new string and copies all of the old one. With 10 pieces, you do not notice it. With 100,000, it is billions of copied bytes:

```go
package main

import (
    "fmt"
    "strings"
)

func main() {
    copied := 0
    s := ""
    for range 2000 {
        copied += len(s) + 1
        s += "x"
    }
    fmt.Println("length", len(s), "- bytes copied:", copied)

    var b strings.Builder
    for i := range 3 {
        fmt.Fprintf(&b, "item %d;", i)
    }
    fmt.Println(b.String())
}
```

```text
length 2000 - bytes copied: 2001000
item 0;item 1;item 2;
```

Two million bytes were copied to build a text of two thousand. The builder writes into one growing buffer, so each byte moves only a few times.

## Bytes, runes and what people see

```go
package main

import (
    "fmt"
    "unicode/utf8"
)

func main() {
    for _, s := range []string{"tea", "né", "नम", "👍🏽"} {
        fmt.Printf("%-4s bytes %d, runes %d\n", s, len(s), utf8.RuneCountInString(s))
    }
    text := "नमस्ते"
    r := []rune(text)
    fmt.Printf("%s | %q\n", string(r[:2]), text[:2])
}
```

```text
tea  bytes 3, runes 3
né   bytes 3, runes 2
नम   bytes 6, runes 2
👍🏽   bytes 8, runes 2
नम | "\xe0\xa4"
```

Even a rune is not always what a person calls a letter. The thumb with a skin colour consists of two runes. If you cut a text for display, cut between runes at least, never between bytes. Otherwise a broken character appears: `�`.

## Real-world use: reading a log line

```go
package main

import (
    "fmt"
    "strings"
)

func main() {
    log := `2026-01-05 ERROR db: timeout after 3s
2026-01-05 INFO web: started
2026-01-06 ERROR web: page /cart not found`
    count := map[string]int{}
    for line := range strings.Lines(log) {
        fields := strings.Fields(line)
        if len(fields) < 3 || fields[1] != "ERROR" {
            continue
        }
        _, message, _ := strings.Cut(line, ": ")
        part := strings.TrimSuffix(fields[2], ":")
        count[part]++
        fmt.Printf("%s | %s\n", part, strings.TrimSpace(message))
    }
    fmt.Println(count)
}
```

```text
db | timeout after 3s
web | page /cart not found
map[db:1 web:1]
```

`strings.Lines` gives one line after the other, without building a list first. For more complicated patterns there is the package `regexp`. Try the simple functions first, since they are faster and easier to read.

## Common mistakes

- Using `len(s)` as the number of characters in non-English text.
- Slicing in the middle of a multi-byte character produces broken text. Convert to `[]rune` first.
- `strings.Split("", ",")` returns `[""]`, one empty string, not an empty slice.
- Comparing case-insensitively with `ToLower` on both sides; `strings.EqualFold(a, b)` is simpler and faster.

## Exercises

1. Count how often each word appears in a sentence, ignoring case and punctuation.
2. Reverse the words of a sentence: `"I love Go"` → `"Go love I"`.
3. Reverse a string that contains non-English letters correctly.
4. Compress repeated letters: `"aaabcc"` → `"a3b1c2"`.
5. Find the first character that does not repeat.

<details><summary>Solution to exercise 1</summary>

```go
package main

import (
    "fmt"
    "strings"
    "unicode"
)

func main() {
    text := "The cat saw the dog. The dog ran!"
    words := strings.FieldsFunc(strings.ToLower(text), func(r rune) bool {
        return !unicode.IsLetter(r)
    })
    count := map[string]int{}
    for _, w := range words {
        count[w]++
    }
    fmt.Println(count)
}
```

```text
map[cat:1 dog:2 ran:1 saw:1 the:3]
```

`FieldsFunc` splits wherever the function says yes: here at everything that is not a letter.

</details>

<details><summary>Solution to exercise 2</summary>

```go
package main

import (
    "fmt"
    "slices"
    "strings"
)

func main() {
    w := strings.Fields("I love Go")
    slices.Reverse(w)
    fmt.Println(strings.Join(w, " "))
}
```

```text
Go love I
```

</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import (
    "fmt"
    "slices"
)

func main() {
    r := []rune("héllo ñ")
    slices.Reverse(r)
    fmt.Println(string(r))
}
```

```text
ñ olléh
```

</details>

<details><summary>Solution to exercise 4</summary>

```go
package main

import (
    "fmt"
    "strings"
)

func compress(s string) string {
    var b strings.Builder
    r := []rune(s)
    for i := 0; i < len(r); {
        j := i
        for j < len(r) && r[j] == r[i] {
            j++
        }
        fmt.Fprintf(&b, "%c%d", r[i], j-i)
        i = j
    }
    return b.String()
}

func main() {
    fmt.Println(compress("aaabcc"))
}
```

```text
a3b1c2
```

`i` marks the beginning of a group, and `j` walks to its end.

</details>

<details><summary>Solution to exercise 5</summary>

```go
package main

import "fmt"

func firstSingle(s string) (rune, bool) {
    count := map[rune]int{}
    for _, r := range s {
        count[r]++
    }
    for _, r := range s {
        if count[r] == 1 {
            return r, true
        }
    }
    return 0, false
}

func main() {
    r, ok := firstSingle("swiss")
    fmt.Println(string(r), ok)
}
```

```text
w true
```

</details>

```questions
[B] Can you change a character in a Go string?
No, strings cannot be changed. Convert it into `[]rune` or `[]byte`, change that, and convert it back.
[B] What does s[0] return?
The first byte, not the first character. For letters outside of ASCII, that is only a part of the character.
[B] How do you check whether a text contains another one?
`strings.Contains(s, part)`. For the beginning and the end there are `HasPrefix` and `HasSuffix`.
[B] What is the difference between a byte and a rune?
A `byte` (`uint8`) is one byte of the UTF-8 encoding. A `rune` (`int32`) is one Unicode character. English letters take one byte each; letters such as `é` or `₹` take two or three bytes but are one rune.
[B] Why is taking a substring cheap in Go?
Strings are immutable, so `s[i:j]` can safely point into the same bytes instead of copying them. It is O(1). The catch: a tiny substring keeps the whole original string in memory.
[I] Why is += in a loop slow for strings?
Each step creates a new string and copies everything so far, so the work grows with the square of the length. Use `strings.Builder` or `strings.Join`.
[I] What is the difference between TrimRight and TrimSuffix?
`TrimSuffix` removes one exact ending. `TrimRight` removes any of the given characters as long as one is found at the end.
[A] What can go wrong when you keep a short substring of a huge string?
The substring points into the same memory, so the whole text stays alive. Use `strings.Clone` to keep only the small part.
```

```quiz
[
  {"q": "What does len(\"héllo\") return in Go?", "options": ["5", "6", "10"], "answer": 1, "why": "é takes 2 bytes in UTF-8, and len counts bytes."},
  {"q": "What is the most efficient way to build a long string from many pieces in Go?", "options": ["s += piece in a loop", "strings.Builder", "fmt.Println"], "answer": 1, "why": "strings.Builder grows one buffer instead of copying the whole string each time."},
  {"q": "What does for _, r := range s give you?", "options": ["Each byte", "Each rune (character)", "Each word"], "answer": 1, "why": "Ranging over a string decodes UTF-8 into runes."}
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
