A demo agent forgets everything when the program ends and does whatever it decides. A production agent remembers each conversation, survives a restart, and waits for a person before doing something that cannot be undone. In LangGraph all three come from one idea: the **checkpoint**.

## The problem it solves

Think about an agent that handles refunds. The customer writes on Monday. The agent looks up the order and wants to refund ₹4,000, which needs a manager's approval. The manager answers on Tuesday. Overnight, the server was updated and restarted. How does the agent carry on from the exact point where it stopped?

**An analogy.** It is a saved game. The game saves after every level. You can switch off the console, come back next week and continue. You can also load an earlier save and choose differently. A checkpoint is a save file, and the **thread id** is the name of your save slot.

## Short-term memory: one conversation

Give the graph a **checkpointer**, and pass a `thread_id` with each call. The state is saved after every step and loaded again on the next call.

```python
# env: local
from langchain_core.messages import AIMessage
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import MessagesState, StateGraph, START

def reply(state: MessagesState):                            # stands in for a model
    names = [m.text.split()[-1] for m in state["messages"] if m.text.startswith("My name is")]
    return {"messages": [AIMessage(f"Hello {names[-1]}" if names else "I do not know your name")]}

g = StateGraph(MessagesState)
g.add_node("reply", reply)
g.add_edge(START, "reply")
app = g.compile(checkpointer=InMemorySaver())

def say(thread, text):
    cfg = {"configurable": {"thread_id": thread}}
    return app.invoke({"messages": [("user", text)]}, cfg)["messages"][-1].text   # only the new message

print(say("asha", "My name is Asha"))
print(say("asha", "What is my name?"))
print(say("ravi", "What is my name?"))                       # a different thread
```

```text
Hello Asha
Hello Asha
I do not know your name
```

We sent only the new message, and the earlier ones came from the checkpoint. Ravi's thread knows nothing about Asha's. **Check in your own code that a thread belongs to the logged-in user.** LangGraph loads any id it is given.

### Saving to disk

`InMemorySaver` is lost when the program ends. For real use, choose a database. The next example closes everything and opens it again:

```python
# env: local
# pip install langgraph-checkpoint-sqlite
import operator
from typing import Annotated, TypedDict
from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.graph import StateGraph, START

class State(TypedDict):
    visits: Annotated[int, operator.add]

def build(saver):
    g = StateGraph(State)
    g.add_node("count", lambda s: {})
    g.add_edge(START, "count")
    return g.compile(checkpointer=saver)

cfg = {"configurable": {"thread_id": "t1"}}
for run in ("first program", "after a restart"):
    with SqliteSaver.from_conn_string("memory.db") as saver:
        print(run, build(saver).invoke({"visits": 1}, cfg))
```

```text
first program {'visits': 1}
after a restart {'visits': 2}
```

SQLite suits one machine. With several servers, use the PostgreSQL version, `langgraph-checkpoint-postgres`.

A checkpointer also gives you **recovery**. If a node fails with an error, call the graph again with the same thread and `None` as the input. It continues from the last saved step instead of starting over, so an expensive research step that already succeeded is not paid for twice.

## Keeping history short

A long thread gets slow, expensive and confusing. You have three choices:

- **Trim**: send only the most recent messages. Simple, but old facts are lost.
- **Summarise**: replace old messages with a summary. Keeps the gist and costs one extra call.
- **Extract**: store important facts separately and add them when needed.

Trimming has one trap: a tool result must never be separated from its request, or the API rejects the conversation. `trim_messages` handles that:

```python
# env: local
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage, ToolMessage, trim_messages

history = [SystemMessage("Be brief."), HumanMessage("Where is 1042?"),
           AIMessage("", tool_calls=[{"name": "get_order", "args": {}, "id": "c1"}]),
           ToolMessage("packed", tool_call_id="c1"), AIMessage("It is packed."),
           HumanMessage("And 1043?")]
short = trim_messages(history, max_tokens=4, token_counter=len,   # len: here we count messages
                      strategy="last", start_on="human", include_system=True)
print([m.type for m in short])
```

