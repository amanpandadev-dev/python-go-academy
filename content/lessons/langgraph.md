**LangGraph** lets you draw an LLM application as a graph: boxes that do work, and arrows that decide what comes next. You control the path, and the library handles state, loops, saving and resuming.

## The problem it solves

`create_agent` gives you one loop. Real applications often need more: classify first, use different paths for different requests, try again when a check fails, or pause until tomorrow for an approval. In plain Python this becomes a pile of nested `if` and `while` statements with variables passed everywhere, and if the server restarts in the middle, everything is lost.

**An analogy.** Think of a board game. The **state** is the position of the pieces. Each **node** is a square with an instruction that changes the position. The **edges** are the lines that tell you where to go next, and some depend on the dice. If you take a photo of the board, you can pack up and continue tomorrow. That photo is a *checkpoint*, the topic of the next lesson.

## The three parts

- **State**: a typed dictionary that every node can read.
- **Nodes**: normal functions. They receive the state and return **only what changed**.
- **Edges**: what runs next. Fixed, or chosen by a function.

```python
# env: local
from typing import TypedDict
from langgraph.graph import StateGraph, START, END

class State(TypedDict):
    text: str
    length: int
    verdict: str

def measure(state: State):
    return {"length": len(state["text"].split())}          # only the changed key

def judge(state: State):
    return {"verdict": "long" if state["length"] > 5 else "short"}

g = StateGraph(State)
g.add_node("measure", measure)
g.add_node("judge", judge)
g.add_edge(START, "measure")
g.add_edge("measure", "judge")
g.add_edge("judge", END)
app = g.compile()

print(app.invoke({"text": "LangGraph keeps the state for you"}))
```

```text
{'text': 'LangGraph keeps the state for you', 'length': 6, 'verdict': 'long'}
```

`START` and `END` mark the entry and the exit. `compile` checks the graph, for example for edges to nodes that do not exist, and returns something you can run.

## Reducers: how updates are merged

When a node returns `{"length": 6}`, the new value **replaces** the old one. For a list of messages you want to **add** instead. A **reducer** says how to combine the old and new values, and you attach it to the type:

```python
# env: local
import operator
from typing import Annotated, TypedDict
from langgraph.graph import StateGraph, START, END

class State(TypedDict):
    log: Annotated[list, operator.add]                     # add to the list
    last: str                                              # replace

g = StateGraph(State)
g.add_node("a", lambda s: {"log": ["a ran"], "last": "a"})
g.add_node("b", lambda s: {"log": ["b ran"], "last": "b"})
g.add_edge(START, "a")
g.add_edge("a", "b")
g.add_edge("b", END)
print(g.compile().invoke({"log": ["start"], "last": ""}))
```

```text
{'log': ['start', 'a ran', 'b ran'], 'last': 'b'}
```

For chat history use the ready-made `MessagesState`. Its reducer, `add_messages`, adds new messages and replaces one that has the same id.

Forgetting a reducer is the most common LangGraph bug. The history "disappears" because every node overwrites it. The second most common is returning the *whole* list with `operator.add`, which doubles it.

## Choosing the path

A **conditional edge** calls your function and goes to the node it names. Here a support request is routed to one of two handlers:

```python
# env: local
from typing import Literal, TypedDict
from langgraph.graph import StateGraph, START, END

class State(TypedDict):
    question: str
    kind: str
    answer: str

def classify(s: State):                                    # a small model would do this
    return {"kind": "billing" if "money" in s["question"] or "refund" in s["question"] else "general"}

def route(s: State) -> Literal["billing", "general"]:
    return s["kind"]

g = StateGraph(State)
g.add_node("classify", classify)
g.add_node("billing", lambda s: {"answer": "Refunds take five days."})
g.add_node("general", lambda s: {"answer": "Please see the help page."})
g.add_edge(START, "classify")
g.add_conditional_edges("classify", route)
g.add_edge("billing", END)
g.add_edge("general", END)
app = g.compile()
for q in ("Where is my refund?", "Do you have Wi-Fi?"):
    r = app.invoke({"question": q})
    print(r["kind"], "->", r["answer"])
```

