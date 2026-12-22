A model in a notebook is an experiment. A **pipeline** turns it into something you can repeat, test and hand over. In this lesson you connect cleaning, preparation and model into one object, and let the computer search for good settings.

## The problem it solves

Real tables have numbers with gaps, categories as text, and columns in different units. Before a model can work, you have to fill, convert and scale. If you do that by hand, you will at some point prepare the training data differently from the live data. The model then receives numbers with another meaning, and nobody notices, since there is no error message.

**An analogy.** Think of an assembly line. Raw parts go in at one end, and the finished product comes out at the other. Every part passes the same stations in the same order. Nobody carries parts around the line by hand.

## Preparing columns

```python
import numpy as np
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import OneHotEncoder, StandardScaler

age = np.array([[20.0], [np.nan], [40.0], [60.0]])
filled = SimpleImputer(strategy="median").fit_transform(age)
print("filled:", filled.ravel())
print("scaled:", StandardScaler().fit_transform(filled).ravel().round(2))

enc = OneHotEncoder(handle_unknown="ignore").fit([["Puri"], ["Cuttack"], ["Puri"]])
print("columns:", enc.categories_[0].tolist())
print("Puri  ->", enc.transform([["Puri"]]).toarray()[0])
print("Delhi ->", enc.transform([["Delhi"]]).toarray()[0], "(never seen before)")
```

```text
filled: [20. 40. 40. 60.]
scaled: [-1.41  0.    0.    1.41]
columns: ['Cuttack', 'Puri']
Puri  -> [0. 1.]
Delhi -> [0. 0.] (never seen before)
```

- **Imputing** fills gaps. The median is robust against extreme values.
- **Scaling** brings all numbers to a mean of 0 and a standard deviation of 1. Models that work with distances or weights need it: kNN, linear models, neural networks. Trees do not.
- **One-hot encoding** turns each category into its own column with 0 or 1. Why not simply number them, Puri = 1, Cuttack = 2, Delhi = 3? Because the model would believe that Delhi is three times Puri, and that Cuttack lies in between.

Notice the two steps `fit` and `transform`. `fit` *learns* something: the median, the mean, the list of categories. `transform` *applies* it. **`fit` may only ever see training data.**

## One object for everything

`ColumnTransformer` sends each column to the right station, and `Pipeline` puts the model at the end:

```python
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score, train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

rng = np.random.default_rng(0)
n = 2000
df = pd.DataFrame({"age": rng.normal(40, 12, n), "visits": rng.poisson(5, n).astype(float),
                   "city": rng.choice(["Puri", "Cuttack", "Delhi"], n), "customer_id": np.arange(n)})
score = 0.08 * (df["age"] - 40) + 0.5 * (df["visits"] - 5) + (df["city"] == "Puri") * 1.5
y = (rng.uniform(size=n) < 1 / (1 + np.exp(-score))).astype(int)
df.loc[rng.choice(n, 200, replace=False), "age"] = np.nan          # real data has gaps

numbers = make_pipeline(SimpleImputer(strategy="median"), StandardScaler())
prepare = ColumnTransformer([("num", numbers, ["age", "visits"]),
                             ("cat", OneHotEncoder(handle_unknown="ignore"), ["city"])])      # customer_id is left out
model = make_pipeline(prepare, LogisticRegression())

X_train, X_test, y_train, y_test = train_test_split(df, y, stratify=y, random_state=0)
print("cross-validation:", cross_val_score(model, X_train, y_train, cv=5).mean().round(2))
model.fit(X_train, y_train)
new = pd.DataFrame({"age": [np.nan], "visits": [9.0], "city": ["Mumbai"]})      # a gap and an unknown city
print("one new customer:", model.predict_proba(new)[0, 1].round(2))
```

```text
cross-validation: 0.75
one new customer: 0.92
```

Look at what this gives you:

- **No leakage.** In cross-validation, the *whole* pipeline is trained again in each round. Median and mean come from the training part only.
- **One call for new data.** `model.predict(raw_table)` does everything. The person who uses the model does not need to know how you scaled.
- **It survives surprises.** A gap and an unknown city do not break it.
- **One file to save.** The preparation and the model can never get separated.

## Your own station

Any function on columns can become a part of the pipeline:

```python
import numpy as np
import pandas as pd
from sklearn.preprocessing import FunctionTransformer

def add_features(df):
    out = df.copy()
    out["price_per_sqm"] = out["price"] / out["size"]
    out["is_weekend"] = pd.to_datetime(out["date"]).dt.dayofweek >= 5
    out["log_price"] = np.log1p(out["price"])      # squeezes very large values together
    return out.drop(columns=["date"])

df = pd.DataFrame({"price": [5000, 90000], "size": [50, 100], "date": ["2026-12-19", "2026-12-22"]})
print(FunctionTransformer(add_features).fit_transform(df).round(1).to_string(index=False))
```

