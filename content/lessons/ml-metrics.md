"The model is 95% accurate." It sounds great and may be worthless. This lesson shows how to measure a model so that the number says something about the real world, and how to choose the limit between yes and no.

## The problem it solves

A bank has 10,000 payments, and 100 of them are fraud. A model that always says "not fraud" is right in 99% of the cases. It has also never caught a single thief. **Accuracy** counts all right answers alike. But in real life, the two kinds of mistakes rarely cost the same.

**An analogy.** Think of a smoke detector. It can make two kinds of mistakes. It can scream when you make toast, which is annoying. Or it can stay silent when the house is burning, which is a disaster. A sensible detector is set so that it sometimes screams at toast. The question is never "how often is it right?", but "which mistakes does it make?".

## The confusion matrix

Sort all predictions into four boxes:

| | Predicted: fraud | Predicted: fine |
| --- | --- | --- |
| **Really fraud** | True positive (TP): caught | False negative (FN): missed |
| **Really fine** | False positive (FP): false alarm | True negative (TN): rightly ignored |

```python
import numpy as np

y_true = np.array([1] * 100 + [0] * 9900)                       # 1 = fraud
y_pred = np.array([1] * 80 + [0] * 20 + [1] * 200 + [0] * 9700)

TP = ((y_pred == 1) & (y_true == 1)).sum()
FN = ((y_pred == 0) & (y_true == 1)).sum()
FP = ((y_pred == 1) & (y_true == 0)).sum()
TN = ((y_pred == 0) & (y_true == 0)).sum()
print("TP", TP, " FN", FN, " FP", FP, " TN", TN)

precision = TP / (TP + FP)
recall = TP / (TP + FN)
print("accuracy :", round((TP + TN) / len(y_true), 3), " (always 'fine' would reach 0.99)")
print("precision:", round(precision, 2))
print("recall   :", round(recall, 2))
print("F1       :", round(2 * precision * recall / (precision + recall), 2))
```

```text
TP 80  FN 20  FP 200  TN 9700
accuracy : 0.978  (always 'fine' would reach 0.99)
precision: 0.29
recall   : 0.8
F1       : 0.42
```

Two numbers matter most. Learn them as questions:

- **Precision**: *when the model raises an alarm, how often is it right?* Here 29%. So 7 of 10 alarms are false.
- **Recall**: *of all real cases, how many did it find?* Here 80%. So it missed 20 frauds.

Interestingly, this model has a *lower* accuracy than the useless one, and it is far more valuable.

**Which one is more important?** Ask what a mistake costs:

| Situation | Worse mistake | So you want |
| --- | --- | --- |
| Screening for an illness | Missing a sick person | High recall |
| Spam filter | Losing an important email | High precision |
| Fraud | Both. A missed fraud costs money, a false alarm annoys customers | A balance, decided by cost |

**F1** combines both in one number. It is only high if *both* are high. Use it for comparing models quickly, and look at the two values behind it before you decide.

## The limit is your decision

Most classifiers give a probability. Turning it into yes or no needs a **threshold**, and 0.5 is only a habit. Moving it trades precision for recall:

```python
import numpy as np
from sklearn.datasets import make_classification
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import precision_score, recall_score
from sklearn.model_selection import train_test_split

X, y = make_classification(n_samples=20_000, n_features=8, n_informative=4, weights=[0.95],
                           class_sep=1.5, random_state=0)
Xa, Xb, ya, yb = train_test_split(X, y, stratify=y, random_state=0)
p = LogisticRegression().fit(Xa, ya).predict_proba(Xb)[:, 1]

print("limit  precision  recall  alarms")
for limit in (0.05, 0.1, 0.3, 0.5):
    pred = p >= limit
    print(f"{limit:5}  {precision_score(yb, pred):9.2f}  {recall_score(yb, pred):6.2f}  {pred.sum():6}")
```

```text
limit  precision  recall  alarms
 0.05       0.15    0.68    1262
  0.1       0.28    0.61     579
  0.3       0.78    0.53     184
  0.5       0.93    0.40     117
```

With a low limit, you find more cases and get more false alarms. With a high one, it is the other way round. You cannot have both from the same model. To improve both at once, you need a *better model* or better data.

### Choosing by cost

If you can put a price on the mistakes, the choice becomes a calculation. A missed fraud costs 2,000, and checking an alarm costs 100:

```python
import numpy as np
from sklearn.datasets import make_classification
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split

X, y = make_classification(n_samples=20_000, n_features=8, n_informative=4, weights=[0.95],
                           class_sep=1.5, random_state=0)
Xa, Xb, ya, yb = train_test_split(X, y, stratify=y, random_state=0)
p = LogisticRegression().fit(Xa, ya).predict_proba(Xb)[:, 1]

def cost(limit, miss=2000, check=100):
    alarm = p >= limit
    return miss * ((yb == 1) & ~alarm).sum() + check * alarm.sum()

limits = np.linspace(0.01, 0.99, 99)
best = limits[np.argmin([cost(t) for t in limits])]
print("best limit:", best.round(2))
for t in (0.5, best):
    print(f"limit {t:.2f}: {((yb == 1) & (p < t)).sum()} missed, {(p >= t).sum()} alarms, cost {cost(t):,}")
```

