// visuals-more.js: interactive pictures for operating systems and system design. As in visuals.js, the models are kept
// apart from the drawing, so tools/test_visuals.js can test them without a browser.
const MoreModels = (() => {
  // ---------- CPU scheduling ----------
  // procs: [{ name, arrive, run }]. rule: "fcfs", "sjf" (never interrupted), "srtf" (shortest time left), "rr" (round robin with slice q).
  function schedule(procs, rule, q = 2) {
    const left = procs.map(p => p.run), first = [], done = [], slices = [], ready = [], came = new Set();
    let t = 0, cur = null, used = 0;
    const arrive = () => procs.map((p, i) => i).filter(i => !came.has(i) && procs[i].arrive <= t).sort((a, b) => procs[a].arrive - procs[b].arrive || a - b).forEach(i => { came.add(i); ready.push(i); });
    const pick = () => {
      if (!ready.length) return null;
      let k = 0; if (rule === "sjf" || rule === "srtf") ready.forEach((p, j) => { if (left[p] < left[ready[k]]) k = j; });
      return ready.splice(k, 1)[0];
    };
    while (done.filter(x => x !== undefined).length < procs.length && t < 1000) {
      arrive();
      if (cur !== null && rule === "rr" && used === q) { ready.push(cur); cur = null; }
      if (cur !== null && rule === "srtf" && ready.some(i => left[i] < left[cur])) { ready.push(cur); cur = null; }
      if (cur === null) { cur = pick(); used = 0; }
      const last = slices[slices.length - 1];
      if (last && last.p === cur && !(rule === "rr" && used === 0)) last.to = t + 1; else slices.push({ p: cur, from: t, to: t + 1 });
      if (cur !== null) { if (first[cur] === undefined) first[cur] = t; left[cur]--; used++; if (!left[cur]) { done[cur] = t + 1; cur = null; } }
      t++;
    }
    const rows = procs.map((p, i) => ({ name: p.name, end: done[i], around: done[i] - p.arrive, wait: done[i] - p.arrive - p.run, response: first[i] - p.arrive })), avg = k => rows.reduce((a, r) => a + r[k], 0) / rows.length;
    return { slices, rows, end: t, wait: avg("wait"), response: avg("response"), switches: slices.filter((s, i) => i && s.p !== null && slices[i - 1].p !== null && slices[i - 1].p !== s.p).length };
  }

  // ---------- two threads, one step at a time ----------
  // A program is a list of steps: ["read"], ["add"], ["write"], ["lock", "L1"], ["unlock", "L1"], ["work"].
  function threads(programs, seq, start = 0) {
    const st = { x: start, owner: {}, th: programs.map(() => ({ pc: 0, reg: null, waits: null })), log: [] };
    for (const i of seq) {
      const me = st.th[i], step = programs[i][me.pc]; if (!step) continue;
      const [op, lock] = step; me.waits = null;
      if (op === "lock") { if (st.owner[lock] !== undefined && st.owner[lock] !== i) { me.waits = lock; continue; } st.owner[lock] = i; }
      if (op === "unlock") delete st.owner[lock];
      if (op === "read") me.reg = st.x;
      if (op === "add") me.reg++;
      if (op === "write") st.x = me.reg;
      me.pc++; st.log.push([i, op]);
    }
    const end = programs.map((p, i) => st.th[i].pc >= p.length);
    const holds = i => Object.keys(st.owner).filter(l => st.owner[l] === i);
    // A circle: the thread waits for a lock whose owner waits for a lock of the first.
    const stuck = programs.length === 2 && [0, 1].every(i => st.th[i].waits && st.owner[st.th[i].waits] === 1 - i);
    return { ...st, end, holds, stuck };
  }
  const PLUS = [["read"], ["add"], ["write"]], SAFE = [["lock", "L"], ...PLUS, ["unlock", "L"]];
  const take = (a, b) => [["lock", a], ["lock", b], ["work"], ["unlock", b], ["unlock", a]];

  // ---------- memory: which page has to go? ----------
  function paging(refs, frames, rule) {
    let mem = []; const last = {}, steps = [];
    refs.forEach((p, i) => {
      const fault = !mem.includes(p); let out = null;
      if (fault) {
        if (mem.length === frames) {
          const next = q => { const k = refs.indexOf(q, i + 1); return k < 0 ? Infinity : k; };
          out = rule === "fifo" ? mem[0] : rule === "lru" ? mem.reduce((a, b) => last[b] < last[a] ? b : a) : mem.reduce((a, b) => next(b) > next(a) ? b : a);
          mem = mem.filter(q => q !== out);
        }
        mem = [...mem, p];                                   // oldest first
      }
      last[p] = i; steps.push({ page: p, fault, out, mem: [...mem] });
    });
    // Keep every page in its own row, so that the picture is easy to read.
    let rows = Array(frames).fill(null); for (const s of steps) { if (s.fault) { const k = s.out === null ? rows.indexOf(null) : rows.indexOf(s.out); rows = rows.map((v, j) => j === k ? s.page : v); } s.rows = rows; }
    return { steps, faults: steps.filter(s => s.fault).length };
  }

  // ---------- waiting for input: n requests on ONE processor core ----------
  // Each request: cpu, then wait (network, disk), then cpu. mode: "one" (one after the other), "threads" (one thread each), "loop" (one thread that never waits).
  function waiting({ n, cpu, wait, mode }) {
    const rows = Array.from({ length: n }, () => []); let t = 0;
    if (mode === "one") for (const r of rows) { r.push(["cpu", t, t + cpu], ["wait", t + cpu, t + cpu + wait], ["cpu", t + cpu + wait, t + 2 * cpu + wait]); t += 2 * cpu + wait; }
    else {
      const jobs = rows.map((r, i) => ({ i, at: 0, part: 0 }));
      while (jobs.length) {
        jobs.sort((a, b) => a.at - b.at || a.part - b.part || a.i - b.i); const j = jobs.shift(), from = Math.max(t, j.at);
        rows[j.i].push(["cpu", from, from + cpu]); t = from + cpu;
        if (j.part === 0) { rows[j.i].push(["wait", t, t + wait]); jobs.push({ i: j.i, at: t + wait, part: 1 }); }
      }
    }
    const end = Math.max(...rows.map(r => r[r.length - 1][2]));
    return { rows, end, busy: 2 * cpu * n / end, threads: mode === "threads" ? n : 1 };
  }

  // ---------- consistent hashing ----------
  function hash(text) { let h = 2166136261; for (const c of String(text)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); return (h ^ h >>> 16) >>> 0; }
  const ringPoints = (servers, v) => servers.flatMap(s => Array.from({ length: v }, (_, i) => ({ s, h: hash(`${s}#${i}`) }))).sort((a, b) => a.h - b.h);
  function owner(points, h) { let lo = 0, hi = points.length; while (lo < hi) { const m = (lo + hi) >> 1; points[m].h < h ? lo = m + 1 : hi = m; } return points[lo % points.length].s; }
  const KEYS = Array.from({ length: 2000 }, (_, i) => hash("user-" + i));
  function place(servers, v, way) { const pts = ringPoints(servers, v); return KEYS.map(h => way === "ring" ? owner(pts, h) : servers[h % servers.length]); }
  const moved = (a, b) => a.filter((s, i) => s !== b[i]).length / a.length;
  const share = (servers, placed) => servers.map(s => placed.filter(x => x === s).length / placed.length);

  // ---------- copies: write to W, read from R ----------
  // The worst case: a write reaches exactly W copies, and a read asks the R copies that know least.
  function quorumWrite({ copies, off, W }, version) {
    const up = copies.map((_, i) => i).filter(i => !off.includes(i)); if (up.length < W) return { ok: false, copies, asked: up };
    const asked = up.slice(0, W); return { ok: true, asked, copies: copies.map((v, i) => asked.includes(i) ? version : v) };
  }
  function quorumRead({ copies, off, R }) {
    const up = copies.map((_, i) => i).filter(i => !off.includes(i)); if (up.length < R) return { ok: false, asked: up };
    const asked = up.sort((a, b) => copies[a] - copies[b] || b - a).slice(0, R); return { ok: true, asked, value: Math.max(...asked.map(i => copies[i])) };
  }

  // ---------- a queue between a producer and workers ----------
  // rate: messages per second; during seconds 10 to 20 it is three times as high. Each worker does 10 per second.
  function queue({ rate, workers, partitions, seconds = 60 }) {
    const active = Math.min(workers, partitions), can = active * 10; let back = 0, max = 0, clear = null; const line = [0];
    for (let t = 0; t < seconds; t++) { back = Math.max(0, back + rate * (t >= 10 && t < 20 ? 3 : 1) - can); max = Math.max(max, back); if (t >= 20 && back === 0 && clear === null) clear = t + 1; line.push(back); }
    return { line, max, active, idle: workers - active, can, clear, left: back, delay: max / can };
  }
  return { schedule, threads, PLUS, SAFE, take, paging, waiting, hash, place, moved, share, ringPoints, quorumWrite, quorumRead, queue };
})();
if (typeof module !== "undefined") module.exports = MoreModels;

