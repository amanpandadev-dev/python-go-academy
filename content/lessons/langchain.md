You wrote a tool loop by hand in the tool calling lesson. **LangChain** gives you that loop ready-made, with one interface for many model providers and a large set of connectors. This lesson covers the current version (1.x), how an agent really executes, and when to leave the library out.

## The problem it solves

Every provider has its own message format, tool format and streaming format. Moving a project from one to another means rewriting code. And every team writes the same loop, the same retries and the same history trimming.

**An analogy.** LangChain is like a travel adapter with a set of plugs. Your device stays the same, and you change the plug for each country. An adapter is useful when you travel, but it is one more part between you and the wall. If you never travel, plug in directly.

Three packages have different jobs:

| Package | Job |
| --- | --- |
| `langchain` | Ready-made agents and middleware |
| `langgraph` | The engine underneath: state, steps, saving, resuming |
| `langchain-anthropic`, `langchain-openai`, ... | Connect one provider each |

```bash
pip install langchain langchain-anthropic langgraph
```

> **Beware of old tutorials.** LangChain changed a lot. `LLMChain`, `initialize_agent`, `AgentExecutor` and `ConversationBufferMemory` belong to old versions, and `create_react_agent` from LangGraph is deprecated. The current function is `create_agent`.

## A model behind one interface

```python
# env: api
from langchain.chat_models import init_chat_model

model = init_chat_model("anthropic:claude-sonnet-5-6", max_tokens=1000)
reply = model.invoke("In one sentence, what is an index in a database?")
print(reply.text)
print(reply.usage_metadata["input_tokens"] > 0)
```

To change the provider, change the string. `invoke` returns an `AIMessage`, whichever provider answered. Every model also has `stream` for pieces, `batch` for lists, and `ainvoke` for async code.

## Practise without a key

For learning and for tests, use a fake model that returns prepared messages. The examples below run for free and give the same result every time. Save this file once:

```python
# env: local
# file: fake_model.py
from langchain_core.language_models.fake_chat_models import GenericFakeChatModel
from langchain_core.messages import AIMessage

class ScriptedModel(GenericFakeChatModel):
    def bind_tools(self, tools, **kwargs):       # a real model would receive the tool list
        return self

def scripted(*replies):
    """Text gives a normal answer. (name, args) gives a tool request."""
    out = []
    for n, r in enumerate(replies):
        if isinstance(r, str):
            out.append(AIMessage(content=r))
        else:
            out.append(AIMessage(content="", tool_calls=[{"name": r[0], "args": r[1], "id": f"call{n}"}]))
    return ScriptedModel(messages=iter(out))
```

## Your first agent

An agent is a model, some tools and a loop. `create_agent` supplies the loop.

```python
# env: local
from langchain.agents import create_agent
from langchain.tools import tool
from fake_model import scripted

@tool
def get_order(order_id: str) -> str:
    """Get the delivery status of one order. Use it when the customer gives an order number."""
    return {"1042": "packed, leaves tonight"}.get(order_id, "no such order")

agent = create_agent(
    model=scripted(("get_order", {"order_id": "1042"}), "Order 1042 is packed and leaves tonight."),
    tools=[get_order],
    system_prompt="You are a support agent for a shop.",
)
result = agent.invoke({"messages": [{"role": "user", "content": "Where is order 1042?"}]})
for m in result["messages"]:
    print(f"{type(m).__name__:13}", m.text or m.tool_calls[0]["name"])
```

```text
HumanMessage  Where is order 1042?
AIMessage     get_order
ToolMessage   packed, leaves tonight
AIMessage     Order 1042 is packed and leaves tonight.
```

To use a real model, replace `model=scripted(...)` with `model="anthropic:claude-sonnet-5-6"`. Nothing else changes.

Look at the four messages, because they **are** the execution:

1. `HumanMessage`: the question.
2. `AIMessage` with a tool request and no text.
3. `ToolMessage`: what your function returned.
4. `AIMessage` with text and no tool request. The loop ends here.

