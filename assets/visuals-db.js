// visuals-db.js: the SQL desk and the interactive pictures for the database lessons. As in visuals.js, the models are kept
// apart from the drawing, so tools/test_visuals.js can test them without a browser.
const DbModels = (() => {
  // ---------- SQL desk: tables, tasks, solutions ----------
  const SCHEMA = `CREATE TABLE departments (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE employees (id INTEGER PRIMARY KEY, name TEXT, department_id INTEGER, manager_id INTEGER, salary INTEGER);
CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT);
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, day TEXT, status TEXT, amount INTEGER);
CREATE TABLE logins (customer_id INTEGER, day TEXT);`;
  const DATA = `INSERT INTO departments VALUES (1,'Data'),(2,'Backend'),(3,'Legal');
INSERT INTO employees VALUES (1,'Asha',1,NULL,95000),(2,'Ravi',1,1,70000),(3,'Meera',1,1,70000),(4,'John',2,1,88000),(5,'Sara',2,4,91000),(6,'Kiran',2,4,52000),(7,'Dev',NULL,1,40000),(8,'Lata',1,1,61000);
INSERT INTO customers VALUES (1,'Anil','anil@mail.example'),(2,'Bina','bina@mail.example'),(3,'Chand','anil@mail.example'),(4,'Divya',NULL),(5,'Esha',NULL);
INSERT INTO orders VALUES (1,1,'2026-10-03','paid',500),(2,1,'2026-10-20','paid',300),(3,2,'2026-10-20','cancelled',700),(4,2,'2026-11-02','paid',100),(5,4,'2026-11-05','paid',900),(6,1,'2026-12-09','cancelled',200),(7,2,'2026-12-09','paid',450);
INSERT INTO logins VALUES (1,'2026-12-01'),(1,'2026-12-02'),(1,'2026-12-03'),(1,'2026-12-03'),(1,'2026-12-07'),(2,'2026-12-01'),(2,'2026-12-03'),(2,'2026-12-05'),(4,'2026-11-29'),(4,'2026-11-30'),(4,'2026-12-01'),(4,'2026-12-02');`;
  // Second, hidden data. A query that only fits the visible rows gives a different answer here.
  const HIDDEN = `INSERT INTO departments VALUES (1,'Sales'),(2,'Support'),(3,'Research'),(4,'Finance');
INSERT INTO employees VALUES (1,'P1',1,NULL,90000),(2,'P2',1,1,90000),(3,'P3',1,1,80000),(4,'P4',1,2,85000),(5,'P5',2,1,60000),(6,'P6',2,5,65000),(7,'P7',4,1,30000),(8,'P8',NULL,7,31000),(9,'P9',4,7,30000);
INSERT INTO customers VALUES (1,'C1','x@mail.example'),(2,'C2','x@mail.example'),(3,'C3','x@mail.example'),(4,'C4','y@mail.example'),(5,'C5',NULL),(6,'C6',NULL),(7,'C7','z@mail.example'),(8,'C8','z@mail.example');
INSERT INTO orders VALUES (1,3,'2025-12-30','paid',10),(2,3,'2025-12-30','paid',20),(3,1,'2026-01-02','cancelled',30),(4,6,'2026-01-02','paid',40),(5,1,'2026-01-31','paid',50),(6,3,'2026-02-01','paid',60),(7,3,'2026-02-01','cancelled',70),(8,8,'2026-02-11','cancelled',80);
INSERT INTO logins VALUES (3,'2026-02-27'),(3,'2026-02-28'),(3,'2026-03-01'),(5,'2026-01-01'),(5,'2026-01-02'),(5,'2026-01-04'),(5,'2026-01-05'),(6,'2026-05-01'),(6,'2026-05-01'),(6,'2026-05-02');`;
  const TASKS = [
    { id: "well-paid", level: "Easy", title: "Filter and sort", ordered: true, text: "Name and salary of all employees who earn more than 60,000. The highest salary first. If two earn the same, sort them by name.", hint: "WHERE chooses rows, ORDER BY sorts. You can sort by two things: ORDER BY salary DESC, name.",
      sql: "SELECT name, salary\nFROM employees\nWHERE salary > 60000\nORDER BY salary DESC, name;" },
    { id: "team-size", level: "Easy", title: "Count, also the empty ones", text: "Each department's name and its number of employees. A department without employees must appear with 0.", hint: "A LEFT JOIN keeps departments without a partner. COUNT(*) counts the empty row as 1. COUNT(e.id) does not.",
      sql: "SELECT d.name, COUNT(e.id) AS people\nFROM departments d\nLEFT JOIN employees e ON e.department_id = d.id\nGROUP BY d.id, d.name;" },
    { id: "duplicates", level: "Easy", title: "Find duplicates", text: "Every email address that belongs to more than one customer, and how many customers use it.", hint: "Group by the email, then keep only large groups with HAVING. What happens to the customers without an email?",
      sql: "SELECT email, COUNT(*) AS customers\nFROM customers\nWHERE email IS NOT NULL\nGROUP BY email\nHAVING COUNT(*) > 1;" },
    { id: "no-orders", level: "Easy", title: "Who never ordered?", text: "The names of all customers who have no order at all. Cancelled orders count as orders.", hint: "NOT EXISTS (SELECT 1 FROM orders ...), or a LEFT JOIN and then WHERE o.id IS NULL.",
      sql: "SELECT c.name\nFROM customers c\nWHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id);" },
    { id: "second-salary", level: "Medium", title: "The second highest salary", text: "The second highest <b>different</b> salary in the company, as one number.", hint: "If two people share the first place, the second row is not the second salary. Look for the largest value below the maximum.",
      sql: "SELECT MAX(salary) AS second\nFROM employees\nWHERE salary < (SELECT MAX(salary) FROM employees);" },
    { id: "above-manager", level: "Medium", title: "More than the boss", text: "The names of all employees who earn more than their own manager.", hint: "Join the table with itself: once as e (employee) and once as m (manager).",
      sql: "SELECT e.name\nFROM employees e\nJOIN employees m ON m.id = e.manager_id\nWHERE e.salary > m.salary;" },
    { id: "best-paid", level: "Medium", title: "Best paid in each department", text: "Department name, employee name and salary of the best paid person in each department. If several share the first place, show all of them. Leave out people without a department.", hint: "RANK() OVER (PARTITION BY ... ORDER BY salary DESC) gives the place inside each department. A window function cannot stand in WHERE, so put it into a WITH block first.",
      sql: "WITH ranked AS (\n  SELECT d.name AS department, e.name, e.salary,\n         RANK() OVER (PARTITION BY d.id ORDER BY e.salary DESC) AS place\n  FROM employees e\n  JOIN departments d ON d.id = e.department_id\n)\nSELECT department, name, salary\nFROM ranked\nWHERE place = 1;" },
    { id: "top-two", level: "Medium", title: "The two highest salaries per department", text: "Department name, employee name and salary for everybody who earns one of the two highest <b>different</b> salaries of the department.", hint: "With salaries 95, 70, 70, 61 the answer has three people. RANK gives 1, 2, 2, 4. DENSE_RANK gives 1, 2, 2, 3. ROW_NUMBER gives 1, 2, 3, 4. Which one fits?",
      sql: "WITH ranked AS (\n  SELECT d.name AS department, e.name, e.salary,\n         DENSE_RANK() OVER (PARTITION BY d.id ORDER BY e.salary DESC) AS place\n  FROM employees e\n  JOIN departments d ON d.id = e.department_id\n)\nSELECT department, name, salary\nFROM ranked\nWHERE place <= 2;" },
    { id: "latest-order", level: "Medium", title: "The latest order of each customer", text: "Customer name, day and amount of the latest order of each customer who has ordered. If there are two on the same day, take the one with the higher id.", hint: "ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY day DESC, id DESC), and then keep number 1.",
      sql: "WITH numbered AS (\n  SELECT c.name, o.day, o.amount,\n         ROW_NUMBER() OVER (PARTITION BY o.customer_id ORDER BY o.day DESC, o.id DESC) AS n\n  FROM orders o\n  JOIN customers c ON c.id = o.customer_id\n)\nSELECT name, day, amount\nFROM numbered\nWHERE n = 1;" },
    { id: "pivot", level: "Medium", title: "Rows into columns", text: "For each customer who has ordered: the name, the sum of all <b>paid</b> orders, and the sum of all <b>cancelled</b> orders. Use 0 where there is nothing.", hint: "SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END) adds only the paid ones.",
      sql: "SELECT c.name,\n       SUM(CASE WHEN o.status = 'paid' THEN o.amount ELSE 0 END) AS paid,\n       SUM(CASE WHEN o.status = 'cancelled' THEN o.amount ELSE 0 END) AS cancelled\nFROM orders o\nJOIN customers c ON c.id = o.customer_id\nGROUP BY c.id, c.name;" },
    { id: "running", level: "Medium", title: "Running total", ordered: true, text: "Only paid orders. For each day with paid orders: the day, the income of this day, and the total income up to and including this day. The oldest day first.", hint: "First one row per day with GROUP BY. Then SUM(income) OVER (ORDER BY day).",
      sql: "WITH days AS (\n  SELECT day, SUM(amount) AS income\n  FROM orders\n  WHERE status = 'paid'\n  GROUP BY day\n)\nSELECT day, income, SUM(income) OVER (ORDER BY day) AS total\nFROM days\nORDER BY day;" },
    { id: "growth", level: "Hard", title: "Compared with the month before", ordered: true, text: "Only paid orders. For each month with paid orders (as text, like 2026-10): the month, its income, and the difference to the row before. The first month has NULL. The oldest month first.", hint: "substr(day, 1, 7) gives the month. LAG(income) OVER (ORDER BY month) looks at the row before.",
      sql: "WITH months AS (\n  SELECT substr(day, 1, 7) AS month, SUM(amount) AS income\n  FROM orders\n  WHERE status = 'paid'\n  GROUP BY substr(day, 1, 7)\n)\nSELECT month, income, income - LAG(income) OVER (ORDER BY month) AS change\nFROM months\nORDER BY month;" },
    { id: "streak", level: "Hard", title: "Three days in a row", text: "The ids of all customers who logged in on at least three days in a row. Each id once. Attention: somebody can log in twice on one day.", hint: "Number the different days of each customer: 1, 2, 3. Subtract this number from the day. Days in a row then give the <b>same</b> date. In SQLite: date(day, '-' || n || ' days').",
      sql: "WITH days AS (\n  SELECT DISTINCT customer_id, day FROM logins\n), numbered AS (\n  SELECT customer_id, day,\n         ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY day) AS n\n  FROM days\n)\nSELECT DISTINCT customer_id\nFROM numbered\nGROUP BY customer_id, date(day, '-' || n || ' days')\nHAVING COUNT(*) >= 3;" },
  ];
  // The Python program that runs a query on both data sets. The query travels as a JSON text, never as code.
  const program = query => `import sqlite3, json
SCHEMA, SETS = json.loads(${JSON.stringify(JSON.stringify([SCHEMA, [DATA, HIDDEN]]))})
QUERY = json.loads(${JSON.stringify(JSON.stringify(query))})
answer = []
for data in SETS:
    db = sqlite3.connect(":memory:")
    db.executescript(SCHEMA + data)
    count = [0]
    def tick():
        count[0] += 1
        return count[0] > 300
    db.set_progress_handler(tick, 10000)
    try:
        cur = db.execute(QUERY)
        answer.append({"columns": [c[0] for c in cur.description or []], "rows": [list(r) for r in cur.fetchmany(200)]})
    except Exception as e:
        answer.append({"error": "the query ran too long and was stopped" if "interrupted" in str(e) else str(e)})
print(json.dumps(answer))`;
  const line = r => JSON.stringify(r.map(v => typeof v === "number" ? Math.round(v * 1e6) / 1e6 : v));
  function same(got, want, ordered) { const a = got.map(line), b = want.map(line); if (!ordered) { a.sort(); b.sort(); } return a.length === b.length && a.every((x, i) => x === b[i]); }
  // got and want: answers for [visible data, hidden data]
  function judge(got, want, ordered) {
    if (got[0].error) return { ok: false, text: got[0].error, error: true };
    if (!got[0].columns.length) return { ok: false, text: "This statement returns no rows. Write a SELECT." };
    const g = got[0].rows, w = want[0].rows;
    if (g.length && w.length && g[0].length !== w[0].length) return { ok: false, text: `Your answer has ${g[0].length} column${g[0].length > 1 ? "s" : ""}, the task asks for ${w[0].length}.` };
    if (!same(g, w, ordered)) {
      if (ordered && same(g, w, false)) return { ok: false, text: "The rows are right, but the order is not." };
      if (g.length !== w.length) return { ok: false, text: `Your answer has ${g.length} row${g.length === 1 ? "" : "s"}. ${g.length > w.length ? "That is too many." : "Some are missing."}` };
      return { ok: false, text: "The number of rows is right, but at least one value is not." };
    }
    if (got[1].error || !same(got[1].rows, want[1].rows, ordered)) return { ok: false, text: "Right for these tables, but wrong for a second set of data that you cannot see. Think of equal values, NULL and empty groups." };
    return { ok: true, text: "Correct, also for a second set of data that you did not see." };
  }

  // ---------- B-tree ----------
  // A small tree for the picture: 27 keys (3, 6, ... 81), three in each leaf.
  const LEAVES = Array.from({ length: 9 }, (_, i) => [1, 2, 3].map(k => (i * 3 + k) * 3));
  const INNER = [0, 1, 2].map(i => [LEAVES[i * 3 + 1][0], LEAVES[i * 3 + 2][0]]), ROOT = [LEAVES[3][0], LEAVES[6][0]];
  const child = (keys, k) => keys.filter(x => k >= x).length;
  function find(from, to = from) {
    const steps = [], a = child(ROOT, from); steps.push({ at: "root", keys: ROOT, go: a });
    const b = child(INNER[a], from); steps.push({ at: "inner", i: a, keys: INNER[a], go: b });
    let leaf = a * 3 + b; const hits = [];
    for (;;) { const here = LEAVES[leaf].filter(x => x >= from && x <= to); hits.push(...here); steps.push({ at: "leaf", i: leaf, hits: here }); if (LEAVES[leaf][2] >= to || leaf === 8) break; leaf++; }
    return { steps, hits };
  }
  // Pages that have to be read in a table with n rows. 100 rows fit into a page of the table, 300 entries into a page of the index.
  function pages(n, kind) {
    const scan = Math.ceil(n / 100); let levels = 1; for (let c = Math.ceil(n / 300); c > 1; c = Math.ceil(c / 300)) levels++;
    if (kind === "one") return { scan, index: levels + 1, levels };
    if (kind === "range") return { scan, index: levels + 1 + 100, levels };         // 100 rows, spread over the table
    const rows = n * .4; return { scan, index: levels + Math.ceil(rows / 300) + rows, levels };          // 40 percent of all rows, each at another place
  }

  // ---------- two transactions ----------
  // Rows live in "db". Behaviour as in PostgreSQL. level: "rc" (read committed), "rr" (repeatable read), "ser" (serializable).
  const CASES = {
    twice: { title: "Read twice", start: { x: 5 }, programs: [[["read", "x"], ["read", "x"], ["commit"]], [["set", "x", 9], ["commit"]]] },
    lost: { title: "Lost update", start: { x: 5 }, programs: [[["read", "x"], ["minus", "x"], ["commit"]], [["read", "x"], ["minus", "x"], ["commit"]]] },
    skew: { title: "Two doctors", start: { asha: 1, ravi: 1 }, programs: [[["count"], ["off", "asha"], ["commit"]], [["count"], ["off", "ravi"], ["commit"]]] },
  };
  function transactions(name, level, seq) {
    const C = CASES[name], db = { ...C.start }, version = Object.fromEntries(Object.keys(db).map(k => [k, 0])); let clock = 0;
    const tx = [0, 1].map(() => ({ pc: 0, snap: null, since: null, own: {}, seen: [], note: null, waits: false, state: "open", reads: new Set(), writes: new Set(), end: null }));
    const see = (t, k) => k in t.own ? t.own[k] : level === "rc" ? db[k] : t.snap[k];
    for (const i of seq) {
      const t = tx[i], o = tx[1 - i], step = C.programs[i][t.pc]; if (!step || t.state !== "open") continue;
      const [op, k, v] = step; t.waits = false;
      if (op !== "commit" && !t.snap) { t.snap = { ...db }; t.since = clock; }
      if (op === "read") { t.note = see(t, k); t.seen.push(t.note); t.reads.add(k); }
      if (op === "count") { t.note = Object.keys(db).reduce((a, q) => a + see(t, q), 0); t.seen.push(t.note); Object.keys(db).forEach(q => t.reads.add(q)); }
      if (op === "set" || op === "minus" || op === "off") {
        if (!(op === "off" && t.note < 2)) {                                            // a doctor goes off only if two are on call
          if (o.state === "open" && o.writes.has(k)) { t.waits = true; continue; }       // the row is locked by the other one
          if (level !== "rc" && version[k] > t.since) { t.state = "aborted"; t.why = "row"; t.own = {}; t.writes.clear(); continue; }
          t.own[k] = op === "set" ? v : op === "minus" ? t.note - 1 : 0; t.writes.add(k);
        } else t.skipped = true;
      }
      if (op === "commit") {
        // Serializable: each read something that the other one changed, so no order one after the other gives this result.
        const cross = (a, b) => [...a.reads].some(q => b.writes.has(q));
        if (level === "ser" && o.state === "done" && t.since !== null && o.end > t.since && t.since < o.end && cross(t, o) && cross(o, t)) { t.state = "aborted"; t.why = "order"; t.own = {}; continue; }
        clock++; for (const q of t.writes) { db[q] = t.own[q]; version[q] = clock; } t.state = "done"; t.end = clock;
      }
      t.pc++;
    }
    return { db, tx, over: tx.every(t => t.state !== "open") };
  }

  // ---------- one table or three ----------
  const ORDERS = [[1, "Asha", "Cuttack", "Tea", 90], [2, "Ravi", "Puri", "Milk", 60], [3, "Asha", "Cuttack", "Honey", 350], [4, "Asha", "Cuttack", "Milk", 60]];
  function normal(split, action) {
    if (!split) {
      const rows = ORDERS.map(r => [...r]);
      if (action === "move") { rows[0][2] = "Puri"; return { rows, touched: [[0, 2]], wrong: [[2, 2], [3, 2]] }; }
      if (action === "delete") return { rows: rows.filter(r => r[0] !== 3), lost: "Honey" };
      if (action === "add") return { rows, impossible: true };
      return { rows };
    }
    const customers = [["Asha", "Cuttack"], ["Ravi", "Puri"]], products = [["Tea", 90], ["Milk", 60], ["Honey", 350]]; let orders = ORDERS.map(r => [r[0], r[1], r[3]]), touched = [];
    if (action === "move") { customers[0][1] = "Puri"; touched = [["customers", 0, 1]]; }
    if (action === "delete") orders = orders.filter(r => r[0] !== 3);
    if (action === "add") { products.push(["Coffee", 120]); touched = [["products", 3, 0], ["products", 3, 1]]; }
    return { customers, products, orders, touched };
  }

  // ---------- five kinds of stores ----------
  const STORES = {
    sql: { name: "Relational", example: "PostgreSQL, MySQL", shape: "customers(id, name, city)\norders(id, customer_id, day)\nitems(order_id, product, price)" },
    doc: { name: "Document", example: "MongoDB", shape: "orders/77 = {\n  customer: { id: 1, name: \"Asha\" },\n  day: \"2026-12-24\",\n  items: [{ product: \"Tea\", price: 90 }]\n}" },
    kv: { name: "Key-value", example: "Redis, DynamoDB", shape: "\"cart:1\"    -> [Tea, Milk]\n\"session:a\" -> user 1\n\"price:tea\" -> 90" },
    wide: { name: "Wide column", example: "Cassandra", shape: "key: customer 1\n  2026-12-24  Tea    90\n  2026-12-20  Milk   60\n  2026-12-03  Honey 350" },
    graph: { name: "Graph", example: "Neo4j", shape: "(Asha) -knows-> (Ravi)\n(Ravi) -knows-> (Meera)\n(Asha) -bought-> (Tea)" },
  };
  const ASK = {
    one: { q: "Show order 77 with its items", sql: [2, "Two or three tables are joined by their ids. With indexes, this is fast."], doc: [3, "Everything is in one document. One read, no join."], kv: [2, "Fast, if you store the whole order as one value under its id. The store itself does not know what is inside."], wide: [1, "Works only if the order id is part of the key. This table is sorted by customer, so you need a second one."], graph: [1, "Possible, but nothing here needs a graph."] },
    list: { q: "The latest 20 orders of Asha", sql: [3, "An index on (customer_id, day) gives exactly these rows."], doc: [2, "An index on the customer id inside the document. Good."], kv: [1, "You would have to keep a list for each customer yourself, and update it with each order."], wide: [3, "Made for this: the rows of one customer are together and sorted by day, also with billions of rows."], graph: [1, "Possible, but not better than a table."] },
    sum: { q: "Income per city in December", sql: [3, "One query with JOIN and GROUP BY. New questions need no new design."], doc: [2, "Possible with an aggregation, as long as the city is in the document."], kv: [0, "Not possible without reading everything in your own program."], wide: [0, "It would touch all partitions. You need a separate table or an analytics system."], graph: [1, "Not its strength."] },
    friends: { q: "Friends of friends who bought tea", sql: [1, "One join for each step. Two steps are fine. Six steps get slow and hard to read."], doc: [0, "Documents do not point to each other well. Many reads one after the other."], kv: [0, "Many reads one after the other in your own program."], wide: [0, "No joins at all."], graph: [3, "Made for this: it follows the lines from person to person."] },
    pay: { q: "Take money from A and give it to B", sql: [3, "A transaction: both or nothing. This is what relational databases are best at."], doc: [2, "MongoDB has transactions over several documents. They cost more than a change of one document."], kv: [1, "It depends on the product. DynamoDB has transactions, Redis can run a small script in one step."], wide: [0, "No general transactions over several partitions in the usual design."], graph: [2, "Neo4j has transactions, but nobody chooses it for payments."] },
  };
  return { SCHEMA, DATA, HIDDEN, TASKS, program, judge, LEAVES, INNER, ROOT, find, pages, CASES, transactions, normal, STORES, ASK };
})();
if (typeof module !== "undefined") module.exports = DbModels;