```text
billing -> Refunds take five days.
general -> Please see the help page.
```

The `Literal` return type tells LangGraph which nodes are possible, so that it can check the graph and draw it. Keep routing functions free of side effects. They should read the state and return a name.

## Loops with a way out

An edge may point backwards. That gives you the "write, check, improve" pattern, also called **evaluator-optimizer**:

```python
# env: local
from typing import TypedDict
from langgraph.graph import StateGraph, START, END

class State(TypedDict):
    draft: str
    problem: str
    tries: int

def write(s: State):
    tries = s.get("tries", 0) + 1
    text = "Refund sent." if tries == 1 else "Refund sent. It takes five days."   # improves using `problem`
    return {"draft": text, "tries": tries}

def check(s: State):
    return {"problem": "" if "days" in s["draft"] else "say how long it takes"}

def next_step(s: State):
    return "write" if s["problem"] and s["tries"] < 3 else END

g = StateGraph(State)
g.add_node("write", write)
g.add_node("check", check)
g.add_edge(START, "write")
g.add_edge("write", "check")
g.add_conditional_edges("check", next_step, ["write", END])
for step in g.compile().stream({}, stream_mode="updates"):
    print(step)
```

```text
{'write': {'draft': 'Refund sent.', 'tries': 1}}
{'check': {'problem': 'say how long it takes'}}
{'write': {'draft': 'Refund sent. It takes five days.', 'tries': 2}}
{'check': {'problem': ''}}
```

`tries < 3` is the important part. Every loop needs its own limit. LangGraph also has a general safety limit, `recursion_limit`, which stops the run with an error. Treat that as a fire alarm and not as your normal exit.

## An agent as a graph

Now the tool loop again, this time in LangGraph. This is roughly what `create_agent` builds for you:

```python
# env: local
from langchain_core.messages import AIMessage
from langgraph.graph import MessagesState, StateGraph, START
from langgraph.prebuilt import ToolNode, tools_condition

def get_order(order_id: str) -> str:
    """Status of one order."""
    return "packed"

script = iter([AIMessage("", tool_calls=[{"name": "get_order", "args": {"order_id": "1042"}, "id": "c1"}]),
               AIMessage("Your order is packed.")])

def call_model(state: MessagesState):
    return {"messages": [next(script)]}                    # real code: model.bind_tools(tools).invoke(...)

g = StateGraph(MessagesState)
g.add_node("model", call_model)
g.add_node("tools", ToolNode([get_order]))                 # runs every requested tool
g.add_edge(START, "model")
g.add_conditional_edges("model", tools_condition)          # to "tools", or to the end
g.add_edge("tools", "model")
out = g.compile().invoke({"messages": [("user", "Where is order 1042?")]})
print([m.type for m in out["messages"]], out["messages"][-1].text)
```

```text
['human', 'ai', 'tool', 'ai'] Your order is packed.
```

Why build it yourself when `create_agent` exists? Because you can now add a node before the model, a check after the tools, or a second path. Begin with `create_agent`, and move to a graph when you need a shape it does not offer.

## Doing things at the same time

If two edges leave a node, both targets run in parallel, in the same **step**. A node with several incoming edges runs after they finish. Because both write to the state in the same step, a shared key **needs a reducer**, or LangGraph raises an error.

When you do not know the number of tasks in advance, return a list of `Send` objects. This is the **map-reduce** pattern:

```python
# env: local
import operator
from typing import Annotated, TypedDict
from langgraph.graph import StateGraph, START, END
from langgraph.types import Send

class State(TypedDict):
    reviews: list
    labels: Annotated[list, operator.add]                  # parallel results are added together
    summary: str

def fan_out(s: State):
    return [Send("label", {"review": r}) for r in s["reviews"]]    # one task per review

def label(task):
    return {"labels": ["good" if "love" in task["review"] else "bad"]}

def summarise(s: State):
    return {"summary": f"{s['labels'].count('good')} of {len(s['labels'])} are good"}

g = StateGraph(State)
g.add_node("label", label)
g.add_node("summarise", summarise)
g.add_conditional_edges(START, fan_out, ["label"])
g.add_edge("label", "summarise")
g.add_edge("summarise", END)
print(g.compile().invoke({"reviews": ["love it", "broke", "love the colour"]})["summary"])
```

