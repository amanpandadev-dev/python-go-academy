// store.js: everything the site remembers about a student: finished lessons, solved problems, question ratings, the queue.
// It lives in this browser. When the student signs in, account.js copies it to and from the database.
window.Store = (() => {
  const LIMIT = 200;                                        // same limit as the database
  const TRACK = /^(python|go|interview)$/, KIND = /^(lesson|problem)$/, ID = /^[a-z0-9]+(-[a-z0-9]+)*$/, QID = /^[0-9a-f]{8}$/, RATE = /^(good|part|miss)$/;
  const okId = x => typeof x === "string" && x.length <= 64 && ID.test(x);
  const okItem = x => !!x && KIND.test(x.kind) && TRACK.test(x.track) && okId(x.id);
  const keyOf = x => `${x.kind}:${x.track}:${x.id}`;
  const listeners = [];

  let canSave = false;
  try { localStorage.setItem("pga-test", "1"); localStorage.removeItem("pga-test"); canSave = true; } catch (e) {}
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } };
  const write = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const list = x => Array.isArray(x) ? x : [];

  const empty = () => ({ done: new Set(), solved: new Set(), marks: new Set(), rate: new Map(), queue: [] });
  // Keep only values that make sense, whatever the source.
  function tidy(raw) {
    const s = empty();
    for (let k of list(raw.done)) {
      k = String(k); if (!k.includes(":")) k = "python:" + k;                 // older saves had one course
      const [t, id] = k.split(":"); if (TRACK.test(t) && okId(id)) s.done.add(`${t}:${id}`);
    }
    list(raw.solved).filter(okId).forEach(id => s.solved.add(id));
    list(raw.marks).filter(x => QID.test(x)).forEach(id => s.marks.add(id));
    for (const [id, r] of Object.entries(raw.rate || {})) if (QID.test(id) && RATE.test(r)) s.rate.set(id, r);
    const seen = new Set();
    for (const x of list(raw.queue)) if (okItem(x) && !seen.has(keyOf(x)) && s.queue.length < LIMIT) { seen.add(keyOf(x)); s.queue.push({ kind: x.kind, track: x.track, id: x.id }); }
    return s;
  }
  const plain = s => ({ done: [...s.done], solved: [...s.solved], marks: [...s.marks], rate: Object.fromEntries(s.rate), queue: s.queue });

  let state = empty(), owner = null, dirty = {};            // dirty: changes that the account does not have yet
  function load() {
    if (!canSave) return;
    const bank = read("pga-bank", {}) || {};
    state = tidy({ done: read("pga-done", []), solved: read("pga-solved", []), marks: bank.marks, rate: bank.rate, queue: read("pga-queue", []) });
    owner = read("pga-owner", null); dirty = read("pga-unsaved", {}) || {};
  }
  function save() {
    const p = plain(state);
    write("pga-done", p.done); write("pga-solved", p.solved); write("pga-bank", { marks: p.marks, rate: p.rate }); write("pga-queue", p.queue);
    write("pga-owner", owner); write("pga-unsaved", owner ? dirty : null);
  }
  const tell = from => listeners.forEach(f => f(from));
  // Read, change, write in one go, so that two open tabs do not undo each other's work.
  function change(keys, edit) {
    load(); edit(state);
    if (owner) for (const k of keys) dirty[k] = (dirty[k] || 0) + 1;
    save(); tell("here");
  }
  const flip = (set, v, on) => on ? set.add(v) : set.delete(v);

  load(); save();                                           // also upgrades old saves
  addEventListener("storage", e => { if (!e.key || /^pga-(done|solved|bank|queue|owner|unsaved)$/.test(e.key)) { load(); tell("tab"); } });

  return {
    LIMIT, keyOf, okItem, tidy, plain,
    on: f => listeners.push(f),
    lesson: (t, id) => state.done.has(`${t}:${id}`),
    setLesson: (t, id, on) => change([`lesson:${t}:${id}`], s => flip(s.done, `${t}:${id}`, on)),
    problem: id => state.solved.has(id),
    solvedCount: () => state.solved.size,
    setProblem: (id, on) => change([`problem:python:${id}`], s => flip(s.solved, id, on)),
    rating: id => state.rate.get(id),
    setRating: (id, r) => change([`question::${id}`], s => r ? s.rate.set(id, r) : s.rate.delete(id)),
    marked: id => state.marks.has(id),
    setMark: (id, on) => change([`question::${id}`], s => flip(s.marks, id, on)),
    queue: () => state.queue,
    setQueue: q => change(["queue::"], s => { s.queue = tidy({ queue: q }).queue; }),
    finished: x => x.kind === "lesson" ? state.done.has(`${x.track}:${x.id}`) : state.solved.has(x.id),

    // ---------- used by account.js ----------
    get: () => state,
    owner: () => owner,
    unsaved: () => ({ ...dirty }),
    saved(sent) { load(); for (const k in sent) if (dirty[k] === sent[k]) delete dirty[k]; save(); }, // a newer change stays unsaved
    put(next, who, unsaved) { state = next; owner = who; dirty = unsaved || {}; save(); tell("account"); },
    reload: load,
    setAside() { if (Object.values(plain(state)).some(v => Array.isArray(v) ? v.length : Object.keys(v).length)) write("pga-guest", plain(state)); },
    // After signing out: nothing of the account stays here, and work done before signing in comes back.
    leave() { state = tidy(read("pga-guest", {}) || {}); write("pga-guest", null); owner = null; dirty = {}; save(); tell("account"); },
  };
})();

// A short message at the bottom of the page.
window.toast = (() => {
  let timer = null;
  return (text, action, fn) => {
    const box = document.getElementById("toast"); clearTimeout(timer);
    box.textContent = text;
    if (action) { const b = document.createElement("button"); b.textContent = action; b.onclick = () => { box.classList.remove("on"); fn(); }; box.append(b); }
    box.classList.add("on"); timer = setTimeout(() => { box.classList.remove("on"); box.textContent = ""; }, action ? 8000 : 5000);
  };
})();
