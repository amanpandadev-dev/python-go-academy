A normal program breaks loudly. A model breaks silently: it keeps answering, quickly and politely, but the answers get worse. This lesson shows how to notice it before your customers do. You will build drift detection by hand, look at the trap of delayed truth, and learn which alarm deserves to wake somebody up.

## The problem it solves

In March, your model predicts very well which customers will leave. In June, the company changes its prices. The model learned from the old world. Its error grows week by week. No exception, no red light. In September, somebody asks why the discount campaign costs so much and helps so little.

**An analogy.** You learned the way to work by heart. Then the city builds a new one-way street. Your memory is still perfect; the world has changed. If you drive without looking, you will not get an error message. You will meet a bus.

## Four things to watch

| Level | Example | Seen after |
| --- | --- | --- |
| **Service** | Errors, response time, load | Seconds |
| **Input** | Missing values, new categories, other distribution | Minutes to hours |
| **Output** | Share of "will leave" predictions, average answer length | Hours |
| **Quality** | Was the prediction right? | Days to months |

The most important level, quality, is the slowest. Whether a customer leaves is known only months later. That is why you watch the first three: they are early signs.

## Kinds of change

- **Data drift**: the inputs change. More young customers, a new phone model, a new language.
- **Concept drift**: the *relation* changes. Same customers, but after the price change they leave for other reasons. The inputs look normal and the model is wrong.
- **A technical fault**: a field is suddenly in dollars instead of rupees, or always empty after an update of the app. This is the most frequent cause. Always look for it first.

## Measuring drift with PSI

You compare two distributions: the training data (the *reference*) and the last days. A common number is the **population stability index**. Divide the reference into ten equal parts, count where the new data falls, and add up the differences:

```python
import numpy as np

def psi(reference, current, parts=10):
    edges = np.quantile(reference, np.linspace(0, 1, parts + 1))[1:-1]
    ref = np.bincount(np.searchsorted(edges, reference, side="right"), minlength=parts) / len(reference)
    cur = np.bincount(np.searchsorted(edges, current, side="right"), minlength=parts) / len(current)
    ref, cur = np.clip(ref, 1e-4, None), np.clip(cur, 1e-4, None)      # no division by zero
    return float(np.sum((cur - ref) * np.log(cur / ref)))

rng = np.random.default_rng(0)
train = rng.normal(300, 80, 20_000)
print("same world:        ", round(psi(train, rng.normal(300, 80, 2000)), 3))
print("prices rise by 10 %:", round(psi(train, rng.normal(330, 80, 2000)), 3))
print("prices rise by 30 %:", round(psi(train, rng.normal(390, 80, 2000)), 3))
print("dollars, not rupees:", round(psi(train, rng.normal(300, 80, 2000) / 85), 3))
```

```text
same world:         0.007
prices rise by 10 %: 0.141
prices rise by 30 %: 1.169
dollars, not rupees: 8.283
```

A rule of thumb that many teams use: below 0.1 nothing happened, 0.1 to 0.25 look at it, above 0.25 something has clearly changed. These limits are a habit and not a law of nature. Calculate PSI between normal past weeks of *your* data, and set the limit above what is usual there.

Why not a statistical test with a p-value? Because with much data, a test finds every tiny, harmless difference "significant". You want to know if the change is *large*, not if it is provable:

```python
import numpy as np
from scipy.stats import ks_2samp

rng = np.random.default_rng(1)
for n in (500, 500_000):
    a, b = rng.normal(300, 80, n), rng.normal(301, 80, n)          # a difference of 0.3 %
    print(f"{n:>7} rows: p-value {ks_2samp(a, b).pvalue:.4f}")
```

```text
    500 rows: p-value 0.1980
 500000 rows: p-value 0.0000
```

The same harmless difference is invisible with few rows and "highly significant" with many.

## Which feature matters?

With 200 features, some always drift. If you raise an alarm for each, nobody reads them after a week. Weight the drift with the importance of the feature in your model:

```python
def report(drift, importance, limit=0.02):
    scored = sorted(((drift[f] * importance[f], f) for f in drift), reverse=True)
    for score, f in scored:
        flag = "<- look at this" if score > limit else ""
        print(f"{f:<17} drift {drift[f]:.2f} x importance {importance[f]:.2f} = {score:.3f} {flag}")

report({"favourite_colour": 0.90, "price": 0.21, "months": 0.02},
       {"favourite_colour": 0.01, "price": 0.45, "months": 0.54})
```

