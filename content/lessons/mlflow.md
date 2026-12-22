After ten experiments, nobody remembers which settings gave the good result. After three months, nobody knows which model is live. **MLflow** solves both: it writes down every run, and it keeps a list of your models with a label for the one in use. It is open source, runs on your laptop, and is also built into Databricks.

## The problem it solves

In the last lesson you wrote `run.json` files yourself. That works for one person. For a team, you want a page where all runs can be compared and sorted, plots next to numbers, and one answer to the question "which model is in production?" that programs can read as well.

**An analogy.** A scientist writes a laboratory notebook: date, ingredients, temperature, result, a photo. MLflow is that notebook for models. The second half of MLflow, the **registry**, is the display case at the entrance. Only finished products go there, each with a version number, and a sticker says "this one is for sale".

## The words

| Word | Meaning |
| --- | --- |
| **Experiment** | A folder for one question, such as "churn model" |
| **Run** | One training with its settings and results |
| **Parameter** | An input: number of trees, learning rate |
| **Metric** | A measured output: AUC, cost. Can have many values over time |
| **Artifact** | A file: a plot, a table, the model |
| **Registered model** | A name with numbered versions |
| **Alias** | A movable label on one version, such as `champion` |

## Your first runs

```python
# env: local
# file: track.py
import logging
logging.disable(logging.WARNING)
import mlflow
from sklearn.datasets import load_breast_cancer
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import train_test_split

mlflow.set_tracking_uri("sqlite:///mlflow.db")         # a single file; a team uses a server address here
mlflow.set_experiment("tumour")

X, y = load_breast_cancer(return_X_y=True, as_frame=True)
Xtr, Xte, ytr, yte = train_test_split(X, y, random_state=0, stratify=y)

for depth in (1, 3, 8):
    with mlflow.start_run(run_name=f"depth-{depth}"):
        mlflow.log_params({"depth": depth, "trees": 50})
        model = RandomForestClassifier(max_depth=depth, n_estimators=50, random_state=0).fit(Xtr, ytr)
        auc = roc_auc_score(yte, model.predict_proba(Xte)[:, 1])
        mlflow.log_metric("auc", auc)
        mlflow.set_tag("data", "breast-cancer-v1")
        mlflow.sklearn.log_model(model, name="model", input_example=Xte.head(2), serialization_format="cloudpickle")

runs = mlflow.search_runs(order_by=["metrics.auc DESC"])
print(runs[["tags.mlflow.runName", "params.depth", "metrics.auc"]].round(4).to_string(index=False))
```

```text
tags.mlflow.runName params.depth  metrics.auc
            depth-8            8       0.9784
            depth-3            3       0.9756
            depth-1            1       0.9695
```

- `with mlflow.start_run()` opens the run and closes it, also when your code fails. A failed run stays visible with the status FAILED, which is useful too.
- `log_model` saves the model *with* its library versions and the expected input columns. That is much more than a pickle file.
- `search_runs` gives you a pandas table, so you can compare runs in code.

Now look at the same thing in the browser:

```bash
pip install mlflow
mlflow ui --backend-store-uri sqlite:///mlflow.db      # then open http://127.0.0.1:5000
```

You can sort runs, mark several and compare them as plots. Try it: it takes one minute and explains more than any picture.

**Shortcut:** `mlflow.autolog()` at the top of your script records parameters, metrics and the model for scikit-learn, PyTorch Lightning, XGBoost and others without further lines. It is perfect for exploring. For important pipelines, log by hand as well, so that *your* numbers have the names *you* chose.

## Metrics over time

For neural networks, one number is not enough. Give `step` to record a curve:

```python
# env: local
import logging; logging.disable(logging.WARNING)
import mlflow

mlflow.set_tracking_uri("sqlite:///curve.db")
with mlflow.start_run() as run:
    for epoch in range(5):
        mlflow.log_metrics({"train_loss": 1 / (epoch + 1), "val_loss": 0.4 + 0.1 * abs(epoch - 2)}, step=epoch)
    mlflow.log_dict({"labels": ["stays", "leaves"]}, "labels.json")          # any small file

client = mlflow.MlflowClient()
curve = client.get_metric_history(run.info.run_id, "val_loss")
best = min(curve, key=lambda m: m.value)
print([round(m.value, 2) for m in curve], "best epoch", best.step)
```

```text
[0.6, 0.5, 0.4, 0.5, 0.6] best epoch 2
```

## The registry: which model is live?

A run is an experiment. A **registered model** is a product. You register the good ones, and an **alias** says what each version is for:

