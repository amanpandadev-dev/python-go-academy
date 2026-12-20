// viz.js: draws one step of a program trace as frames (names) and objects (values) joined by arrows.
// A step looks like {ln, ev, fr:[{n, v:[[name, value]], ret?}], h:{id: object}, o: "output so far"}.
// A value is either {p: "text", k: "int|str|..."} (shown inline) or {r: id} (an arrow to an object).
window.Viz = (() => {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
  const LISTS = ["list", "tuple", "deque", "set", "frozenset"];
  const val = v => v.r ? `<span class="dot" data-to="${v.r}" title="points to #${v.r}"></span>` : `<span class="p-${esc(v.k)}">${esc(v.p)}</span>`;
  const title = o => !o ? "" : o.label || (o.t === "obj" ? o.c + " object" : o.t === "other" ? o.c : o.t);
  const plain = (v, h) => v.r ? `${title(h[v.r]) || "object"} #${v.r}` : v.p;

  function objHTML(id, o, changed) {
    let body = "";
    if (!o) body = "";
    else if (LISTS.includes(o.t)) body = o.v.length
      ? `<div class="cells">${o.v.map((x, i) => `<div class="cell">${o.t.includes("set") ? "" : `<small>${i}</small>`}<span>${val(x)}</span></div>`).join("")}</div>`
      : `<span class="empty">empty</span>`;
    else if (o.t === "dict") body = o.v.length ? `<table class="ot">${o.v.map(([k, x]) => `<tr><td>${val(k)}</td><td>${val(x)}</td></tr>`).join("")}</table>` : `<span class="empty">empty</span>`;
    else if (o.t === "obj") body = `<table class="ot">${o.v.map(([k, x]) => `<tr><td>${esc(k)}</td><td>${val(x)}</td></tr>`).join("")}</table>`;
    else body = esc(o.s || "");
    return `<div class="obj${changed ? " chg" : ""}" id="o-${id}"><div class="t">${esc(title(o))} #${id}</div>${body}</div>`;
  }

  function order(s) {
    const out = [], seen = new Set(), q = [];
    const add = v => { if (v && v.r && !seen.has(v.r)) { seen.add(v.r); q.push(v.r); } };
    s.fr.forEach(f => { f.v.forEach(([, v]) => add(v)); if (f.ret) add(f.ret); });
    while (q.length) {
      const id = q.shift(); out.push(id);
      const o = s.h[id]; if (!o) continue;
      if (o.t === "dict") o.v.forEach(([a, b]) => { add(a); add(b); });
      else if (o.t === "obj") o.v.forEach(([, b]) => add(b));
      else if (Array.isArray(o.v)) o.v.forEach(add);
    }
    return out;
  }

  // Plain-English list of what changed between two steps.
  function changes(prev, cur) {
    if (!prev) return [];
    const L = [], pf = {};
    prev.fr.forEach(f => f.v.forEach(([k, v]) => pf[f.n + "." + k] = v));
    const cf = cur.fr[cur.fr.length - 1];
    if (cur.fr.length > prev.fr.length && cf) L.push(`A new frame for <b>${esc(cf.n)}</b> was pushed onto the call stack.`);
    if (cur.fr.length < prev.fr.length) L.push(`A function returned, so its frame was popped off the call stack.`);
    if (cf) cf.v.forEach(([k, v]) => {
      if (v.k === "fn") return;
      const old = pf[cf.n + "." + k];
      if (!old) L.push(`New name <b>${esc(k)}</b> = ${esc(plain(v, cur.h))}`);
      else if (JSON.stringify(old) !== JSON.stringify(v)) L.push(`<b>${esc(k)}</b> changed from ${esc(plain(old, prev.h))} to ${esc(plain(v, cur.h))}`);
    });
    Object.keys(cur.h).forEach(id => {
      if (prev.h[id] && JSON.stringify(prev.h[id]) !== JSON.stringify(cur.h[id])) L.push(`${esc(title(cur.h[id]))} #${id} was changed.`);
    });
    if (cf && cf.ret) L.push(`<b>${esc(cf.n)}</b> is returning ${esc(plain(cf.ret, cur.h))}.`);
    return L.slice(0, 6);
  }

  function render(s, prev, el) {
    const chg = new Set();
    if (prev) {
      const pf = {}; prev.fr.forEach(f => f.v.forEach(([k, v]) => pf[f.n + "." + k] = JSON.stringify(v)));
      s.fr.forEach(f => f.v.forEach(([k, v]) => { if (pf[f.n + "." + k] !== JSON.stringify(v)) chg.add(f.n + "." + k); }));
    }
    el.frames.innerHTML = s.fr.map((f, i) => {
      const rows = f.v.map(([k, v]) => `<tr class="${chg.has(f.n + "." + k) ? "chg" : ""}"><td>${esc(k)}</td><td>${val(v)}</td></tr>`).join("");
      const ret = f.ret ? `<tr class="chg"><td>return</td><td>${val(f.ret)}</td></tr>` : "";
      return `<div class="frame${i === s.fr.length - 1 ? " cur" : ""}"><h4>${esc(f.n)}</h4>${rows || ret ? `<table class="vt">${rows}${ret}</table>` : `<p class="empty" style="padding:6px 10px">No names yet</p>`}</div>`;
    }).join("") || `<p class="empty">No names yet</p>`;
    el.heap.innerHTML = order(s).map(id => objHTML(id, s.h[id], prev && prev.h[id] && JSON.stringify(prev.h[id]) !== JSON.stringify(s.h[id]))).join("")
      || `<p class="empty">No objects yet. Simple values such as numbers sit right next to their names.</p>`;
    if (el.stack) el.stack.innerHTML = s.fr.slice().reverse().map((f, i) => `<li class="${i === 0 ? "cur" : ""}">${esc(f.n)}${i === 0 ? "  (running now)" : ""}</li>`).join("");
    requestAnimationFrame(() => arrows(el));
  }

  function arrows(el) {
    const viz = el.viz, g = el.g, svg = el.svg;
    if (!viz.offsetParent) return;
    const vb = viz.getBoundingClientRect();
    svg.setAttribute("width", viz.scrollWidth); svg.setAttribute("height", viz.scrollHeight);
    const ox = viz.scrollLeft - vb.left, oy = viz.scrollTop - vb.top;
    let d = "";
    viz.querySelectorAll(".dot[data-to]").forEach(dot => {
      const t = viz.querySelector("#o-" + dot.dataset.to); if (!t) return;
      const a = dot.getBoundingClientRect(), b = t.getBoundingClientRect();
      const sx = a.left + a.width / 2 + ox, sy = a.top + a.height / 2 + oy;
      let tx = b.left + ox, ty = b.top + 14 + oy;
      if (tx < sx) { tx = b.left + Math.min(28, b.width / 2) + ox; ty = b.top + oy; }
      const dx = Math.max(30, Math.abs(tx - sx) / 2);
      const c = tx > sx ? `C${sx + dx} ${sy},${tx - dx} ${ty},${tx} ${ty}` : `C${sx + 40} ${sy - 40},${tx} ${ty - 50},${tx} ${ty}`;
      d += `<path d="M${sx} ${sy}${c}" fill="none" stroke="#1240e0" stroke-width="2" marker-end="url(#ah)"/>`;
    });
    g.innerHTML = d;
  }

  return { render, arrows, changes, esc };
})();