```text
['system', 'human']
```

Four messages were allowed. Three of the last ones could have fitted beside the system message, but they begin with a tool result and an AI message, so `start_on="human"` moved the start forward to a safe point.

With `create_agent`, `SummarizationMiddleware(model=..., trigger=("tokens", 50_000), keep=("messages", 20))` does the summary version for you.

## Long-term memory: across conversations

A checkpoint belongs to one thread. "Asha is vegetarian" should be known in **every** thread. For that there is the **store**, a place for small documents organised by *namespace*:

```python
# env: local
from langgraph.store.memory import InMemoryStore

store = InMemoryStore()
store.put(("users", "asha", "facts"), "food", {"text": "is vegetarian"})
store.put(("users", "asha", "facts"), "seat", {"text": "prefers a window seat"})
store.put(("users", "ravi", "facts"), "food", {"text": "likes fish"})

for item in store.search(("users", "asha", "facts")):
    print(item.key, "->", item.value["text"])
```

```text
food -> is vegetarian
seat -> prefers a window seat
```

Before the model call, a node loads the user's facts and adds them to the prompt. After the conversation, another node decides what is worth saving. Four rules matter more than the technology:

1. **Save facts the person stated, not your guesses about them.**
2. **Let people see and delete** what is stored. In many countries the law requires it.
3. **Update instead of adding.** "Moved to Pune" must replace "lives in Cuttack".
4. **Do not store text from web pages or documents as facts.** An attacker could plant an instruction that comes back in every later chat.

## Pausing for a person

`interrupt` stops the graph, saves it and hands a question to your application. `Command(resume=...)` continues with the answer, a second or a week later.

```python
# env: local
from typing import TypedDict
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import StateGraph, START, END
from langgraph.types import Command, interrupt

class State(TypedDict):
    order: str
    amount: int
    status: str

def review(s: State):
    if s["amount"] <= 500:
        return {"status": "approved automatically"}
    decision = interrupt({"question": f"Refund {s['amount']} for order {s['order']}?"})   # stops here
    return {"status": "approved" if decision == "yes" else "refused"}

def pay(s: State):
    return {"status": s["status"] + ", paid"}

g = StateGraph(State)
g.add_node("review", review)
g.add_node("pay", pay)
g.add_edge(START, "review")
g.add_conditional_edges("review", lambda s: "pay" if s["status"].startswith("approved") else END, ["pay", END])
g.add_edge("pay", END)
app = g.compile(checkpointer=InMemorySaver())             # interrupt needs a checkpointer

cfg = {"configurable": {"thread_id": "refund-1042"}}
r = app.invoke({"order": "1042", "amount": 4000}, cfg)
print("paused:", r["__interrupt__"][0].value["question"])
r = app.invoke(Command(resume="yes"), cfg)                # the manager answers on Tuesday
print("result:", r["status"])
```

```text
paused: Refund 4000 for order 1042?
result: approved, paid
```

### The trap everybody falls into

When the graph resumes, the **whole node runs again from its first line**. `interrupt` then returns the answer instead of stopping. So anything before it happens twice:

```python
# env: local
from typing import TypedDict
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import StateGraph, START
from langgraph.types import Command, interrupt

sent = []

def ask(state):
    sent.append("email to manager")                       # wrong place: it runs again on resume
    return {"ok": interrupt("Approve?")}

g = StateGraph(TypedDict("S", {"ok": str}))
g.add_node("ask", ask)
g.add_edge(START, "ask")
app = g.compile(checkpointer=InMemorySaver())
cfg = {"configurable": {"thread_id": "1"}}
app.invoke({"ok": ""}, cfg)
app.invoke(Command(resume="yes"), cfg)
print("emails sent:", len(sent))
```

```text
emails sent: 2
```

The manager received two emails. Put actions **after** the interrupt or in a separate node before it, and make them safe to repeat.

## Approval in a ready-made agent

With `create_agent`, you list the tools that need approval:

