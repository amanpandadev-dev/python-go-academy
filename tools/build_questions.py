"""Collect the interview questions of every lesson into content/questions.json (used by the question bank).

Run after changing a lesson:  python3 tools/build_questions.py
Two formats are read: a ```questions block, and <details> under an "Interview questions" heading.
"""
import hashlib
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent / "content"
TRACKS = ("python", "go", "interview")
LEVEL = {"Beginner": "B", "Intermediate": "I", "Advanced": "A"}


def for_track(md, track):
    if track == "interview":
        return re.sub(r"```quiz\n.*?```", "", md, flags=re.S)
    other = "go" if track == "python" else "python"
    md = re.sub(rf"^:::[ \t]*(?:{other}|compare)[^\n]*\n.*?^:::[ \t]*$", "", md, flags=re.S | re.M)
    return re.sub(rf"```(?:quiz|quiz-\w+|{other})\n.*?```", "", md, flags=re.S)


def from_block(md):
    for block in re.findall(r"^```questions\n(.*?)^```", md, flags=re.S | re.M):
        for level, q, a in re.findall(r"^\[([BIA])\] ([^\n]+)\n(.*?)(?=^\[[BIA]\] |\Z)", block, flags=re.S | re.M):
            yield level, q.strip(), a.strip()


def from_details(md, level):
    for part in re.split(r"^## ", md, flags=re.M):
        if part.lower().startswith("interview questions"):
            for q, a in re.findall(r"<details><summary>(.*?)</summary>(.*?)</details>", part, flags=re.S):
                yield level, q.strip(), a.strip()


out = []
for part in json.loads((ROOT / "toc.json").read_text())["parts"]:
    for lesson in part["lessons"]:
        md = (ROOT / "lessons" / f"{lesson.get('file', lesson['id'])}.md").read_text()
        found = {t: [*from_block(for_track(md, t)), *from_details(for_track(md, t), LEVEL.get(lesson["level"], "I"))]
                 for t in TRACKS if (t in ("python", "go") if "only" not in lesson else lesson["only"] == t)}
        for track, items in found.items():
            for level, q, a in items:
                key = hashlib.sha1(f"{track}|{lesson['id']}|{q}".encode()).hexdigest()[:8]
                out.append({"id": key, "track": track, "part": part["id"], "lesson": lesson["id"],
                            "level": level, "q": q, "a": a})

assert len({x["id"] for x in out}) == len(out), "two questions share an id"
(ROOT / "questions.json").write_text(json.dumps(out, ensure_ascii=False, indent=0) + "\n")
print(len(out), "questions:", {t: sum(x["track"] == t for x in out) for t in TRACKS})
