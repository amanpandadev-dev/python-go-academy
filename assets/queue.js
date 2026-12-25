// queue.js: "My queue": lessons and problems in the student's own order, with a bar that leads to the next one.
window.Queue = (() => {
  const $ = id => document.getElementById(id);
  const esc = Viz.esc;
  let info = null, titles = null, here = null, button = null;
  const NAME = { python: "Python", go: "Go", interview: "Interview" };
  const LEVEL = { E: "Easy", M: "Medium", H: "Hard" };

  const same = (a, b) => Store.keyOf(a) === Store.keyOf(b);
  const at = x => Store.queue().findIndex(q => same(q, x));
  const href = x => x.kind === "lesson" ? info.href(x.track, x.id) : "#problem-" + x.id;
  // Title and type of an item, or null if the site no longer has it.
  function look(x) {
    if (x.kind === "lesson") { const l = info.lesson(x.track, x.id); return l ? { title: l.t, type: `${NAME[x.track]} lesson, ${l.mins} minutes` } : null; }
    const p = titles && titles.get(x.id); return p ? { title: p.title, type: `Problem, ${LEVEL[p.level]}` } : null;
  }
  async function ready() { if (!titles) try { titles = new Map((await Problems.load()).map(p => [p.id, p])); } catch (e) {} }
  // The next unfinished item after position i, or the first unfinished one from the top.
  function nextFrom(i) {
    const q = Store.queue(), open = x => !Store.finished(x) && look(x);
    return q.slice(i + 1).find(open) || q.slice(0, Math.max(0, i)).find(open) || null;
  }

  // ---------- add and remove ----------
  function add(items) {
    const q = Store.queue(), fresh = items.filter(x => at(x) < 0), room = Store.LIMIT - q.length, put = fresh.slice(0, room);
    if (put.length) Store.setQueue([...q, ...put]);
    return { put: put.length, full: fresh.length > room };
  }
  function addAndSay(items, what) {
    const before = Store.queue(), r = add(items);
    if (r.full && !r.put) return toast(`Your queue is full (${Store.LIMIT} items). Remove some first.`);
    if (!r.put) return toast(`Nothing to add: ${what} is finished or already in your queue.`);
    toast(`${r.put} item${r.put === 1 ? "" : "s"} added to your queue.${r.full ? ` It is now full (${Store.LIMIT} items).` : ""}`, "Undo", () => Store.setQueue(before));
  }
  const lessons = (t, ls) => ls.filter(l => !Store.lesson(t, l.id)).map(l => ({ kind: "lesson", track: t, id: l.id }));
  const addPart = (t, id) => { const p = info.part(t, id); if (p) addAndSay(lessons(t, p.lessons), "every lesson in this part"); };
  const addLessons = (t, ls, what) => addAndSay(lessons(t, ls), what);

  // ---------- the bar and the button on a lesson or problem page ----------
  function show(item, b) { here = item; button = b || null; draw(); if (item && Store.queue().length && !titles) ready().then(draw); }
  function draw() {
    const q = Store.queue(), left = q.filter(x => !Store.finished(x)).length;
    $("queue-count").hidden = !left; $("queue-count").textContent = left;
    const i = here ? at(here) : -1, bar = $("queue-bar");
    if (button) {
      button.textContent = i < 0 ? "Add to my queue" : "Remove from my queue";
      button.onclick = () => {
        const x = here, before = Store.queue();
        if (at(x) >= 0) { Store.setQueue(before.filter(y => !same(y, x))); toast("Removed from your queue.", "Undo", () => Store.setQueue(before)); }
        else addAndSay([x], "this");
      };
    }
    bar.hidden = i < 0; document.body.classList.toggle("hasbar", i >= 0);
    if (i < 0) { bar.innerHTML = ""; return; }
    const prev = q.slice(0, i).reverse().find(look), next = nextFrom(i), done = Store.finished(here), t = next && look(next).title;
    const word = here.kind === "lesson" && !done ? "Finished, next" : "Next";
    bar.innerHTML = `<a class="qpos" href="#queue">Queue: ${i + 1} of ${q.length}</a>${prev ? `<a class="btn" href="${href(prev)}" aria-label="Previous in queue: ${esc(look(prev).title)}">Previous</a>` : ""}
      <button class="btn go" id="queue-next">${next ? `${word}: ${esc(t)}` : here.kind === "lesson" && !done ? "Finish the queue" : "Back to my queue"}</button>`;
    $("queue-next").onclick = () => {
      const x = here;
      if (x.kind === "lesson" && !Store.finished(x)) Store.setLesson(x.track, x.id, true);
      const n = nextFrom(at(x));
      location.hash = (n ? href(n) : "#queue").slice(1);
    };
  }

  // ---------- the queue page ----------
  async function shown() { page(); await ready(); page(); }
  function page(focus) {
    const box = $("queue-page"); if (!info || !box) return;
    const q = Store.queue(), rows = q.map((x, i) => ({ x, i, d: look(x), ok: Store.finished(x) })), left = rows.filter(r => !r.ok && r.d), fin = rows.length - rows.filter(r => !r.ok).length;
    if (!q.length) {
      const starts = ["python", "go", "interview"].map(t => [t, info.next(t).slice(0, 5)]).filter(s => s[1].length);
      box.innerHTML = `<p class="empty">Your queue is empty. Open a lesson or a problem and press "Add to my queue", or begin with one of these:</p><div class="row">${starts.map(([t, l]) => `<button class="btn" data-start="${t}">Next ${l.length} ${NAME[t]} lessons</button>`).join("")}</div>`;
    } else {
      box.innerHTML = `<div class="row bankact"><span role="status">${left.length} to do, ${fin} finished</span>${left.length ? `<a class="btn go" href="${href(left[0].x)}">${fin ? "Continue" : "Start"}: ${esc(left[0].d.title)}</a>` : ""}</div>
        <ol class="qlist">${rows.map(({ x, i, d, ok }) => { const t = d ? esc(d.title) : titles || x.kind === "lesson" ? "No longer on this site" : "Loading..."; return `<li><i class="${ok ? "ok" : ""}"></i><div>${d ? `<a href="${href(x)}">${t}</a>` : `<span>${t}</span>`}<small>${d ? d.type : ""}${ok ? ", finished" : ""}</small></div>
          <span class="qact"><button data-move="-1" data-i="${i}" aria-label="Move up: ${t}" title="Move up" ${i ? "" : "disabled"}><i class="ic up" aria-hidden="true"></i></button><button data-move="1" data-i="${i}" aria-label="Move down: ${t}" title="Move down" ${i < q.length - 1 ? "" : "disabled"}><i class="ic down" aria-hidden="true"></i></button><button data-del="${i}" aria-label="Remove: ${t}">Remove</button></span></li>`; }).join("")}</ol>
        <div class="row">${fin ? `<button class="btn" data-clean="1">Remove finished items</button>` : ""}<button class="btn" data-clear="1">Clear the queue</button></div>`;
    }
    if (focus) { const [m, i] = focus, b = box.querySelector(`[data-move="${m}"][data-i="${i}"]`); (b && !b.disabled ? b : box.querySelector(`[data-move="${-m}"][data-i="${i}"]`))?.focus(); }
  }
  function press(e) {
    const b = e.target.closest("button"); if (!b) return;
    const before = Store.queue(), q = [...before], undo = text => toast(text, "Undo", () => { Store.setQueue(before); });
    if (b.dataset.start) return addAndSay(lessons(b.dataset.start, info.next(b.dataset.start).slice(0, 5)), "this");
    if (b.dataset.move) {
      const i = +b.dataset.i, j = i + +b.dataset.move; [q[i], q[j]] = [q[j], q[i]];
      Store.setQueue(q); page([b.dataset.move, j]);
    } else if (b.dataset.del) { q.splice(+b.dataset.del, 1); Store.setQueue(q); undo("Removed from your queue."); }
    else if (b.dataset.clean) { Store.setQueue(q.filter(x => !Store.finished(x))); undo("Finished items removed."); }
    else if (b.dataset.clear) { Store.setQueue([]); undo("Queue cleared."); }
  }
  function setup(i) {
    info = i; $("queue-page").addEventListener("click", press);
    Store.on(() => { draw(); if (location.hash === "#queue") page(); });
    draw();
  }
  return { setup, show, shown, addPart, addLessons };
})();
