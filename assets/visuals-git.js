// visuals-git.js: a small Git in the browser for the Git lesson. The model knows commits, branches and HEAD, no file contents:
// each commit adds one file of its own, so there are no conflicts. It was compared with the real git on random commands.
const GitModel = (() => {
  const LIMIT = 14, NAME = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,19}$/;
  const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return (h.toString(16) + "0000000").slice(0, 7); };
  const copy = s => ({ commits: s.commits.map(c => ({ ...c })), branches: { ...s.branches }, head: { ...s.head }, n: s.n });
  const get = (s, id) => s.commits.find(c => c.id === id);
  const at = s => s.head.branch ? s.branches[s.head.branch] : s.head.at;
  function reach(s, from) { const seen = new Set(), todo = [from]; while (todo.length) { const id = todo.pop(); if (seen.has(id)) continue; seen.add(id); todo.push(...get(s, id).parents); } return seen; }
  const inside = (s, a, b) => reach(s, b).has(a);                                             // is a part of the history of b?
  function put(s, parents, msg, patch, tree, on) { const id = hash(`${++s.n}|${msg}|${parents}`); s.commits.push({ id, parents, msg, patch, tree, on, t: s.n }); return id; }
  const move = (s, id) => { if (s.head.branch) s.branches[s.head.branch] = id; else s.head.at = id; };
  const three = (base, a, b) => [...new Set([...a, ...b])].filter(f => { const x = a.includes(f), y = b.includes(f), z = base.includes(f); return x === y ? x : x === z ? y : x; }).sort();
  function bases(s, a, b) { const A = reach(s, a), both = [...reach(s, b)].filter(x => A.has(x)); return both.filter(x => !both.some(y => y !== x && inside(s, x, y))); }
  function baseTree(s, a, b) { const m = bases(s, a, b); return m.slice(1).reduce((tree, x) => three(baseTree(s, m[0], x), tree, get(s, x).tree), get(s, m[0]).tree); }
  function apply(tree, patch) { const f = patch.slice(1), has = tree.includes(f); return patch[0] === "+" ? (has ? null : [...tree, f].sort()) : (has ? tree.filter(x => x !== f) : null); }

  function start(kind) {
    const s = { commits: [], branches: {}, head: { branch: "main" }, n: 0 }, c = (msg, p, on) => { const f = "f" + (s.n + 1); return put(s, p ? [p] : [], msg, "+" + f, [...(p ? get(s, p).tree : []), f].sort(), on); };
    let id = c("first version", null, "main"); id = c("add the price list", id, "main"); s.branches.main = id;
    if (kind === "merge" || kind === "rebase") { let f = c("search box", id, "search"); f = c("search by price", f, "search"); s.branches.search = f; s.branches.main = c("fix the phone number", id, "main"); if (kind === "rebase") s.head.branch = "search"; }
    if (kind === "undo") { const bad = c("new prices", id, "main"); s.branches.main = c("opening hours", bad, "main"); s.bad = bad; }
    return s;
  }

  // Runs one command. Returns { s: new state, out: what git prints (shortened), say: what happened, bad: true if it was refused }.
  function run(old, line) {
    const s = copy(old); if (old.bad) s.bad = old.bad;
    const no = (out, say) => ({ s: old, out, say, bad: true }), yes = (out, say) => ({ s, out, say });
    const words = (line.trim().match(/"[^"]*"|'[^']*'|\S+/g) || []).map(w => w.replace(/^["']|["']$/g, ""));
    if (words[0] !== "git") return no(words[0] ? `${words[0]}: command not found` : "", "Each command here begins with the word git.");
    const [, cmd, ...a] = words, br = n => Object.hasOwn(s.branches, n || "") ? s.branches[n] : undefined, cur = at(s), here = s.head.branch, full = s.commits.length >= LIMIT;
    const where = x => { const m = /^(HEAD|@)(?:~(\d*)|(\^))?$/.exec(x || ""); if (m) { let id = cur, k = m[2] !== undefined ? +(m[2] || 1) : m[3] ? 1 : 0; while (k-- && id) id = get(s, id).parents[0]; return id || null; } return br(x) || (/^[0-9a-f]{4,7}$/.test(x || "") ? s.commits.find(c => c.id.startsWith(x))?.id : null) || null; };
    const lost = () => { const seen = new Set(Object.values(s.branches).flatMap(b => [...reach(s, b)])); reach(s, at(s)).forEach(x => seen.add(x)); return s.commits.filter(c => !seen.has(c.id)).length; };
    if (cmd === "log") return yes([...reach(s, cur)].map(id => get(s, id)).sort((x, y) => y.t - x.t).map(c => `${c.id} ${c.msg}`).join("\n"), "Only the commits that you can reach from HEAD are listed. Follow the lines downwards.");
    if (cmd === "status") return yes(`${here ? "On branch " + here : "HEAD detached at " + cur}\nnothing to commit, working tree clean`, "All your work is saved in commits.");
    if (cmd === "commit") {
      const i = a.findIndex(x => x === "-m" || x === "-am"), msg = (a[i + 1] || "").trim().slice(0, 40);
      if (i < 0 || !msg) return no("", 'Give the commit a message: git commit -m "what you changed"');
      if (full) return no("", "The picture is full. Press Start again.");
      const f = "f" + (s.n + 1), id = put(s, [cur], msg, "+" + f, [...get(s, cur).tree, f].sort(), here || "(none)"); move(s, id);
      return yes(`[${here || "detached HEAD"} ${id}] ${msg}`, here ? `A new commit. It points to the one before it, and the label <b>${here}</b> moved up to it. No other branch noticed anything.` : "A new commit, but no branch points to it. Make one now with git switch -c, or you will lose it.");
    }
    const make = n => !NAME.test(n || "") || n === "HEAD" ? no(`fatal: '${n || ""}' is not a valid branch name`, "Use a short name with letters, digits and dashes.") : br(n) ? no(`fatal: a branch named '${n}' already exists`, `To go there: git switch ${n}`) : Object.keys(s.branches).length >= 5 ? no("", "Five branches are enough for this picture.") : null;
    if (cmd === "branch") {
      if (!a.length) return yes(Object.keys(s.branches).sort().map(b => (b === here ? "* " : "  ") + b).join("\n"), "The star marks the branch that you are on.");
      if (a[0] === "-d" || a[0] === "-D") {
        const n = a[1]; if (!br(n)) return no(`error: branch '${n || ""}' not found`, "There is no such branch.");
        if (n === here) return no(`error: cannot delete branch '${n}' used by worktree`, "You are on this branch. Switch to another one first.");
        if (a[0] === "-d" && !inside(s, s.branches[n], cur)) return no(`error: the branch '${n}' is not fully merged`, "Git protects you: some commits exist only on this branch. git branch -D would delete it anyway.");
        delete s.branches[n]; return yes(`Deleted branch ${n}.`, "Only the label is gone. The commits that were merged are still there.");
      }
      const e = make(a[0]); if (e) return e; s.branches[a[0]] = cur; return yes("", `A new label on the same commit. Nothing was copied, and you are still on <b>${here || "no branch"}</b>.`);
    }
    if (cmd === "switch" || cmd === "checkout") {
      if (a[0] === "-c" || a[0] === "-b") { const e = make(a[1]); if (e) return e; s.branches[a[1]] = cur; s.head = { branch: a[1] }; return yes(`Switched to a new branch '${a[1]}'`, `A new label on the same commit, and HEAD now follows <b>${a[1]}</b>. The next commit goes there.`); }
      if (!br(a[0])) return no(`fatal: invalid reference: ${a[0] || ""}`, "There is no such branch. To make a new one: git switch -c name");
      s.head = { branch: a[0] }; return yes(here === a[0] ? `Already on '${a[0]}'` : `Switched to branch '${a[0]}'`, `HEAD now follows <b>${a[0]}</b>. In a real project, the files in your folder change to that state.`);
    }
    if (cmd === "merge") {
      const id = where(a[0]); if (!id) return no(`merge: ${a[0] || ""} - not something we can merge`, "Name the branch that you want to bring in.");
      if (inside(s, id, cur)) return yes("Already up to date.", `Everything from ${a[0]} is in your branch already.`);
      if (inside(s, cur, id)) { move(s, id); return yes(`Updating ${cur}..${id}\nFast-forward`, `Your branch had nothing new of its own, so its label just <b>moved forward</b>. No merge commit was needed. This is a <b>fast-forward</b>.`); }
      if (full) return no("", "The picture is full. Press Start again.");
      const msg = `Merge ${br(a[0]) ? "branch" : "commit"} '${a[0]}'${here && here !== "main" ? ` into ${here}` : here ? "" : " into HEAD"}`;
      move(s, put(s, [cur, id], msg, "", three(baseTree(s, cur, id), get(s, cur).tree, get(s, id).tree), here || "(none)"));
      return yes("Merge made by the 'ort' strategy.", "Both sides had new commits, so Git made a <b>merge commit</b> with two parents. The work of both is in it.");
    }
    if (cmd === "rebase") {
      const to = where(a[0]); if (!to) return no(`fatal: invalid upstream '${a[0] || ""}'`, "Name the branch on which you want to stand.");
      if (inside(s, to, cur) && !linearNeeds(s, cur, to)) return yes(`Current branch ${here || "HEAD"} is up to date.`, "Your commits already stand on top of it.");
      const mine = reach(s, cur), theirs = reach(s, to), known = s.commits.filter(c => theirs.has(c.id) && !mine.has(c.id)).map(c => c.patch);
      const todo = s.commits.filter(c => mine.has(c.id) && !theirs.has(c.id) && c.parents.length < 2 && !known.includes(c.patch)).sort((x, y) => x.t - y.t);
      if (s.commits.length + todo.length > LIMIT + 3) return no("", "The picture is full. Press Start again.");
      let tip = to, n = 0; for (const c of todo) { const tree = apply(get(s, tip).tree, c.patch); if (tree) { tip = put(s, [tip], c.msg, c.patch, tree, c.on); n++; } }
      move(s, tip); return yes(`Successfully rebased and updated ${here ? "refs/heads/" + here : "detached HEAD"}.`, n ? `${n === 1 ? "One commit was" : n + " commits were"} <b>made again</b> on top of ${a[0]}. Look at the ids: they are new. The old ones are grey, because no branch leads to them.` : `You had no commits of your own, so your branch now stands where ${a[0]} stands.`);
    }
    if (cmd === "reset") {
      if (!a.includes("--hard")) return no("", "In this picture only git reset --hard works, because there are no files to keep.");
      const x = a.find(y => y !== "--hard") || "HEAD", id = where(x); if (!id) return no(`fatal: ambiguous argument '${x}': unknown revision`, "This commit does not exist."); const before = lost(); move(s, id);
      return yes(`HEAD is now at ${id} ${get(s, id).msg}`, lost() > before ? "The label moved back. The grey commits are not deleted yet, but no branch leads to them. Never do this with commits that others already have." : "The label moved. All commits can still be reached from another branch.");
    }
    if (cmd === "revert") {
      const id = where(a.find(y => y !== "--no-edit")); if (!id) return no("fatal: bad revision", "Say which commit you want to undo, for example git revert HEAD.");
      const c = get(s, id); if (c.parents.length > 1) return no(`error: commit ${id} is a merge but no -m option was given.`, "A merge has two parents, and Git asks which side should stay. That is outside this picture.");
      if (full) return no("", "The picture is full. Press Start again.");
      const patch = (c.patch[0] === "+" ? "-" : "+") + c.patch.slice(1), tree = apply(get(s, cur).tree, patch); if (!tree) return no("nothing to commit, working tree clean", "Its change is not there any more, so there is nothing to undo.");
      const m = /^Revert "(.*)"$/.exec(c.msg); move(s, put(s, [cur], m ? `Reapply "${m[1]}"` : `Revert "${c.msg}"`, patch, tree, here || "(none)"));
      return yes(`[${here || "detached HEAD"} ${at(s)}] ${get(s, at(s)).msg}`, "A <b>new</b> commit with the opposite change. The history keeps both, so this is safe on a branch that you share.");
    }
    return no(`git: '${cmd || ""}' is not part of this picture`, "Here you can use commit, branch, switch, merge, rebase, revert, reset and log.");
  }
  // Rebase onto an ancestor does nothing unless there are merge commits in between, which it would flatten.
  function linearNeeds(s, cur, to) { const base = reach(s, to); return s.commits.some(c => reach(s, cur).has(c.id) && !base.has(c.id) && c.parents.length > 1); }

  const has = (s, branch, msg) => s.branches[branch] && [...reach(s, s.branches[branch])].some(id => get(s, id).msg === msg);
  const TASKS = {
    free: { title: "Free play", text: "Try any command. Nothing can break." },
    branch: { title: "1. Branch", text: "Make a branch called <b>fix</b>, make one commit on it, and bring it into <b>main</b>.", done: s => { const b = s.branches; return !!b.fix && s.head.branch === "main" && b.main === b.fix && reach(s, b.main).size > 2; }, say: "Correct. main had not moved meanwhile, so the merge was a fast-forward." },
    merge: { title: "2. Merge", text: "Both branches have new commits. Bring <b>search</b> into <b>main</b>.", done: s => has(s, "main", "search by price") && has(s, "main", "fix the phone number") && s.head.branch === "main", say: "Correct. Now look for the commit with two parents." },
    rebase: { title: "3. Rebase", text: "You are on <b>search</b>. Get everything into <b>main</b> so that the history is one straight line without a merge commit.", done: s => { const ids = [...reach(s, s.branches.main)]; return has(s, "main", "search by price") && has(s, "main", "fix the phone number") && ids.every(id => get(s, id).parents.length < 2); }, say: "Correct. First rebase, then a fast-forward. Many teams work like this." },
    undo: { title: "4. Undo", text: "The commit <b>new prices</b> is wrong, and your colleagues already have it. Undo it without changing the past.", done: s => !!s.branches.main && reach(s, s.branches.main).has(s.bad) && !get(s, s.branches.main).tree.includes("f3") && has(s, "main", "opening hours"), say: "Correct. The wrong commit is still in the history, and its change is gone." },
  };
  return { start, run, reach, at, get, TASKS, LIMIT };
})();