if (typeof window !== "undefined") (() => {
  const M = MoreModels, { frame, player, esc } = Visuals.kit, HUE = ["c0", "c1", "c2", "c3", "c4", "c5"];
  const pressed = (box, attr, v) => box.querySelectorAll(`[data-${attr}]`).forEach(b => b.setAttribute("aria-pressed", b.dataset[attr] === String(v)));
  const chips = (attr, list, v) => list.map(([k, t]) => `<button data-${attr}="${k}" aria-pressed="${k === String(v)}">${t}</button>`).join("");
  const one = x => Math.round(x * 10) / 10;

  // ---------- processes and threads ----------
  Visuals.add("threads", { title: "Processes and threads: what is shared?", lesson: "os-processes", make(el) {
    const box = frame(el, "threads", this.title, "Let a thread add 1. Then start another thread, and after that a second process. Who sees the change?");
    let ps, msg; const start = () => { ps = [{ id: 1, x: 0, t: 1 }]; msg = "One process with one thread. A new program always starts like this."; };
    function draw() {
      box.innerHTML = `<div class="procs">${ps.map((p, i) => `<div class="proc"><b>Process ${p.id}</b><div class="heap"><span>Memory of this process</span><code>x = ${p.x}</code></div><div class="ths">${Array.from({ length: p.t }, (_, k) => `<button data-add="${i}">Thread ${k + 1}<small>own stack</small><em>x + 1</em></button>`).join("")}</div>
        <div class="row"><button data-thread="${i}" ${p.t >= 3 ? "disabled" : ""}>New thread</button><button data-fork="${i}" ${ps.length >= 2 ? "disabled" : ""}>New process</button></div></div>`).join("")}</div><p class="vzmsg" aria-live="polite">${msg}</p><div class="vzc"><button data-reset>Start again</button></div>`;
    }
    box.onclick = e => {
      const b = e.target.closest("button"); if (!b) return; const d = b.dataset; let again = null;
      if (d.add) { const p = ps[d.add], other = ps.find(q => q !== p); p.x++; again = `[data-add="${d.add}"]`; msg = `Thread in process ${p.id}: x is now ${p.x}. ${p.t > 1 ? "All threads of this process see it at once, because they <b>share</b> the memory." : ""} ${other ? `Process ${other.id} still has x = ${other.x}. Its memory is separate.` : ""}`; }
      if (d.thread) { ps[d.thread].t++; again = `[data-thread="${d.thread}"]`; msg = "A new thread. It gets its own stack for local variables, and uses the same memory for everything else. That is cheap and quick, and dangerous when two threads change the same value."; }
      if (d.fork) { const p = ps[d.fork]; ps.push({ id: 2, x: p.x, t: 1 }); msg = `A second process. It starts with a <b>copy</b> (x = ${p.x}). From now on the two live apart. If one crashes, the other goes on.`; }
      if ("reset" in d) start(); draw(); (again && box.querySelector(again))?.focus();
    };
    start(); draw();
  } });

  // ---------- CPU scheduler ----------
  Visuals.add("scheduler", { title: "Who gets the processor next?", lesson: "os-scheduling", make(el) {
    const box = frame(el, "scheduler", this.title, "Choose a rule and compare the average waiting time. Change the numbers to build your own exam task."), RULES = { fcfs: "First come", sjf: "Shortest job", srtf: "Shortest time left", rr: "Round robin" };
    const SAY = { fcfs: "<b>First come, first served.</b> Simple and fair in order. One long job makes everybody behind it wait.", sjf: "<b>Shortest job first.</b> The shortest waiting job goes next, and nobody is interrupted. Good average, but long jobs may wait for ever.", srtf: "<b>Shortest remaining time first.</b> Like shortest job, but a new and shorter job may interrupt. This gives the lowest average waiting time.", rr: "<b>Round robin.</b> Everybody gets a small slice in turn. The waiting time is often longer, but everybody starts soon." };
    let ps, rule = "fcfs", q = 2; const start = () => { ps = [["A", 0, 7], ["B", 1, 3], ["C", 2, 1], ["D", 3, 4]].map(([name, arrive, run]) => ({ name, arrive, run })); };
    function draw() {
      const R = M.schedule(ps, rule, q), w = 344 / R.end; let h = "";
      R.slices.forEach(s => { const x = 8 + s.from * w, ww = (s.to - s.from) * w; h += s.p === null ? `<rect x="${x}" y="14" width="${ww}" height="44" class="idle"/>` : `<rect x="${x + .5}" y="14" width="${ww - 1}" height="44" rx="4" class="${HUE[s.p]}"/><text x="${x + ww / 2}" y="41" class="on">${ps[s.p].name}</text>`; });
      const ticks = new Set([0, ...R.slices.map(s => s.to)]); let lastX = -99; [...ticks].forEach(t => { const x = 8 + t * w; if (x - lastX > 11) { h += `<text x="${x}" y="72" class="tick">${t}</text>`; lastX = x; } });
      ps.forEach((p, i) => { const y = 88 + i * 15; h += `<text x="8" y="${y + 9}" class="nm">${p.name}</text><rect x="${22 + p.arrive * (330 / R.end)}" y="${y + 2}" width="${R.rows[i].around * 330 / R.end}" height="8" rx="4" class="wait"/>`; R.slices.filter(s => s.p === i).forEach(s => { h += `<rect x="${22 + s.from * 330 / R.end}" y="${y + 2}" width="${(s.to - s.from) * 330 / R.end}" height="8" rx="2" class="${HUE[i]}"/>`; }); });
      box.innerHTML = `<div class="vzc vztop">${chips("rule", Object.entries(RULES), rule)}</div><div class="labv"><svg viewBox="0 0 360 152" role="img" aria-label="${R.slices.map(s => `${s.p === null ? "nobody" : ps[s.p].name} from ${s.from} to ${s.to}`).join(", ")}">${h}</svg></div>
        <div class="kpi"><div><b>${one(R.wait)}</b><span>average wait</span></div><div><b>${one(R.response)}</b><span>until first turn</span></div><div><b>${R.switches}</b><span>changes</span></div></div><p class="vzmsg" aria-live="polite">${SAY[rule]}</p>
        <div class="tablewrap"><table class="sched"><thead><tr><th>Job</th><th>Arrives</th><th>Needs</th><th>Ends</th><th>Waits</th></tr></thead><tbody>${ps.map((p, i) => `<tr><td><i class="${HUE[i]}"></i>${p.name}</td>${["arrive", "run"].map(k => `<td><span class="pm"><button data-ch="${i},${k},-1" aria-label="${p.name} ${k} less" ${p[k] <= (k === "run" ? 1 : 0) ? "disabled" : ""}>−</button><b>${p[k]}</b><button data-ch="${i},${k},1" aria-label="${p.name} ${k} more" ${p[k] >= 9 ? "disabled" : ""}>+</button></span></td>`).join("")}<td>${R.rows[i].end}</td><td>${R.rows[i].wait}</td></tr>`).join("")}</tbody></table></div>
        <div class="vzc">${rule === "rr" ? `<span>Time slice:</span>${chips("q", [1, 2, 4, 8].map(x => [String(x), x]), q)}` : ""}<button data-reset>Reset</button></div>`;
    }
    box.onclick = e => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset; let f = null; if (d.rule) { rule = d.rule; f = `[data-rule="${rule}"]`; } if (d.q) { q = +d.q; f = `[data-q="${q}"]`; } if (d.ch) { const [i, k, by] = d.ch.split(","); ps[i][k] += +by; f = `[data-ch="${d.ch}"]`; } if ("reset" in d) { start(); f = "[data-reset]"; } draw(); let n = box.querySelector(f); if (n?.disabled) n = n.parentElement.querySelector("button:not(:disabled)"); n?.focus(); };
    start(); draw();
  } });

  // ---------- two threads: race and deadlock ----------
  const WORD = { read: "read x", add: "add 1", write: "write x", work: "do the work", lock: "take", unlock: "give back" };
  const LOCKS = { L: "the lock", L1: "lock 1", L2: "lock 2" };
  function duel(box, { opt, optText, programs, start, state, say }) {
    let on = false, seq = [];
    function draw() {
      const P = programs(on), S = M.threads(P, seq, start), text = say(S, on, seq);
      box.innerHTML = `<div class="duel">${P.map((prog, i) => `<div class="th ${S.th[i].waits ? "blocked" : ""}"><b>Thread ${"AB"[i]}</b><ol>${prog.map(([op, l], k) => `<li class="${k < S.th[i].pc ? "past" : k === S.th[i].pc ? "now" : ""}">${WORD[op]}${l ? " " + LOCKS[l] : ""}</li>`).join("")}</ol>${state(S, i)}<button class="main" data-s="${i}" ${S.end[i] ? "disabled" : ""}>${S.end[i] ? "Finished" : S.th[i].waits ? "Try again" : `Next step of ${"AB"[i]}`}</button></div>`).join("")}</div>${state(S)}
        <p class="vzmsg" aria-live="polite">${text}</p><div class="vzc"><label class="chk"><input type="checkbox" ${on ? "checked" : ""}> ${optText}</label><button data-undo ${seq.length ? "" : "disabled"}>One step back</button><button data-reset>Start again</button></div>`;
      box.querySelector("input").onchange = e => { on = e.target.checked; seq = []; draw(); box.querySelector("input").focus(); };
      box.querySelectorAll("button").forEach(b => b.onclick = () => { const d = b.dataset, f = d.s ? `[data-s="${d.s}"]` : "undo" in d ? "[data-undo]" : "[data-reset]"; if (d.s) seq.push(+d.s); else if ("undo" in d) seq.pop(); else seq = []; draw(); const n = box.querySelector(f); (n.disabled ? box.querySelector("[data-s]:not(:disabled)") || box.querySelector("[data-reset]") : n).focus(); });
    }
    draw();
  }
  Visuals.add("race", { title: "Two threads count, and one is lost", lesson: "os-locks", make(el) {
    duel(frame(el, "race", this.title, "Both threads want to do x = x + 1. You decide who may go next. Can you make the result wrong?"), {
      optText: "Use a lock", programs: on => on ? [M.SAFE, M.SAFE] : [M.PLUS, M.PLUS], start: 5,
      state: (S, i) => i === undefined ? `<div class="heap"><span>Shared memory</span><code>x = ${S.x}</code></div>` : `<p class="reg">Own note: <code>${S.th[i].reg ?? "empty"}</code></p>`,
      say: (S, on, seq) => { const w = S.th.findIndex(t => t.waits);
        if (w >= 0) return `Thread ${"AB"[w]} has to <b>wait</b>. The other thread has the lock.`;
        if (S.end.every(Boolean)) return S.x === 7 ? (on ? "x = 7, as it should be. With the lock, there is <b>no order</b> that gives a wrong result. Try to break it." : "x = 7, correct. This time you were lucky with the order. Start again and let both threads read before one writes.") : `<span class="red"><b>x = ${S.x}, but it should be 7.</b></span> Both read the same old value, so one of the two additions is lost. This is a <b>race condition</b>.`;
        return seq.length ? "Go on. Choose who may do the next step." : "x is 5. Two threads add 1 each, so the result should be 7."; } });
  } });
  Visuals.add("deadlock", { title: "Deadlock: nobody can go on", lesson: "os-locks", make(el) {
    duel(frame(el, "deadlock", this.title, "Each thread needs both locks for its work. Try to bring both threads to a stop."), {
      optText: "Same order for both threads", programs: on => [M.take("L1", "L2"), on ? M.take("L1", "L2") : M.take("L2", "L1")], start: 0,
      state: (S, i) => { if (i !== undefined) return `<p class="reg">Has: <code>${S.holds(i).map(l => LOCKS[l]).join(", ") || "nothing"}</code></p>`;
        const T = [[60, 60], [300, 60]], K = { L1: [180, 24], L2: [180, 96] }; let h = "";
        for (const l of ["L1", "L2"]) { const [x, y] = K[l], o = S.owner[l]; if (o !== undefined) { const s = o ? 1 : -1; h += `<path class="has" d="M${x + s * 24} ${y}L${T[o][0] - s * 24} ${T[o][1] + (y - 60) * .3}"/>`; } S.th.forEach((t, j) => { if (t.waits === l) { const s = j ? 1 : -1; h += `<path class="wants" d="M${T[j][0] - s * 24} ${T[j][1] + (y - 60) * .3}L${x + s * 24} ${y}"/>`; } }); }
        return `<div class="labv"><svg viewBox="0 0 360 120" role="img" aria-label="Who has and who wants which lock">${h}${T.map(([x, y], j) => `<circle cx="${x}" cy="${y}" r="22" class="${HUE[j]}"/><text x="${x}" y="${y + 5}" class="on">${"AB"[j]}</text>`).join("")}${Object.entries(K).map(([l, [x, y]]) => `<rect x="${x - 24}" y="${y - 14}" width="48" height="28" rx="6" class="lk"/><text x="${x}" y="${y + 4}" class="nm mid">${LOCKS[l]}</text>`).join("")}</svg></div><p class="wft">Full line: has the lock. Dashed line: waits for it.</p>`; },
      say: (S, on) => { const w = S.th.findIndex(t => t.waits);
        if (S.stuck) return `<span class="red"><b>Deadlock.</b></span> A waits for B, and B waits for A. The lines form a circle. No step is possible any more, today or tomorrow.`;
        if (w >= 0) return `Thread ${"AB"[w]} waits for ${LOCKS[S.th[w].waits]}. This is normal, as long as the other thread can finish.`;
        if (S.end.every(Boolean)) return on ? "Both have finished. If everybody takes the locks in the same order, a circle is impossible." : "Both have finished. This time. Start again: one step of A, one step of B, and so on.";
        return on ? "Both take lock 1 first, then lock 2. Try to stop them now." : "A takes lock 1 first. B takes lock 2 first."; } });
  } });

  // ---------- paging ----------
  Visuals.add("paging", { title: "Memory is full: which page has to go?", lesson: "os-memory", make(el) {
    const LISTS = { day: ["Everyday program", [1, 2, 3, 1, 4, 1, 2, 5, 1, 2, 3, 1]], bel: ["Strange list", [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5]] }, RULES = { fifo: "Oldest (FIFO)", lru: "Longest unused (LRU)", opt: "Best possible" };
    const box = frame(el, "paging", this.title, "The program asks for pages from left to right. Choose a rule and count the page faults."); let rule = "lru", list = "day", n = 3, R;
    box.innerHTML = `<div class="vzc vztop">${chips("rule", Object.entries(RULES), rule)}</div><div class="labv"></div><div class="kpi"></div><p class="vzmsg" aria-live="polite"></p><div class="vzp"></div><div class="vzc"><span>Room for:</span>${chips("n", [2, 3, 4].map(x => [String(x), x + " pages"]), n)}</div><div class="vzc">${chips("list", Object.entries(LISTS).map(([k, v]) => [k, v[0]]), list)}</div>`;
    const $ = s => box.querySelector(s), w = 27;
    function show(i) {
      let h = ""; const s = R.steps[i];
      R.steps.forEach((t, k) => { const x = 20 + k * w; h += `<text x="${x + 11}" y="16" class="nm mid ${k > i ? "later" : ""}">${t.page}</text>`; for (let r = 0; r < n; r++) { const v = k <= i ? t.rows[r] : null, hit = v === t.page; h += `<rect x="${x}" y="${26 + r * 26}" width="23" height="23" rx="5" class="${v === null ? "idle" : hit ? (t.fault ? "miss" : "good") : "lk"}"/>${v === null ? "" : `<text x="${x + 11.5}" y="${42 + r * 26}" class="mid ${hit ? "on" : "nm"}">${v}</text>`}`; } });
      h += `<rect x="${17 + i * w}" y="1" width="29" height="${28 + n * 26}" rx="7" class="here"/>`;
      $(".labv").innerHTML = `<svg viewBox="0 0 360 ${34 + n * 26}" role="img" aria-label="Pages in memory after each step">${h}</svg>`;
      const f = R.steps.slice(0, i + 1).filter(t => t.fault).length; $(".kpi").innerHTML = `<div class="bad"><b>${f}</b><span>page faults</span></div><div><b>${i + 1 - f}</b><span>found in memory</span></div><div><b>${R.faults}</b><span>faults at the end</span></div>`;
      $(".vzmsg").innerHTML = !s.fault ? `Page ${s.page} is in memory. Fast.` : s.out === null ? `Page ${s.page} is not in memory: <b>page fault</b>. There is still room, so it is loaded.` : `Page ${s.page} is not in memory: <b>page fault</b>. Page ${s.out} has to go, because ${rule === "fifo" ? "it was loaded first" : rule === "lru" ? "it was not used for the longest time" : "it is needed latest, or never again"}.`;
    }
    const pl = player($(".vzp"), () => R.steps.length, show, 1100);
    const redo = keep => { R = M.paging(LISTS[list][1], n, rule); pl.stop(); pl.go(keep ? pl.at() : 0, false); };
    box.addEventListener("click", e => { const b = e.target.closest("[data-rule],[data-n],[data-list]"); if (!b) return; const d = b.dataset; if (d.rule) pressed(box, "rule", rule = d.rule); if (d.n) { n = +d.n; pressed(box, "n", n); } if (d.list) pressed(box, "list", list = d.list); redo(true); }); redo();
  } });

  // ---------- waiting for input ----------
  Visuals.add("waiting", { title: "Six requests, one processor core", lesson: "os-io", make(el) {
    const box = frame(el, "waiting", this.title, "Coloured: the processor works. Grey: the request waits for the database. Choose how the server deals with waiting."), MODES = { one: "One after the other", threads: "A thread for each", loop: "Event loop" };
    let mode = "one", cpu = 5;
    box.innerHTML = `<div class="vzc vztop">${chips("mode", Object.entries(MODES), mode)}</div><div class="labv"></div><div class="kpi" aria-live="polite"></div><p class="vzmsg" aria-live="polite"></p><div class="vzc"><label>Processor work per request: <output></output><input type="range" min="1" max="50" value="${cpu}"></label></div>`;
    const $ = s => box.querySelector(s);
    function draw() {
      const R = M.waiting({ n: 6, cpu, wait: 90, mode }), full = M.waiting({ n: 6, cpu, wait: 90, mode: "one" }).end, w = 336 / full;
      $(".labv").innerHTML = `<svg viewBox="0 0 360 132" role="img" aria-label="All six requests are finished after ${R.end} milliseconds">${R.rows.map((r, i) => r.map(([k, a, b]) => `<rect x="${12 + a * w}" y="${8 + i * 19}" width="${Math.max(1, (b - a) * w)}" height="13" rx="2" class="${k === "cpu" ? HUE[i] : "idle"}"/>`).join("")).join("")}<path class="lineend" d="M${12 + R.end * w} 4V122"/></svg>`;
      $("output").textContent = `${2 * cpu} ms, and 90 ms of waiting`; $(".kpi").innerHTML = `<div><b>${R.end} ms</b><span>until all six are done</span></div><div><b>${Math.round(R.busy * 100)}%</b><span>processor busy</span></div><div><b>${R.threads}</b><span>thread${R.threads > 1 ? "s" : ""}</span></div>`;
      $(".vzmsg").innerHTML = mode === "one" ? "While one request waits for the database, <b>nobody</b> works. The processor is free most of the time." : cpu > 25 ? "Now the requests need much more work. One core can do only one thing at a time, so neither threads nor an event loop help much. You need more cores." : mode === "threads" ? "A waiting thread sleeps, and another one works. Six threads are no problem. Ten thousand need a lot of memory and many switches." : "As fast as with threads, but with <b>one</b> thread. It starts a request, notes what to do later, and takes the next one.";
    }
    box.addEventListener("click", e => { const b = e.target.closest("[data-mode]"); if (b) { pressed(box, "mode", mode = b.dataset.mode); draw(); } }); $("input").oninput = e => { cpu = +e.target.value; draw(); }; draw();
  } });

  // ---------- consistent hashing ----------
  Visuals.add("ring", { title: "Add a server: how much data moves?", lesson: "sd-sharding", make(el) {
    const box = frame(el, "ring", this.title, "2,000 keys live on these servers. Add or remove one, and compare the two ways."), ALL = ["A", "B", "C", "D", "E", "F"]; let list = ["A", "B", "C"], way = "mod", v = 1, last = null;
    box.innerHTML = `<div class="vzc vztop">${chips("way", [["mod", "hash % servers"], ["ring", "Hash ring"]], way)}</div><div class="ringrow"><div class="labv"></div><div class="ringbars"></div></div><p class="vzmsg" aria-live="polite"></p><div class="vzc"><button class="main" data-add>Add a server</button><button data-del>Remove a server</button></div><div class="vzc pts"><span>Points per server:</span>${chips("v", [1, 10, 100].map(x => [String(x), x]), v)}</div>`;
    const $ = s => box.querySelector(s), xy = (h, r) => { const a = h / 2 ** 32 * 2 * Math.PI - Math.PI / 2; return [100 + r * Math.cos(a), 100 + r * Math.sin(a)]; };
    function draw() {
      const placed = M.place(list, v, way), sh = M.share(list, placed); let h = "";
      if (way === "ring") { const pts = M.ringPoints(list, v); let dots = ""; pts.forEach((p, i) => { const from = pts[(i + pts.length - 1) % pts.length].h, span = ((p.h - from) + 2 ** 32) % 2 ** 32 || 2 ** 32, [x0, y0] = xy(from, 78), [x1, y1] = xy(p.h, 78), c = HUE[ALL.indexOf(p.s)]; h += `<path class="arc ${c}" d="M${x0} ${y0}A78 78 0 ${span > 2 ** 31 ? 1 : 0} 1 ${x1} ${y1}"/>`; if (v === 1) { const [x, y] = xy(p.h, 78); dots += `<circle cx="${x}" cy="${y}" r="13" class="${c} edge"/><text x="${x}" y="${y + 5}" class="on">${p.s}</text>`; } }); h += dots + `<text x="100" y="97" class="nm mid">${list.length} servers</text><text x="100" y="113" class="sb mid">clockwise to the next</text>`; }
      else { list.forEach((s, i) => { const x = 100 - list.length * 15 + i * 30; h += `<rect x="${x + 2}" y="84" width="26" height="32" rx="6" class="${HUE[ALL.indexOf(s)]}"/><text x="${x + 15}" y="105" class="on">${s}</text><text x="${x + 15}" y="132" class="sb mid">rest ${i}</text>`; }); h += `<text x="100" y="66" class="nm mid">hash % ${list.length}</text>`; }
      $(".labv").innerHTML = `<svg viewBox="0 0 200 200" role="img" aria-label="${list.length} servers">${h}</svg>`;
      $(".ringbars").innerHTML = list.map((s, i) => `<div><b>${s}</b><i><u class="${HUE[ALL.indexOf(s)]}" style="width:${sh[i] * 100}%"></u></i><span>${Math.round(sh[i] * 100)}%</span></div>`).join("");
      $(".pts").hidden = way !== "ring"; $("[data-add]").disabled = list.length === 6; $("[data-del]").disabled = list.length === 2;
      $(".vzmsg").innerHTML = last ? `<b class="${last.m > .45 ? "red" : ""}">${Math.round(last.m * 100)}% of all keys moved</b> ${last.m > .45 ? "to another server. With a cache, this means that most entries are suddenly missing, and the database gets the load." : `to another server. ${last.add ? "The new server took over its part, and all other keys stayed." : "Only the keys of the missing server had to find a new place."}`}` : way === "mod" ? "The server is the rest of a division. It looks fair. Now add a server." : v === 1 ? "Servers and keys sit on a ring. A key belongs to the next server clockwise. With one point each, the parts can be very unequal." : `Each server has ${v} points on the ring, so the parts get more equal.`;
    }
    box.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset, old = M.place(list, v, way);
      if ("add" in d || "del" in d) { list = "add" in d ? [...list, ALL.find(s => !list.includes(s))] : list.slice(0, -1); last = { m: M.moved(old, M.place(list, v, way)), add: "add" in d }; } else if (d.way) { pressed(box, "way", way = d.way); last = null; } else if (d.v) { v = +d.v; pressed(box, "v", v); last = null; } else return; draw(); }); draw();
  } });

  // ---------- quorum ----------
  Visuals.add("quorum", { title: "Three copies: do you read the newest value?", lesson: "sd-consistency", make(el) {
    const box = frame(el, "quorum", this.title, "Press Write, then Read. Then choose other numbers, and switch copies off."); let W, R, copies, off, ver, look, msg;
    const start = () => { copies = [1, 1, 1]; off = []; ver = 1; look = []; msg = "All three copies have version 1."; }; W = 1; R = 1; start();
    function draw() {
      const X = [62, 180, 298];
      box.innerHTML = `<div class="labv"><svg viewBox="0 0 360 130">${copies.map((v, i) => { const o = off.includes(i), a = look.includes(i); return `<g class="nd ${o ? "off" : v < ver ? "warm" : ""} ${a ? "ask" : ""}" data-n="${i}" role="button" tabindex="0" aria-pressed="${o}" aria-label="Copy ${i + 1}, ${o ? "off" : `version ${v}`}"><rect x="${X[i] - 48}" y="16" width="96" height="78" rx="12"/><text x="${X[i]}" y="38" class="nm">Copy ${i + 1}</text><text x="${X[i]}" y="66" class="ver">v${v}</text><text x="${X[i]}" y="84" class="sb">${o ? "switched off" : v < ver ? "old" : "newest"}</text>${a ? `<text x="${X[i]}" y="114" class="sb">asked</text>` : ""}</g>`; }).join("")}</svg></div><p class="vzmsg" aria-live="polite">${msg}</p>
        <div class="vzc"><button class="main" data-do="write">Write v${ver + 1}</button><button class="main" data-do="read">Read</button><button data-do="sync">Let the copies catch up</button><button data-do="reset">Start again</button></div>
        <div class="vzc"><span>Write waits for W =</span>${chips("w", [1, 2, 3].map(x => [String(x), x]), W)}</div><div class="vzc"><span>Read asks R =</span>${chips("r", [1, 2, 3].map(x => [String(x), x]), R)}</div><p class="wft">${W} + ${R} = ${W + R}, ${W + R > 3 ? "more than 3: a read <b>always</b> meets a copy with the newest value." : "not more than 3: a read <b>can</b> miss the newest value."}</p><p class="vznote">The picture shows the worst case on purpose: a write reaches exactly W copies, and a read asks those that know least.</p>`;
    }
    const act = (d, el) => {
      let f = null;
      if (el.dataset.n) { const i = +el.dataset.n; off = off.includes(i) ? off.filter(x => x !== i) : [...off, i]; look = []; msg = off.includes(i) ? `Copy ${i + 1} is off. Can you still write and read?` : `Copy ${i + 1} is back. It knows only what it knew before.`; f = `[data-n="${i}"]`; }
      if (d.w) { W = +d.w; look = []; f = `[data-w="${W}"]`; } if (d.r) { R = +d.r; look = []; f = `[data-r="${R}"]`; }
      if (d.do) f = `[data-do="${d.do}"]`;
      if (d.do === "write") { const x = M.quorumWrite({ copies, off, W }, ver + 1); look = x.asked; if (x.ok) { ver++; copies = x.copies; msg = `Version ${ver} is confirmed by ${W} cop${W === 1 ? "y" : "ies"}. The user sees "saved".`; } else msg = `<span class="red"><b>The write fails.</b></span> It needs ${W} copies, and only ${x.asked.length} are on. Correct, but not available.`; }
      if (d.do === "read") { const x = M.quorumRead({ copies, off, R }); look = x.asked; msg = !x.ok ? `<span class="red"><b>The read fails.</b></span> It needs ${R} copies, and only ${x.asked.length} are on.` : x.value === ver ? `The read gets version ${x.value}, the <b>newest</b>.` : `<span class="red"><b>The read gets version ${x.value}</b></span>, but version ${ver} was already confirmed. This is a <b>stale read</b>.`; }
      if (d.do === "sync") { copies = copies.map((v, i) => off.includes(i) ? v : Math.max(...copies.filter((_, k) => !off.includes(k)))); look = []; msg = "The copies compared notes. After a short time without new writes, all are equal again. This is <b>eventual consistency</b>."; }
      if (d.do === "reset") start(); draw(); box.querySelector(f)?.focus();
    };
    box.onclick = e => { const b = e.target.closest("button,[data-n]"); if (b) act(b.dataset, b); };
    box.onkeydown = e => { const g = e.target.closest("[data-n]"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); act({}, g); } }; draw();
  } });

  // ---------- queue ----------
  Visuals.add("queue", { title: "A queue in a rush hour", lesson: "sd-queues", make(el) {
    const box = frame(el, "queue", this.title, "From second 10 to 20, three times as many messages arrive. Find a setting that recovers quickly."); let rate = 20, workers = 3, parts = 4;
    box.innerHTML = `<div class="labv"></div><div class="kpi" aria-live="polite"></div><div class="lanes"></div><p class="vzmsg" aria-live="polite"></p><div class="vzc"><label>Messages per second on a normal day: <output></output><input type="range" min="5" max="60" step="5" value="${rate}"></label></div><div class="vzc"><span>Workers:</span>${chips("k", [1, 2, 3, 4, 6].map(x => [String(x), x]), workers)}</div><div class="vzc"><span>Partitions:</span>${chips("p", [2, 4, 6].map(x => [String(x), x]), parts)}</div>`;
    const $ = s => box.querySelector(s);
    function draw() {
      const Q = M.queue({ rate, workers, partitions: parts }), top = Math.max(100, Q.max), X = t => 34 + t * 5.1, Y = b => 118 - b / top * 96;
      $(".labv").innerHTML = `<svg viewBox="0 0 360 142" role="img" aria-label="Waiting messages over 60 seconds, at most ${Q.max}"><rect x="${X(10)}" y="14" width="${X(20) - X(10)}" height="104" class="rush"/><text x="${X(15)}" y="11" class="sb mid">rush</text><path class="area" d="M${X(0)} 118${Q.line.map((b, t) => `L${X(t)} ${Y(b)}`).join("")}L${X(60)} 118Z"/><path class="curve" d="M${Q.line.map((b, t) => `${X(t)} ${Y(b)}`).join("L")}"/><path class="axis" d="M34 14V118H340"/><text x="30" y="${Y(top) + 4}" class="tick r">${top}</text><text x="30" y="121" class="tick r">0</text>${[0, 20, 40, 60].map(t => `<text x="${X(t)}" y="133" class="tick">${t} s</text>`).join("")}</svg>`;
      $(".kpi").innerHTML = `<div><b>${Q.max}</b><span>waiting at worst</span></div><div class="${Q.delay > 30 ? "bad" : ""}"><b>${one(Q.delay)} s</b><span>delay at worst</span></div><div class="${Q.clear === null ? "bad" : ""}"><b>${Q.clear === null ? "never" : Q.clear + " s"}</b><span>empty again</span></div>`;
      $(".lanes").innerHTML = Array.from({ length: Math.max(parts, workers) }, (_, i) => `<div>${i < parts ? `<span class="lane">Partition ${i + 1}</span>` : `<span class="lane none">no partition</span>`}<i>→</i><span class="${i < workers ? (i < parts ? "wk" : "wk idle") : i < parts ? "wk" : ""}">Worker ${i < workers ? i + 1 : i % workers + 1}${i >= parts ? ": nothing to do" : ""}</span></div>`).join("");
      $("output").textContent = `${rate} (in the rush ${rate * 3})`;
      $(".vzmsg").innerHTML = Q.idle ? `<b>${Q.idle} worker${Q.idle > 1 ? "s have" : " has"} nothing to do.</b> Inside one group, a partition belongs to one worker only. More workers than partitions do not help.` : Q.can <= rate ? "The workers can do no more than arrives on a normal day. The queue <b>never</b> gets empty again. A queue moves work to later. It does not make it smaller." : `The workers do ${Q.can} per second. The rush is stored and worked off later. Nothing is lost, it only takes longer.`;
    }
    box.addEventListener("click", e => { const b = e.target.closest("[data-k],[data-p]"); if (!b) return; if (b.dataset.k) { workers = +b.dataset.k; pressed(box, "k", workers); } else { parts = +b.dataset.p; pressed(box, "p", parts); } draw(); }); $("input").oninput = e => { rate = +e.target.value; draw(); }; draw();
  } });
})();
