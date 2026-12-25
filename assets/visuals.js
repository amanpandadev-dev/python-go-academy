// visuals.js: interactive pictures for the interview track. A lesson shows one with a ```visual block that holds its id.
// Models (what happens) are kept apart from drawing (how it looks), so tools/test_visuals.js can test them without a browser.
const VisualModels = (() => {
  // ---------- what happens when you type a URL ----------
  // rtt: ms to the server and back. Returns the phases with their cost.
  function journey({ rtt = 80, dnsKnown = false, reuse = false, h3 = false } = {}) {
    const p = [];
    if (!dnsKnown && !reuse) p.push({ id: "dns", name: "DNS", ms: 20, trips: [["you", "dns", "Where is shop.example?"], ["dns", "you", "At 203.0.113.7"]],
      say: "Computers need a number, not a name. The browser asks a <b>DNS resolver</b>, usually one from your internet provider. Here it already knows the answer." });
    if (!reuse && !h3) p.push({ id: "tcp", name: "TCP", ms: rtt, trips: [["you", "srv", "SYN"], ["srv", "you", "SYN-ACK"], ["you", "srv", "ACK"]],
      say: "Both sides agree that they want to talk and where they start counting. This is the <b>TCP handshake</b>. The browser can go on after one round trip." });
    if (!reuse && !h3) p.push({ id: "tls", name: "TLS", ms: rtt, trips: [["you", "srv", "Hello, my key share"], ["srv", "you", "My key share, certificate"]],
      say: "The server proves who it is with a <b>certificate</b>, and both sides work out the same secret key. With TLS 1.3 this costs one round trip." });
    if (!reuse && h3) p.push({ id: "quic", name: "QUIC", ms: rtt, trips: [["you", "srv", "Hello, my key share"], ["srv", "you", "My key share, certificate"]],
      say: "HTTP/3 uses <b>QUIC</b> on top of UDP. Connecting and encrypting happen together, in one round trip instead of two." });
    p.push({ id: "http", name: "HTTP", ms: rtt + 40, trips: [["you", "srv", "GET /tea"], ["srv", "you", "200 OK, the page"]],
      say: "Now the real question: <b>GET /tea</b>. The server needs 40 ms to think, in its code and its database, and sends the first bytes back." });
    p.push({ id: "draw", name: "Draw", ms: 60, trips: [["you", "you", "HTML, CSS, images"]],
      say: "The browser reads the HTML, asks for styles and pictures on the same connection, and <b>draws the page</b>." });
    let t = 0; for (const x of p) { x.at = t; t += x.ms; }
    return { phases: p, total: t, firstByte: t - 60 };
  }

  // ---------- one packet in its envelopes ----------
  const LAYERS = [
    { id: "app", name: "HTTP message", layer: "Application layer", bytes: 120, head: 0, reader: "The web server program", fields: [["Request", "GET /tea HTTP/1.1"], ["Host", "shop.example"]], say: "What you really want to say." },
    { id: "tcp", name: "TCP segment", layer: "Transport layer", bytes: 20, head: 20, reader: "The operating system of the server", fields: [["From port", "51514"], ["To port", "443"], ["Sequence number", "1001"]], say: "Which <b>program</b> on the computer, and which piece of the stream this is." },
    { id: "ip", name: "IP packet", layer: "Network layer", bytes: 20, head: 20, reader: "Every router on the way", fields: [["From", "10.0.0.5"], ["To", "203.0.113.7"], ["Hops left (TTL)", "64"]], say: "Which <b>computer in the world</b>. The address stays the same for the whole journey, apart from NAT." },
    { id: "eth", name: "Ethernet frame", layer: "Link layer", bytes: 18, head: 18, reader: "The next device only", fields: [["From card", "a4:83:e7:10:2b:9c"], ["To card", "00:1a:2b:3c:4d:5e"]], say: "Which <b>device next door</b>. A new envelope of this kind is used on every single hop." },
  ];
  const wrapped = n => LAYERS.slice(0, n).reduce((a, l) => a + l.bytes, 0);

  // ---------- TCP: one connection, with messages that can be lost ----------
  // lose: ids of messages that disappear on the way, such as "SYN" or "D2". Only a first attempt can be lost.
  function tcp({ lose = [], segments = 5 } = {}) {
    const HALF = 50, GAP = 10, FIRST_RTO = 1000, RTO = 300, SIZE = 100;
    const lost = new Set(lose), msgs = [], notes = [], q = []; let n = 0;
    const at = (t, f) => q.push({ t, n: n++, f });
    const st = { c: "CLOSED", s: "LISTEN" }, seen = {};
    function send(t, from, id, label, why, arrive) {
      const k = seen[id] = (seen[id] || 0) + 1, gone = k === 1 && lost.has(id);
      const m = { id, attempt: k, from, label, why, t0: t, t1: t + HALF, lost: gone, c: st.c, s: st.s }; msgs.push(m);
      at(t + HALF, () => { if (!gone) arrive(t + HALF); m.c1 = st.c; m.s1 = st.s; });
    }
    // connect
    let up = false, sUp = false;
    function syn(t, why) {
      st.c = "SYN-SENT";
      send(t, "c", "SYN", "SYN, seq 0", why, u => { if (st.s === "LISTEN") st.s = "SYN-RECEIVED"; send(u, "s", "SYN-ACK", "SYN-ACK, seq 0, ack 1", "The server agrees, confirms the client's number and sends its own.", v => { if (!up) { up = true; st.c = "ESTABLISHED"; send(v, "c", "ACK", "ACK, ack 1", "The client confirms the server's number. Both sides are ready.", () => { open(); }); data(v + GAP); } }); });
      at(t + FIRST_RTO, () => { if (!up) { notes.push({ t: t + FIRST_RTO, text: "No answer for 1 second, so the client tries again" }); syn(t + FIRST_RTO, "The first SYN, or the answer to it, was lost."); } });
    }
    const open = () => { if (!sUp) { sUp = true; st.s = "ESTABLISHED"; } };
    // send data
    const got = new Set(); let need = 1, acked = 1, dup = 0, timer = 0, fast = 0, closing = false;
    const seq = i => (i - 1) * SIZE + 1;
    function arm(t) { const mine = ++timer; at(t + RTO, () => { if (mine === timer && acked <= segments) { notes.push({ t: t + RTO, text: `No news for ${RTO} ms: the timer rings` }); piece(t + RTO, acked, "The client sends the oldest unconfirmed piece again."); arm(t + RTO); } }); }
    function piece(t, i, why) {
      send(t, "c", "D" + i, `Data ${seq(i)}-${seq(i) + SIZE - 1}`, why || "One piece of the request.", u => {
        open(); got.add(i); const before = need; while (got.has(need)) need++;
        const text = need > before ? `"I have everything up to ${seq(need) - 1}. Next, please send ${seq(need)}."` : `A piece is missing, so the server repeats: "I still need ${seq(need)}."`;
        send(u, "s", `A${i}`, `ack ${seq(need)}`, text, ((a) => v => ack(v, a))(need));
      });
    }
    function ack(t, a) {
      if (a > acked) { acked = a; dup = 0; if (acked > segments) { timer++; if (!closing) { closing = true; fin(t + 40, "The client has nothing more to say."); } } else arm(t); }
      else if (a === acked && acked <= segments && ++dup === 3 && fast !== acked) { fast = acked; notes.push({ t, text: "Three repeated ACKs: no need to wait for the timer" }); piece(t, acked, "The client sends the missing piece at once. This is called fast retransmit."); arm(t); }
    }
    function data(t) { for (let i = 1; i <= segments; i++) at(t + (i - 1) * GAP, () => piece(t + (i - 1) * GAP, i)); arm(t + (segments - 1) * GAP); }
    // close
    let finAcked = false, sFinSent = false, sFinAcked = false; const end = seq(segments + 1);
    function fin(t, why) {
      st.c = st.c === "ESTABLISHED" ? "FIN-WAIT-1" : st.c;
      send(t, "c", "FIN", `FIN, seq ${end}`, why, u => {
        if (st.s === "ESTABLISHED") st.s = "CLOSE-WAIT";
        send(u, "s", "FIN-ACK", `ack ${end + 1}`, "The server has understood. It may still finish its own sending.", () => { finAcked = true; if (st.c === "FIN-WAIT-1") st.c = "FIN-WAIT-2"; });
        if (!sFinSent) { sFinSent = true; at(u + 40, () => sfin(u + 40, "Now the server has finished, too.")); }
      });
      at(t + RTO, () => { if (!finAcked) { notes.push({ t: t + RTO, text: "The FIN was not confirmed: the client repeats it" }); fin(t + RTO, "Saying it twice does no harm."); } });
    }
    function sfin(t, why) {
      st.s = "LAST-ACK";
      send(t, "s", "FIN2", `FIN, seq 1, ack ${end + 1}`, why, u => { finAcked = true; st.c = "TIME-WAIT"; send(u, "c", "LAST", "ACK, ack 2", "The client confirms and then waits for a while (TIME-WAIT), in case this last message gets lost.", () => { sFinAcked = true; st.s = "CLOSED"; }); });
      at(t + RTO, () => { if (!sFinAcked) { notes.push({ t: t + RTO, text: "No ACK for the server's FIN: it repeats it. The waiting client can answer again" }); sfin(t + RTO, "Without TIME-WAIT, nobody would be there to answer."); } });
    }
    syn(0, "The client asks for a connection and says where its counting starts.");
    let guard = 0;
    while (q.length && guard++ < 5000) { q.sort((a, b) => a.t - b.t || a.n - b.n); q.shift().f(); }
    msgs.sort((a, b) => a.t0 - b.t0);
    return { msgs, notes, end: Math.max(...msgs.map(m => m.t1)), received: got.size, client: st.c, server: st.s };
  }

  // ---------- system lab: traffic through a design ----------
  // nodes are listed from the entrance to the end. cap: calls per second; ms: time of one call; hit: share answered here;
  // next: [[id, calls per request that gets this far]]; or: where calls go if this one is full or off; skip: can be left out.
  function flow(design, { load, off = [] }) {
    const dead = new Set(off), into = {}, res = {}; let ms = 0, cost = 0, failed = 0;
    for (const n of design.nodes) into[n.id] = 0;
    into[design.nodes[0].id] = load;
    // split: the calls are shared out equally among the parts that are switched on
    const targets = n => { const up = (n.next || []).filter(([to]) => !dead.has(to)); return !n.split ? n.next || [] : (up.length ? up : n.next).map(([to, k], i, all) => [to, k / all.length]); };
    const pass = (n, c) => { for (const [to, k] of targets(n)) into[to] += c * k; };
    for (const n of design.nodes) {
      const c = into[n.id]; let ok = 0, bad = 0;
      if (dead.has(n.id)) { if (n.skip) pass(n, c); else if (n.or) into[n.or] += c; else bad = c; }
      else {
        ok = Math.min(c, n.cap); const over = c - ok;
        if (over > 0) { if (n.or) into[n.or] += over; else bad = over; }
        const use = c / n.cap, u = Math.min(use, .9), slow = 1 + u ** 4 * .5 / (1 - u);
        if (load) ms += ok / load * n.ms * slow; cost += ok * (n.rs || 0);
        pass(n, ok * (1 - (n.hit || 0)));
      }
      const per = load ? Math.max(1, c / load) : 1; if (!n.optional) failed += bad / per;
      res[n.id] = { calls: c, ok, bad, use: dead.has(n.id) ? 0 : c / n.cap, off: dead.has(n.id), next: Object.fromEntries(targets(n)) };
    }
    failed = Math.min(load, failed);
    return { nodes: res, good: load - failed, failed, ms: Math.round(ms), cost: load ? cost / load * 1000 : 0 };
  }
  const DESIGNS = {
    gateway: { title: "An LLM gateway under load", max: 200, start: 60, unit: "requests per second",
      nodes: [
        { id: "apps", name: "Your apps", x: 0, y: 0, cap: 1e9, ms: 0, next: [["gw", 1]], fixed: true },
        { id: "gw", name: "Gateway", sub: "keys, limits, logs", x: 0, y: 1, cap: 400, ms: 5, next: [["cache", 1]] },
        { id: "cache", name: "Cache", sub: "30% are repeats", x: 0, y: 2, cap: 2000, ms: 3, hit: .3, next: [["a", 1]], skip: true },
        { id: "a", name: "Model A", sub: "fast and good", x: -1, y: 3, cap: 70, ms: 900, rs: .5, or: "b" },
        { id: "b", name: "Model B", sub: "the fallback", x: 1, y: 3, cap: 50, ms: 1500, rs: .8 }],
      tips: [
        { off: ["a"], text: "Model A is off. The gateway sends everything to B. Your apps did not have to change anything." },
        { off: ["cache"], text: "Without the cache, every repeated question costs money again, and the models see more traffic." },
        { off: ["gw"], text: "The gateway is one single door. If only one copy of it runs, it takes everything down. That is why you run several copies." }] },
    support: { title: "A support agent under load", max: 60, start: 12, unit: "messages per second",
      nodes: [
        { id: "chat", name: "Customers", x: 0, y: 0, cap: 1e9, ms: 0, next: [["agent", 1]], fixed: true },
        { id: "agent", name: "Agent service", sub: "keeps the conversation", x: 0, y: 1, cap: 80, ms: 20, next: [["llm", 3], ["docs", .8], ["orders", .6]] },
        { id: "llm", name: "Model", sub: "3 calls per message", x: 0, y: 2, cap: 100, ms: 700, rs: .3 },
        { id: "docs", name: "Help search", sub: "0.8 per message", x: -1, y: 2, cap: 60, ms: 60 },
        { id: "orders", name: "Order system", sub: "0.6 per message", x: 1, y: 2, cap: 15, ms: 150, or: "human" },
        { id: "human", name: "Human team", sub: "gets what the agent cannot do", x: 1, y: 3, cap: 10, ms: 0 }],
      tips: [
        { off: ["orders"], text: "The order system is off. The agent hands these customers to people instead of inventing an answer. Soon the team has too much to do." },
        { off: ["llm"], text: "Without the model, the agent cannot answer at all. This part needs a fallback, as in the gateway lesson." },
        { off: ["docs"], text: "Without the help search, those messages fail in this design. A better one says \"I cannot check this now\" and still helps with orders." }] },
    web: { title: "One server and one database", max: 200, start: 40, unit: "requests per second", watch: "db",
      nodes: [
        { id: "users", name: "Users", x: 0, y: 0, cap: 1e9, ms: 0, next: [["app", 1]], fixed: true },
        { id: "app", name: "App server", sub: "", x: 0, y: 1, cap: 150, ms: 30, next: [["db", 3]] },
        { id: "db", name: "Database", sub: "3 queries per request", x: 0, y: 2, cap: 300, ms: 10 }],
      tips: [
        { off: ["app"], text: "One server, one failure, and nothing works. This is a <b>single point of failure</b>." },
        { off: ["db"], text: "Pages that need data fail. The app server is healthy, but it has nothing to show." }] },
    scale: { title: "Three servers, a cache and a database", max: 1500, start: 900, unit: "requests per second", watch: "db",
      nodes: [
        { id: "users", name: "Users", x: 0, y: 0, cap: 1e9, ms: 0, next: [["lb", 1]], fixed: true },
        { id: "lb", name: "Load balancer", sub: "", x: 0, y: 1, cap: 20000, ms: 1, split: true, next: [["s1", 1], ["s2", 1], ["s3", 1]] },
        { id: "s1", name: "Server 1", sub: "", x: -1, y: 2, cap: 400, ms: 20, next: [["cache", 1]] },
        { id: "s2", name: "Server 2", sub: "", x: 0, y: 2, cap: 400, ms: 20, next: [["cache", 1]] },
        { id: "s3", name: "Server 3", sub: "", x: 1, y: 2, cap: 400, ms: 20, next: [["cache", 1]] },
        { id: "cache", name: "Cache", sub: "90% hits", x: 0, y: 3, cap: 20000, ms: 1, hit: .9, skip: true, next: [["db", 1]] },
        { id: "db", name: "Database", sub: "", x: 0, y: 4, cap: 300, ms: 15 }],
      tips: [
        ...["s1", "s2", "s3"].map(id => ({ off: [id], text: "One server is off. The load balancer noticed and shares its work out to the other two. Do they have enough room? Try 700 and 900 requests per second." })),
        { off: ["cache"], text: "The cache is empty or gone, and <b>every</b> request now reaches the database. It suddenly gets ten times the work." },
        { off: ["lb"], text: "All three servers are healthy, and nobody can reach them. The load balancer needs a second copy, too." },
        { off: ["db"], text: "The cache still answers nine of ten requests. It hides the outage until its entries expire." }] },
    shortener: { title: "A URL shortener under load", max: 12000, start: 4000, unit: "clicks per second", watch: "db",
      nodes: [
        { id: "users", name: "Clicks", x: 0, y: 0, cap: 1e9, ms: 0, next: [["lb", 1]], fixed: true },
        { id: "lb", name: "Load balancer", sub: "", x: 0, y: 1, cap: 100000, ms: 1, split: true, next: [["a1", 1], ["a2", 1]] },
        { id: "a1", name: "App 1", sub: "", x: -.5, y: 2, cap: 5000, ms: 4, next: [["cache", 1], ["events", 1]] },
        { id: "a2", name: "App 2", sub: "", x: .5, y: 2, cap: 5000, ms: 4, next: [["cache", 1], ["events", 1]] },
        { id: "cache", name: "Cache", sub: "95% hits", x: -.5, y: 3, cap: 100000, ms: 1, hit: .95, skip: true, next: [["db", 1]] },
        { id: "events", name: "Click queue", sub: "", x: .7, y: 3, cap: 50000, ms: 0, optional: true },
        { id: "db", name: "Database", sub: "", x: -.5, y: 4, cap: 1000, ms: 8 }],
      tips: [
        { off: ["cache"], text: "Without the cache, all clicks reach the database. It can take 1,000 per second." },
        { off: ["events"], text: "The click counter is off. The links still work, because counting is <b>not on the way</b> of the answer. Some clicks are not counted, and that is acceptable." },
        { off: ["db"], text: "Popular links still work from the cache. New and rare links fail." },
        { off: ["a1"], text: "One app server takes all clicks. That works up to 5,000 per second." }, { off: ["a2"], text: "One app server takes all clicks. That works up to 5,000 per second." }] },
  };

  // ---------- interview rounds ----------
  const ROUNDS = {
    "First job": [
      ["Online test", "60 to 120 min", "2 or 3 coding tasks, often multiple-choice questions on OS, networks and databases, sometimes aptitude.", "Find the length of the longest substring without repeated characters."],
      ["Technical round 1", "45 to 60 min", "One or two coding tasks, explained aloud, and basics.", "What happens when you type a URL into a browser?"],
      ["Technical round 2", "45 to 60 min", "Your projects in depth, a SQL query, a small class design.", "Design the classes for a parking lot."],
      ["HR round", "20 to 30 min", "Motivation, relocation, notice, salary.", "Tell me about a time you disagreed with a teammate."]],
    "Switching to a product company": [
      ["Recruiter call", "15 to 30 min", "Does your experience fit, why do you want to leave, notice period.", "Why do you want to change?"],
      ["Coding round", "60 min", "One or two medium tasks, with edge cases and complexity.", "Merge overlapping meetings."],
      ["Machine coding", "90 to 120 min", "A small program with clean classes that really runs.", "Build Splitwise for a group of friends."],
      ["System design", "45 to 60 min", "More often from about 2 to 3 years of experience.", "Design a rate limiter for an API."],
      ["Hiring manager", "45 min", "Your work, your decisions, your mistakes.", "Which decision in your last project would you take back?"]],
    "AI engineer": [
      ["Screening", "30 min", "What you have built, and how you know that it works.", "How did you measure the quality of your RAG system?"],
      ["Python coding", "60 min", "Practical code more often than puzzles: parsing, async, a small API.", "Call 50 prompts with at most five at a time, and retry on errors."],
      ["LLM depth", "45 to 60 min", "Retrieval, agents, evaluation, cost, safety.", "The right document exists, but the answer is wrong. How do you find out why?"],
      ["AI system design", "60 min", "A RAG chatbot or an agent, from the first box to monitoring.", "Design a support agent that can refund orders."],
      ["Project and team", "45 min", "One project in depth, and how you work with others.", "What would break first in your project with ten times the users?"]],
  };
  return { journey, LAYERS, wrapped, tcp, flow, DESIGNS, ROUNDS };
})();
if (typeof module !== "undefined") module.exports = VisualModels;

