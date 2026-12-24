// Tests for the logic behind the interactive pictures.  Run:  node tools/test_visuals.js
const M = require("../assets/visuals.js"), A = require("assert");
let n = 0; const t = (name, f) => { f(); n++; console.log("ok", name); };
const ids = r => r.msgs.map(m => m.id), count = (r, id) => r.msgs.filter(m => m.id === id).length;

t("journey: 20 + 80 + 80 + 120 + 60 ms", () => A.equal(M.journey({ rtt: 80 }).total, 360));
t("journey: HTTP/3 saves exactly one round trip", () => A.equal(M.journey({ rtt: 150 }).total - M.journey({ rtt: 150, h3: true }).total, 150));
t("journey: an open connection skips DNS, TCP and TLS", () => A.deepEqual(M.journey({ reuse: true }).phases.map(p => p.id), ["http", "draw"]));
t("packet: 120 bytes of message and 58 bytes of envelopes", () => A.equal(M.wrapped(4), 178));

t("tcp: the normal order of a connection", () => {
  const r = M.tcp(); A.deepEqual(ids(r).slice(0, 4), ["SYN", "SYN-ACK", "ACK", "D1"]);
  A.deepEqual(ids(r).filter(x => /FIN|LAST/.test(x)), ["FIN", "FIN-ACK", "FIN2", "LAST"]);
  A.equal(r.received, 5); A.equal(r.client, "TIME-WAIT"); A.equal(r.server, "CLOSED"); A.equal(r.notes.length, 0); A.ok(r.msgs.every(m => m.attempt === 1));
});
t("tcp: a lost SYN is repeated after one second", () => { const s = M.tcp({ lose: ["SYN"] }).msgs.filter(m => m.id === "SYN"); A.equal(s.length, 2); A.equal(s[1].t0 - s[0].t0, 1000); });
t("tcp: losing the third handshake message does no harm", () => { const r = M.tcp({ lose: ["ACK"] }); A.equal(r.notes.length, 0); A.equal(r.received, 5); });
t("tcp: piece 1 lost: exactly this one is sent again, by fast retransmit", () => {
  const r = M.tcp({ lose: ["D1"] }); A.equal(count(r, "D1"), 2); for (const i of [2, 3, 4, 5]) A.equal(count(r, "D" + i), 1);
  A.ok(r.notes[0].text.startsWith("Three repeated ACKs")); A.equal(r.notes.length, 1);
});
t("tcp: piece 4 lost: too few repeated ACKs, so the timer repairs it", () => { const r = M.tcp({ lose: ["D4"] }); A.equal(count(r, "D4"), 2); A.equal(count(r, "D5"), 1); A.ok(/timer/.test(r.notes[0].text)); });
t("tcp: a lost ACK is covered by the next one", () => { const r = M.tcp({ lose: ["A2"] }); A.ok(r.msgs.every(m => m.attempt === 1)); });
t("tcp: the last ACK of the data lost: timer, repeated piece, new ACK", () => { const r = M.tcp({ lose: ["A5"] }); A.equal(count(r, "D5"), 2); A.equal(r.server, "CLOSED"); });
t("tcp: TIME-WAIT answers a repeated FIN", () => { const r = M.tcp({ lose: ["LAST"] }); A.equal(count(r, "FIN2"), 2); A.equal(count(r, "LAST"), 2); A.equal(r.server, "CLOSED"); });
t("tcp: every single loss and every pair of losses is repaired", () => {
  const all = [...new Set(ids(M.tcp()))]; let k = 0;
  for (const a of all) for (const b of all) { const r = M.tcp({ lose: [a, b] }); A.equal(r.received, 5, a + b); A.equal(r.client, "TIME-WAIT", a + b); A.equal(r.server, "CLOSED", a + b); k++; }
  A.ok(k > 200);
});
t("lab: nothing fails at the start", () => { for (const d of Object.values(M.DESIGNS)) A.ok(M.flow(d, { load: d.start }).failed < 1e-9); });
t("lab: calls into a part are served, handed on or failed", () => {
  for (const d of Object.values(M.DESIGNS)) for (const off of [[], ...d.nodes.filter(n => !n.fixed).map(n => [n.id])]) for (let load = 0; load <= d.max; load += 5) {
    const r = M.flow(d, { load, off }); A.ok(r.failed >= 0 && r.failed <= load + 1e-9); A.ok(Math.abs(r.good + r.failed - load) < 1e-9);
    for (const n of d.nodes) if (!n.or && !n.skip) A.ok(Math.abs(r.nodes[n.id].ok + r.nodes[n.id].bad - r.nodes[n.id].calls) < 1e-6, n.id);
  }
});
t("lab: more traffic never fails less", () => { for (const d of Object.values(M.DESIGNS)) { let p = 0; for (let l = 0; l <= d.max; l++) { const f = M.flow(d, { load: l }).failed; A.ok(f >= p - 1e-9); p = f; } } });
t("gateway: at 60/s, model A gets 42 calls after the cache", () => { const r = M.flow(M.DESIGNS.gateway, { load: 60 }); A.equal(Math.round(r.nodes.a.calls), 42); A.equal(r.nodes.b.calls, 0); });
t("gateway: A off at 60/s: B takes over and nothing fails", () => { const r = M.flow(M.DESIGNS.gateway, { load: 60, off: ["a"] }); A.equal(Math.round(r.nodes.b.calls), 42); A.equal(r.failed, 0); });
t("gateway: no cache costs 1/0.7 as much", () => { const a = M.flow(M.DESIGNS.gateway, { load: 60 }).cost, b = M.flow(M.DESIGNS.gateway, { load: 60, off: ["cache"] }).cost; A.ok(Math.abs(b / a - 1 / .7) < 1e-9); });
t("support: orders off sends its customers to people", () => { const r = M.flow(M.DESIGNS.support, { load: 12, off: ["orders"] }); A.ok(Math.abs(r.nodes.human.calls - 7.2) < 1e-9); A.equal(r.failed, 0); });
// ---------- visuals-more.js ----------
const O = require("../assets/visuals-more.js");
const P4 = [["A", 0, 7], ["B", 1, 3], ["C", 2, 1], ["D", 3, 4]].map(([name, arrive, run]) => ({ name, arrive, run }));
const waits = r => r.rows.map(x => x.wait);
t("scheduler: first come", () => A.deepEqual(waits(O.schedule(P4, "fcfs")), [0, 6, 8, 8]));
t("scheduler: shortest job", () => A.deepEqual(waits(O.schedule(P4, "sjf")), [0, 7, 5, 8]));
t("scheduler: shortest time left interrupts", () => { const r = O.schedule(P4, "srtf"); A.deepEqual(waits(r), [8, 1, 0, 2]); A.equal(r.slices[0].to, 1); });
t("scheduler: round robin with slice 2, checked by hand", () => { const r = O.schedule([["A", 0, 5], ["B", 1, 3], ["C", 2, 1]].map(([name, arrive, run]) => ({ name, arrive, run })), "rr", 2); A.deepEqual(r.slices.map(s => [s.p, s.from, s.to]), [[0, 0, 2], [1, 2, 4], [2, 4, 5], [0, 5, 7], [1, 7, 8], [0, 8, 9]]); });
t("scheduler: the textbook example 24, 3, 3 gives 17 and 3", () => { const mk = l => l.map((run, i) => ({ name: "" + i, arrive: 0, run })); A.equal(O.schedule(mk([24, 3, 3]), "fcfs").wait, 17); A.equal(O.schedule(mk([24, 3, 3]), "sjf").wait, 3); });
t("scheduler: every rule does all the work, and shortest time left is never beaten", () => {
  let seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
  for (let k = 0; k < 300; k++) { const ps = Array.from({ length: 4 }, (_, i) => ({ name: "" + i, arrive: rnd(10), run: 1 + rnd(9) })), all = ["fcfs", "sjf", "srtf", "rr"].map(r => O.schedule(ps, r, 1 + rnd(4)));
    for (const r of all) ps.forEach((p, i) => A.equal(r.slices.filter(s => s.p === i).reduce((a, s) => a + s.to - s.from, 0), p.run)); A.ok(all.every(r => all[2].wait <= r.wait + 1e-9)); }
});
const orders = (a, b) => a + b === 0 ? [[]] : [...(a ? orders(a - 1, b).map(o => [0, ...o]) : []), ...(b ? orders(a, b - 1).map(o => [1, ...o]) : [])];
t("race: of the 20 possible orders, only 2 give the right result", () => { const all = orders(3, 3); A.equal(all.length, 20); A.equal(all.filter(o => O.threads([O.PLUS, O.PLUS], o, 5).x === 7).length, 2); });
t("race: with a lock, no order gives a wrong result", () => { let n = 0; for (const o of orders(5, 5)) { const s = O.threads([O.SAFE, O.SAFE], [...o, ...Array(12).fill(0), ...Array(12).fill(1), ...Array(12).fill(0)], 5); A.equal(s.x, 7); n++; } A.equal(n, 252); });
t("deadlock: happens with different orders, never with the same order", () => {
  A.ok(O.threads([O.take("L1", "L2"), O.take("L2", "L1")], [0, 1, 0, 1]).stuck);
  for (const o of orders(5, 5)) { const s = O.threads([O.take("L1", "L2"), O.take("L1", "L2")], o); A.ok(!s.stuck); const e = O.threads([O.take("L1", "L2"), O.take("L1", "L2")], [...o, ...Array(9).fill(0), ...Array(9).fill(1), ...Array(9).fill(0)]); A.ok(e.end.every(Boolean)); }
});
const BEL = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5];
t("paging: more memory can cause more faults with FIFO (Belady): 9 and 10", () => { A.equal(O.paging(BEL, 3, "fifo").faults, 9); A.equal(O.paging(BEL, 4, "fifo").faults, 10); });
t("paging: LRU 10 and 8, best possible 7 and 6", () => { A.equal(O.paging(BEL, 3, "lru").faults, 10); A.equal(O.paging(BEL, 4, "lru").faults, 8); A.equal(O.paging(BEL, 3, "opt").faults, 7); A.equal(O.paging(BEL, 4, "opt").faults, 6); });
t("paging: the best rule is never beaten, and rows show the memory", () => { for (const l of [BEL, [1, 2, 3, 1, 4, 1, 2, 5, 1, 2, 3, 1]]) for (const n of [2, 3, 4]) { const b = O.paging(l, n, "opt").faults; for (const r of ["fifo", "lru"]) { const x = O.paging(l, n, r); A.ok(b <= x.faults); for (const s of x.steps) A.deepEqual(s.rows.filter(v => v !== null).sort(), [...s.mem].sort()); } } });
t("waiting: one after the other takes 600 ms, the loop 125 ms", () => { A.equal(O.waiting({ n: 6, cpu: 5, wait: 90, mode: "one" }).end, 600); A.equal(O.waiting({ n: 6, cpu: 5, wait: 90, mode: "loop" }).end, 125); });
t("waiting: one core never does two things at once", () => { for (const cpu of [1, 5, 20, 50]) { const s = O.waiting({ n: 6, cpu, wait: 90, mode: "loop" }).rows.flat().filter(x => x[0] === "cpu").sort((a, b) => a[1] - b[1]); A.equal(s.length, 12); s.forEach((x, i) => i && A.ok(x[1] >= s[i - 1][2])); } });
t("ring: a fourth server moves about 1/4, the division about 3/4", () => { const S = ["A", "B", "C"], T = [...S, "D"]; const ring = O.moved(O.place(S, 100, "ring"), O.place(T, 100, "ring")), mod = O.moved(O.place(S, 1, "mod"), O.place(T, 1, "mod")); A.ok(ring > .15 && ring < .35, ring); A.ok(mod > .7 && mod < .8, mod); });
t("ring: keys move only to the new server", () => { const a = O.place(["A", "B", "C"], 10, "ring"), b = O.place(["A", "B", "C", "D"], 10, "ring"); a.forEach((s, i) => A.ok(s === b[i] || b[i] === "D")); });
t("ring: more points make the parts more equal", () => { const S = ["A", "B", "C", "D"], gap = v => { const s = O.share(S, O.place(S, v, "ring")); return Math.max(...s) - Math.min(...s); }; A.ok(gap(100) < gap(1)); A.ok(gap(100) < .12, gap(100)); });
t("quorum: the read is newest exactly when W + R > 3", () => { for (const W of [1, 2, 3]) for (const R of [1, 2, 3]) { const w = O.quorumWrite({ copies: [1, 1, 1], off: [], W }, 2), r = O.quorumRead({ copies: w.copies, off: [], R }); A.equal(r.value === 2, W + R > 3, `${W} ${R}`); } });
t("quorum: with one copy off, W = 3 fails and W = 2 works", () => { A.ok(!O.quorumWrite({ copies: [1, 1, 1], off: [0], W: 3 }, 2).ok); A.ok(O.quorumWrite({ copies: [1, 1, 1], off: [0], W: 2 }, 2).ok); });
t("queue: 3 workers, 20/s: 300 waiting, empty again at second 50", () => { const q = O.queue({ rate: 20, workers: 3, partitions: 4 }); A.equal(q.max, 300); A.equal(q.clear, 50); });
t("queue: more workers than partitions do not help", () => { const a = O.queue({ rate: 20, workers: 4, partitions: 4 }), b = O.queue({ rate: 20, workers: 6, partitions: 4 }); A.equal(a.max, b.max); A.equal(b.idle, 2); });
t("scale lab: one server less at 900/s is too much, at 700/s it is fine", () => { A.ok(M.flow(M.DESIGNS.scale, { load: 900, off: ["s2"] }).failed > 0); A.equal(M.flow(M.DESIGNS.scale, { load: 700, off: ["s2"] }).failed, 0); });
t("scale lab: without the cache the database gets ten times the calls", () => { const a = M.flow(M.DESIGNS.scale, { load: 900 }).nodes.db.calls, b = M.flow(M.DESIGNS.scale, { load: 900, off: ["cache"] }).nodes.db.calls; A.ok(Math.abs(b / a - 10) < 1e-6); });
t("shortener lab: links work without the click queue", () => A.equal(M.flow(M.DESIGNS.shortener, { load: 4000, off: ["events"] }).failed, 0));