```text
 price  size  price_per_sqm  is_weekend  log_price
  5000    50          100.0        True        8.5
 90000   100          900.0       False       11.4
```

Good features often bring more than a better model. Think about what an expert would look at: ratios (price *per* square metre), times (weekday, days since the last visit), counts (orders in the last 30 days). For dates and hours, remember that 23:00 and 1:00 are close to each other. You can express that with a sine and a cosine of the hour.

## Finding good settings

A model has two kinds of numbers. **Parameters** are learned by `fit`, such as weights. **Hyperparameters** are chosen by you, such as the depth of a tree. To find good ones, try several with cross-validation:

```python
import numpy as np
from scipy.stats import loguniform
from sklearn.datasets import make_classification
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GridSearchCV, RandomizedSearchCV, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

X, y = make_classification(300, 100, n_informative=5, n_redundant=0, class_sep=1.5, random_state=0)
Xa, Xb, ya, yb = train_test_split(X, y, random_state=0)
pipe = Pipeline([("scale", StandardScaler()), ("clf", LogisticRegression(max_iter=2000))])

grid = GridSearchCV(pipe, {"clf__C": [0.001, 0.01, 0.1, 1, 10, 100]}, cv=5).fit(Xa, ya)
for c, s in zip(grid.cv_results_["param_clf__C"], grid.cv_results_["mean_test_score"]):
    print(f"C={float(c):<6g} {s:.2f}")
print("best C:", float(grid.best_params_["clf__C"]), " on the test data:", round(grid.score(Xb, yb), 2))

rand = RandomizedSearchCV(pipe, {"clf__C": loguniform(1e-4, 1e2)}, n_iter=20, cv=5, random_state=0).fit(Xa, ya)
print("random search is about as good:", abs(rand.best_score_ - grid.best_score_) < 0.03)
```

```text
C=0.001  0.75
C=0.01   0.80
C=0.1    0.83
C=1      0.82
C=10     0.80
C=100    0.80
best C: 0.1  on the test data: 0.85
random search is about as good: True
```

The name `clf__C` means "the setting `C` of the step `clf`". `C` is the inverse of the brake from the lesson on linear models: a small `C` is a strong brake. Follow the scores from top to bottom. A brake that is too strong keeps the model from learning, one that is too weak lets it learn noise, and the best value lies in between.

- **Grid search** tries all combinations. With 4 settings of 5 values each and 5 folds, that is 3,125 trainings.
- **Random search** tries a fixed number of random combinations. It is usually better for more than two settings, since it tests more different values of the ones that matter.
- **Bayesian search**, for example with Optuna, learns from earlier tries where it is worth looking.

Vary settings such as `C` or the learning rate by **factors** (0.01, 0.1, 1) and not by steps (1, 2, 3).

The best cross-validation score is slightly too optimistic, as it is the best of many tries. That is why there is a separate test set, which you use once.

Do not expect miracles. Tuning often brings one or two percentage points. Better data and better features bring more.

## Do you have enough data?

A **learning curve** shows whether collecting more would help:

```python
from sklearn.datasets import make_classification
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import learning_curve

X, y = make_classification(3000, 20, n_informative=8, flip_y=0.05, random_state=0)
sizes, train, valid = learning_curve(RandomForestClassifier(60, random_state=0), X, y,
                                     train_sizes=[100, 400, 1200, 2400], cv=5, shuffle=True, random_state=0)
for n, v in zip(sizes, valid.mean(axis=1)):
    print(f"{n:5} rows: {v:.2f}")
```

```text
  100 rows: 0.85
  400 rows: 0.89
 1200 rows: 0.92
 2400 rows: 0.92
```

If the curve still rises at the end, more data will help. If it is flat, save your money and work on the features or the model.

## Saving and loading

```python
import io
import joblib
from sklearn.dummy import DummyClassifier

model = DummyClassifier().fit([[0], [0]], [1, 1])
file = io.BytesIO()                           # normally a path such as "model.joblib"
joblib.dump({"model": model, "features": ["age"], "trained_on": "2026-12-22"}, file)
file.seek(0)
bundle = joblib.load(file)
print(bundle["model"].predict([[5]]), bundle["features"])
```

```text
[1] ['age']
```

Two warnings. **Never load a model file from a source that you do not trust.** joblib and pickle files can run any code while they are being opened. Formats such as ONNX or safetensors do not have this problem. And write down the version of scikit-learn: a file from one version may behave differently in another.

