For tables with rows and columns, the best model is usually not a neural network. It is a team of decision trees. This lesson takes you from a single tree, which you can read like a flow chart, to gradient boosting, which wins most competitions on tabular data.

## The problem it solves

Linear models add up effects. But many rules in life have the form "if ..., then ...". A discount only works for new customers. A medicine helps only above a certain dose. Trees are made for such rules. They need little preparation, cope with features of very different sizes, and find combinations on their own.

**An analogy.** A single tree is the game of twenty questions: "Is it larger than a cat? Can it fly?" A **random forest** asks a hundred people who have each seen something different, and lets them vote. **Boosting** is a row of students, in which each one corrects the mistakes that the previous ones have left.

## One tree

```python
from sklearn.datasets import load_iris
from sklearn.tree import DecisionTreeClassifier, export_text

data = load_iris()
tree = DecisionTreeClassifier(max_depth=2, random_state=0).fit(data.data[:, 2:], data.target)
print(export_text(tree, feature_names=["petal length", "petal width"], decimals=1))
print("score on its own data:", round(tree.score(data.data[:, 2:], data.target), 2))
```

```text
|--- petal width <= 0.8
|   |--- class: 0
|--- petal width >  0.8
|   |--- petal width <= 1.8
|   |   |--- class: 1
|   |--- petal width >  1.8
|   |   |--- class: 2

score on its own data: 0.96
```

You can explain this model to anybody. Two questions about a petal, and the species is known in 96% of the cases.

### How does a tree find its questions?

It tries every feature and every possible limit, and takes the question that separates the classes best. "Best" is measured by **impurity**: 0 if all examples in a group belong to one class. A common measure is Gini, the chance of being wrong if you guess according to the shares:

```python
import numpy as np

def gini(labels):
    _, counts = np.unique(labels, return_counts=True)
    p = counts / counts.sum()
    return 1 - (p ** 2).sum()

def best_split(x, y):
    best = (gini(y), None)
    values = np.unique(x)
    for limit in (values[:-1] + values[1:]) / 2:           # the middle between neighbours
        left, right = y[x <= limit], y[x > limit]
        impurity = (len(left) * gini(left) + len(right) * gini(right)) / len(y)
        if impurity < best[0]:
            best = (impurity, limit)
    return best

age = np.array([18, 22, 25, 31, 40, 52])
buys = np.array([0, 0, 0, 1, 1, 0])
print("before:", round(gini(buys), 3))
impurity, limit = best_split(age, buys)
print("best question: age <=", limit, " impurity after:", round(impurity, 3))
```

```text
before: 0.444
best question: age <= 28.0  impurity after: 0.222
```

Then the same happens in each half, again and again, until a limit is reached. This is recursion, and the result is a tree as in the data structures part.

### The weakness of a single tree

Without a limit, a tree goes on until every group is pure. It learns all noise by heart. And it is **unstable**: change a few rows, and the first question may be a different one, and everything below it as well.

```python
import numpy as np
from sklearn.datasets import make_moons
from sklearn.tree import DecisionTreeClassifier

X, y = make_moons(600, noise=0.35, random_state=0)
X_new, y_new = make_moons(5000, noise=0.35, random_state=1)
for depth in (2, 5, None):
    t = DecisionTreeClassifier(max_depth=depth, random_state=0).fit(X, y)
    print(f"max_depth={depth}: train {t.score(X, y):.2f}  new {t.score(X_new, y_new):.2f}  leaves {t.get_n_leaves()}")
```

```text
max_depth=2: train 0.88  new 0.87  leaves 4
max_depth=5: train 0.91  new 0.86  leaves 19
max_depth=None: train 1.00  new 0.84  leaves 84
```

## Random forest: ask many

If one tree reacts nervously to every coincidence, take the average of many different ones. The coincidences differ from tree to tree and cancel out, while the real pattern remains. For that, the trees must be *different*. A random forest makes them so in two ways:

1. Each tree gets its own random sample of the rows, drawn with repeats (**bagging**).
2. At each question, a tree may only choose among a few random features.

You can build the core in a few lines:

```python
import numpy as np
from sklearn.datasets import make_moons
from sklearn.ensemble import RandomForestClassifier
from sklearn.tree import DecisionTreeClassifier

X, y = make_moons(600, noise=0.35, random_state=0)
X_new, y_new = make_moons(5000, noise=0.35, random_state=1)

rng = np.random.default_rng(0)
votes = np.zeros(len(X_new))
for i in range(1, 101):
    rows = rng.integers(0, len(X), len(X))    # draw as many rows as there are, with repeats
    votes += DecisionTreeClassifier(random_state=i).fit(X[rows], y[rows]).predict(X_new)
    if i in (1, 10, 100):
        print(f"{i:3} trees: {((votes / i > 0.5) == y_new).mean():.2f}")

forest = RandomForestClassifier(n_estimators=100, random_state=0, oob_score=True).fit(X, y)
print("scikit-learn:", round(forest.score(X_new, y_new), 2), " out-of-bag estimate:", round(forest.oob_score_, 2))
```

