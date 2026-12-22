"It works on my computer" is the most expensive sentence in software. A **container** packs your program together with Python, all libraries and the settings it needs. The package then runs the same way on your laptop, on a colleague's computer and in the cloud. In this lesson you pack a real model service.

## The problem it solves

Your model service needs Python 3.13, scikit-learn 1.10 and a system library. The server has Python 3.9 and another program that needs an old scikit-learn. You install, something else breaks, you repair it, and next week the same thing happens on the second server.

**An analogy.** Before shipping containers existed, each ship was loaded by hand: sacks, barrels and boxes, each one different. Then someone invented a steel box of a standard size. The crane does not care if it holds bananas or motorbikes. A software container is that box. The server only needs to know how to start *a container* and nothing about Python.

## The words

| Word | Meaning | Compare with |
| --- | --- | --- |
| **Dockerfile** | The instructions for building | A recipe |
| **Image** | The finished, unchangeable package | A frozen meal |
| **Container** | A running image | The meal on the table |
| **Registry** | A store for images, such as Docker Hub | The freezer of the shop |
| **Layer** | One step of the build, stored separately | One line of the recipe, already done |

A container is not a virtual machine. It does not bring its own operating system core, so it starts in a second or less and needs little extra memory.

## The service

Four files. First, a script that trains a small model, so that you have something to pack:

```python
# env: local
# file: train.py
import joblib, numpy as np
from sklearn.linear_model import LogisticRegression

rng = np.random.default_rng(0)
X = np.c_[rng.integers(1, 60, 1000), rng.poisson(1.5, 1000)]
y = (rng.random(1000) < 1 / (1 + np.exp(1 + 0.05 * X[:, 0] - 0.8 * X[:, 1]))).astype(int)
joblib.dump(LogisticRegression().fit(X, y), "model.joblib")
print("model saved")
```

The service loads the model once at the start, as you learned in the FastAPI lesson:

```python
# env: docs
# file: app/main.py
import os
from contextlib import asynccontextmanager

import joblib
from fastapi import FastAPI, Request
from pydantic import BaseModel, Field


@asynccontextmanager
async def lifespan(app):
    app.state.model = joblib.load(os.environ.get("MODEL_PATH", "model.joblib"))
    yield


app = FastAPI(lifespan=lifespan)


class Customer(BaseModel):
    months: int = Field(ge=0)
    calls: int = Field(ge=0)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/predict")
def predict(c: Customer, request: Request):
    p = request.app.state.model.predict_proba([[c.months, c.calls]])[0, 1]
    return {"risk": round(float(p), 2)}
```

`requirements.txt` lists the libraries. The scikit-learn version is fixed, because a model saved with one version may not load, or may behave differently, with another:

```text
fastapi
uvicorn
scikit-learn==1.10.0
joblib
```

## The Dockerfile

```dockerfile
FROM python:3.13-slim AS build
WORKDIR /build
COPY requirements.txt .
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt

FROM python:3.13-slim
RUN useradd --create-home --uid 10001 app
WORKDIR /srv
COPY --from=build /install /usr/local
COPY model.joblib .
COPY app ./app
USER 10001
EXPOSE 8000
HEALTHCHECK CMD python -c "import urllib.request as u; u.urlopen('http://127.0.0.1:8000/health')"
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

Read it line by line:

- **`FROM python:3.13-slim`** starts from a ready image with Python. `slim` leaves out compilers and manuals.
- **`AS build` and the second `FROM`** make this a *multi-stage build*. The first stage installs the libraries. The second starts fresh and copies only the result. Tools that are only needed for building never reach production.
- **`COPY requirements.txt` before the code.** This is about speed; see the next section.
- **`USER 10001`**: the program does not run as administrator. If attackers find a hole in your service, they only get a user without rights.
- **`HEALTHCHECK`** asks the service regularly if it is alive.
- **`CMD`** is the program that starts. `--host 0.0.0.0` is needed: with `127.0.0.1` the service would only listen *inside* the container, and nobody could reach it. This is the classic first mistake.

One more file, `.dockerignore`, keeps things out of the package:

```text
.git
.venv
__pycache__
*.csv
.env
```

Without it, `COPY` can put your `.env` with passwords into the image. Anyone who can download the image can read it.

## Build and run

```bash
python train.py
docker build -t churn:1 .
docker run --rm -p 8000:8000 --memory 512m churn:1
```

`-p 8000:8000` connects a port of your computer (left) with a port in the container (right). In a second window:

```bash
curl -X POST localhost:8000/predict -H "content-type: application/json" -d '{"months": 3, "calls": 4}'
```

```text
{"risk":0.91}
```

These answers come from a real run of exactly these files. A new customer with four complaints is likely to leave.

## Layers: why the order matters

Docker stores the result of each line. At the next build, it reuses everything up to the first line that changed. We changed one line in `main.py` and built again:

| | First build | After a change in the code |
| --- | --- | --- |
| Good order (libraries first, code last) | 29 seconds | 0.6 seconds |
| Bad order (`COPY . .` before `pip install`) | 29 seconds | 29 seconds, every time |

The rule: **what changes rarely goes to the top, what changes often goes to the bottom.** Libraries change once a month, the model once a week, the code ten times a day.

## Keeping images small

Our library layer has 296 MB, mostly scikit-learn, SciPy and NumPy. With PyTorch and its GPU parts, it can be 6 GB or more. Size matters: a new server has to download the image before it can help, and that is exactly the moment when you are under load. What helps:

- For a service that only calculates on the processor, install the CPU version of PyTorch. It is several times smaller.
- Do not install Jupyter, test tools and plotting libraries in the service image.
- Convert the model to **ONNX** and run it with `onnxruntime`. Then you do not need the training library at all.
- `docker history churn:1` shows the size of each layer. Look there first instead of guessing.

## Where does the model go?

| In the image | Loaded at the start |
| --- | --- |
| One package, everything fits together | Code and model are released separately |
| Good up to some hundred MB | Needed for large models |
| New model means a new image | New model means a restart |

For small models, put it into the image. For language models with many GB, keep the weights in object storage or on a mounted disk (`-v /models:/models`) and pass the path with an environment variable. The code above is ready for that: it reads `MODEL_PATH`.

## Settings and secrets

The same image must run in test and production, so nothing that differs between them may be inside. Pass it from outside:

```bash
docker run -e MODEL_PATH=/models/churn-7.joblib -v ./models:/models:ro churn:1
```

Never write a password into the Dockerfile, not even in a line that you delete later. Each layer is stored, so the deleted secret is still readable in the history.

## Several containers together

A service often needs a database. **Docker Compose** describes all parts in one file and starts them with `docker compose up`:

```yaml
services:
  api:
    build: .
    ports: ["8000:8000"]
    environment:
      DATABASE_URL: postgresql://app:${DB_PASSWORD}@db:5432/churn
    depends_on:
      db: {condition: service_healthy}
  db:
    image: postgres:18
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_DB: churn
    volumes: ["dbdata:/var/lib/postgresql"]
    healthcheck:
      test: ["CMD", "pg_isready", "-U", "app"]
      interval: 3s
