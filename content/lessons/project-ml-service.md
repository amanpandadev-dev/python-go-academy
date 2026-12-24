The third project shows the complete life of a classic model: from the table to a tested service with monitoring. It looks less exciting than a chatbot. It is also what many companies really need, and a good answer to the question "have you ever brought a model to production?".

## What you build

**"Delay forecast"**: a service that predicts whether a bus will be late. It has a training pipeline with checks, a comparison with a simple rule, an API, and a daily report that warns when the world has changed.

**What it shows to an employer:** you know that training is the small part, you avoid looking into the future, and you think about the day after the release.

```tree
delays/
  data.py         creates or loads the table, checks it
  features.py     ONE definition, used by training and service
  train.py        split by time, baseline, model, quality gate
  service.py      the API, writes down each prediction
  monitor.py      drift and quality report
  test_delays.py
  Dockerfile, .github/workflows/ci.yml
```

## How to work on it

Build it in the order of the steps, and keep each step running before you go on. The temptation is to spend three weeks on the model. Give the model one evening. The other parts are what makes the project different from the thousand notebooks that a recruiter has already seen.

A good plan: first evening data and checks, second evening features and training, third evening the service, fourth evening monitoring, fifth evening tests. Then replace the artificial data by real data, and go through all steps a second time. The second round is where most of the learning happens, because real data breaks the comfortable assumptions of the first.

## Step 1: data

To begin, we create data with a known pattern. This is honest as long as you say so. Later you replace it by open data of your city, the railway or the weather service.

```python
# env: local
# file: data.py
import numpy as np
import pandas as pd

def make_trips(days=200, per_day=40, seed=0, jam_from=None):
    """From day `jam_from` on, a road is closed and the rules of the world change."""
    rng = np.random.default_rng(seed)
    n = days * per_day
    df = pd.DataFrame({
        "day": np.repeat(np.arange(days), per_day),
        "hour": rng.integers(5, 23, n),
        "km": rng.choice([60, 120, 300], n),
        "rain_mm": np.where(rng.random(n) < 0.3, rng.gamma(2, 6, n), 0).round(1),
    })
    rush = df["hour"].isin([8, 9, 17, 18, 19])
    risk = -2.6 + 1.5 * rush + 0.05 * df["rain_mm"] + 0.004 * df["km"]
    if jam_from is not None:
        risk += np.where((df["day"] >= jam_from) & (df["km"] == 60), 2.5, 0)
    df["late"] = (rng.random(n) < 1 / (1 + np.exp(-risk))).astype(int)
    return df

def check(df):
    problems = []
    if df.isna().any().any():
        problems.append("missing values")
    if not df["hour"].between(0, 23).all():
        problems.append("impossible hour")
    if (df["rain_mm"] < 0).any():
        problems.append("negative rain")
    if problems:
        raise ValueError(", ".join(problems))
    return df
```

## Step 2: features in one place

```python
# env: local
# file: features.py
import pandas as pd

COLUMNS = ["rush", "night", "rain_mm", "heavy_rain", "km"]

def features(df: pd.DataFrame) -> pd.DataFrame:
    """Used by training and by the live service. There is no second version."""
    return pd.DataFrame({
        "rush": df["hour"].isin([8, 9, 17, 18, 19]).astype(int),
        "night": (df["hour"] >= 21).astype(int),
        "rain_mm": df["rain_mm"].astype(float),
        "heavy_rain": (df["rain_mm"] > 20).astype(int),
        "km": df["km"].astype(float),
    })[COLUMNS]
```

Why build `rush` by hand, when the model could find the rush hours itself? With 6,000 rows, it probably could. But a feature with a name is easier to explain, needs less data, and can be checked by a person who knows buses. Add such knowledge where you are sure, and let the model find the rest.

The last expression `[COLUMNS]` fixes the order. If training and service pass columns in another order, some models do not complain. They simply mix up rain and kilometres.

