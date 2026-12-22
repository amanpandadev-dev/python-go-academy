In a notebook, a model is a success when the last cell prints a good number. In a company, the questions start there. Can you build it again? Who changed it? What happens at 3 in the morning when the data looks different? **MLOps** is the set of habits that gives good answers. This lesson builds the core of it with plain Python, so that you understand what the big tools do for you.

## The problem it solves

A colleague leaves. His model decides which customers get a discount. Now it makes strange decisions. You find `model_final_v2_NEW.pkl`, a notebook whose cells were run in an unknown order, and a data file that has been overwritten since. Nobody can say what the model learned from. You have to start again from zero.

**An analogy.** A cook makes a wonderful soup once. A restaurant needs the same soup every day, from any cook. So it writes down the recipe, weighs the ingredients, notes the supplier, and tastes each pot before it goes out. MLOps is running the restaurant and not cooking the one soup.

## What belongs to a model

Software is built from code. A model is built from three things, and all three change:

| Part | Example | How to pin it down |
| --- | --- | --- |
| Code | `train.py`, library versions | Git commit, a lock file |
| Data | The training table | A version or a fingerprint (hash) |
| Configuration | Learning rate, features, random seed | A file in Git, never values typed by hand |

If you know all three, you can build the model again. If one is missing, you can only hope.

## A training run that can be repeated

Let us write a small pipeline with four steps: load, check, train, evaluate. First the configuration. A dataclass is enough:

```python
# env: local
# file: pipeline.py
import hashlib, json, platform, time
from dataclasses import asdict, dataclass
from pathlib import Path

import joblib, numpy as np, pandas as pd, sklearn
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import train_test_split

@dataclass(frozen=True)
class Config:
    data: str = "customers.csv"
    target: str = "left"
    features: tuple = ("months", "calls", "price")
    trees: int = 100
    seed: int = 7
    min_auc: float = 0.70                      # below this, the model is refused

def fingerprint(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()[:12]

def check(df, cfg):
    """Stop early with a clear message instead of training on rubbish."""
    problems = [f"column {c} is missing" for c in (*cfg.features, cfg.target) if c not in df]
    if problems:
        return problems
    if len(df) < 500:
        problems.append(f"only {len(df)} rows")
    for c in cfg.features:
        if df[c].isna().mean() > 0.05:
            problems.append(f"{c}: {df[c].isna().mean():.0%} missing")
    if (df["price"] < 0).any():
        problems.append("negative prices")
    if not 0.02 < df[cfg.target].mean() < 0.98:
        problems.append("target is almost always the same")
    return problems

def run(cfg, out="runs"):
    df = pd.read_csv(cfg.data)
    if problems := check(df, cfg):
        raise ValueError("bad data: " + "; ".join(problems))
    X, y = df[list(cfg.features)], df[cfg.target]
    Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.25, random_state=cfg.seed, stratify=y)
    model = GradientBoostingClassifier(n_estimators=cfg.trees, random_state=cfg.seed).fit(Xtr, ytr)
    auc = float(roc_auc_score(yte, model.predict_proba(Xte)[:, 1]))

    record = {"config": asdict(cfg), "data": fingerprint(cfg.data), "rows": len(df), "auc": round(auc, 4),
              "accepted": auc >= cfg.min_auc, "python": platform.python_version(), "sklearn": sklearn.__version__}
    run_id = hashlib.sha256(json.dumps(record, sort_keys=True).encode()).hexdigest()[:8]
    folder = Path(out) / run_id
    folder.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, folder / "model.joblib")
    (folder / "run.json").write_text(json.dumps(record, indent=2))
    return run_id, record

def make_data(path, rows=4000, seed=1):       # stands in for a real export
    rng = np.random.default_rng(seed)
    months, calls, price = rng.integers(1, 60, rows), rng.poisson(1.5, rows), rng.normal(300, 80, rows).clip(50)
    p = 1 / (1 + np.exp(-(-1.2 - 0.05 * months + 0.6 * calls + 0.003 * price)))
    pd.DataFrame({"months": months, "calls": calls, "price": price.round(2),
                  "left": (rng.random(rows) < p).astype(int)}).to_csv(path, index=False)
```

Now run it twice, change one setting, and feed it broken data:

```python
# env: local
# file: try_pipeline.py
import pandas as pd
from pipeline import Config, make_data, run

make_data("customers.csv")
first, record = run(Config())
again, _ = run(Config())
print("first run ", first, "AUC", record["auc"], "data", record["data"])
print("same again", again, "-> identical:", first == again)

other, record = run(Config(trees=20))
print("20 trees  ", other, "AUC", record["auc"])

broken = pd.read_csv("customers.csv")
broken.loc[:600, "price"] = None
broken.to_csv("broken.csv", index=False)
try:
    run(Config(data="broken.csv"))
except ValueError as e:
    print("refused:", e)
```

