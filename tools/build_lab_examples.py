"""Builds content/lab-examples.json for the Code Lab.

Python examples are traced for real by assets/tracer.py when a student presses Debug,
so only their code is stored. Go cannot be step-debugged in a browser, so each Go example
below carries a hand-written trace: the state of the program before each line runs.

Run from the repository root:  python3 tools/build_lab_examples.py
"""
import copy, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


# ---------- tiny helper for writing Go traces ----------
def P(v):
    """Encode a simple Go value for the visualizer."""
    if isinstance(v, bool):
        return {"p": "true" if v else "false", "k": "bool"}
    if isinstance(v, int):
        return {"p": str(v), "k": "int"}
    if isinstance(v, float):
        return {"p": repr(v), "k": "float"}
    if v is None:
        return {"p": "nil", "k": "NoneType"}
    if isinstance(v, str):
        return {"p": json.dumps(v), "k": "str"}
    if isinstance(v, tuple) and v[0] == "ref":
        return {"r": v[1]}
    if isinstance(v, tuple) and v[0] == "raw":
        return {"p": v[1], "k": v[2] if len(v) > 2 else "int"}
    raise ValueError(v)


def R(n):
    return ("ref", n)


class Trace:
    def __init__(self):
        self.frames = [["main()", []]]
        self.heap = {}
        self.out = ""
        self.steps = []

    def set(self, name, value, frame=-1):
        vs = self.frames[frame][1]
        for pair in vs:
            if pair[0] == name:
                pair[1] = P(value)
                return self
        vs.append([name, P(value)])
        return self

    def slice(self, oid, items, label="[]int slice"):
        self.heap[str(oid)] = {"t": "list", "label": label, "v": [P(x) for x in items]}
        return self

    def map(self, oid, pairs, label="map[string]int"):
        self.heap[str(oid)] = {"t": "dict", "label": label, "v": [[P(k), P(v)] for k, v in pairs]}
        return self

    def struct(self, oid, name, fields, label=None):
        self.heap[str(oid)] = {"t": "obj", "c": name, "label": label or name + " struct",
                               "v": [[k, P(v)] for k, v in fields]}
        return self

    def call(self, name):
        self.frames.append([name, []])
        return self

    def ret(self):
        self.frames.pop()
        return self

    def print(self, s):
        self.out += s + "\n"
        return self

    def snap(self, ln, ev="line", ret=None):
        fr = [{"n": n, "v": copy.deepcopy(v)} for n, v in self.frames]
        if ret is not None:
            fr[-1]["ret"] = P(ret)
        self.steps.append({"ln": ln, "ev": ev, "fr": fr, "h": copy.deepcopy(self.heap), "o": self.out})
        return self

    def end(self):
        last = copy.deepcopy(self.steps[-1])
        last["ev"] = "end"
        last["o"] = self.out
        last["fr"] = [{"n": n, "v": copy.deepcopy(v)} for n, v in self.frames]
        last["h"] = copy.deepcopy(self.heap)
        self.steps.append(last)
        return self.steps


# ---------- Go examples ----------
GO = []

code = """package main

import "fmt"

func main() {
    var age int
    var name string
    age = 21
    name = "Asha"
    height := 1.65
    isStudent := true
    fmt.Println(name, age, height, isStudent)
}"""
t = Trace().snap(6)
t.set("age", 0).snap(7).set("name", "").snap(8).set("age", 21).snap(9).set("name", "Asha").snap(10)
t.set("height", 1.65).snap(11).set("isStudent", True).snap(12).print("Asha 21 1.65 true")
GO.append({"id": "go-variables", "title": "Variables and zero values", "code": code, "steps": t.end(), "notes": {
    "6": "var declares a variable with a type. Go gives it the zero value for int: 0.",
    "7": "The zero value for a string is the empty string \"\".",
    "8": "Assign a new value with =.",
    "9": "Strings use double quotes in Go.",
    "10": ":= declares and assigns in one step. Go infers the type float64.",
    "11": "isStudent is inferred as bool.",
    "12": "fmt.Println prints its arguments separated by spaces."}})

