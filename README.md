# Python and Go Academy

A free, static learning site with **two career tracks**, both starting from zero, and a **track for the interview**:

- **Applied AI Engineer (Python), 118 lessons**: foundations, the command line and Git, data structures, OOP, algorithms, 16 interview patterns (DSA by pattern), advanced Python, statistics, linear algebra, NumPy, pandas, SQL, machine learning with scikit-learn, deep learning with PyTorch, FastAPI and async, LLM engineering, search and RAG, LangChain and LangGraph, evaluation and safety, testing agents and releases, fine-tuning (LoRA, DPO, serving), MLOps (MLflow, Docker, Kubernetes, CI/CD, monitoring, a release to Azure with a cost limit, Databricks), AI system design, four portfolio projects, interview prep.
- **Backend Engineer (Go), 73 lessons**: foundations, the command line and Git, types and design, concurrency and testing, then one order system through the whole track: HTTP APIs, sign-in, PostgreSQL, Redis, production services, pub/sub (Google Cloud Pub/Sub with a free local stand-in), Docker and Kubernetes, Terraform, backend design and a capstone. Data structures and algorithms are an appendix.
- **Crack the Interview, 22 lessons**: the interview map, computer networks (3), operating systems (5: processes, scheduling, locks, memory, waiting), databases (5: SQL practice, indexes, transactions, modelling, NoSQL), system design (6: method, caches, shards, consistency, queues, URL shortener) and AI system design (2: LLM gateway, support agent). Each has an interactive picture, tested code, a task against the clock with a scoring sheet, and questions with answers.
- **Interactive pictures**: the journey of a URL, a packet and its envelopes, a TCP simulator in which you lose packets, a CPU scheduler, a race and a deadlock that you cause yourself, paging, a hash ring, a quorum, a queue in a rush hour, and a system lab where you raise the traffic and switch parts off. Each has its own link, such as `#visual-tcp`.
- **Problem set**: 100 coding problems in Python, grouped by pattern, with hints, tests and full solutions. Students solve them in the Code Lab, and a problem is marked as solved when all its tests pass.
- **Start here**: three routes (AI, backend, interview) with hours, a finish date, what can wait, and a list of topics such as MLOps. The hours are calculated from `content/toc.json`.
- **My queue**: students line up lessons and problems in their own order, and a bar at the bottom of the page leads to the next one. Works with or without an account.
- **Accounts (optional)**: sign in with Google to keep progress on every device. Off until you connect a database (see below).
- **Question bank**: every question from the lessons, with full answers. Filter by topic and level, mark questions, rate yourself, and run a timed mock interview (Python) or a timed quiz (Go).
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

## Accounts and saved progress (optional)

Without any setup, progress and the queue are kept in each student's browser. To let students sign in with Google and keep progress on every device, connect a free [Supabase](https://supabase.com) project (a hosted PostgreSQL database with a login service). It takes about 20 minutes, once.

**1. Create the database**

1. Create a project at supabase.com and choose a region near your students.
2. Open **SQL Editor**, paste all of `supabase/migrations/20261222000000_accounts.sql`, and press **Run**. It creates three tables with their security rules.
3. Do the same with `supabase/migrations/20261224000000_interview_track.sql`. It allows the interview track in the saved progress. Until then, progress in that track stays in the student's browser.

**2. Create the Google sign-in**

