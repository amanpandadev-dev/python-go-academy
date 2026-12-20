// app.js: routing, curriculum, lesson pages, search, progress and quizzes.
// Lessons are Markdown files in content/lessons/. The list of lessons lives in content/toc.json.
{
  const $ = id => document.getElementById(id);
  const esc = Viz.esc;
  let TOC = null, LESSONS = [], view = "home", lessonCache = {};

  // ---------- progress ----------
  let done = new Set();
  try { done = new Set(JSON.parse(localStorage.getItem("pga-done") || "[]")); } catch (e) {}
  const saveDone = () => { try { localStorage.setItem("pga-done", JSON.stringify([...done])); } catch (e) {} };

  // ---------- routing ----------
  const STATIC = ["home", "lab", "playgrounds"];
  function route() {
    const h = decodeURIComponent(location.hash.slice(1)) || "home";
    if (STATIC.includes(h)) show(h);
    else if (LESSONS.find(l => l.id === h)) { show("lesson"); openLesson(h); }
    else show("home");
    document.querySelectorAll("[data-nav]").forEach(a => {
      const on = a.dataset.nav === view || (view === "lesson" && a.dataset.nav === "home");
      on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
    });
    $("search-results").hidden = true;
  }
  function show(v) {
    view = v;
    document.querySelectorAll(".view").forEach(s => s.classList.toggle("on", s.dataset.view === v));
    if (v !== "lesson") window.scrollTo(0, 0);
    if (v === "home") drawHome();
    if (v === "lab") Lab.shown();
    if (v === "playgrounds") Playgrounds.init();
    document.title = v === "home" ? "Python and Go Academy" : v === "lab" ? "Code Lab | Python and Go Academy" : v === "playgrounds" ? "Playgrounds | Python and Go Academy" : document.title;
  }
  addEventListener("hashchange", route);

  // ---------- home ----------
  function drawHome() {
    if (!TOC) return;
    $("curriculum").innerHTML = TOC.parts.map(p => p.soon
      ? `<div class="part soon"><h3>${esc(p.title)}<span class="tag">${esc(p.soon)}</span></h3><p>${esc(p.blurb)}</p><ol>${p.topics.map(t => `<li>${esc(t)}</li>`).join("")}</ol></div>`
      : `<div class="part"><h3>${esc(p.title)}</h3><p>${esc(p.blurb)}</p><ol>${p.lessons.map(l => `<li><a href="#${l.id}"><i class="${done.has(l.id) ? "ok" : ""}"></i><span>${esc(l.title)}</span></a></li>`).join("")}</ol></div>`).join("");
    const n = LESSONS.filter(l => done.has(l.id)).length;
    $("prog-bar").style.width = (LESSONS.length ? n / LESSONS.length * 100 : 0) + "%";
    $("prog-text").textContent = `${n} of ${LESSONS.length} lessons finished`;
    const next = LESSONS.find(l => !done.has(l.id));
    $("continue-btn").textContent = n === 0 ? "Start the first lesson" : next ? `Continue: ${next.title}` : "Review the lessons";
    $("continue-btn").href = "#" + (next || LESSONS[0]).id;
  }

  // ---------- lessons ----------
  function drawToc(id) {
    $("toc").innerHTML = TOC.parts.filter(p => !p.soon).map(p => `<h4>${esc(p.title)}</h4>` + p.lessons.map(l =>
      `<a href="#${l.id}" ${l.id === id ? 'aria-current="page"' : ""}><i class="${done.has(l.id) ? "ok" : ""}"></i>${esc(l.title)}</a>`).join("")).join("");
  }
  async function getLesson(id) {
    if (!lessonCache[id]) lessonCache[id] = fetch(`content/lessons/${id}.md`).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); });
    return lessonCache[id];
  }
  async function openLesson(id) {
    const l = LESSONS.find(x => x.id === id), i = LESSONS.indexOf(l);
    drawToc(id);
    $("toc").classList.remove("open"); $("toc-toggle").setAttribute("aria-expanded", "false");
    $("crumb").textContent = l.part;
    $("lesson-title").textContent = l.title;
    $("lesson-meta").textContent = `${l.level} · about ${l.mins} minutes`;
    document.title = `${l.title} | Python and Go Academy`;
    $("lesson-body").innerHTML = `<p class="meta">Loading...</p>`;
    $("done").checked = done.has(id);
    $("done").onchange = e => { e.target.checked ? done.add(id) : done.delete(id); saveDone(); drawToc(id); };
    const prev = LESSONS[i - 1], next = LESSONS[i + 1];
    $("pager").innerHTML = (prev ? `<a href="#${prev.id}"><small>Previous</small>${esc(prev.title)}</a>` : "") + (next ? `<a class="nx" href="#${next.id}"><small>Next</small>${esc(next.title)}</a>` : "");
    window.scrollTo(0, 0);
    try {
      const md = await getLesson(id);
      if (location.hash.slice(1) !== id) return;
      $("lesson-body").innerHTML = marked.parse(md);
      enhance($("lesson-body"));
    } catch (e) {
      $("lesson-body").innerHTML = `<p>This lesson could not load. Check your connection and reload the page.</p>`;
    }
  }

  // Turn rendered Markdown into the site's code blocks, Python/Go pairs, tables and quizzes.
  function enhance(root) {
    root.querySelectorAll("table").forEach(t => { const w = document.createElement("div"); w.className = "tablewrap"; t.replaceWith(w); w.appendChild(t); });
    root.querySelectorAll("pre > code").forEach(code => {
      const pre = code.parentElement, m = /language-(\w+)/.exec(code.className || ""), lang = m ? m[1] : "";
      if (lang === "quiz") return quiz(pre, code.textContent);
      const box = document.createElement("div");
      box.className = "cb"; box.dataset.lang = lang;
      const label = { python: "Python", go: "Go", text: "Output", bash: "Terminal", sh: "Terminal" }[lang] || "";
      const runnable = lang === "python" || lang === "go";
      box.innerHTML = `<div class="cbh"><b>${label}</b><button data-act="copy">Copy</button>${runnable ? `<button data-act="lab">Open in Code Lab</button>` : ""}</div>`;
      pre.replaceWith(box); box.appendChild(pre);
      if (lang && hljs.getLanguage(lang)) hljs.highlightElement(code);
    });
    // pair a Python block with the Go block right after it
    root.querySelectorAll('.cb[data-lang="python"]').forEach(py => {
      const nx = py.nextElementSibling;
      if (nx && nx.classList.contains("cb") && nx.dataset.lang === "go") {
        const pair = document.createElement("div"); pair.className = "pair";
        py.replaceWith(pair); pair.append(py, nx);
      }
    });
    root.onclick = e => {
      const b = e.target.closest("button[data-act]"); if (!b) return;
      const box = b.closest(".cb"), src = box.querySelector("code").textContent;
      if (b.dataset.act === "copy") navigator.clipboard?.writeText(src).then(() => { b.textContent = "Copied"; setTimeout(() => b.textContent = "Copy", 1500); }, () => {});
      if (b.dataset.act === "lab") { const l = box.dataset.lang; Lab.open(l, l === "go" ? goProgram(src) : src); location.hash = "lab"; }
    };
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
      `<p class="meta" id="quiz-score" style="margin:16px 0 0"></p>`;
    pre.replaceWith(box);
    let score = 0, answered = 0;
    box.onclick = e => {
      const b = e.target.closest("button[data-j]"); if (!b) return;
      const qq = b.closest(".qq"), item = q[+qq.dataset.i]; if (qq.dataset.done) return;
      qq.dataset.done = 1; answered++;
      const right = +b.dataset.j === item.answer; if (right) score++;
      qq.querySelectorAll("button").forEach((x, j) => { if (j === item.answer) x.classList.add("right"); else if (x === b) x.classList.add("wrong"); });
      const why = qq.querySelector(".why"); why.hidden = false; why.textContent = (right ? "Correct. " : "Not quite. ") + (item.why || "");
      box.querySelector("#quiz-score").textContent = `Score: ${score} of ${answered}${answered === q.length ? " (all answered)" : ""}`;
    };
  }

  // ---------- search ----------
  let index = null;
  async function buildIndex() {
    if (index) return index;
    index = Promise.all(LESSONS.map(async l => {
      let text = "";
      try { text = await getLesson(l.id); } catch (e) {}
      return { ...l, text: text.replace(/```[\s\S]*?```/g, " ").replace(/[#*`>|_-]/g, " "), low: (l.title + " " + text).toLowerCase() };
    }));
    return index;
  }
  async function search(qs) {
    const q = qs.trim().toLowerCase(), box = $("search-results");
    if (q.length < 2) { box.hidden = true; return; }
    const idx = await buildIndex();
    const words = q.split(/\s+/);
    const hits = idx.map(l => {
      if (!words.every(w => l.low.includes(w))) return null;
      const score = (l.title.toLowerCase().includes(q) ? 100 : 0) + words.reduce((a, w) => a + l.low.split(w).length - 1, 0);
      const t = l.text.toLowerCase(), at = t.indexOf(words[0]);
      const snip = at >= 0 ? l.text.slice(Math.max(0, at - 40), at + 80).replace(/\s+/g, " ") : "";
      return { l, score, snip };
    }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 8);
    box.innerHTML = hits.length ? hits.map(h => `<a href="#${h.l.id}">${esc(h.l.title)}<small>${esc(h.l.part)}${h.snip ? " · ..." + esc(h.snip) + "..." : ""}</small></a>`).join("") : `<p>No lessons match "${esc(qs)}".</p>`;
    box.hidden = false;
  }
  let st = null;
  $("search").addEventListener("input", e => { clearTimeout(st); st = setTimeout(() => search(e.target.value), 150); });
  $("search").addEventListener("focus", () => buildIndex());
  $("search").addEventListener("keydown", e => {
    if (e.key === "Escape") { $("search-results").hidden = true; e.target.blur(); }
    if (e.key === "Enter") { const a = $("search-results").querySelector("a"); if (a) { location.hash = a.getAttribute("href").slice(1); e.target.value = ""; } }
  });
  $("search-results").addEventListener("click", () => { $("search").value = ""; $("search-results").hidden = true; });
  document.addEventListener("click", e => { if (!e.target.closest(".searchbox")) $("search-results").hidden = true; });
  addEventListener("keydown", e => { if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.activeElement.closest(".CodeMirror")) { e.preventDefault(); $("search").focus(); } });

  $("toc-toggle").onclick = () => { const o = $("toc").classList.toggle("open"); $("toc-toggle").setAttribute("aria-expanded", o); };

  // ---------- start ----------
  document.querySelectorAll(".heropair code").forEach(c => hljs.highlightElement(c));
  fetch("content/toc.json").then(r => r.json()).then(t => {
    TOC = t;
    LESSONS = t.parts.filter(p => !p.soon).flatMap(p => p.lessons.map(l => ({ ...l, part: p.title })));
    route();
  }).catch(() => { $("curriculum").innerHTML = "<p>The lesson list could not load. If you opened index.html straight from your disk, serve the folder instead (see README).</p>"; route(); });
}
