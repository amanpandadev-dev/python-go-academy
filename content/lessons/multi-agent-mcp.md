One agent with a few good tools solves most problems. Sometimes a job is too big for one, and then several agents share the work. This lesson covers the main patterns, their real cost, and **MCP**, the common standard for connecting tools to AI applications.

## The problem it solves

As you add tools and instructions to a single agent, two things go wrong. It starts to pick wrong tools, and its context fills up with material that matters to only one part of the job. A research task might read forty pages when only five sentences are needed at the end.

**An analogy.** A small restaurant has one cook who does everything. A large kitchen has stations for grill, sauces and desserts, and a head chef who reads the orders and checks each plate. Stations let people focus and work at the same time. They also need coordination: written tickets, clear handovers, and someone responsible for the final plate. A kitchen with six chefs and no tickets is slower than one good cook.

## First ask if you need it

Several agents often use **several times more tokens** than one, are slower to debug, and add a new kind of error, because information gets lost between them. Before splitting, try better tool descriptions, fewer tools, or a fixed workflow.

Good reasons to split:

- **Separate contexts**: a sub-agent reads a lot and returns a little.
- **Independent parts** that can run at the same time.
- **Different permissions**: the agent that reads web pages must not be able to send email.
- **Different teams** own different parts.

## Four patterns

| Pattern | How it works | Good for |
| --- | --- | --- |
| Router | One step picks a specialist, who answers | Clear categories |
| Supervisor (orchestrator) | A lead agent gives tasks to workers and joins the results | Research, larger tasks |
| Handoff | Agents pass the conversation to each other | Support: sales → billing |
| Reviewer | One writes, another checks with a fresh view | Code, reports |

### Supervisor

The simplest way to build a supervisor is to **wrap each worker as a tool**. The lead agent sees only the answer and never the worker's forty pages:

```python
# env: local
from langchain.agents import create_agent
from langchain.tools import tool
from langchain_core.language_models.fake_chat_models import GenericFakeChatModel
from langchain_core.messages import AIMessage

class Scripted(GenericFakeChatModel):                     # a stand-in for a real model
    def bind_tools(self, tools, **kw):
        return self

def ask(name, task, n):
    return {"name": name, "args": {"task": task}, "id": f"c{n}"}

def fetch_page(topic: str) -> str:
    """Fetch a long page."""
    return f"{topic}: " + "long text " * 500

researcher = create_agent(
    Scripted(messages=iter([AIMessage("", tool_calls=[{"name": "fetch_page", "args": {"topic": "monsoon"}, "id": "p1"}]),
                            AIMessage("Monsoon runs June to September [page 3].")])),
    tools=[fetch_page], system_prompt="Find facts. Return at most five lines, with sources.")

@tool
def research(task: str) -> str:
    """Give one self-contained research question to a researcher. Returns short findings with sources."""
    out = researcher.invoke({"messages": [("user", task)]})
    print("researcher used", sum(len(m.text) for m in out["messages"]), "characters")
    return out["messages"][-1].text

lead = create_agent(Scripted(messages=iter([
    AIMessage("", tool_calls=[ask("research", "When is the monsoon in Odisha? Give months and a source.", 1)]),
    AIMessage("Avoid June to September [page 3].")])), tools=[research])
r = lead.invoke({"messages": [("user", "When should I visit Puri?")]})
print("lead used", sum(len(m.text) for m in r["messages"]), "characters")
print(r["messages"][-1].text)
```

```text
researcher used 5105 characters
lead used 98 characters
Avoid June to September [page 3].
```

Compare the two sizes. That difference is the whole point of a sub-agent.

The worker knows **nothing** about the conversation except the task text. "Look into the weather thing" will fail. A good task states the goal, the limits, the form of the answer and what is already known, as you would write it for a colleague in another office.

### Handoff

In a handoff the new agent takes over the conversation. In LangGraph, a node returns a `Command` that changes the state and names the next node:

```python
# env: local
from typing import Literal
from langchain_core.messages import AIMessage
from langgraph.graph import MessagesState, StateGraph, START, END
from langgraph.types import Command

class State(MessagesState):
    handoffs: int

def sales(s: State) -> Command[Literal["billing", "__end__"]]:
    if "invoice" in s["messages"][-1].text and s.get("handoffs", 0) < 3:       # a limit against ping-pong
        return Command(goto="billing", update={"handoffs": s.get("handoffs", 0) + 1,
                       "messages": [AIMessage("Passing you to billing: customer asks for an invoice copy.")]})
    return Command(goto=END, update={"messages": [AIMessage("Here are our plans.")]})

def billing(s: State):
    return {"messages": [AIMessage("Your invoice is attached.")]}

g = StateGraph(State)
g.add_node("sales", sales)
g.add_node("billing", billing)
g.add_edge(START, "sales")
g.add_edge("billing", END)
for m in g.compile().invoke({"messages": [("user", "I need my invoice")]})["messages"]:
    print(f"{m.type:6}", m.text)
```