```python
# env: local
from langchain.agents import create_agent
from langchain.agents.middleware import HumanInTheLoopMiddleware
from langchain_core.language_models.fake_chat_models import GenericFakeChatModel
from langchain_core.messages import AIMessage
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.types import Command

class Scripted(GenericFakeChatModel):                     # a stand-in for a real model
    def bind_tools(self, tools, **kw):
        return self

def refund(order_id: str, amount: int) -> str:
    """Refund an order."""
    return f"refunded {amount}"

call = {"name": "refund", "args": {"order_id": "1042", "amount": 4000}, "id": "c1"}
agent = create_agent(
    Scripted(messages=iter([AIMessage("", tool_calls=[call]), AIMessage("The refund was not approved.")])),
    tools=[refund],
    middleware=[HumanInTheLoopMiddleware(interrupt_on={"refund": True})],
    checkpointer=InMemorySaver(),
)
cfg = {"configurable": {"thread_id": "t1"}}
r = agent.invoke({"messages": [("user", "Refund order 1042")]}, cfg)
request = r["__interrupt__"][0].value["action_requests"][0]
print("asks for:", request["name"], request["args"])

r = agent.invoke(Command(resume={"decisions": [{"type": "reject", "message": "Too high, offer 500"}]}), cfg)
print([m.type for m in r["messages"]], "|", r["messages"][-1].text)
```

```text
asks for: refund {'order_id': '1042', 'amount': 4000}
['human', 'ai', 'tool', 'ai'] | The refund was not approved.
```

The reviewer can approve, edit the arguments, or reject with a reason, and the model sees that reason. Show the reviewer the **exact action**: which order, how much, for whom. "The agent wants to continue. OK?" only trains people to click yes.

Which actions need approval? Ask two questions: *can it be undone?* and *how bad is a mistake?* Reading is fine without asking. Drafting is fine. Sending, paying and deleting need a person, at least until your numbers show otherwise.

## Where the waiting happens

A paused graph uses no memory and no processor time. It is only a row in your database. That means your web request can end. A typical flow is:

1. The user's request runs the graph. It pauses, and your API answers "waiting for approval" with the thread id.
2. You save the open question in a table and notify the manager.
3. The manager opens a page that shows the exact action and presses a button.
4. That request checks that this person **may** approve this thread, and resumes the graph.

Think about the unhappy cases too. What if nobody answers for a week? Add a time limit that cancels the action. What if the order changed while it was waiting? Check the facts again after the approval, just before you act. What if two managers press the button? Only the first answer should count, so mark the question as answered in the same database transaction.

## Going back in time

Every step has its own checkpoint, so you can look at the history of a thread, and continue from an earlier point:

```python
# env: local
from typing import TypedDict
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import StateGraph, START

g = StateGraph(TypedDict("S", {"price": int, "total": int}))
g.add_node("tax", lambda s: {"total": s["price"] + s["price"] // 10})
g.add_edge(START, "tax")
app = g.compile(checkpointer=InMemorySaver())
cfg = {"configurable": {"thread_id": "1"}}
app.invoke({"price": 100}, cfg)

before_tax = next(s for s in app.get_state_history(cfg) if s.next == ("tax",))
fork = app.update_state(before_tax.config, {"price": 200})  # change the past
print("fork:", app.invoke(None, fork)["total"])             # None means: continue from there
print("steps saved:", len(list(app.get_state_history(cfg))) > 3)
```

```text
fork: 220
steps saved: True
```

This is excellent for debugging. Load the state from just before a bad decision, change the prompt, and run only that step again.

## A real use: an assistant that works for days

A travel assistant plans a trip over a week. The thread keeps the current plan. The store keeps lasting facts such as "vegetarian" and "travels with a child". Searching runs freely. Booking pauses with the exact price and date. If the server crashes after payment and before the confirmation is saved, the node will run again, so the booking call carries an **idempotency key** made from the thread and the step. The booking service recognises the repeat and does not charge twice. That last detail separates a demo from a product.