// ---------- visuals-db.js ----------
const D = require("../assets/visuals-db.js");
t("tree: every key is found in three steps", () => { for (const k of D.LEAVES.flat()) { const r = D.find(k); A.equal(r.steps.length, 3); A.deepEqual(r.hits, [k]); } });
t("tree: a key that does not exist is not found", () => A.deepEqual(D.find(43).hits, []));
t("tree: every range gives exactly the right keys", () => { const all = D.LEAVES.flat(); for (let a = 1; a < 84; a++) for (let b = a; b < 84; b++) { const r = D.find(a, b); A.deepEqual(r.hits, all.filter(k => k >= a && k <= b), a + "-" + b); } });
t("tree: one row in a billion needs 5 pages", () => { const p = D.pages(1e9, "one"); A.equal(p.levels, 4); A.equal(p.index, 5); A.equal(p.scan, 1e7); });
t("tree: an index is worse for 40 percent of the rows", () => { for (let n = 3; n <= 9; n++) { const p = D.pages(10 ** n, "many"); A.ok(p.index > p.scan); } });
const every = (a, b) => orders(a, b).map(o => [...o, 0, 1, 0, 1, 0, 1, 0, 1]);
t("transactions: read committed allows all three mistakes", () => {
  A.ok(every(3, 2).some(o => { const s = D.transactions("twice", "rc", o).tx[0].seen; return s[0] !== s[1]; }));
  A.ok(every(3, 3).some(o => D.transactions("lost", "rc", o).db.x === 4)); A.ok(every(3, 3).some(o => { const d = D.transactions("skew", "rc", o).db; return d.asha + d.ravi === 0; }));
});
t("transactions: repeatable read stops the first two, but not the two doctors", () => {
  for (const o of every(3, 2)) { const s = D.transactions("twice", "rr", o).tx[0].seen; A.equal(s[0], s[1]); }
  for (const o of every(3, 3)) { const s = D.transactions("lost", "rr", o); A.equal(s.db.x, 5 - s.tx.filter(x => x.state === "done").length); }
  A.ok(every(3, 3).some(o => { const d = D.transactions("skew", "rr", o).db; return d.asha + d.ravi === 0; }));
});
t("transactions: serializable stops all of them, and at least one always succeeds", () => { for (const o of every(3, 3)) { const s = D.transactions("skew", "ser", o); A.ok(s.db.asha + s.db.ravi >= 1); A.ok(s.over); A.ok(s.tx.some(x => x.state === "done")); } });
t("one table: a careless change leaves two cities. Three tables: never", () => { A.equal(new Set(D.normal(false, "move").rows.filter(r => r[1] === "Asha").map(r => r[2])).size, 2); A.equal(D.normal(true, "move").customers.filter(c => c[0] === "Asha").length, 1); A.ok(D.normal(true, "delete").products.some(p => p[0] === "Honey")); });
t("stores: every question is answered for every store", () => { for (const q of Object.values(D.ASK)) for (const k of Object.keys(D.STORES)) { A.ok(q[k][0] >= 0 && q[k][0] <= 3); A.ok(q[k][1].length > 10); } });
t("SQL desk: the judge notices columns, rows, order, values and hidden data", () => {
  const a = (rows, hid = [[1]]) => [{ columns: rows[0] ? rows[0].map(() => "c") : ["c"], rows }, { columns: ["c"], rows: hid }], w = a([[1], [2]]);
  A.ok(D.judge(a([[2], [1]]), w, false).ok); A.ok(/order/.test(D.judge(a([[2], [1]]), w, true).text)); A.ok(/too many/.test(D.judge(a([[1], [2], [2]]), w).text)); A.ok(/missing/.test(D.judge(a([[1]]), w).text)); A.ok(/column/.test(D.judge(a([[1, 1], [2, 2]]), w).text)); A.ok(/value/.test(D.judge(a([[1], [3]]), w).text)); A.ok(/second set/.test(D.judge(a([[1], [2]], [[5]]), w).text)); A.ok(D.judge([{ error: "x" }], w).error);
});
// ---------- Git ----------
const G = require("../assets/visuals-git.js"), git = (s, ...c) => c.reduce((x, y) => G.run(x, y).s, s), msgs = (s, b) => [...G.reach(s, s.branches[b])].map(id => G.get(s, id).msg);
t("git: a commit moves only the current branch", () => { const s = git(G.start("free"), "git switch -c fix", 'git commit -m "x y"'); A.notEqual(s.branches.fix, s.branches.main); A.equal(G.get(s, s.branches.fix).msg, "x y"); A.equal(G.get(s, s.branches.fix).parents[0], s.branches.main); });
t("git: merge without own commits is a fast-forward", () => { const r = G.run(git(G.start("free"), "git switch -c fix", 'git commit -m "x"', "git switch main"), "git merge fix"); A.ok(/Fast-forward/.test(r.out)); A.equal(r.s.branches.main, r.s.branches.fix); });
t("git: merge of two sides has two parents", () => { const s = git(G.start("merge"), "git merge search"), c = G.get(s, s.branches.main); A.equal(c.parents.length, 2); A.equal(c.msg, "Merge branch 'search'"); A.equal(c.tree.length, 5); });
t("git: rebase makes new commits, keeps the messages, leaves main alone", () => { const a = G.start("rebase"), s = git(a, "git rebase main"); A.equal(s.branches.main, a.branches.main); A.notEqual(s.branches.search, a.branches.search); A.deepEqual(msgs(s, "search").slice(0, 3), ["search by price", "search box", "fix the phone number"]); });
t("git: revert keeps the history and removes the change", () => { const a = G.start("undo"), s = git(a, "git revert HEAD~1"); A.ok(G.reach(s, s.branches.main).has(a.bad)); A.ok(!G.get(s, s.branches.main).tree.includes("f3")); });
t("git: an unmerged branch is protected, wrong commands change nothing", () => { const s = git(G.start("merge")); for (const c of ["git branch -d search", "git branch -d main", "git commit", "git push", "ls", "git switch nowhere", "git revert nothing", "git branch HEAD", "git branch __proto__", "git switch constructor", "git merge toString", ""]) { const r = G.run(s, c); A.ok(r.bad, c); A.equal(r.s, s); } });
t("git: a branch may be called constructor", () => { const s = git(G.start("free"), "git switch -c constructor", 'git commit -m "x"'); A.equal(s.head.branch, "constructor"); A.equal(msgs(s, "constructor").length, 3); });
t("git: every task can be solved, and is not solved at the start", () => { const way = { branch: ["git switch -c fix", 'git commit -m "a"', "git switch main", "git merge fix"], merge: ["git merge search"], rebase: ["git rebase main", "git switch main", "git merge search"], undo: ["git revert HEAD~1"] };
  for (const k in way) { A.ok(!G.TASKS[k].done(G.start(k)), k); A.ok(G.TASKS[k].done(git(G.start(k), ...way[k])), k); } A.ok(!G.TASKS.rebase.done(git(G.start("rebase"), "git switch main", "git merge search"))); });