```text
human  I need my invoice
ai     Passing you to billing: customer asks for an invoice copy.
ai     Your invoice is attached.
```

Two agents can pass a customer back and forth for ever, each sure that the other is responsible. Count the handoffs and send the customer to a person when the limit is reached.

### Reviewer

A model that checks its own work in the same conversation tends to agree with itself. A reviewer with a **fresh context**, who sees only the task and the result, finds more. Give it concrete criteria and ask for evidence, such as "list each claim with no source", instead of "is this good?". Where you can, let code do the checking. A test that fails is worth more than any opinion.

## MCP: one plug for all tools

Before MCP, connecting 5 AI applications to 10 services meant up to 50 separate integrations. The **Model Context Protocol** is an open standard, like USB-C for AI tools. Each service offers one MCP **server**, each application includes an MCP **client**, and any of them can work together: 5 + 10 pieces instead of 5 × 10.

A server can offer three kinds of things:

| | Who decides to use it | Example |
| --- | --- | --- |
| **Tools** | The model | `create_ticket` |
| **Resources** | The application | A file or a record to read |
| **Prompts** | The user | A ready-made "review this code" |

There are two common connections. With **stdio**, the application starts the server as a local program. With **streamable HTTP**, the server runs remotely for many users.

### Write a server

```python
# env: local
# file: orders_server.py
# pip install mcp
from mcp.server.fastmcp import FastMCP

mcp = FastMCP("orders")
ORDERS = {"1042": "packed, leaves tonight"}

@mcp.tool()
def get_order(order_id: str) -> str:
    """Get the delivery status of one order. Order numbers have 4 digits."""
    return ORDERS.get(order_id, "No such order. Order numbers have 4 digits.")

@mcp.resource("policy://refunds")
def refund_policy() -> str:
    """The current refund policy."""
    return "Refunds take five days."

if __name__ == "__main__":
    mcp.run()                                             # stdio by default
```

As in LangChain, the docstring and type hints become the description and the schema. One warning for stdio servers: **never use `print`**. Standard output carries the protocol, and a stray line breaks it. Log to standard error instead.

### Use it from a client

```python
# env: local
# file: client.py
import asyncio
import sys
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

async def main():
    server = StdioServerParameters(command=sys.executable, args=["orders_server.py"])
    async with stdio_client(server) as (read, write), ClientSession(read, write) as session:
        await session.initialize()                        # agree on version and features
        tools = await session.list_tools()
        print("tools:", [t.name for t in tools.tools])
        result = await session.call_tool("get_order", {"order_id": "1042"})
        print("result:", result.content[0].text)
        policy = await session.read_resource("policy://refunds")
        print("policy:", policy.contents[0].text)

asyncio.run(main())
```

```text
tools: ['get_order']
result: packed, leaves tonight
policy: Refunds take five days.
```

That is what happens inside every application that supports MCP: start, initialise, list the tools, give the list to the model, and call what it asks for.

### Use it in a LangChain agent

```python
# env: local
# pip install langchain-mcp-adapters
import asyncio
import sys
from langchain_mcp_adapters.client import MultiServerMCPClient

async def main():
    client = MultiServerMCPClient({
        "orders": {"transport": "stdio", "command": sys.executable, "args": ["orders_server.py"]},
    })
    tools = await client.get_tools()                      # ordinary LangChain tools
    print([t.name for t in tools])
    # agent = create_agent("anthropic:claude-sonnet-5-6", tools)

asyncio.run(main())
```

```text
['get_order']
```

### Safety

An MCP server is somebody's code with access to your data. Its tool descriptions go straight into your model's prompt, so a hostile server can hide instructions there. Install servers only from sources you trust, pin the version, give each the smallest permissions, and keep approval on for actions that change something. Be especially careful when one agent has **all three** of these: private data, content from strangers, and a way to send data out.

You may also hear of **A2A** (Agent2Agent). MCP connects an agent to *tools*. A2A is for agents talking to *other agents*, possibly from other companies.

## A real use: a research assistant

A user asks for a comparison of three database products. The lead agent writes a plan and starts three researchers in parallel, one per product, each with the same list of questions so that the results can be compared. Each reads ten pages and returns ten lines with links. The lead writes the report, and a reviewer checks every claim against its link. One agent would have needed all thirty pages in its context. For "what is the price of product A?", the same system would be waste, so a router sends simple questions to a single agent.