## Step 3: training with an honest test

Three things make this training trustworthy. The test uses the **last days** and not random rows, because in reality you always predict the future. The model must beat a **simple rule**. And a **gate** decides if it may be saved.

```python
# env: local
# file: train.py
import json
import joblib
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import average_precision_score, brier_score_loss

from data import check, make_trips
from features import features

def train(df, path="model.joblib", test_days=40):
    check(df)
    last = df["day"].max() - test_days
    old, new = df[df["day"] <= last], df[df["day"] > last]             # split by time
    model = HistGradientBoostingClassifier(max_depth=3, learning_rate=0.05, max_iter=120, random_state=0)
    model.fit(features(old), old["late"])
    p = model.predict_proba(features(new))[:, 1]

    rule = new["hour"].isin([8, 9, 17, 18, 19]).astype(float)           # "late in the rush hour"
    result = {
        "model": round(average_precision_score(new["late"], p), 3),
        "simple_rule": round(average_precision_score(new["late"], rule), 3),
        "share_late": round(new["late"].mean(), 3),
        "brier": round(brier_score_loss(new["late"], p), 3),
    }
    result["accepted"] = bool(result["model"] > result["simple_rule"] + 0.02)
    if result["accepted"]:
        joblib.dump({"model": model, "version": "v1", "reference": old[["hour", "km", "rain_mm"]], "result": result}, path)
    return result

if __name__ == "__main__":
    print(json.dumps(train(make_trips())))
```

```text
{"model": 0.447, "simple_rule": 0.319, "share_late": 0.225, "brier": 0.152, "accepted": true}
```

`share_late` is the score that pure guessing would reach in this measure, so read the numbers from there. The model is clearly better than guessing and better than the rule. If your model beats the rule only by a hair, write that down as well. "I found out that a simple rule is enough" is a strong and rare result in a portfolio.

We use *average precision* and not accuracy, because only about a fifth of the trips are late. A model that always says "on time" would be 78 % right and completely useless. The *Brier score* measures if the probabilities are honest: when the model says 30 %, it should happen in about 30 % of the cases. That matters here, since the service shows the probability to people.

## Step 4: the service

```python
# env: local
# file: service.py
import json, time, uuid
from contextlib import asynccontextmanager

import joblib
import pandas as pd
from fastapi import FastAPI, Request
from pydantic import BaseModel, Field

from features import features

@asynccontextmanager
async def lifespan(app):
    app.state.bundle = joblib.load("model.joblib")
    yield

app = FastAPI(title="Delay forecast", lifespan=lifespan)

class Trip(BaseModel):
    hour: int = Field(ge=0, le=23)
    km: float = Field(gt=0, le=2000)
    rain_mm: float = Field(ge=0, le=500)

@app.get("/health")
def health(request: Request):
    return {"status": "ok", "version": request.app.state.bundle["version"]}

@app.post("/predict")
def predict(trip: Trip, request: Request):
    bundle = request.app.state.bundle
    risk = float(bundle["model"].predict_proba(features(pd.DataFrame([trip.model_dump()])))[0, 1])
    record = {"id": str(uuid.uuid4()), "time": time.time(), "version": bundle["version"], **trip.model_dump(), "risk": round(risk, 3)}
    with open("predictions.jsonl", "a") as f:                 # in production: a database table
        f.write(json.dumps(record) + "\n")
    return {"id": record["id"], "risk": record["risk"], "message": "Plan extra time" if risk > 0.5 else "Probably on time"}
```

Every prediction gets an id and is written down with the model version. When the bus has arrived, the result can be joined with it. Without this file, step 5 would be impossible.

## Step 5: the day after

After release, a road is closed. Short trips are suddenly late all the time. The *inputs* look normal, but the *relation* has changed. Which of our two alarms notices it?

