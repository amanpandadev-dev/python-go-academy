// pyrun.js: runs a student's Python with Pyodide, normally inside a Web Worker.
// A worker cannot see the page or its storage, so code that someone was told to paste cannot read a sign-in.
self.PyRun = (() => {
  const BASE = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
  let ready = null, py = null;
  async function start(tracer) {
    py = await loadPyodide({ indexURL: BASE });
    py.runPython(tracer);
  }
  async function run({ code, record, tracer }, say) {
    if (!py) { say("Downloading Python into your browser (about 10 MB, first time only)..."); await (ready || (ready = start(tracer))); }
    if (/^\s*(import|from)\s/m.test(code)) {
      say("Loading the libraries this code imports (the first time takes a moment)...");
      try { await py.loadPackagesFromImports(code); } catch (e) {} // a missing library then shows as a normal ImportError
    }
    say("Running...");
    if (/^\S.*\basyncio\.run\(|^asyncio\.run\(/m.test(code)) {
      if (record) throw new Error("ASYNC");
      return py.globals.get("run_async")(code);
    }
    return py.globals.get("trace_code")(code, record, record ? 1500 : 3000000);
  }
  return { BASE, run };
})();

if (typeof WorkerGlobalScope !== "undefined") {
  importScripts(PyRun.BASE + "pyodide.js");
  for (const name of ["BroadcastChannel", "indexedDB", "caches", "Worker", "SharedWorker"]) { // no other way back to the site's data
    delete self[name];
    try { Object.defineProperty(self, name, { value: undefined }); } catch (e) {}
    let p = Object.getPrototypeOf(self);
    while (p) { try { delete p[name]; } catch (e) {} p = Object.getPrototypeOf(p); }
  }
  onmessage = async e => {
    const id = e.data.id;
    try { postMessage({ id, result: await PyRun.run(e.data, status => postMessage({ id, status })) }); }
    catch (err) { postMessage({ id, error: String(err && err.message || err) }); }
  };
}