1. In Supabase, open **Authentication → Sign In / Providers → Google** and copy the **Callback URL**.
2. In [Google Cloud Console](https://console.cloud.google.com), create a project and fill in the consent screen (name, your email; the default email and profile access is enough). Publish the app, otherwise only the test users you list can sign in.
3. Create an **OAuth client ID** of type **Web application**. Under **Authorized redirect URIs**, paste the callback URL.
4. Put the client ID and the client secret in the Google page in Supabase and switch Google on. **The secret goes only there, never in this repository.**

**3. Close the other doors in Supabase**

1. **Authentication → URL Configuration**: set **Site URL** to your site, for example `https://amanpandadev-dev.github.io/python-go-academy/`, and add exactly the same address (with the final `/`) under **Redirect URLs**. Do not use wildcards.
2. **Authentication → Sign In / Providers**: switch **Email** off, so that Google is the only way in.

**4. Switch accounts on in the site**

Copy the project URL and the **publishable** key from the project's API settings, then run:

```bash
python3 tools/configure.py https://abcdefgh.supabase.co sb_publishable_your_key
git add assets/config.js index.html && git commit -m "Switch accounts on" && git push
```

Both values are public by design; the database rules protect the data. The script refuses secret keys. `python3 tools/configure.py --off` switches accounts off again.

Free Supabase projects are paused after about a week with little activity. The site keeps working from the browser's copy meanwhile, and you resume the project in the Supabase dashboard.

### How accounts are protected

| Risk | Protection |
| --- | --- |
| Reading or changing someone else's data | Row-level security in PostgreSQL: each request sees only the rows of the signed-in student, even when the API is called directly |
| Bad or oversized data | Checks on every column, 2,000 progress rows, 5,000 question rows and 200 queue items per student |
| Cross-site request forgery (CSRF) | The login is sent in an `Authorization` header by the page's own code. There is no cookie that another website could make the browser send |
| Sign-in links made by an attacker (login CSRF) | PKCE: a sign-in code works only in the browser that started that sign-in |
| Being sent to another website after sign-in | The login server returns only to the address in **Redirect URLs** |
| Script injection (XSS) | Content Security Policy: only scripts from this site run, inline scripts and `eval` are blocked, and the page can connect only to itself, the Go Playground and your Supabase project. Names are written as text |
| Python code that someone tells a student to paste | Python runs in a Web Worker, which cannot reach the page or its storage |
| Clickjacking | No account buttons when the site is shown inside another page |
| Shared computers | Signing out removes the account's progress from the browser, with an option to delete written code. Google always asks which account to use |

Limits to know about:

- After "Sign out on all devices" or a stolen login, an access token that was already issued keeps working for up to one hour. That is how Supabase tokens work; the time can be shortened in the Auth settings.
- All sites under one `github.io` address share the browser's storage. Another page that **you** publish under the same `<user>.github.io` could read the login, so do not host code you do not trust there, or give this site its own domain.

`supabase/tests/attack_test.py` tries to break the database rules through the API. Run it only against a local Supabase.

## How code runs

| Language | Where it runs | Notes |
| --- | --- | --- |
| Python | In the browser, with [Pyodide](https://pyodide.org) (CPython compiled to WebAssembly), in a Web Worker | The first run downloads about 10 MB, then it is cached. NumPy, pandas, scikit-learn and Pydantic are downloaded when a program imports them. Programs that call `asyncio.run(...)` run too, without step-by-step debugging. `input()` returns an empty string. Programs stop after 3 million lines (an endless-loop guard). |
| Go | The official [Go Playground](https://go.dev/play/) compiles and runs the code | Needs an internet connection. The Playground allows requests from other websites, so this works from GitHub Pages. Programs get the Playground's limits (no network, short run time). |

**Step-by-step debugging.** Python code is traced line by line with `sys.settrace` (see `assets/tracer.py`). Browsers cannot pause compiled Go, so Go step-through uses hand-written traces for the examples marked *(step-through)* in the Code Lab.

## Labels on the AI examples

The first line of an example can say where it runs. The page removes the line and shows a label.

| First line | Label | Meaning |
| --- | --- | --- |
| none | (Open in Code Lab button) | Runs in the browser; tested there |
| `# env: local` | Run on your computer (tested) | Was run with the library versions below |
| `# env: api` | Needs an API key (tested without a real model) | Was run against a local stand-in for the API; real replies differ |
| `# env: docs` | Run on your computer (not tested) | Written from the documentation |

Versions used in December 2026: anthropic 2.24, openai 3.73, langchain 1.7, langgraph 1.3, mcp 1.30, langfuse 5.3, opik 2.5, pydantic 2.14, scikit-learn 1.10, torch 2.16, fastapi 0.168.

## Project layout

```text
index.html                 the single page; views are switched with #links
assets/style.css           all styles (light and dark themes)
assets/home.js             the home page: a program in two languages, and the picture slider
assets/start.js            the "Start here" page: routes, hours, topics
assets/app.js              routing, the two courses, lessons, search, quizzes
assets/store.js            what the site remembers: progress, ratings, queue
assets/queue.js            the learning queue
assets/account.js          sign-in, sign-out, saving to the database, account page
assets/config.js           Supabase address and public key (empty = accounts off)
assets/pyrun.js            runs Python in a Web Worker
assets/vendor/             marked, highlight.js, CodeMirror, smooothy, supabase-js, served from this site
supabase/                  database tables, security rules, and their attack test
tools/configure.py         switches accounts on or off
assets/lab.js              Code Lab: editor, Python debugger, Go runner
assets/visuals.js          the interactive pictures: models (tested by tools/test_visuals.js) and drawing
assets/visuals-more.js     the pictures for operating systems and system design
assets/visuals-db.js       the SQL desk (tasks, solutions, checks) and the pictures for databases
assets/visuals-git.js      a small Git for the Git lesson, compared with the real git on 7,000 random commands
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
   - A lesson for the interview track gets `"only": "interview"` and `"for": "first"`, `"switch"` or `"both"`. Its file is shown as it is, with both languages.
   - A ` ```visual ` block with an id (`url-journey`, `packet`, `tcp`, `threads`, `scheduler`, `race`, `deadlock`, `paging`, `waiting`, `ring`, `quorum`, `queue`, `rounds`, `sqldesk`, `btree`, `isolation`, `normal`, `stores`, and the system labs `lab-web`, `lab-scale`, `lab-shortener`, `lab-gateway`, `lab-support`) shows an interactive picture. A new design for the system lab is one entry in `DESIGNS` in `assets/visuals.js`. Run `node tools/test_visuals.js` after a change.
   - A ` ```task ` block holds a task against the clock: `minutes: 25`, then lines such as `- [2] what earns two points`.
   - A ` ```questions ` block holds interview questions: a line `[B] Question?`, `[I] ...` or `[A] ...` (basic, intermediate, advanced), then the answer.
4. Run `python3 tools/build_questions.py` to update the question bank.
   - A ` ```problems ` block with a lesson id lists that lesson's problems.
   - If the Python and Go courses need completely different texts for one lesson, list it twice in `toc.json` with `"only"`, and give one of them a `"file"` name.
5. After changing a file in `assets/`, change the `?v=...` number in `index.html`, so that browsers load the new version.
6. Lesson ids become links: `#py-variables` in the Python course, `#go-variables` in the Go course and `#iv-layers` in the interview track, so use lowercase letters, digits and hyphens.

## Changing or adding a problem

Problems are written in `tools/problems/*.txt`; the format is described at the top of `tools/build_problems.py`. Run `python3 tools/build_problems.py`: it tests every solution, checks that the empty starter fails, and only then writes `content/problems.json`.

## Changing Code Lab examples

Edit `tools/build_lab_examples.py`, then run:

```bash
python3 tools/build_lab_examples.py
```

Python examples only need their code. Go examples can include a hand-written trace built with the small `Trace` helper in that file.

## Credits

Python in the browser by Pyodide (loaded from jsDelivr). Go compilation by the official Go Playground. Editor by CodeMirror 5, Markdown by marked, highlighting by highlight.js, the picture slider by smooothy, accounts by supabase-js; copies of these five are in `assets/vendor`.