```python
# env: local
# file: monitor.py
import joblib
import numpy as np
from sklearn.metrics import average_precision_score

from data import make_trips
from features import features

def psi(reference, current):
    edges = np.unique(np.quantile(reference, np.linspace(0, 1, 11))[1:-1])
    a = np.bincount(np.searchsorted(edges, reference, side="right"), minlength=len(edges) + 1) / len(reference)
    b = np.bincount(np.searchsorted(edges, current, side="right"), minlength=len(edges) + 1) / len(current)
    a, b = np.clip(a, 1e-4, None), np.clip(b, 1e-4, None)
    return float(np.sum((b - a) * np.log(b / a)))

def week_report(bundle, week):
    drift = max(psi(bundle["reference"][c], week[c]) for c in ("hour", "km", "rain_mm"))
    p = bundle["model"].predict_proba(features(week))[:, 1]
    gap = week["late"].mean() - p.mean()                       # more delays than predicted?
    alarm = "ALARM quality" if abs(gap) > 0.10 else "ALARM input" if drift > 0.25 else "ok"
    return f"drift {drift:.2f}  predicted late {p.mean():.0%}  really late {week['late'].mean():.0%}  {alarm}"

if __name__ == "__main__":
    bundle = joblib.load("model.joblib")
    live = make_trips(days=28, seed=5, jam_from=14)
    for w in range(4):
        print(f"week {w + 1}:", week_report(bundle, live[live["day"].between(7 * w, 7 * w + 6)]))
```

```text
week 1: drift 0.02  predicted late 23%  really late 21%  ok
week 2: drift 0.03  predicted late 23%  really late 20%  ok
week 3: drift 0.03  predicted late 24%  really late 44%  ALARM quality
week 4: drift 0.02  predicted late 23%  really late 39%  ALARM quality
```

This output is the highlight of the project. The input drift stays quiet for all four weeks, since hours, distances and rain are the same as ever. Only the comparison of prediction and reality shows the change. That is **concept drift**, shown with your own numbers. Put this output into the README and explain it in three sentences.

What would you do in week 3 of a real project? Not press the training button. First you look at *where* the error is: group the week by `km`, and you see at once that only the 60 km trips are affected. Then you call somebody who knows the road. The answer to a data question is often one phone call away, and it tells you whether the change will last two days or two years.

Also think about how fast the truth arrives. For buses, it is known the same evening. For a loan, it takes a year. The slower the truth, the more important are the early signs from the monitoring lesson.

## Step 6: tests

```python
# env: local
# file: test_delays.py
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from data import check, make_trips
from features import COLUMNS, features
from train import train

@pytest.fixture(scope="module")
def client():
    train(make_trips())
    from service import app
    with TestClient(app) as c:
        yield c

def test_bad_data_is_refused():
    df = make_trips(days=5); df.loc[0, "hour"] = 25
    with pytest.raises(ValueError, match="impossible hour"):
        check(df)

def test_features_have_a_fixed_order():
    assert list(features(make_trips(days=1)).columns) == COLUMNS

def test_more_rain_is_never_much_safer(client):
    ask = lambda rain: client.post("/predict", json={"hour": 18, "km": 120, "rain_mm": rain}).json()["risk"]
    assert ask(40) >= ask(0) - 0.02

def test_impossible_input(client):
    assert client.post("/predict", json={"hour": 30, "km": 120, "rain_mm": 0}).status_code == 422

def test_same_input_same_answer(client):
    body = {"hour": 9, "km": 60, "rain_mm": 5}
    assert client.post("/predict", json=body).json()["risk"] == client.post("/predict", json=body).json()["risk"]
```

```text
.....                                                                    [100%]
5 passed in 1.18s
```

`test_more_rain_is_never_much_safer` checks a *behaviour* that every person understands. Such tests catch swapped columns and wrong units, which no accuracy number explains to you.

## Make it yours

