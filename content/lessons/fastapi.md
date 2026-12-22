A model that runs only in your notebook helps nobody. To let a website, a phone app or another team use it, you put it behind an **API**. **FastAPI** is the most common way to do that in Python, and it is built on something you already know: functions with type hints.

## The problem it solves

Your colleague writes a website in JavaScript. She cannot import your Python function. But she can send a request over the network and read the answer. An API defines what she may ask, in which form, and what comes back.

**An analogy.** A restaurant has a menu, a waiter and a kitchen. The menu lists what you can order. The waiter checks that the order makes sense ("we do not have size XXL") and carries it to the kitchen. The guests never enter the kitchen. FastAPI writes the menu and plays the waiter. You only cook.

## Requests in one minute

A request has a **method** (what to do), a **path** (with what), and often a **body** with data as JSON. The answer has a **status code** and usually a body as well.

| Method | Meaning | | Status | Meaning |
| --- | --- | --- | --- | --- |
| GET | Read | | 200, 201 | Worked, created |
| POST | Create or run something | | 400, 422 | Your request is wrong |
| PUT, PATCH | Change | | 401, 403 | Who are you? You may not |
| DELETE | Remove | | 404 | Not found |
| | | | 500 | The server has a bug |

The first digit tells the story: 2 is good, 4 is the caller's fault, 5 is ours.

## The first API

```bash
pip install "fastapi[standard]"
fastapi dev main.py          # starts a server on http://127.0.0.1:8000 and reloads on changes
```

```python
# env: local
# file: main.py
from fastapi import FastAPI

app = FastAPI(title="Bus helper")

@app.get("/health")
def health():
    return {"status": "ok"}

@app.get("/fares/{city}")
def fare(city: str, seats: int = 1):
    prices = {"puri": 120, "cuttack": 60}
    return {"city": city, "total": prices.get(city, 0) * seats}
```

- `@app.get("/health")` connects a path with the function below it.
- `{city}` in the path becomes the parameter `city`.
- `seats` is not in the path, so it is read from the **query**: `/fares/puri?seats=3`.
- `seats: int` is more than a hint here. FastAPI converts the text "3" into the number 3, and refuses "three".
- A returned dictionary becomes JSON by itself.

You can test without starting a server. FastAPI brings a test client that calls the app directly:

```python
# env: local
# file: try_main.py
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)
print(client.get("/health").json())
print(client.get("/fares/puri?seats=3").json())
r = client.get("/fares/puri?seats=three")
print(r.status_code, r.json()["detail"][0]["msg"])
```

```text
{'status': 'ok'}
{'city': 'puri', 'total': 360}
422 Input should be a valid integer, unable to parse string as an integer
```

You wrote no check, and still the wrong input was refused with a clear message. Now open `http://127.0.0.1:8000/docs` in a browser. FastAPI has built an interactive page from your type hints, where your colleague can read and try out everything.

## Checking the body with Pydantic

For anything larger than two values, describe the data as a class:

```python
# env: local
# file: tickets.py
from typing import Literal
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

app = FastAPI()
tickets = {}

class TicketIn(BaseModel):                    # what the caller may send
    message: str = Field(min_length=3, max_length=2000)
    priority: Literal["low", "high"] = "low"

class TicketOut(BaseModel):                   # what we give back
    id: int
    message: str
    priority: str

@app.post("/tickets", status_code=201, response_model=TicketOut)
def create(ticket: TicketIn):
    new_id = len(tickets) + 1
    tickets[new_id] = {"id": new_id, "internal_note": "secret", **ticket.model_dump()}
    return tickets[new_id]                    # response_model removes internal_note

@app.get("/tickets/{ticket_id}", response_model=TicketOut)
def read(ticket_id: int):
    if ticket_id not in tickets:
        raise HTTPException(404, detail="No such ticket")
    return tickets[ticket_id]
```

```python
# env: local
# file: try_tickets.py
from fastapi.testclient import TestClient
from tickets import app

client = TestClient(app)
r = client.post("/tickets", json={"message": "My bus was late", "priority": "high"})
print(r.status_code, r.json())
r = client.post("/tickets", json={"message": "x", "priority": "urgent"})
print(r.status_code, [e["loc"][-1] for e in r.json()["detail"]])
r = client.get("/tickets/99")
print(r.status_code, r.json())
```

```text
201 {'id': 1, 'message': 'My bus was late', 'priority': 'high'}
422 ['message', 'priority']
404 {'detail': 'No such ticket'}
```

