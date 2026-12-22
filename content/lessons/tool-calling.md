A model on its own can only write text. **Tool calling** (also called function calling) lets it ask your program to do something: look up an order, run a calculation, send a message. It is the foundation of every AI agent.

## The problem it solves

"Where is my order 1042?" cannot be answered from training data. The answer is in your database. You could paste the whole database into the prompt, but that is slow, costly and unsafe. Instead you tell the model which functions exist, and it asks for the one it needs.

**An analogy.** Think of a doctor and a laboratory. The doctor does not run the blood test. They fill in a request form, the lab does the work, and the result comes back for the doctor to interpret. The model is the doctor, your code is the lab, and the form is a tool call.

The key point is that **the model never runs anything**. It produces a request, and your code decides whether to carry it out. That decision is where all your security lives.

## The loop

1. You send the question together with a list of tool descriptions.
2. The model replies with a tool request: a name and arguments.
3. Your code checks the request and runs the function.
4. You send the result back.
5. The model answers, or asks for another tool. Repeat until it is done.

You can step through this in **Playgrounds → Agent loop**. Here is the whole loop with a scripted model, so you can run it in the browser:

```python
ORDERS = {"1042": "packed, leaves tonight", "1043": "delivered"}

def get_order(order_id):
    return ORDERS.get(order_id, "no such order")

TOOLS = {"get_order": get_order}

def scripted_model(messages):                     # stands in for a real model
    last = messages[-1]
    if last["role"] == "user":
        return {"tool": "get_order", "args": {"order_id": "1042"}}
    return {"text": f"Your order is {last['content']}."}

def run(question, model, max_steps=5):
    messages = [{"role": "user", "content": question}]
    for _ in range(max_steps):                    # a limit, so it can never loop for ever
        reply = model(messages)
        if "text" in reply:
            return reply["text"]
        print("model asks for:", reply["tool"], reply["args"])
        result = TOOLS[reply["tool"]](**reply["args"])
        messages.append({"role": "tool", "content": result})
    return "Stopped: too many steps."

print(run("Where is my order 1042?", scripted_model))
```

```text
model asks for: get_order {'order_id': '1042'}
Your order is packed, leaves tonight.
```

Everything in agent frameworks is built on these lines: a list of messages, a dictionary of functions, a loop and a limit.

## With a real API

A tool has a name, a description and a JSON schema for its inputs.

```python
# env: api
import json
import anthropic

client = anthropic.Anthropic()
MODEL = "claude-sonnet-5-6"

tools = [{
    "name": "get_order",
    "description": "Get the delivery status of one order. Use it whenever the customer asks "
                   "about an order and gives its number. If there is no number, ask for it first.",
    "input_schema": {
        "type": "object",
        "properties": {"order_id": {"type": "string", "description": "Digits only, e.g. 1042"}},
        "required": ["order_id"],
        "additionalProperties": False,
    },
    "strict": True,                               # arguments must match the schema
}]

def get_order(order_id):
    return {"order_id": order_id, "status": "packed"}

HANDLERS = {"get_order": get_order}

def answer(question, max_steps=5):
    messages = [{"role": "user", "content": question}]
    for _ in range(max_steps):
        r = client.messages.create(model=MODEL, max_tokens=1500, tools=tools, messages=messages)
        messages.append({"role": "assistant", "content": r.content})
        if r.stop_reason != "tool_use":
            return "".join(b.text for b in r.content if b.type == "text")
        results = []
        for block in r.content:                   # there can be several requests at once
            if block.type != "tool_use":
                continue
            try:
                output, failed = json.dumps(HANDLERS[block.name](**block.input)), False
            except Exception as e:                # tell the model, do not crash
                output, failed = f"{type(e).__name__}: {e}", True
            results.append({"type": "tool_result", "tool_use_id": block.id,
                            "content": output, "is_error": failed})
        messages.append({"role": "user", "content": results})   # all results together
    return "I could not finish this. A colleague will help."

print(answer("Where is my order 1042?"))
```

Four details cause most of the bugs people hit here:

- **Add the assistant's reply to the history** before the results. The API needs to see the request that each result answers.
- **Match the ids.** `tool_use_id` links a result to its request.
- **Answer every request.** If the model asked for three tools, send three results in one message.
- **Send errors back as results.** The model can then fix its arguments or explain the problem. If you raise the exception, the whole conversation dies.

## Writing descriptions that work

The model chooses a tool from its description alone. Treat it as the instruction page for a new colleague.

