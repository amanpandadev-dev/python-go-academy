# Python and Go Academy

A free, static learning site with **two separate courses, Python and Go**, from the first variable to data structures, OOP, algorithms, advanced features and interview prep:

- **Two courses, 58 lessons**: Foundations, Data structures, OOP and design, Algorithms, Advanced, and Interview prep (with 50 classic problems solved in both languages). Each lesson teaches one language at a time, with common mistakes, costs (Big-O), practice tasks, interview questions and a quiz, plus a folded "How the other language does it" box.
- **Code Lab**: run Python and Go in the browser. Python can be debugged step by step (breakpoints, variables, objects, call stack).
- **Playgrounds**: animated stack, queue, linked list, hash table, binary search tree, heap, graph BFS/DFS, sorting and binary search, each with matching Python and Go code.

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
| Python | In the browser, with [Pyodide](https://pyodide.org) (CPython compiled to WebAssembly) | The first run downloads about 10 MB, then it is cached. `input()` returns an empty string. Programs stop after 3 million lines (an endless-loop guard). |
| Go | The official [Go Playground](https://go.dev/play/) compiles and runs the code | Needs an internet connection. The Playground allows requests from other websites, so this works from GitHub Pages. Programs get the Playground's limits (no network, short run time). |

**Step-by-step debugging.** Python code is traced line by line with `sys.settrace` (see `assets/tracer.py`). Browsers cannot pause compiled Go, so Go step-through uses hand-written traces for the examples marked *(step-through)* in the Code Lab.

## Project layout

```text
index.html                 the single page; views are switched with #links
assets/style.css           all styles (light and dark themes)
assets/app.js              routing, the two courses, lessons, search, progress, quizzes
assets/lab.js              Code Lab: editor, Python debugger, Go runner
assets/viz.js              draws frames, objects and arrows for the debugger
assets/playgrounds.js      the data-structure playgrounds
assets/tracer.py           Python tracer used by the debugger (runs in Pyodide)
content/toc.json           the list of parts and lessons
content/lessons/*.md       one Markdown file per topic, with Python and Go sections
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
4. Lesson ids become links: `#py-variables` in the Python course and `#go-variables` in the Go course, so use lowercase letters, digits and hyphens.

## Changing Code Lab examples

Edit `tools/build_lab_examples.py`, then run:

```bash
python3 tools/build_lab_examples.py
```

Python examples only need their code. Go examples can include a hand-written trace built with the small `Trace` helper in that file.

## Credits

Python in the browser by Pyodide. Go compilation by the official Go Playground. Editor by CodeMirror 5, Markdown by marked, highlighting by highlight.js, all loaded from cdnjs and jsDelivr.