Use **separate classes for input and output**. The input class says what callers are allowed to set. The output class is a filter: `internal_note` never leaves the server, although we returned the whole dictionary. Many data leaks happen because somebody added a field to a table and it suddenly appeared in the API.

## Dependencies: things many endpoints need

Nearly every endpoint needs a user, a database or a setting. With `Depends`, you describe once how to get it:

```python
# env: local
from typing import Annotated
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.testclient import TestClient

app = FastAPI()
USERS = {"token-asha": "asha"}

def current_user(authorization: Annotated[str, Header()] = ""):
    user = USERS.get(authorization.removeprefix("Bearer "))
    if user is None:
        raise HTTPException(401, "Please log in")
    return user

User = Annotated[str, Depends(current_user)]

@app.get("/me")
def me(user: User):                           # runs only if current_user succeeded
    return {"user": user}

client = TestClient(app)
print(client.get("/me").status_code)
print(client.get("/me", headers={"Authorization": "Bearer token-asha"}).json())

app.dependency_overrides[current_user] = lambda: "test-user"      # in tests: replace it
print(client.get("/me").json())
```

```text
401
{'user': 'asha'}
{'user': 'test-user'}
```

The last lines show the second benefit. In a test, you can replace the login, the database or the language model by a simple stand-in, without touching the endpoint.

## Serving a model

Loading a model takes seconds, so do it **once at the start** and not for each request. The `lifespan` function runs before the first request and after the last one:

```python
# env: local
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.testclient import TestClient
from pydantic import BaseModel
from sklearn.linear_model import LogisticRegression

@asynccontextmanager
async def lifespan(app):
    app.state.model = LogisticRegression().fit([[1], [2], [8], [9]], [0, 0, 1, 1])   # load yours here
    print("model ready")
    yield                                     # the app runs here
    print("shutting down")

app = FastAPI(lifespan=lifespan)

class Input(BaseModel):
    hours: float

@app.post("/predict")
def predict(x: Input, request: Request):      # def, not async def: see below
    p = request.app.state.model.predict_proba([[x.hours]])[0, 1]
    return {"pass_probability": round(float(p), 2)}

with TestClient(app) as client:               # "with" runs the lifespan function
    print(client.post("/predict", json={"hours": 7}).json()["pass_probability"] > 0.5)
```

```text
model ready
True
shutting down
```

Notice `float(p)`. NumPy numbers cannot be turned into JSON, so convert them to normal Python numbers first.

## def or async def?

This decides whether your service stays responsive under load:

- **`async def`** runs on the main event loop. Use it when the function *waits* with `await`, as for a language model API or an async database driver.
- **`def`** runs in a separate thread. Use it for normal blocking code and for calculations of moderate length.

The dangerous mixture is `async def` with **blocking** code inside, such as `time.sleep`, `requests.get` or a long prediction. While it runs, the *whole server* stands still, and all other users wait. If you are not sure, use plain `def`.

## Streaming an answer

For chat, users should see words as they arrive. Return a generator:

```python
# env: local
import asyncio
from fastapi import FastAPI
from fastapi.responses import StreamingResponse
from fastapi.testclient import TestClient

app = FastAPI()

async def words(question):                    # stands in for a streaming model call
    for w in ["Refunds ", "take ", "five ", "days."]:
        await asyncio.sleep(0.01)
        yield f"data: {w}\n\n"                # the format of server-sent events

@app.get("/chat")
async def chat(q: str):
    return StreamingResponse(words(q), media_type="text/event-stream")

with TestClient(app).stream("GET", "/chat", params={"q": "refund?"}) as r:
    print([line[6:] for line in r.iter_lines() if line])
```

```text
['Refunds ', 'take ', 'five ', 'days.']
```

## A project that can grow

One file is fine for five endpoints. For thirty, split it by topic. `APIRouter` works like a small app that you attach to the main one:

```text
app/
  main.py            creates the app and attaches the routers
  routers/tickets.py the endpoints: read the request, call a service, return
  services/refunds.py the business rules: plain Python, no FastAPI in it
  models.py          Pydantic classes
  settings.py        settings from environment variables
tests/
```

The important line runs between *routers* and *services*. An endpoint should only translate between the network and your code. The rules belong in plain functions, which you can test without any server and reuse in a script. If you find a calculation of twenty lines in an endpoint, move it.

## Before you go live

- **Limits**: a maximum length for texts and files, a timeout for calls to other services, and a rate limit per user. A public endpoint that calls a paid model without a limit is an open wallet.
- **CORS**: allow only your own website's address. `allow_origins=["*"]` together with cookies is a mistake.
- **Secrets** in environment variables, never in code.
- **Health check**: an endpoint like `/health`, so that the hosting platform can see whether the service is alive.
- **Several workers**: `fastapi run main.py --workers 4` uses more processor cores. Each worker loads its own copy of the model, so watch the memory.

