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
for (const [d, l] of [["gateway", [100, 171, 172, 200]], ["support", [25, 33, 34, 42, 60]]]) for (const x of l) { const r = M.flow(M.DESIGNS[d], { load: x }); console.log("   ", d, x, "/s -> failed", r.failed.toFixed(1), Object.entries(r.nodes).map(([k, v]) => k + " " + (v.use * 100).toFixed(0) + "%").slice(1).join(", ")); }
console.log(n, "tests passed");