The team also sets a budget before the run: at most five workers, ten pages each, and one round of extra questions. Without it, a lead agent that is unsure will keep sending out more researchers. When the budget ends, it must write the report with what it has and say plainly which points it could not confirm.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Starting with many agents | Start with one, split when tests show why |
| Vague tasks for workers | Goal, limits, format, known facts |
| Workers returning everything | Ask for a short result with sources |
| No limit on handoffs or total cost | Count and stop |
| `print` in a stdio server | Log to standard error |
| Installing unknown MCP servers | Treat them as code with access to your data |

## Exercises

1. Add a tool `cancel_order` to the MCP server that refuses unknown orders.
2. Write a full task for a worker who must check the opening hours of three museums.
3. Which pattern fits: (a) translating a book by chapters, (b) customer chat that moves from sales to support, (c) checking generated SQL?

<details><summary>Solution to exercise 1</summary>

```python
# env: local
# file: cancel_server.py
from mcp.server.fastmcp import FastMCP

mcp = FastMCP("orders")
ORDERS = {"1042": "packed, leaves tonight", "1043": "delivered"}

@mcp.tool()
def cancel_order(order_id: str) -> str:
    """Cancel one order that has not left yet. Only use it after the customer has confirmed the number."""
    status = ORDERS.get(order_id)
    if status is None:
        return "No such order. Order numbers have 4 digits."
    if not status.startswith("packed"):
        return f"Cannot cancel: the order is {status}."
    ORDERS[order_id] = "cancelled"
    return f"Order {order_id} is cancelled."

if __name__ == "__main__":
    mcp.run()
```

It returns readable messages instead of raising errors, so the model can explain the problem. In a real server you would also check that the order belongs to the logged-in customer, and ask a person before the change is made.
</details>

<details><summary>Solution to exercise 2</summary>

"Find the opening hours of these three museums in Bhubaneswar: [names]. The user visits on a Monday, when many museums close, so check that day in particular. Prefer the museum's own site. Return one line for each: name, Monday hours or 'closed', link. If two sources disagree, list both. If you find nothing reliable, say so instead of guessing."
</details>

<details><summary>Solution to exercise 3</summary>

(a) Supervisor with parallel workers, plus a shared list of names and terms so that the chapters agree. (b) Handoff. (c) A reviewer, and mostly code: parse the SQL, run it on a read-only copy, and check the result.
</details>

```questions
[B] What is a multi-agent system?
Several agents with their own instructions, tools and context that work on one task, for example a supervisor with specialists.
[B] What is MCP?
The Model Context Protocol, an open standard for connecting AI applications to tools and data. A service offers one server, and any application with a client can use it.
[B] What can an MCP server offer?
Tools that the model can call, resources that the application can read, and prompts that a user can choose.
[I] When is a multi-agent design worth it?
When parts are independent and can run in parallel, when a worker reads much and returns little, or when permissions must be separated. Otherwise one agent or a fixed workflow is cheaper and easier to debug.
[I] What is the difference between a supervisor and a handoff?
A supervisor keeps control, delegates tasks and combines the results. In a handoff, the next agent takes over the conversation and speaks to the user.
[I] What is the difference between function calling and MCP?
Function calling is how a model asks for a tool in a request. MCP is how an application discovers and runs tools that live in separate servers. They work together: MCP tools are given to the model through function calling.
[A] What security risks does MCP bring?
Server code runs with your access, tool descriptions and results can contain injected instructions, a server can change its tools after approval, and wide tokens can be misused. Use trusted and pinned servers, least privilege, per-user authorisation, approval for actions, isolation of servers and logging of calls.
[A] Workers in your system produce overlapping and conflicting results. What do you change?
Give each task clear boundaries and a common output format, include what others are covering, and let the lead agree on shared decisions before the work is split. Avoid parallel writing on parts that depend on each other. Add a merge step that resolves conflicts by source quality, and measure duplicates in the traces.
```

```quiz
[
  {"q": "What does a sub-agent know about the main conversation?", "options": ["Everything", "Only what the task text tells it", "The last message"], "answer": 1, "why": "It starts with an empty context, so the task must be complete."},
  {"q": "Why does print() break a stdio MCP server?", "options": ["It is slow", "Standard output carries the protocol messages", "It is not allowed in Python"], "answer": 1, "why": "Extra text corrupts the messages. Log to standard error."},
  {"q": "What should you try before adding a second agent?", "options": ["A larger budget", "Better tool descriptions or a fixed workflow", "Three agents"], "answer": 1, "why": "Many problems disappear without the extra cost."}
]
```
