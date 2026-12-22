// bank.js: the question bank (filters, marks, self-rating) and the timed mock interview.
// Questions come from content/questions.json, built from the lessons by tools/build_questions.py.
window.Bank = (() => {
  const $ = id => document.getElementById(id);
  const esc = Viz.esc;
  const LEVELS = { B: "Basic", I: "Intermediate", A: "Advanced" };
  const RATE = { good: "Got it", part: "Partly", miss: "Missed" };
  const PAGE = 20;
  let all = null, info = null, track = "python", limit = PAGE, mock = null, tick = null, wired = false;
  let saved = { marks: [], rate: {} };
  try { saved = { ...saved, ...JSON.parse(localStorage.getItem("pga-bank") || "{}") }; } catch (e) {}
  const save = () => { try { localStorage.setItem("pga-bank", JSON.stringify(saved)); } catch (e) {} };

  function filtered() {
    const part = $("bank-part").value, level = $("bank-level").value, show = $("bank-show").value;
    const words = $("bank-find").value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return all.filter(q => q.track === track && (!part || q.part === part) && (!level || q.level === level)
      && (show !== "mark" || saved.marks.includes(q.id)) && (show !== "weak" || ["miss", "part"].includes(saved.rate[q.id]))
      && words.every(w => (q.q + " " + q.a).toLowerCase().includes(w)));
  }
  const source = q => { const l = info.lesson(q.track, q.lesson); return l ? `<a href="${l.href}">Lesson: ${esc(l.title)}</a>` : ""; };
  const rater = q => `<span class="rate" role="group" aria-label="How did you do?">${Object.entries(RATE).map(([k, t]) => `<button data-rate="${k}" data-id="${q.id}" aria-pressed="${saved.rate[q.id] === k}">${t}</button>`).join("")}</span>`;
  const marker = q => { const on = saved.marks.includes(q.id); return `<button data-mark="${q.id}" aria-pressed="${on}">${on ? "Marked" : "Mark"}</button>`; };

  function draw() {
    const list = filtered();
    $("bank-count").textContent = `${list.length} question${list.length === 1 ? "" : "s"}`;
    $("bank-items").innerHTML = list.slice(0, limit).map(q => `<details class="bq"><summary><span class="lv ${q.level}">${LEVELS[q.level]}</span><span>${marked.parseInline(q.q)}</span></summary>
      <div class="ba md">${marked.parse(q.a)}</div><div class="bfoot">${rater(q)}${marker(q)}${source(q)}</div></details>`).join("")
      || `<p class="empty">No questions match. Change the topic or the level, or clear the search.</p>`;
    $("bank-more").hidden = list.length <= limit;
    $("mock-open").disabled = $("mock-start").disabled = !list.length;
  }
  function setTrack(t) {
    track = t; limit = PAGE;
    document.querySelectorAll(".bankbar [data-track]").forEach(b => { b.classList.toggle("on", b.dataset.track === t); b.setAttribute("aria-pressed", b.dataset.track === t); });
    const has = new Set(all.filter(q => q.track === t).map(q => q.part));
    $("bank-part").innerHTML = `<option value="">All topics</option>` + info.parts(t).filter(p => has.has(p.id)).map(p => `<option value="${p.id}">${esc(p.title.replace(/^Part \d+: /, ""))}</option>`).join("");
    draw();
  }
  function press(e) {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.rate) {
      const id = b.dataset.id;
      if (saved.rate[id] === b.dataset.rate) delete saved.rate[id]; else saved.rate[id] = b.dataset.rate;
      b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", saved.rate[id] === x.dataset.rate));
      save();
    }
    if (b.dataset.mark) {
      const id = b.dataset.mark, on = !saved.marks.includes(id);
      saved.marks = on ? [...saved.marks, id] : saved.marks.filter(x => x !== id);
      b.textContent = on ? "Marked" : "Mark"; b.setAttribute("aria-pressed", on); save();
    }
  }

  // ---------- mock interview ----------
  const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  function start() {
    const pool = filtered(), n = Math.min(+$("mock-n").value, pool.length);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    mock = { qs: pool.slice(0, n), i: 0, secs: +$("mock-t").value, res: [], notes: [] };
    $("bank-list").hidden = true; $("mock").hidden = false;
    ask();
  }
  function ask() {
    const q = mock.qs[mock.i];
    $("mock").innerHTML = `<p class="mhead"><span>Question ${mock.i + 1} of ${mock.qs.length}</span><b id="mock-clock" role="timer">${clock(mock.secs)}</b></p>
      <h2 tabindex="-1" id="mock-q">${marked.parseInline(q.q)}</h2><p><span class="lv ${q.level}">${LEVELS[q.level]}</span></p>
      <label class="sr" for="mock-note">Your notes</label><textarea id="mock-note" rows="5" placeholder="Answer aloud. You can also type key points here."></textarea>
      <div class="row"><button class="btn go" id="mock-reveal">Show the answer</button><button class="btn" id="mock-quit">End interview</button></div><div id="mock-ans"></div>`;
    $("mock-q").focus({ preventScroll: true }); scrollTo(0, 0);
    const end = Date.now() + mock.secs * 1000;
    clearInterval(tick);
    tick = setInterval(() => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000)), c = $("mock-clock");
      if (!c) return clearInterval(tick);
      c.textContent = left ? clock(left) : "Time is up"; c.classList.toggle("late", left <= 10);
      if (!left) clearInterval(tick);
    }, 250);
    $("mock-quit").onclick = finish;
    $("mock-reveal").onclick = () => {
      clearInterval(tick); mock.notes[mock.i] = $("mock-note").value;
      $("mock-reveal").hidden = true;
      $("mock-ans").innerHTML = `<div class="ba md">${marked.parse(q.a)}</div><p class="ratehint">How did you do?</p><div class="row">${Object.entries(RATE).map(([k, t]) => `<button class="btn" data-res="${k}">${t}</button>`).join("")}</div>`;
      $("mock-ans").onclick = e => {
        const r = e.target.closest("[data-res]"); if (!r) return;
        mock.res[mock.i] = saved.rate[q.id] = r.dataset.res; save();
        mock.i++; mock.i < mock.qs.length ? ask() : finish();
      };
    };
  }
  function finish() {
    clearInterval(tick);
    const n = k => mock.res.filter(r => r === k).length, total = mock.res.filter(Boolean).length;
    const again = mock.qs.map((q, i) => ({ q, r: mock.res[i] })).filter(x => x.r === "miss" || x.r === "part");
    $("mock").innerHTML = `<h2>${total ? `You answered ${n("good")} of ${total} well` : "Interview ended"}</h2>
      ${total ? `<p>Got it: ${n("good")}. Partly: ${n("part")}. Missed: ${n("miss")}.</p>` : `<p>You ended it before rating a question.</p>`}
      ${again.length ? `<h3>Read these again</h3><ul>${again.map(({ q }) => `<li>${marked.parseInline(q.q)}<br>${source(q)}</li>`).join("")}</ul>` : ""}
      <div class="row"><button class="btn go" id="mock-again">New interview</button><button class="btn" id="mock-back">Back to the questions</button></div>`;
    $("mock-again").onclick = start;
    $("mock-back").onclick = left;
    scrollTo(0, 0);
  }
  function left() {
    clearInterval(tick); if (!mock) return;
    mock = null; $("mock").hidden = true; $("mock").innerHTML = ""; $("bank-list").hidden = false;
    if (all) draw();
  }

  async function shown(t, lessonInfo) {
    info = lessonInfo;
    if (!wired) {
      wired = true;
      document.querySelectorAll(".bankbar [data-track]").forEach(b => b.onclick = () => all && setTrack(b.dataset.track));
      for (const id of ["bank-part", "bank-level", "bank-show"]) $(id).onchange = () => { limit = PAGE; if (all) draw(); };
      $("bank-find").oninput = () => { limit = PAGE; if (all) draw(); };
      $("bank-more").onclick = () => { limit += PAGE; draw(); };
      $("bank-items").onclick = press;
      $("mock-open").onclick = () => { $("bank-setup").hidden = !$("bank-setup").hidden; };
      $("mock-start").onclick = start;
      $("mock-open").disabled = true;
    }
    if (all) return;
    try {
      const r = await fetch("content/questions.json"); if (!r.ok) throw new Error(r.status);
      all = await r.json(); setTrack(t);
    } catch (e) { $("bank-items").innerHTML = `<p class="empty">The questions could not load. Check your connection and reload the page.</p>`; wired = true; }
  }
  return { shown, left, LEVELS };
})();