```text
2 of 3 are good
```

## How execution works

LangGraph runs in rounds, called **supersteps**. In every round it runs all nodes that are ready, collects their updates, applies the reducers, and then decides which nodes are ready next. Three facts follow from this:

- Nodes in the same round do not see each other's updates.
- If one parallel node fails, that round's updates are not applied as a whole. With a checkpointer, the successful ones are remembered, so a retry does not repeat them.
- A round is as slow as its slowest node.

## Testing a graph

Nodes are plain functions, so you can test each one without a model or a graph. Call `judge({"length": 9})` and check the result. Test a routing function in the same way: give it a state and compare the name it returns. Then write a few tests of the whole graph with a scripted model, one for each path, including the path where the retry limit is reached. That last one is the path people forget, and it is the one that runs when something is already going wrong.

## Draw it

`print(app.get_graph().draw_mermaid())` prints the graph as text in the Mermaid format, which GitHub and many editors show as a picture. Put it in your README. If the drawing surprises you, the graph is probably wrong, and if a colleague cannot follow it, it is probably too complicated.

## How big should a node be?

Make a node one thing that you would want to retry, inspect or approve on its own. A model call is a node. A payment is a node. Formatting a date is not. If a node calls a model and then saves to a database, a failed save would repeat the model call, so split it. If you have thirty nodes that each do one line of work, the drawing hides the design, so join them.

## The idea in 20 lines

The engine is not magic. This version runs in your browser and shows the core:

```python
def run(nodes, edges, state, start, limit=20):
    current = start
    for step in range(limit):
        update = nodes[current](state)
        state = {**state, **update}                        # merge what changed
        print(f"{step + 1}. {current:6} -> {update}")
        target = edges[current]
        current = target(state) if callable(target) else target
        if current is None:
            return state
    raise RuntimeError("step limit reached")

nodes = {"write": lambda s: {"tries": s["tries"] + 1},
         "check": lambda s: {"ok": s["tries"] >= 2}}
edges = {"write": "check", "check": lambda s: None if s["ok"] else "write"}
print(run(nodes, edges, {"tries": 0, "ok": False}, "write"))
```

```text
1. write  -> {'tries': 1}
2. check  -> {'ok': False}
3. write  -> {'tries': 2}
4. check  -> {'ok': True}
{'tries': 2, 'ok': True}
```

LangGraph adds what is hard to write well yourself: reducers, parallel rounds, saving, resuming, streaming and pausing for a person.

## A real use: document approval

An insurance team processes claims. The graph has these nodes: `extract` (structured output), `validate` (plain code), `retrieve_policy` (RAG), `decide` (a model) and `human_review`. Conditional edges send a claim back to `extract` once if validation fails, and to a person when the amount is high or the model is unsure. Most nodes are ordinary code. Only two call a model. Each node can be tested alone with a dictionary as its input, which is the best practical argument for this design.

Notice also what the graph does for the team. When the business asks "what happens to a claim above one lakh rupees?", someone can point at an arrow. The same rule hidden inside a long prompt could not be shown, tested or guaranteed.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Changing the state object inside a node | Return the changes |
| No reducer on a list | Use `Annotated[list, operator.add]` or `MessagesState` |
| Returning the full list with an adding reducer | Return only the new items |
| A loop without its own limit | Count the tries in the state |
| Putting the whole application in one node | Split it, so that you can see and test the steps |

## Exercises

1. Add a third route, `urgent`, to the support graph for questions that contain "now".
2. Explain what goes wrong if `labels` has no reducer in the map-reduce example.
3. Extend the browser version of `run` so that lists are added instead of replaced.