```python
# env: local
# file: registry.py
import logging, warnings
logging.disable(logging.WARNING); warnings.filterwarnings("ignore")
import mlflow, numpy as np
from sklearn.linear_model import LogisticRegression

mlflow.set_tracking_uri("sqlite:///registry.db")
client = mlflow.MlflowClient()
rng = np.random.default_rng(0)
X = rng.normal(size=(400, 3)); y = (X[:, 0] + 2 * X[:, 1] + rng.normal(size=400) > 0).astype(int)

def train_and_register(columns):
    with mlflow.start_run():
        X_part = X.copy(); X_part[:, columns:] = 0                        # the first version ignores some inputs
        model = LogisticRegression().fit(X_part[:300], y[:300])
        info = mlflow.sklearn.log_model(model, name="model", registered_model_name="churn", serialization_format="cloudpickle")
        return info.registered_model_version

def accuracy(alias):
    model = mlflow.sklearn.load_model(f"models:/churn@{alias}")
    return round(float((model.predict(X[300:]) == y[300:]).mean()), 3)

client.set_registered_model_alias("churn", "champion", train_and_register(columns=1))
client.set_registered_model_alias("churn", "challenger", train_and_register(columns=3))
print("champion", accuracy("champion"), "challenger", accuracy("challenger"))

if accuracy("challenger") > accuracy("champion") + 0.01:
    winner = client.get_model_version_by_alias("churn", "challenger").version
    client.set_registered_model_alias("churn", "champion", winner)
print("live version:", client.get_model_version_by_alias("churn", "champion").version, "accuracy", accuracy("champion"))
```

```text
champion 0.69 challenger 0.83
live version: 2 accuracy 0.83
```

The important line is `models:/churn@champion`. The live service asks for *the champion* and never for "version 7". To release, you move the label. To go back, you move it back. No code changes, and nobody copies files.

`champion` and `challenger` are only names, but they are common ones: the champion is live, the challenger wants to replace it. Older articles use "stages" such as Staging and Production. Those are outdated; use aliases.

Notice the margin of 0.01 in the comparison. Without it, you would replace the model for every random fluctuation. In a real pipeline, the comparison also looks at important groups. A new model may be better on average and clearly worse for new customers. Then the average hides the damage, so check each group and refuse the challenger if one of them loses too much.

## Names and tags that still help in a year

MLflow writes down what you give it. A few habits make the difference between an archive and a heap:

- **One experiment per question**, not per person and not per day. "churn-model" is good, "test2" is not.
- **Tag each run** with the data version, the Git commit and the reason for the run in one sentence. "Does the price help if we remove outliers?" is worth more than any number when you come back.
- **Use the same metric names everywhere.** If one script writes `auc` and another `test_auc`, you cannot compare them in one table.
- **Log what surprised you.** A plot of the errors, or a table with the 50 worst predictions, is an artifact like any other, and it is what you look at first when somebody asks why a customer got a strange answer.
- **Clean up.** Delete runs from broken experiments. Nobody misses them, and the good ones become visible.

A practical test: ask a colleague to find your best run and explain it, without your help. If she needs you, something is missing in the record.

## MLflow for language models

With LLM applications you rarely train, but you change prompts all the time. The same questions come up: which prompt was live on Tuesday, and was it better? MLflow can record **traces** of calls and evaluate answers, similar to Langfuse and Opik from the observability lesson:

```python
# env: local
import logging; logging.disable(logging.WARNING)
import mlflow

mlflow.set_tracking_uri("sqlite:///traces.db")
mlflow.set_experiment("support-bot")

@mlflow.trace(span_type="RETRIEVER")
def search(question):
    return ["Refunds take 5 days."]

@mlflow.trace
def answer(question):
    source = search(question)[0]
    return f"{source} (1 source)"                 # a model call would be here

answer("How long does a refund take?")
mlflow.flush_trace_async_logging()               # traces are written in the background; wait for them
trace = mlflow.get_trace(mlflow.get_last_active_trace_id())
for span in trace.data.spans:
    print(span.name, "|", span.inputs, "->", span.outputs)
```

```text
answer | {'question': 'How long does a refund take?'} -> Refunds take 5 days. (1 source)
search | {'question': 'How long does a refund take?'} -> ['Refunds take 5 days.']
```

If your team already uses Databricks or MLflow for models, using it for LLM traces too keeps everything in one place. If you only build LLM applications, Langfuse or Opik offer more for prompts and reviews.

## Setting it up for a team

A shared server has three parts: the MLflow server itself, a **database** such as PostgreSQL for parameters and metrics, and **object storage** for files:

```bash
mlflow server --host 0.0.0.0 --port 5000 \
  --backend-store-uri postgresql://mlflow:$DB_PASSWORD@db/mlflow \
  --artifacts-destination s3://company-ml-artifacts
```