## In the interview: how it sounds

**Interviewer:** "How would you serve a model that takes 30 seconds per request?"

**You:** "Not inside the request. Connections time out, and a few users would block everything. I would accept the job, put it in a queue and return an id with status 202. A separate worker process takes jobs from the queue. The client asks for the state with the id, or gets a message when it is done."

**Interviewer:** "And if it takes 200 milliseconds?"

**You:** "Then I answer directly, from a normal `def` endpoint so the event loop stays free. If many requests come at once, I collect them for a few milliseconds and predict them as one batch, because a GPU handles 16 inputs almost as fast as one."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Loading the model in each request | Load it once in `lifespan` |
| Blocking code in `async def` | Use `def`, or an async library |
| Returning database rows directly | A `response_model` as a filter |
| Status 200 with `{"error": ...}` | `HTTPException` with a proper code |
| Storing data in a global dictionary | It disappears on restart, and each worker has its own. Use a database |

Keep one test for each row of this table. A test client call takes milliseconds, so a small set of such tests can run every time somebody changes the code, long before a user finds the problem.

## Exercises

1. Add `GET /tickets?priority=high` that returns only the matching tickets.
2. Why does a request with a missing field return 422 and not 500?
3. Two workers run your app with the global `tickets` dictionary. What will users notice?

<details><summary>Solution to exercise 1</summary>

```python
# env: local
from fastapi import FastAPI
from fastapi.testclient import TestClient

app = FastAPI()
TICKETS = [{"id": 1, "priority": "low"}, {"id": 2, "priority": "high"}]

@app.get("/tickets")
def list_tickets(priority: str | None = None, limit: int = 20):
    found = [t for t in TICKETS if priority is None or t["priority"] == priority]
    return found[:limit]

client = TestClient(app)
print(client.get("/tickets?priority=high").json(), len(client.get("/tickets").json()))
```

A list endpoint should always have a limit. One day there will be a million tickets.
</details>

<details><summary>Solution to exercise 2</summary>

The data was checked before your function ran. The mistake is in the request, so the code starts with 4. A code of 500 would mean that the server has a bug, and it would wake up the wrong person at night.
</details>

<details><summary>Solution to exercise 3</summary>

Each worker has its own memory. A ticket created by one worker is unknown to the other, so users see "No such ticket" about half of the time. Shared data belongs in a database or in Redis.
</details>

```questions
[B] What is an API endpoint?
A combination of a method and a path, such as POST /tickets, that a program can call over the network to read data or trigger an action.
[B] What do the status codes 200, 404, 422 and 500 mean?
Success, not found, the input failed validation, and an error inside the server.
[B] What does Pydantic do in FastAPI?
It describes the expected data as classes, converts and checks the input, produces clear error messages, and filters the output.
[I] When do you use async def and when def?
async def when the function awaits non-blocking calls, such as a model API. def for blocking code, because FastAPI then runs it in a thread. Blocking code in async def stops the whole event loop.
[I] What is dependency injection good for?
Shared things such as the user, a database session or a client are declared once and handed to each endpoint that asks for them. In tests they can be replaced.
[I] Why use a separate response model?
It fixes what leaves the server, removes internal fields, documents the answer, and keeps the API stable when the database changes.
[A] How do you design an API for jobs that take minutes?
POST accepts the job, stores it, puts it into a queue and returns 202 with an id. Workers process the queue with retries and idempotency. GET on the id returns the state and later the result. Add webhooks or server-sent events for notification, and an expiry for results.
[A] How do you change an API without breaking its users?
Adding optional fields is safe. Removing or changing the meaning of fields is not, so publish a new version beside the old one, for example /v2, measure who still uses the old one, announce a date, and only then switch it off. Contract tests catch accidental changes.
```

```quiz
[
  {"q": "Where should a large model be loaded?", "options": ["In each request", "Once at startup", "In the browser"], "answer": 1, "why": "Loading takes seconds, and it only has to happen once."},
  {"q": "time.sleep(5) runs in an async def endpoint. What happens?", "options": ["Only this request waits", "All requests of this worker wait", "FastAPI raises an error"], "answer": 1, "why": "The event loop is blocked."},
  {"q": "What does response_model do?", "options": ["Speeds up the answer", "Filters and documents what is returned", "Chooses the AI model"], "answer": 1, "why": "Fields that are not in the class are removed."}
]
```
