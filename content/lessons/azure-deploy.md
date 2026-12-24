Your project runs on your laptop. In an interview, you can say so, or you can open an address in the browser and let the other person try it. This lesson puts the "Delay forecast" from [Project 3](#py-project-ml-service) on Azure, in a way that costs nothing or nearly nothing, and it shows how to release a second version and go back.

**What was checked and what was not.** The Python parts on this page were run. The Azure commands were checked with the real command line program (version 2.94.1, December 2026) and with Microsoft's documentation, but **not** run in a real Azure account. Prices and free amounts change, so look at the price page before you begin.

## The problem it solves

Two fears stop people from putting a project online. "It is too complicated" and "I will get a bill for 500 euros". The second fear is reasonable. In a cloud, you do not buy a thing. You start a meter.

**An analogy.** You can rent a car and leave it in front of the door. It costs money every hour, also at night. Or you call a taxi. You pay for the ride, and while you sleep, you pay nothing. A normal server is the rented car. **Azure Container Apps** can work like a taxi: while nobody calls your service, no container runs. This is called **scale to zero**. For a portfolio project, which gets ten visitors a week, it is exactly right.

There is a price for it: the first visitor after a pause must wait until the taxi arrives. Your container has to start and load the model.

## The words

| Azure | What it is | Google Cloud | AWS |
| --- | --- | --- | --- |
| Subscription | The account that gets the bill | Billing account and project | Account |
| **Resource group** | A folder for things that belong together. Delete the folder, and everything in it is gone | Project | Tags or a stack |
| Container registry | A store for images | Artifact Registry | ECR |
| **Container app** | Your running service with an address | Cloud Run service | ECS Express Mode |
| Revision | One released version that never changes | Revision | Service deployment |
| Replica | One running copy of a revision | Instance | Task |

Learn one of the three columns well. The ideas move with you, only the names change. (In many texts you will read about AWS App Runner. Since April 2026, it takes no new customers.)

## What can it cost?

In Container Apps, you pay for the seconds in which a container runs, by processor and by memory. Each month, a free amount comes first: 180,000 processor seconds, 360,000 gigabyte seconds and 2 million requests. Let us calculate before we start anything:

```python
FREE_CPU, FREE_GB = 180_000, 360_000                # seconds per month, checked on 24 December 2026
CPU, GB = 0.000024, 0.000003                        # dollars per second in a US region. Look up yours

def month(hours, copies=1, cpu=0.5, gb=1.0):
    seconds = hours * 3600 * copies
    pay = max(0, seconds * cpu - FREE_CPU) * CPU + max(0, seconds * gb - FREE_GB) * GB
    return seconds * cpu / FREE_CPU, pay

visits = 100 * 6 / 60                               # 100 visits, each keeps the container awake for about 6 minutes
for name, hours, copies in [("100 visits, sleeps in between", visits, 1),
                            ("awake all month, 1 copy", 730, 1),
                            ("awake all month, 10 copies", 730, 10)]:
    share, dollars = month(hours, copies)
    print(f"{name:30} {share:7.0%} of the free amount   {dollars:6.2f} dollars")
```

```text
100 visits, sleeps in between      10% of the free amount     0.00 dollars
awake all month, 1 copy           730% of the free amount    34.02 dollars
awake all month, 10 copies       7300% of the free amount   388.80 dollars
```

Look at the last two lines. The *default* of Container Apps is up to **10** copies. If a stupid program calls your address without a break for a month, a limit of 10 costs more than ten times as much as a limit of 1. So the most important number of this whole lesson is one option: `--max-replicas 1`.

## Four brakes, and which of them really brakes

| Brake | What it does | Does it stop the cost? |
| --- | --- | --- |
| `--max-replicas 1` | Never more than one copy | **Yes.** You know the worst case in advance |
| `--min-replicas 0` | No copy while nobody calls | **Yes**, for a quiet project |
| **Budget** with an alert | Sends you an email | **No.** It only tells you, and the numbers arrive hours later |
| **Spending limit** of a free account | Switches everything off when the credit is used up | **Yes**, but only as long as you have this kind of account |

Many people believe that a budget is a limit. It is a smoke detector and not a fire brigade. You want one anyway.

A new free account comes with a credit for the first 30 days and with the spending limit. If you continue after that with pay-as-you-go, **the limit is gone**, and only the other three brakes are left. Students get an account without a credit card (*Azure for Students*).

## Step 1: make the service ready to live in a container

On a laptop, the service writes each prediction into the file `predictions.jsonl`. In the container of the [Docker lesson](#py-docker-ai), the program runs as a user without rights. We tried exactly this: the old service, started by a user who may read the folder but not write to it.

```bash
curl -s http://localhost:8901/health
curl -s -w ' %{http_code}\n' -X POST http://localhost:8901/predict \
  -H 'content-type: application/json' -d '{"hour": 18, "km": 120, "rain_mm": 12}'
```

```text
{"status":"ok","version":"v1"}
Internal Server Error 500
```

The health check is green, and every prediction fails. This is a classic. And even if the program were allowed to write, the file would not survive: when a container stops, its disk is thrown away, and ours stops after each quiet period.

The rule for containers: **write logs to the screen**, and let the platform collect them. Results that you must keep go into a database. Here is the new `service.py`:

```python
# env: local
# file: service.py
import json, os, time, uuid
from contextlib import asynccontextmanager

import joblib
import pandas as pd
from fastapi import FastAPI, Request
from pydantic import BaseModel, Field

from features import features

RELEASE = os.environ.get("RELEASE", "local")                  # set by the platform, see step 3

@asynccontextmanager
async def lifespan(app):
    app.state.bundle = joblib.load("model.joblib")
    app.state.bundle["model"].predict_proba(features(pd.DataFrame([{"hour": 8, "km": 60, "rain_mm": 0}])))   # one try at the start
    yield

app = FastAPI(title="Delay forecast", lifespan=lifespan)

class Trip(BaseModel):
    hour: int = Field(ge=0, le=23)
    km: float = Field(gt=0, le=2000)
    rain_mm: float = Field(ge=0, le=500)

@app.get("/health")
def health(request: Request):
    return {"status": "ok", "release": RELEASE, "model": request.app.state.bundle["version"]}

@app.post("/predict")
def predict(trip: Trip, request: Request):
    bundle = request.app.state.bundle
    risk = float(bundle["model"].predict_proba(features(pd.DataFrame([trip.model_dump()])))[0, 1])
    record = {"event": "prediction", "id": str(uuid.uuid4()), "time": time.time(), "release": RELEASE,
              "model": bundle["version"], **trip.model_dump(), "risk": round(risk, 3)}
    print(json.dumps(record), flush=True)                     # one line of JSON per prediction, to the screen
    return {"id": record["id"], "risk": record["risk"], "message": "Plan extra time" if risk > 0.5 else "Probably on time"}
```

Three things changed:

- **The log goes to the screen.** `flush=True` sends each line at once. Otherwise lines can get lost when the container stops.
- **One try at the start.** If the model file is missing or broken, the service does not start at all. A version that does not start never gets visitors, and the old one stays.
- **`RELEASE`** says which version is answering. You will need it in step 5.

The same test with the new file, again as a user without rights:

```text
{"status":"ok","release":"1","model":"v1"}
{"id":"42f156c7-4f5f-485d-b640-41631416b522","risk":0.399,"message":"Probably on time"} 200
```

and in the log:

```text
{"event": "prediction", "id": "42f156c7-4f5f-485d-b640-41631416b522", "time": 1798094712.7758157, "release": "1", "model": "v1", "hour": 18, "km": 120.0, "rain_mm": 12.0, "risk": 0.399}
```

## Step 2: build the image on GitHub

The Dockerfile copies only what the service needs:

```dockerfile
# file: Dockerfile
FROM python:3.13-slim
RUN useradd --create-home --uid 10001 app
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY features.py service.py model.joblib ./
USER 10001
EXPOSE 8000
CMD ["uvicorn", "service:app", "--host", "0.0.0.0", "--port", "8000"]
```

with these libraries:

```text
# file: requirements.txt
fastapi
uvicorn
scikit-learn==1.10.0
pandas
joblib
```

Let GitHub build the image instead of your laptop. This has three advantages. The tests run before each build. You need no Docker on your computer. And the processor is right: Container Apps runs only images for **linux/amd64**, but a Mac with an M chip builds for ARM by default, and such an image does not start.

```yaml
# file: .github/workflows/release.yml
name: release
on:
  push:
    branches: [main]

jobs:
  image:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    permissions:
      contents: read
      packages: write
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-python@v6
        with:
          python-version: "3.13"
      - run: pip install -r requirements.txt pytest httpx
      - run: python train.py            # saves model.joblib only if the model beats the simple rule
      - run: python -m pytest -q
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/build-push-action@v6
        with:
          context: .
          push: true
          tags: ghcr.io/${{ github.repository_owner }}/delays:${{ github.run_number }}
```

If the new model is worse than the rule, `model.joblib` does not exist, `COPY` fails, and there is no image. The gate of the project now protects the release.

Training and service use the **same** `requirements.txt`. We learned this the hard way: a model file that we had trained in a larger environment did not load in the small one (`No module named 'pyarrow'`), because the table inside it had been saved with the help of a library that the service does not have.

The number at the end (`:1`, `:2`) is the number of the run, so each image leads you back to one commit.

The image is now in GitHub's own registry, `ghcr.io`. For container images, this is free at the moment. After the first run, open your profile on GitHub → *Packages* → *delays* → *Package settings*, and make the package **public**, so that Azure can get it without a password. This cannot be taken back. It is fine here because the image contains nothing secret: only your code and a model of invented buses.

## Step 3: start it on Azure

Install the Azure CLI, and log in. The names in capital letters are variables of the shell:

```bash
# env: docs
az login
az account show --query "{name:name, state:state}" -o table
az provider register --namespace Microsoft.App
az provider register --namespace Microsoft.OperationalInsights

GROUP=rg-delays
PLACE=centralindia
az group create --name $GROUP --location $PLACE --tags project=delays delete-after=2027-03-31
az containerapp env create --name env-delays --resource-group $GROUP --location $PLACE
```

Read the answer of `az account show` before you go on. If you use Azure at work, make sure that this is **not** the subscription of your company.

`provider register` switches on a service for your account and is needed only once. Then come the resource group and the *environment*, a kind of house for your apps. Azure also creates a place for the logs, and the first 5 GB of logs per month are free. Now the app itself:

```bash
# env: docs
az containerapp create --name delays --resource-group $GROUP --environment env-delays \
  --image ghcr.io/YOUR-NAME/delays:1 \
  --target-port 8000 --ingress external \
  --cpu 0.5 --memory 1.0Gi \
  --min-replicas 0 --max-replicas 1 \
  --revisions-mode multiple --revision-suffix r1 \
  --env-vars RELEASE=1

URL=https://$(az containerapp show --name delays --resource-group $GROUP \
  --query properties.configuration.ingress.fqdn -o tsv)
curl -s $URL/health
```

- **`--ingress external`** gives the app a public address with HTTPS. The certificate is included.
- **`--cpu 0.5 --memory 1.0Gi`**: only certain pairs are allowed, always 1 processor to 2 GB. Our service needed about 200 MB of memory in our test, so 1 GB is enough.
- **`--min-replicas 0 --max-replicas 1`** are the two brakes.
- **`--revisions-mode multiple`** lets two versions live side by side. We need it in step 5.

Open `$URL/docs` in the browser. FastAPI made a page there on which everybody can try the service. This is the address for your CV.

The first call after a quiet time takes longer, because the container must start. In our test, the program alone needed about two seconds until it answered. Azure adds the time for getting and starting the image. After the last request, the container stays awake for about five minutes and then goes to sleep. Open the page yourself five minutes before an interview.

## Step 4: the alarm

Create the budget now, not after the first surprise. In the Azure portal: **Subscriptions** → your subscription → **Budgets** → **Add**. A good start: 5 euros per month, an email at 50% of the *actual* cost and one at 100% of the *forecast*.

Costs show up in Azure 8 to 24 hours later, and the budget is compared once a day. So the email can come a day after the mistake. With `--max-replicas 1`, one day costs about a dollar. This is why the real brake is so important.

## Step 5: a second version, and the way back

You have improved the features, the tests are green, and GitHub has built image number 2. First nail the traffic to version 1, then bring in version 2 next to it:

```bash
# env: docs
az containerapp ingress traffic set --name delays --resource-group $GROUP \
  --revision-weight delays--r1=100

az containerapp update --name delays --resource-group $GROUP \
  --image ghcr.io/YOUR-NAME/delays:2 --revision-suffix r2 --set-env-vars RELEASE=2

az containerapp revision label add --name delays --resource-group $GROUP \
  --label next --revision delays--r2
az containerapp revision list --name delays --resource-group $GROUP -o table
```

Version 2 runs now, but no visitor sees it. With the label, it has its own address: `https://delays---next.` and then the rest of your address. Try it there. `/health` must say `"release": "2"`. Then give it a tenth of the visitors, and later everything:

```bash
# env: docs
az containerapp ingress traffic set --name delays --resource-group $GROUP \
  --revision-weight delays--r1=90 delays--r2=10

az containerapp ingress traffic set --name delays --resource-group $GROUP \
  --revision-weight delays--r1=0 delays--r2=100
```

And if version 2 is wrong? **The way back is the same command with the numbers exchanged:**

```bash
# env: docs
az containerapp ingress traffic set --name delays --resource-group $GROUP \
  --revision-weight delays--r1=100 delays--r2=0
```

Nothing is built and nothing is copied. That is why it is quick. Try it once while everything is fine, and stop the time. "I can go back in 20 seconds, and I have practised it" is a good sentence for an interview.

The limit of one copy counts **for each revision**. While two are active, the worst case is two copies. When you are happy with version 2, switch off the old one:

```bash
# env: docs
az containerapp revision deactivate --name delays --resource-group $GROUP --revision delays--r1
```

## Step 6: look at it from time to time

```bash
# env: docs
az containerapp logs show --name delays --resource-group $GROUP --tail 20
az containerapp replica list --name delays --resource-group $GROUP -o table
```

The first command shows the last lines of the log, among them your JSON lines with predictions. The second shows whether a copy is awake. After ten quiet minutes, the list should be empty. If it is not, something keeps your app awake. Often it is a "free uptime checker" that you have registered yourself and that calls every five minutes. The cost itself is in the portal under **Cost analysis**. Group it by resource.

## Step 7: clean up

Everything is in one resource group, so one command removes everything:

```bash
# env: docs
az group delete --name $GROUP --yes --no-wait
az group list -o table
```

Do this as soon as you do not need the project any more. Write the date into your calendar now. Because the whole way there is written down in commands, you can build it again in a quarter of an hour.

## Who may call it?

The address is public, so programs will find it. That is acceptable here: the input is checked, the copies are limited, and there is no private data. If your service calls a paid LLM, it is **not** acceptable, because then every stranger spends your money. In this case, ask for a key, limit the number of calls per person, and set a limit at the LLM provider too.

A secret never goes into the image or into `--env-vars` as plain text. Container Apps has its own place for it:

```bash
# env: docs
az containerapp secret set --name delays --resource-group $GROUP --secrets demo-key=CHANGE-ME
az containerapp update --name delays --resource-group $GROUP --set-env-vars DEMO_KEY=secretref:demo-key
```

For more than one app, use Azure Key Vault. And when you later want GitHub to release by itself, do not store an Azure password at GitHub. Use a *federated login* (OIDC): GitHub proves who it is and gets a short permission for each run. The action `azure/login` and its documentation show the setup.

## A real use: the README that gets questions

Put this at the top of your project: the address, a line "sleeps when nobody uses it, the first call can take some seconds", one screenshot of the budget page, and a section "Release and way back" with the two commands from step 5. A person who hires sees in one minute that you have thought about cost, about mistakes and about cleaning up. Many tutorials end at `docker run`.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| No upper limit for copies | `--max-replicas 1` in the first command, not later |
| "I have a budget, so nothing can happen" | A budget only sends an email |
| Image built on a Mac with an M chip | Build on GitHub, or with `docker build --platform linux/amd64` |
| `--target-port` is not the port of the program | Both must be 8000 here. Otherwise the app never becomes healthy |
| The tag `latest` | You cannot say what is running, and you cannot go back. Use numbers |
| Files written inside the container | They disappear. Screen or database |
| Test projects forgotten for months | One resource group per project, a tag `delete-after`, and a date in the calendar |

## Exercises

1. Your service needs 1 processor and 2 GB. How many hours per month can one copy run within the free amount? Which of the two resources is used up first?
2. Add a check to the service: if the variable `DEMO_KEY` is set, `/predict` must only answer if the header `x-demo-key` has the same value. `/health` stays open.
3. You see on Monday that 60% of the free amount is already used, although only ten people visited the page. Name three possible reasons and how you check each one.

<details><summary>Solution to exercise 1</summary>

```python
cpu, gb = 1.0, 2.0
print("processor:", 180_000 / cpu / 3600, "hours")
print("memory:   ", 360_000 / gb / 3600, "hours")
```

```text
processor: 50.0 hours
memory:    50.0 hours
```

Both end at the same time, because the allowed pairs have the same ratio (1 to 2) as the free amounts. Half the size gives twice the hours.
</details>

<details><summary>Solution to exercise 2</summary>

```python
# env: local
# file: key_check.py
import os, secrets

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.testclient import TestClient

def demo_key(x_demo_key: str = Header(default="")):
    wanted = os.environ.get("DEMO_KEY", "")
    if wanted and not secrets.compare_digest(x_demo_key.encode(), wanted.encode()):
        raise HTTPException(401, "wrong or missing key")

app = FastAPI()

@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/predict", dependencies=[Depends(demo_key)])
def predict():
    return {"risk": 0.2}

client = TestClient(app)
print("no key set :", client.post("/predict").status_code)
os.environ["DEMO_KEY"] = "bus-42"
print("missing    :", client.post("/predict").status_code)
print("wrong      :", client.post("/predict", headers={"x-demo-key": "bus-41"}).status_code)
print("right      :", client.post("/predict", headers={"x-demo-key": "bus-42"}).status_code)
print("health     :", client.get("/health").status_code)
```

```text
no key set : 200
missing    : 401
wrong      : 401
right      : 200
health     : 200
```

`compare_digest` takes the same time for every wrong key, so nobody can guess it letter by letter.
</details>

<details><summary>Solution to exercise 3</summary>

- **Something keeps it awake.** `az containerapp replica list` in a quiet moment. Look into the logs for calls to `/health` at regular intervals, for example from an uptime checker.
- **`min-replicas` is not 0**, or an old revision with other settings is still active. `az containerapp revision list` shows the number of copies for each revision.
- **Another app in the same subscription.** The free amount belongs to the whole subscription. Look at the cost analysis in the portal, grouped by resource.
- Also possible: unknown programs that scan the internet. The logs show their strange addresses, such as `/wp-login.php`.
</details>

```questions
[B] What does scale to zero mean?
While there are no requests, no container runs, and you pay nothing for processor and memory. The next request starts a container, so this one takes longer. It suits services that are used rarely.
[B] What is a cold start, and what can you do about it?
The time until a new container can answer: getting the image, starting the program, loading the model. Smaller images, fewer libraries and a smaller model help. If the delay is not acceptable, keep one copy awake, and pay for it.
[B] Why should a service in a container not write its logs into a file?
The disk of the container disappears when it stops, and with several copies you would have several files. The program writes to the screen (stdout), and the platform collects, stores and searches the logs.
[I] How do you limit the cost of a cloud project?
With hard limits first: a maximum number of copies, scale to zero, small sizes, and quotas at paid services. Then a budget with alerts, which only informs. Then order: one resource group per project, tags with a date, and deleting what is not used.
[I] What is the difference between a revision and a replica?
A revision is one released version, with a fixed image and settings. A replica is a running copy of a revision. Several replicas share the load, and several revisions make a slow release and a quick way back possible.
[I] How do you release a new version without risk for all users?
Run it beside the old one without traffic, test it at its own address, give it a small share, compare errors, speed and quality, and then raise the share. The old version stays ready, so going back only changes the share.
[I] Your container works on your Mac but not in the cloud. What do you check?
The processor type of the image (arm64 or amd64), whether the program listens on 0.0.0.0 and on the expected port, missing environment variables, rights to write files, and the memory limit. Then the logs of the start.
[A] When would you choose Kubernetes instead of Container Apps?
When you need things that the managed service hides: your own operators, special network rules, GPUs with fine control, or one platform for many teams and clouds. The price is work: upgrades, security and monitoring of the cluster. For a few services, the managed platform is usually the better choice.
[A] How does GitHub Actions log in to Azure without a stored password?
With workload identity federation (OIDC). Azure trusts tokens that GitHub signs for one repository and one branch or environment. The job asks GitHub for such a token and exchanges it for a short Azure token with limited rights. There is no long-lived secret that can leak.
[A] A rollback brought the old version back, but the errors stay. What could be the reason?
Something else changed at the same time: the database schema, data that the new version has written, a feature table, a secret or an external service. Or the old revision reads a shared setting that was changed. That is why changes to data must work with the old and the new version, and why a rollback should be tried in advance.
```

```quiz
[
  {"q": "Your budget of 5 euros is reached. What does Azure do in a normal pay-as-you-go account?", "options": ["It stops all services", "It sends an email", "It deletes the resource group"], "answer": 1, "why": "A budget informs. Only limits such as the maximum number of copies really stop the cost."},
  {"q": "The health check is green, but every prediction fails with 500. What is a likely reason?", "options": ["The program may not write its file in the container", "The address is wrong", "The budget is used up"], "answer": 0, "why": "The health check did not try a prediction. One try at the start would have found it."},
  {"q": "What is the quickest way back to version 1?", "options": ["Build the old commit again", "Give 100% of the traffic to the old revision", "Delete the app and create it again"], "answer": 1, "why": "The old revision is still there, so only the shares change."}
]
```
