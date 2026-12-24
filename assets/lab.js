// lab.js: the Code Lab. Python runs in the browser with Pyodide; Go is compiled by the official Go Playground.
window.Lab = (() => {
  const $ = id => document.getElementById(id);
  const esc = Viz.esc;
  const GO_COMPILE = "https://play.golang.org/compile";
  const GO_FMT = "https://play.golang.org/fmt";

  let cm = null, lang = "python", examples = { python: [], go: [] }, ready = null;
  let bps = new Set(), debugging = false, steps = [], step = 0, notes = {}, runError = null, marks = [];
  const drafts = { python: "", go: "" };
  const vizEls = () => ({ frames: $("frames"), heap: $("heap"), stack: $("callstack"), viz: $("viz"), g: $("arrow-g"), svg: $("arrows") });

  // ---------- setup ----------
  function init() {
    if (ready) return ready;
    cm = CodeMirror($("editor"), {
      lineNumbers: true, indentUnit: 4, tabSize: 4, indentWithTabs: false, mode: "python",
      gutters: ["bps", "CodeMirror-linenumbers"], extraKeys: { "Ctrl-Enter": run, "Cmd-Enter": run, Tab: c => c.replaceSelection("    ") },
    });
    cm.on("gutterClick", (c, n) => toggleBp(n));
    cm.on("change", () => { if (!debugging) { drafts[lang] = cm.getValue(); clearMarks(); save(); if (problem) Problems.keep(problem, cm.getValue()); } });
    $("lang-python").onclick = () => setLang("python");
    $("lang-go").onclick = () => setLang("go");
    $("lab-example").onchange = e => loadExample(e.target.value);
    $("lab-run").onclick = run;
    $("lab-debug").onclick = debug;
    $("lab-fmt").onclick = fmtGo;
    $("lab-share").onclick = () => navigator.clipboard?.writeText(cm.getValue()).then(() => status("Code copied."), () => status("Select the code and copy it with your keyboard."));
    $("d-next").onclick = () => go(step + 1);
    $("d-back").onclick = () => go(step - 1);
    $("d-first").onclick = () => go(0);
    $("d-cont").onclick = cont;
    $("d-stop").onclick = stopDebug;
    $("d-slider").oninput = e => go(+e.target.value);
    document.querySelectorAll(".tabs [data-tab]").forEach(b => b.onclick = () => tab(b.dataset.tab));
    addEventListener("keydown", e => {
      if (!debugging || !document.querySelector('[data-view="lab"].on') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === "F10" || (e.key === "ArrowRight" && e.altKey)) { e.preventDefault(); go(step + 1); }
      if (e.key === "F8") { e.preventDefault(); cont(); }
    });
    const ro = new ResizeObserver(() => Viz.arrows(vizEls())); ro.observe($("viz"));
    $("viz").addEventListener("scroll", () => Viz.arrows(vizEls()));
    ready = fetch("content/lab-examples.json").then(r => r.json()).then(d => {
      examples = d;
      let st = {};
      try { st = JSON.parse(localStorage.getItem("pga-lab") || "{}"); } catch (e) {}
      drafts.python = st.python || ""; drafts.go = st.go || "";
      let lang0 = st.lang;
      try { lang0 = lang0 || localStorage.getItem("pga-track"); } catch (e) {} // default to the current course
      setLang(lang0 === "go" ? "go" : "python", true);
      if (st.problem && lang === "python") setProblem(st.problem);
    }).catch(() => status("The examples could not load. Check your connection and reload."));
    return ready;
  }
  function save() { try { localStorage.setItem("pga-lab", JSON.stringify({ lang, problem, python: drafts.python, go: drafts.go })); } catch (e) {} }
  function status(t) { $("lab-status").textContent = t; }
  function tab(name) {
    document.querySelectorAll(".tabs [data-tab]").forEach(b => { b.classList.toggle("on", b.dataset.tab === name); b.setAttribute("aria-selected", b.dataset.tab === name); });
    document.querySelectorAll("[data-tabp]").forEach(p => p.hidden = p.dataset.tabp !== name);
    if (name === "viz") requestAnimationFrame(() => Viz.arrows(vizEls()));
  }

  function setLang(l, first) {
    if (debugging) stopDebug();
    setProblem(null);
    lang = l;
    $("lang-python").classList.toggle("on", l === "python"); $("lang-python").setAttribute("aria-pressed", l === "python");
    $("lang-go").classList.toggle("on", l === "go"); $("lang-go").setAttribute("aria-pressed", l === "go");
    $("lab-fmt").hidden = l !== "go";
    cm.setOption("mode", l === "go" ? "go" : "python");
    const list = examples[l] || [];
    $("lab-example").innerHTML = `<option value="">Choose an example...</option>` + list.map(e => `<option value="${esc(e.id)}">${esc(e.title)}${e.steps ? "  (step-through)" : ""}</option>`).join("");
    bps.clear();
    cm.setValue(drafts[l] || (list[0] ? list[0].code : ""));
    if (!drafts[l] && list[0]) $("lab-example").value = list[0].id;
    $("console").innerHTML = `<span class="sys">${l === "python" ? "Press Run to execute your Python code, or Debug to step through it." : "Press Run to compile and run with the official Go Playground. Examples marked (step-through) can be debugged line by line."}</span>`;
    status("");
    save();
  }
  function loadExample(id) {
    const e = (examples[lang] || []).find(x => x.id === id); if (!e) return;
    if (debugging) stopDebug();
    setProblem(null);
    cm.setValue(e.code); bps.clear(); cm.clearGutter("bps");
    status(e.steps ? "This example can be traced step by step. Press Debug." : "");
  }

  // ---------- breakpoints and line marks ----------
  function toggleBp(n) {
    if (bps.has(n + 1)) { bps.delete(n + 1); cm.setGutterMarker(n, "bps", null); }
    else { bps.add(n + 1); const m = document.createElement("span"); m.className = "bp"; m.title = "Breakpoint"; cm.setGutterMarker(n, "bps", m); }
  }
  function clearMarks() { marks.forEach(([n, c]) => cm.removeLineClass(n, "background", c)); marks = []; }
  function mark(line, cls) { if (line >= 1 && line <= cm.lineCount()) { cm.addLineClass(line - 1, "background", cls); marks.push([line - 1, cls]); } }

  // ---------- console ----------
  function out(text, cls) {
    const el = $("console");
    el.innerHTML = cls === "reset" ? "" : el.innerHTML;
    if (text) el.insertAdjacentHTML("beforeend", cls && cls !== "reset" ? `<span class="${cls}">${esc(text)}</span>` : esc(text));
  }

  // ---------- Python ----------
  let problem = null;                       // id of the problem being solved, if any
  let worker = null, tracer = null, calls = 0;
  const waiting = new Map();
  function startWorker() {
    worker = new Worker("assets/pyrun.js");
    worker.onmessage = ({ data: d }) => {
      const w = waiting.get(d.id); if (!w) return;
      if (d.status) return (w.say || status)(d.status);
      waiting.delete(d.id); d.error ? w.rej(new Error(d.error)) : w.res(d.result);
    };
    worker.onerror = e => { e.preventDefault(); worker = null; waiting.forEach(w => w.rej(new Error("WORKER"))); waiting.clear(); };
  }
  // Some previews block workers. Only when this site has no accounts (so no sign-in to protect) Python may run in the page.
  async function inPage(job, say) {
    if (window.PGA_CONFIG && PGA_CONFIG.url) throw new Error("could not download Python");
    const add = src => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("could not download Python")); document.head.append(s); });
    if (!window.PyRun) await add("assets/pyrun.js");
    if (!window.loadPyodide) await add(PyRun.BASE + "pyodide.js");
    return PyRun.run(job, say || status);
  }
  async function pyTrace(code, record, say) {
    if (!tracer) tracer = await (await fetch("assets/tracer.py")).text();
    const job = { id: ++calls, code, record, tracer };
    try {
      if (!worker) startWorker();
      return JSON.parse(await new Promise((res, rej) => { waiting.set(job.id, { res, rej, say }); worker.postMessage(job); }));
    } catch (e) {
      if (e.message !== "WORKER" && e.name !== "SecurityError") throw e;
      return JSON.parse(await inPage(job, say));
    }
  }
  const errLine = msg => { const m = /line (\d+)/.exec(msg || ""); return m ? +m[1] : 0; };

  // ---------- Go ----------
  async function goCompile(code) {
    const body = new URLSearchParams({ version: "2", body: code, withVet: "true" });
    const r = await fetch(GO_COMPILE, { method: "POST", body });
    if (!r.ok) throw new Error("The Go Playground answered with status " + r.status);
    return r.json();
  }
  async function fmtGo() {
    try {
      const r = await fetch(GO_FMT, { method: "POST", body: new URLSearchParams({ body: cm.getValue(), imports: "true" }) });
      const d = await r.json();
      if (d.Error) { out(d.Error + "\n", "err"); markGoErrors(d.Error); }
      else { cm.setValue(d.Body); status("Formatted with gofmt."); }
    } catch (e) { status(goOffline()); }
  }
  const goOffline = () => "Could not reach the Go Playground (play.golang.org). Go runs when this site is online, for example on GitHub Pages; previews that block outside connections cannot run Go.";
  function markGoErrors(text) { const re = /prog\.go:(\d+)(?::\d+)?/g; let m; while ((m = re.exec(text))) mark(+m[1], "ln-err"); }

  // ---------- run ----------
  async function run() {
    if (debugging) stopDebug();
    clearMarks(); tab("out");
    const code = cm.getValue();
    $("lab-run").disabled = true;
    out("", "reset");
    try {
      if (lang === "python") {
        const r = await pyTrace(code, false);
        out(r.out || "");
        if (r.error) { out((r.out ? "\n" : "") + r.error + "\n", "err"); mark(errLine(r.error), "ln-err"); }
        else if (!r.out) out("(The program printed nothing.)\n", "sys");
        status(r.error ? "Finished with an error. The red line shows where." : problem ? Problems.result(problem, r.out || "") : "Finished.");
      } else {
        status("Compiling with the official Go Playground...");
        const d = await goCompile(code);
        if (d.Errors) { out(d.Errors, "err"); markGoErrors(d.Errors); status("Go could not compile the program. Fix the red lines."); }
        else {
          (d.Events || []).forEach(ev => out(ev.Message, ev.Kind === "stderr" ? "err" : ""));
          if (d.VetErrors) out("\ngo vet: " + d.VetErrors, "sys");
          if (!(d.Events || []).length) out("(The program printed nothing.)\n", "sys");
          if (d.Status) out(`\nProgram exited with status ${d.Status}.\n`, "err");
          status("Finished.");
        }
      }
    } catch (e) {
      status(lang === "go" ? goOffline() : "Python could not load in this browser right now (" + e.message + ").");
    }
    $("lab-run").disabled = false;
  }

  // ---------- debug ----------
  async function debug() {
    clearMarks();
    const code = cm.getValue();
    if (lang === "go") {
      const ex = examples.go.find(e => e.steps && e.code.trim() === code.trim());
      if (!ex) {
        tab("out"); out("", "reset");
        out("Browsers cannot step through compiled Go, so step-by-step tracing covers the Go examples marked (step-through) in the list.\n\nTo debug your own Go code, press Run and add fmt.Println lines to print values, or fmt.Printf(\"%+v\\n\", x) to print a whole struct.\n", "sys");
        status("Pick a (step-through) example to trace Go line by line.");
        return;
      }
      startDebug(ex.steps, ex.notes || {}, null);
      return;
    }
    $("lab-debug").disabled = true;
    try {
      const r = await pyTrace(code, true);
      if (!r.steps.length) { tab("out"); out("", "reset"); out((r.error || "Nothing ran.") + "\n", "err"); mark(r.eln || errLine(r.error), "ln-err"); status("Fix the error, then press Debug again."); }
      else startDebug(r.steps, {}, r.error);
    } catch (e) { status(e.message === "ASYNC" ? "Programs that use asyncio can be run here, but not debugged step by step. Press Run." : "Python could not load in this browser right now (" + e.message + ")."); }
    $("lab-debug").disabled = false;
  }
  function startDebug(s, n, err) {
    debugging = true; steps = s; notes = n; runError = err; step = 0;
    cm.setOption("readOnly", true);
    $("dbg").hidden = false; $("lab-run").disabled = true; $("lab-debug").disabled = true;
    $("d-slider").max = steps.length - 1;
    tab("viz");
    status(`Debugging. ${bps.size ? "Continue jumps to the next breakpoint." : "Tip: click a line number to set a breakpoint, then press Continue."} Keys: F10 steps, F8 continues.`);
    go(0);
  }
  function stopDebug() {
    debugging = false; clearMarks();
    cm.setOption("readOnly", false);
    $("dbg").hidden = true; $("lab-run").disabled = false; $("lab-debug").disabled = false;
    status("Stopped debugging. You can edit the code again.");
  }
  function cont() {
    for (let i = step + 1; i < steps.length; i++) {
      if (steps[i].ev === "line" && bps.has(steps[i].ln)) return go(i);
    }
    go(steps.length - 1);
  }
  function go(i) {
    if (!steps.length) return;
    step = Math.max(0, Math.min(i, steps.length - 1));
    const s = steps[step], prev = steps[step - 1];
    clearMarks();
    if (prev && prev.ev === "line") mark(prev.ln, "ln-ran");
    if (s.ev !== "end") { mark(s.ln, "ln-next"); cm.scrollIntoView({ line: s.ln - 1, ch: 0 }, 80); }
    Viz.render(s, prev, vizEls());
    $("console").textContent = s.o || "";
    if (s.ev === "end" && runError) out("\n" + runError + "\n", "err");
    let head;
    if (step === 0) head = "<b>Ready.</b> The yellow line runs next. Press <b>Step</b>.";
    else if (s.ev === "end") head = runError ? "<b>The program stopped with an error.</b> See the Output tab." : "<b>The program finished.</b>";
    else if (prev.ev === "line") head = `<b>Line ${prev.ln} ran.</b> ${notes[prev.ln] ? esc(notes[prev.ln]) : ""}`;
    else head = "<b>Back in the caller.</b>";
    const c = Viz.changes(prev, s);
    $("d-note").innerHTML = head + (c.length ? `<ul>${c.map(x => `<li>${x}</li>`).join("")}</ul>` : "");
    $("d-slider").value = step;
    $("d-count").textContent = `Step ${step + 1} of ${steps.length}`;
    $("d-back").disabled = $("d-first").disabled = step === 0;
    $("d-next").disabled = $("d-cont").disabled = step === steps.length - 1;
  }

  // Called by lessons: "Open in Code Lab"
  function setProblem(id) {
    problem = id;
    $("lab-problem").hidden = !id;
    if (id) $("lab-problem").innerHTML = `Solving a problem. <a href="#problem-${esc(id)}">Back to the question</a>`;
  }
  async function open(l, code, problemId) {
    await init();
    if (debugging) stopDebug();
    if (l !== lang) setLang(l);
    setProblem(null);
    cm.setValue(code); setProblem(problemId || null); save();
    $("console").innerHTML = ""; status(problemId ? "Write your solution, then press Run. The tests are at the end of the file." : ""); tab("out"); $("lab-example").value = "";
    setTimeout(() => cm.refresh(), 0);
  }
  function shown() { init().then(() => setTimeout(() => cm.refresh(), 0)); }

  return { init, open, shown, python: (code, say) => pyTrace(code, false, say) }; // python: used by the SQL desk in the lessons
})();