volumes:
  dbdata:
```

Inside this small network, the service name is the address: the API finds the database at `db`. The *volume* `dbdata` keeps the data when the container is deleted. Without a volume, everything a container writes is gone with it. Compose is great for development and small servers. For many servers, you need Kubernetes, the next lesson.

## In the interview: how it sounds

**Interviewer:** "Your image has 8 GB and each deployment takes ten minutes. What do you do?"

**You:** "I look at the layers with `docker history`. Typical findings are the GPU version of PyTorch in a CPU service, training tools, and the model itself. I use a multi-stage build, install the CPU version, move large weights to a mounted volume, and order the layers so that a code change only sends a few kilobytes."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| The service listens on 127.0.0.1 | `--host 0.0.0.0` |
| `python:latest` as the base | A fixed version, otherwise the base changes silently |
| Running as root | Create a user and use `USER` |
| Training and serving in one image | Two images with different libraries |
| Data written into the container | A volume, a database or object storage |

## Exercises

1. Why does `docker run churn:1` without `-p` start correctly but does not answer in the browser?
2. The model file is copied before the code. What would change if the code came first?
3. Write a check that finds libraries without a fixed version in a requirements file.

<details><summary>Solution to exercise 1</summary>

The service runs and listens on port 8000 *inside* the container. Without `-p`, no port of your computer leads there. You can prove that it works with `docker exec <name> python -c "..."`, which runs a command inside.
</details>

<details><summary>Solution to exercise 2</summary>

Every code change would also copy the model again. With a file of a few kilobytes, nobody notices. With 500 MB, each build and each upload gets slow, although the model did not change.
</details>

<details><summary>Solution to exercise 3</summary>

```python
def loose(text):
    lines = [l.split("#")[0].strip() for l in text.splitlines()]
    return [l for l in lines if l and "==" not in l]

print(loose("fastapi\nscikit-learn==1.10.0\n# a comment\nnumpy>=2"))
```

`numpy>=2` is not fixed either: next month it may install something else. In real projects, let a tool create a complete lock file.
</details>

```questions
[B] What is the difference between an image and a container?
An image is the finished, unchangeable package. A container is a running copy of it. Many containers can run from one image.
[B] What is a Dockerfile?
A text file with the steps to build an image: the base, files to copy, commands to run, and the program to start.
[B] What does -p 8000:80 do?
It connects port 8000 of the host with port 80 in the container.
[I] How does the layer cache work and how do you use it?
Each instruction creates a layer that is reused until something in it or before it changes. So copy rarely changed files first, install libraries, and copy the code last.
[I] What is a multi-stage build?
A Dockerfile with several FROM lines. Tools are used in an early stage, and only the result is copied into a small final image.
[I] Why should a container not run as root?
A break-in into the program then gives full rights in the container and makes it easier to reach the host. A normal user limits the damage.
[A] How do you ship a model with 20 GB of weights?
Keep it out of the image. Store it versioned in object storage, load it onto a local disk or shared volume before the service becomes ready, check a hash, and cache it per machine so that new copies start quickly.
[A] A secret was committed in an image layer and removed in the next one. Is it safe?
No, the earlier layer still contains it. Replace the secret at once, rebuild without it, delete the old images, and use build secrets or variables at runtime in future.
```

```quiz
[
  {"q": "Why copy requirements.txt before the code?", "options": ["Python needs it", "The library layer is then reused when only the code changes", "For security"], "answer": 1, "why": "It turns 29 seconds into less than one."},
  {"q": "Where should a database password be?", "options": ["In the Dockerfile", "In the image", "Passed in from outside at the start"], "answer": 2, "why": "Images can be read by anyone who can download them."},
  {"q": "A container is deleted. What happens to files written inside it?", "options": ["They are gone unless a volume was used", "They stay on the host", "They go back into the image"], "answer": 0, "why": "The image itself never changes."}
]
```