The assistant also needs a way to forget. When the user says "start again", begin a new thread instead of clearing the old one, so that you keep a record of what was booked and why.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| `InMemorySaver` in production | Use PostgreSQL |
| Trusting a thread id sent by the browser | Check who owns it |
| Side effects before `interrupt` | Move them after it or to another node |
| Never deleting old threads | Set a time limit for stored data |
| Vague approval questions | Show the exact action and its values |

## Exercises

1. Change the refund graph so that the manager can answer with a different amount.
2. Which memory fits: (a) the last five messages, (b) the user's language, (c) a half-finished form?
3. Why must a payment node be safe to run twice even with checkpoints?

<details><summary>Solution to exercise 1</summary>

```python
# env: local
from typing import TypedDict
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import StateGraph, START
from langgraph.types import Command, interrupt

def review(s):
    d = interrupt({"question": f"Refund {s['amount']}?"})
    return {"amount": d.get("amount", s["amount"]), "status": d["type"]}

g = StateGraph(TypedDict("S", {"amount": int, "status": str}))
g.add_node("review", review)
g.add_edge(START, "review")
app = g.compile(checkpointer=InMemorySaver())
cfg = {"configurable": {"thread_id": "1"}}
app.invoke({"amount": 4000}, cfg)
print(app.invoke(Command(resume={"type": "edited", "amount": 2500}), cfg))
```

In a real system, check the new amount as well: a person can also type a wrong number.
</details>

<details><summary>Solution to exercise 2</summary>

(a) Thread state, trimmed. (b) The long-term store, since every conversation needs it. (c) Thread state: it belongs to this task, and the checkpoint lets the user continue later.
</details>

<details><summary>Solution to exercise 3</summary>

The checkpoint is saved after a step finishes. If the process dies after the payment and before the save, the step looks unfinished and runs again. Only an idempotency key at the payment service prevents a second charge.
</details>

```questions
[B] What is a checkpointer?
The component that saves the graph's state after each step, for example to PostgreSQL. It gives conversation memory, recovery after a crash, pauses for a person and access to earlier states.
[B] What is a thread id?
The key under which a conversation's checkpoints are stored. The same id continues the conversation and a new one starts fresh. The application must check that the user owns it.
[B] What is the difference between short-term and long-term memory?
Short-term memory is the state of one thread. Long-term memory is stored outside threads, such as facts about a user, and can be used in every conversation.
[I] How does human-in-the-loop work in LangGraph?
A node calls interrupt with a question. The graph saves and stops. The application shows the question, and later resumes with Command(resume=answer), which becomes the return value of interrupt.
[I] Why can code before interrupt run twice?
On resume, the node starts again from its first line, and interrupt returns the answer this time. Side effects should come after it or live in another node, and should be idempotent.
[I] How do you handle a history that no longer fits?
Trim to recent messages without splitting tool requests from results, summarise the older part, or extract facts into a store and fetch them when needed. Often these are combined.
[A] Does checkpointing give exactly-once execution?
No. A step can run again if the process fails after a side effect and before the checkpoint is saved. You get at-least-once execution, so external actions need idempotency keys or a check of whether they already happened.
[A] Design memory for an assistant with a million users.
Keep threads in PostgreSQL, partitioned, with a time limit. Keep user facts in a separate store keyed by user, with source, date and a way to view and delete them. Extract facts in a background job, update instead of adding, and retrieve only the relevant few per request. Encrypt, enforce ownership in code, and never save instructions found in outside content.
```

```quiz
[
  {"q": "An email is sent just before interrupt(). How often is it sent after one approval?", "options": ["Once", "Twice", "Never"], "answer": 1, "why": "The node runs from its first line again on resume."},
  {"q": "Where should \"prefers Hindi\" be stored?", "options": ["In the thread state", "In the long-term store", "In the system prompt file"], "answer": 1, "why": "Every future conversation needs it."},
  {"q": "What does interrupt need in order to work?", "options": ["A tool", "A checkpointer", "A larger model"], "answer": 1, "why": "The state must be saved so that the run can continue later."}
]
```