Save what somebody needs to *repeat* the training as well: the data version, the settings, the metrics, and the code version. Tools like **MLflow** do that for you. We come back to them in the MLOps part.

## Test the whole line

A pipeline is code, so test it like code. Three small tests catch most accidents:

- **A fixed example.** Take three raw rows and their predictions from the day of the release, and check that the numbers are still the same after each change.
- **Broken input.** Send a row with a gap, an unknown category and a text where a number should be. Decide what should happen in each case, and check that it does.
- **A simple relation.** If two customers differ only in the number of visits, the one with more visits should not get a lower score. You know such facts about your subject, and a program can check them.

These tests run in a second. They are worth more than another round of tuning, because they protect you from the mistakes that nobody sees.

## In the interview: how it sounds

**Interviewer:** "Your model was excellent offline and is poor in production. What do you check?"

**You:** "First, whether production prepares the data in exactly the same way. Different handling of gaps, units or time zones is the most common reason. It is called training-serving skew. I would take some live inputs, run them through the training pipeline and compare the features one by one."

**You:** "Second, leakage. Perhaps a column was known in training and is not yet known at the time of the prediction. Third, whether the world has changed since the data was collected. I compare the distributions of the features then and now."

**Interviewer:** "How do you prevent the first one?"

**You:** "A single pipeline object that contains the preparation, saved and deployed as one piece, and a test that feeds a few fixed raw rows through it."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| `fit_transform` on the test data | Only `transform`, or use a pipeline |
| Numbering categories for linear models | One-hot encoding |
| One-hot encoding a column with 10,000 values | Group rare ones, or use target encoding with care |
| Tuning on the test data | Cross-validation on the training part |
| Leaving an id column in | Remove it: it only helps to memorise |

## Exercises

1. A grid has 3 × 4 × 2 combinations and 5 folds. How many models are trained?
2. Why must the scaler be inside the cross-validation and not before it?
3. Encode the hour of the day so that 23 and 0 are close together.

<details><summary>Solution to exercise 1</summary>

3 × 4 × 2 × 5 = 120, and one more at the end on all training data with the best settings, so 121.
</details>

<details><summary>Solution to exercise 2</summary>

Before the cross-validation, it would compute the mean from all rows, including those that later serve for checking. Then the check is no longer independent. With a scaler, the effect is usually small. With feature selection or target encoding, it can be huge.
</details>

<details><summary>Solution to exercise 3</summary>

```python
import numpy as np

def encode(hour):
    angle = 2 * np.pi * hour / 24
    return np.array([np.sin(angle), np.cos(angle)])

far = lambda a, b: np.linalg.norm(encode(a) - encode(b)).round(2)
print("23 and 0:", far(23, 0), "  12 and 0:", far(12, 0))
```

The hours lie on a circle like on a clock face.
</details>

```questions
[B] What is a scikit-learn pipeline?
A chain of preparation steps with a model at the end that behaves like a single model, with one fit and one predict.
[B] What is one-hot encoding?
Turning a category into several columns with 0 or 1, one for each possible value, so that no false order is created.
[B] What is the difference between a parameter and a hyperparameter?
Parameters are learned from data during training. Hyperparameters are set before it, for example the depth of a tree or the learning rate.
[I] How does a pipeline prevent leakage?
In cross-validation, all steps are fitted on the training folds only. Statistics such as means never see the validation fold.
[I] When is random search better than grid search?
With several hyperparameters of which only a few matter. It tests more different values of each one for the same effort.
[I] What does a learning curve show?
The score as a function of the amount of training data. If the validation score is still rising, more data helps. If both curves are flat and low, the model or the features are too weak.
[A] What is training-serving skew, and how do you avoid it?
Features are computed differently in training and in production, or at a different point in time. Share the code or use a feature store with point-in-time correctness, deploy the preparation with the model, log live features, and compare their distributions with the training data.
[A] What is nested cross-validation?
An inner loop chooses hyperparameters, and an outer loop measures the whole procedure on folds that the choice has not seen. It gives an honest estimate with little data, at the price of many more trainings.
```

```quiz
[
  {"q": "Which call is right for the test data?", "options": ["scaler.fit_transform(X_test)", "scaler.transform(X_test)", "scaler.fit(X_test)"], "answer": 1, "why": "The values learned from the training data are applied."},
  {"q": "The learning curve is flat from 5,000 rows on. What helps?", "options": ["Ten times more of the same data", "Better features or another model", "A smaller test set"], "answer": 1, "why": "More of the same brings nothing new."},
  {"q": "What is dangerous about loading a .joblib file from the internet?", "options": ["It is slow", "It can run any code", "It uses too much memory"], "answer": 1, "why": "Pickle-based files are programs, not only data."}
]
```