code = """package main

import "fmt"

func main() {
    a := []int{1, 2, 3}
    b := a
    b[0] = 99
    c := make([]int, len(a))
    copy(c, a)
    c[1] = 50
    fmt.Println(a, b, c)
}"""
t = Trace().snap(6)
t.slice(1, [1, 2, 3]).set("a", R(1)).snap(7)
t.set("b", R(1)).snap(8)
t.slice(1, [99, 2, 3]).snap(9)
t.slice(2, [0, 0, 0]).set("c", R(2)).snap(10)
t.slice(2, [99, 2, 3]).snap(11)
t.slice(2, [99, 50, 3]).snap(12).print("[99 2 3] [99 2 3] [99 50 3]")
GO.append({"id": "go-slices", "title": "Slices share memory", "code": code, "steps": t.end(), "notes": {
    "6": "A slice is a view onto an array. a points to an array holding 1, 2, 3.",
    "7": "b := a copies the slice header only. Both slices see the SAME array.",
    "8": "Changing b[0] changes the shared array, so a sees 99 too.",
    "9": "make creates a new zero-filled array of length 3 for c.",
    "10": "copy fills c's own array with a's values.",
    "11": "c has its own array, so a and b do not change.",
    "12": "Slices print with square brackets and spaces."}})

code = """package main

import "fmt"

func main() {
    nums := []int{4, 7, 1}
    total := 0
    for i, n := range nums {
        total += n
        fmt.Println("index", i, "total", total)
    }
    fmt.Println("Sum:", total)
}"""
t = Trace().snap(6)
t.slice(1, [4, 7, 1]).set("nums", R(1)).snap(7).set("total", 0).snap(8)
tot = 0
for i, n in enumerate([4, 7, 1]):
    t.set("i", i).set("n", n).snap(9)
    tot += n
    t.set("total", tot).snap(10).print("index %d total %d" % (i, tot)).snap(8)
t.frames[0][1] = [p for p in t.frames[0][1] if p[0] not in ("i", "n")]
t.snap(12).print("Sum: 12")
GO.append({"id": "go-loop", "title": "for and range: adding numbers", "code": code, "steps": t.end(), "notes": {
    "6": "A slice of three ints.",
    "7": "total starts at 0.",
    "8": "range gives the index i and the value n for each item. i and n exist only inside the loop.",
    "9": "Add n to total.",
    "10": "Print progress each time round.",
    "12": "After the loop, i and n are gone: they were scoped to the loop."}})

code = """package main

import "fmt"

func area(length, width int) int {
    result := length * width
    return result
}

func divide(a, b int) (int, int) {
    return a / b, a % b
}

func main() {
    a := area(3, 4)
    q, r := divide(17, 5)
    fmt.Println(a, q, r)
}"""
t = Trace().snap(15)
t.call("area()").set("length", 3).set("width", 4).snap(6).set("result", 12).snap(7).snap(8, "return", 12).ret()
t.set("a", 12).snap(16)
t.call("divide()").set("a", 17).set("b", 5).snap(11)
s = t.snap(12, "return", ("raw", "3, 2"))
t.ret().set("q", 3).set("r", 2).snap(17).print("12 3 2")
GO.append({"id": "go-functions", "title": "Functions and multiple returns", "code": code, "steps": t.end(), "notes": {
    "15": "Calling area pushes a new frame with its own length and width.",
    "6": "result lives only inside area's frame.",
    "7": "return sends 12 back to main and the frame is removed.",
    "16": "divide returns two values; Go assigns them to q and r together.",
    "11": "17 / 5 is 3 with integer division, and 17 % 5 is 2.",
    "17": "Print all three results."}})

code = """package main

import "fmt"

type Account struct {
    Owner   string
    Balance int
}

func (a *Account) Deposit(amount int) {
    a.Balance += amount
}

func main() {
    acc := &Account{Owner: "Riya", Balance: 100}
    acc.Deposit(50)
    other := Account{Owner: "Om"}
    fmt.Println(acc.Owner, acc.Balance, other.Balance)
}"""
t = Trace().snap(15)
t.struct(1, "Account", [("Owner", "Riya"), ("Balance", 100)]).set("acc", R(1)).snap(16)
t.call("Deposit()").set("a", R(1)).set("amount", 50).snap(11)
t.struct(1, "Account", [("Owner", "Riya"), ("Balance", 150)]).snap(12, "return").ret()
t.snap(17)
t.struct(2, "Account", [("Owner", "Om"), ("Balance", 0)], "Account value").set("other", R(2)).snap(18)
t.print("Riya 150 0")
GO.append({"id": "go-structs", "title": "Structs and pointer methods", "code": code, "steps": t.end(), "notes": {
    "15": "&Account{...} creates a struct and gives back a pointer to it. acc is a *Account.",
    "16": "The method has a pointer receiver, so a points to the SAME struct as acc.",
    "11": "Changing a.Balance changes the struct acc points to.",
    "12": "Deposit returns nothing; its frame is removed.",
    "17": "other is a struct value. Balance was not given, so it gets the zero value 0.",
    "18": "acc.Balance is 150 because the method changed the shared struct."}})

