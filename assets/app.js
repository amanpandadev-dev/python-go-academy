// app.js: two courses (Python and Go), routing, lesson pages, search, progress and quizzes.
// Lessons are Markdown files in content/lessons/. One file serves both courses:
//   ::: python ... :::   shown only in the Python course
//   ::: go ... :::       shown only in the Go course
//   ::: compare ... :::  shown in both, folded into a "How the other language does it" box
// Code blocks of the other language are removed outside compare boxes.
{
  const $ = id => document.getElementById(id);
  const esc = Viz.esc;
  const TRACKS = {
    python: { name: "Python", pre: "py", job: "Applied AI Engineer", lead: "Learn Python from zero, then data, machine learning and deep learning, then build with AI: LLM calls, RAG, agents with LangChain and LangGraph, evaluation and safety, MLOps and cloud, plus algorithms and interview prep. A label on examples that cannot run in the browser says where it runs and how it was checked.", other: "Go" },
    go: { name: "Go", pre: "go", job: "Backend Engineer", lead: "Learn Go from zero, then build one order system through the whole track: an API with PostgreSQL and Redis, events with pub/sub, Docker and Kubernetes, and the cloud described in Terraform. Every part goes from the first steps to what production needs. A label on examples that cannot run in the browser says where they run and how they were checked.", other: "Python" },
    interview: { name: "Interview", pre: "iv", job: "Crack the Interview", lead: "For your first job and for switching: computer networks, operating systems, databases and system design, with pictures you can play with. Every lesson has a sentence to say aloud, a worked example, a task against the clock with a scoring sheet, and questions with answers. Examples are in Python, some also in Go." },
  };
  let TOC = null, view = "home", track = "python", cache = {};
  try { const t = localStorage.getItem("pga-track"); if (TRACKS[t]) track = t; } catch (e) {}

  // ---------- lessons per course ----------
  const title = (l, t) => (l.titles && l.titles[t]) || l.title;
  const inTrack = (l, t) => l.only ? l.only === t : t !== "interview";
  const partsFor = t => TOC.parts.map(p => ({ ...p, lessons: p.lessons.filter(l => inTrack(l, t)) })).filter(p => p.lessons.length).map((p, i) => ({ ...p, title: /^Appendix/.test(p.title) ? p.title : `Part ${i + 1}: ${(p.titles && p.titles[t]) || p.title}` }));
  const listFor = t => partsFor(t).flatMap(p => p.lessons.map(l => ({ ...l, part: p.title, t: title(l, t) })));
  const hashOf = (t, id) => `#${TRACKS[t].pre}-${id}`;

  // ---------- progress ----------
  const setTrack = t => { track = t; try { localStorage.setItem("pga-track", t); } catch (e) {} $("search").placeholder = `Search ${TRACKS[t].name}`; };

  // ---------- routing ----------
  function route() {
    Queue.show(null);
    const h = decodeURIComponent(location.hash.slice(1)) || "home";
    const m = /^(py|go|iv)-(.+)$/.exec(h);
    if (h === "home" || h === "start" || h === "lab" || h === "playgrounds" || h === "questions" || h === "problems" || h === "queue" || (h === "account" && Account.on)) show(h);
    else if (h.startsWith("problem-")) { show("problems"); Problems.open(h.slice(8)); }
    else if (h.startsWith("visual-") && Visuals.has(h.slice(7))) { show("visual"); openVisual(h.slice(7)); }
    else if (h.startsWith("py-problems-")) { location.replace("#problems"); return; } // these pages became the problem set
    else if (/^go-(problems-|cheat-sheet$|complexity$|interview-tips$)/.test(h)) { location.replace("#go"); return; } // the Go track has no interview part any more
    else if (TRACKS[h]) { setTrack(h); show("track"); }
    else if (m && TOC) {
      const t = Object.keys(TRACKS).find(k => TRACKS[k].pre === m[1]), l = listFor(t).find(x => x.id === m[2]);
      const o = Object.keys(TRACKS).find(k => k !== t && listFor(k).some(x => x.id === m[2]));
      if (l) { setTrack(t); show("lesson"); openLesson(t, l); }
      else if (o) { location.replace(hashOf(o, m[2])); return; } // lesson exists only in the other course
      else show("home");
    } else if (TOC && listFor(track).find(x => x.id === h)) { location.replace(hashOf(track, h)); return; } // old links
    else show("home");
    document.querySelectorAll("[data-nav]").forEach(a => {
      const on = a.dataset.nav === view || ((view === "track" || view === "lesson") && a.dataset.nav === track);
      on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
    });
    $("search-results").hidden = true; menu(false);
  }
  const menu = open => { document.querySelector(".top").classList.toggle("open", open); $("menu").setAttribute("aria-expanded", open); };
  $("menu").onclick = () => menu($("menu").getAttribute("aria-expanded") !== "true");
  function show(v) {
    view = v;
    if (v === "queue") Queue.shown();
    if (v === "account") Account.shown();
    document.querySelectorAll(".view").forEach(s => s.classList.toggle("on", s.dataset.view === v));
    if (v !== "lesson") window.scrollTo(0, 0);
    if (v === "home") { drawHome(); Home.shown(); } else Home.left();
    if (v === "start" && TOC) Start.shown();
    if (v === "track") drawTrack();
    if (v === "lab") Lab.shown();
    if (v === "playgrounds") Playgrounds.init();
    if (v === "questions") Bank.shown(track, lessonInfo); else Bank.left();
    if (v === "problems") Problems.shown(problemUi);
    document.title = { home: "Python and Go Academy", start: "Start here | Python and Go Academy", lab: "Code Lab | Python and Go Academy", playgrounds: "Playgrounds | Python and Go Academy", questions: "Question bank | Python and Go Academy", problems: "Problem set | Python and Go Academy", queue: "My queue | Python and Go Academy", account: "Account | Python and Go Academy", track: `${TRACKS[track].name} course | Python and Go Academy` }[v] || document.title;
  }
  // Used by the question bank to name a question's part and link to its lesson.
  const lessonInfo = {
    parts: t => TOC ? partsFor(t).map(p => ({ id: p.id, title: p.title })) : [],
    lesson: (t, id) => { const l = TOC && listFor(t).find(x => x.id === id); return l ? { title: l.t, href: hashOf(t, id) } : null; },
  };
  const problemUi = {
    enhance: root => enhance(root),
    lesson: id => lessonInfo.lesson("python", id),
    order: () => TOC ? listFor("python").map(l => l.id) : [],
  };
  Queue.setup({ part: (t, id) => partsFor(t).find(p => p.id === id), lesson: (t, id) => TOC && listFor(t).find(l => l.id === id), href: hashOf, next: t => progress(t).list.filter(l => !Store.lesson(t, l.id)) });
  Start.setup({ parts: partsFor, solved: Store.solvedCount, finished: (t, id) => Store.lesson(t, id), href: hashOf, title: (t, l) => title(l, t), exists: h => { const t = Object.keys(TRACKS).find(k => TRACKS[k].pre === h.slice(0, 2)); return listFor(t).some(l => l.id === h.slice(3)); } });
  addEventListener("hashchange", route);
  Store.on(() => {                                          // keep the page in step with changes from the queue, other tabs and the account
    if (!TOC) return;
    if (view === "home") drawHome();
    if (view === "start") Start.draw();
    if (view === "track") drawTrack();
    if (view === "lesson") { const id = location.hash.replace(/^#(py|go|iv)-/, ""); $("done").checked = Store.lesson(track, id); drawToc(track, id); }
  });

  // ---------- home and course pages ----------
  function progress(t) {
    const list = listFor(t), n = list.filter(l => Store.lesson(t, l.id)).length, next = list.find(l => !Store.lesson(t, l.id));
    return { list, n, next };
  }
  function drawHome() {
    if (!TOC) return;
    for (const t in TRACKS) {
      const p = progress(t);
      $("prog-" + t).style.width = (p.n / p.list.length * 100) + "%";
      $("progt-" + t).textContent = `${p.n} of ${p.list.length} lessons`;
      $("cta-" + t).textContent = p.n === 0 ? `Start the ${TRACKS[t].name} track` : p.next ? `Continue: ${p.next.t}` : "Review the course";
    }
  }
  function drawTrack() {
    if (!TOC) return;
    const T = TRACKS[track], p = progress(track);
    $("track-crumb").textContent = `${T.name} track`;
    $("track-title").textContent = T.job;
    $("track-lead").textContent = T.lead;
    $("track-bar").style.width = (p.n / p.list.length * 100) + "%";
    $("track-prog").textContent = `${p.n} of ${p.list.length} lessons finished`;
    const nx = p.next || p.list[0];
    $("track-continue").textContent = p.n === 0 ? "Start the first lesson" : p.next ? `Continue: ${p.next.t}` : "Review the lessons";
    $("track-continue").href = hashOf(track, nx.id);
    $("curriculum").innerHTML = partsFor(track).map(pt => `<div class="part"><div class="parthead"><h3>${esc(pt.title)}</h3><p>${esc((pt.blurbs && pt.blurbs[track]) || pt.blurb)}</p><button class="linkbtn" data-part="${pt.id}">Add this part to my queue</button></div><ol>${pt.lessons.map(l =>
      `<li><a href="${hashOf(track, l.id)}"><i class="${Store.lesson(track, l.id) ? "ok" : ""}"></i><span>${esc(title(l, track))}</span></a></li>`).join("")}</ol></div>`).join("");
  }

  $("curriculum").addEventListener("click", e => { const b = e.target.closest("[data-part]"); if (b) Queue.addPart(track, b.dataset.part); });

  // ---------- lesson pages ----------
  function drawToc(t, id) {
    $("toc").innerHTML = `<h4><a href="#${t}" class="tochome">${TRACKS[t].job}</a></h4>` + partsFor(t).map(p => `<h4>${esc(p.title)}</h4>` + p.lessons.map(l =>
      `<a href="${hashOf(t, l.id)}" ${l.id === id ? 'aria-current="page"' : ""}><i class="${Store.lesson(t, l.id) ? "ok" : ""}"></i>${esc(title(l, t))}</a>`).join("")).join("");
    const box = $("toc"), cur = box.querySelector("[aria-current]");          // bring the current lesson into view
    if (cur && (cur.offsetTop < box.scrollTop || cur.offsetTop > box.scrollTop + box.clientHeight - 60)) box.scrollTop = cur.offsetTop - box.clientHeight / 3;
  }
  const getFile = id => cache[id] || (cache[id] = fetch(`content/lessons/${id}.md`, { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }));

  // Keep only what belongs to course t.
  function forTrack(md, t) {
    if (t === "interview") return md;                       // lessons of this track are written for it alone
    const other = t === "python" ? "go" : "python";
    const strip = s => s.replace(new RegExp("```(?:" + other + "|quiz-" + other + ")\\n[\\s\\S]*?```\\n?", "g"), "");
    let out = "", last = 0;
    const re = /^:::[ \t]*(python|go|compare)[^\n]*\n([\s\S]*?)^:::[ \t]*$/gm;
    let m;
    while ((m = re.exec(md))) {
      out += strip(md.slice(last, m.index));
      if (m[1] === t) out += strip(m[2]);
      else if (m[1] === "compare") out += `<details class="compare"><summary>How ${TRACKS[t].other} does it</summary>\n\n${m[2]}\n\n</details>\n`;
      last = re.lastIndex;
    }
    out += strip(md.slice(last));
    if (t === "go") out = out.replace(/^## Interview questions$/gm, "## Check yourself");
    return out.replace(new RegExp("```quiz-" + t + "\\n", "g"), "```quiz\n");
  }

  async function openLesson(t, l) {
    const list = listFor(t), i = list.findIndex(x => x.id === l.id);
    drawToc(t, l.id);
    $("toc").classList.remove("open"); $("toc-toggle").setAttribute("aria-expanded", "false");
    $("crumb").textContent = `${TRACKS[t].name} course, ${l.part}`;
    $("lesson-title").textContent = l.t;
    $("lesson-meta").textContent = `${l.for ? { first: "First job", switch: "Switching", both: "First job and switching" }[l.for] + ". " : ""}${l.level}, about ${l.mins} minutes`;
    document.title = `${l.t} | ${TRACKS[t].name} course`;
    $("lesson-body").innerHTML = `<p class="meta">Loading...</p>`;
    $("done").checked = Store.lesson(t, l.id);
    $("done").onchange = e => Store.setLesson(t, l.id, e.target.checked);
    Queue.show({ kind: "lesson", track: t, id: l.id }, $("lesson-queue"));
    $("report").href = `https://github.com/amanpandadev-dev/python-go-academy/issues/new?title=${encodeURIComponent(`Mistake in "${l.t}"`)}&body=${encodeURIComponent(`Lesson: ${location.href}\n\nWhat is wrong or unclear?\n\n`)}`;
    const prev = list[i - 1], next = list[i + 1];
    $("pager").innerHTML = (prev ? `<a href="${hashOf(t, prev.id)}"><small>Previous</small>${esc(prev.t)}</a>` : "") + (next ? `<a class="nx" href="${hashOf(t, next.id)}"><small>Next</small>${esc(next.t)}</a>` : "");
    window.scrollTo(0, 0);
    try {
      const md = forTrack(await getFile(l.file || l.id), t);
      if (location.hash !== hashOf(t, l.id)) return;
      $("lesson-body").innerHTML = marked.parse(md);
      enhance($("lesson-body"));
    } catch (e) {
      $("lesson-body").innerHTML = `<p>This lesson could not load. Check your connection and reload the page.</p>`;
    }
  }

  // Labels for examples that do not run in the browser (first line "# env: ..." in the lesson file).
  const ENV = {
    local: ["Run on your computer (tested)", "This example was run before publishing. It needs libraries that do not work in the browser."],
    api: ["Needs an API key (tested without a real model)", "The code was run against a local stand-in for the API, so the calls are checked, but a real model's replies will differ."],
    docs: ["Run on your computer (not tested)", "This example was written from the library's documentation and was not run."],
  };

  hljs.registerAliases("hcl", { languageName: "ini" });      // close enough for Terraform files
  function enhance(root) {
    root.querySelectorAll("table").forEach(t => { const w = document.createElement("div"); w.className = "tablewrap"; t.replaceWith(w); w.appendChild(t); });
    root.querySelectorAll("pre > code").forEach(code => {
      const pre = code.parentElement, m = /language-([\w-]+)/.exec(code.className || ""), lang = m ? m[1] : "";
      if (lang === "quiz") return quiz(pre, code.textContent);
      if (lang === "visual") { const el = document.createElement("div"); pre.replaceWith(el); return Visuals.mount(el, code.textContent.trim()); }
      if (lang === "task") return task(pre, code.textContent);
      if (lang === "problems") return Problems.embed(pre, code.textContent.trim(), problemUi);
      if (lang === "questions") return questions(pre, code.textContent);
      const env = /^(?:#|\/\/) env: (\w+)\n/.exec(code.textContent);           // where this example runs and how it was checked
      if (env) code.textContent = code.textContent.slice(env[0].length);
      const box = document.createElement("div");
      box.className = "cb"; box.dataset.lang = lang;
      const file = /^(?:#|\/\/) file: (\S+)\n/.exec(code.textContent);     // the file name moves into the title bar
      if (file) code.textContent = code.textContent.slice(file[0].length);
      const label = file ? file[1] : { python: "Python", go: "Go", text: "Output", bash: "Terminal", sh: "Terminal", yaml: "YAML", hcl: "Terraform", dockerfile: "Dockerfile", sql: "SQL", json: "JSON" }[lang] || "";
      const runnable = !env && (lang === "python" || lang === "go") && !file; // multi-file snippets cannot run alone
      box.innerHTML = `<div class="cbh"><b>${esc(label)}</b>${env && ENV[env[1]] ? `<span class="env ${env[1]}" title="${esc(ENV[env[1]][1])}">${ENV[env[1]][0]}</span>` : ""}<button data-act="copy">Copy</button>${runnable ? `<button data-act="lab">Open in Code Lab</button>` : ""}</div>`;
      pre.replaceWith(box); box.appendChild(pre);
      if (lang && hljs.getLanguage(lang)) hljs.highlightElement(code);
    });
    root.onclick = e => {
      const b = e.target.closest("button[data-act]"); if (!b) return;
      const box = b.closest(".cb"), src = box.querySelector("code").textContent;
      if (b.dataset.act === "copy") navigator.clipboard?.writeText(src).then(() => { b.textContent = "Copied"; setTimeout(() => b.textContent = "Copy", 1500); }, () => {});
      if (b.dataset.act === "lab") { const l = box.dataset.lang; Lab.open(l, l === "go" ? goProgram(src) : src); location.hash = "lab"; }
    };
  }

  // ---------- interview questions: "[B] question" lines followed by the answer ----------
  function questions(pre, text) {
    const box = document.createElement("div"); box.className = "ivq";
    const items = text.split(/^(?=\[[BIA]\] )/m).filter(x => x.trim()).map(x => {
      const m = /^\[([BIA])\] ([^\n]+)\n([\s\S]*)$/.exec(x);
      return `<details><summary><span class="lv ${m[1]}">${Bank.LEVELS[m[1]]}</span><span>${esc(m[2])}</span></summary>${marked.parse(m[3])}</details>`;
    });
    box.innerHTML = `<h2>${track === "go" ? "Check yourself" : "Interview questions"}</h2><p>Answer aloud before you open each one. All of them are also in the <a href="#questions">question bank</a>.</p>` + items.join("");
    pre.replaceWith(box);
  }

  // ---------- a task against the clock: "minutes: 25", then "- [2] what earns two points" ----------
  function task(pre, text) {
    const mins = +/minutes: (\d+)/.exec(text)[1], rows = [...text.matchAll(/^- \[(\d+)\] (.+)$/gm)], max = rows.reduce((a, r) => a + +r[1], 0);
    const box = document.createElement("div"); box.className = "task"; let left = mins * 60, end = 0, timer = null;
    box.innerHTML = `<div class="row"><b class="clock" role="timer">${mins}:00</b><button class="btn go" data-k="go">Start the clock</button><button class="btn" data-k="reset">Reset</button></div>
      <details><summary>Scoring sheet (open it when you have finished)</summary><p>Tick what you really said or wrote.</p>${rows.map(r => `<label class="check"><input type="checkbox" value="${r[1]}"><span>${marked.parseInline(r[2])}</span><b>${r[1]}</b></label>`).join("")}<p class="sum" aria-live="polite"></p></details>`;
    const clock = box.querySelector(".clock"), go = box.querySelector("[data-k=go]");
    const draw = () => { clock.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`; clock.classList.toggle("late", left === 0); go.textContent = timer ? "Pause" : left === mins * 60 ? "Start the clock" : "Go on"; go.disabled = left === 0; };
    const stop = () => { clearInterval(timer); timer = null; };
    go.onclick = () => { if (timer) stop(); else { end = Date.now() + left * 1000; timer = setInterval(() => { if (!box.isConnected) return stop(); left = Math.max(0, Math.round((end - Date.now()) / 1000)); if (!left) { stop(); toast("Time is up. Open the scoring sheet."); } draw(); }, 250); } draw(); };
    box.querySelector("[data-k=reset]").onclick = () => { stop(); left = mins * 60; draw(); };
    const sum = () => { const n = [...box.querySelectorAll("input:checked")].reduce((a, x) => a + +x.value, 0); box.querySelector(".sum").innerHTML = `<b>${n} of ${max} points.</b> ${n / max >= .75 ? "A strong answer." : n / max >= .5 ? "A good base. Repeat the task in three days." : "Read the lesson once more, then repeat the task tomorrow."}`; };
    box.onchange = sum; sum(); pre.replaceWith(box);
  }

  // ---------- one interactive picture on its own page: #visual-<id> ----------
  let picture = null;
  function openVisual(id) {
    const v = Visuals.info(id), l = ["interview", "python"].map(t => lessonInfo.lesson(t, v.lesson)).find(Boolean);
    document.title = `${v.title} | Python and Go Academy`;
    $("visual-lesson").innerHTML = l ? `This picture belongs to the lesson <a href="${l.href}">${esc(l.title)}</a>.` : "";
    if (picture === id) return; picture = id;
    const el = document.createElement("div"); el.id = "visual-one"; $("visual-one").replaceWith(el); Visuals.mount(el, id);
    $("visual-list").innerHTML = Visuals.ids().map(x => `<a class="btn" href="#visual-${x}" ${x === id ? 'aria-current="page"' : ""}>${esc(Visuals.info(x).title)}</a>`).join("");
  }

  // Make a Go fragment into a complete program the Go Playground can run.
  function goProgram(src) {
    if (/^package\s+\w+/m.test(src)) return src;
    const pkgs = ["fmt", "strings", "strconv", "sort", "errors", "math", "os", "unicode", "slices", "maps", "sync", "time"];
    const used = pkgs.filter(p => new RegExp("\\b" + p + "\\.").test(src));
    const imp = used.length === 0 ? "" : used.length === 1 ? `import "${used[0]}"\n\n` : `import (\n${used.map(p => `    "${p}"`).join("\n")}\n)\n\n`;
    if (/^(func|type|var|const)\s/m.test(src)) {
      const hasMain = /^func\s+main\s*\(/m.test(src);
      return `package main\n\n${imp}${src}${hasMain ? "" : "\n\nfunc main() {\n    // Call the code above here to try it.\n}"}\n`;
    }
    return `package main\n\n${imp}func main() {\n${src.split("\n").map(l => l ? "    " + l : l).join("\n")}\n}\n`;
  }

  // ---------- quizzes ----------
  function quiz(pre, text) {
    let q;
    try { q = JSON.parse(text); } catch (e) { pre.remove(); return; }
    const box = document.createElement("div"); box.className = "quiz";
    box.innerHTML = `<h3>Check yourself</h3>` + q.map((item, i) =>
      `<div class="qq" data-i="${i}"><p>${i + 1}. ${esc(item.q)}</p>${item.options.map((o, j) => `<button data-j="${j}">${esc(o)}</button>`).join("")}<div class="why" hidden></div></div>`).join("") +
      `<p class="meta qscore"></p>`;
    pre.replaceWith(box);
    let score = 0, answered = 0;
    box.onclick = e => {
      const b = e.target.closest("button[data-j]"); if (!b) return;
      const qq = b.closest(".qq"), item = q[+qq.dataset.i]; if (qq.dataset.done) return;
      qq.dataset.done = 1; answered++;
      const right = +b.dataset.j === item.answer; if (right) score++;
      qq.querySelectorAll("button").forEach((x, j) => { if (j === item.answer) x.classList.add("right"); else if (x === b) x.classList.add("wrong"); });
      const why = qq.querySelector(".why"); why.hidden = false; why.textContent = (right ? "Correct. " : "Not quite. ") + (item.why || "");
      box.querySelector(".qscore").textContent = `Score: ${score} of ${answered}${answered === q.length ? " (all answered)" : ""}`;
    };
  }

  // ---------- search (within the current course) ----------
  const indexes = {};
  function buildIndex(t) {
    if (indexes[t]) return indexes[t];
    return indexes[t] = Promise.all(listFor(t).map(async l => {
      let text = "";
      try { text = forTrack(await getFile(l.file || l.id), t); } catch (e) {}
      text = text.replace(/```[\s\S]*?```/g, " ").replace(/<[^>]+>/g, " ").replace(/[#*`>|_-]/g, " ");
      return { ...l, text, low: (l.t + " " + text).toLowerCase() };
    }));
  }
  async function search(qs) {
    const q = qs.trim().toLowerCase(), box = $("search-results");
    if (q.length < 2 || !TOC) { box.hidden = true; return; }
    const t = track, idx = await buildIndex(t), words = q.split(/\s+/);
    const hits = idx.map(l => {
      if (!words.every(w => l.low.includes(w))) return null;
      const score = (l.t.toLowerCase().includes(q) ? 100 : 0) + words.reduce((a, w) => a + l.low.split(w).length - 1, 0);
      const at = l.text.toLowerCase().indexOf(words[0]);
      return { l, score, snip: at >= 0 ? l.text.slice(Math.max(0, at - 40), at + 80).replace(/\s+/g, " ") : "" };
    }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 8);
    const near = Object.keys(TRACKS).filter(k => k !== t).flatMap(k => listFor(k).filter(l => words.every(w => (l.t + " " + l.part).toLowerCase().includes(w))).slice(0, 4).map(l => ({ k, l })));   // by name, in the other courses
    box.innerHTML = `<p>${TRACKS[t].name} course</p>` + (hits.length ? hits.map(h => `<a href="${hashOf(t, h.l.id)}">${esc(h.l.t)}<small>${esc(h.l.part)}${h.snip ? ": …" + esc(h.snip) + "…" : ""}</small></a>`).join("") : `<p>No lessons match "${esc(qs)}".</p>`) + (near.length ? `<p>Other courses</p>` + near.map(x => `<a href="${hashOf(x.k, x.l.id)}">${esc(x.l.t)}<small>${TRACKS[x.k].name} course, ${esc(x.l.part)}</small></a>`).join("") : "");
    box.hidden = false;
  }
  let st = null;
  $("search").addEventListener("input", e => { clearTimeout(st); st = setTimeout(() => search(e.target.value), 150); });
  $("search").addEventListener("focus", () => TOC && buildIndex(track));
  $("search").addEventListener("keydown", e => {
    if (e.key === "Escape") { $("search-results").hidden = true; e.target.blur(); }
    if (e.key === "Enter") { const a = $("search-results").querySelector("a"); if (a) { location.hash = a.getAttribute("href").slice(1); e.target.value = ""; } }
  });
  $("search-results").addEventListener("click", () => { $("search").value = ""; $("search-results").hidden = true; });
  document.addEventListener("click", e => { if (!e.target.closest(".searchbox")) $("search-results").hidden = true; });
  addEventListener("keydown", e => { if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.activeElement.closest(".CodeMirror")) { e.preventDefault(); $("search").focus(); } });
  $("toc-toggle").onclick = () => { const o = $("toc").classList.toggle("open"); $("toc-toggle").setAttribute("aria-expanded", o); };

  // ---------- start ----------
  setTrack(track);
  Home.setup();
  document.querySelectorAll(".course code").forEach(c => hljs.highlightElement(c));
  fetch("content/toc.json", { cache: "no-cache" }).then(r => r.json()).then(t => { TOC = t; route(); })
    .catch(() => { document.querySelector('[data-view="home"] .lead').textContent = "The lesson list could not load. If you opened index.html straight from your disk, serve the folder instead (see README)."; route(); });
}
