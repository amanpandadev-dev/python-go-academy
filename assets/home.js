// home.js: the home page. A program in two languages that you step through, and a slider with the interactive pictures.
// The slider is smooothy (assets/vendor). The pictures are the real ones: each slide holds a still copy of the drawing.
const Home = (() => {
  const PY = ["prices = [450, 120, 80]", "total = 0", "for p in prices:", "    total = total + p", "print(total)"];
  const GO = ["prices := []int{450, 120, 80}", "total := 0", "for _, p := range prices {", "    total = total + p", "}", "fmt.Println(total)"];
  // One entry per executed line: the line in each language, the values after it, and one sentence.
  const STEPS = (() => {
    const list = [450, 120, 80], out = [];
    let total = 0;
    out.push({ py: 0, go: 0, say: "One name for three prices. Python calls it a list, Go calls it a slice." });
    out.push({ py: 1, go: 1, total, say: "The sum starts at zero. In Go, := creates a new variable." });
    list.forEach((p, i) => {
      out.push({ py: 2, go: 2, total, p, at: i, say: `Round ${i + 1} of ${list.length}: p is now ${p}.` });
      total += p;
      out.push({ py: 3, go: 3, total, p, at: i, say: `${total - p} + ${p} = ${total}. The old total is gone.` });
    });
    out.push({ py: 4, go: 5, total, p: list[list.length - 1], end: true, out: total, say: "Both print the same number. One difference is left: Python still knows p, Go has forgotten it." });
    return { list, out };
  })();
  const PICS = ["url-journey", "lab-scale", "btree", "tcp", "git", "scheduler", "ring", "deadlock", "lab-gateway"];
  const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
  const $ = id => document.getElementById(id);

  // ---------- the program ----------
  let i = 0, timer = null, played = false;
  const stop = () => { clearInterval(timer); timer = null; };
  function draw() {
    const s = STEPS.out[i], esc = Viz.esc, none = `<small>not yet</small>`;
    $("twin-py").querySelectorAll("li").forEach((l, k) => l.classList.toggle("now", k === s.py));
    $("twin-go").querySelectorAll("li").forEach((l, k) => l.classList.toggle("now", k === s.go));
    const row = (name, value) => `<div><dt>${name}</dt><dd>${value}</dd></div>`;
    $("twin-mem").innerHTML = row("prices", `<span class="twin-cells">${STEPS.list.map((v, k) => `<i${k === s.at ? ' class="now"' : ""}>${v}</i>`).join("")}</span>`)
      + row("p", s.p === undefined ? none : `${s.p}${s.end ? "<small>only in Python</small>" : ""}`)
      + row("total", s.total === undefined ? none : s.total)
      + row("output", s.out === undefined ? none : s.out);
    $("twin-say").textContent = s.say;
    $("twin-n").textContent = `${i + 1} of ${STEPS.out.length}`;
    $("twin-back").disabled = i === 0;
    $("twin-next").textContent = i === STEPS.out.length - 1 ? "Start again" : "Next line";
  }
  function setup() {
    for (const [id, lines, lang] of [["twin-py", PY, "python"], ["twin-go", GO, "go"]])
      $(id).innerHTML = lines.map(l => `<li>${hljs.highlight(l, { language: lang }).value}</li>`).join("");
    $("twin-next").onclick = () => { stop(); i = (i + 1) % STEPS.out.length; draw(); };
    $("twin-back").onclick = () => { stop(); i = Math.max(0, i - 1); draw(); };
    $("twin-lab").onclick = () => { stop(); Lab.open("python", PY.join("\n") + "\n"); location.hash = "lab"; };
    draw();
  }

  // ---------- the pictures ----------
  let slider = null, frame = 0;
  const per = () => { const r = $("pic-row"); return Math.max(1, Math.round(r.clientWidth / (r.firstElementChild.getBoundingClientRect().width || 1))); };
  const last = () => Math.max(0, PICS.length - per());
  const at = () => slider ? Math.min(last(), Math.max(0, Math.round(-slider.target))) : 0;
  function count() {
    const a = at(), n = per();
    $("pic-n").textContent = n === 1 ? `${a + 1} of ${PICS.length}` : `${a + 1} to ${Math.min(PICS.length, a + n)} of ${PICS.length}`;
    $("pic-back").disabled = a === 0; $("pic-next").disabled = a >= last();
  }
  function go(n) { slider.goToIndex(Math.min(last(), Math.max(0, n))); count(); }
  function pictures() {
    const row = $("pic-row");
    row.innerHTML = PICS.filter(id => Visuals.has(id)).map(id => `<a class="pic" href="#visual-${id}" draggable="false"><div class="thumb vz vzb" aria-hidden="true"></div><b>${Viz.esc(Visuals.info(id).title)}</b></a>`).join("");
    $("pics").hidden = false;
    [...row.children].forEach((a, k) => {
      const tmp = document.createElement("div"); Visuals.mount(tmp, PICS[k]);
      const box = tmp.querySelector(".vzb"), svg = box && box.querySelector("svg"); if (!svg) return;
      const copy = svg.cloneNode(true); copy.querySelectorAll("[tabindex],[role=button]").forEach(x => { x.removeAttribute("tabindex"); x.removeAttribute("role"); });
      const hold = a.querySelector(".thumb"); if (box.dataset.phase) hold.dataset.phase = box.dataset.phase;
      hold.append(copy);
    });
    if (!window.Smooothy) return count();
    row.classList.add("live");
    slider = new Smooothy(row, { infinite: false, snap: true, lerpFactor: calm() ? .0001 : .16, dragSensitivity: 1 / (row.firstElementChild.getBoundingClientRect().width || 400), bounceLimit: calm() ? 0 : .25,
      setOffset: v => v.wrapperWidth, onSlideChange: count, onResize: s => { s.config.dragSensitivity = 1 / (s.viewport.itemWidth || 400); if (-s.target > last()) go(last()); count(); } });
    let from = 0, moved = false;                                              // a drag must not open the picture
    row.addEventListener("pointerdown", e => { from = e.clientX; moved = false; });
    row.addEventListener("pointermove", e => { if (e.buttons && Math.abs(e.clientX - from) > 6) moved = true; });
    row.addEventListener("click", e => { if (moved) { e.preventDefault(); moved = false; } }, true);
    row.addEventListener("dragstart", e => e.preventDefault());
    row.addEventListener("focusin", e => { const k = [...row.children].indexOf(e.target.closest(".pic")), a = at(); if (e.target.matches(":focus-visible") && (k < a || k >= a + per())) go(k < a ? k : k - per() + 1); });
    $("pic-back").onclick = () => go(at() - per()); $("pic-next").onclick = () => go(at() + per());
    count();
  }
  const tick = () => { slider.update(); frame = requestAnimationFrame(tick); };

  function shown() {
    if (!played && !calm()) {                                                 // the program runs through once, until you take over
      played = true; stop();
      timer = setInterval(() => { if (i >= STEPS.out.length - 1) return stop(); i++; draw(); }, 550);
    }
    if (!$("pic-row").children.length) pictures();
    if (slider && !frame) tick();
  }
  function left() { stop(); cancelAnimationFrame(frame); frame = 0; }
  return { setup, shown, left, STEPS };
})();
if (typeof module !== "undefined") module.exports = Home;