| Weak | Strong |
| --- | --- |
| `"Gets data"` | "Get the delivery status of one order by its number." |
| No hint about when | "Use it when the customer gives an order number. For refunds, use `get_refund`." |
| `id: string` | "Digits only, for example 1042" |
| 40 small tools | A few tools that each finish a useful job |

Return useful results as well. `"404"` teaches the model nothing. `"No order 1042 for this customer. Order numbers have 4 digits and start with 1."` lets it recover. Trim large results before returning them, because every token goes into the next request.

## Check before you run

The arguments come from a model that may have read text written by a stranger. Treat them like input from the internet. Validate them, and check **who is asking** using your own login session, never an id supplied by the model:

```python
from pydantic import BaseModel, Field, ValidationError

DB = {"1042": {"owner": "asha", "amount": 900}, "1050": {"owner": "ravi", "amount": 4000}}

class RefundArgs(BaseModel):
    order_id: str = Field(pattern=r"^1\d{3}$")
    amount: float = Field(gt=0)

def refund(user, args, approved=False):
    try:
        a = RefundArgs(**args)
    except ValidationError as e:
        return f"error: {e.errors()[0]['loc'][0]} is not valid"
    order = DB.get(a.order_id)
    if order is None or order["owner"] != user:   # user comes from the login, not the model
        return "error: no such order for this customer"
    if a.amount > order["amount"]:
        return f"error: the most that can be refunded is {order['amount']}"
    if a.amount > 500 and not approved:
        return "waiting: a person must approve refunds above 500"
    return f"refunded {a.amount:g}"

print(refund("asha", {"order_id": "1042; DROP TABLE", "amount": 10}))
print(refund("asha", {"order_id": "1050", "amount": 100}))
print(refund("asha", {"order_id": "1042", "amount": 900}))
print(refund("asha", {"order_id": "1042", "amount": 900}, approved=True))
```

```text
error: order_id is not valid
error: no such order for this customer
waiting: a person must approve refunds above 500
refunded 900
```

Read the second line again. Asha asked for Ravi's order, and the tool refused although the arguments were perfectly formed. A prompt that says "only access the user's own orders" is a request. This check is a guarantee.

## Running tools side by side

If a customer asks about three orders, a good model requests all three at once. Run independent, read-only calls in parallel so the user waits for the slowest one instead of the sum:

```python
# env: local
import time
from concurrent.futures import ThreadPoolExecutor

def lookup(order_id):
    time.sleep(0.2)                               # a slow database
    return order_id, "ok"

ids = ["1042", "1043", "1044"]
start = time.perf_counter()
for i in ids:
    lookup(i)
one_by_one = time.perf_counter() - start

start = time.perf_counter()
with ThreadPoolExecutor(max_workers=5) as pool:
    results = list(pool.map(lookup, ids))         # keeps the original order
together = time.perf_counter() - start
print(results)
print("parallel is at least twice as fast:", one_by_one > 2 * together)
```

The browser cannot start threads, which is why this example is marked to run on your own machine.

Do not run actions that change data in parallel unless their order truly does not matter.

## Letting the model choose, or not

By default the model decides whether to use a tool. APIs also let you control this with a **tool choice** setting: *auto* (the model decides), *any* (it must use some tool), a named tool (it must use that one), and *none*. Forcing a tool is useful in a fixed step of a pipeline. In a conversation, leave it on auto, because a forced tool runs even when the customer only said thank you.

Not every model supports every setting together with thinking, so check the documentation for the one you use.

## Design tools around the task, not the database

It is tempting to expose every API endpoint you already have. A model then needs five calls to do one job, and each call is a chance to go wrong. Compare these two sets:

- `get_user`, `list_bookings`, `get_booking`, `get_policy`, `calculate_refund`
- `get_refund_options(booking_id)`

The second does the joining in code, where it is fast, cheap and testable, and returns exactly what the model needs to talk to the customer. A good rule is that one tool should finish one thing a person would describe in a single sentence.

Separate reading from changing as well. Keep `preview_refund` and `issue_refund` as two tools. The first can run freely, and the second can require approval. If one tool does both depending on a flag, you cannot treat them differently.

## Tools or something else?

- **You always need the data?** Fetch it in code before calling the model. A tool call adds a round trip for a decision that is not really a decision.
- **You only want structured data back?** Use structured output.
- **The model must choose whether, which or how many?** Use tools.

## A real use: a data assistant

