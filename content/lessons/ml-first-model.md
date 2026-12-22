Machine learning means that a program finds a rule from examples, where you would otherwise have to write it. In this lesson you build your first model, find out honestly how good it is, and learn about the one mistake that fools more beginners than any other.

## The problem it solves

How much is a flat worth? You could write rules: 5,000 per square metre, plus something for a balcony, less for a noisy street. But how much less? Nobody knows exactly. What you do have is a list of 1,000 flats that have been sold. Machine learning looks for the numbers that fit these examples best.

**An analogy.** A child learns what a dog is without a definition. She sees dogs, somebody says "dog", and after some time she recognises dogs that she has never seen before. The last part is the important one. Recognising the *same* dog again would be memory. Recognising a **new** one is learning.

## The words you need

| Word | Meaning | In the example |
| --- | --- | --- |
| Example (row) | One case | One flat |
| Feature (`X`) | What you know in advance | Size, rooms, age |
| Target (`y`) | What you want to predict | Price |
| Model | A rule with adjustable numbers | price = a × size + b × rooms + c |
| Training (`fit`) | Finding these numbers | |
| Prediction (`predict`) | Applying the rule to new cases | |

If the target is a **number**, it is **regression**. If it is a **category** (spam or not, which of three species), it is **classification**. Both are **supervised learning**, since the examples contain the right answers. If you have no answers and look for groups, that is **unsupervised learning**.

## Your first model

The Iris data set contains measurements of 150 flowers of three species. It is small, clean, and comes with scikit-learn:

```python
from sklearn.datasets import load_iris
from sklearn.neighbors import KNeighborsClassifier

data = load_iris()
X, y = data.data, data.target
print("shape of X:", X.shape, " shape of y:", y.shape)
print("first flower:", X[0], "->", data.target_names[y[0]])

model = KNeighborsClassifier(n_neighbors=5)
model.fit(X, y)                               # learn
print("prediction:", data.target_names[model.predict([[6.0, 3.0, 4.8, 1.8]])[0]])
```

```text
shape of X: (150, 4)  shape of y: (150,)
first flower: [5.1 3.5 1.4 0.2] -> setosa
prediction: virginica
```

Every scikit-learn model works like this: create it, `fit`, `predict`. If you know one, you can use a hundred.

The model here is one of the simplest. **k nearest neighbours** remembers all flowers. For a new one, it finds the five most similar and lets them vote. It is so simple that you can write it yourself:

```python
import numpy as np
from sklearn.datasets import load_iris

X, y = load_iris(return_X_y=True)

def knn(new, k=5):
    distances = np.sqrt(((X - new) ** 2).sum(axis=1))
    nearest = np.argsort(distances)[:k]       # positions of the k closest flowers
    votes = np.bincount(y[nearest])
    return int(votes.argmax()), votes.tolist()

print(knn(np.array([6.0, 3.0, 4.8, 1.8])))
```

```text
(2, [0, 1, 4])
```

## How good is it? The wrong way first

Let us ask the model about the flowers that it has already seen:

```python
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.neighbors import KNeighborsClassifier

rng = np.random.default_rng(0)
X = rng.normal(size=(400, 5))
y = rng.integers(0, 2, 400)                   # pure coin tosses: there is NOTHING to learn

model = KNeighborsClassifier(n_neighbors=1).fit(X, y)
print("score on the same data:", model.score(X, y))

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, random_state=0)
model = KNeighborsClassifier(n_neighbors=1).fit(X_train, y_train)
print("score on new data     :", round(model.score(X_test, y_test), 1))
```

```text
score on the same data: 1.0
score on new data     : 0.5
```

A perfect score of 100%, on data in which there is *nothing to learn*! With one neighbour, the nearest flower to each flower is the flower itself. The model has memorised everything and understood nothing. On new data it is as good as a coin.

This is the most important rule of the whole field: **never judge a model by the data it was trained on.** Keep some examples aside, the **test set**, and use them only at the end. An exam in which the questions are known in advance proves nothing.

`random_state=0` fixes the shuffling, so that you get the same split each time. For classification, add `stratify=y`, so that both parts have the same share of each class.

## Overfitting and underfitting