```text
price             drift 0.21 x importance 0.45 = 0.095 <- look at this
months            drift 0.02 x importance 0.54 = 0.011 
favourite_colour  drift 0.90 x importance 0.01 = 0.009
```

The colour changed the most and does not matter. The price changed less and does.

## The delayed truth

When the real result arrives, join it with the stored prediction. For that you must store predictions from the first day: id, time, model version, inputs and output. Without this table, you can never learn from production.

```python
import pandas as pd

predictions = pd.DataFrame({"id": [1, 2, 3, 4], "day": ["06-01"] * 4, "model": ["v3"] * 4, "leaves": [0.9, 0.2, 0.7, 0.4]})
truth = pd.DataFrame({"id": [1, 2, 3], "left": [1, 0, 0]})                       # customer 4: not known yet

joined = predictions.merge(truth, on="id", how="left")
known = joined.dropna(subset=["left"])
right = ((known["leaves"] > 0.5) == (known["left"] == 1)).mean()
print(f"known for {len(known)} of {len(joined)}, right: {right:.0%}")
```

```text
known for 3 of 4, right: 67%
```

Always report how much is *known*. Results that come early are often special. Customers who leave quickly are known first, so early numbers look worse than the final ones.

And there is a trap that comes from your own success. You offer a discount to everyone with a high risk, and many stay. In the data, the model now looks *wrong*: it said "leaves", and they stayed. The cure is a small **control group** that gets no special treatment. It costs a little and is the only honest measurement.

## Service numbers with Prometheus

For the service level, there is a standard: your program offers its numbers on a page, and **Prometheus** collects them every few seconds. **Grafana** draws them.

```python
# env: local
from prometheus_client import CollectorRegistry, Counter, Histogram, generate_latest

registry = CollectorRegistry()
answers = Counter("predictions_total", "Predictions made", ["model", "result"], registry=registry)
seconds = Histogram("prediction_seconds", "Time per prediction", buckets=(0.05, 0.1, 0.5, 1), registry=registry)

for p, t in ((0.9, 0.03), (0.2, 0.04), (0.7, 0.30)):
    answers.labels(model="v3", result="leaves" if p > 0.5 else "stays").inc()
    seconds.observe(t)

page = generate_latest(registry).decode()
print("\n".join(l for l in page.splitlines() if not l.startswith("#") and "_created" not in l))
```

```text
predictions_total{model="v3",result="leaves"} 2.0
predictions_total{model="v3",result="stays"} 1.0
prediction_seconds_bucket{le="0.05"} 2.0
prediction_seconds_bucket{le="0.1"} 2.0
prediction_seconds_bucket{le="0.5"} 3.0
prediction_seconds_bucket{le="1.0"} 3.0
prediction_seconds_bucket{le="+Inf"} 3.0
prediction_seconds_count 3.0
prediction_seconds_sum 0.37
```

The histogram counts how many predictions took at most 0.05 seconds, at most 0.1 and so on. From these counts, Prometheus can calculate percentiles for all servers together. Never use a customer id as a label. Each value creates a new series, and a million customers will break the system.

## And for LLM applications?

The ideas are the same, the signals are different:

- **Input**: topics of the questions (group embeddings and watch new groups), languages, length.
- **Output**: share of "I do not know", answers without a source, length, refusals.
- **Quality**: thumbs up and down, questions that are asked again in other words, and an AI judge on 1 % of the traffic.
- **Cost**: tokens per answer. A sudden jump is often a loop in an agent.

An early sign that is easy to build: what share of the questions finds no good source in the search? If it rises, people ask about something new, and your documents do not cover it.

## Good alarms

An alarm is a promise: somebody must do something *now*. Everything else belongs on a dashboard or in a weekly report.

| Wake somebody up | Report for the next day | Weekly look |
| --- | --- | --- |
| Service down, many errors | An important feature drifts | Small drift |
| A field suddenly empty | Share of predictions moved a lot | Costs |
| All predictions the same | Quality falls below the limit | New topics |

Each alarm needs three things: what happened, how bad it is, and the first step to take. "PSI = 0.31" is not a message. "Feature price has shifted strongly since 14:00. First check the import job, then the currency field" is one.

## What to do when drift is real

