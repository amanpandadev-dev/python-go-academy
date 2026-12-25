// playgrounds.js: interactive data-structure playgrounds. Each one shows the matching Python and Go code.
// In the code snippets, a trailing "# @name" or "// @name" marks a line that an animation step can highlight.
window.Playgrounds = (() => {
  const $ = id => document.getElementById(id);
  const esc = Viz.esc;
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const NS = 'class="t-mono"';

  // ---------- code panel ----------
  let codeLang = "python", code = null, codeMark = null;
  function hl(line, l) {
    try { return hljs.highlight(line, { language: l === "go" ? "go" : "python", ignoreIllegals: true }).value; } catch (e) { return esc(line); }
  }
  function setCode(title, snippets, mark) {
    code = { title, snippets }; codeMark = mark || null; drawCode();
  }
  function markLine(key) { codeMark = key; drawCode(); }
  function drawCode() {
    if (!code) return;
    const lng = code.snippets[codeLang] ? codeLang : "python"; // the AI playgrounds have Python code only
    $("pg-go").parentElement.hidden = !code.snippets.go;
    const src = code.snippets[lng] || "";
    let target = 0;
    const lines = src.split("\n").map((l, i) => {
      const m = /\s*(#|\/\/) @(\w+)\s*$/.exec(l);
      if (m) { if (m[2] === codeMark) target = i + 1; l = l.slice(0, m.index); }
      return l;
    });
    $("pg-code-title").textContent = code.title;
    $("pg-code").innerHTML = lines.map((l, i) => `<div class="${i + 1 === target ? "next" : ""}"><span class="n">${i + 1}</span><span>${hl(l, lng) || " "}</span></div>`).join("");
  }
  function setLang(l) {
    codeLang = l;
    $("pg-py").classList.toggle("on", l === "python"); $("pg-py").setAttribute("aria-pressed", l === "python");
    $("pg-go").classList.toggle("on", l === "go"); $("pg-go").setAttribute("aria-pressed", l === "go");
    drawCode();
    try { localStorage.setItem("pga-pglang", l); } catch (e) {}
  }

  // ---------- step player shared by animated operations ----------
  const players = [];
  function player(stepBtn, playBtn, apply) {
    let frames = [], i = 0, timer = null;
    const stop = () => { clearInterval(timer); timer = null; playBtn.textContent = "Play"; };
    const show = () => { apply(frames[i], i === frames.length - 1); stepBtn.disabled = playBtn.disabled = i >= frames.length - 1; };
    stepBtn.onclick = () => { stop(); if (i < frames.length - 1) { i++; show(); } };
    playBtn.onclick = () => {
      if (timer) return stop();
      playBtn.textContent = "Pause";
      timer = setInterval(() => { if (i >= frames.length - 1) return stop(); i++; show(); }, 850);
    };
    const p = { start(f, autoplay) { stop(); frames = f; i = 0; show(); if (autoplay && f.length > 1) playBtn.click(); }, stop };
    players.push(p);
    return p;
  }
  const controls = (pfx) => `<div class="row" style="margin-top:10px"><button class="btn" id="${pfx}-step" disabled>Next step</button><button class="btn" id="${pfx}-play" disabled>Play</button></div>`;
  function logTo(id, py, go) {
    $(id).insertAdjacentHTML("afterbegin", `<div>${esc(codeLang === "go" ? go : py)}</div>`);
  }

  // ======================================================================
  const P = [];

  // ---------- stack ----------
  let stack = [3, 8, 5];
  P.push({
    id: "stack", title: "Stack",
    html: `<h2>Stack</h2><p class="hint">Last in, first out, like a pile of plates. Push and pop happen at the top only, so both are O(1).</p>
      <div class="row"><input id="st-in" type="number" value="7" aria-label="Value" style="width:90px"><button class="btn go" id="st-push">Push</button><button class="btn" id="st-pop">Pop</button><button class="btn" id="st-peek">Peek</button><button class="btn" id="st-clear">Clear</button></div>
      <div class="stage"><svg id="st-svg" height="330"></svg></div><div class="log" id="st-log"></div>`,
    code: { python: `stack = []
stack.append(7)        # push  @push
top = stack.pop()      # pop   @pop
top = stack[-1]        # peek  @peek
is_empty = not stack   # @empty`, go: `stack := []int{}
stack = append(stack, 7)        // push  @push
top := stack[len(stack)-1]      // pop: read the top  @pop
stack = stack[:len(stack)-1]    //      then shrink   @pop2
top = stack[len(stack)-1]       // peek  @peek
isEmpty := len(stack) == 0      // @empty` },
    init() {
      const draw = (hi) => {
        const svg = $("st-svg"), w = svg.parentElement.clientWidth; svg.setAttribute("width", w);
        const bw = 140, x = (w - bw) / 2, base = 300;
        let s = `<path d="M${x - 12} 40V${base + 8}H${x + bw + 12}V40" fill="none" style="stroke:var(--ink)" stroke-width="2"/>`;
        stack.forEach((v, i) => {
          const y = base - (i + 1) * 40, top = i === stack.length - 1;
          s += `<rect x="${x}" y="${y}" width="${bw}" height="34" rx="6" style="fill:${top ? "var(--machine)" : "var(--well)"}"/><text x="${x + bw / 2}" y="${y + 23}" text-anchor="middle" ${NS} font-size="16" font-weight="600" style="fill:${top ? "var(--on-machine)" : "var(--ink)"}">${esc(v)}</text>`;
          if (top) s += `<text x="${x + bw + 24}" y="${y + 22}" font-size="14" style="fill:var(--machine-ink)" class="t-sans">top (index ${i})</text>`;
        });
        if (!stack.length) s += `<text x="${w / 2}" y="${base - 14}" text-anchor="middle" style="fill:var(--dim)" class="t-sans" font-size="14">empty</text>`;
        svg.innerHTML = s;
      };
      $("st-push").onclick = () => {
        if (stack.length >= 6) return logTo("st-log", "# Full for this demo: pop first", "// Full for this demo: pop first");
        const v = +$("st-in").value || rnd(1, 99); stack.push(v); markLine("push");
        logTo("st-log", `stack.append(${v})`, `stack = append(stack, ${v})`); $("st-in").value = rnd(1, 99); draw();
      };
      $("st-pop").onclick = () => {
        if (!stack.length) { markLine("empty"); return logTo("st-log", "stack.pop()  # IndexError: pop from empty list", "// panic: index out of range: check len(stack) first"); }
        const v = stack.pop(); markLine("pop"); logTo("st-log", `stack.pop()  # returned ${v}`, `top := stack[len(stack)-1]  // ${v}, then shrink`); draw();
      };
      $("st-peek").onclick = () => { markLine("peek"); logTo("st-log", stack.length ? `stack[-1]  # ${stack[stack.length - 1]}` : "stack[-1]  # IndexError", stack.length ? `stack[len(stack)-1]  // ${stack[stack.length - 1]}` : "// panic: index out of range"); };
      $("st-clear").onclick = () => { stack = []; markLine("empty"); logTo("st-log", "stack.clear()", "stack = stack[:0]"); draw(); };
      this.draw = draw; draw();
    },
  });

  // ---------- queue ----------
  let queue = ["A", "B", "C"];
  P.push({
    id: "queue", title: "Queue",
    html: `<h2>Queue</h2><p class="hint">First in, first out, like a line at a counter. Add at the back, remove from the front.</p>
      <div class="row"><input id="q-in" type="text" value="D" aria-label="Value" style="width:90px"><button class="btn go" id="q-add">Enqueue</button><button class="btn" id="q-rem">Dequeue</button><button class="btn" id="q-clear">Clear</button></div>
      <div class="stage"><svg id="q-svg" height="170"></svg></div><div class="log" id="q-log"></div>`,
    code: { python: `from collections import deque
q = deque()
q.append("D")          # enqueue: O(1)  @add
front = q.popleft()    # dequeue: O(1)  @rem
# Avoid list.pop(0): it shifts every item, O(n)`, go: `q := []string{}
q = append(q, "D")     // enqueue  @add
front := q[0]          // dequeue: read the front  @rem
q = q[1:]              //          then drop it    @rem2
// For heavy use, container/list gives O(1) at both ends` },
    init() {
      const draw = () => {
        const svg = $("q-svg"), W = 74, x0 = 30, w = Math.max(svg.parentElement.clientWidth, x0 * 2 + queue.length * W + 40); svg.setAttribute("width", w);
        let s = `<line x1="10" y1="40" x2="${w - 10}" y2="40" style="stroke:var(--line)" stroke-width="2"/><line x1="10" y1="130" x2="${w - 10}" y2="130" style="stroke:var(--line)" stroke-width="2"/>`;
        queue.forEach((v, i) => {
          const x = x0 + i * W, f = i === 0;
          s += `<rect x="${x}" y="62" width="62" height="46" rx="6" style="fill:${f ? "var(--machine)" : "var(--well)"}"/><text x="${x + 31}" y="91" text-anchor="middle" ${NS} font-size="16" font-weight="600" style="fill:${f ? "var(--on-machine)" : "var(--ink)"}">${esc(v)}</text>`;
          if (f) s += `<text x="${x + 31}" y="28" text-anchor="middle" class="t-sans" font-size="13" style="fill:var(--machine-ink)">front</text>`;
          if (i === queue.length - 1) s += `<text x="${x + 31}" y="152" text-anchor="middle" class="t-sans" font-size="13" style="fill:var(--machine-ink)">back</text>`;
        });
        if (!queue.length) s += `<text x="30" y="92" class="t-sans" font-size="14" style="fill:var(--dim)">empty</text>`;
        svg.innerHTML = s;
      };
      $("q-add").onclick = () => {
        if (queue.length >= 8) return logTo("q-log", "# Full for this demo", "// Full for this demo");
        const v = ($("q-in").value.trim() || "X").slice(0, 3); queue.push(v); markLine("add");
        logTo("q-log", `q.append("${v}")`, `q = append(q, "${v}")`); $("q-in").value = String.fromCharCode(65 + ((v.charCodeAt(0) - 64) % 26)); draw();
      };
      $("q-rem").onclick = () => {
        if (!queue.length) return logTo("q-log", "q.popleft()  # IndexError: empty deque", "// panic: check len(q) > 0 first");
        const v = queue.shift(); markLine("rem"); logTo("q-log", `q.popleft()  # returned "${v}"`, `front := q[0]; q = q[1:]  // "${v}"`); draw();
      };
      $("q-clear").onclick = () => { queue = []; logTo("q-log", "q.clear()", "q = q[:0]"); draw(); };
      this.draw = draw; draw();
    },
  });

  // ---------- linked list ----------
  const LLC = {
    rev: { python: `def reverse(head):
    prev = None               # @init
    cur = head
    while cur:
        nxt = cur.next        # @save
        cur.next = prev       # @flip
        prev = cur            # @prev
        cur = nxt             # @cur
    return prev               # @done`, go: `func reverse(head *Node) *Node {
    var prev *Node            // @init
    cur := head
    for cur != nil {
        next := cur.Next      // @save
        cur.Next = prev       // @flip
        prev = cur            // @prev
        cur = next            // @cur
    }
    return prev               // @done
}` },
    find: { python: `def search(head, val):
    cur = head                # @init
    while cur:
        if cur.val == val:    # @check
            return True       # @found
        cur = cur.next        # @move
    return False              # @missing`, go: `func search(head *Node, val int) bool {
    for cur := head; cur != nil; cur = cur.Next { // @move
        if cur.Val == val {   // @check
            return true       // @found
        }
    }
    return false              // @missing
}` },
    front: { python: `def push_front(head, val):
    return Node(val, head)    # O(1)  @do`, go: `func pushFront(head *Node, val int) *Node {
    return &Node{Val: val, Next: head} // O(1)  @do
}` },
    back: { python: `def append(head, val):
    node = Node(val)
    if head is None:
        return node
    cur = head
    while cur.next:           # walk to the end: O(n)
        cur = cur.next
    cur.next = node           # @do
    return head`, go: `func appendNode(head *Node, val int) *Node {
    node := &Node{Val: val}
    if head == nil {
        return node
    }
    cur := head
    for cur.Next != nil {     // walk to the end: O(n)
        cur = cur.Next
    }
    cur.Next = node           // @do
    return head
}` },
    del: { python: `def delete(head, val):
    dummy = Node(0, head)
    prev = dummy
    while prev.next:
        if prev.next.val == val:
            prev.next = prev.next.next  # @do
            break
        prev = prev.next
    return dummy.next`, go: `func deleteVal(head *Node, val int) *Node {
    dummy := &Node{Next: head}
    for prev := dummy; prev.Next != nil; prev = prev.Next {
        if prev.Next.Val == val {
            prev.Next = prev.Next.Next  // @do
            break
        }
    }
    return dummy.Next
}` },
  };
  let ll = [], links = {}, ptr = {}, nid = 0, llPlayer = null;
  const llFrom = vals => { ll = vals.map(v => ({ id: ++nid, val: v })); links = {}; ll.forEach((n, i) => links[n.id] = ll[i + 1] ? ll[i + 1].id : null); ptr = { head: ll[0] ? ll[0].id : null }; };
  const llVals = () => { const o = []; let c = ptr.head, g = 0; while (c && g++ < 40) { o.push(ll.find(x => x.id === c).val); c = links[c]; } return o; };
  P.push({
    id: "linked-list", title: "Linked list",
    html: `<h2>Linked list</h2><p class="hint">Each node holds a value and a link to the next node. Search and Reverse run one step at a time so you can watch the pointers move.</p>
      <div class="row"><input id="ll-in" type="number" value="9" aria-label="Value" style="width:80px"><button class="btn" id="ll-front">Insert at head</button><button class="btn" id="ll-back">Append</button><button class="btn" id="ll-del">Delete</button><button class="btn" id="ll-find">Search</button><button class="btn go" id="ll-rev">Reverse</button><button class="btn" id="ll-reset">Reset</button></div>
      <div class="stage"><svg id="ll-svg" height="220"></svg></div>${controls("ll")}<div class="msg" id="ll-msg">Pick an operation.</div>`,
    code: LLC.rev, codeTitle: "Reverse a linked list: O(n) time, O(1) space",
    init() {
      const draw = (hi) => {
        const svg = $("ll-svg"), W = 116, x0 = 30, y = 70, bw = 84, bh = 40;
        svg.setAttribute("width", Math.max(x0 * 2 + ll.length * W + 60, svg.parentElement.clientWidth));
        const pos = {}; ll.forEach((n, i) => pos[n.id] = x0 + i * W);
        let s = `<defs><marker id="pla" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" class="s-tip"/></marker></defs>`;
        ll.forEach(n => {
          const x = pos[n.id], nx = links[n.id], sx = x + bw - 14, sy = y + bh / 2;
          if (nx) { const tx = pos[nx]; s += tx > x ? `<path d="M${sx} ${sy}L${tx - 2} ${sy}" class="s-link" stroke-width="2" marker-end="url(#pla)"/>` : `<path d="M${sx} ${y}C${sx} ${y - 50},${tx + bw / 2} ${y - 50},${tx + bw / 2} ${y - 2}" fill="none" class="s-link" stroke-width="2" marker-end="url(#pla)"/>`; }
          else s += `<text x="${sx + 14}" y="${sy + 4}" ${NS} font-size="12" style="fill:var(--dim)">nil/None</text>`;
          s += `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="7" style="fill:${n.id === hi ? "var(--you-soft)" : "var(--bg)"};stroke:var(--ink)" stroke-width="1.5"/><line x1="${x + bw - 28}" y1="${y}" x2="${x + bw - 28}" y2="${y + bh}" style="stroke:var(--ink)"/>`;
          s += `<text x="${x + (bw - 28) / 2}" y="${y + 26}" text-anchor="middle" ${NS} font-weight="600" font-size="16" style="fill:var(--ink)">${esc(n.val)}</text><circle cx="${sx}" cy="${sy}" r="5" class="${nx ? "s-tip" : "s-off"}"/>`;
        });
        const below = {}, nulls = [];
        Object.entries(ptr).forEach(([k, v]) => v ? (below[v] = below[v] || []).push(k) : nulls.push(k));
        Object.entries(below).forEach(([id, names]) => {
          const x = pos[id] + (bw - 28) / 2; if (isNaN(x)) return;
          s += `<path d="M${x} ${y + bh + 32}L${x} ${y + bh + 6}" class="s-here" stroke-width="2"/><path d="M${x - 5} ${y + bh + 12}L${x} ${y + bh + 4}L${x + 5} ${y + bh + 12}" fill="none" class="s-here" stroke-width="2"/>`;
          names.forEach((nm, j) => s += `<text x="${x}" y="${y + bh + 50 + j * 18}" text-anchor="middle" ${NS} font-size="14" font-weight="600" style="fill:var(--you-ink)">${nm}</text>`);
        });
        if (nulls.length) s += `<text x="${x0}" y="${y - 44}" ${NS} font-size="13" style="fill:var(--dim)">${nulls.map(n => n + " = None/nil").join("   ")}</text>`;
        if (!ll.length) s += `<text x="${x0}" y="${y + 24}" class="t-sans" font-size="15" style="fill:var(--dim)">Empty list: head is None (Python) or nil (Go)</text>`;
        svg.innerHTML = s;
      };
      this.draw = () => draw(); llFrom([1, 2, 3, 4]); draw();
      llPlayer = player($("ll-step"), $("ll-play"), (f) => { links = { ...f.links }; ptr = { ...f.ptr }; draw(f.hi); markLine(f.ln); $("ll-msg").innerHTML = f.msg; });
      const relayout = () => llFrom(llVals());
      const val = () => String(Math.round(+$("ll-in").value || rnd(1, 99)));
      const simple = (op, title, msg, hiLast) => { setCode(title, LLC[op], "do"); draw(hiLast); $("ll-msg").innerHTML = msg; $("ll-in").value = rnd(1, 99); };
      $("ll-front").onclick = () => { llPlayer.stop(); relayout(); if (ll.length >= 8) return ($("ll-msg").textContent = "Up to 8 nodes in this demo."); const v = val(); llFrom([v, ...llVals()]); simple("front", "Insert at head: O(1)", `<b>Inserted ${esc(v)} at the head.</b> Only one link changed, so this is O(1).`, ll[0].id); };
      $("ll-back").onclick = () => { llPlayer.stop(); relayout(); if (ll.length >= 8) return ($("ll-msg").textContent = "Up to 8 nodes in this demo."); const v = val(); llFrom([...llVals(), v]); simple("back", "Append at the tail: O(n)", `<b>Appended ${esc(v)}.</b> We walked past every node to reach the end, so this is O(n). Keeping a tail pointer makes it O(1).`, ll[ll.length - 1].id); };
      $("ll-del").onclick = () => { llPlayer.stop(); relayout(); const v = val(), vals = llVals(), i = vals.indexOf(v); setCode("Delete a value: O(n)", LLC.del, "do"); if (i < 0) { draw(); $("ll-msg").innerHTML = `<b>${esc(v)} is not in the list.</b> Type a value you can see.`; return; } vals.splice(i, 1); llFrom(vals); draw(); $("ll-msg").innerHTML = `<b>Deleted ${esc(v)}.</b> The previous node now links past it. Nothing points to the old node, so the garbage collector frees it (in Python and in Go).`; };
      $("ll-find").onclick = () => {
        relayout(); const v = val(), L = { ...links }, fr = []; setCode("Search: O(n)", LLC.find);
        fr.push({ links: L, ptr: { head: ptr.head, cur: ptr.head }, ln: "init", msg: "<b>Start:</b> cur points at the head." });
        let c = ptr.head, found = false;
        while (c) {
          const n = ll.find(x => x.id === c);
          if (n.val === v) { fr.push({ links: L, ptr: { head: ptr.head, cur: c }, hi: c, ln: "found", msg: `<b>Found ${esc(v)}.</b>` }); found = true; break; }
          fr.push({ links: L, ptr: { head: ptr.head, cur: c }, hi: c, ln: "check", msg: `${esc(n.val)} is not ${esc(v)}.` });
          c = L[c]; fr.push({ links: L, ptr: { head: ptr.head, cur: c }, ln: "move", msg: c ? "Move cur to the next node." : "cur.next is None, so cur becomes None." });
        }
        if (!found) fr.push({ links: L, ptr: { head: ptr.head, cur: null }, ln: "missing", msg: `<b>${esc(v)} is not in the list.</b> We had to check every node: O(n).` });
        llPlayer.start(fr);
      };
      $("ll-rev").onclick = () => {
        relayout(); setCode("Reverse a linked list: O(n) time, O(1) space", LLC.rev);
        const L = { ...links }, fr = []; let prev = null, cur = ptr.head, nxt = null;
        const P2 = () => ({ head: ptr.head, prev, cur, next: nxt });
        fr.push({ links: { ...L }, ptr: { head: ptr.head, prev, cur }, ln: "init", msg: "<b>Start:</b> prev is None/nil and cur is the head. Each round flips one arrow." });
        while (cur) {
          nxt = L[cur]; fr.push({ links: { ...L }, ptr: P2(), hi: cur, ln: "save", msg: "Save <b>next</b> so the rest of the list is not lost." });
          L[cur] = prev; fr.push({ links: { ...L }, ptr: P2(), hi: cur, ln: "flip", msg: "Flip the arrow: this node now points backwards." });
          prev = cur; fr.push({ links: { ...L }, ptr: P2(), ln: "prev", msg: "Move <b>prev</b> up to cur." });
          cur = nxt; fr.push({ links: { ...L }, ptr: P2(), ln: "cur", msg: cur ? "Move <b>cur</b> forward and repeat." : "cur is None/nil, so the loop ends." });
        }
        fr.push({ links: { ...L }, ptr: { head: prev }, ln: "done", msg: "<b>Done.</b> prev is the new head." });
        llPlayer.start(fr);
      };
      $("ll-reset").onclick = () => { llPlayer.stop(); llFrom([1, 2, 3, 4]); draw(); $("ll-msg").textContent = "Reset to 1 → 2 → 3 → 4."; };
    },
  });

  // ---------- hash table ----------
  const HB = 7;
  let buckets = [];
  const hashOf = k => [...k].reduce((a, c) => a + c.charCodeAt(0), 0);
  P.push({
    id: "hash-table", title: "Hash table",
    html: `<h2>Hash table</h2><p class="hint">A hash function turns a key into a bucket number, so finding a key takes O(1) on average. Keys that land in the same bucket (a collision) share it in a short chain. Python's <code>dict</code> and Go's <code>map</code> are built on this idea.</p>
      <div class="row"><input id="ht-k" type="text" value="mango" aria-label="Key" style="width:120px"><input id="ht-v" type="number" value="40" aria-label="Value" style="width:80px"><button class="btn go" id="ht-put">Insert</button><button class="btn" id="ht-get">Look up</button><button class="btn" id="ht-del">Delete</button></div>
      <div class="stage"><svg id="ht-svg" height="330"></svg></div><div class="msg" id="ht-msg"></div>`,
    code: { python: `prices = {}
prices["mango"] = 40          # insert: O(1) average  @put
p = prices.get("mango")       # look up: O(1) average  @get
del prices["mango"]           # delete: O(1) average  @del

# What happens inside (simplified):
bucket = hash(key) % size     # @hash`, go: `prices := map[string]int{}
prices["mango"] = 40          // insert: O(1) average  @put
p, ok := prices["mango"]      // look up; ok is false if missing  @get
delete(prices, "mango")       // delete: O(1) average  @del

// What happens inside (simplified):
// bucket := hash(key) % size  @hash` },
    codeTitle: "Dictionaries and maps: O(1) on average",
    init() {
      const draw = (hiB, hiK) => {
        const svg = $("ht-svg"), w = Math.max(svg.parentElement.clientWidth, 520); svg.setAttribute("width", w);
        let s = "";
        buckets.forEach((chain, b) => {
          const y = 14 + b * 44;
          s += `<rect x="12" y="${y}" width="58" height="36" rx="6" style="fill:${b === hiB ? "var(--you-soft)" : "var(--well)"}"/><text x="41" y="${y + 23}" text-anchor="middle" ${NS} font-size="14" style="fill:var(--ink)">${b}</text>`;
          let x = 96;
          chain.forEach(([k, v]) => {
            const bw = Math.max(90, (k.length + String(v).length) * 9 + 30);
            s += `<path d="M${x - 24} ${y + 18}L${x - 2} ${y + 18}" class="s-link" stroke-width="2"/><rect x="${x}" y="${y}" width="${bw}" height="36" rx="6" style="fill:${k === hiK ? "var(--machine)" : "var(--bg)"};stroke:var(--ink)"/><text x="${x + bw / 2}" y="${y + 23}" text-anchor="middle" ${NS} font-size="13" style="fill:${k === hiK ? "var(--on-machine)" : "var(--ink)"}">${esc(k)}: ${esc(v)}</text>`;
            x += bw + 26;
          });
        });
        svg.innerHTML = s;
      };
      buckets = Array.from({ length: HB }, () => []);
      [["apple", 120], ["kiwi", 60], ["grape", 90], ["lime", 20]].forEach(([k, v]) => buckets[hashOf(k) % HB].push([k, v]));
      const msg = h => $("ht-msg").innerHTML = h;
      const explain = k => `hash("${esc(k)}") = ${hashOf(k)} (sum of letter codes in this demo), and ${hashOf(k)} % ${HB} = <b>bucket ${hashOf(k) % HB}</b>.`;
      $("ht-put").onclick = () => {
        const k = $("ht-k").value.trim().slice(0, 10), v = +$("ht-v").value || 0; if (!k) return;
        const b = hashOf(k) % HB, chain = buckets[b], ex = chain.find(p => p[0] === k);
        if (!ex && buckets.flat().length >= 14) return msg("Up to 14 keys in this demo. Delete one first.");
        if (ex) ex[1] = v; else chain.push([k, v]);
        markLine("put"); draw(b, k);
        msg(`${explain(k)} ${ex ? "The key was already there, so its value was replaced." : chain.length > 1 ? "Another key already uses this bucket: a <b>collision</b>. The new key joins the chain." : "The bucket was empty, so the key goes straight in."}`);
      };
      $("ht-get").onclick = () => {
        const k = $("ht-k").value.trim(), b = hashOf(k) % HB, ex = buckets[b].find(p => p[0] === k);
        markLine("get"); draw(b, ex ? k : null);
        msg(`${explain(k)} ${ex ? `Found it: value <b>${esc(ex[1])}</b>. Only bucket ${b} was checked, not the whole table.` : `Not in bucket ${b}, so the key is missing. Python's <code>get</code> returns None; Go returns the zero value and ok = false.`}`);
      };
      $("ht-del").onclick = () => {
        const k = $("ht-k").value.trim(), b = hashOf(k) % HB, i = buckets[b].findIndex(p => p[0] === k);
        markLine("del"); if (i >= 0) buckets[b].splice(i, 1); draw(b);
        msg(i >= 0 ? `Removed <b>${esc(k)}</b> from bucket ${b}.` : `${esc(k)} is not in the table. Python's <code>del</code> would raise KeyError; Go's <code>delete</code> does nothing.`);
      };
      this.draw = () => draw(); draw(); msg("Type a key and press Insert. Watch which bucket it lands in.");
    },
  });

  // ---------- binary search tree ----------
  let root = null;
  const mk = v => ({ v, l: null, r: null });
  const bstAdd = v => { if (!root) { root = mk(v); return; } let c = root; for (;;) { if (v === c.v) return; const k = v < c.v ? "l" : "r"; if (!c[k]) { c[k] = mk(v); return; } c = c[k]; } };
  const BSTC = {
    insert: { python: `def insert(root, val):
    if root is None:
        return TreeNode(val)                     # @place
    if val < root.val:                           # @cmp
        root.left = insert(root.left, val)
    else:
        root.right = insert(root.right, val)
    return root`, go: `func insert(root *TreeNode, val int) *TreeNode {
    if root == nil {
        return &TreeNode{Val: val}               // @place
    }
    if val < root.Val {                          // @cmp
        root.Left = insert(root.Left, val)
    } else {
        root.Right = insert(root.Right, val)
    }
    return root
}` },
    search: { python: `def search(root, val):
    while root:
        if val == root.val:                      # @cmp
            return root                          # @found
        root = root.left if val < root.val else root.right
    return None                                  # @missing`, go: `func search(root *TreeNode, val int) *TreeNode {
    for root != nil {
        if val == root.Val {                     // @cmp
            return root                          // @found
        }
        if val < root.Val { root = root.Left } else { root = root.Right }
    }
    return nil                                   // @missing
}` },
    in: { python: `def inorder(node):            # left, node, right
    if node:
        inorder(node.left)
        print(node.val)                # @visit
        inorder(node.right)`, go: `func inorder(n *TreeNode) {    // left, node, right
    if n == nil {
        return
    }
    inorder(n.Left)
    fmt.Println(n.Val)             // @visit
    inorder(n.Right)
}` },
    pre: { python: `def preorder(node):           # node, left, right
    if node:
        print(node.val)                # @visit
        preorder(node.left)
        preorder(node.right)`, go: `func preorder(n *TreeNode) {   // node, left, right
    if n == nil {
        return
    }
    fmt.Println(n.Val)             // @visit
    preorder(n.Left)
    preorder(n.Right)
}` },
    post: { python: `def postorder(node):          # left, right, node
    if node:
        postorder(node.left)
        postorder(node.right)
        print(node.val)                # @visit`, go: `func postorder(n *TreeNode) {  // left, right, node
    if n == nil {
        return
    }
    postorder(n.Left)
    postorder(n.Right)
    fmt.Println(n.Val)             // @visit
}` },
    level: { python: `from collections import deque
def level_order(root):
    q = deque([root])
    while q:
        node = q.popleft()
        print(node.val)                # @visit
        if node.left: q.append(node.left)
        if node.right: q.append(node.right)`, go: `func levelOrder(root *TreeNode) {
    q := []*TreeNode{root}
    for len(q) > 0 {
        n := q[0]
        q = q[1:]
        fmt.Println(n.Val)         // @visit
        if n.Left != nil { q = append(q, n.Left) }
        if n.Right != nil { q = append(q, n.Right) }
    }
}` },
  };
  P.push({
    id: "bst", title: "Binary search tree",
    html: `<h2>Binary search tree</h2><p class="hint">Smaller values go left and larger values go right, so each comparison skips half of a balanced tree: O(log n).</p>
      <div class="row"><input id="bst-in" type="number" value="35" aria-label="Value" style="width:90px"><button class="btn go" id="bst-ins">Insert</button><button class="btn" id="bst-find">Search</button><button class="btn" id="bst-rand">New tree</button><button class="btn" id="bst-clear">Clear</button></div>
      <div class="row" style="margin-top:8px"><button class="btn" data-tr="in">Inorder</button><button class="btn" data-tr="pre">Preorder</button><button class="btn" data-tr="post">Postorder</button><button class="btn" data-tr="level">Level order</button></div>
      <div class="stage"><svg id="bst-svg" height="300"></svg></div>${controls("bst")}<div class="msg" id="bst-msg">Insert a value or run a traversal.</div><pre class="console" id="bst-out" style="min-height:44px;margin-top:10px"></pre>`,
    code: BSTC.insert, codeTitle: "Insert into a BST: O(h), where h is the height",
    init() {
      let hi = new Set(), path = new Set();
      const draw = () => {
        const svg = $("bst-svg"), nodes = []; let idx = 0, dm = 0;
        (function lay(n, d) { if (!n) return; lay(n.l, d + 1); n.i = idx++; n.d = d; dm = Math.max(dm, d); nodes.push(n); lay(n.r, d + 1); })(root, 0);
        const w = Math.max(svg.parentElement.clientWidth, nodes.length * 46 + 40), h = Math.max(260, dm * 66 + 80);
        svg.setAttribute("width", w); svg.setAttribute("height", h);
        const X = n => 20 + (n.i + .5) * (w - 40) / Math.max(nodes.length, 1), Y = n => 36 + n.d * 66;
        let s = "";
        nodes.forEach(n => ["l", "r"].forEach(k => { if (n[k]) s += `<line x1="${X(n)}" y1="${Y(n)}" x2="${X(n[k])}" y2="${Y(n[k])}" class="${path.has(n.v) && path.has(n[k].v) ? "s-link" : "s-edge"}" stroke-width="${path.has(n.v) && path.has(n[k].v) ? 3 : 1.5}"/>`; }));
        nodes.forEach(n => s += `<circle cx="${X(n)}" cy="${Y(n)}" r="19" style="fill:${hi.has(n.v) ? "var(--machine)" : path.has(n.v) ? "var(--you-soft)" : "var(--bg)"};stroke:var(--ink)" stroke-width="1.5"/><text x="${X(n)}" y="${Y(n) + 5}" text-anchor="middle" ${NS} font-weight="600" font-size="14" style="fill:${hi.has(n.v) ? "var(--on-machine)" : "var(--ink)"}">${n.v}</text>`);
        if (!root) s += `<text x="20" y="44" class="t-sans" font-size="15" style="fill:var(--dim)">Empty tree: root is None/nil</text>`;
        svg.innerHTML = s;
      };
      const pl = player($("bst-step"), $("bst-play"), (f, last) => { hi = new Set(f.hi || []); path = new Set(f.path || []); if (f.add !== undefined) bstAdd(f.add); draw(); markLine(f.ln); $("bst-msg").innerHTML = f.msg; if (f.out !== undefined) $("bst-out").textContent = f.out; });
      const pathTo = v => { const p = []; let c = root; while (c) { p.push(c); if (v === c.v) break; c = v < c.v ? c.l : c.r; } return p; };
      $("bst-ins").onclick = () => {
        const v = Math.round(+$("bst-in").value); if (isNaN(v)) return;
        setCode("Insert into a BST: O(h), where h is the height", BSTC.insert);
        let count = 0; (function c(n) { if (n) { count++; c(n.l); c(n.r); } })(root);
        if (count >= 15) { $("bst-msg").textContent = "Up to 15 nodes in this demo. Press New tree or Clear."; return; }
        const p = pathTo(v), seen = [], fr = [];
        p.forEach(n => { seen.push(n.v); fr.push({ hi: [n.v], path: [...seen], ln: "cmp", msg: n.v === v ? `${v} is already in the tree.` : `${v} ${v < n.v ? "<" : ">"} ${n.v}, so go ${v < n.v ? "left" : "right"}.` }); });
        if (!p.length || p[p.length - 1].v !== v) fr.push({ add: v, hi: [v], path: [...seen, v], ln: "place", msg: `<b>Inserted ${v}</b> ${p.length ? `as the ${v < p[p.length - 1].v ? "left" : "right"} child of ${p[p.length - 1].v}` : "as the root"}.` });
        $("bst-in").value = rnd(1, 99); pl.start(fr, true);
      };
      $("bst-find").onclick = () => {
        const v = Math.round(+$("bst-in").value); if (isNaN(v)) return;
        setCode("Search a BST: O(log n) when balanced", BSTC.search);
        const p = pathTo(v), seen = [], fr = [];
        p.forEach(n => { seen.push(n.v); fr.push({ hi: [n.v], path: [...seen], ln: n.v === v ? "found" : "cmp", msg: n.v === v ? `<b>Found ${v}</b> after ${seen.length} comparison${seen.length > 1 ? "s" : ""}.` : `${v} ${v < n.v ? "<" : ">"} ${n.v}, so go ${v < n.v ? "left" : "right"}.` }); });
        if (!p.length || p[p.length - 1].v !== v) fr.push({ path: [...seen], ln: "missing", msg: `<b>${v} is not in the tree.</b> We reached an empty branch.` });
        pl.start(fr, true);
      };
      document.querySelectorAll("#pg-main [data-tr]").forEach(b => b.onclick = () => {
        const t = b.dataset.tr, order = []; if (!root) return;
        setCode({ in: "Inorder: values come out sorted", pre: "Preorder: copy or save a tree", post: "Postorder: delete a tree bottom-up", level: "Level order: breadth-first with a queue" }[t], BSTC[t]);
        if (t === "level") { const q = [root]; while (q.length) { const n = q.shift(); order.push(n.v); if (n.l) q.push(n.l); if (n.r) q.push(n.r); } }
        else (function w(n) { if (!n) return; if (t === "pre") order.push(n.v); w(n.l); if (t === "in") order.push(n.v); w(n.r); if (t === "post") order.push(n.v); })(root);
        const fr = order.map((v, i) => ({ hi: [v], path: order.slice(0, i + 1), ln: "visit", msg: `Visit ${v}.`, out: order.slice(0, i + 1).join("  ") }));
        fr.push({ path: order, ln: "visit", msg: "<b>Traversal complete.</b>" + (t === "in" ? " Inorder on a BST gives sorted order." : ""), out: order.join("  ") });
        pl.start(fr, true);
      });
      const fresh = () => { root = null; [50, 30, 70, 20, 40, 60, 80].forEach(bstAdd); };
      $("bst-rand").onclick = () => { pl.stop(); root = null; const vals = new Set(); while (vals.size < 8) vals.add(rnd(10, 95)); vals.forEach(bstAdd); hi.clear(); path.clear(); draw(); $("bst-out").textContent = ""; };
      $("bst-clear").onclick = () => { pl.stop(); root = null; hi.clear(); path.clear(); draw(); $("bst-out").textContent = ""; $("bst-msg").textContent = "Cleared. Insert a value to create the root."; };
      fresh(); this.draw = draw; draw();
    },
  });

  // ---------- heap ----------
  let heap = [5, 12, 8, 20, 15, 30, 10];
  const HC = { python: `import heapq
h = []
heapq.heappush(h, 7)     # O(log n)  @push
smallest = heapq.heappop(h)   # O(log n)  @pop

# Inside heappush: sift up
i = len(h) - 1
while i > 0 and h[(i - 1) // 2] > h[i]:     # @up
    parent = (i - 1) // 2
    h[i], h[parent] = h[parent], h[i]       # @swap
    i = parent`, go: `// container/heap works on any type with Push and Pop.
// Here is the sift-up step written out by hand:
h = append(h, 7)                            // @push
i := len(h) - 1
for i > 0 && h[(i-1)/2] > h[i] {            // @up
    parent := (i - 1) / 2
    h[i], h[parent] = h[parent], h[i]       // @swap
    i = parent
}
// Pop: move the last item to the root, then sift down  @pop` };
  P.push({
    id: "heap", title: "Heap",
    html: `<h2>Min-heap</h2><p class="hint">A heap keeps the smallest value at the top. It is stored in a plain list: the children of index i sit at 2i+1 and 2i+2. Push and pop take O(log n); reading the minimum is O(1).</p>
      <div class="row"><input id="hp-in" type="number" value="3" aria-label="Value" style="width:90px"><button class="btn go" id="hp-push">Push</button><button class="btn" id="hp-pop">Pop min</button><button class="btn" id="hp-reset">Reset</button></div>
      <div class="stage"><svg id="hp-svg" height="320"></svg></div>${controls("hp")}<div class="msg" id="hp-msg">Push a value smaller than the root to watch it bubble up.</div>`,
    code: HC, codeTitle: "Priority queue with a binary heap",
    init() {
      const draw = (hiSet = [], arr = heap) => {
        const svg = $("hp-svg"), w = Math.max(svg.parentElement.clientWidth, 480); svg.setAttribute("width", w);
        const pos = i => { const d = Math.floor(Math.log2(i + 1)), first = 2 ** d - 1, k = i - first, cnt = 2 ** d; return [(k + .5) * w / cnt, 34 + d * 62]; };
        let s = "";
        arr.forEach((v, i) => { if (i) { const [x1, y1] = pos(Math.floor((i - 1) / 2)), [x2, y2] = pos(i); s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="s-edge" stroke-width="1.5"/>`; } });
        arr.forEach((v, i) => { const [x, y] = pos(i), h = hiSet.includes(i); s += `<circle cx="${x}" cy="${y}" r="19" style="fill:${h ? "var(--machine)" : i === 0 ? "var(--you-soft)" : "var(--bg)"};stroke:var(--ink)" stroke-width="1.5"/><text x="${x}" y="${y + 5}" text-anchor="middle" ${NS} font-size="14" font-weight="600" style="fill:${h ? "var(--on-machine)" : "var(--ink)"}">${v}</text>`; });
        const cw = Math.min(46, (w - 40) / Math.max(arr.length, 1)), y0 = 262;
        s += `<text x="20" y="${y0 - 8}" class="t-sans" font-size="13" style="fill:var(--dim)">Stored as a list:</text>`;
        arr.forEach((v, i) => { const x = 20 + i * cw, h = hiSet.includes(i); s += `<rect x="${x}" y="${y0}" width="${cw}" height="30" style="fill:${h ? "var(--machine)" : "var(--bg)"};stroke:var(--line)"/><text x="${x + cw / 2}" y="${y0 + 20}" text-anchor="middle" ${NS} font-size="13" style="fill:${h ? "var(--on-machine)" : "var(--ink)"}">${v}</text><text x="${x + cw / 2}" y="${y0 + 46}" text-anchor="middle" ${NS} font-size="11" style="fill:var(--dim)">${i}</text>`; });
        svg.innerHTML = s;
      };
      const pl = player($("hp-step"), $("hp-play"), f => { heap = f.a.slice(); draw(f.hi, f.a); markLine(f.ln); $("hp-msg").innerHTML = f.msg; });
      $("hp-push").onclick = () => {
        if (heap.length >= 15) return ($("hp-msg").textContent = "Up to 15 items in this demo. Pop some first.");
        const v = Math.round(+$("hp-in").value); if (isNaN(v)) return;
        const a = [...heap, v], fr = [{ a: a.slice(), hi: [a.length - 1], ln: "push", msg: `Add ${v} at the end of the list (the next free spot in the tree).` }];
        let i = a.length - 1;
        while (i > 0) {
          const p = (i - 1) >> 1;
          fr.push({ a: a.slice(), hi: [i, p], ln: "up", msg: `Compare ${a[i]} with its parent ${a[p]}.` });
          if (a[p] <= a[i]) { fr.push({ a: a.slice(), hi: [i], ln: "up", msg: `${a[p]} ≤ ${a[i]}, so the heap rule holds. Done.` }); break; }
          [a[i], a[p]] = [a[p], a[i]]; fr.push({ a: a.slice(), hi: [p], ln: "swap", msg: `${a[p]} is smaller, so swap it up.` }); i = p;
        }
        if (i === 0) fr.push({ a: a.slice(), hi: [0], ln: "swap", msg: `${a[0]} reached the root: it is the new minimum.` });
        $("hp-in").value = rnd(1, 40); pl.start(fr, true);
      };
      $("hp-pop").onclick = () => {
        if (!heap.length) return ($("hp-msg").textContent = "The heap is empty.");
        const a = heap.slice(), min = a[0], fr = [{ a: a.slice(), hi: [0], ln: "pop", msg: `The minimum is always at the root: <b>${min}</b>.` }];
        a[0] = a[a.length - 1]; a.pop();
        if (a.length) fr.push({ a: a.slice(), hi: [0], ln: "pop", msg: `Move the last item (${a[0]}) to the root, then sift it down.` });
        let i = 0;
        for (;;) {
          const l = 2 * i + 1, r = l + 1; let m = i;
          if (l < a.length && a[l] < a[m]) m = l; if (r < a.length && a[r] < a[m]) m = r;
          if (m === i) break;
          fr.push({ a: a.slice(), hi: [i, m], ln: "pop", msg: `The smaller child ${a[m]} is less than ${a[i]}, so swap them.` });
          [a[i], a[m]] = [a[m], a[i]]; i = m;
        }
        fr.push({ a: a.slice(), hi: [], ln: "pop", msg: `<b>Popped ${min}.</b> The heap rule holds again.` });
        pl.start(fr, true);
      };
      $("hp-reset").onclick = () => { pl.stop(); heap = [5, 12, 8, 20, 15, 30, 10]; draw(); };
      this.draw = () => draw(); draw();
    },
  });

  // ---------- graph BFS/DFS ----------
  const GN = { A: [70, 60], B: [210, 40], C: [190, 160], D: [340, 90], E: [330, 220], F: [470, 50], G: [480, 180], H: [600, 120] };
  const GE = [["A", "B"], ["A", "C"], ["B", "D"], ["C", "D"], ["C", "E"], ["D", "F"], ["E", "G"], ["F", "H"], ["G", "H"], ["D", "G"]];
  const adj = {}; Object.keys(GN).forEach(k => adj[k] = []); GE.forEach(([a, b]) => { adj[a].push(b); adj[b].push(a); }); Object.values(adj).forEach(l => l.sort());
  const GC = {
    bfs: { python: `from collections import deque
def bfs(graph, start):
    seen = {start}
    q = deque([start])
    while q:
        node = q.popleft()               # @take
        print(node)
        for nxt in graph[node]:
            if nxt not in seen:          # @look
                seen.add(nxt)
                q.append(nxt)            # @add`, go: `func bfs(graph map[string][]string, start string) {
    seen := map[string]bool{start: true}
    q := []string{start}
    for len(q) > 0 {
        node := q[0]                     // @take
        q = q[1:]
        fmt.Println(node)
        for _, nxt := range graph[node] {
            if !seen[nxt] {              // @look
                seen[nxt] = true
                q = append(q, nxt)       // @add
            }
        }
    }
}` },
    dfs: { python: `def dfs(graph, start):
    seen = set()
    stack = [start]
    while stack:
        node = stack.pop()               # @take
        if node in seen:
            continue
        seen.add(node)
        print(node)
        for nxt in reversed(graph[node]):
            if nxt not in seen:          # @look
                stack.append(nxt)        # @add`, go: `func dfs(graph map[string][]string, start string) {
    seen := map[string]bool{}
    stack := []string{start}
    for len(stack) > 0 {
        node := stack[len(stack)-1]      // @take
        stack = stack[:len(stack)-1]
        if seen[node] {
            continue
        }
        seen[node] = true
        fmt.Println(node)
        nb := graph[node]
        for i := len(nb) - 1; i >= 0; i-- {
            if !seen[nb[i]] {            // @look
                stack = append(stack, nb[i]) // @add
            }
        }
    }
}` },
  };
  P.push({
    id: "graph", title: "Graph BFS and DFS",
    html: `<h2>Graph search</h2><p class="hint">Breadth-first search (BFS) explores in rings using a queue and finds shortest paths in unweighted graphs. Depth-first search (DFS) dives deep first using a stack. Both visit every node and edge once: O(V + E).</p>
      <div class="row"><label for="g-start" class="sr">Start</label><select id="g-start">${Object.keys(GN).map(k => `<option>${k}</option>`).join("")}</select><button class="btn go" id="g-bfs">Run BFS</button><button class="btn" id="g-dfs">Run DFS</button></div>
      <div class="stage"><svg id="g-svg" height="290"></svg></div>${controls("g")}<div class="msg" id="g-msg">Pick a start node and run BFS or DFS.</div>`,
    code: GC.bfs, codeTitle: "Breadth-first search with a queue",
    init() {
      const draw = (f = {}) => {
        const svg = $("g-svg"), w = Math.max(svg.parentElement.clientWidth, 680), sx = (w - 40) / 640; svg.setAttribute("width", w);
        const X = k => 20 + GN[k][0] * sx, Y = k => GN[k][1] + 10;
        const order = f.order || [], cur = f.cur, inq = f.box || [];
        let s = GE.map(([a, b]) => `<line x1="${X(a)}" y1="${Y(a)}" x2="${X(b)}" y2="${Y(b)}" class="s-edge" stroke-width="2"/>`).join("");
        Object.keys(GN).forEach(k => {
          const vi = order.indexOf(k);
          s += `<circle cx="${X(k)}" cy="${Y(k)}" r="22" style="fill:${k === cur ? "var(--machine)" : vi >= 0 ? "var(--you-soft)" : inq.includes(k) ? "var(--well)" : "var(--bg)"};stroke:var(--ink)" stroke-width="1.5"/><text x="${X(k)}" y="${Y(k) + 5}" text-anchor="middle" ${NS} font-weight="600" font-size="15" style="fill:${k === cur ? "var(--on-machine)" : "var(--ink)"}">${k}</text>`;
          if (vi >= 0) s += `<text x="${X(k) + 20}" y="${Y(k) - 18}" class="t-sans" font-size="12" style="fill:var(--machine-ink)">#${vi + 1}</text>`;
        });
        s += `<text x="20" y="270" ${NS} font-size="13" style="fill:var(--ink)">${f.kind === "dfs" ? "stack (top at right)" : "queue (front at left)"}: [${inq.join(", ")}]    visited: ${order.join(" → ")}</text>`;
        svg.innerHTML = s;
      };
      const pl = player($("g-step"), $("g-play"), f => { draw(f); markLine(f.ln); $("g-msg").innerHTML = f.msg; });
      $("g-bfs").onclick = () => {
        setCode("Breadth-first search with a queue", GC.bfs);
        const st = $("g-start").value, seen = new Set([st]), q = [st], order = [], fr = [{ kind: "bfs", box: [...q], order: [], ln: "add", msg: `Start: put ${st} in the queue and mark it seen.` }];
        while (q.length) {
          const n = q.shift(); order.push(n);
          fr.push({ kind: "bfs", cur: n, box: [...q], order: [...order], ln: "take", msg: `Take <b>${n}</b> from the front of the queue and visit it.` });
          const added = [];
          adj[n].forEach(m => { if (!seen.has(m)) { seen.add(m); q.push(m); added.push(m); } });
          fr.push({ kind: "bfs", cur: n, box: [...q], order: [...order], ln: "add", msg: added.length ? `Unseen neighbours ${added.join(", ")} join the back of the queue.` : `All of ${n}'s neighbours are already seen.` });
        }
        fr.push({ kind: "bfs", box: [], order, ln: "take", msg: `<b>BFS order:</b> ${order.join(" → ")}. Nodes come out in rings of distance from ${st}.` });
        pl.start(fr, true);
      };
      $("g-dfs").onclick = () => {
        setCode("Depth-first search with a stack", GC.dfs);
        const st = $("g-start").value, seen = new Set(), stack = [st], order = [], fr = [{ kind: "dfs", box: [...stack], order: [], ln: "add", msg: `Start: push ${st} onto the stack.` }];
        while (stack.length) {
          const n = stack.pop(); if (seen.has(n)) continue; seen.add(n); order.push(n);
          fr.push({ kind: "dfs", cur: n, box: [...stack], order: [...order], ln: "take", msg: `Pop <b>${n}</b> from the top of the stack and visit it.` });
          const add = adj[n].slice().reverse().filter(m => !seen.has(m)); add.forEach(m => stack.push(m));
          fr.push({ kind: "dfs", cur: n, box: [...stack], order: [...order], ln: "add", msg: add.length ? `Push unseen neighbours ${add.slice().reverse().join(", ")}. The alphabetically first one ends on top, so it is explored next.` : `No unseen neighbours. Backtrack.` });
        }
        fr.push({ kind: "dfs", box: [], order, ln: "take", msg: `<b>DFS order:</b> ${order.join(" → ")}. It follows one path as deep as it can before backtracking.` });
        pl.start(fr, true);
      };
      this.draw = () => draw(); draw();
    },
  });

  // ---------- sorting and binary search ----------
  const SC = {
    bubble: { python: `def bubble_sort(arr):
    n = len(arr)
    for i in range(n):
        for j in range(n - 1 - i):
            if arr[j] > arr[j + 1]:                      # @cmp
                arr[j], arr[j + 1] = arr[j + 1], arr[j]  # @swap`, go: `func bubbleSort(arr []int) {
    n := len(arr)
    for i := 0; i < n; i++ {
        for j := 0; j < n-1-i; j++ {
            if arr[j] > arr[j+1] {                       // @cmp
                arr[j], arr[j+1] = arr[j+1], arr[j]      // @swap
            }
        }
    }
}` },
    selection: { python: `def selection_sort(arr):
    n = len(arr)
    for i in range(n):
        m = i                                  # @start
        for j in range(i + 1, n):
            if arr[j] < arr[m]:                # @cmp
                m = j                          # @min
        arr[i], arr[m] = arr[m], arr[i]        # @swap`, go: `func selectionSort(arr []int) {
    n := len(arr)
    for i := 0; i < n; i++ {
        m := i                                 // @start
        for j := i + 1; j < n; j++ {
            if arr[j] < arr[m] {               // @cmp
                m = j                          // @min
            }
        }
        arr[i], arr[m] = arr[m], arr[i]        // @swap
    }
}` },
    insertion: { python: `def insertion_sort(arr):
    for i in range(1, len(arr)):
        key = arr[i]                           # @start
        j = i - 1
        while j >= 0 and arr[j] > key:         # @cmp
            arr[j + 1] = arr[j]                # @swap
            j -= 1
        arr[j + 1] = key                       # @place`, go: `func insertionSort(arr []int) {
    for i := 1; i < len(arr); i++ {
        key := arr[i]                          // @start
        j := i - 1
        for j >= 0 && arr[j] > key {           // @cmp
            arr[j+1] = arr[j]                  // @swap
            j--
        }
        arr[j+1] = key                         // @place
    }
}` },
    quick: { python: `def quick_sort(arr, lo, hi):
    if lo < hi:
        pivot = arr[hi]                        # @start
        i = lo
        for j in range(lo, hi):
            if arr[j] < pivot:                 # @cmp
                arr[i], arr[j] = arr[j], arr[i]  # @swap
                i += 1
        arr[i], arr[hi] = arr[hi], arr[i]      # @place
        quick_sort(arr, lo, i - 1)
        quick_sort(arr, i + 1, hi)`, go: `func quickSort(arr []int, lo, hi int) {
    if lo < hi {
        pivot := arr[hi]                       // @start
        i := lo
        for j := lo; j < hi; j++ {
            if arr[j] < pivot {                // @cmp
                arr[i], arr[j] = arr[j], arr[i]  // @swap
                i++
            }
        }
        arr[i], arr[hi] = arr[hi], arr[i]      // @place
        quickSort(arr, lo, i-1)
        quickSort(arr, i+1, hi)
    }
}` },
    binary: { python: `def binary_search(arr, target):
    lo, hi = 0, len(arr) - 1
    while lo <= hi:
        mid = (lo + hi) // 2                   # @mid
        if arr[mid] == target:
            return mid                         # @found
        elif arr[mid] < target:
            lo = mid + 1                       # @right
        else:
            hi = mid - 1                       # @left
    return -1                                  # @missing`, go: `func binarySearch(arr []int, target int) int {
    lo, hi := 0, len(arr)-1
    for lo <= hi {
        mid := lo + (hi-lo)/2                  // @mid
        if arr[mid] == target {
            return mid                         // @found
        } else if arr[mid] < target {
            lo = mid + 1                       // @right
        } else {
            hi = mid - 1                       // @left
        }
    }
    return -1                                  // @missing
}` },
  };
  const BIG = { bubble: "O(n²)", selection: "O(n²)", insertion: "O(n²)", quick: "O(n log n) average", binary: "O(log n)" };
  P.push({
    id: "sorting", title: "Sorting and binary search",
    html: `<h2>Sorting and searching</h2><p class="hint">Watch each algorithm compare and move values. The counters show why O(n²) sorts slow down on big inputs.</p>
      <div class="row"><label for="alg" class="sr">Algorithm</label><select id="alg"><option value="bubble">Bubble sort</option><option value="selection">Selection sort</option><option value="insertion">Insertion sort</option><option value="quick">Quick sort</option><option value="binary">Binary search</option></select>
      <label for="size" style="font-size:14px;color:var(--dim)">Items</label><input type="range" id="size" min="5" max="20" value="10" style="width:110px"><span id="target-wrap" hidden><label for="target" class="sr">Target</label><input id="target" type="number" value="42" style="width:90px" title="Value to find"></span></div>
      <div class="stage"><div class="bars" id="bars"></div><div class="idx" id="idx"></div></div>
      <div class="row" style="margin-top:10px"><button class="btn go" id="so-play">Play</button><button class="btn" id="so-step">Step</button><button class="btn" id="so-reset">Restart</button><button class="btn" id="so-new">New numbers</button></div>
      <div class="legend" id="so-legend"></div><div class="msg" id="so-msg"></div>
      <div class="stats"><div><strong id="st-cmp">0</strong>comparisons</div><div><strong id="st-sw">0</strong>swaps or moves</div><div><strong id="st-big"></strong>time</div></div>`,
    code: SC.bubble, codeTitle: "Bubble sort",
    init() {
      let base = [], frames = [], fi = 0, timer = null;
      const gen = (alg, a0) => {
        const a = a0.slice(), F = [], done = new Set(); let cmp = 0, sw = 0; const n = a.length;
        const push = o => F.push({ a: a.slice(), done: [...done], cmp, sw, ...o });
        if (alg === "bubble") {
          for (let i = 0; i < n; i++) { let s = false;
            for (let j = 0; j < n - 1 - i; j++) { cmp++; push({ c: [j, j + 1], ln: "cmp", msg: `Compare ${a[j]} and ${a[j + 1]}.` }); if (a[j] > a[j + 1]) { [a[j], a[j + 1]] = [a[j + 1], a[j]]; sw++; s = true; push({ s: [j, j + 1], ln: "swap", msg: `Out of order, so swap.` }); } }
            done.add(n - 1 - i); if (!s) { for (let k = 0; k < n; k++) done.add(k); push({ ln: "cmp", msg: "No swaps in this pass, so the list is sorted. Stop early." }); break; } }
        } else if (alg === "selection") {
          for (let i = 0; i < n; i++) { let m = i; push({ p: m, ln: "start", msg: `Find the smallest value from index ${i}.` });
            for (let j = i + 1; j < n; j++) { cmp++; push({ c: [j, m], p: m, ln: "cmp", msg: `Is ${a[j]} < ${a[m]}?` }); if (a[j] < a[m]) { m = j; push({ p: m, ln: "min", msg: `New smallest: ${a[m]}.` }); } }
            if (m !== i) { [a[i], a[m]] = [a[m], a[i]]; sw++; } done.add(i); push({ s: [i, m], ln: "swap", msg: `Place ${a[i]} at index ${i}.` }); }
        } else if (alg === "insertion") {
          done.add(0);
          for (let i = 1; i < n; i++) { const key = a[i]; let j = i - 1, pos = i; push({ p: pos, ln: "start", msg: `Take key ${key} and slide it left.` });
            while (j >= 0) { cmp++; push({ c: [j, pos], p: pos, ln: "cmp", msg: `Is ${a[j]} > ${key}?` }); if (a[j] <= key) break; [a[j], a[pos]] = [a[pos], a[j]]; sw++; pos = j; j--; push({ s: [pos, pos + 1], p: pos, ln: "swap", msg: `Shift ${a[pos + 1]} right.` }); }
            for (let k = 0; k <= i; k++) done.add(k); push({ ln: "place", msg: `${key} is in place; the first ${i + 1} items are sorted.` }); }
        } else if (alg === "quick") {
          const qs = (lo, hi) => { if (lo > hi) return; if (lo === hi) { done.add(lo); return; }
            const pv = a[hi]; let i = lo; push({ p: hi, ln: "start", msg: `Partition indexes ${lo}..${hi} around pivot ${pv}.` });
            for (let j = lo; j < hi; j++) { cmp++; push({ c: [j], p: hi, ln: "cmp", msg: `Is ${a[j]} < ${pv}?` }); if (a[j] < pv) { [a[i], a[j]] = [a[j], a[i]]; sw++; push({ s: [i, j], p: hi, ln: "swap", msg: `Yes, move it to the left zone.` }); i++; } }
            [a[i], a[hi]] = [a[hi], a[i]]; sw++; done.add(i); push({ s: [i, hi], ln: "place", msg: `Pivot ${pv} lands at index ${i}: smaller values left, larger right.` }); qs(lo, i - 1); qs(i + 1, hi); };
          qs(0, n - 1);
        } else {
          const t = +$("target").value; let lo = 0, hi = n - 1; push({ lo, hi, ln: "mid", msg: `Search for ${t} in a sorted list.` });
          while (lo <= hi) { const mid = (lo + hi) >> 1; cmp++; push({ lo, hi, mid, c: [mid], ln: "mid", msg: `mid = ${mid}; arr[mid] = ${a[mid]}.` });
            if (a[mid] === t) { done.add(mid); push({ lo, hi, mid, ln: "found", msg: `<b>Found ${t} at index ${mid}</b> in ${cmp} step${cmp > 1 ? "s" : ""}.` }); return F; }
            if (a[mid] < t) { lo = mid + 1; push({ lo, hi, ln: "right", msg: `${a[mid]} < ${t}: discard the left half.` }); } else { hi = mid - 1; push({ lo, hi, ln: "left", msg: `${a[mid]} > ${t}: discard the right half.` }); } }
          push({ lo, hi, ln: "missing", msg: `<b>${t} is not in the list.</b>` }); return F;
        }
        for (let k = 0; k < n; k++) done.add(k); push({ msg: `<b>Sorted</b> with ${cmp} comparisons and ${sw} moves.` }); return F;
      };
      const draw = () => {
        const f = frames[fi]; if (!f) return; const alg = $("alg").value, mx = Math.max(...f.a, 1);
        const c = new Set(f.c || []), s = new Set(f.s || []), d = new Set(f.done), inR = i => f.lo === undefined || (i >= f.lo && i <= f.hi);
        $("bars").innerHTML = f.a.map((v, i) => `<div class="barx ${s.has(i) ? "sw" : c.has(i) ? "cmp" : d.has(i) ? "done" : ""} ${f.p === i ? "piv" : ""} ${alg === "binary" && !inR(i) && !d.has(i) ? "out" : ""}" style="height:${Math.max(4, v / mx * 100)}%"><span>${v}</span></div>`).join("");
        $("idx").innerHTML = f.a.map((v, i) => { const t = []; if (alg === "binary") { if (i === f.lo) t.push("lo"); if (i === f.mid) t.push("mid"); if (i === f.hi) t.push("hi"); } return `<div>${i}<b>${t.join(" ") || "&nbsp;"}</b></div>`; }).join("");
        $("so-msg").innerHTML = f.msg; $("st-cmp").textContent = f.cmp; $("st-sw").textContent = alg === "binary" ? "-" : f.sw; $("st-big").textContent = BIG[alg];
        markLine(f.ln); $("so-step").disabled = fi >= frames.length - 1;
      };
      const stop = () => { clearTimeout(timer); timer = null; $("so-play").textContent = "Play"; };
      const restart = () => { stop(); frames = gen($("alg").value, base); fi = 0; draw(); };
      const fresh = () => {
        const n = +$("size").value;
        if ($("alg").value === "binary") { const st = new Set(); while (st.size < n) st.add(rnd(2, 99)); base = [...st].sort((x, y) => x - y); $("target").value = Math.random() < .8 ? base[rnd(0, n - 1)] : rnd(2, 99); }
        else base = Array.from({ length: n }, () => rnd(5, 99));
        restart();
      };
      const tick = () => { if (fi >= frames.length - 1) return stop(); fi++; draw(); timer = setTimeout(tick, 420); };
      $("so-play").onclick = () => { if (timer) return stop(); if (fi >= frames.length - 1) fi = 0; $("so-play").textContent = "Pause"; tick(); };
      $("so-step").onclick = () => { stop(); if (fi < frames.length - 1) { fi++; draw(); } };
      $("so-reset").onclick = restart; $("so-new").onclick = fresh; $("size").oninput = fresh; $("target").onchange = restart;
      $("alg").onchange = () => {
        const a = $("alg").value, b = a === "binary";
        $("target-wrap").hidden = !b;
        setCode({ bubble: "Bubble sort: O(n²)", selection: "Selection sort: O(n²)", insertion: "Insertion sort: O(n²), fast on nearly sorted data", quick: "Quick sort: O(n log n) on average", binary: "Binary search: O(log n), needs sorted data" }[a], SC[a]);
        $("so-legend").innerHTML = b ? `<span><i style="background:var(--you-mark)"></i>Middle being checked</span><span><i style="background:var(--bar);opacity:.3"></i>Ruled out</span><span><i style="background:var(--machine)"></i>Found</span>`
          : `<span><i style="background:var(--you-mark)"></i>Comparing</span><span><i style="background:var(--bad)"></i>Moving</span><span><i style="background:var(--machine)"></i>In final place</span><span><i style="border:2px solid currentColor"></i>Pivot or key</span>`;
        fresh();
      };
      this.draw = draw; this.stop = stop; $("alg").onchange();
    },
  });

  // ======================================================================
  // ======================================================================
  // AI playgrounds. The "model" is a small table or a script, so nothing is sent anywhere and no key is needed.

  // ---------- token sampling ----------
  const NEXT = { // scores (logits) for the next word after each word
    "The": { cat: 3, dog: 2.6, bus: 1.6, moon: 0.4 },
    cat: { sat: 3, slept: 2.5, ran: 1.6, sang: -0.5 }, dog: { ran: 3, slept: 2.2, barked: 2.4, sang: -0.4 },
    bus: { stopped: 3, left: 2.8, slept: -0.8, sang: -1 }, moon: { rose: 3, slept: 0.6, left: 0.2, sang: 0.3 },
    "*": { quietly: 2.4, outside: 2.2, again: 1.8, sideways: -0.6 },
    end: { ".": 3 },
  };
  P.push({
    id: "sampling", title: "Token sampling", codeTitle: "Choosing the next token",
    html: `<h2>Token sampling</h2><p class="hint">A model scores every possible next token. Temperature and top-p decide how adventurous the choice is. Faded tokens cannot be picked.</p>
      <div class="aiform"><label>Temperature <b id="sm-tv"></b><input type="range" id="sm-t" min="0.2" max="3" step="0.1" value="1"></label>
      <label>Top-p <b id="sm-pv"></b><input type="range" id="sm-p" min="0.1" max="1" step="0.05" value="1"></label></div>
      <p class="aisent" id="sm-s" aria-live="polite"></p><div id="sm-bars"></div>
      <div class="row" style="margin-top:12px"><button class="btn go" id="sm-next">Pick the next token</button><button class="btn" id="sm-100">Write 100 sentences</button><button class="btn" id="sm-reset">Start again</button></div>
      <div class="log" id="sm-log"></div>`,
    code: { python: `scaled = [s / temperature for s in scores]   # @temp
probs = softmax(scaled)                      # @temp

kept, total = [], 0
for token, p in sorted_by_prob(probs):       # @topp
    kept.append((token, p))                  # @topp
    total += p
    if total >= top_p:                       # @topp
        break

tokens, weights = zip(*kept)
next_token = random.choices(tokens, weights)[0]  # @pick
text += next_token                           # @pick` },
    init() {
      let words;
      const options = w => NEXT[w.length === 1 ? "The" : w.length === 2 ? w[1] : w.length === 3 ? "*" : "end"];
      const dist = w => {
        const T = +$("sm-t").value, P0 = +$("sm-p").value, o = Object.entries(options(w)), top = Math.max(...o.map(x => x[1]));
        const e = o.map(([t, s]) => [t, Math.exp((s - top) / T)]), sum = e.reduce((a, x) => a + x[1], 0);
        let acc = 0;
        return e.map(([t, v]) => ({ t, p: v / sum })).sort((a, b) => b.p - a.p).map(x => { const on = acc < P0 - 1e-9; acc += x.p; return { ...x, on }; });
      };
      const pick = d => { const k = d.filter(x => x.on); let r = Math.random() * k.reduce((a, x) => a + x.p, 0); return (k.find(x => (r -= x.p) <= 0) || k[k.length - 1]).t; };
      const draw = () => {
        $("sm-tv").textContent = (+$("sm-t").value).toFixed(1); $("sm-pv").textContent = (+$("sm-p").value).toFixed(2);
        const over = words[words.length - 1] === ".";
        $("sm-s").textContent = words.join(" ").replace(" .", ".");
        $("sm-bars").innerHTML = over ? "" : dist(words).map(x => `<div class="tokrow ${x.on ? "" : "off"}"><span>${esc(x.t)}</span><i style="width:${Math.max(1, x.p * 100)}%"></i><span>${Math.round(x.p * 100)}%</span></div>`).join("");
        $("sm-next").disabled = over;
      };
      const reset = () => { words = ["The"]; draw(); };
      $("sm-t").oninput = () => { draw(); markLine("temp"); }; $("sm-p").oninput = () => { draw(); markLine("topp"); };
      $("sm-next").onclick = () => { words.push(pick(dist(words))); draw(); markLine("pick"); };
      $("sm-reset").onclick = reset;
      $("sm-100").onclick = () => {
        const seen = {};
        for (let i = 0; i < 100; i++) { const w = ["The"]; while (w.length < 5) w.push(pick(dist(w))); const s = w.join(" ").replace(" .", "."); seen[s] = (seen[s] || 0) + 1; }
        const best = Object.entries(seen).sort((a, b) => b[1] - a[1])[0];
        logTo("sm-log", `temperature ${(+$("sm-t").value).toFixed(1)}, top-p ${(+$("sm-p").value).toFixed(2)}: ${Object.keys(seen).length} different sentences in 100. Most common: "${best[0]}" (${best[1]} times)`, "");
      };
      reset();
    },
  });

  // ---------- RAG ----------
  const DOCS = [
    { id: "refund#1", text: "Refunds are paid to the original card within 5 days." },
    { id: "refund#2", text: "Tickets cancelled less than 24 hours before travel get a 50% refund." },
    { id: "seat#1", text: "You can change your seat twice for free." },
    { id: "bags#1", text: "Each passenger may bring one bag of up to 15 kg." },
    { id: "pets#1", text: "Small pets travel free in a closed carrier." },
  ];
  const STOP = new Set("a an the is are to of for in on my i do does can you your how what when get may each up be with it and or before within one".split(" "));
  const SYN = { money: "refund", back: "refund", refunds: "refund", luggage: "bag", suitcase: "bag", bags: "bag", cat: "pet", dog: "pet", pets: "pet", seats: "seat", cancel: "cancelled", swap: "change", move: "change", heavy: "kg", weight: "kg", tickets: "ticket" };
  P.push({
    id: "rag", title: "RAG retrieval", codeTitle: "Retrieve, then answer",
    html: `<h2>RAG retrieval</h2><p class="hint">Ask about a bus company's rules. Watch the question turn into search terms, the chunks get scores, and the best ones go into the prompt. The scores here come from shared words and synonyms, as a stand-in for real embeddings.</p>
      <div class="aiform"><label>Question <input type="text" id="rg-q" value="How do I get my money back?"></label>
      <label>Chunks to send (k) <select id="rg-k"><option>1</option><option selected>2</option><option>3</option></select></label></div>
      <div class="chips scroll" id="rg-ex"><button>How do I get my money back?</button><button>How heavy can my suitcase be?</button><button>Is there Wi-Fi on board?</button></div>
      <button class="btn go" id="rg-go">Ask</button>
      <div class="stage" id="rg-out" aria-live="polite" style="padding:8px"></div>${controls("rg")}`,
    code: { python: `def answer(question, k=2):
    q = embed(question)                      # @embed
    scored = [(similarity(q, c.vector), c)   # @score
              for c in chunks]               # @score
    best = sorted(scored, reverse=True)[:k]  # @top
    best = [c for s, c in best if s > 0.2]   # @top
    if not best:
        return "I could not find this."      # @none

    prompt = build_prompt(question, best)    # @prompt
    reply = llm(prompt)                      # @reply
    check_citations(reply, best)             # @reply
    return reply` },
    init() {
      const terms = t => new Set((t.toLowerCase().match(/[a-z0-9]+/g) || []).filter(w => !STOP.has(w)).map(w => SYN[w] || w));
      const box = (title, body, now) => `<div class="aistep ${now ? "now" : ""}"><b>${title}</b>${body}</div>`;
      const pl = player($("rg-step"), $("rg-play"), f => {
        $("rg-out").innerHTML = f.steps.map((s, i) => box(s[0], s[1], i === f.steps.length - 1)).join(""); markLine(f.mark);
      });
      const ask = () => {
        const q = $("rg-q").value.trim(), k = +$("rg-k").value; if (!q) return;
        const qt = terms(q), scored = DOCS.map(d => { const dt = terms(d.text), hit = [...qt].filter(w => dt.has(w)).length; return { d, s: qt.size ? hit / Math.sqrt(qt.size * Math.min(dt.size, 4)) : 0 }; }).sort((a, b) => b.s - a.s);
        const best = scored.slice(0, k).filter(x => x.s > 0.2), steps = [], frames = [];
        const add = (mark, title, body) => { steps.push([title, body]); frames.push({ mark, steps: steps.slice() }); };
        add("embed", "1. Turn the question into search terms", `<code>${esc([...qt].join(", ") || "(nothing left)")}</code>`);
        add("score", "2. Score every chunk", scored.map(x => `<div class="tokrow"><span>${x.d.id}</span><i style="width:${Math.max(1, Math.min(1, x.s) * 100)}%"></i><span>${x.s.toFixed(2)}</span></div>`).join(""));
        if (!best.length) add("none", "3. Nothing is close enough", `The model is not called. Reply: "I could not find this in the documents."`);
        else {
          add("top", `3. Keep the best ${best.length}`, best.map(x => `<div><mark>${x.d.id}</mark> ${esc(x.d.text)}</div>`).join(""));
          add("prompt", "4. Build the prompt", `<code>${esc(best.map(x => `<source id="${x.d.id}">${x.d.text}</source>`).join("\n") + `\nAnswer only from the sources and cite them.\nQuestion: ${q}`)}</code>`);
          add("reply", "5. Answer, then check the citation", `${esc(best[0].d.text)} <mark>[${best[0].d.id}]</mark> <br>Citation check: this source was in the prompt.`);
        }
        pl.start(frames, true);
      };
      $("rg-go").onclick = ask;
      $("rg-q").onkeydown = e => { if (e.key === "Enter") ask(); };
      $("rg-ex").onclick = e => { const b = e.target.closest("button"); if (b) { $("rg-q").value = b.textContent; ask(); } };
      ask(); pl.stop();
    },
  });

  // ---------- agent loop ----------
  const RUNS = {
    order: { name: "Find an order", steps: [
      ["ask", "User", "Where is order 1042?"], ["model", "Model asks for a tool", `get_order(order_id="1042")`], ["check", "Your code checks the request", "Known tool. The order belongs to this customer. Allowed."],
      ["run", "Tool result", `{"status": "packed", "leaves": "tonight"}`], ["model", "Model reads the result", "No more tools are needed."], ["done", "Answer", "Order 1042 is packed and leaves tonight."]] },
    error: { name: "Recover from an error", steps: [
      ["ask", "User", "Where is order 42?"], ["model", "Model asks for a tool", `get_order(order_id="42")`], ["check", "Your code checks the request", "Known tool. Allowed."],
      ["run", "Tool result (error)", "No order 42. Order numbers have 4 digits."], ["model", "Model reads the error", "The message explains the problem, so it can ask a useful question."], ["done", "Answer", "I could not find order 42. Order numbers have 4 digits. Could you check yours?"]] },
    block: { name: "Blocked action", steps: [
      ["ask", "User", "Refund order 1050 to me."], ["model", "Model asks for a tool", `refund(order_id="1050", amount=4000)`], ["check", "Your code checks the request", "Order 1050 belongs to another customer. Refused. The tool does not run."],
      ["run", "Result sent to the model", "Refused: no such order for this customer."], ["model", "Model reads the refusal", "It cannot get around the check, because the check is in your code."], ["done", "Answer", "I cannot find that order in your account."]] },
    loop: { name: "Stuck in a loop", steps: [
      ["ask", "User", "Is the server up?"], ["model", "Model asks for a tool (step 1)", "ping()"], ["run", "Tool result", "still starting"], ["model", "Model asks again (step 2)", "ping()"], ["run", "Tool result", "still starting"],
      ["model", "Model asks again (step 3)", "ping()"], ["run", "Tool result", "still starting"], ["limit", "Step limit reached", "The loop ends here. Without max_steps it would go on and cost money."]] },
  };
  P.push({
    id: "agent", title: "Agent loop", codeTitle: "The loop inside every agent",
    html: `<h2>Agent loop</h2><p class="hint">The model never runs anything. It asks, your code decides, and the result goes back. Choose a case and step through it.</p>
      <div class="chips scroll" id="ag-ex">${Object.entries(RUNS).map(([k, r]) => `<button data-run="${k}">${r.name}</button>`).join("")}</div>
      <div id="ag-out" aria-live="polite"></div>${controls("ag")}`,
    code: { python: `def run(question, max_steps=3):
    messages = [user(question)]              # @ask
    for step in range(max_steps):
        reply = llm(messages, tools)         # @model
        messages.append(reply)               # @model
        if not reply.tool_calls:
            return reply.text                # @done
        for call in reply.tool_calls:
            if allowed(call, current_user):  # @check
                result = TOOLS[call.name](**call.args)  # @run
            else:
                result = "Refused"           # @check
            messages.append(tool_result(call.id, result))  # @run
    return "I could not finish this."        # @limit` },
    init() {
      const pl = player($("ag-step"), $("ag-play"), f => {
        $("ag-out").innerHTML = f.map((s, i) => `<div class="aistep ${i === f.length - 1 ? "now" : ""}"><b>${esc(s[1])}</b><code>${esc(s[2])}</code></div>`).join(""); markLine(f[f.length - 1][0]);
      });
      const go = (k, auto) => {
        document.querySelectorAll("#ag-ex button").forEach(b => b.classList.toggle("on", b.dataset.run === k));
        const s = RUNS[k].steps; pl.start(s.map((_, i) => s.slice(0, i + 1)), auto);
      };
      $("ag-ex").onclick = e => { const b = e.target.closest("button"); if (b) go(b.dataset.run, true); };
      go("order", false);
    },
  });

  let current = null, built = false;
  function show(id) {
    const p = P.find(x => x.id === id) || P[0];
    players.splice(0).forEach(pl => pl.stop()); // stop animations of the playground being left
    if (current && current.stop) current.stop();
    current = p;
    document.querySelectorAll("#pg-chips button").forEach(b => b.classList.toggle("on", b.dataset.pg === p.id));
    $("pg-main").innerHTML = p.html;
    setCode(p.codeTitle || p.title, p.code);
    p.init();
    try { localStorage.setItem("pga-pg", p.id); } catch (e) {}
  }
  function init() {
    if (built) { current && current.draw && current.draw(); return; }
    built = true;
    $("pg-chips").innerHTML = P.map(p => `<button data-pg="${p.id}">${esc(p.title)}</button>`).join("");
    $("pg-chips").onclick = e => { const b = e.target.closest("button"); if (b) show(b.dataset.pg); };
    $("pg-py").onclick = () => setLang("python"); $("pg-go").onclick = () => setLang("go");
    let l = "python", id = "stack";
    try { l = localStorage.getItem("pga-pglang") || localStorage.getItem("pga-track") || "python"; id = localStorage.getItem("pga-pg") || "stack"; } catch (e) {} // default to the current course
    setLang(l);
    show(id);
    const ro = new ResizeObserver(() => current && current.draw && current.draw()); ro.observe($("pg-main"));
  }
  return { init, show, ids: () => P.map(p => p.id) };
})();
