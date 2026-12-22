"""Turn tools/problems/*.txt into content/problems.json, and test every solution first.

Run after changing a problem:  python3 tools/build_problems.py
Format:  @@ id | title | level E/M/H | lesson | setup (optional: list or tree)
         statement, then "?? hint", "!! idea", "$$ time | space", "==", solution, "==", tests as "call => expected".
         For a class: "~ Name(args); method(args); ... => [result of each method]"
"""
import contextlib
import io
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SETUP = {
    "": "",
    "list": '''class ListNode:
    def __init__(self, val=0, next=None):
        self.val, self.next = val, next

def build(values, loop=None):                 # Python list -> linked list (loop: position the end points to)
    nodes = [ListNode(v) for v in values]
    for a, b in zip(nodes, nodes[1:]):
        a.next = b
    if loop is not None:
        nodes[-1].next = nodes[loop]
    return nodes[0] if nodes else None

def to_list(node):                            # linked list -> Python list
    out = []
    while node and len(out) < 100:
        out.append(node.val)
        node = node.next
    return out

''',
    "tree": '''class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right

def tree(values):                             # level by level, None for a missing child
    nodes = [None if v is None else TreeNode(v) for v in values]
    children = iter(nodes[1:])
    for node in nodes:
        if node:
            node.left, node.right = next(children, None), next(children, None)
    return nodes[0] if nodes else None

def values(root):                             # tree -> list, level by level
    out, level = [], [root]
    while any(level):
        node = level.pop(0)
        out.append(node.val if node else None)
        level += [node.left, node.right] if node else []
    return out

''',
}
CHECK = '''
# ---------- tests: press Run ----------
def check(call, want):
    try:
        got = call()
    except Exception as e:
        got = f"{type(e).__name__}: {e}"
    check.n = getattr(check, "n", 0) + 1
    print(f"Test {check.n}: passed" if got == want else f"Test {check.n}: expected {want!r}, got {got!r}")

'''


STEPS = '''def play(thing, *steps):                    # calls the methods one after another, returns all results
    return [getattr(thing, name)(*args) for name, *args in steps]

'''


def case(line):
    """One test line -> (code for check, expected, how it is shown on the page)."""
    call, want = line.split(" => ")
    if not call.startswith("~ "):
        return call, want, f"{call}\n# {want}"
    make, *steps = call[2:].split("; ")
    parts = [re.fullmatch(r"(\w+)\((.*)\)", s).groups() for s in steps]
    code = f"play({make}, " + ", ".join(f'("{n}", {a})' if a else f'("{n}",)' for n, a in parts) + ")"
    shown = [f"x = {make}"] + [f"x.{s}" + ("" if r is None else f"  # {r}") for s, r in zip(steps, eval(want))]
    return code, want, "\n".join(shown)


def starter(solution):
    """Keep imports, class lines and signatures of the top-level names; empty the bodies."""
    out, in_class = [], False
    for line in solution.splitlines():
        if line.startswith(("import ", "from ")):
            out.append(line)
        elif line.startswith("class "):
            out += ["", line]
            in_class = True
        elif line.startswith("def "):
            out += ["", line, "    pass  # write your solution here"]
        elif in_class and re.match(r"    def ", line):
            out += [line, "        pass", ""]
    return "\n".join(out).strip("\n") + "\n"


def run(code):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        exec(compile(code, "problem", "exec"), {"__name__": "problem"})
    return buf.getvalue().splitlines()


problems = []
for path in sorted((ROOT / "tools" / "problems").glob("*.txt")):
    for block in re.split(r"^@@ ", path.read_text(), flags=re.M)[1:]:
        head, body = block.split("\n", 1)
        pid, title, level, lesson, *setup = [x.strip() for x in head.split("|")]
        text, solution, tests = re.split(r"^==\n", body, flags=re.M)
        m = re.fullmatch(r"(.*?)\n\?\? (.*?)\n!! (.*?)\n\$\$ (.*?) \| (.*?)\n", text, flags=re.S)
        assert m, f"{pid}: check the ?? !! $$ lines"
        setup = SETUP[setup[0] if setup else ""]
        cases = [case(t) for t in tests.strip().splitlines()]
        calls = CHECK + (STEPS if "\n~ " in "\n" + tests else "") + "\n".join(f"check(lambda: {c}, {w})" for c, w, _ in cases) + "\n"
        result = run(setup + solution + calls)
        assert len(result) == len(cases) >= 2 and all(r.endswith("passed") for r in result), (pid, result)
        first = starter(solution)
        blank = run(setup + first + calls)
        assert not all(r.endswith("passed") for r in blank), f"{pid}: the empty starter passes"
        problems.append({"id": pid, "title": title, "level": level, "lesson": lesson, "text": m[1], "hint": m[2],
                         "idea": m[3], "time": m[4], "space": m[5], "examples": [shown for _, _, shown in cases[:2]], "setup": setup,
                         "starter": first, "solution": solution.strip("\n"), "tests": calls})

assert len({p["id"] for p in problems}) == len(problems), "two problems share an id"
(ROOT / "content" / "problems.json").write_text(json.dumps(problems, ensure_ascii=False, indent=0) + "\n")
print(len(problems), "problems, all solutions pass:", {k: sum(p["level"] == k for p in problems) for k in "EMH"})