```text
  1 trees: 0.83
 10 trees: 0.86
100 trees: 0.87
scikit-learn: 0.87  out-of-bag estimate: 0.85
```

Two pleasant properties:

- **More trees never cause overfitting.** They only cost time. A few hundred are plenty.
- About a third of the rows are not drawn for each tree. They serve as a free test set. This is the **out-of-bag** score.

A random forest works well with almost no tuning. It is an excellent second model after the linear one.

## Boosting: learn from mistakes

Boosting builds small trees **one after another**. The first makes a rough prediction. The second learns to predict the *error* that is left. The third learns what is still left after that, and so on:

```python
import numpy as np
from sklearn.tree import DecisionTreeRegressor

rng = np.random.default_rng(0)
x = np.sort(rng.uniform(0, 6, 300)).reshape(-1, 1)
y = np.sin(x).ravel() + rng.normal(0, 0.1, 300)

prediction = np.full(300, y.mean())           # start: always the average
for n in range(1, 101):
    rest = y - prediction                     # what is still wrong?
    small_tree = DecisionTreeRegressor(max_depth=2).fit(x, rest)
    prediction += 0.2 * small_tree.predict(x)      # correct a part of it: the learning rate
    if n in (1, 5, 20, 100):
        print(f"{n:3} trees: average error {np.abs(y - prediction).mean():.3f}")
```

```text
  1 trees: average error 0.519
  5 trees: average error 0.249
 20 trees: average error 0.072
100 trees: average error 0.055
```

That is **gradient boosting** for the squared error, complete in five lines. For other losses, the trees learn the gradient of the loss in place of the plain difference. Hence the name: it is gradient descent in which each step is a small tree.

The famous libraries **XGBoost**, **LightGBM** and **CatBoost** do the same with many improvements in speed and accuracy. scikit-learn has a fast version of its own:

```python
import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split

rng = np.random.default_rng(0)
X = rng.uniform(-1, 1, (6000, 10))
y = ((X[:, 0] * X[:, 1] > 0) ^ (X[:, 2] > 0.3)).astype(int)      # the effect lies in COMBINATIONS
flip = rng.uniform(size=6000) < 0.05
y[flip] = 1 - y[flip]                                            # 5 percent wrong labels
Xa, Xb, ya, yb = train_test_split(X, y, random_state=0)

for m in (LogisticRegression(), RandomForestClassifier(200, random_state=0),
          HistGradientBoostingClassifier(random_state=0)):
    print(f"{type(m).__name__:32} {m.fit(Xa, ya).score(Xb, yb):.2f}")
```

```text
LogisticRegression               0.53
RandomForestClassifier           0.92
HistGradientBoostingClassifier   0.93
```

The linear model is helpless here, because each feature alone says almost nothing. Only the combination matters. The best possible score is 0.95, since 5% of the labels are wrong.

Unlike a forest, boosting **does** overfit if you add too many trees. So use **early stopping**: hold back some data and stop when it no longer improves. The most important settings are the learning rate (smaller is usually better but needs more trees), the number of trees, and the size of each tree.

| | Random forest | Gradient boosting |
| --- | --- | --- |
| Trees | Deep, independent of each other | Small, one after another |
| Reduces | Variance | Bias |
| More trees | Never hurt | Can overfit |
| Tuning | Hardly any | Worth the effort |
| Typical result | Good | Usually the best on tables |

## What did the model use?

Trees offer built-in importances, but these favour features with many different values. A more honest way is **permutation importance**. Shuffle one column in the test data and see how much worse the model becomes:

```python
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.inspection import permutation_importance

rng = np.random.default_rng(0)
income = rng.normal(50, 10, 3000)
age = rng.normal(40, 10, 3000)
number = rng.uniform(size=3000)               # a random number: useless
y = ((income > 55) | (age < 28)).astype(int)
X = np.column_stack([income, age, number])

m = RandomForestClassifier(100, random_state=0).fit(X[:2000], y[:2000])
r = permutation_importance(m, X[2000:], y[2000:], n_repeats=5, random_state=0)
for name, v in zip(["income", "age", "random number"], r.importances_mean):
    print(f"{name:14} {v:.2f}")
```

```text
income         0.36
age            0.13
random number  0.00
```

If the score hardly changes, the model does not need the column. Take care with related features: if two say the same, shuffling one of them does little harm, and both look unimportant. To explain a **single** prediction ("why was *this* loan refused?"), people use **SHAP values**, which divide the prediction fairly among the features.