The `@tool` decorator builds the description from your **docstring** and the input schema from your **type hints**. So a poor docstring is a poor tool description, and a missing type hint is a missing schema.

## How execution works inside

`create_agent` builds a small graph with two steps:

```text
question → [ model ] ── tool request? ──yes──► [ tools ] ──► back to model
                 └──no──► answer
```

You can watch each step finish, which is the fastest way to understand an agent and to debug it:

```python
# env: local
from langchain.agents import create_agent
from fake_model import scripted

def add(a: int, b: int) -> int:
    """Add two whole numbers."""
    return a + b

agent = create_agent(scripted(("add", {"a": 2, "b": 3}), ("add", {"a": 5, "b": 10}), "The total is 15."),
                     tools=[add])
for step in agent.stream({"messages": [{"role": "user", "content": "2 + 3 + 10?"}]}, stream_mode="updates"):
    for node, update in step.items():
        m = update["messages"][-1]
        print(f"{node:6}", m.text or m.tool_calls[0]["args"])
```

```text
model  {'a': 2, 'b': 3}
tools  5
model  {'a': 5, 'b': 10}
tools  15
model  The total is 15.
```

The model ran three times and the tool twice. Each model run sent the whole message list again, which is why long agent runs cost more than people expect. `stream_mode="updates"` gives finished steps, and `"messages"` gives the text piece by piece for a chat screen.

## Structured answers

Pass a Pydantic model as `response_format`, and the final answer arrives as an object in `result["structured_response"]`:

```python
# env: docs
from pydantic import BaseModel
from langchain.agents import create_agent

class Verdict(BaseModel):
    refund: bool
    reason: str

agent = create_agent("anthropic:claude-sonnet-5-6", tools=[], response_format=Verdict)
result = agent.invoke({"messages": [{"role": "user", "content": "Bus cancelled by us. Refund?"}]})
print(result["structured_response"].refund)
```

## Middleware: changing the loop

Real agents need rules around the loop: limits, approvals, summaries, hidden personal data. **Middleware** adds them without rewriting the loop. Think of security staff at a building. They check people on the way in and on the way out, while the offices work as before.

```python
# env: local
from langchain.agents import create_agent
from langchain.agents.middleware import ModelCallLimitMiddleware, PIIMiddleware
from fake_model import scripted

def ping() -> str:
    """Check the server."""
    return "still starting"

stuck = scripted(*[("ping", {})] * 20)            # a model that never stops asking
agent = create_agent(stuck, tools=[ping], middleware=[
    ModelCallLimitMiddleware(run_limit=3),        # at most 3 model calls for one question
    PIIMiddleware("email", strategy="redact"),    # hide email addresses from the model
])
r = agent.invoke({"messages": [{"role": "user", "content": "Is it up? Tell asha@example.com"}]})
print(r["messages"][0].text)
print(sum(type(m).__name__ == "ToolMessage" for m in r["messages"]), "tool calls, then it stopped")
print(r["messages"][-1].text)
```

```text
Is it up? Tell [REDACTED_EMAIL]
3 tool calls, then it stopped
Model call limits exceeded: run limit (3/3)
```

Without the limit, this agent would go on until the money ran out. Useful ready-made middleware:

| Middleware | What it does |
| --- | --- |
| `ModelCallLimitMiddleware`, `ToolCallLimitMiddleware` | Stop runaway loops |
| `SummarizationMiddleware` | Replaces old messages with a summary when history gets long |
| `HumanInTheLoopMiddleware` | Pauses for approval before chosen tools |
| `PIIMiddleware` | Redacts, masks or blocks personal data |

You can write your own as a function. This one records how long each tool takes:

