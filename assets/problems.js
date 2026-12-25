// problems.js: the set of 100 coding problems: list, question page, saved code and solved marks.
// Problems come from content/problems.json, built and tested by tools/build_problems.py.
window.Problems = (() => {
  const $ = id => document.getElementById(id);
  const esc = Viz.esc;
  const LEVELS = { E: ["Easy", "B"], M: ["Medium", "I"], H: ["Hard", "A"] };
  let all = null, loading = null, ui = null, wired = false;
  const store = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const drafts = store("pga-probcode", {});

  function load() {
    return loading || (loading = fetch("content/problems.json", { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(p => { all = p; return p; }).catch(e => { loading = null; throw e; }));
  }
  const start = p => p.setup + p.starter + p.tests;
  const chip = p => `<span class="lv ${LEVELS[p.level][1]}">${LEVELS[p.level][0]}</span>`;
  const patternName = id => { if (id === "basics") return "Warm-up"; const l = ui.lesson(id); return l ? l.title : id; };
  const row = p => `<a class="prow" href="#problem-${p.id}"><i class="${Store.problem(p.id) ? "ok" : ""}"></i><span>${esc(p.title)}${Store.problem(p.id) ? `<em class="sr"> (solved)</em>` : ""}</span>${chip(p)}</a>`;
  const inOrder = () => { const o = ["basics", ...ui.order()]; return [...new Set(all.map(p => p.lesson))].sort((a, b) => o.indexOf(a) - o.indexOf(b)); };

  // ---------- list ----------
  function filtered() {
    const pat = $("prob-pattern").value, lev = $("prob-level").value, show = $("prob-show").value;
    const words = $("prob-find").value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return all.filter(p => (!pat || p.lesson === pat) && (!lev || p.level === lev) && (!show || Store.problem(p.id) === (show === "done"))
      && words.every(w => (p.title + " " + p.text).toLowerCase().includes(w)));
  }
  function draw() {
    const list = filtered();
    $("prob-count").textContent = `${list.length} problem${list.length === 1 ? "" : "s"}, ${Store.solvedCount()} of ${all.length} solved`;
    $("prob-items").innerHTML = inOrder().map(id => {
      const ps = list.filter(p => p.lesson === id); if (!ps.length) return "";
      const l = ui.lesson(id === "basics" ? "pattern-map" : id);
      return `<h2 class="phead">${esc(patternName(id))}${l ? ` <a href="${l.href}">Lesson</a>` : ""}</h2>${ps.map(row).join("")}`;
    }).join("") || `<p class="empty">No problems match. Change a filter or clear the search.</p>`;
    $("prob-random").disabled = !list.length;
  }
  const fail = el => { el.innerHTML = `<p class="empty">The problems could not load. Check your connection and reload the page.</p>`; };
  async function shown(u) {
    ui = u;
    $("prob-list").hidden = false; $("prob-one").hidden = true;
    if (!wired) {
      wired = true;
      for (const id of ["prob-pattern", "prob-level", "prob-show"]) $(id).onchange = () => all && draw();
      $("prob-find").oninput = () => all && draw();
      $("prob-random").onclick = () => { const l = filtered(), t = l.filter(p => !Store.problem(p.id)), s = t.length ? t : l; if (s.length) location.hash = "problem-" + s[Math.floor(Math.random() * s.length)].id; };
    }
    try { await load(); } catch (e) { return fail($("prob-items")); }
    if ($("prob-pattern").options.length < 2) $("prob-pattern").innerHTML = `<option value="">All patterns</option>` + inOrder().map(id => `<option value="${id}">${esc(patternName(id))}</option>`).join("");
    draw();
  }

  // ---------- one problem ----------
  async function open(id) {
    $("prob-list").hidden = true; const box = $("prob-one"); box.hidden = false; box.innerHTML = `<p class="meta">Loading...</p>`;
    try { await load(); } catch (e) { return fail(box); }
    if (location.hash !== "#problem-" + id) return;
    const p = all.find(x => x.id === id);
    if (!p) { location.replace("#problems"); return; }
    document.title = `${p.title} | Problem set`;
    const list = inOrder().flatMap(l => all.filter(x => x.lesson === l)), i = list.indexOf(p), prev = list[i - 1], next = list[i + 1];
    const l = ui.lesson(p.lesson === "basics" ? "pattern-map" : p.lesson);
    box.innerHTML = `<p class="crumb"><a href="#problems">Problem set</a><span>${esc(patternName(p.lesson))}</span></p><h1>${esc(p.title)}</h1><p class="meta">${chip(p)}</p>
      <div class="md">${marked.parse(p.text)}<h3>Examples</h3>${marked.parse("```python\n" + p.examples.join("\n\n") + "\n```")}</div>
      <div class="row"><button class="btn go" id="prob-go"></button><button class="btn" id="prob-reset">Start over</button></div>
      <div class="row done-row"><label class="check"><input type="checkbox" id="prob-done"> Solved</label><button class="btn" id="prob-queue"></button></div>
      <details class="bq"><summary>Hint</summary><div class="md">${marked.parse(p.hint)}</div></details>
      <details class="bq"><summary>Solution</summary><div class="md">${marked.parse(p.idea)}<p><b>Time</b> ${esc(p.time)}. <b>Memory</b> ${esc(p.space)}.</p>${marked.parse("```python\n" + p.solution + "\n```")}</div>
        <p><button class="btn" id="prob-run">Run this solution in the Code Lab</button></p></details>
      ${l ? `<p><a href="${l.href}">Read the lesson: ${esc(l.title)}</a></p>` : ""}
      <nav class="pager">${prev ? `<a href="#problem-${prev.id}"><small>Previous</small>${esc(prev.title)}</a>` : ""}${next ? `<a class="nx" href="#problem-${next.id}"><small>Next</small>${esc(next.title)}</a>` : ""}</nav>`;
    ui.enhance(box);
    box.querySelectorAll('[data-act="lab"]').forEach(b => b.remove()); // the buttons below add the tests and helpers
    const own = () => drafts[id] && drafts[id] !== start(p);
    const labels = () => { $("prob-go").textContent = own() ? "Continue your solution" : "Solve in the Code Lab"; $("prob-reset").hidden = !own(); };
    labels();
    $("prob-go").onclick = () => { Lab.open("python", drafts[id] || start(p), id); location.hash = "lab"; };
    $("prob-reset").onclick = () => { delete drafts[id]; put("pga-probcode", drafts); labels(); };
    $("prob-run").onclick = () => { Lab.open("python", p.setup + p.solution + "\n" + p.tests); location.hash = "lab"; };
    $("prob-done").checked = Store.problem(id);
    $("prob-done").onchange = e => mark(id, e.target.checked);
    Queue.show({ kind: "problem", track: "python", id }, $("prob-queue"));
    scrollTo(0, 0);
  }
  const mark = (id, on) => Store.setProblem(id, on);

  // ---------- called by the Code Lab ----------
  function keep(id, code) { drafts[id] = code; put("pga-probcode", drafts); }
  function result(id, out) {
    const lines = out.split("\n").filter(l => /^Test \d+: /.test(l)), ok = lines.filter(l => l.endsWith(": passed")).length;
    const p = all && all.find(x => x.id === id), want = p ? (p.tests.match(/^check\(/gm) || []).length : lines.length;
    if (ok && ok === lines.length && ok >= want) { mark(id, true); return "All tests passed. This problem is now marked as solved."; }
    return lines.length ? `${ok} of ${Math.max(want, lines.length)} tests passed.` : "The tests did not run. Keep the test lines at the end of the file.";
  }

  // ---------- a list inside a lesson ----------
  async function embed(pre, lesson, u) {
    ui = u;
    const box = document.createElement("div"); box.className = "plist"; pre.replaceWith(box);
    try { await load(); } catch (e) { return fail(box); }
    box.innerHTML = all.filter(p => p.lesson === lesson).map(row).join("");
  }
  Store.on(from => {                         // changed in another tab, by the queue or by the account
    if (from !== "here" && all && ui && wired) draw();
    const m = /^#problem-(.+)$/.exec(location.hash), box = $("prob-done"); if (m && box) box.checked = Store.problem(m[1]);
  });
  return { shown, open, embed, keep, result, load };
})();