code = """package main

import (
    "fmt"
    "strings"
)

func main() {
    text := "to be or not to be"
    counts := map[string]int{}
    for _, w := range strings.Fields(text) {
        counts[w]++
    }
    fmt.Println(counts)
}"""
t = Trace().snap(9)
t.set("text", "to be or not to be").snap(10)
t.map(1, []).set("counts", R(1)).snap(11)
c = {}
for w in "to be or not to be".split():
    t.set("w", w).snap(12)
    c[w] = c.get(w, 0) + 1
    t.map(1, list(c.items())).snap(11)
t.frames[0][1] = [p for p in t.frames[0][1] if p[0] != "w"]
t.snap(14).print("map[be:2 not:1 or:1 to:2]")
GO.append({"id": "go-maps", "title": "Maps: counting words", "code": code, "steps": t.end(), "notes": {
    "9": "A string to analyse.",
    "10": "An empty map from string keys to int values.",
    "11": "strings.Fields splits on spaces. _ ignores the index we do not need.",
    "12": "A missing key reads as 0, so counts[w]++ works even the first time.",
    "14": "fmt prints maps with keys in sorted order."}})

GO.append({"id": "go-errors", "title": "Errors are values", "code": """package main

import (
    "errors"
    "fmt"
    "strconv"
)

func divide(a, b float64) (float64, error) {
    if b == 0 {
        return 0, errors.New("cannot divide by zero")
    }
    return a / b, nil
}

func main() {
    if result, err := divide(10, 0); err != nil {
        fmt.Println("Error:", err)
    } else {
        fmt.Println("Result:", result)
    }

    n, err := strconv.Atoi("42x")
    fmt.Println(n, err)
}"""})

GO.append({"id": "go-goroutines", "title": "Goroutines and channels", "code": """package main

import (
    "fmt"
    "sync"
)

func square(n int, results chan<- int, wg *sync.WaitGroup) {
    defer wg.Done()
    results <- n * n
}

func main() {
    results := make(chan int, 5)
    var wg sync.WaitGroup
    for i := 1; i <= 5; i++ {
        wg.Add(1)
        go square(i, results, &wg)
    }
    wg.Wait()
    close(results)

    total := 0
    for r := range results {
        total += r
    }
    fmt.Println("Sum of squares:", total)
}"""})

GO.append({"id": "go-linkedlist", "title": "Linked list: build and reverse", "code": """package main

import "fmt"

type Node struct {
    Val  int
    Next *Node
}

func reverse(head *Node) *Node {
    var prev *Node
    cur := head
    for cur != nil {
        next := cur.Next
        cur.Next = prev
        prev = cur
        cur = next
    }
    return prev
}

func main() {
    head := &Node{1, &Node{2, &Node{3, nil}}}
    head = reverse(head)
    for n := head; n != nil; n = n.Next {
        fmt.Print(n.Val, " ")
    }
    fmt.Println()
}"""})

GO.append({"id": "go-sort", "title": "Sorting: bubble sort and sort.Ints", "code": """package main

import (
    "fmt"
    "sort"
)

func bubbleSort(arr []int) {
    n := len(arr)
    for i := 0; i < n; i++ {
        for j := 0; j < n-1-i; j++ {
            if arr[j] > arr[j+1] {
                arr[j], arr[j+1] = arr[j+1], arr[j]
            }
        }
    }
}

func main() {
    a := []int{5, 1, 4, 2}
    bubbleSort(a)
    fmt.Println(a)

    b := []int{9, 3, 7}
    sort.Ints(b)
    fmt.Println(b)
}"""})