```text
first run  db14f1fa AUC 0.7625 data f0356d42f5f5
same again db14f1fa -> identical: True
20 trees   59d43f62 AUC 0.7711
refused: bad data: price: 15% missing
```

Look at what this small file gives you:

- **The run id comes from the content.** Same code settings, same data, same result: same id. If a colleague gets another id, something differs, and `run.json` shows what.
- **The data has a fingerprint.** If someone overwrites the file, the next run shows it.
- **Bad data stops the run** before it produces a model. A model trained on wrong data does not crash. It simply gives wrong answers with great confidence.
- **A model can be refused.** `accepted` is a rule written before the result was known. It protects you from talking yourself into a bad model.

## Why results differ although "nothing changed"

- **Random numbers.** Set the seed for every library that uses them: `random`, `numpy`, `torch`.
- **Library versions.** Write the exact versions into a lock file. `uv lock` or `pip freeze` do that. "scikit-learn, any version" is a promise that breaks in spring.
- **Order of rows.** A database returns rows in any order unless you write `ORDER BY`. Another order means another split.
- **Graphics cards.** Some calculations on GPUs are not exactly repeatable. Then record the *range* of three runs with different seeds and not one lucky number.

## Offline and online: the same feature twice

Here is a fault that costs many companies weeks. The training code calculates a feature with pandas. The live service calculates it again in another language or by another person. A tiny difference is enough:

```python
from datetime import date

def months_training(start, today):
    return (today - start).days // 30

def months_service(start, today):                    # written later by someone else
    return (today.year - start.year) * 12 + today.month - start.month

for start in (date(2024, 1, 31), date(2021, 6, 2), date(2015, 3, 30)):
    a, b = months_training(start, date(2026, 12, 1)), months_service(start, date(2026, 12, 1))
    print(start, a, b, "" if a == b else "<- different")
```

```text
2024-01-31 34 35 <- different
2021-06-02 66 66 
2015-03-30 142 141 <- different
```

Nothing crashes. The model just sees customers that are "older" than in the training. This is called **training-serving skew**. The cure is simple: one function, in one package, imported by both. Large companies use a **feature store** for the same purpose: a service that calculates each feature once and gives the same value to training and to the live model.

## Who trains, and when?

| Level | What happens | Good for |
| --- | --- | --- |
| 0: by hand | Someone runs a notebook and copies a file | A first test |
| 1: pipeline | One command does everything, on a schedule | Most companies |
| 2: automatic | New data or a drop in quality starts training, tests decide, the release is automatic | Many models, fast changing data |

Do not jump to level 2. Level 1 with good checks beats an automatic system that nobody understands. Orchestrators such as **Airflow**, **Dagster**, **Prefect** or **Databricks Jobs** run such pipelines: they know that step 3 needs step 2, repeat a failed step, and send a message when something breaks. Your steps stay ordinary Python functions as above, which is why it pays to write them cleanly.

## Test your features like any other code

A feature function is small, and it is used in two places. That makes it the best thing to test in the whole project. Use cases that you can calculate in your head, and always include the borders:

```python
from datetime import date

def full_months(start, today):
    months = (today.year - start.year) * 12 + today.month - start.month
    return months - (today.day < start.day)            # the current month is not complete yet

assert full_months(date(2026, 1, 15), date(2026, 2, 15)) == 1
assert full_months(date(2026, 1, 15), date(2026, 2, 14)) == 0
assert full_months(date(2025, 12, 1), date(2026, 1, 1)) == 1      # over the new year
print("all fine")
```

```text
all fine
```

Add one more kind of test when the service exists. Take 100 real customers, calculate the features with the training code and with the live service, and compare. Run it every night. It finds skew before your users do.

## Where to begin on Monday

If your team has only notebooks today, do not buy a platform. Take one model and do these four things in this order. Each one helps by itself:

1. Move the training into one script that runs from start to end with a single command.
2. Put the settings into a file, fix the seed, and lock the versions.
3. Add data checks and a quality limit that can stop the run.
4. Record each run, with your own file or with MLflow, which comes next.

That is usually a week of work. It removes most of the pain, and it shows you which larger tool you really need.

## A folder that scales

```tree
project/
  pyproject.toml, uv.lock     exact library versions
  configs/prod.yaml           settings, in Git
  src/churn/features.py       used by training AND by the service
  src/churn/pipeline.py
  src/churn/service.py
  tests/test_features.py
  notebooks/                  for exploring only; nothing imports from here
```