if (typeof window !== "undefined") (() => {
  const M = DbModels, { frame, player, esc } = Visuals.kit;
  const chips = (attr, list, v) => list.map(([k, t]) => `<button data-${attr}="${k}" aria-pressed="${k === String(v)}">${t}</button>`).join("");
  const table = (head, rows, mark = () => "") => `<div class="tablewrap"><table class="dbt"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r, i) => `<tr>${r.map((v, j) => `<td class="${mark(i, j)}">${v === null ? "<i>NULL</i>" : esc(v)}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${head.length || 1}"><i>no rows</i></td></tr>`}</tbody></table></div>`;

  // ---------- SQL desk ----------
  const KEY = "pga-sql"; let memo = {}; const load = () => { try { memo = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {} memo.done = memo.done || {}; memo.text = memo.text || {}; }, keep = () => { try { localStorage.setItem(KEY, JSON.stringify(memo)); } catch (e) {} };
  const wanted = {};
  async function ask(query, say) { const r = await Lab.python(M.program(query), say); if (r.error) throw new Error(r.error); return JSON.parse(r.out); }
  Visuals.add("sqldesk", { title: "SQL desk: 13 interview tasks", lesson: "db-sql", make(el) {
    load(); const box = frame(el, "sqldesk", this.title, "Write a query and press Run. It is checked with these tables, and with a second set of data that you cannot see."), T = M.TASKS;
    let at = Math.max(0, T.findIndex(t => !memo.done[t.id])), busy = false;
    box.innerHTML = `<div class="sqlnav" role="group" aria-label="Tasks"></div><h4 class="sqlt"></h4><p class="sqlq"></p><details class="sqltabs"><summary>Look at the tables</summary><div></div></details>
      <label class="sqll">Your query<textarea spellcheck="false" autocapitalize="off" autocomplete="off" rows="7"></textarea></label>
      <div class="vzp"><button class="main" data-run>Run</button><button data-hint>Hint</button><button data-solution>Solution</button><button data-next>Next task</button></div><p class="vzmsg sqlm" aria-live="polite"></p><div class="sqlout"></div>`;
    const $ = s => box.querySelector(s), ta = $("textarea");
    const nav = () => { $(".sqlnav").innerHTML = T.map((t, i) => `<button data-t="${i}" aria-pressed="${i === at}" aria-label="Task ${i + 1}: ${esc(t.title)}${memo.done[t.id] ? ", solved" : ""}" class="${memo.done[t.id] ? "ok" : ""}">${memo.done[t.id] ? "✓ " : ""}${i + 1}</button>`).join(""); };
    function show(i) {
      at = i; const t = T[i]; nav(); $(".sqlt").textContent = `${i + 1}. ${t.title} (${t.level.toLowerCase()})`; $(".sqlq").innerHTML = t.text; ta.value = memo.text[t.id] || "SELECT "; $(".sqlout").innerHTML = "";
      $(".sqlm").innerHTML = `${Object.keys(memo.done).length} of ${T.length} solved. The first run takes a moment, because Python and SQLite are loaded into your browser.`;
    }
    async function run() {
      if (busy) return; busy = true; $("[data-run]").disabled = true; const t = T[at], q = ta.value, say = s => { $(".sqlm").textContent = s; }; say("Running...");
      try {
        const got = await ask(q, say); if (!wanted[t.id]) wanted[t.id] = await ask(t.sql, say);
        if (T[at] === t) {
          const j = M.judge(got, wanted[t.id], t.ordered); if (j.ok) { memo.done[t.id] = 1; keep(); nav(); }
          $(".sqlm").innerHTML = j.ok ? `<b class="good">${j.text}</b>` : j.error ? `<b class="red">SQL error:</b> ${esc(j.text)}` : `<b class="red">Not yet.</b> ${esc(j.text)}`;
          $(".sqlout").innerHTML = got[0].error ? "" : `<p class="wft">Your answer:</p>${table(got[0].columns, got[0].rows)}`;
        }
      } catch (e) { $(".sqlm").innerHTML = `<b class="red">This did not work.</b> ${esc(e.message)}. Check your connection and try again.`; }
      busy = false; $("[data-run]").disabled = false;
    }
    ta.oninput = () => { memo.text[T[at].id] = ta.value; keep(); };
    ta.onkeydown = e => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); run(); } };
    $("[data-run]").onclick = run; $("[data-hint]").onclick = () => { $(".sqlm").innerHTML = `<b>Hint.</b> ${T[at].hint}`; };
    $("[data-solution]").onclick = () => { $(".sqlm").innerHTML = "One good way. Yours may look different and still be right."; $(".sqlout").innerHTML = `<pre class="sqls"><code>${esc(T[at].sql)}</code></pre>`; };
    $("[data-next]").onclick = () => { show((at + 1) % T.length); };
    $(".sqlnav").onclick = e => { const b = e.target.closest("[data-t]"); if (b) { show(+b.dataset.t); box.querySelector(`[data-t="${at}"]`).focus(); } };
    // the tables, read from the same text that creates them
    const cols = Object.fromEntries([...M.SCHEMA.matchAll(/CREATE TABLE (\w+) \((.+)\);/g)].map(m => [m[1], m[2].split(", ").map(c => c.split(" ")[0])]));
    $(".sqltabs div").innerHTML = [...M.DATA.matchAll(/INSERT INTO (\w+) VALUES (.+);/g)].map(m => `<b>${m[1]}</b>${table(cols[m[1]], [...m[2].matchAll(/\(([^)]*)\)/g)].map(r => r[1].split(",").map(v => v === "NULL" ? null : v.replace(/'/g, ""))))}`).join("");
    show(at);
  } });

  // ---------- B-tree ----------
  Visuals.add("btree", { title: "How an index finds a row", lesson: "db-index", make(el) {
    const box = frame(el, "btree", this.title, "Choose a question and follow the way through the tree. Then make the table larger."), Q = { one: ["id = 42", 42, 42], range: ["id between 33 and 45", 33, 45], many: ["40% of all rows", null] }; let kind = "one", n = 6, R;
    box.innerHTML = `<div class="vzc vztop">${chips("q", Object.entries(Q).map(([k, v]) => [k, v[0]]), kind)}</div><div class="labv"></div><p class="vzmsg" aria-live="polite"></p><div class="vzp"></div><div class="kpi" aria-live="polite"></div><p class="wft"></p><div class="vzc"><label>Rows in a real table: <output></output><input type="range" min="2" max="9" value="${n}"></label></div><p class="vznote">Assumed: 100 rows fit into one page of the table, and 300 entries into one page of the index. The number of pages is what a database tries to keep small.</p>`;
    const $ = s => box.querySelector(s), node = (x, y, w, keys, cls, hits = []) => `<g class="bn ${cls}"><rect x="${x}" y="${y}" width="${w}" height="26" rx="5"/>${keys.map((k, i) => `<text x="${x + w * (i + .5) / keys.length}" y="${y + 17}" class="${hits.includes(k) ? "hitk" : ""}">${k}</text>`).join("")}</g>`;
    function show(i) {
      const seen = R ? R.steps.slice(0, i + 1) : [], last = seen[seen.length - 1], on = (at, k) => { const s = seen.find(q => q.at === at && (at === "root" || q.i === k)); return !s ? "" : s === last ? "now" : "past"; }; let h = "";
      const ix = [72, 180, 288], lx = k => 22 + k * 39.5;
      ix.forEach((x, k) => { h += `<path class="bl ${on("inner", k) ? "past" : ""}" d="M180 38L${x} 66"/>`; for (let j = 0; j < 3; j++) h += `<path class="bl ${on("leaf", k * 3 + j) && seen.some(q => q.at === "inner" && q.i === k && q.go === j) ? "past" : ""}" d="M${x} 92L${lx(k * 3 + j)} 122"/>`; });
      for (let k = 0; k < 8; k++) h += `<path class="bl side ${on("leaf", k) && on("leaf", k + 1) ? "past" : ""}" d="M${lx(k) + 16} 149h7"/>`;
      h += node(150, 12, 60, M.ROOT, on("root")) + ix.map((x, k) => node(x - 28, 66, 56, M.INNER[k], on("inner", k))).join("") + M.LEAVES.map((l, k) => { const s = seen.find(q => q.at === "leaf" && q.i === k), hits = s ? s.hits : []; return `<g class="bn ${on("leaf", k)}"><rect x="${lx(k) - 16}" y="122" width="32" height="54" rx="5"/>${l.map((v, j) => `<text x="${lx(k)}" y="${137 + j * 16}" class="${hits.includes(v) ? "hitk" : ""}">${v}</text>`).join("")}</g>`; }).join("");
      $(".labv").innerHTML = `<svg viewBox="0 0 360 184" role="img" aria-label="A tree with a root, three inner pages and nine leaf pages">${h}</svg>`;
      const what = Q[kind]; $(".vzmsg").innerHTML = !R ? "40% of all rows are spread over the whole table. For each entry in the index, the database would have to visit another place in the table. Reading the table from start to end is cheaper, so the database <b>ignores the index</b>. That is correct." :
        last.at === "root" ? `Start at the root. ${what[1]} ${last.go === 0 ? `is smaller than ${last.keys[0]}` : last.go === 1 ? `is between ${last.keys[0]} and ${last.keys[1]}` : `is at least ${last.keys[1]}`}, so go to the ${["left", "middle", "right"][last.go]} page. The other two thirds are out.` :
        last.at === "inner" ? `Again: compare with ${last.keys[0]} and ${last.keys[1]}, and go to the ${["left", "middle", "right"][last.go]} page.` :
        kind === "one" ? "Found in the leaf. The entry says where the row is in the table. One more page, and we have it." : `${seen.filter(q => q.at === "leaf").length === 1 ? "The first match is found." : "The leaves are linked, so just walk to the right."} Found so far: ${seen.flatMap(q => q.hits || []).join(", ")}. ${i === R.steps.length - 1 ? "The next key would be too large: finished." : ""}`;
    }
    const pl = player($(".vzp"), () => R ? R.steps.length : 1, show);
    function redo() {
      R = Q[kind][1] === null ? null : M.find(Q[kind][1], Q[kind][2]); pl.stop(); pl.go(0, false); $(".vzp").hidden = !R;
      const rows = 10 ** n, P = M.pages(rows, kind), f = x => x.toLocaleString("en"); $("output").textContent = f(rows);
      $(".kpi").innerHTML = `<div class="${P.scan > P.index ? "bad" : ""}"><b>${f(P.scan)}</b><span>pages: read all</span></div><div class="${P.index > P.scan ? "bad" : ""}"><b>${f(P.index)}</b><span>pages: with index</span></div><div><b>${P.levels}</b><span>level${P.levels > 1 ? "s" : ""} in the tree</span></div>`;
      $(".wft").innerHTML = kind === "one" ? (P.scan > P.index ? `With the index, ${f(Math.round(P.scan / P.index))} times fewer pages.` : "The table is so small that an index brings nothing.") : kind === "range" ? "Here, 100 rows fit the question, each on another page of the table." : "The more rows a question returns, the less an index helps.";
    }
    box.addEventListener("click", e => { const b = e.target.closest("[data-q]"); if (b) { kind = b.dataset.q; box.querySelectorAll("[data-q]").forEach(x => x.setAttribute("aria-pressed", x === b)); redo(); } }); $("input").oninput = e => { n = +e.target.value; const keepAt = pl.at(); redo(); pl.go(keepAt, false); }; redo();
  } });

  // ---------- transactions ----------
  const LEVELS = { rc: "Read committed", rr: "Repeatable read", ser: "Serializable" };
  const SAY = { read: "read x", minus: "write x = note − 1", set: "write x = 9", count: "count doctors on call", commit: "COMMIT" };
  Visuals.add("isolation", { title: "Two transactions at the same time", lesson: "db-transactions", make(el) {
    const box = frame(el, "isolation", this.title, "You decide who may do the next step. Try to cause a mistake. Then choose a stricter level and try again."); let name = "lost", level = "rc", seq = [];
    const story = { twice: "x is 5. A reads it twice. B changes it to 9 in between.", lost: "5 tickets are left. Both sell one. In the end, there should be 3.", skew: "Rule: at least one doctor must be on call. Each looks how many are on call. If there are two, she or he goes home." };
    function verdict(S) {
      const [a, b] = S.tx, stop = S.tx.findIndex(t => t.state === "aborted");
      if (S.tx.some(t => t.waits)) return `${"AB"[S.tx.findIndex(t => t.waits)]} has to <b>wait</b>. The other transaction has changed this row and is not finished yet.`;
      if (stop >= 0) return `<b>${"AB"[stop]} was stopped by the database</b>: ${S.tx[stop].why === "row" ? "the row was changed after its snapshot." : "each of the two read what the other one changed, so no order gives this result."} Nothing of it was saved. The program has to <b>start this transaction again</b>.${S.over ? " No wrong data." : ""}`;
      if (name === "twice" && a.seen.length === 2) return a.seen[0] !== a.seen[1] ? `<span class="red"><b>A read ${a.seen[0]} and then ${a.seen[1]}.</b></span> The same question, two answers in one transaction. This is a <b>non-repeatable read</b>.` : S.db.x === 9 ? `A read ${a.seen[0]} both times. ${level === "rc" ? "The change came before or after both reads." : "It works with a <b>snapshot</b>, a picture of the data from its first read."}` : "Two times the same answer. Now let B commit <b>between</b> the two reads.";
      if (S.over && name === "lost") return S.db.x === 3 ? "3 tickets left. Correct. Start again, and let both read before one writes." : `<span class="red"><b>${S.db.x} tickets left, but two were sold.</b></span> B did not see what A wrote, or the other way round. This is a <b>lost update</b>.`;
      if (S.over && name === "skew") return S.db.asha + S.db.ravi === 0 ? `<span class="red"><b>Nobody is on call.</b></span> Each changed a <b>different</b> row, so there was no conflict to see. This is <b>write skew</b>.` : "One doctor is still on call. The rule holds. Start again, and let both count before one goes.";
      return seq.length ? "Go on. Choose who may do the next step." : story[name];
    }
    function draw() {
      const S = M.transactions(name, level, seq), P = M.CASES[name].programs;
      box.innerHTML = `<div class="vzc vztop">${chips("case", Object.entries(M.CASES).map(([k, c]) => [k, c.title]), name)}</div><div class="duel">${P.map((p, i) => { const t = S.tx[i], end = t.state !== "open"; return `<div class="th ${t.waits || t.state === "aborted" ? "blocked" : ""}"><b>Transaction ${"AB"[i]}</b><ol>${p.map(([op, k], j) => `<li class="${j < t.pc ? "past" : j === t.pc && !end ? "now" : ""}">${op === "off" ? `if 2: ${k === "asha" ? "Asha" : "Ravi"} goes home` : SAY[op]}</li>`).join("")}</ol><p class="reg">${i === 1 && name === "twice" ? "Writes only" : `Note: <code>${t.note === null ? "empty" : t.seen.join(", then ")}</code>`}</p><button class="main" data-s="${i}" ${end ? "disabled" : ""}>${t.state === "aborted" ? "Rolled back" : end ? "Finished" : t.waits ? "Try again" : `Next step of ${"AB"[i]}`}</button></div>`; }).join("")}</div>
        <div class="heap"><span>Saved in the database</span><code>${name === "skew" ? `Asha: ${S.db.asha ? "on call" : "home"}, Ravi: ${S.db.ravi ? "on call" : "home"}` : `x = ${S.db.x}`}</code></div><p class="vzmsg" aria-live="polite">${verdict(S)}</p><div class="vzc"><span>Isolation level:</span>${chips("level", Object.entries(LEVELS), level)}</div><div class="vzc"><button data-undo ${seq.length ? "" : "disabled"}>One step back</button><button data-reset>Start again</button></div>`;
    }
    box.onclick = e => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset; let f = "[data-reset]"; if (d.s) { seq.push(+d.s); f = `[data-s="${d.s}"]`; } else if (d.case) { name = d.case; seq = []; f = `[data-case="${name}"]`; } else if (d.level) { level = d.level; seq = []; f = `[data-level="${level}"]`; } else if ("undo" in d) { seq.pop(); f = "[data-undo]"; } else seq = []; draw(); let n = box.querySelector(f); if (n.disabled) n = box.querySelector("[data-s]:not(:disabled)") || box.querySelector("[data-reset]"); n.focus(); };
    draw();
  } });

  // ---------- normal forms ----------
  Visuals.add("normal", { title: "One big table, or three?", lesson: "db-modelling", make(el) {
    const box = frame(el, "normal", this.title, "Try the three changes with one table. Then split it and try again."), DO = { none: "Nothing", move: "Asha moves to Puri", delete: "Delete order 3", add: "Add coffee for 120" }; let split = false, act = "none";
    const TEXT = [{ none: "Every order repeats the city of the customer and the price of the product.", move: `<span class="red"><b>Asha now lives in two cities.</b></span> The program changed one row and forgot two. This is an <b>update anomaly</b>.`, delete: `<span class="red"><b>The price of honey is gone.</b></span> We wanted to delete an order, and lost a fact about a product. This is a <b>delete anomaly</b>.`, add: `<span class="red"><b>Not possible.</b></span> Coffee has no order yet, so there is no row for it. This is an <b>insert anomaly</b>.` },
      { none: "Each fact is stored once. The orders point to customers and products.", move: "One change in one place. All orders of Asha see the new city.", delete: "The order is gone, and honey still costs 350.", add: "A new row in products. No order is needed." }];
    function draw() {
      const N = M.normal(split, act), hit = (l, ...k) => (l || []).some(x => x.join() === k.join());
      box.innerHTML = `<div class="vzc vztop">${chips("split", [["false", "One table"], ["true", "Three tables"]], split)}</div>${split ? `<div class="dbs">${["orders", "customers", "products"].map(t => `<div><b>${t}</b>${table({ orders: ["id", "customer", "product"], customers: ["name", "city"], products: ["name", "price"] }[t], N[t], (i, j) => hit(N.touched, t, i, j) ? "new" : "")}</div>`).join("")}</div>` : `<b>orders</b>${table(["id", "customer", "city", "product", "price"], N.rows, (i, j) => hit(N.touched, i, j) ? "new" : hit(N.wrong, i, j) ? "bad" : "")}`}
        <p class="vzmsg" aria-live="polite">${TEXT[+split][act]}</p><div class="vzc"><span>Change:</span>${chips("act", Object.entries(DO), act)}</div>`;
    }
    box.onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.act) act = b.dataset.act; else split = b.dataset.split === "true"; const f = b.dataset.act ? `[data-act="${act}"]` : `[data-split="${split}"]`; draw(); box.querySelector(f).focus(); }; draw();
  } });

  // ---------- kinds of stores ----------
  Visuals.add("stores", { title: "Which store fits which question?", lesson: "db-nosql", make(el) {
    const box = frame(el, "stores", this.title, "Choose a question. The bars show how well each kind of store fits. Then press a store to see why."), WORD = ["does not fit", "possible", "good", "made for it"]; let q = "one", s = "sql";
    function draw() {
      const A = M.ASK[q];
      box.innerHTML = `<div class="vzc vztop">${chips("q", Object.entries(M.ASK).map(([k, v]) => [k, v.q]), q)}</div><div class="fit">${Object.entries(M.STORES).map(([k, v]) => `<button data-st="${k}" aria-pressed="${k === s}"><b>${v.name}</b><i><u class="f${A[k][0]}" style="width:${8 + A[k][0] * 30.6}%"></u></i><span>${WORD[A[k][0]]}</span></button>`).join("")}</div>
        <div class="card" aria-live="polite"><h4>${M.STORES[s].name}: ${WORD[A[s][0]]}</h4><p>${A[s][1]}</p><pre class="sqls"><code>${esc(M.STORES[s].shape)}</code></pre><p class="wft">For example ${M.STORES[s].example}</p></div>`;
    }
    box.onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.q) q = b.dataset.q; else s = b.dataset.st; const f = b.dataset.q ? `[data-q="${q}"]` : `[data-st="${s}"]`; draw(); box.querySelector(f).focus(); }; draw();
  } });
})();