```text
best limit: 0.15
limit 0.50: 162 missed, 117 alarms, cost 335,700
limit 0.15: 115 missed, 358 alarms, cost 265,800
```

Choose the limit on the **validation** data, not on the test data. It is a setting like any other. As a rule of thumb: if probabilities are reliable, raise an alarm when p × (cost of a miss) is larger than the cost of a check, which here means p > 100 / 2000 = 0.05. Our search found 0.15 instead. That is a hint that the small probabilities of this model are too high, so the rule would raise too many alarms. Whether you may trust a probability is the topic of a later section.

## Comparing models without a limit

**ROC-AUC** looks at all possible limits at once. It has a simple meaning: *take one real case and one harmless case at random. How often does the model give the real one the higher score?*

```python
import numpy as np
from sklearn.metrics import average_precision_score, roc_auc_score

y = np.array([0, 0, 1, 0, 1, 1])
score = np.array([0.1, 0.4, 0.35, 0.2, 0.8, 0.7])
pairs = [(p > n) + 0.5 * (p == n) for p in score[y == 1] for n in score[y == 0]]
print("by counting pairs:", round(float(np.mean(pairs)), 3), " roc_auc_score:", round(roc_auc_score(y, score), 3))

rng = np.random.default_rng(0)                # rare cases: 1 in 200
y = (rng.uniform(size=100_000) < 0.005).astype(int)
score = rng.normal(size=100_000) + 2 * y
print("ROC-AUC looks great:", round(roc_auc_score(y, score), 2))
print("average precision  :", round(average_precision_score(y, score), 1))
```

```text
by counting pairs: 0.889  roc_auc_score: 0.889
ROC-AUC looks great: 0.92
average precision  : 0.2
```

0.5 means guessing, and 1.0 means perfect sorting. But look at the second example. When cases are very rare, ROC-AUC can be high while most alarms are still false. For rare cases, look at the **precision-recall** curve and its summary, the *average precision*.

## More than two classes

With several classes, the confusion matrix gets larger, and it becomes the most interesting picture of all. It shows *which* classes are mixed up:

```python
import numpy as np
from sklearn.metrics import confusion_matrix, f1_score

names = ["billing", "bug", "feature"]
y_true = np.array([0] * 50 + [1] * 40 + [2] * 10)
y_pred = np.array([0] * 47 + [1] * 3 + [1] * 36 + [0] * 4 + [2] * 3 + [1] * 7)
print("rows: truth, columns: prediction")
for name, row in zip(names, confusion_matrix(y_true, y_pred)):
    print(f"{name:8}", row)
print("micro F1:", round(f1_score(y_true, y_pred, average="micro"), 2),
      " macro F1:", round(f1_score(y_true, y_pred, average="macro"), 2))
```

```text
rows: truth, columns: prediction
billing  [47  3  0]
bug      [ 4 36  0]
feature  [0 7 3]
micro F1: 0.86  macro F1: 0.74
```

Most feature requests are taken for bugs. Now you know what to fix: more examples of features, or a clearer definition.

**Micro** averages count each *example* the same, so large classes dominate. **Macro** averages count each *class* the same, so a small, badly recognised class shows up. When small classes matter, report macro.

## Can you trust the probability?

If the model says 80% for 100 cases, about 80 of them should be positive. Then it is **calibrated**. This matters as soon as you calculate with the probabilities, for example in the cost rule from above.

```python
import numpy as np

rng = np.random.default_rng(0)
true_p = rng.uniform(size=50_000)
y = rng.uniform(size=50_000) < true_p
overconfident = np.clip(0.5 + (true_p - 0.5) * 1.8, 0.01, 0.99)      # pushes values to the edges

for name, p in (("honest", true_p), ("overconfident", overconfident)):
    group = (p >= 0.85) & (p < 0.95)
    print(f"{name:14} says about 90%, and it happens in {y[group].mean():.0%}")
```

```text
honest         says about 90%, and it happens in 90%
overconfident  says about 90%, and it happens in 73%
```

Both models sort the cases in the same order, so they have the same ROC-AUC. But the numbers of the second one mislead you. You can repair it afterwards with `CalibratedClassifierCV` on separate data. Language models that are asked "how sure are you, in percent?" are often badly calibrated as well, so check it before you rely on it.

## Measuring numbers: regression