- **Real data.** Open data portals offer timetables, weather, energy use, air quality and hospital waiting times. Choose something from your region that you can judge yourself.
- **Container and pipeline.** Take the Dockerfile and the workflow from the MLOps part. Let the pipeline train a small version and run all tests.
- **An address on the internet.** The lesson [Your model on Azure](#py-azure-deploy) puts exactly this project online, with a cost limit. It also shows why this `service.py` would fail in a container, and how to repair it.
- **MLflow.** Record the runs and load the model by the alias `champion`.
- **A page** with the forecast for tomorrow and last week's hit rate. Showing your own mistakes in public builds more trust than any design.

Real data will be messy, and that is where you learn the most. Keep a list in the README called "What was wrong with the data", with the problem, how you found it, and what you did.

One warning: do not hide weak results. If your model on real data reaches only a little more than the rule, that is normal for delays, which depend on many things nobody records. A reader trusts a project with a modest number and a clear explanation far more than one with 99 %.

## Talking about it in an interview

- **"Why not split randomly?"** "Because neighbouring trips on the same rainy day would be in both parts, and because the task is to predict the future. With a random split, the number was better and less true."
- **"How do you know that you need machine learning?"** "I compared with the rule 'late in the rush hour'. The gain was so many points, and that justifies the effort, or does not."
- **"What happens after release?"** Show the week report.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| A famous data set that everybody uses | Something from your region or hobby |
| No baseline | One simple rule, one line of code |
| Random split for data with time | Last weeks as the test |
| The project ends with the training | Service, log, monitoring |
| Different features in notebook and API | One file for both |

## Exercises

1. Split randomly instead of by time and compare the numbers. Why is there hardly a difference with *our* data, and why would there be one with real data?
2. After the road was closed, you train again. Which data do you use?
3. Add an "unsure" answer for risks between 0.4 and 0.6. When is that better than a number?

<details><summary>Solution to exercise 1</summary>

In our artificial data, every trip is independent, and the rules are the same on each day. So it does not matter which rows are in the test. In real data, trips of one day share the weather, the driver and the football match in the city. With a random split, the model has already seen "its" day, and the score is too good.
</details>

<details><summary>Solution to exercise 2</summary>

Only the weeks since the change describe the new world, but two weeks are little data. Good options: all data with a new feature "road closed" that is 1 since that day; or old data with a small weight and new data with a large one. Test on the newest days. When the road opens again, the feature goes back to 0, and the old knowledge is still there.
</details>

<details><summary>Solution to exercise 3</summary>

```python
def message(risk):
    if 0.4 <= risk <= 0.6:
        return "Uncertain today, check again before you leave"
    return "Plan extra time" if risk > 0.6 else "Probably on time"

print([message(r) for r in (0.1, 0.5, 0.9)])
```

It is better when a person acts on it and has an alternative. If another program uses the value, give the number, and let that program decide.
</details>

```questions
[B] Why compare a model with a simple rule?
To see if the effort pays off. If a rule reaches nearly the same result, it is cheaper and easier to explain.
[B] Why must each prediction be stored with an id?
So that the real result can be joined later, which is the only way to measure quality in production.
[I] Why split by time instead of randomly?
The model will predict the future. A random split mixes days and lets information about a day leak into training, so the result looks too good.
[I] How can quality fall although the inputs show no drift?
The relation between inputs and result changed, for example by a closed road. Only a comparison with real results shows this.
[A] The world changed two weeks ago. How do you train again with little new data?
Add a feature for the change, weight new data higher, test on the newest days, compare with the old model and a rule, and release carefully while collecting more data.
```

```quiz
[
  {"q": "Which alarm finds the closed road?", "options": ["Input drift", "Predicted compared with real delays", "Response time"], "answer": 1, "why": "The inputs look the same as before."},
  {"q": "The rule reaches 0.40 and the model 0.41. What do you do?", "options": ["Release the model", "Think about keeping the rule", "Hide the rule"], "answer": 1, "why": "One point rarely pays for the extra work."}
]
```