# ---------- Python examples (traced live in the browser) ----------
PY = [
    {"id": "py-variables", "title": "Variables and types", "code": 'age = 21\nname = "Asha"\nheight = 1.65\nis_student = True\nprint(name, age, height, is_student)\nprint(type(age), type(name))\nage = age + 1\nprint("Next year:", age)'},
    {"id": "py-references", "title": "Names point to objects", "code": "a = [1, 2, 3]\nb = a\nb.append(4)\nc = a.copy()\nc.append(99)\nprint(a, b, c)"},
    {"id": "py-loop", "title": "for loop: adding numbers", "code": 'nums = [4, 7, 1]\ntotal = 0\nfor i, n in enumerate(nums):\n    total += n\n    print("index", i, "total", total)\nprint("Sum:", total)'},
    {"id": "py-functions", "title": "Functions and the call stack", "code": 'def area(length, width):\n    result = length * width\n    return result\n\ndef divide(a, b):\n    return a // b, a % b\n\na = area(3, 4)\nq, r = divide(17, 5)\nprint(a, q, r)'},
    {"id": "py-recursion", "title": "Recursion: factorial", "code": "def factorial(n):\n    if n <= 1:\n        return 1\n    return n * factorial(n - 1)\n\nprint(factorial(4))"},
    {"id": "py-class", "title": "Classes and objects", "code": 'class Account:\n    def __init__(self, owner, balance=0):\n        self.owner = owner\n        self.balance = balance\n\n    def deposit(self, amount):\n        self.balance += amount\n\nacc = Account("Riya", 100)\nacc.deposit(50)\nother = Account("Om")\nprint(acc.owner, acc.balance, other.balance)'},
    {"id": "py-dict", "title": "Dictionary: counting words", "code": 'text = "to be or not to be"\ncounts = {}\nfor w in text.split():\n    counts[w] = counts.get(w, 0) + 1\nprint(counts)'},
    {"id": "py-errors", "title": "Exceptions", "code": 'def divide(a, b):\n    if b == 0:\n        raise ValueError("cannot divide by zero")\n    return a / b\n\ntry:\n    print(divide(10, 0))\nexcept ValueError as e:\n    print("Error:", e)\n\ntry:\n    n = int("42x")\nexcept ValueError as e:\n    print(e)'},
    {"id": "py-stack", "title": "Stack: matching brackets", "code": 'def is_valid(s):\n    pairs = {")": "(", "]": "[", "}": "{"}\n    stack = []\n    for ch in s:\n        if ch in "([{":\n            stack.append(ch)\n        elif not stack or stack.pop() != pairs[ch]:\n            return False\n    return not stack\n\nprint(is_valid("{[()]}"), is_valid("(]"))'},
    {"id": "py-linkedlist", "title": "Linked list: build and reverse", "code": "class Node:\n    def __init__(self, val, next=None):\n        self.val = val\n        self.next = next\n\ndef reverse(head):\n    prev = None\n    cur = head\n    while cur:\n        nxt = cur.next\n        cur.next = prev\n        prev = cur\n        cur = nxt\n    return prev\n\nhead = Node(1, Node(2, Node(3)))\nhead = reverse(head)\nprint(head.val, head.next.val, head.next.next.val)"},
    {"id": "py-sort", "title": "Sorting: bubble sort and sorted()", "code": "def bubble_sort(arr):\n    n = len(arr)\n    for i in range(n):\n        for j in range(n - 1 - i):\n            if arr[j] > arr[j + 1]:\n                arr[j], arr[j + 1] = arr[j + 1], arr[j]\n\na = [5, 1, 4, 2]\nbubble_sort(a)\nprint(a)\nprint(sorted([9, 3, 7]))"},
    {"id": "py-binsearch", "title": "Binary search", "code": "def binary_search(arr, target):\n    lo, hi = 0, len(arr) - 1\n    while lo <= hi:\n        mid = (lo + hi) // 2\n        if arr[mid] == target:\n            return mid\n        if arr[mid] < target:\n            lo = mid + 1\n        else:\n            hi = mid - 1\n    return -1\n\nprint(binary_search([2, 5, 8, 12, 16, 23, 38], 23))"},
]

out = {"python": PY, "go": GO}
path = os.path.join(ROOT, "content", "lab-examples.json")
with open(path, "w") as f:
    json.dump(out, f, indent=1)
print("wrote", path, len(PY), "python,", len(GO), "go,", sum(1 for g in GO if "steps" in g), "go traces")
