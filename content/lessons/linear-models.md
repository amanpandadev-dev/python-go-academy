Linear models are the oldest in machine learning and still among the most useful. They are fast, they can explain themselves, and they are the building block of neural networks. If you understand this lesson, you understand half of deep learning already.

## The problem it solves

You want a prediction *and* a reason. A bank must explain why a loan was refused. A shop wants to know what one more rupee of advertising brings. A linear model answers both: it gives each feature a weight that you can read.

**An analogy.** A taxi bill is a linear model: 50 as a basic charge, plus 15 per kilometre, plus 2 for each minute of waiting. If you look at enough bills, you can work out the three numbers without ever asking the driver. That is exactly what training does.

## Linear regression

The prediction is a weighted sum: `price = w1 × size + w2 × rooms + b`. The `w` are the **weights**, and `b` is the **intercept**.

```python
import numpy as np
from sklearn.linear_model import LinearRegression

rng = np.random.default_rng(0)
km, wait = rng.uniform(1, 20, 200), rng.uniform(0, 15, 200)
bill = 50 + 15 * km + 2 * wait + rng.normal(0, 3, 200)       # the secret rule plus some noise

X = np.column_stack([km, wait])
model = LinearRegression().fit(X, bill)
print("weights:", model.coef_.round(1), " intercept:", model.intercept_.round(0))
print("10 km and 5 minutes:", model.predict([[10, 5]]).round(0))
```

```text
weights: [15.  2.]  intercept: 50.0
10 km and 5 minutes: [210.]
```

The model found the secret rule from the examples alone.

### What does "best fit" mean?

For each example, there is a difference between the prediction and the truth, the **error**. We square all errors and take their average. This is the **mean squared error** (MSE), and training looks for the weights that make it as small as possible. Squaring makes all errors positive and punishes one large error more than many small ones.

## Gradient descent: how models learn

For linear regression there is a direct formula. But neural networks have no formula, so they use a general method. Learn it here, where you can still see everything.

**A picture.** You stand on a hill in thick fog and want to get down to the valley. You feel with your foot in which direction the ground falls, take a small step that way, and repeat.

```python
import numpy as np

rng = np.random.default_rng(0)
x = rng.uniform(0, 2, 100)
y = 3 * x + 1 + rng.normal(0, 0.1, 100)

w, b, rate = 0.0, 0.0, 0.1                    # start anywhere
for step in range(1, 501):
    error = (w * x + b) - y
    grad_w = 2 * (error * x).mean()           # how does the loss change if w grows a little?
    grad_b = 2 * error.mean()
    w -= rate * grad_w                        # a step downhill
    b -= rate * grad_b
    if step in (1, 10, 100, 500):
        print(f"step {step:3}: w={w:.2f} b={b:.2f} loss={(error ** 2).mean():.4f}")
```

```text
step   1: w=1.16 b=0.86 loss=21.6364
step  10: w=2.52 b=1.60 loss=0.1040
step 100: w=2.96 b=1.04 loss=0.0098
step 500: w=2.99 b=1.00 loss=0.0094
```

- The **gradient** tells you how the loss changes when you change a weight a little. It points *uphill*, so we subtract it.
- The **learning rate** is the length of a step. Too small, and it takes for ever. Too large, and you jump across the valley and back up on the other side:

```python
import numpy as np
x = np.linspace(0, 2, 50)
y = 3 * x + 1

for rate in (0.001, 0.1, 0.6):
    w = b = 0.0
    for _ in range(50):
        e = w * x + b - y
        w, b = w - rate * 2 * (e * x).mean(), b - rate * 2 * e.mean()
    loss = ((w * x + b - y) ** 2).mean()
    print(f"rate {rate}: loss after 50 steps = {loss:.3g}")
```

```text
rate 0.001: loss after 50 steps = 12.4
rate 0.1: loss after 50 steps = 0.0086
rate 0.6: loss after 50 steps = 2.46e+22
```

The largest rate made things worse with every step. If you ever train a neural network and the loss becomes huge or `nan`, reduce the learning rate first.

A model with 70 billion weights is trained with the same loop. The only differences are that the gradients are computed automatically and that each step uses a small random portion of the data, called a **mini-batch**.

## Reading the weights, carefully

"Every extra kilometre adds 15 rupees, *if everything else stays the same*." The second half of the sentence matters. Two warnings:

- Weights depend on the **unit**. If you change km to metres, the weight becomes a thousand times smaller, though nothing has changed. To compare features, standardise them first.
- If two features say nearly the same (size in square metres and number of rooms), the model can share the effect between them in many ways. Then single weights are unreliable, although the prediction is fine.