// ---------- Start here ----------
const S = require("../assets/start.js"), TOC = require("../content/toc.json"), partsOf = tr => TOC.parts.map(p => ({ ...p, lessons: p.lessons.filter(l => l.only ? l.only === tr : tr !== "interview") })).filter(p => p.lessons.length);
t("start: every lesson and topic that the page names exists", () => {
  for (const R of Object.values(S.ROUTES)) for (const s of R.steps) { const p = partsOf(R.track).find(x => x.id === s.part); A.ok(p, s.part); for (const id of [...(Array.isArray(s.now) ? s.now : []), ...(s.skilled || [])]) A.ok(p.lessons.some(l => l.id === id), s.part + ":" + id); for (const m of s.more || []) { const [a, b] = m.split(":"); A.ok(partsOf(R.track).find(x => x.id === a).lessons.some(l => l.id === b), m); } }
  for (const [, list] of S.TOPICS) for (const x of list) { const id = x.split("|")[1], tr = { py: "python", go: "go", iv: "interview" }[id.slice(0, 2)]; A.ok(partsOf(tr).some(p => p.lessons.some(l => l.id === id.slice(3))), x); }
});
t("start: no lesson twice in a route, and the shorter route is shorter", () => { for (const k in S.ROUTES) for (const works of [false, true]) { const p = S.plan(k, partsOf(S.ROUTES[k].track), { works }, () => false), ids = p.steps.flatMap(s => s.now.map(l => l.id)); A.equal(new Set(ids).size, ids.length, k); A.equal(p.left, p.mins); if (k !== "interview") A.ok(S.plan(k, partsOf(S.ROUTES[k].track), { works: true }, () => false).mins < S.plan(k, partsOf(S.ROUTES[k].track), {}, () => false).mins); } });
t("start: finished lessons and solved problems are taken off", () => { const P = partsOf("python"), a = S.plan("ai", P, {}, () => false), b = S.plan("ai", P, { solved: 10 }, (tr, id) => id === "strings"); A.equal(a.left - b.left, 10 * 25 + 2 * P.find(p => p.id === "data-structures").lessons.find(l => l.id === "strings").mins); const c = S.plan("ai", P, { solved: 60 }, () => true); A.equal(c.left, 0); A.equal(c.next, undefined); });

console.log(n, "tests passed");
