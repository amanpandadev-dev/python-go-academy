# tracer.py: runs Python code with sys.settrace and records each line for the Code Lab debugger.
import sys, io, json, types, collections

PRIMS = (int, float, str, bool, type(None), complex)
SKIP_TYPES = (types.ModuleType, types.FunctionType, types.BuiltinFunctionType, type, types.MethodType)


class _StepLimit(Exception):
    pass


def trace_code(src, record=True, max_steps=800):
    """Run src and return JSON. record=True keeps a snapshot per line (for the debugger)."""
    counter = [0]
    steps = []
    out = []
    ids = {}

    class Out:
        def write(self, s):
            out.append(s)
            return len(s)

        def flush(self):
            pass

    def label(v):
        k = id(v)
        if k not in ids:
            ids[k] = len(ids) + 1
        return ids[k]

    def enc(v, heap, depth=0):
        if isinstance(v, PRIMS):
            if isinstance(v, float):
                return {"p": repr(round(v, 6)), "k": "float"}
            return {"p": repr(v), "k": type(v).__name__}
        if isinstance(v, types.FunctionType):
            return {"p": "function " + v.__name__ + "()", "k": "fn"}
        if isinstance(v, type):
            return {"p": "class " + v.__name__, "k": "fn"}
        if isinstance(v, (types.ModuleType, types.BuiltinFunctionType, types.MethodType)):
            return {"p": "<" + type(v).__name__ + ">", "k": "fn"}
        n = label(v)
        if n in heap or depth > 40:
            return {"r": n}
        heap[n] = None
        if isinstance(v, (list, tuple, collections.deque)):
            heap[n] = {"t": type(v).__name__, "v": [enc(x, heap, depth + 1) for x in list(v)[:40]]}
        elif isinstance(v, (set, frozenset)):
            items = sorted(v, key=repr)[:40]
            heap[n] = {"t": type(v).__name__, "v": [enc(x, heap, depth + 1) for x in items]}
        elif isinstance(v, dict):
            heap[n] = {"t": "dict", "v": [[enc(a, heap, depth + 1), enc(b, heap, depth + 1)] for a, b in list(v.items())[:40]]}
        elif hasattr(v, "__dict__"):
            heap[n] = {"t": "obj", "c": type(v).__name__,
                       "v": [[a, enc(b, heap, depth + 1)] for a, b in v.__dict__.items() if not a.startswith("__")]}
        else:
            heap[n] = {"t": "other", "c": type(v).__name__, "s": repr(v)[:60]}
        return {"r": n}

    def snapshot(frame, ev, ret=None):
        counter[0] += 1
        if counter[0] > max_steps:
            raise _StepLimit()
        if not record:
            return
        chain = []
        f = frame
        while f is not None:
            if f.f_code.co_filename == "<user>":
                chain.append(f)
            f = f.f_back
        chain.reverse()
        heap = {}
        frames = []
        for f in chain:
            name = "Global frame" if f.f_code.co_name == "<module>" else f.f_code.co_name + "()"
            vs = []
            for k, v in f.f_locals.items():
                if k.startswith("__") or isinstance(v, types.ModuleType) or v is no_input:
                    continue
                vs.append([k, enc(v, heap)])
            frames.append({"n": name, "v": vs})
        if ev == "return" and frames:
            frames[-1]["ret"] = enc(ret, heap)
        steps.append({"ln": frame.f_lineno, "ev": ev, "fr": frames, "h": heap, "o": "".join(out)})

    def tracer(frame, event, arg):
        if frame.f_code.co_filename != "<user>":
            return None
        if event in ("line", "return"):
            snapshot(frame, event, arg)
        return tracer

    def no_input(prompt=""):
        out.append(str(prompt))
        out.append("\n")
        return ""

    error = None
    old = sys.stdout
    try:
        code = compile(src, "<user>", "exec")
    except SyntaxError as e:
        return json.dumps({"steps": [], "error": "SyntaxError on line %s: %s" % (e.lineno, e.msg), "eln": e.lineno})
    g = {"__name__": "__main__", "input": no_input}
    sys.stdout = Out()
    sys.settrace(tracer)
    try:
        exec(code, g)
    except _StepLimit:
        error = "Stopped after %d steps. Is there a loop that never ends?" % max_steps
    except Exception as e:
        tb = e.__traceback__
        ln = None
        while tb is not None:
            if tb.tb_frame.f_code.co_filename == "<user>":
                ln = tb.tb_lineno
            tb = tb.tb_next
        error = "%s on line %s: %s" % (type(e).__name__, ln, e)
    finally:
        sys.settrace(None)
        sys.stdout = old
    if not record:
        return json.dumps({"steps": [], "out": "".join(out), "error": error})
    if steps:
        last = dict(steps[-1])
        last["o"] = "".join(out)
        last["ev"] = "end"
        steps.append(last)
    return json.dumps({"steps": steps, "error": error})


async def run_async(src):
    """Run a program that calls asyncio.run(...) at the top level. The browser already has an event loop, so await is used instead."""
    import ast
    import re
    out = []

    class Out:
        def write(self, s):
            out.append(s)
            return len(s)

        def flush(self):
            pass

    fixed = re.sub(r"^([^\s#].*?|)\basyncio\.run\(", r"\1await (", src, flags=re.M)
    error, old = None, sys.stdout
    try:
        code = compile(fixed, "<user>", "exec", flags=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT)
    except SyntaxError as e:
        return json.dumps({"out": "", "error": "SyntaxError on line %s: %s" % (e.lineno, e.msg)})
    sys.stdout = Out()
    try:
        result = eval(code, {"__name__": "__main__", "input": lambda prompt="": ""})
        if result is not None:
            await result
    except Exception as e:
        tb, ln = e.__traceback__, None
        while tb is not None:
            if tb.tb_frame.f_code.co_filename == "<user>":
                ln = tb.tb_lineno
            tb = tb.tb_next
        error = "%s on line %s: %s" % (type(e).__name__, ln, e)
    finally:
        sys.stdout = old
    return json.dumps({"out": "".join(out), "error": error})