if (typeof window !== "undefined") window.Visuals = (() => {
  const M = VisualModels, esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
  const alive = el => el.isConnected;

  function frame(el, id, title, hint) {
    el.className = "vz"; el.dataset.visual = id;
    el.innerHTML = `<div class="vzh"><b>${esc(title)}</b><button data-share>Copy link</button></div><p class="vzhint">${hint}</p><div class="vzb"></div>`;
    el.querySelector("[data-share]").onclick = e => navigator.clipboard?.writeText(`${location.origin}${location.pathname}#visual-${id}`).then(() => { e.target.textContent = "Copied"; setTimeout(() => e.target.textContent = "Copy link", 1500); }, () => {});
    return el.querySelector(".vzb");
  }
  // Buttons for going through steps. show(i, animate) draws step i.
  function player(box, count, show, ms = 1700) {
    let i = 0, t = null;
    box.innerHTML = `<button data-p="first" aria-label="Back to the start">Restart</button><button data-p="back">Back</button><button data-p="next" class="main">Next</button><button data-p="play">Play</button><span class="vzn"></span>`;
    const b = k => box.querySelector(`[data-p=${k}]`);
    const stop = () => { clearInterval(t); t = null; b("play").textContent = "Play"; };
    const go = (n, anim = true) => { i = Math.max(0, Math.min(count() - 1, n)); show(i, anim && !calm()); b("back").disabled = b("first").disabled = i === 0; b("next").disabled = i === count() - 1; box.querySelector(".vzn").textContent = `${i + 1} of ${count()}`; };
    b("first").onclick = () => { stop(); go(0); }; b("back").onclick = () => { stop(); go(i - 1, false); }; b("next").onclick = () => { stop(); go(i + 1); };
    b("play").onclick = () => { if (t) return stop(); if (i === count() - 1) go(0); b("play").textContent = "Pause"; t = setInterval(() => { if (!alive(box)) return clearInterval(t); if (i >= count() - 1) return stop(); go(i + 1); }, ms); };
    return { go, stop, at: () => i };
  }

  const V = {};
  V["url-journey"] = { title: "What happens when you type a URL", lesson: "url-journey", make(el) {
    const box = frame(el, "url-journey", this.title, "Go through the steps. Then move the server further away, or open the page a second time."), P = { you: [62, 128], dns: [292, 48], srv: [292, 190] };
    box.innerHTML = `<svg viewBox="0 0 360 246" role="img" aria-label="Your browser, a DNS resolver and a web server">
      <rect width="360" height="246" class="ground"/>
      <path class="wire" d="M100 116 Q180 40 262 50M100 140 Q180 216 262 192"/>
      <g class="dev"><rect x="26" y="94" width="72" height="50" rx="6"/><rect class="scr" x="32" y="100" width="60" height="38" rx="3"/><path d="M16 150h92l-7 8H23z"/><g class="page"><rect x="37" y="106" width="28" height="4" rx="2"/><rect x="37" y="114" width="50" height="3" rx="1.5"/><rect x="37" y="120" width="44" height="3" rx="1.5"/><rect x="37" y="127" width="20" height="7" rx="2"/></g><text x="62" y="176">Your browser</text></g>
      <g class="dev"><path d="M268 34q24-12 48 0v30q-24 12-48 0z"/><path class="ln" d="M268 34q24 12 48 0M268 49q24 12 48 0"/><text x="292" y="86">DNS resolver</text></g>
      <g class="dev"><rect x="266" y="164" width="52" height="15" rx="4"/><rect x="266" y="183" width="52" height="15" rx="4"/><rect x="266" y="202" width="52" height="15" rx="4"/><g class="led"><circle cx="274" cy="171.5" r="2"/><circle cx="274" cy="190.5" r="2"/><circle cx="274" cy="209.5" r="2"/></g><text x="292" y="234">Web server</text></g>
      <g class="pk"><rect x="-13" y="-9" width="26" height="18" rx="3"/><path d="M-13 -7L0 3L13 -7"/></g><text class="say" x="180" y="22"></text></svg>
      <p class="vzmsg" aria-live="polite"></p><div class="wf" role="img"></div><p class="wft"></p><div class="vzp"></div>
      <div class="vzc"><label>Round trip to the server: <output></output><input type="range" min="10" max="300" step="10" value="80"></label>
      <label class="chk"><input type="checkbox" data-o="dnsKnown"> The address is already known</label><label class="chk"><input type="checkbox" data-o="h3"> Use HTTP/3</label><label class="chk"><input type="checkbox" data-o="reuse"> The connection is still open</label></div>`;
    const $ = s => box.querySelector(s), pk = $(".pk"), o = { rtt: 80 }; let J, steps;
    const put = (p, d) => { pk.style.transitionDuration = d + "ms"; pk.style.transform = `translate(${p[0]}px,${p[1]}px)`; };
    function show(i, anim) {
      const s = steps[i], f = J.phases[s.p]; box.dataset.phase = f.id;
      $(".say").textContent = s.text; $(".vzmsg").innerHTML = `<b class="ph">${f.name}, ${f.ms} ms.</b> ${f.say}`;
      box.classList.toggle("drawn", f.id === "draw"); pk.style.opacity = f.id === "draw" ? 0 : 1;
      if (f.id !== "draw") { put(P[s.from], 0); if (anim) { pk.getBoundingClientRect(); put(P[s.to], 1000); } else put(P[s.to], 0); }
      $(".wf").innerHTML = J.phases.map((x, k) => `<i class="${x.id} ${k <= s.p ? "on" : ""}" style="flex:${x.ms}"><span>${x.name}</span></i>`).join("");
    }
    const pl = player($(".vzp"), () => steps.length, show);
    function redo(keep) {
      J = M.journey(o); steps = J.phases.flatMap((x, p) => x.trips.map(([from, to, text]) => ({ p, from, to, text })));
      $("output").textContent = o.rtt + " ms"; $(".wft").innerHTML = `Page visible after <b>${J.total} ms</b>. First answer from the server after ${J.firstByte} ms.`;
      $(".wf").setAttribute("aria-label", J.phases.map(x => `${x.name} ${x.ms} ms`).join(", ")); pl.stop(); pl.go(keep ? pl.at() : 0, false);
    }
    $("input[type=range]").oninput = e => { o.rtt = +e.target.value; redo(true); };
    box.querySelectorAll("[data-o]").forEach(c => c.onchange = () => { o[c.dataset.o] = c.checked; redo(); }); redo();
  } };

  V["packet"] = { title: "A packet and its envelopes", lesson: "layers", make(el) {
    const box = frame(el, "packet", this.title, "Wrap the message, layer by layer. Then see how far each device opens it."), L = M.LAYERS;
    const WHO = [["Switch", 4, "A <b>switch</b> reads only the outer envelope, and passes the frame to the right cable in the same building."], ["Router", 3, "A <b>router</b> opens the frame, reads the IP address, chooses the next hop and puts the packet into a new frame."], ["Server system", 2, "The <b>operating system</b> of the server reads the port and hands the data to the right program."], ["Web server", 1, "Only the <b>web server</b> reads the message itself. With HTTPS, it is also the first one that can."]];
    box.innerHTML = `<div class="envs"></div><p class="vzmsg" aria-live="polite"></p><p class="wft"></p><div class="vzp"></div><div class="vzc"><span>Who reads what?</span>${WHO.map((w, i) => `<button data-w="${i}" aria-pressed="false">${w[0]}</button>`).join("")}</div>`;
    const $ = s => box.querySelector(s);
    function draw(n, reader) {
      let h = ""; for (let i = 0; i < n; i++) { const l = L[i], r = reader ? i === reader[1] - 1 ? "read" : i < reader[1] - 1 ? "shut" : "gone" : ""; h = `<div class="ev ${l.id} ${r}"><div class="evh"><b>${l.name}</b><small>${l.layer}</small></div><dl>${l.fields.map(f => `<div><dt>${f[0]}</dt><dd>${f[1]}</dd></div>`).join("")}</dl>${h}</div>`; }
      $(".envs").innerHTML = h; const t = M.wrapped(n), over = t - L[0].bytes;
      $(".wft").innerHTML = `${t} bytes on the wire: ${L[0].bytes} bytes of message${over ? ` and <b>${over} bytes of envelopes</b>` : ""}.`;
      box.querySelectorAll("[data-w]").forEach((b, i) => b.setAttribute("aria-pressed", reader === WHO[i]));
    }
    const pl = player($(".vzp"), () => L.length, i => { draw(i + 1); $(".vzmsg").innerHTML = `<b>${L[i].name}.</b> ${L[i].say} Read by: ${L[i].reader.toLowerCase()}.`; });
    box.querySelectorAll("[data-w]").forEach((b, i) => b.onclick = () => { pl.stop(); pl.go(3, false); draw(4, WHO[i]); $(".vzmsg").innerHTML = WHO[i][2]; }); pl.go(0, false);
  } };

  V["tcp"] = { title: "TCP: connect, send, close", lesson: "tcp-connect", make(el) {
    const box = frame(el, "tcp", this.title, "Press an arrow to lose that message on the way. TCP then has to repair it.");
    box.innerHTML = `<div class="tcps"><span>Client: <b data-c></b></span><span>Server: <b data-s></b></span></div><div class="tcpv"></div><p class="vzmsg" aria-live="polite"></p><div class="vzp"></div><div class="vzc"><span>Try:</span><button data-l="">Nothing lost</button><button data-l="SYN">Lose the SYN</button><button data-l="D1">Lose piece 1</button><button data-l="D4">Lose piece 4</button><button data-l="A2">Lose an ACK</button><button data-l="LAST">Lose the last ACK</button></div>`;
    const $ = s => box.querySelector(s); let lose = [], R, Y;
    function scale() { // long waits are shortened, so that the picture stays readable
      const ts = [...new Set([...R.msgs.flatMap(m => [m.t0, m.t1]), ...R.notes.map(n => n.t)])].sort((a, b) => a - b); let y = 30; Y = new Map([[ts[0], y]]);
      for (let i = 1; i < ts.length; i++) { const d = ts[i] - ts[i - 1]; y += Math.min(d * 1.5, 46); Y.set(ts[i], y); } return y + 24;
    }
    function show(i) {
      const H = scale(), m = R.msgs[i]; let h = `<line class="life" x1="70" x2="70" y1="18" y2="${H - 6}"/><line class="life" x1="290" x2="290" y1="18" y2="${H - 6}"/><text class="who" x="70" y="12">Client</text><text class="who" x="290" y="12">Server</text>`;
      R.msgs.forEach((x, k) => {
        if (k > i) return; const a = x.from === "c", x0 = a ? 70 : 290, x1 = a ? 290 : 70, y0 = Y.get(x.t0), y1 = Y.get(x.t1), e = x.lost ? .55 : 1, X = x0 + (x1 - x0) * e, W = y0 + (y1 - y0) * e, side = a ? 1 : -1, at = x.lost ? .3 : .42, LX = x0 + (x1 - x0) * at, LY = y0 + (y1 - y0) * at;   // the label runs along its arrow
        h += `<g class="msg ${x.lost ? "lost" : ""} ${k === i ? "now" : ""} ${x.attempt > 1 ? "again" : ""}" ${x.attempt === 1 ? `data-id="${x.id}" role="button" tabindex="0" aria-label="${esc(x.label)}. ${x.lost ? "Lost. Press to deliver it." : "Press to lose it."}"` : ""}><line class="hit" x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}"/><line x1="${x0}" y1="${y0}" x2="${X}" y2="${W}"/>${x.lost ? `<path d="M${X - 5} ${W - 5}l10 10m0-10l-10 10"/>` : `<path class="tip" d="M${X} ${W}l${-9 * side} -7l${1 * side} 8z"/>`}<text class="lbl" x="${LX}" y="${LY - 5}" transform="rotate(${Math.atan2((y1 - y0) * side, (x1 - x0) * side) * 180 / Math.PI} ${LX} ${LY})">${esc(x.label)}</text></g>`;
      });
      R.notes.forEach(n => { if (n.t <= m.t0) h += `<circle class="bell" cx="${/server's|server/.test(n.text) && /FIN: it/.test(n.text) ? 290 : 70}" cy="${Y.get(n.t)}" r="4"/>`; });
      $(".tcpv").innerHTML = `<svg viewBox="0 0 360 ${H}" aria-label="Messages between client and server, from top to bottom">${h}</svg>`;
      const last = [...R.notes].reverse().find(n => n.t === m.t0);
      $(".vzmsg").innerHTML = `<b>${esc(m.label)}${m.lost ? " <span class=\"red\">is lost</span>" : ""}.</b> ${last ? esc(last.text) + ". " : ""}${esc(m.why)}`;
      $("[data-c]").textContent = m.c1 || m.c; $("[data-s]").textContent = m.s1 || m.s;
      const v = $(".tcpv"), y = Y.get(m.t1) / H * v.scrollHeight; if (y > v.scrollTop + v.clientHeight - 30 || y < v.scrollTop + 30) v.scrollTop = Math.max(0, y - v.clientHeight / 2);
    }
    const pl = player($(".vzp"), () => R.msgs.length, show, 1300);
    function redo(i) { R = M.tcp({ lose }); box.querySelectorAll("[data-l]").forEach(b => b.setAttribute("aria-pressed", b.dataset.l === lose.join())); pl.stop(); pl.go(i, false); }
    const flip = g => { const id = g.dataset.id, k = R.msgs.findIndex(m => m.id === id); lose = lose.includes(id) ? lose.filter(x => x !== id) : [...lose, id]; redo(k); $(`[data-id="${id}"]`)?.focus({ preventScroll: true }); };
    $(".tcpv").onclick = e => { const g = e.target.closest("[data-id]"); if (g) flip(g); };
    $(".tcpv").onkeydown = e => { const g = e.target.closest("[data-id]"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); flip(g); } };
    box.querySelectorAll("[data-l]").forEach(b => b.onclick = () => { lose = b.dataset.l ? [b.dataset.l] : []; R = M.tcp({ lose }); redo(b.dataset.l ? R.msgs.findIndex(m => m.id === b.dataset.l) : R.msgs.length - 1); }); redo(2);
  } };

  function lab(key, lesson) { return { title: M.DESIGNS[key].title, lesson, make(el) {
    const D = M.DESIGNS[key], box = frame(el, "lab-" + key, D.title, "Move the slider to send more traffic. Press a box to switch it off."), W = 104, rows = Math.max(...D.nodes.map(n => n.y)) + 1, H = rows * 88 + 4;
    const X = n => 180 + n.x * 118, Yy = n => n.y * 88 + 30, by = Object.fromEntries(D.nodes.map(n => [n.id, n])); let load = D.start, off = [];
    box.innerHTML = `<div class="labv"></div><div class="kpi" aria-live="polite"></div><p class="vzmsg" aria-live="polite"></p><div class="vzc"><label>Traffic: <output></output><input type="range" min="0" max="${D.max}" step="1" value="${load}"></label><button data-reset>Reset</button></div><p class="vznote">A simple model with invented but plausible numbers. It shows how the parts depend on each other, not how fast a real product is.</p>`;
    const $ = s => box.querySelector(s);
    function draw() {
      const R = M.flow(D, { load, off }), n1 = x => x < 10 ? Math.round(x * 10) / 10 : Math.round(x); let h = "";
      // Lines run straight down or turn twice. Parts of one row that each feed several others get a lane of their own, so their lines never lie on each other.
      const elbow = (x0, y0, x1, y1, a) => { if (x0 === x1) return `M${x0} ${y0}V${y1}`; const row = D.nodes.filter(n => n.y === a.y && (n.next || []).length > 1), m = row.length > 1 ? y0 + 10 + row.indexOf(a) * 12 : (y0 + y1) / 2, s = Math.sign(x1 - x0), r = Math.min(8, m - y0, y1 - m, Math.abs(x1 - x0) / 2); return `M${x0} ${y0}V${m - r}Q${x0} ${m} ${x0 + r * s} ${m}H${x1 - r * s}Q${x1} ${m} ${x1} ${m + r}V${y1}`; };
      const wire = (a, b, c, alt) => { const x0 = X(a), y0 = Yy(a) + 28, x1 = X(b), y1 = Yy(b) - 28, side = a.y === b.y; const d = side ? `M${x0 + W / 2 * Math.sign(x1 - x0)} ${Yy(a)}H${x1 - W / 2 * Math.sign(x1 - x0)}` : elbow(x0, y0, x1, y1, a); h += `<path class="pipe ${alt ? "alt" : ""} ${c > 0 ? "flow" : ""}" style="stroke-width:${c > 0 ? 1.5 + Math.min(4, c / D.max * 5) : 1.5}" d="${d}"/>`; };
      for (const a of D.nodes) { for (const [to] of a.next || []) wire(a, by[to], R.nodes[a.id].off && !a.skip ? 0 : R.nodes[a.id].calls * (R.nodes[a.id].next[to] || 0)); if (a.or) wire(a, by[a.or], R.nodes[a.id].off ? R.nodes[a.id].calls : Math.max(0, R.nodes[a.id].calls - R.nodes[a.id].ok), true); }
      for (const n of D.nodes) { const r = R.nodes[n.id], hot = r.use > 1 ? "full" : r.use > .8 ? "warm" : "";
        h += `<g class="nd ${r.off ? "off" : hot}" transform="translate(${X(n) - W / 2} ${Yy(n) - 28})" ${n.fixed ? "" : `data-n="${n.id}" role="button" tabindex="0" aria-pressed="${r.off}" aria-label="${n.name}: ${r.off ? "off, press to switch on" : `${n1(r.calls)} calls per second, press to switch off`}"`}><rect width="${W}" height="56" rx="10"/><text x="${W / 2}" y="18" class="nm">${n.name}</text><text x="${W / 2}" y="31" class="sb">${r.off ? "switched off" : n.fixed ? `${load} per second` : `${n1(r.calls)} of ${n.cap}/s`}</text>${n.fixed ? "" : `<rect class="tr" x="10" y="40" width="${W - 20}" height="6" rx="3"/><rect class="us" x="10" y="40" width="${Math.min(1, r.use) * (W - 20)}" height="6" rx="3"/>`}</g>`; }
      const had = box.contains(document.activeElement) && document.activeElement.dataset?.n;
      $(".labv").innerHTML = `<svg viewBox="0 0 360 ${H}">${h}</svg>`; if (had) $(`[data-n="${had}"]`)?.focus({ preventScroll: true });
      const bad = load ? R.failed / load * 100 : 0;
      $("output").textContent = `${load} ${D.unit}`;
      $(".kpi").innerHTML = `<div class="${bad > 0.5 ? "bad" : ""}"><b>${bad < 10 ? Math.round(bad * 10) / 10 : Math.round(bad)}%</b><span>fail</span></div><div><b>${R.ms >= 1000 ? (R.ms / 1000).toFixed(1) + " s" : R.ms + " ms"}</b><span>average time</span></div>${R.cost ? `<div><b>₹${Math.round(R.cost)}</b><span>per 1,000</span></div>` : `<div><b>${n1(R.nodes[D.watch || D.nodes[1].id].calls)}/s</b><span>${D.watch ? "reach the database" : "calls"}</span></div>`}`;
      const tip = off.length === 1 && D.tips.find(t => t.off[0] === off[0]), full = D.nodes.filter(n => R.nodes[n.id].use > 1);
      $(".vzmsg").innerHTML = tip ? tip.text : off.length ? "Several parts are off. Which one hurts most?" : full.length ? `<b>${full.map(n => n.name).join(" and ")}</b> cannot take more. ${full.map(n => n.or ? `What ${n.name} cannot take goes to ${by[n.or].name}.` : `What ${n.name} cannot take fails.`).join(" ")}` : "Everything fits. Find the part that gets full first.";
    }
    const flip = id => { off = off.includes(id) ? off.filter(x => x !== id) : [...off, id]; draw(); };
    $(".labv").onclick = e => { const g = e.target.closest("[data-n]"); if (g) flip(g.dataset.n); };
    $(".labv").onkeydown = e => { const g = e.target.closest("[data-n]"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); flip(g.dataset.n); } };
    $("input").oninput = e => { load = +e.target.value; draw(); }; $("[data-reset]").onclick = () => { off = []; load = D.start; $("input").value = load; draw(); }; draw();
  } }; }
  V["lab-gateway"] = lab("gateway", "llm-gateway"); V["lab-support"] = lab("support", "support-agent");
  V["lab-web"] = lab("web", "sd-method"); V["lab-scale"] = lab("scale", "sd-caching"); V["lab-shortener"] = lab("shortener", "design-shortener");

  V["rounds"] = { title: "The rounds, one after the other", lesson: "interview-map", make(el) {
    const box = frame(el, "rounds", this.title, "Choose your situation, then press a round."), K = Object.keys(M.ROUNDS); let k = 0, i = 0;
    function draw() {
      const R = M.ROUNDS[K[k]], r = R[i];
      box.innerHTML = `<div class="vzc">${K.map((x, j) => `<button data-k="${j}" aria-pressed="${j === k}">${x}</button>`).join("")}</div><ol class="rail">${R.map((x, j) => `<li><button data-i="${j}" aria-pressed="${j === i}"><i>${j + 1}</i><span>${x[0]}</span></button></li>`).join("")}</ol>
        <div class="card" aria-live="polite"><h4>${r[0]}</h4><p class="wft">${r[1]}</p><p>${r[2]}</p><blockquote>${r[3]}</blockquote></div>`;
      box.querySelectorAll("button").forEach(b => b.onclick = () => { const f = b.dataset.k ? `[data-k="${b.dataset.k}"]` : `[data-i="${b.dataset.i}"]`; if (b.dataset.k) { k = +b.dataset.k; i = 0; } else i = +b.dataset.i; draw(); box.querySelector(f).focus(); });
    }
    draw();
  } };

  return { has: id => !!V[id], mount: (el, id) => V[id].make(el), info: id => V[id], ids: () => Object.keys(V), add: (id, v) => { V[id] = v; }, kit: { frame, player, esc, calm } };
})();