```python
# env: local
import time
from langchain.agents import create_agent
from langchain.agents.middleware import wrap_tool_call
from fake_model import scripted

@wrap_tool_call
def timed(request, handler):
    start = time.perf_counter()
    try:
        return handler(request)                   # run the tool, or the next middleware
    finally:
        ms = (time.perf_counter() - start) * 1000
        print(request.tool_call["name"], "finished in under a second:", ms < 1000)

def weather(city: str) -> str:
    """Weather in a city."""
    return "sunny"

agent = create_agent(scripted(("weather", {"city": "Puri"}), "Sunny."), [weather], middleware=[timed])
print(agent.invoke({"messages": [{"role": "user", "content": "Puri?"}]})["messages"][-1].text)
```

```text
weather finished in under a second: True
Sunny.
```

## Chains with the pipe operator

When the steps are fixed, you do not need an agent. LangChain can join components with `|`, a style called **LCEL**. The output of each part becomes the input of the next:

```python
# env: local
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from fake_model import scripted

prompt = ChatPromptTemplate.from_messages([
    ("system", "Translate to {language}. Return only the translation."), ("human", "{text}")])
chain = prompt | scripted("Bonjour") | StrOutputParser()
print(chain.invoke({"language": "French", "text": "Hello"}))
```

```text
Bonjour
```

You will meet this in many codebases, so learn to read it. For new code, plain functions that call `model.invoke` are often clearer.

## Reading an agent's mistakes

When an agent gives a bad answer, do not change the prompt at once. Print the messages and find the **first** step that went wrong. There are only a few possibilities, and each has its own fix:

- **It used no tool** when it should have. The description does not say when to use it.
- **It used the wrong tool.** Two descriptions overlap. Say what each is *not* for.
- **It used the right tool with wrong arguments.** The parameter needs a clearer name, a format or an example.
- **The tool returned something useless.** Improve the result text, especially for errors.
- **The result was right and the answer was wrong.** Now it is a prompt or a model problem.

People tend to jump to the last one. In practice the first four are more common, and they are all in code that you control.

## Agent or workflow?

This is the most useful design question in the field.

- A **workflow** follows steps that *you* fixed: classify, then retrieve, then answer. It is predictable, cheap and easy to test.
- An **agent** lets the *model* choose the next step. It is flexible, slower, and harder to test.

Use a workflow whenever you can draw the steps in advance. Use an agent when the path depends on what is discovered along the way, such as fixing a bug or researching a question. Many "agents" in production are workflows with one flexible step, and that is a good design.

## When not to use LangChain

Use it when you want to swap providers, need ready-made middleware, or want LangGraph's saving and resuming. Call the provider's SDK directly for one or two simple calls, or when you need a provider feature on the day it appears. A framework you do not understand makes debugging harder. That is why this course showed you the raw loop first.

## A real use: a shop assistant

A shop starts with three tools: `get_order`, `search_help` (its RAG pipeline) and `start_return`. The team adds a limit of 8 model calls, redaction of card numbers, and approval for `start_return`. They write 40 test conversations and check three things in each: the right tool was used, the arguments were right, and the final answer was correct. The scripted model from this lesson tests their *code*, for free, on every commit. The real model runs the 40 conversations once a night.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Copying code from 2023 or 2024 | Check the version; use `create_agent` |
| Tools without docstrings or type hints | Both become the tool's description |
| An agent for fixed steps | Write a workflow |
| No call limit | Add the limit middleware |
| Testing only with a real model | Test your logic with a scripted one |

## Exercises

1. Write a tool `convert(amount, rate)` with a good docstring, and an agent whose scripted model uses it.
2. Write middleware that blocks a tool named `delete_file` and returns a message instead of running it.
3. Agent or workflow? (a) summarise each new support ticket, (b) find out why last night's build failed, (c) translate a document and check the terms.

<details><summary>Solution to exercise 1</summary>