<details><summary>Solution to exercise 1</summary>

```python
# env: local
from typing import Literal, TypedDict
from langgraph.graph import StateGraph, START, END

class State(TypedDict):
    question: str
    kind: str
    answer: str

def classify(s: State):
    q = s["question"].lower()
    kind = "urgent" if "now" in q.split() else "billing" if "refund" in q else "general"
    return {"kind": kind}

def route(s: State) -> Literal["billing", "general", "urgent"]:
    return s["kind"]

g = StateGraph(State)
g.add_node("classify", classify)
g.add_node("billing", lambda s: {"answer": "Refunds take five days."})
g.add_node("general", lambda s: {"answer": "Please see the help page."})
g.add_node("urgent", lambda s: {"answer": "Connecting you to a person."})
g.add_edge(START, "classify")
g.add_conditional_edges("classify", route)
for node in ("billing", "general", "urgent"):
    g.add_edge(node, END)
app = g.compile()
for q in ("I need a refund now", "Do you know the way?"):
    print(q, "->", app.invoke({"question": q})["kind"])
```

`"now" in q.split()` compares whole words. A plain `"now" in q` would also match "know". Urgent is checked first, because a question can be both urgent and about billing.
</details>

<details><summary>Solution to exercise 2</summary>

Three parallel tasks write to `labels` in the same round. Without a reducer, LangGraph cannot know which value should win, so it raises `InvalidUpdateError`. That is better than silently keeping one of the three.
</details>

<details><summary>Solution to exercise 3</summary>

```python
def merge(state, update):
    out = dict(state)
    for key, new in update.items():
        out[key] = out.get(key, []) + new if isinstance(new, list) else new
    return out

s = merge({"log": ["a"], "n": 1}, {"log": ["b"], "n": 2})
print(s)
```

</details>

```questions
[B] What are the three building blocks of LangGraph?
State, a typed dictionary shared by all steps. Nodes, functions that return updates to it. Edges, which decide what runs next and can be conditional.
[B] How does LangGraph relate to LangChain?
LangGraph is the lower-level engine for stateful graphs. LangChain's create_agent builds a graph on top of it. You can use LangGraph without the rest of LangChain.
[B] What should a node return?
A dictionary with only the keys that changed. The library merges it into the state.
[I] What is a reducer?
A function that combines the current value of a state key with an update. The default replaces the value. For messages or parallel results you use one that adds.
[I] How do you prevent an endless loop in a graph?
Keep a counter in the state and end the loop in the conditional edge. The recursion limit is a last safety net that raises an error.
[I] What does Send do?
It starts a node with its own input, and you can return many at once. That gives a dynamic number of parallel tasks whose results are joined by a reducer.
[A] Explain supersteps and why they matter.
Execution proceeds in rounds. All ready nodes run, then their updates are applied together through reducers, then the next nodes are chosen. So parallel nodes cannot see each other's writes, shared keys need reducers, and a checkpoint is saved at each round's end, which defines where a run can resume.
[A] When would you choose LangGraph over plain Python or a workflow engine such as Temporal?
Plain Python is enough for short, straight flows. LangGraph fits LLM applications with loops, chat state, streaming and human pauses. Temporal or similar engines are stronger for long business processes across services, with strict retry guarantees. They can also be combined, with the graph running as one activity.
```

```quiz
[
  {"q": "Your chat history keeps only the last message. What is missing?", "options": ["A conditional edge", "A reducer", "A tool"], "answer": 1, "why": "Without one, each update replaces the list."},
  {"q": "Two parallel nodes write the same key without a reducer. What happens?", "options": ["The last one wins", "LangGraph raises an error", "Both are kept"], "answer": 1, "why": "It cannot decide which value to keep."},
  {"q": "What does a conditional edge function return?", "options": ["New state", "The name of the next node", "True or False only"], "answer": 1, "why": "It chooses where to go. Nodes change the state."}
]
```