And a weight describes a relation in the data, not a cause.

## Curves with a linear model

The model is linear in its *weights*, but you may give it any features you like. Add x² as a column, and the line becomes a curve:

```python
import numpy as np
from sklearn.linear_model import LinearRegression

rng = np.random.default_rng(0)
x = rng.uniform(-3, 3, 200)
y = x ** 2 + rng.normal(0, 0.5, 200)

line = LinearRegression().fit(x.reshape(-1, 1), y)
curve = LinearRegression().fit(np.column_stack([x, x ** 2]), y)
print("line :", round(line.score(x.reshape(-1, 1), y), 2))
print("curve:", round(curve.score(np.column_stack([x, x ** 2]), y), 2))
```

```text
line : 0.01
curve: 0.97
```

`score` returns **R²**: 1 is perfect, and 0 is as good as always predicting the mean. Making new columns from old ones is called **feature engineering**. For linear models it is often the most effective improvement: the logarithm of a price, the weekday of a date, price per square metre.

## Regularisation: a brake on the weights

With many features and few examples, the model finds coincidences and gives them huge weights. The cure is to add a price for large weights to the loss:

```python
import numpy as np
from sklearn.linear_model import Lasso, LinearRegression, Ridge

rng = np.random.default_rng(0)
X = rng.normal(size=(60, 50))                 # 50 features, only two of them matter
y = 3 * X[:, 0] - 2 * X[:, 1] + rng.normal(0, 1, 60)
X_new = rng.normal(size=(1000, 50))
y_new = 3 * X_new[:, 0] - 2 * X_new[:, 1] + rng.normal(0, 1, 1000)

for name, m in [("plain", LinearRegression()), ("ridge", Ridge(alpha=5)), ("lasso", Lasso(alpha=0.2))]:
    m.fit(X, y)
    print(f"{name}: train {m.score(X, y):.2f}  new {m.score(X_new, y_new):5.2f}"
          f"  weights that are not zero: {(np.abs(m.coef_) > 1e-6).sum()}")
```

```text
plain: train 0.99  new  0.55  weights that are not zero: 50
ridge: train 0.96  new  0.74  weights that are not zero: 50
lasso: train 0.91  new  0.89  weights that are not zero: 7
```

- **Ridge** (L2) adds the squares of the weights. All become smaller, but none becomes zero.
- **Lasso** (L1) adds their absolute values. Many become exactly **zero**, so it also chooses features.
- `alpha` sets the strength. You find it by cross-validation.

The plain model was nearly perfect on its training data and much worse on new data. **Scale your features before you regularise**, or the brake will hit features with large units differently from those with small ones.

## Logistic regression: yes or no

Despite its name, this is for **classification**. It takes the weighted sum and squeezes it into the range between 0 and 1 with the **sigmoid** function. The result can be read as a probability:

```python
import numpy as np
from sklearn.linear_model import LogisticRegression

def sigmoid(z):
    return 1 / (1 + np.exp(-z))
print("sigmoid of -5, 0, 5:", sigmoid(np.array([-5, 0, 5])).round(3))

rng = np.random.default_rng(0)
hours = rng.uniform(0, 10, 500)
passed = (rng.uniform(size=500) < sigmoid(1.2 * hours - 6)).astype(int)
m = LogisticRegression().fit(hours.reshape(-1, 1), passed)
for h in (2, 5, 8):
    print(f"{h} hours: {m.predict_proba([[h]])[0, 1]:.2f}")
print("the odds multiply by", round(float(np.exp(m.coef_[0, 0])), 1), "per hour")
```

```text
sigmoid of -5, 0, 5: [0.007 0.5   0.993]
2 hours: 0.02
5 hours: 0.55
8 hours: 0.98
the odds multiply by 3.7 per hour
```

`predict` uses 0.5 as the limit. You do not have to. If a missed case is expensive, take 0.2. The next lesson deals with that choice.

Its loss is the **log loss**, or cross-entropy. It asks: how much probability did you give to what really happened? Being confident and wrong is punished severely:

```python
import math
for p in (0.9, 0.5, 0.1, 0.01):
    print(f"probability {p} for the true answer -> loss {-math.log(p):.2f}")
```

```text
probability 0.9 for the true answer -> loss 0.11
probability 0.5 for the true answer -> loss 0.69
probability 0.1 for the true answer -> loss 2.30
probability 0.01 for the true answer -> loss 4.61
```

Language models are trained with exactly this loss. For each position, it measures how much probability the model gave to the token that really came next.