```python
# env: local
from langchain.agents import create_agent
from fake_model import scripted

def convert(amount: float, rate: float) -> str:
    """Convert money with a given exchange rate. Use it for every conversion instead of calculating yourself.
    amount is in the source currency; rate is how much of the target currency one unit buys."""
    return f"{amount * rate:.2f}"

agent = create_agent(scripted(("convert", {"amount": 50, "rate": 84.5}), "50 dollars are 4225 rupees."), [convert])
for m in agent.invoke({"messages": [{"role": "user", "content": "50 dollars in rupees at 84.5?"}]})["messages"]:
    print(type(m).__name__, m.text)
```

The docstring says when to use the tool and what each number means. "Convert money" alone would leave the model guessing which way the rate works.
</details>

<details><summary>Solution to exercise 2</summary>

```python
# env: local
from langchain.agents import create_agent
from langchain.agents.middleware import wrap_tool_call
from langchain_core.messages import ToolMessage
from fake_model import scripted

@wrap_tool_call
def no_delete(request, handler):
    if request.tool_call["name"] == "delete_file":
        return ToolMessage("Blocked: deleting files is not allowed.",
                           tool_call_id=request.tool_call["id"])
    return handler(request)

def delete_file(path: str) -> str:
    """Delete a file."""
    raise RuntimeError("must never run")

agent = create_agent(scripted(("delete_file", {"path": "a.txt"}), "I am not allowed to do that."),
                     [delete_file], middleware=[no_delete])
print(agent.invoke({"messages": [{"role": "user", "content": "delete a.txt"}]})["messages"][-2].text)
```

The model still receives a result, so the conversation stays valid. Better still, do not give an agent a tool that it must never use.
</details>

<details><summary>Solution to exercise 3</summary>

(a) Workflow: one fixed step. (b) Agent: what to read next depends on what the logs say. (c) Workflow: translate, check, fix.
</details>

```questions
[B] What is LangChain?
A Python and JavaScript library with one interface for many model providers, ready-made agents, middleware and connectors. Its agents run on LangGraph.
[B] What does the @tool decorator do?
It turns a function into a tool. The name comes from the function, the description from the docstring and the input schema from the type hints.
[B] What messages does an agent run contain?
A human message, an AI message with tool calls, tool messages with the results, and finally an AI message without tool calls, which is the answer. The middle pair can repeat.
[I] What is the difference between an agent and a workflow?
In a workflow the developer fixes the steps. In an agent the model picks the next step. Workflows are cheaper and more predictable, and agents suit tasks whose path cannot be known in advance.
[I] What is middleware in LangChain agents?
Code that runs around model or tool calls in the loop, for limits, approvals, summaries, redaction or logging. It changes behaviour without rewriting the loop.
[I] How do you test an agent without paying for model calls?
Use a fake chat model that returns scripted messages, including tool calls, and check which tools ran with which arguments. Run a smaller set against the real model on a schedule.
[A] What are the main arguments against a framework such as LangChain?
Extra abstraction hides the prompts and requests, which makes debugging harder. Versions change quickly, and new provider features can arrive late. For simple uses the SDK is clearer. The benefit appears with several providers, shared middleware, or saved and resumable runs.
[A] An agent's cost grew five times after one extra tool was added. What could explain it?
A vague description may cause more steps, the tool may return large results that are sent again on each turn, errors may trigger retries, or a changed tool list may break the prompt cache. Compare traces before and after by steps, tokens per step and cached tokens, then trim results, sharpen the description and set limits.
```

```quiz
[
  {"q": "Which function creates an agent in LangChain 1.x?", "options": ["initialize_agent", "create_agent", "LLMChain"], "answer": 1, "why": "The others belong to old versions."},
  {"q": "When does the agent loop end?", "options": ["After one tool call", "When the model replies without a tool request", "After ten seconds"], "answer": 1, "why": "No request means there is nothing left to run."},
  {"q": "The steps are always the same three. What should you build?", "options": ["An agent", "A workflow", "A multi-agent system"], "answer": 1, "why": "Fixed steps are cheaper and easier to test in plain code."}
]
```