```python
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeRegressor

rng = np.random.default_rng(1)
X = np.sort(rng.uniform(0, 6, 200)).reshape(-1, 1)
y = np.sin(X).ravel() + rng.normal(0, 0.3, 200)          # a wave plus noise
Xa, Xb, ya, yb = train_test_split(X, y, test_size=0.4, random_state=0)

print("depth  train  test")
for depth in (1, 2, 4, 8, 20):
    m = DecisionTreeRegressor(max_depth=depth, random_state=0).fit(Xa, ya)
    print(f"{depth:5}  {m.score(Xa, ya):5.2f}  {m.score(Xb, yb):5.2f}")
```

```text
depth  train  test
    1   0.74   0.81
    2   0.81   0.88
    4   0.90   0.85
    8   0.97   0.79
   20   1.00   0.77
```

Follow the two columns. With growing freedom, the score on the training data rises all the way to a perfect 1.00. The score on new data rises first, and then it **falls**.

- **Underfitting** (depth 1): the model is too simple. Both scores are lower than they could be.
- **Overfitting** (depth 20): the model learns the noise by heart. The training score is great and the test score is worse.
- In between lies the right amount.

The gap between the two columns is your most important signal. If it is large, you need a simpler model, more data, or a brake (*regularisation*, in the next lesson). If both are low, you need a stronger model or better features.

Specialists call this the **bias-variance trade-off**. *Bias* is the error of a model that is too rigid. *Variance* is the error of one that reacts to every coincidence in its data.

## Three parts, not two

If you try 50 settings and take the one with the best *test* score, you have used the test set to choose. It is no longer new, and the score is too optimistic. So divide into three:

| Part | Typical share | For |
| --- | --- | --- |
| Training | 60–80% | `fit` |
| Validation | 10–20% | Comparing models and settings |
| Test | 10–20% | One final check |

With little data, use **cross-validation** instead of a fixed validation part. Cut the training data into five pieces. Train five times, each time leaving out another piece for checking, and take the average:

```python
from sklearn.datasets import load_iris
from sklearn.model_selection import cross_val_score
from sklearn.neighbors import KNeighborsClassifier

X, y = load_iris(return_X_y=True)
for k in (1, 5, 15, 75):
    s = cross_val_score(KNeighborsClassifier(n_neighbors=k), X, y, cv=5)
    print(f"k={k:2}: {s.mean():.2f} (from {s.min():.2f} to {s.max():.2f})")
```

```text
k= 1: 0.96 (from 0.93 to 1.00)
k= 5: 0.97 (from 0.93 to 1.00)
k=15: 0.97 (from 0.93 to 1.00)
k=75: 0.88 (from 0.80 to 0.93)
```

You also see how much the score **varies**. If two models differ by 0.01 and the values swing by 0.05, the difference means nothing.

## Leakage: too good to be true

**Data leakage** means that the model gets information in training that it will not have in real life. The scores look wonderful, and the model fails on the first day. A demonstration with pure noise:

```python
import numpy as np
from sklearn.feature_selection import SelectKBest
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score
from sklearn.pipeline import make_pipeline

rng = np.random.default_rng(0)
X = rng.normal(size=(100, 5000))              # 5,000 meaningless columns
y = rng.integers(0, 2, 100)                   # random labels

best = SelectKBest(k=20).fit_transform(X, y)  # WRONG: chooses columns with ALL the labels
wrong = cross_val_score(LogisticRegression(), best, y, cv=5).mean()

pipe = make_pipeline(SelectKBest(k=20), LogisticRegression())   # chooses inside each training part
right = cross_val_score(pipe, X, y, cv=5).mean()
print("with leakage above 80%:", wrong > 0.8, "| honest result near 50%:", 0.3 < right < 0.7)
```

```text
with leakage above 80%: True | honest result near 50%: True
```

There is nothing to find, and yet the first version claims to be right in more than 80% of the cases. Among 5,000 random columns, some match the labels by chance, and we picked them while looking at the answers of the test part.

Typical leaks in practice:

- Scaling, filling gaps or choosing columns **before** splitting. Cure: a pipeline.
- A column that is only known **afterwards**: "date of cancellation" when you predict cancellations.
- The same person in the training and in the test part. Cure: split by person (`GroupKFold`).
- Time series that are shuffled, so that the model knows tomorrow. Cure: train on the past and test on the future.

**If a result is too good, look for a leak before you celebrate.**

## Always compare with something simple

Is 95% accuracy good? If 95% of the cases belong to one class, a program that always says the same thing reaches it as well. So build a **baseline** first:

```python
import numpy as np
from sklearn.dummy import DummyClassifier

y = np.array([0] * 95 + [1] * 5)
X = np.zeros((100, 1))
print("always the most frequent class:", DummyClassifier().fit(X, y).score(X, y))
```