For more than two classes, **softmax** replaces the sigmoid and spreads the probability over all classes. You have seen it in the lesson on how LLMs work.

## In the interview: how it sounds

**Interviewer:** "What is the difference between L1 and L2 regularisation?"

**You:** "Both add a price for large weights to the loss, to reduce overfitting. L2 uses squares, so large weights are punished most and all shrink smoothly. L1 uses absolute values, with the same pressure on small weights, so many end up at exactly zero. I use L1 when I believe that few features matter and I want to see which, and L2 when many features each contribute a little."

**Interviewer:** "And if features are strongly correlated?"

**You:** "Lasso picks one of them more or less by chance. Ridge shares the weight between them, which is more stable. Elastic net combines both."

## A real use

Linear models are the right start for tables. They train in seconds, run anywhere, and give you a baseline that is often hard to beat. For text, logistic regression on TF-IDF or on embeddings is a strong classifier: compute the embeddings once, train in a second, and you have a router for support tickets that costs almost nothing. Compare it with an LLM before you pay for each request.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Comparing weights of features with different units | Standardise first |
| Regularising without scaling | `StandardScaler` in a pipeline |
| Reading a weight as a cause | It is only a relation in this data |
| Linear regression for yes or no | Logistic regression |
| The loss explodes | A smaller learning rate, scaled inputs |

## Exercises

1. In gradient descent, what happens if you start with `w = 100`?
2. A model says `price = 20 + 3 × size`. Size is given in square metres. What is the weight if size is given in square centimetres?
3. Write one step of gradient descent for logistic regression.

<details><summary>Solution to exercise 1</summary>

It takes longer, but it ends at the same place. The loss of linear regression has the form of a single bowl (it is *convex*), so every way down leads to the same lowest point. For neural networks this is not true.
</details>

<details><summary>Solution to exercise 2</summary>

One square metre is 10,000 square centimetres, so the weight is 0.0003. The predictions stay the same.
</details>

<details><summary>Solution to exercise 3</summary>

```python
import numpy as np

def step(w, X, y, rate):
    p = 1 / (1 + np.exp(-X @ w))              # predicted probabilities
    gradient = X.T @ (p - y) / len(y)         # the same form as in linear regression
    return w - rate * gradient

rng = np.random.default_rng(0)
X = np.column_stack([np.ones(200), rng.normal(size=200)])
y = (X[:, 1] > 0).astype(float)
w = np.zeros(2)
for _ in range(500):
    w = step(w, X, y, 0.5)
print("accuracy:", (((X @ w) > 0) == y).mean() > 0.95)
```

The gradient is "input times (prediction minus truth)". It has the same simple form for linear regression, logistic regression and softmax.
</details>

```questions
[B] What does linear regression do?
It predicts a number as a weighted sum of the features plus an intercept, and chooses the weights that make the mean squared error as small as possible.
[B] What is gradient descent?
A method that lowers a loss step by step. It computes in which direction the loss rises and moves the weights a little in the opposite direction.
[B] Is logistic regression for regression or classification?
For classification. It outputs a probability by applying the sigmoid to a weighted sum.
[I] What does the learning rate do?
It sets the size of each step. If it is too small, training is slow. If it is too large, the loss jumps around or grows.
[I] What is the difference between ridge and lasso?
Ridge adds squared weights and shrinks all of them. Lasso adds absolute weights and sets many to exactly zero, so it selects features.
[I] What does R² mean?
The share of the target's variation that the model explains. 1 is perfect, 0 equals predicting the mean, and it can be negative on new data.
[A] Why cross-entropy and not squared error for classification?
Cross-entropy follows from maximum likelihood for categories. With a sigmoid or softmax it keeps large gradients when the model is confidently wrong, while squared error becomes flat there and learning stalls. For logistic regression it is also convex.
[A] What are the assumptions of linear regression, and which matter for prediction?
A linear relation, independent errors, constant variance, normally distributed errors and no perfect collinearity. For prediction, the right functional form and independent, representative data matter most. The others mainly affect confidence intervals and tests for the weights.
```

```quiz
[
  {"q": "The loss grows with each step. What do you try first?", "options": ["More steps", "A smaller learning rate", "More features"], "answer": 1, "why": "The steps jump over the valley."},
  {"q": "You want a model that drops useless features by itself. Which one?", "options": ["Ridge", "Lasso", "Plain regression"], "answer": 1, "why": "L1 sets weights to exactly zero."},
  {"q": "The true class got a probability of 0.01. The log loss is...", "options": ["Small", "Large", "Zero"], "answer": 1, "why": "Confident and wrong is punished most."}
]
```