An importance tells you what the *model* uses. It does not tell you what causes something in the world.

Show such results to somebody who knows the subject. If a feature that should not matter comes out on top, you have probably found a leak and not a discovery.

## Limits of trees

Trees cannot **extrapolate**. A leaf always answers with an average of values that it has seen:

```python
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression

year = np.arange(2010, 2024).reshape(-1, 1)
sales = 100 + 10 * (year.ravel() - 2010)
for m in (RandomForestRegressor(random_state=0), LinearRegression()):
    print(type(m).__name__, "for 2030:", int(m.fit(year, sales).predict([[2030]])[0]))
```

```text
RandomForestRegressor for 2030: 226
LinearRegression for 2030: 300
```

If your target grows over time, let the model predict the *change*, or remove the trend first. And for images, sound and text, trees are the wrong tool. There, neighbouring values belong together, and neural networks make use of that.

## In the interview: how it sounds

**Interviewer:** "What is the difference between bagging and boosting?"

**You:** "Both combine many trees. Bagging trains them independently on random samples and averages them. That reduces variance, so you start with deep trees that overfit on their own. Boosting trains them one after another, each on the errors that are left. That reduces bias, so you start with small, weak trees. A consequence is that bagging runs in parallel and does not suffer from more trees, while boosting needs early stopping."

**Interviewer:** "You have 50,000 rows and 40 columns, some of them categories. What do you start with?"

**You:** "Logistic regression as a baseline, then gradient boosting with early stopping, which handles missing values and categories directly. I would not use a neural network unless there is text or images in the data."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| A single tree without a limit | `max_depth`, `min_samples_leaf`, or a forest |
| Boosting with a fixed, large number of trees | Early stopping |
| Trusting built-in importances | Permutation importance on unseen data |
| Scaling features for trees | Not needed: only the order counts |
| Predicting beyond the known range | Model the change, or use a linear part |

## Exercises

1. A group has 8 positive and 2 negative examples. Compute its Gini impurity.
2. Why does a random forest choose among random *features* and not only random rows?
3. A forest has a training score of 1.00. Is that a problem?

<details><summary>Solution to exercise 1</summary>

1 − (0.8² + 0.2²) = 1 − 0.68 = 0.32.
</details>

<details><summary>Solution to exercise 2</summary>

If one feature is very strong, every tree would ask about it first, and all trees would look alike. Averaging nearly identical trees gains little. Limiting the choice forces them to be different.
</details>

<details><summary>Solution to exercise 3</summary>

Not by itself. Each tree is grown to the end and knows most of the training rows, so the score there is nearly always perfect. Judge a forest by its out-of-bag score or on separate data.
</details>

```questions
[B] How does a decision tree make a prediction?
It asks a series of questions about features, follows the answers down to a leaf, and returns the most common class or the average value there.
[B] What is a random forest?
Many decision trees, each trained on a random sample of rows with random subsets of features. Their votes or averages are combined.
[B] Do you need to scale features for tree models?
No. A split only compares values with a limit, so the order matters and not the scale.
[I] What is the difference between bagging and boosting?
Bagging trains models independently on random samples and averages them, which reduces variance. Boosting trains them in sequence on the remaining errors, which reduces bias.
[I] What does a learning rate do in boosting?
It shrinks the contribution of each tree. A smaller one needs more trees and usually generalises better.
[I] How can you measure the importance of a feature?
Permutation importance shuffles one column and measures how much the score drops. SHAP values explain single predictions. Built-in impurity importances are quick but biased.
[A] Why do boosted trees often beat neural networks on tables?
Tabular features are of different kinds, partly irrelevant, and have sharp thresholds. Trees handle such things naturally and ignore useless columns. There is no spatial or sequential structure for a network to use, and data sets are often of moderate size. With very large data or text columns, the picture can change.
[A] How does XGBoost improve on plain gradient boosting?
It uses second derivatives of the loss, puts a penalty on the number of leaves and on leaf weights, learns a default direction for missing values, samples columns, and computes splits in parallel on sorted or binned features.
```

```quiz
[
  {"q": "You add 500 more trees to a random forest. What happens?", "options": ["It overfits strongly", "It gets slower and hardly changes", "It becomes linear"], "answer": 1, "why": "Averaging more trees does not cause overfitting."},
  {"q": "In boosting, what does the second tree learn?", "options": ["The same as the first", "The errors that are left", "Random rows only"], "answer": 1, "why": "Each tree corrects what is still wrong."},
  {"q": "A forest is trained on prices up to 500. What can it predict at most?", "options": ["Anything", "About 500", "1,000"], "answer": 1, "why": "Leaves return averages of values that were seen."}
]
```