```text
always the most frequent class: 0.95
```

The baseline can also be the current solution, a rule of thumb, or "the same as yesterday" for a forecast. If your model is not clearly better, the simple solution wins. It costs less and never needs to be retrained.

## The steps of a project

1. **What decision** will be made with the prediction? If nobody can say, stop here.
2. Collect data, look at it, clean it.
3. Set the test part aside.
4. Baseline, then a simple model.
5. Look at the mistakes. Improve the features, the data, and then the model.
6. One final check with the test part.
7. Put it into use, and keep watching. The world changes, and models grow old.

Beginners spend their time on step 4. Experienced people spend it on steps 1, 2 and 5.

## In the interview: how it sounds

**Interviewer:** "Your model has 99% on the training data and 70% on the test data. What do you do?"

**You:** "It overfits. I would look at the learning curve first. If the test score still rises with more data, more data helps. Otherwise I make the model simpler, add regularisation, or remove features that carry no information. I also check whether training and test data really come from the same source, because a difference there looks similar."

**Interviewer:** "And if it is 99% on both?"

**You:** "Then I am suspicious. I look for leakage, for repeated rows in both parts, and I compare with the baseline."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Measuring on the training data | A separate test set |
| Preparing the data before the split | Split first, use a pipeline |
| Choosing settings by the test score | A validation set or cross-validation |
| Shuffling time series | Train on the past, test on the future |
| No baseline | `DummyClassifier` or a simple rule |

## Exercises

1. Regression or classification? (a) tomorrow's temperature, (b) whether a customer leaves, (c) a rating from 1 to 5.
2. You predict whether a patient will be admitted to hospital. One column is "ward number". What is wrong?
3. Change k in the first model to 150. What happens, and why?

<details><summary>Solution to exercise 1</summary>

(a) Regression. (b) Classification. (c) Both are possible. As classes, the model does not know that 4 is closer to 5 than to 1. As regression, it may answer 3.7, which you would have to round. This is called an ordinal problem.
</details>

<details><summary>Solution to exercise 2</summary>

A ward number exists only for people who were admitted. The column contains the answer, and it is empty at the moment when you need the prediction. That is leakage.
</details>

<details><summary>Solution to exercise 3</summary>

All 150 flowers vote for each new one, so the result is always the same, whatever you measure. It is the strongest possible underfitting. k = 1 is the other extreme.
</details>

```questions
[B] What is the difference between supervised and unsupervised learning?
Supervised learning has examples with the right answers and learns to predict them. Unsupervised learning has no answers and looks for structure, such as groups.
[B] Why do we split data into training and test sets?
To measure how the model does on data it has not seen. On the training data, memorising would look like learning.
[B] What are features and targets?
Features are the known inputs. The target is what the model should predict.
[I] What is overfitting, and how do you recognise it?
The model learns the noise of the training data. The training score is much better than the validation score. More data, a simpler model or regularisation help.
[I] What is data leakage? Give an example.
Information enters the training that is not available at prediction time or comes from the test data, such as scaling with the mean of all rows, or a column that is only filled after the event.
[I] How does k-fold cross-validation work?
The data is cut into k parts. The model is trained k times, each time tested on another part, and the scores are averaged. It uses all data and shows how much the score varies.
[A] Explain the bias-variance trade-off.
Expected error is made of bias squared, variance and noise that cannot be avoided. Simple models have high bias, flexible ones high variance. Regularisation, more data and averaging many models reduce variance. Very large neural networks do not follow the simple picture, since their test error can fall again (double descent).
[A] How do you validate a model for time series?
Never shuffle. Train on a window of the past and test on the period after it, then move forward and repeat. Leave a gap if features or labels overlap, compute rolling features only from the past, and compare with the last known value as a baseline.
```

```quiz
[
  {"q": "Training score 0.99, test score 0.71. What is this?", "options": ["Underfitting", "Overfitting", "A perfect model"], "answer": 1, "why": "A large gap means that the model learned details that do not generalise."},
  {"q": "When do you fit the scaler?", "options": ["On all data before the split", "On the training part only", "On the test part"], "answer": 1, "why": "Otherwise information from the test part leaks in."},
  {"q": "98% of the emails are not spam. A model has 98% accuracy. What do you conclude?", "options": ["Excellent", "It may be no better than always saying no", "It overfits"], "answer": 1, "why": "Compare with the baseline."}
]
```