1. Rule out a technical fault. Most drift ends here.
2. Is the quality really worse? Look at a sample by hand, if the truth is not there yet.
3. Train again with newer data, and compare old and new model on the *latest* weeks.
4. If the relation itself changed, new features may be needed. More of the old data does not help.
5. Until then: a simple rule or the older model may be better than a wrong prediction.

Do not train again automatically each time a number moves. If a broken import is the reason, you would teach your model the broken world.

## In the interview: how it sounds

**Interviewer:** "The input drifted, but accuracy is unchanged. Do you act?"

**You:** "I look at it, but I do not train at once. Drift in the input is a warning and not damage. It may be in a feature that hardly counts, or the model generalises well. I check if the accuracy is based on enough recent cases and look at subgroups, because a new group can be hidden in the average. If it is a new group with few examples, I collect labels there first."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Predictions not stored | A table from the first day, with the model version |
| An alarm for each feature | Weight with importance, few alarms |
| Comparing Monday with Sunday | Compare with the same weekday, or whole weeks |
| Only the overall average | Look at important groups separately |
| Automatic training after each drift | First exclude a fault in the data |

## Exercises

1. Write drift detection for a text feature such as "city", including a city that is new.
2. The share of "will leave" predictions jumps from 8 % to 35 % in one night. List your first three checks.
3. Why should the reference for PSI not simply be "last week"?

<details><summary>Solution to exercise 1</summary>

```python
from collections import Counter
from math import log

def psi_text(reference, current, floor=0.001):
    a, b = Counter(reference), Counter(current)
    total = 0
    for value in a.keys() | b.keys():
        p, q = max(a[value] / len(reference), floor), max(b[value] / len(current), floor)
        total += (q - p) * log(q / p)
    return round(total, 3), sorted(b.keys() - a.keys())

old = ["Puri"] * 50 + ["Cuttack"] * 50
print(psi_text(old, ["Puri"] * 48 + ["Cuttack"] * 52))
print(psi_text(old, ["Puri"] * 30 + ["Cuttack"] * 30 + ["Rourkela"] * 40))
```

The list of new values is often more useful than the number, because it tells you what to do.
</details>

<details><summary>Solution to exercise 2</summary>

Was anything released yesterday, model or app? Do the inputs contain empty or strange values, for example one field that is suddenly always zero? Is one group responsible, such as one country or one app version? A real change of the world rarely happens between midnight and one o'clock. A release does.
</details>

<details><summary>Solution to exercise 3</summary>

With slow drift, each week looks like the one before, so the comparison never raises an alarm, although after a year everything is different. Compare with the training data. A second comparison with last week is still useful: it finds sudden faults.
</details>

```questions
[B] What is data drift?
The distribution of the inputs in production differs from the training data, for example other customers, prices or languages.
[B] Why can a model get worse although nobody changed it?
The world changes: behaviour, prices, products and data sources. The model still describes the old world.
[B] What must be stored for each prediction?
An id, the time, the model version, the inputs and the output, so that it can be compared with the real result later.
[I] What is the difference between data drift and concept drift?
Data drift changes the inputs. Concept drift changes the relation between inputs and result, so the same input now has another right answer.
[I] What does PSI measure?
How much the shares of a feature in fixed ranges differ between a reference and current data. Around 0.1 is worth a look, above 0.25 usually a clear change.
[I] Why are p-values bad drift alarms?
With large amounts of data, even meaningless differences become significant. The size of the change is what counts.
[A] How do you monitor quality when labels arrive after months?
Watch inputs, outputs and proxies such as complaints, label a small random sample by hand, estimate with early known cases while correcting for their selection, and keep a control group so that actions do not hide errors.
[A] How does acting on predictions damage your evaluation data?
Successful action prevents the predicted event, so the prediction looks wrong, and new training data contains the effect of the old model. Record the action, keep an untreated random group, and train with it or with weights.
```

```quiz
[
  {"q": "What is the most frequent cause of sudden drift?", "options": ["Customers changed over night", "A technical fault in the data", "The model got tired"], "answer": 1, "why": "Check imports, units and releases first."},
  {"q": "A feature with almost no importance drifts strongly. What do you do?", "options": ["Wake up the team", "Note it, no alarm", "Train again at once"], "answer": 1, "why": "It hardly changes the predictions."},
  {"q": "What is a control group good for?", "options": ["Honest measurement when you act on predictions", "Faster answers", "Saving memory"], "answer": 0, "why": "Otherwise your own action hides the result."}
]
```