```python
import numpy as np

y = np.array([100, 200, 300, 1000])
a = np.array([110, 190, 310, 990])            # always wrong by 10
b = np.array([100, 200, 300, 960])            # perfect, except once by 40
for name, pred in (("A", a), ("B", b)):
    e = pred - y
    print(name, "MAE", np.abs(e).mean(), " RMSE", np.sqrt((e ** 2).mean()).round(1),
          " MAPE", f"{(np.abs(e) / y).mean():.1%}")
```

```text
A MAE 10.0  RMSE 10.0  MAPE 4.8%
B MAE 10.0  RMSE 20.0  MAPE 1.0%
```

- **MAE** is the average absolute error, in the unit of the target. It is easy to explain.
- **RMSE** punishes large errors more. Choose it if one big mistake is worse than many small ones.
- **MAPE** is in percent. It fails when true values are near 0.

By MAE both are equal. By RMSE, A is better, and by MAPE, B is, because its single error hits a large value. Which one *is* better depends on what your customer suffers from.

## Look at the mistakes

A number tells you *how good*, but only examples tell you *why not better*. Take the 50 worst mistakes, look at each one, and note the reason. Often you find wrong labels, one type of input that nobody had thought of, or a missing feature. Also compute the metric for **groups**: by region, by language, by age group. A model with 90% overall can be at 60% for one group. That is a quality problem and may be a legal one.

## In the interview: how it sounds

**Interviewer:** "Explain precision and recall without formulas."

**You:** "I go fishing with a net. Recall is the share of the fish in the lake that I catch. Precision is the share of my catch that is fish and not old boots. With a huge net, I catch all fish and many boots: high recall, low precision."

**Interviewer:** "Which would you optimise for a filter that hides harmful comments?"

**You:** "That is a decision about costs. If hidden comments are reviewed by people, I prefer recall and let them sort out the false alarms, up to what the team can handle. If deletion is automatic, wrongly deleted comments weigh more, so I need high precision, and I would send the uncertain middle to a person."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Accuracy with unequal classes | Precision, recall, average precision |
| Keeping 0.5 without a thought | Choose the limit by cost, on validation data |
| Reporting only F1 | Show both parts |
| One number for everybody | Compute it for groups |
| Calculating with uncalibrated probabilities | Check them, calibrate if needed |

## Exercises

1. A test has 95 TP, 5 FN, 50 FP and 850 TN. Compute precision and recall.
2. Your boss wants 100% recall. How can you deliver it at once, and what is the problem?
3. Precision fell from 90% to 60% overnight, although the model was not changed. Give two possible reasons.

<details><summary>Solution to exercise 1</summary>

Precision = 95 / 145 ≈ 66%. Recall = 95 / 100 = 95%.
</details>

<details><summary>Solution to exercise 2</summary>

Raise an alarm for everything. Every real case is found, and precision falls to the share of real cases, perhaps 1%. This is why recall must never be reported alone. Ask for "the best precision with a recall of at least 95%".
</details>

<details><summary>Solution to exercise 3</summary>

The real cases may have become rarer (precision depends on the base rate, recall does not). Or the inputs have changed: a new customer group, a changed form, a broken feature that is suddenly always 0.
</details>

```questions
[B] What is a confusion matrix?
A table that counts predictions by true class and predicted class. For two classes it holds true and false positives and negatives.
[B] What are precision and recall?
Precision is the share of alarms that are right. Recall is the share of real cases that are found.
[B] Why can accuracy mislead?
If one class is rare, always predicting the other gives a high accuracy without finding a single case.
[I] What does the ROC-AUC mean?
The probability that a randomly chosen positive case gets a higher score than a randomly chosen negative one. 0.5 is guessing.
[I] When do you use the precision-recall curve instead of ROC?
When positives are rare. ROC includes the many true negatives and can look good although most alarms are false.
[I] What is the difference between MAE and RMSE?
MAE averages absolute errors. RMSE squares them first, so large errors count more.
[A] How do you choose a classification threshold?
From the cost of false alarms and misses, or from a limit such as the number of cases a team can check per day. Optimise it on validation data, use calibrated probabilities if you calculate with them, confirm it once on the test set, and review it when the base rate changes.
[A] What do you do about strong class imbalance?
Choose fitting metrics and a threshold first, which often solves most of it. Then try class weights, or resampling of the training data only. Resampling changes the probabilities, so recalibrate. Collecting more rare cases usually helps most, and for extreme cases anomaly detection may fit better.
```

```quiz
[
  {"q": "Of 50 alarms, 40 were right. What is 80%?", "options": ["Recall", "Precision", "Accuracy"], "answer": 1, "why": "It asks how often an alarm is right."},
  {"q": "You lower the threshold. What usually happens?", "options": ["Recall rises, precision falls", "Both rise", "Nothing"], "answer": 0, "why": "More cases are found, along with more false alarms."},
  {"q": "A small class is recognised badly. Which average shows it?", "options": ["Micro", "Macro"], "answer": 1, "why": "Each class counts equally."}
]
```