Data and models do not belong in Git. They are large, and Git keeps every version for ever. Put them into object storage and keep only the fingerprint in Git, or use a tool such as DVC that does this for you.

## In the interview: how it sounds

**Interviewer:** "What does MLOps add to normal DevOps?"

**You:** "In normal software, the code decides the behaviour. In machine learning, the data does as well, and data changes without a commit. So I also need versions for data and models, checks for data before training, quality gates after it, and monitoring in production, because a model can get worse although nobody touched it."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Values changed inside the notebook | A configuration file, one per run |
| Data file overwritten each week | Write new dated files, never overwrite |
| Feature code written twice | One function, imported by both sides |
| Quality limit chosen after seeing the result | Write it into the configuration before |
| Secrets in the configuration file | Environment variables or a secret manager |

## Exercises

1. Add a check that refuses the data if more than 1 % of the rows are exact copies.
2. Two runs have the same configuration and the same data fingerprint, but different run ids. Name two possible reasons.
3. Write `best_run(folder)` that reads all `run.json` files and returns the id of the accepted run with the highest AUC.

<details><summary>Solution to exercise 1</summary>

```python
import pandas as pd

def copies(df, limit=0.01):
    share = df.duplicated().mean()
    return [f"{share:.1%} copied rows"] if share > limit else []

print(copies(pd.DataFrame({"a": [1, 1, 2, 3], "b": [5, 5, 6, 7]})))
```

Think first if copies are really wrong. Two customers can have the same three values by chance. With a customer number in the table, check that column instead.
</details>

<details><summary>Solution to exercise 2</summary>

The record also contains the Python and scikit-learn versions, so another version gives another id. And the AUC is part of the record: if the training itself is not repeatable, for example because a seed is missing, the id changes too. Compare the two `run.json` files line by line.
</details>

<details><summary>Solution to exercise 3</summary>

```python
import json
from pathlib import Path

def best_run(folder="runs"):
    records = {p.parent.name: json.loads(p.read_text()) for p in Path(folder).glob("*/run.json")}
    good = {k: r for k, r in records.items() if r["accepted"]}
    return max(good, key=lambda k: good[k]["auc"], default=None)

for name, auc, ok in (("a1", 0.71, True), ("b2", 0.80, False), ("c3", 0.75, True)):
    Path("runs", name).mkdir(parents=True, exist_ok=True)
    Path("runs", name, "run.json").write_text(json.dumps({"auc": auc, "accepted": ok}))
print(best_run())
```

Only compare runs that used the *same* test data. An AUC of 0.80 on easy data is not better than 0.75 on hard data.
</details>

```questions
[B] What is MLOps?
The practices and tools that make machine learning reliable in production: versions of code, data and models, automatic pipelines, tests, releases and monitoring.
[B] Which three things define a trained model?
The code with its library versions, the training data, and the configuration including random seeds.
[B] Why should data and models not be stored in Git?
They are large and binary, and Git keeps every version. Object storage or tools like DVC hold them, while Git keeps a fingerprint.
[I] What is training-serving skew?
A feature has different values in training and in the live system, often because it is calculated by two pieces of code. The model gets worse without any error message.
[I] What should be checked in training data?
Columns and types, number of rows, missing values, allowed ranges, copies, the share of the target class, and how far the distribution moved since the last training.
[I] What does an orchestrator such as Airflow do?
It runs the steps of a pipeline in the right order and on time, repeats failed steps, keeps logs, and alerts people.
[A] How do you make a training on GPUs reproducible?
Fix seeds, versions, the container image and the data order, switch on deterministic operations where possible, and store the environment. Where exact equality is impossible, report the spread over several seeds and compare within it.
[A] When should a model be trained again automatically, and what must protect it?
On a schedule, on enough new labelled data, or when monitored quality falls. Data checks before, a comparison with the running model on fresh data, a fixed quality gate, a gradual release and an automatic way back.
```

```quiz
[
  {"q": "A model trained on wrong data usually...", "options": ["crashes", "gives confident wrong answers", "refuses to answer"], "answer": 1, "why": "That is why data checks must come before training."},
  {"q": "What prevents training-serving skew best?", "options": ["One shared function for each feature", "More trees", "A faster server"], "answer": 0, "why": "Two versions of the same rule will differ some day."},
  {"q": "When do you set the quality limit?", "options": ["Before the training", "After looking at the result"], "answer": 0, "why": "Otherwise every result looks good enough."}
]
```
