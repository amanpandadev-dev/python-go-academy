// start.js: the "Start here" page. Three routes through the lessons, with hours, a finish date and what can wait.
// The hours come from content/toc.json, so they stay right when lessons are added. Pure functions are tested by tools/test_visuals.js.
const Start = (() => {
  // now: the lessons to do first (true = the whole part). skilled: the shorter list for people who can already program.
  const ROUTES = {
    ai: { track: "python", problems: true, tag: "Applied AI engineer", name: "I want to build with AI", box: "I can already program", text: "Python from zero, then data, machine learning, LLM apps, agents, and the MLOps that keeps them running.",
      steps: [
        { part: "foundations", name: "Write small programs", why: "The base for everything else. The last two lessons, the command line and Git, you will use every working day.", now: true, skilled: ["functions", "scope-closures", "errors", "command-line", "git"] },
        { part: "data-structures", name: "Lists, dictionaries and friends", why: "You need the everyday ones now. Trees, heaps and graphs are for coding interviews.", now: ["strings", "lists-slices", "tuples-structs", "dicts-maps", "sets", "stacks-queues"], skilled: ["lists-slices", "dicts-maps"] },
        { part: "oop", name: "Classes", why: "Every library in this course is made of classes, so you must be able to read them.", now: ["classes", "constructors", "inheritance-composition"], skilled: ["classes"] },
        { part: "advanced", name: "Python the way teams write it", why: "Tests, packages and async code are what separates a script from a program that other people can use.", now: ["decorators", "iterators-generators", "context-managers", "async-await", "modules-packages", "testing", "files-io"] },
        { part: "data", name: "Data, SQL and a little maths", why: "Most of the work on an AI product is work on its data.", now: true },
        { part: "ml", name: "Machine learning", why: "Learn how a model is trained and, above all, how to measure it honestly.", now: ["ml-first-model", "linear-models", "ml-metrics", "trees-ensembles", "ml-pipelines"] },
        { part: "deep-learning", name: "How language models work inside", why: "Two lessons are enough to understand what a transformer does. The rest is for people who train networks.", now: ["neural-networks", "transformers"] },
        { part: "services", name: "An API around your model", why: "Nobody can use a notebook. A service can be used by everybody.", now: true },
        { part: "llm", name: "LLM calls that you can rely on", why: "Prompts, structured answers, tools and cost: the daily work of the job.", now: true },
        { part: "rag", name: "Search and RAG", why: "How an answer comes from your documents and not from the model's memory.", now: true },
        { part: "agents", name: "Agents with LangChain and LangGraph", why: "Programs in which the model decides the next step, with limits that you set.", now: true },
        { part: "llm-quality", name: "Evaluation and safety", why: "A demo is quick to build. Knowing if it works, for real people and after every change, is the harder half.", now: true },
        { part: "mlops", name: "MLOps and cloud", why: "Pipelines, Docker, CI/CD, monitoring, and a real release to Azure with a cost limit.", now: ["mlops-pipeline", "mlflow", "docker-ai", "cicd-ai", "monitoring-drift", "azure-deploy"] },
        { part: "projects", name: "Two projects to show", why: "Finish two and put them on GitHub. Two finished projects say more than four half-finished ones.", now: ["project-rag", "project-ml-service"] },
        { part: "patterns", name: "Coding rounds", why: "Start this beside the AI lessons, a little every day, and solve two problems from the problem set after each lesson.", now: ["pattern-map", "two-pointers", "sliding-window", "hashing", "binary-search-patterns", "tree-patterns", "graph-traversal"], more: ["algorithms:big-o", "algorithms:recursion", "algorithms:searching", "algorithms:sorting", "data-structures:trees", "data-structures:graphs"] },
        { part: "ai-design", name: "Design rounds", why: "How to talk through a whole AI system in 45 minutes.", now: true },
        { part: "fine-tuning", name: "Fine-tuning", why: "First learn when it is the wrong tool. Train a model yourself only if a job asks for it.", now: ["ft-decide"] },
      ],
      ready: ["You can explain each line of your two projects, and both have tests and a README.", "You can show a table with the score of your project before and after a change.", "One of them runs at an address that you can open in the interview.", "You solve most easy problems from the problem set in 25 minutes."] },
    backend: { track: "go", tag: "Backend engineer", name: "I want to build backends", box: "I can already program", text: "Go from zero, then one order system: API, PostgreSQL, Redis, pub/sub, Docker, Kubernetes and Terraform.",
      steps: [
        { part: "foundations", name: "Write small programs", why: "The base for everything else. The last two lessons, the command line and Git, you will use every working day.", now: true, skilled: ["getting-started", "variables", "data-types", "loops", "functions", "errors"] },
        { part: "data-structures", name: "Slices, maps and structs", why: "Slices surprise everybody once. Better here than at work.", now: true },
        { part: "oop", name: "Types and interfaces", why: "Small interfaces are the heart of Go. If you come from another language, this is the part to read slowly.", now: ["classes", "constructors", "encapsulation", "inheritance-composition", "polymorphism"] },
        { part: "advanced", name: "Goroutines, channels and tests", why: "The feature that Go is best known for, and the one that needs the most care.", now: true },
        { part: "go-apis", name: "An API with login", why: "The first piece of the order system that grows through the rest of the course.", now: true },
        { part: "go-data", name: "PostgreSQL and Redis", why: "Transactions decide if your shop sells the last item once or twice.", now: true },
        { part: "go-prod", name: "Ready for real traffic", why: "Workers, a clean shutdown, logs and metrics.", now: true },
        { part: "go-pubsub", name: "Events and pub/sub", why: "How services talk to each other without waiting for each other.", now: true },
        { part: "go-kubernetes", name: "Docker and Kubernetes", why: "Package the service, run it, and update it without a break.", now: ["go-docker", "k8s-first", "k8s-config"] },
        { part: "go-terraform", name: "Terraform", why: "The cloud described in files that a colleague can review.", now: ["tf-first", "tf-language", "tf-pubsub"] },
        { part: "go-system", name: "The whole system", why: "Put the pieces together. This is the project that you show to people.", now: true },
      ],
      ready: ["The order system runs on your computer with one command, and the README says which one.", "You can explain what happens when the same event arrives twice.", "You can stop a container in the middle of an order, and no order is lost.", "Your tests run on GitHub at every push."] },
    interview: { track: "interview", problems: true, tag: "Crack the interview", name: "I have interviews soon", box: "I already work as a developer", text: "Networks, operating systems, databases and system design, each with a sentence to say aloud and a task against the clock.",
      steps: [
        { part: "iv-start", name: "See what you will be asked", why: "Which rounds there are, and where your own gaps are.", now: true },
        { part: "iv-db", name: "Databases", why: "You may have to write SQL while somebody watches, and that takes the most practice. So it comes first." },
        { part: "iv-net", name: "Computer networks", why: "The journey of a web address is one question that touches everything." },
        { part: "iv-os", name: "Operating systems", why: "Processes, memory and locks, with pictures in which you can cause the problem yourself." },
        { part: "iv-sd", name: "System design", why: "A method for 45 minutes, and the building blocks that you combine." },
        { part: "iv-design", name: "Design rounds for AI jobs", why: "Two complete designs. Skip them if the job has nothing to do with AI." },
      ],
      ready: ["You can do each timed task and reach three quarters of the points.", "You can say the short answer of each lesson aloud, without reading it.", "You have done three mock interviews with the question bank.", "You solve most easy problems from the problem set in 25 minutes, and some medium ones."] },
  };
  // Where a word from a job advert is taught.
  const TOPICS = [
    ["Working tools", ["Command line|py-command-line", "Git|py-git", "Testing|py-testing", "SQL|iv-db-sql", "FastAPI|py-fastapi"]],
    ["AI", ["LLM calls|py-llm-api-calls", "Prompts|py-prompting", "RAG|py-rag-pipeline", "Vector databases|py-vector-databases", "LangChain|py-langchain", "LangGraph|py-langgraph", "MCP|py-multi-agent-mcp", "Evaluation|py-llm-evaluation", "Testing agents|py-agent-testing", "Langfuse and Opik|py-llm-observability", "Fine-tuning and LoRA|py-ft-lora"]],
    ["MLOps and cloud", ["MLOps in one picture|py-mlops-pipeline", "MLflow|py-mlflow", "Docker|py-docker-ai", "Kubernetes|py-kubernetes-ai", "CI/CD|py-cicd-ai", "Monitoring and drift|py-monitoring-drift", "Azure|py-azure-deploy", "Databricks|py-databricks", "Terraform|go-tf-first"]],
    ["Backend", ["REST APIs|go-go-http-api", "PostgreSQL|go-go-postgres", "Redis|go-go-redis", "Goroutines|go-goroutines-channels", "Pub/sub|go-pubsub-ideas"]],
    ["Interviews", ["Networks|iv-url-journey", "Operating systems|iv-os-processes", "System design|iv-sd-method", "Transactions|iv-db-transactions", "Dynamic programming|py-dynamic-programming", "Big O|py-big-o"]],
  ];

  // How long things take, with practice: every lesson once more for its exercises, ten hours to build a project, 25 minutes for a coding problem.
  const PROJECT = 600, PROBLEM = 25, PROBLEMS = 40;
  const work = (part, l) => part === "projects" || l.id === "go-capstone" ? l.mins + PROJECT : l.mins * 2;

  // The steps of a route: which lessons now, which can wait, and the minutes that are left.
  function plan(key, parts, opt, finished) {
    const R = ROUTES[key], steps = [];
    for (const s of R.steps) {
      const p = parts.find(x => x.id === s.part); if (!p) continue;
      const extra = (s.more || []).map(x => { const [a, b] = x.split(":"); return parts.find(y => y.id === a)?.lessons.find(l => l.id === b); }).filter(Boolean);
      const pick = (opt.works && s.skilled) || s.now;
      const wanted = l => pick === true || (pick ? pick.includes(l.id) : l.for === "both" || l.for === (opt.works ? "switch" : "first"));
      const now = [...extra, ...p.lessons.filter(wanted)], wait = p.lessons.filter(l => !now.includes(l) && !R.steps.some(o => (o.more || []).includes(`${s.part}:${l.id}`)));
      if (!now.length) continue;
      const sum = (a, f) => a.reduce((n, l) => n + f(l), 0), todo = now.filter(l => !finished(R.track, l.id));
      steps.push({ ...s, now, wait, mins: sum(now, l => work(s.part, l)), left: sum(todo, l => work(s.part, l)), read: sum(todo, l => l.mins) });
    }
    const all = steps.flatMap(s => s.now), sum = k => steps.reduce((n, s) => n + s[k], 0), problems = R.problems ? Math.max(0, PROBLEMS - (opt.solved || 0)) : 0;
    return { steps, mins: sum("mins") + (R.problems ? PROBLEMS * PROBLEM : 0), left: sum("left") + problems * PROBLEM, read: sum("read"), problems, next: all.find(l => !finished(R.track, l.id)), count: all.length };
  }
  const weeks = (mins, perWeek) => Math.ceil(mins / 60 / perWeek);
  const hours = m => m < 60 ? `${m} minutes` : m > 600 ? `${Math.round(m / 60)} hours` : `${Math.round(m / 30) / 2} hours`.replace(/^1 hours/, "1 hour");

  let info = null, opt = { route: "", works: false, week: 6 };
  try { opt = { ...opt, ...JSON.parse(localStorage.getItem("pga-start") || "{}") }; } catch (e) {}
  if (!ROUTES[opt.route]) opt.route = "";
  opt.week = Math.min(25, Math.max(2, +opt.week || 6));
  const save = () => { try { localStorage.setItem("pga-start", JSON.stringify(opt)); } catch (e) {} };

  function setup(i) {
    info = i;
    const $ = id => document.getElementById(id);
    $("sh-routes").addEventListener("change", e => { opt.route = e.target.value; save(); draw(); });
    $("sh-works").addEventListener("change", e => { opt.works = e.target.checked; save(); draw(); });
    $("sh-week").addEventListener("input", e => { opt.week = +e.target.value; save(); sums(); });
    $("sh-steps").addEventListener("click", e => { const b = e.target.closest("[data-step]"); if (b) { const s = current().steps[+b.dataset.step]; Queue.addLessons(ROUTES[opt.route].track, s.now, "every lesson in this step"); } });
  }
  const current = () => plan(opt.route, info.parts(ROUTES[opt.route].track), { ...opt, solved: info.solved() }, info.finished);
  function shown() {
    const $ = id => document.getElementById(id), esc = Viz.esc;
    $("sh-routes").innerHTML = Object.entries(ROUTES).map(([k, r]) => `<label class="sh-route"><input type="radio" name="sh-route" value="${k}"${opt.route === k ? " checked" : ""}><span class="ctag">${esc(r.name)}</span><b>${esc(r.tag)}</b><span>${esc(r.text)}</span></label>`).join("");
    $("sh-works").checked = opt.works; $("sh-week").value = opt.week;
    $("sh-topics").innerHTML = TOPICS.map(([h, list]) => `<div><h3>${esc(h)}</h3><p>${list.map(x => x.split("|")).filter(([, id]) => info.exists(id)).map(([n, id]) => `<a href="#${id}">${esc(n)}</a>`).join(" ")}</p></div>`).join("");
    draw();
  }
  function sums() {
    const $ = id => document.getElementById(id), p = current(), w = weeks(p.left, opt.week);
    $("sh-weekn").textContent = `${opt.week} hours a week`;
    const end = new Date(); end.setDate(end.getDate() + w * 7);
    $("sh-sum").innerHTML = p.left ? `<b>${w} week${w === 1 ? "" : "s"}</b> <span>${hours(p.read)} of lessons and ${hours(p.left - p.read)} of practice${p.problems ? `, with ${p.problems} coding problems` : ""}. If you start today, you finish around ${end.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.</span>` : `<b>Finished</b> <span>You have done all of this route. Now the list at the end of this page counts.</span>`;
  }
  function draw() {
    const $ = id => document.getElementById(id), esc = Viz.esc;
    $("sh-plan").hidden = !opt.route; $("sh-pick").hidden = !!opt.route;
    if (!opt.route) return;
    const R = ROUTES[opt.route], p = current(), most = Math.max(...p.steps.map(s => s.mins));
    const link = l => `<a href="${info.href(R.track, l.id)}"${info.finished(R.track, l.id) ? ' class="ok"' : ""}>${esc(info.title(R.track, l))}</a>`;
    sums(); $("sh-box").textContent = R.box;
    $("sh-next").textContent = !p.next ? p.problems ? "Solve coding problems" : "Look at the whole track" : p.left === p.mins ? `Begin: ${info.title(R.track, p.next)}` : `Continue: ${info.title(R.track, p.next)}`;
    $("sh-next").href = p.next ? info.href(R.track, p.next.id) : p.problems ? "#problems" : "#" + R.track;
    $("sh-steps").innerHTML = p.steps.map((s, i) => `<li${s.left ? "" : ' class="ok"'}><div class="sh-head"><h3>${esc(s.name)}</h3><span>${s.left ? hours(s.mins) : "finished"}</span></div>
      <i class="sh-len"><b style="width:${Math.round(s.mins / most * 100)}%"></b></i><p>${esc(s.why)}</p><p class="sh-links">${s.now.map(link).join(" ")}</p>
      ${s.wait.length ? `<details><summary>Can wait (${s.wait.length})</summary><p class="sh-links">${s.wait.map(link).join(" ")}</p></details>` : ""}
      ${s.left ? `<button class="linkbtn" data-step="${i}">Add this step to my queue</button>` : ""}</li>`).join("");
    $("sh-ready").innerHTML = R.ready.map(x => `<li>${esc(x)}</li>`).join("");
  }
  return { setup, shown, draw, plan, weeks, hours, ROUTES, TOPICS };
})();
if (typeof module !== "undefined") module.exports = Start;