Put a login in front of it. An open MLflow server shows all your experiments to everybody who finds it, and models saved as pickle files can run any code when they are loaded. Only load models from a registry you trust.

You do not need this on the first day. Begin alone with a local file, as in the examples. The code stays the same later; only the address in `set_tracking_uri` changes. That is why it is worth starting with MLflow in the very first experiment and not when the project is already a mess.

## In the interview: how it sounds

**Interviewer:** "How do you bring a new model version live without stopping the service?"

**You:** "The service loads `models:/churn@champion` and checks every few minutes if the alias points to another version. A pipeline trains the challenger, compares both on the newest labelled data, and moves the alias if it is better by a margin we fixed before. The service loads the new version in the background and then switches. If the error rate rises, we move the alias back, which takes seconds."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Logging only the best run | Log all. Failed ideas are worth knowing |
| No record of the data version | A tag with the fingerprint in each run |
| Version number written in the service | Load by alias |
| Local file store for a whole team | A server with a database |
| Comparing metrics from different test sets | Record the test set version, compare only equal ones |

## Exercises

1. Add a tag `git_commit` to the runs of the first example. Why is it useful?
2. The challenger is better by 0.2 percentage points on 100 test rows. Should it become champion?
3. Write a function that returns the name of the best run with at most 50 trees.

<details><summary>Solution to exercise 1</summary>

```python
# env: local
import subprocess

def commit():
    out = subprocess.run(["git", "rev-parse", "--short", "HEAD"], capture_output=True, text=True)
    return out.stdout.strip() or "no git repository"

print(type(commit()).__name__)
# inside the run: mlflow.set_tag("git_commit", commit())
```

With the commit you find the exact code of any old run. MLflow also records it by itself when you start a script inside a Git folder. Commit before you train, otherwise the tag points to code that was not used.
</details>

<details><summary>Solution to exercise 2</summary>

No. On 100 rows, one single answer is worth a full percentage point, so 0.2 points cannot even be measured there; it must come from another way of averaging. Use more rows, look at a range, and demand a margin. Each change of a live model has a risk, so a change needs a clear gain.
</details>

<details><summary>Solution to exercise 3</summary>

```python
# env: local
import logging; logging.disable(logging.WARNING)
import mlflow

mlflow.set_tracking_uri("sqlite:///ex3.db")
for trees, auc in ((50, 0.91), (200, 0.95), (20, 0.93)):
    with mlflow.start_run(run_name=f"t{trees}"):
        mlflow.log_param("trees", trees); mlflow.log_metric("auc", auc)

runs = mlflow.search_runs(order_by=["metrics.auc DESC"])
small = runs[runs["params.trees"].astype(int) <= 50]
print(small.iloc[0]["tags.mlflow.runName"])
```

Parameters are stored as text, so convert them to numbers before you compare. As text, "200" would be smaller than "50".
</details>

```questions
[B] What does MLflow Tracking record?
For each run the parameters, metrics, tags and files including the model, so that experiments can be compared and repeated.
[B] What is a model registry?
A central list of models with numbered versions, their origin, and labels that say which version is used for what.
[B] What is the difference between a parameter and a metric?
A parameter is an input that you set, a metric is a result that you measure.
[I] What are model aliases good for?
A service loads a model by a stable name such as champion. A release or a way back is moving the alias, without changing code.
[I] What does log_model save besides the weights?
The library versions, the input and output schema, an example, and how the model must be loaded.
[I] What do the terms champion and challenger mean?
The champion is the model in use, the challenger is a new candidate that is compared with it on the same data.
[A] How do you design a safe automatic promotion of models?
Data checks, training, registration as challenger, evaluation of both on the same fresh labelled data including important subgroups, a margin fixed in advance, moving the alias, a gradual release, and an automatic return when live measures fall.
[A] Which security risks does an MLflow server bring?
Without a login, experiments and data are visible to all. Pickle-based models execute code when loaded, so write access to the registry means the ability to run code in the services. Use authentication, separate rights, a private network and safer formats where possible.
```

```quiz
[
  {"q": "How should a live service load its model?", "options": ["By version number", "By alias", "From a colleague's laptop"], "answer": 1, "why": "Then a release needs no change in the code."},
  {"q": "What is an artifact?", "options": ["A file that belongs to a run", "An error", "A kind of metric"], "answer": 0, "why": "Plots, tables and models are artifacts."},
  {"q": "What does the step argument of log_metric do?", "options": ["It waits", "It records a value over time as a curve", "It rounds the number"], "answer": 1, "why": "Useful for losses per epoch."}
]
```
