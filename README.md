# Python and Go Academy

A free, static learning site with **two career tracks**, both starting from zero:

- **Applied AI Engineer (Python), 96 lessons**: foundations, data structures, OOP, algorithms, 16 interview patterns (DSA by pattern), advanced Python, statistics, linear algebra, NumPy, pandas, SQL, machine learning with scikit-learn, deep learning with PyTorch, FastAPI and async, LLM engineering, search and RAG, LangChain and LangGraph, evaluation and safety, interview prep.
- **Backend Engineer (Go), 54 lessons**: foundations, data structures, structs and interfaces, algorithms, concurrency and testing, interview prep. The backend parts (APIs, databases, distributed systems) are planned and listed on the track page.
- **Problem set**: 100 coding problems in Python, grouped by pattern, with hints, tests and full solutions. Students solve them in the Code Lab, and a problem is marked as solved when all its tests pass.
- **Question bank**: every interview question from the lessons, with full answers. Filter by topic and level, mark questions, rate yourself, and run a timed mock interview.
- **Code Lab**: run Python and Go in the browser. Python can be debugged step by step (breakpoints, variables, objects, call stack).
- **Playgrounds**: animated stack, queue, linked list, hash table, binary search tree, heap, graph BFS/DFS, sorting and binary search with matching Python and Go code, plus token sampling, RAG retrieval and the agent loop. The AI playgrounds use a scripted model, so the site never needs an API key.

It is plain HTML, CSS and JavaScript with **no build step**, so it runs on GitHub Pages as is.

## Publish on GitHub Pages

1. Push this folder to a GitHub repository (the files `index.html`, `assets/`, `content/` must be at the top level).
2. On GitHub, open the repository's **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, and press **Save**.
4. After a minute the site is live at `https://<your-user-name>.github.io/<repository-name>/`.

The empty `.nojekyll` file tells GitHub Pages to serve the files exactly as they are.

## Run it on your computer

The site loads lessons with `fetch`, which browsers block for files opened straight from disk. Start a small local server instead:

```bash
cd python-go-academy
python3 -m http.server 8000
# then open http://localhost:8000
```

## How code runs

| Language | Where it runs | Notes |
| --- | --- | --- |
| Python | In the browser, with [Pyodide](https://pyodide.org) (CPython compiled to WebAssembly) | The first run downloads about 10 MB, then it is cached. NumPy, pandas, scikit-learn and Pydantic are downloaded when a program imports them. Programs that call `asyncio.run(...)` run too, without step-by-step debugging. `input()` returns an empty string. Programs stop after 3 million lines (an endless-loop guard). |
| Go | The official [Go Playground](https://go.dev/play/) compiles and runs the code | Needs an internet connection. The Playground allows requests from other websites, so this works from GitHub Pages. Programs get the Playground's limits (no network, short run time). |

**Step-by-step debugging.** Python code is traced line by line with `sys.settrace` (see `assets/tracer.py`). Browsers cannot pause compiled Go, so Go step-through uses hand-written traces for the examples marked *(step-through)* in the Code Lab.

## Labels on the AI examples

The first line of an example can say where it runs. The page removes the line and shows a label.

| First line | Label | Meaning |
| --- | --- | --- |
| none | (Open in Code Lab button) | Runs in the browser; tested there |
| `# env: local` | Run on your computer · tested | Was run with the library versions below |
| `# env: api` | Needs an API key · tested without a real model | Was run against a local stand-in for the API; real replies differ |
| `# env: docs` | Run on your computer · not tested | Written from the documentation |

Versions used in December 2026: anthropic 2.24, openai 3.73, langchain 1.7, langgraph 1.3, mcp 1.30, langfuse 5.3, opik 2.5, pydantic 2.14, scikit-learn 1.10, torch 2.16, fastapi 0.168.

## Project layout

```text
index.html                 the single page; views are switched with #links
assets/style.css           all styles (light and dark themes)
assets/app.js              routing, the two courses, lessons, search, progress, quizzes
assets/lab.js              Code Lab: editor, Python debugger, Go runner
assets/viz.js              draws frames, objects and arrows for the debugger
assets/playgrounds.js      the data-structure playgrounds
assets/bank.js             question bank and mock interview
assets/problems.js         the problem set: list, question page, saved code, solved marks
assets/tracer.py           Python tracer used by the debugger (runs in Pyodide)
content/toc.json           the list of parts and lessons
content/lessons/*.md       one Markdown file per topic, with Python and Go sections
content/problems.json      the 100 problems (built by tools/build_problems.py)
content/questions.json     all interview questions (built by tools/build_questions.py)
content/lab-examples.json  Code Lab examples (built by tools/build_lab_examples.py)
tools/                     scripts that generate content
```

## Writing or editing a lesson

1. Add an entry to `content/toc.json` with an `id`, `title`, `level` and `mins`.
2. Create `content/lessons/<id>.md`. Do not repeat the title; the page shows it.
3. Write normal Markdown. One file serves both courses:
   - Text outside any section is shown in both courses (keep it language-neutral).
   - Lines between `::: python` and `:::` appear only in the Python course; `::: go` ... `:::` only in the Go course.
   - `::: compare` ... `:::` appears in both courses, folded into a "How the other language does it" box.
   - Code blocks of the other language are removed automatically outside compare boxes.
   - Course-specific quizzes use ` ```quiz-python ` and ` ```quiz-go `; a plain ` ```quiz ` shows in both.
   - A lesson for one course only gets `"only": "python"` (or `"go"`) in `toc.json`; a different title per course goes in `"titles": {"go": "..."}`.
   - Every Python and Go block gets **Copy** and **Open in Code Lab** buttons (except snippets that start with a `# file:` or `// file:` comment, which belong to a multi-file example). Go fragments without `package main` are wrapped into a full program automatically, and imports such as `fmt` and `strings` are added when used. Go refuses unused variables, so print what you declare.
   - A ` ```quiz ` block holds a JSON list of questions: `{"q": "...", "options": ["...", "..."], "answer": 0, "why": "..."}` (`answer` counts from 0).
   - `<details><summary>Question</summary> answer </details>` makes a fold-out answer.
   - A ` ```questions ` block holds interview questions: a line `[B] Question?`, `[I] ...` or `[A] ...` (basic, intermediate, advanced), then the answer.
4. Run `python3 tools/build_questions.py` to update the question bank.
   - A ` ```problems ` block with a lesson id lists that lesson's problems.
   - If the Python and Go courses need completely different texts for one lesson, list it twice in `toc.json` with `"only"`, and give one of them a `"file"` name.
5. Planned parts are listed under `"soon"` in `toc.json`. Remove an entry when its lessons are ready.
6. Lesson ids become links: `#py-variables` in the Python course and `#go-variables` in the Go course, so use lowercase letters, digits and hyphens.

## Changing or adding a problem

Problems are written in `tools/problems/*.txt`; the format is described at the top of `tools/build_problems.py`. Run `python3 tools/build_problems.py`: it tests every solution, checks that the empty starter fails, and only then writes `content/problems.json`.

## Changing Code Lab examples

Edit `tools/build_lab_examples.py`, then run:

```bash
python3 tools/build_lab_examples.py
```

Python examples only need their code. Go examples can include a hand-written trace built with the small `Trace` helper in that file.

## Credits

Python in the browser by Pyodide. Go compilation by the official Go Playground. Editor by CodeMirror 5, Markdown by marked, highlighting by highlight.js, all loaded from cdnjs and jsDelivr.