if (typeof module !== "undefined") module.exports = GitModel;
else {
  const M = GitModel, { frame, esc } = Visuals.kit;
  Visuals.add("git", { title: "Git: watch the branches move", lesson: "git", make(el) {
    const box = frame(el, "git", this.title, "Type a command or press one of the buttons. The newest commit is at the top."); let task = "free", s, R, past, won;
    const again = () => { s = M.start(task); past = []; won = false; R = { out: "", say: M.TASKS[task].done ? "" : "Two commits, one branch. <b>HEAD</b> shows where you are." }; };
    const tips = () => { const h = s.head.branch, others = Object.keys(s.branches).filter(b => b !== h), first = others[0], msgs = ["add a map", "fix a typo", "new photo", "better title", "more colours", "add a test"];
      return [`git commit -m "${msgs[s.n % msgs.length]}"`, ...(s.branches.fix || task === "merge" || task === "rebase" || task === "undo" ? [] : ["git switch -c fix"]), ...others.map(b => `git switch ${b}`), ...(first ? [`git merge ${first}`, `git rebase ${first}`] : []), "git revert HEAD", "git reset --hard HEAD~1", "git log --oneline"]; };
    function picture() {
      const seen = new Set([...Object.values(s.branches), M.at(s)].flatMap(b => [...M.reach(s, b)])), rows = [...s.commits].sort((a, b) => b.t - a.t), lanes = [...new Set(s.commits.map(c => c.on))], H = 38, x = c => 14 + lanes.indexOf(c.on) * 22, y = c => rows.indexOf(c) * H + H / 2, w = 6 + lanes.length * 22;
      const lines = rows.flatMap(c => c.parents.map(p => { const q = M.get(s, p), dead = !seen.has(c.id); return `<path class="gl ${dead ? "gone" : "c" + lanes.indexOf(c.on) % 6}" d="M${x(c)} ${y(c)}${x(c) === x(q) ? "" : c.parents.length > 1 ? `L${x(q)} ${y(c) + H * .8}` : `L${x(c)} ${y(q) - H * .8}`}L${x(q)} ${y(q)}"/>`; })).join("");
      const dots = rows.map(c => `<circle class="${seen.has(c.id) ? "c" + lanes.indexOf(c.on) % 6 : "gone"}" cx="${x(c)}" cy="${y(c)}" r="7"/>`).join("");
      const tag = c => { const here = M.at(s) === c.id, bs = Object.keys(s.branches).filter(b => s.branches[b] === c.id); return bs.map(b => `<em class="${b === s.head.branch ? "cur" : ""}">${b === s.head.branch ? "HEAD &rarr; " : ""}${esc(b)}</em>`).join("") + (here && !s.head.branch ? `<em class="cur">HEAD</em>` : ""); };
      return `<div class="gitg"><svg viewBox="0 0 ${w} ${rows.length * H}" width="${w}" height="${rows.length * H}" aria-hidden="true">${lines}${dots}</svg><ol>${rows.map(c => `<li class="${seen.has(c.id) ? "" : "gone"}"><code>${c.id}</code> <span>${esc(c.msg)}</span>${tag(c)}</li>`).join("")}</ol></div>`;
    }
    function draw(focus) {
      const T = M.TASKS[task]; if (!won && T.done && past.length && T.done(s)) won = true;
      box.innerHTML = `<div class="vzc vztop">${Object.entries(M.TASKS).map(([k, t]) => `<button data-task="${k}" aria-pressed="${k === task}">${t.title}</button>`).join("")}</div>
        <p class="gtask">${T.text}</p>${picture()}
        <div class="gterm"><label><span aria-hidden="true">$</span><input type="text" aria-label="Git command" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="git ..."></label><button class="main" data-run>Run</button></div>
        <pre class="gout" ${R.out ? "" : "hidden"}>${esc(R.out)}</pre><p class="vzmsg" aria-live="polite">${won ? `<b>${T.say}</b> ` : ""}${R.say}</p>
        <div class="vzc gtips">${tips().map(t => `<button data-cmd="${esc(t)}">${esc(t.replace(/^git /, ""))}</button>`).join("")}</div><div class="vzc"><button data-back ${past.length ? "" : "disabled"}>One step back</button><button data-again>Start again</button></div>`;
      if (focus) (box.querySelector(focus) || box.querySelector("input")).focus();
    }
    const go = (line, focus) => { if (!line.trim()) return; const r = M.run(s, line); if (!r.bad && r.s !== s) past.push([s, R]); s = r.s; R = { out: `$ ${line}${r.out ? "\n" + r.out : ""}`, say: r.say }; draw(focus); };
    box.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset; if (d.task) { task = d.task; again(); draw(`[data-task=${task}]`); } else if (d.cmd) go(d.cmd, `[data-cmd="${CSS.escape(d.cmd)}"]`); else if ("run" in d) go(box.querySelector("input").value, "input"); else if ("back" in d) { [s, R] = past.pop(); won = false; draw("[data-back]:not(:disabled)"); } else if ("again" in d) { again(); draw("[data-again]"); } });
    box.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("input")) { e.preventDefault(); go(e.target.value, "input"); } });
    again(); draw();
  } });
}