A manager asks "Which city had the most late buses last week?" Give the model two tools: `list_tables()` and `run_query(sql)`. It looks at the tables, writes a query, reads the rows and answers. The safety work is in your code. Use a database account that can only read, allow one statement, add a row limit and a timeout, and show the SQL next to the answer so that a person can check it. When a query fails, returning the database's own error message usually lets the model repair the query on its next step.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| No step limit | Always cap the loop |
| Raising an exception when a tool fails | Return the error as a result |
| Trusting ids from the model | Check against the logged-in user |
| Vague descriptions | Say what, when, and what the inputs look like |
| Returning a 5,000-row table | Return a summary, or the first rows and a count |
| Using a tool for data you always need | Fetch it first |

## Exercises

1. Add a tool `cancel_order(order_id)` to the scripted loop that works only when the status starts with "packed".
2. Stop the loop when the model asks for the same tool with the same arguments three times.
3. Write a full description for a `search_buses` tool with a source, a destination and a date.

<details><summary>Solution to exercise 1</summary>

```python
ORDERS = {"1042": "packed, leaves tonight", "1043": "delivered"}

def cancel_order(order_id):
    status = ORDERS.get(order_id)
    if status is None:
        return "error: no such order"
    if not status.startswith("packed"):
        return f"error: cannot cancel, the order is {status}"
    ORDERS[order_id] = "cancelled"
    return "cancelled"

print(cancel_order("1042"), "|", cancel_order("1043"), "|", cancel_order("1042"))
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
import json
from collections import Counter

class LoopGuard:
    def __init__(self, limit=3):
        self.seen, self.limit = Counter(), limit

    def allow(self, name, args):
        key = name + json.dumps(args, sort_keys=True)   # the same arguments in any order match
        self.seen[key] += 1
        return self.seen[key] < self.limit

g = LoopGuard()
print([g.allow("get_order", {"order_id": "1042"}) for _ in range(4)])
```

</details>

<details><summary>Solution to exercise 3</summary>

"Search buses between two Indian cities on one date. Use it when the customer wants to travel or compare prices, and only after you know both cities and the date. If any is missing, ask. Returns up to 10 buses sorted by departure, with id, operator, times, price in rupees and free seats. An empty list means no buses that day, so offer to try a nearby date." The inputs would be `source` and `destination` ("City name, e.g. Bhubaneswar") and `date` ("YYYY-MM-DD, today or later").
</details>

```questions
[B] What is tool calling?
The model returns a structured request with a function name and arguments. Your code runs the function and sends the result back, and the model uses it to continue. The model itself never executes anything.
[B] What does a tool definition contain?
A name, a description that says what the tool does and when to use it, and a JSON schema for the inputs. The description matters most, because the model chooses from it.
[B] What should happen when a tool fails?
Return the error to the model as the tool result, with enough detail to recover. It can correct its arguments, try another way or tell the user.
[I] How do you stop a tool loop from running for ever?
Set a maximum number of steps, detect repeated identical calls, and set limits on time and cost. When a limit is hit, return a clear message or hand over to a person.
[I] When should you not use a tool?
When you always need the data, since fetching it first saves a round trip, and when you only need typed output, where structured output is simpler.
[I] How do you handle several tool requests in one reply?
Run independent read-only calls in parallel, keep each request id with its result, and return all results in the next message. Run calls that change data in order.
[A] A user asks the agent for another customer's order. How do you prevent a leak?
Enforce access in the tool, using the identity from the authenticated session rather than any value the model supplies. The tool returns the same "no such order" for missing and forbidden ids so that it does not confirm they exist. Prompt rules are only a second layer.
[A] An agent has 60 tools and picks the wrong one. What do you do?
Merge overlapping tools and sharpen descriptions, including when not to use each. Then load only relevant tools per request, by routing or by searching tool descriptions, or split them among specialised agents. Measure tool-choice accuracy on a labelled set so you can see whether each change helped.
```

```quiz
[
  {"q": "Who runs the function in a tool call?", "options": ["The model", "Your code", "The provider, always"], "answer": 1, "why": "The model only asks. Your code decides and executes."},
  {"q": "The model asked for three tools. What do you send next?", "options": ["One result", "Three results, each with its id", "A new question"], "answer": 1, "why": "Every request must be answered."},
  {"q": "Where should you check that an order belongs to the user?", "options": ["In the prompt", "In the tool code, from the login session", "In the description"], "answer": 1, "why": "Only code can guarantee it."}
]
```
