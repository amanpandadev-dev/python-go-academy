// account.js: sign in with Google, sign out, and keep progress in the student's own database rows.
//
// Security notes
//   * Sign-in uses the PKCE flow: the ?code= in the address only works together with a secret that this browser
//     created when the student pressed the button. A sign-in link made by someone else is refused.
//   * Requests carry the login in an Authorization header, not in a cookie, so another website cannot make the
//     browser send them (no cross-site request forgery).
//   * The database checks every request itself (supabase/migrations). Nothing here is needed for safety there.
//   * Text from the account (the name, the email) is always written with textContent.
window.Account = (() => {
  const $ = id => document.getElementById(id);
  const CFG = window.PGA_CONFIG || {};
  const KEY = "pga-auth";                                   // where supabase-js keeps the login
  const framed = (() => { try { return self !== top; } catch (e) { return true; } })();
  const on = !!(CFG.url && CFG.key) && !framed;             // inside someone else's page there are no account buttons to trick a click onto

  // ---------- coming back from Google: clean the address first, before anything else reads it ----------
  const q = new URLSearchParams(location.search), code = q.get("code"), refused = q.has("error");
  if (code || refused || /^#(error|access_token|error_description)=/.test(location.hash)) {
    let back = "#home";
    try { back = sessionStorage.getItem("pga-return") || back; sessionStorage.removeItem("pga-return"); } catch (e) {}
    history.replaceState(null, "", location.pathname + (/^#[a-z0-9-]{1,90}$/.test(back) ? back : "#home"));
  }

  let db = null, user = null, sync = "idle", busy = null, timer = null, wait = 0, lastPull = 0, epoch = 0, settling = false, ending = false;
  const draw = () => { link(); if (location.hash === "#account") shown(); };
  const setSync = s => { sync = s; const el = $("sync-line"); if (el) el.textContent = syncText(); };
  const syncText = () => {
    const n = Object.keys(Store.unsaved()).length;
    return sync === "saving" ? "Saving..." : sync === "offline" ? `Not connected. ${n ? `${n} change${n === 1 ? "" : "s"} will be saved when the connection is back.` : "Showing the last saved copy."}`
      : n ? `${n} change${n === 1 ? "" : "s"} waiting to be saved.` : "Everything is saved to your account.";
  };
  function link() { const a = $("acct-link"); a.hidden = !on; a.textContent = user ? "Account" : "Sign in"; }

  // ---------- questions in a small window; closing it counts as "no" ----------
  function ask(title, text, yes, no) {
    return new Promise(res => {
      const d = $("ask"); d.textContent = "";
      const h = document.createElement("h2"), p = document.createElement("p"), row = document.createElement("div");
      h.textContent = title; h.id = "ask-title"; p.textContent = text; row.className = "row"; d.setAttribute("aria-labelledby", "ask-title");
      let answer = false;
      for (const [t, v] of [[yes, true], [no, false]]) { const b = document.createElement("button"); b.className = v ? "btn go" : "btn"; b.textContent = t; b.onclick = () => { answer = v; d.close(); }; row.append(b); }
      d.append(h, p, row); d.onclose = () => res(answer); d.showModal();
    });
  }

  // ---------- database: read everything, write what changed ----------
  async function all(table, columns, order) {
    const rows = [];
    for (let from = 0; ; from += 1000) {                    // the API returns at most 1,000 rows at a time
      let r = db.from(table).select(columns); for (const o of order) r = r.order(o);
      const { data, error } = await r.range(from, from + 999);
      if (error) throw error;
      rows.push(...data); if (data.length < 1000) return rows;
    }
  }
  async function readAll() {
    const [p, qs, qu] = await Promise.all([all("progress", "kind,track,item_id", ["kind", "track", "item_id"]), all("question_state", "question_id,rating,marked", ["question_id"]), all("queue_items", "kind,track,item_id", ["position"])]);
    return Store.tidy({
      done: p.filter(r => r.kind === "lesson").map(r => `${r.track}:${r.item_id}`), solved: p.filter(r => r.kind === "problem").map(r => r.item_id),
      marks: qs.filter(r => r.marked).map(r => r.question_id), rate: Object.fromEntries(qs.filter(r => r.rating).map(r => [r.question_id, r.rating])),
      queue: qu.map(r => ({ kind: r.kind, track: r.track, id: r.item_id })),
    });
  }
  const must = r => { if (r.error) throw r.error; };
  const groups = (list, n = 500) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
  async function writeChanges(sent) {
    const s = Store.get(), add = [], drop = {}, rate = [], unrate = [];
    for (const k of Object.keys(sent)) {
      const [kind, track, id] = k.split(":");
      if (kind === "question") s.rate.has(id) || s.marks.has(id) ? rate.push({ question_id: id, rating: s.rate.get(id) || null, marked: s.marks.has(id) }) : unrate.push(id);
      else if (kind !== "queue") Store.finished({ kind, track, id }) ? add.push({ kind, track, item_id: id }) : (drop[`${kind}:${track}`] ||= []).push(id);
    }
    const held = [], old = r => r.error && r.error.code === "23514";          // the database is older than the site and does not know the newest course yet
    const isNew = x => x.track === "interview", put = g => db.from("progress").upsert(g, { onConflict: "user_id,kind,track,item_id", ignoreDuplicates: true });
    for (const g of groups(add.filter(x => !isNew(x)))) must(await put(g));
    for (const g of groups(add.filter(isNew))) { const r = await put(g); old(r) ? held.push(...g.map(x => `${x.kind}:${x.track}:${x.item_id}`)) : must(r); }
    for (const [k, ids] of Object.entries(drop)) { const [kind, track] = k.split(":"); for (const g of groups(ids, 100)) must(await db.from("progress").delete().eq("kind", kind).eq("track", track).in("item_id", g)); }
    for (const g of groups(rate)) must(await db.from("question_state").upsert(g, { onConflict: "user_id,question_id" }));
    for (const g of groups(unrate, 100)) must(await db.from("question_state").delete().in("question_id", g));
    if (sent["queue::"]) {
      let r = await db.rpc("save_queue", { items: s.queue });
      if (old(r) && s.queue.some(isNew)) { held.push("queue::"); r = await db.rpc("save_queue", { items: s.queue.filter(x => !isNew(x)) }); }
      must(r);
    }
    return held;                                                                // these stay in this browser and are tried again later
  }
  const refusedByRules = e => /^(22|23)/.test(e && e.code || ""); // the database says the data itself is not allowed

  // One job at a time: optionally read the account, then send what this browser has changed.
  function run(pull) {
    if (!user || settling || Store.owner() !== user.id) return Promise.resolve(false);
    if (busy) return busy.then(() => pull || Object.keys(Store.unsaved()).length ? run(pull) : true);
    const mine = epoch;
    clearTimeout(timer);
    busy = (async () => {
      try {
        if (pull) {
          const remote = await readAll(); if (mine !== epoch) return false;
          Store.reload(); overlay(remote, Store.unsaved()); lastPull = Date.now();
        }
        const sent = Store.unsaved();
        if (Object.keys(sent).length) { setSync("saving"); const held = await writeChanges(sent); if (mine !== epoch) return false; for (const k of held) delete sent[k]; Store.saved(sent); }
        wait = 0; setSync("idle"); return true;
      } catch (e) {
        if (mine !== epoch) return false;
        if (refusedByRules(e)) { Store.saved(Store.unsaved()); setSync("idle"); toast("Some changes could not be saved to your account."); return false; }
        setSync("offline"); wait = Math.min(300, wait ? wait * 2 : 15); timer = setTimeout(() => run(true), wait * 1000);
        if (e && (e.code === "PGRST301" || e.status === 401)) verify();
        return false;
      }
    })().finally(() => { busy = null; });
    return busy;
  }
  // The account's copy wins, except for changes made here that it has not received yet.
  function overlay(remote, unsaved) {
    const s = Store.get(), put = (set, v, yes) => yes ? set.add(v) : set.delete(v);
    for (const k of Object.keys(unsaved)) {
      const [kind, track, id] = k.split(":");
      if (kind === "lesson") put(remote.done, `${track}:${id}`, s.done.has(`${track}:${id}`));
      else if (kind === "problem") put(remote.solved, id, s.solved.has(id));
      else if (kind === "queue") remote.queue = s.queue;
      else { put(remote.marks, id, s.marks.has(id)); s.rate.has(id) ? remote.rate.set(id, s.rate.get(id)) : remote.rate.delete(id); }
    }
    Store.put(remote, user.id, unsaved);
  }

  // ---------- the first time this browser meets an account ----------
  async function settle() {
    if (settling || !user) return; settling = true; const mine = epoch;
    try {
      const remote = await readAll(); if (mine !== epoch) return;
      Store.reload(); if (Store.owner() === user.id) return;                       // another tab already did it
      if (Store.owner()) Store.leave();                                            // left over from a different account
      const s = Store.get(), extra = {}, count = { lesson: 0, problem: 0, question: 0, queue: 0 };
      for (const k of s.done) if (!remote.done.has(k)) { extra[`lesson:${k}`] = 1; count.lesson++; }
      for (const id of s.solved) if (!remote.solved.has(id)) { extra[`problem:python:${id}`] = 1; count.problem++; }
      for (const id of new Set([...s.marks, ...s.rate.keys()])) if ((s.marks.has(id) && !remote.marks.has(id)) || (s.rate.has(id) && !remote.rate.has(id))) { extra[`question::${id}`] = 1; count.question++; }
      const inRemote = new Set(remote.queue.map(Store.keyOf)), more = s.queue.filter(x => !inRemote.has(Store.keyOf(x)));
      if (more.length) { extra["queue::"] = 1; count.queue = more.length; }
      let add = false;
      if (Object.keys(extra).length) {
        const names = { lesson: ["finished lesson", "finished lessons"], problem: ["solved problem", "solved problems"], question: ["rated or marked question", "rated or marked questions"], queue: ["queue item", "queue items"] };
        const parts = Object.keys(count).filter(k => count[k]).map(k => `${count[k]} ${names[k][count[k] === 1 ? 0 : 1]}`);
        add = await ask("Add this browser's progress to your account?", `This browser has ${parts.join(", ").replace(/, ([^,]*)$/, " and $1")} that your account does not have. If someone else studied here, keep it separate.`, "Add it", "Keep it separate");
        if (mine !== epoch) return;
        if (!add) Store.setAside();                                                // it comes back after signing out
      }
      if (add) {
        s.done.forEach(k => remote.done.add(k)); s.solved.forEach(id => remote.solved.add(id)); s.marks.forEach(id => remote.marks.add(id));
        s.rate.forEach((r, id) => { if (!remote.rate.has(id)) remote.rate.set(id, r); });
        remote.queue = [...remote.queue, ...more].slice(0, Store.LIMIT);
      }
      Store.put(remote, user.id, add ? extra : {}); lastPull = Date.now();
    } catch (e) { setSync("offline"); clearTimeout(timer); timer = setTimeout(arrive, 15000); }
    finally { settling = false; }
    if (mine === epoch) { run(false); draw(); }
  }
  function arrive() { if (user) Store.owner() === user.id ? run(true) : settle(); }

  // ---------- session ----------
  function setUser(u) {
    if ((u && u.id) === (user && user.id)) { user = u; return; }
    epoch++; user = u; busy = null; clearTimeout(timer); sync = "idle";
    const d = $("ask"); if (d.open) d.close();
    if (!u) { Store.reload(); if (Store.owner()) Store.leave(); }
    draw(); if (u) arrive();
  }
  // Ask the login server whether this login still counts (account deleted, or signed out everywhere).
  let checked = 0;
  async function verify() {
    if (Date.now() - checked < 5000) return; checked = Date.now();
    const { error } = await db.auth.getUser();
    if (error && (error.status === 401 || error.status === 403)) { await forget(); toast("You have been signed out. Please sign in again."); }
  }
  // Remove the login from this browser even if the server cannot be reached.
  async function forget(scope = "local") {
    let ok = true;
    try { const { error } = await db.auth.signOut({ scope }); ok = !error; } catch (e) { ok = false; }
    try { for (const k of Object.keys(localStorage)) if (k.startsWith(KEY)) localStorage.removeItem(k); } catch (e) {}
    if (!ok) try { await db.auth.signOut({ scope: "local" }); } catch (e) {}
    setUser(null); return ok;
  }
  async function signIn() {
    await starting; if (!db) return toast("Sign-in could not load. Check your connection and reload the page.");
    try { sessionStorage.setItem("pga-return", location.hash === "#account" ? "#home" : location.hash); } catch (e) {}
    const { error } = await db.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname.replace(/index\.html$/, ""), queryParams: { prompt: "select_account" } } });
    if (error) toast("Sign-in could not start. Please try again.");
  }
  async function signOut(everywhere, dropCode) {
    if (ending) return; ending = true;
    try {
      if (Object.keys(Store.unsaved()).length) {
        await run(false);
        const n = Object.keys(Store.unsaved()).length;
        if (n && !await ask("Sign out without saving?", `${n} change${n === 1 ? " has" : "s have"} not reached your account, because there is no connection. Signing out now loses ${n === 1 ? "it" : "them"}.`, "Sign out anyway", "Stay signed in")) return;
      }
      const ok = await forget(everywhere ? "global" : "local");
      if (dropCode) dropMyCode();
      location.hash = "home";
      toast(ok ? everywhere ? "Signed out on all devices." : "Signed out." : everywhere ? "Signed out here only. The server could not be reached, so other devices are still signed in." : "Signed out on this browser.");
      if (dropCode) location.reload();
    } finally { ending = false; }
  }
  function dropMyCode() { try { localStorage.removeItem("pga-lab"); localStorage.removeItem("pga-probcode"); } catch (e) {} }
  function download() {
    const s = Store.plain(Store.get());
    const url = URL.createObjectURL(new Blob([JSON.stringify({ name: name(), email: user.email, exported: new Date().toISOString(), finished_lessons: s.done, solved_problems: s.solved, question_ratings: s.rate, marked_questions: s.marks, queue: s.queue }, null, 2)], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = "academy-progress.json"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  async function deleteAccount() {
    const { error } = await db.rpc("delete_my_account");
    if (error) return toast("The account could not be deleted. Check your connection and try again.");
    Store.put(Store.tidy({}), user.id, {}); dropMyCode();
    await forget(); location.hash = "home"; location.reload();
  }
  const name = () => String((user.user_metadata && (user.user_metadata.full_name || user.user_metadata.name)) || "").slice(0, 80);

  // ---------- the account page ----------
  function shown() {
    const box = $("account-page"); if (!on) return;
    if (!user) {
      box.innerHTML = `<h1>Keep your progress on every device</h1>
        <p class="lead">You can use the whole site without an account. Sign in if you want your finished lessons, solved problems, question ratings and queue on your phone and your computer.</p>
        <p><button class="btn go" id="sign-in">Continue with Google</button></p>
        <h2>What is saved</h2><p>Your name and email address from Google, and your progress. The site does not get your Google password. The code you write stays in this browser.</p>
        <p>You can download your data or delete the account at any time.</p>`;
      $("sign-in").onclick = signIn; return;
    }
    box.innerHTML = `<h1>Your account</h1><p class="lead"><strong id="acct-name"></strong><br><span id="acct-mail"></span></p>
      <p id="sync-line" role="status"></p><p id="acct-counts"></p>
      <h2>Sign out</h2><p>Your progress stays in your account and is removed from this browser.</p>
      <label class="check"><input type="checkbox" id="drop-code"> Also delete the code I wrote in this browser. Choose this on a shared computer.</label>
      <div class="row"><button class="btn go" id="sign-out">Sign out</button><button class="btn" id="sign-out-all">Sign out on all devices</button></div>
      <h2>Your data</h2><div class="row"><button class="btn" id="get-data">Download my data</button></div>
      <h2>Delete the account</h2><p>This removes your login and all saved progress for good, on every device.</p>
      <div class="row"><label>Type <b>delete</b> to confirm <input type="text" id="del-word" autocomplete="off" autocapitalize="off"></label><button class="btn danger" id="del-go" disabled>Delete my account</button></div>`;
    $("acct-name").textContent = name(); $("acct-mail").textContent = user.email || "";
    $("sync-line").textContent = syncText(); counts();
    $("sign-out").onclick = () => signOut(false, $("drop-code").checked);
    $("sign-out-all").onclick = () => signOut(true, $("drop-code").checked);
    $("get-data").onclick = download;
    $("del-word").oninput = e => { $("del-go").disabled = e.target.value.trim().toLowerCase() !== "delete"; };
    $("del-go").onclick = e => { e.target.disabled = true; deleteAccount().finally(() => { e.target.disabled = false; }); };
  }
  function counts() {
    const el = $("acct-counts"); if (!el) return; const s = Store.get();
    el.textContent = `${s.done.size} lessons finished · ${s.solved.size} problems solved · ${s.rate.size} questions rated · ${s.queue.length} in the queue`;
  }

  // ---------- start ----------
  let starting = null;
  async function start() {
    try {
      await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "assets/vendor/supabase.js"; s.onload = res; s.onerror = rej; document.head.append(s); });
    } catch (e) { return; }
    db = supabase.createClient(CFG.url, CFG.key, { auth: { flowType: "pkce", detectSessionInUrl: false, persistSession: true, autoRefreshToken: true, storageKey: KEY } });
    if (code) { const { error } = await db.auth.exchangeCodeForSession(code); if (error) toast("Sign-in did not finish. Please try again."); }
    else if (refused) toast("Sign-in was cancelled or refused. Please try again.");
    // supabase-js must not be called from inside this callback, so the work starts right after it.
    db.auth.onAuthStateChange((event, session) => setTimeout(() => {
      if (event === "INITIAL_SESSION" && session) verify();
      if (session && document.hidden && Store.owner() !== session.user.id) {       // signed in from another tab: that tab asks the question
        document.addEventListener("visibilitychange", () => db.auth.getSession().then(r => setUser(r.data.session ? r.data.session.user : null)), { once: true }); return;
      }
      setUser(session ? session.user : null);
    }, 0));
  }
  Store.on(from => {
    counts(); setSync(sync);
    if (user && from === "here") { clearTimeout(timer); timer = setTimeout(() => run(false), 800); }
  });
  if (on) {
    link(); starting = start();
    addEventListener("online", () => { wait = 0; arrive(); });
    document.addEventListener("visibilitychange", () => { if (!db || !user) return; if (document.hidden) run(false); else if (Date.now() - lastPull > 60000) { verify(); arrive(); } });
  } else { try { if (!CFG.url && Store.owner()) Store.leave(); } catch (e) {} }
  return { on, shown };
})();
