Machine learning is, in large parts, statistics with computers. You do not need a degree to begin. You need a handful of ideas and a feeling for what they mean. This lesson gives you both, with code that you can play with.

## The problem it solves

A shop's website shows the ratings 4.8 (from 5 people) and 4.5 (from 2,000 people). Which product is better? A new version of a page sells 3% more. Is it better, or was it luck? Your eyes and your gut are bad at such questions. Statistics is the tool for drawing careful conclusions from limited data.

**An analogy.** To know whether a soup needs salt, you stir and taste one spoon. You do not eat the whole pot. The spoon is a **sample**, the pot is the **population**. Two things matter: that you stirred well (the sample is fair) and that the spoon is large enough.

## Where is the middle?

```python
import statistics as st

salaries = [22, 25, 25, 28, 30, 32, 900]      # in thousands; one of them is the owner
print("mean  :", round(st.mean(salaries), 1))
print("median:", st.median(salaries))
print("mode  :", st.mode(salaries))
```

```text
mean  : 151.7
median: 28
mode  : 25
```

- The **mean** adds everything up and divides by the number.
- The **median** is the value in the middle after sorting.
- The **mode** is the most frequent one.

One extreme value has pulled the mean to 152, a salary that nobody in the company comes close to. The median tells the truth about a typical employee. Whenever you hear "on average", ask which one is meant. For incomes, house prices and waiting times, use the median.

If the mean is much larger than the median, a few large values pull it up. This is called a **skewed** distribution, and you see it from two numbers, without a picture.

## How spread out is it?

Two classes have the same average mark. In one, everybody has about 70. In the other, half have 40 and half have 100. The middle is not enough. You need the **spread**:

```python
import numpy as np

a, b = np.array([68, 70, 71, 71]), np.array([40, 40, 100, 100])
for name, x in (("A", a), ("B", b)):
    deviations = x - x.mean()
    variance = (deviations ** 2).mean()
    print(name, "mean", x.mean(), " variance", variance, " std", round(variance ** 0.5, 1))

waits = np.array([1, 2, 2, 3, 3, 4, 5, 6, 9, 60])
q1, q2, q3 = np.percentile(waits, [25, 50, 75])
print("middle half:", q1, "to", q3, " p95:", round(np.percentile(waits, 95), 1))
print("outliers:", waits[waits > q3 + 1.5 * (q3 - q1)])
```

```text
A mean 70.0  variance 1.5  std 1.2
B mean 70.0  variance 900.0  std 30.0
middle half: 2.25 to 5.75  p95: 37.0
outliers: [60]
```

- The **variance** is the average *squared* distance from the mean. Squaring stops positive and negative distances from cancelling out, and it punishes large ones.
- The **standard deviation** is its square root, and therefore has the same unit as the data. Read it as "a typical distance from the mean".
- **Percentiles** cut the sorted data. 25% lie below the first quartile. The range from the first to the third quartile holds the middle half. Values far outside of it are candidates for **outliers**.

Do not delete outliers without thinking. The 60 may be a typing error, or it may be the one customer whose problem you need to know about.

*A detail for interviews:* when you estimate the variance of a population from a sample, divide by n − 1 instead of n. The sample is always a little closer to its own mean than to the true one, and this corrects it. In NumPy, write `ddof=1`. pandas does it by default, and NumPy does not.

## Probability

A probability is a number between 0 and 1. If you repeat something very often, it is the share of times that it happens. You can check nearly any probability with a simulation:

```python
import random

rng = random.Random(0)
rolls = 100_000
print("two dice add up to 7:", sum(rng.randint(1, 6) + rng.randint(1, 6) == 7 for _ in range(rolls)) / rolls)
print("exactly             :", round(6 / 36, 4))
print("at least one six in 4 rolls:", round(1 - (5 / 6) ** 4, 3))
```

```text
two dice add up to 7: 0.17036
exactly             : 0.1667
at least one six in 4 rolls: 0.518
```

Two rules get you far. For **independent** events, multiply: two sixes in a row have the probability 1/6 × 1/6. For "**at least one**", calculate the opposite and subtract from 1. "At least one six" is one minus "no six at all".

### Bayes: changing your mind correctly

An illness affects 1 in 100 people. A test finds 90% of the ill, and gives a false alarm for 5% of the healthy. Your test is positive. How worried should you be? Most people say 90%. Count people instead of using formulas:

```python
people = 10_000
ill = people * 0.01
healthy = people - ill
true_alarms = ill * 0.90
false_alarms = healthy * 0.05
print("ill and positive    :", true_alarms)
print("healthy and positive:", false_alarms)
print("chance to be ill after a positive test:", round(true_alarms / (true_alarms + false_alarms), 2))
```

```text
ill and positive    : 90.0
healthy and positive: 495.0
chance to be ill after a positive test: 0.15
```

Only about 15%. The illness is so rare that the few false alarms among the many healthy people outnumber the real cases. The result depends on the **base rate**, the share before the test. The same effect ruins fraud detectors and spam filters that look good on paper: if only 1 in 1,000 payments is fraud, even a very good detector raises mostly false alarms. We return to this in the lesson on metrics.

## The normal distribution

Heights, measurement errors and many averages form a bell shape: many values near the middle, few at the edges. It is described by its mean and standard deviation alone:

```python
import numpy as np

rng = np.random.default_rng(0)
heights = rng.normal(165, 8, 100_000)         # mean 165 cm, standard deviation 8
for k in (1, 2, 3):
    share = np.mean(np.abs(heights - 165) < k * 8)
    print(f"within {k} std: {share:.1%}")
z = (181 - 165) / 8
print("someone of 181 cm is", z, "standard deviations above the mean")
```

```text
within 1 std: 68.4%
within 2 std: 95.5%
within 3 std: 99.7%
someone of 181 cm is 2.0 standard deviations above the mean
```

Remember **68, 95, 99.7**. The number z says how unusual a value is, in units of the standard deviation. Turning all columns into z-values is called **standardising**, and you will do it before training many models.

**Why does the bell appear so often?** Because of the **central limit theorem**: if you average many independent values, the averages form a bell, even if the values themselves do not:

```python
import numpy as np

rng = np.random.default_rng(1)
waits = rng.exponential(10, (20_000, 50))     # very skewed: many short waits, few long ones
means = waits.mean(axis=1)                    # 20,000 averages of 50 values each

def skew(x):
    return float(np.mean(((x - x.mean()) / x.std()) ** 3))

print("skew of single values:", round(skew(waits[:, 0]), 1))
print("skew of averages     :", round(skew(means), 1), "(0 is a symmetric bell)")
print("std of averages      :", round(means.std(), 2), " theory:", round(10 / 50 ** 0.5, 2))
```

```text
skew of single values: 2.0
skew of averages     : 0.3 (0 is a symmetric bell)
std of averages      : 1.42  theory: 1.41
```

The last line shows the most useful formula of the lesson. The uncertainty of an average is **std / √n**. To halve it, you need *four* times as much data. That is why the last bit of certainty is so expensive.

## How sure are we?

An average from a sample is never exact. A **confidence interval** gives a range. The **bootstrap** finds it without any formula. Draw from your own data again and again, with repeats, and see how much the result moves:

```python
import numpy as np

rng = np.random.default_rng(0)
ratings_a = np.array([5, 5, 5, 4, 5])                           # 4.8 from 5 people
ratings_b = rng.choice([5, 4, 3, 1], 2000, p=[.68, .21, .06, .05])

def interval(x):
    means = rng.choice(x, (5000, len(x))).mean(axis=1)
    return np.percentile(means, [2.5, 97.5]).round(2)

print("A: mean", ratings_a.mean(), "range", interval(ratings_a))
print("B: mean", ratings_b.mean().round(2), "range", interval(ratings_b))
```

```text
A: mean 4.8 range [4.4 5. ]
B: mean 4.47 range [4.42 4.51]
```

The range of B is narrow, and the one of A is wide. And for A it is even too optimistic, since five people say very little. This answers the question from the beginning: B is the safer choice.

## Was it luck? Testing

An online shop shows two versions of a page. A: 200 of 4,000 visitors buy. B: 250 of 4,000. Is B better? Suppose there were **no difference**. Then the labels A and B would mean nothing, and you could shuffle them. How often does pure chance give a difference as large as the one we saw?

```python
import numpy as np

rng = np.random.default_rng(0)
a, b, n = 200, 250, 4000
seen = (b - a) / n
# under "no difference", the 450 buyers fall into the two groups at random
random_b = rng.hypergeometric(450, 2 * n - 450, n, size=100_000)
diffs = (random_b - (450 - random_b)) / n
p = np.mean(np.abs(diffs) >= seen)
print(f"seen: {seen:.2%}, chance of this or more by luck: p = {p:.3f}")
```

```text
seen: 1.25%, chance of this or more by luck: p = 0.017
```

This is the **p-value**: how likely such a result is *if there were no real difference*. A small one, commonly below 0.05, is taken as evidence against pure luck.

What it does **not** mean: it is not the probability that B is better, and it says nothing about how *large* the advantage is. With millions of visitors, a useless difference of 0.01% also becomes "significant". Always report the size of the effect with a range.

And be careful with many tests. If you compare 20 colours of a button, one of them will look significant by luck alone. Decide *before* the test what you measure and for how long.

## Correlation

```python
import numpy as np

rng = np.random.default_rng(0)
heat = rng.normal(30, 5, 500)                 # temperature drives both of the others
ice_cream = 2 * heat + rng.normal(0, 5, 500)
drowning = 0.3 * heat + rng.normal(0, 1, 500)
print("ice cream and drowning:", np.corrcoef(ice_cream, drowning)[0, 1].round(2))
hot = np.abs(heat - 30) < 1                   # only days with nearly the same temperature
print("at equal temperature  :", np.corrcoef(ice_cream[hot], drowning[hot])[0, 1].round(2))

x = np.linspace(-3, 3, 101)
print("x and x squared       :", abs(np.corrcoef(x, x ** 2)[0, 1].round(2)))
```

```text
ice cream and drowning: 0.75
at equal temperature  : 0.02
x and x squared       : 0.0
```

The **correlation** lies between −1 and 1 and measures how well a *straight line* describes the relation. Two warnings:

- **Correlation is not causation.** Ice cream does not drown anybody. Heat causes both. Such a hidden third factor is called a *confounder*. Only an experiment with random assignment can prove a cause.
- **Zero does not mean "no relation".** x² depends completely on x, but not in a straight line.

## In the interview: how it sounds

**Interviewer:** "Explain a p-value to a manager."

**You:** "Suppose the new page were no better at all. Then we would still see small differences by chance. The p-value says how often chance alone would give a difference like ours. Here it is about 2 in 100. So luck is an unlikely explanation. How much better the page is, I would show separately: somewhere between about a quarter and two and a quarter percentage points more buyers."

If you can explain it without the words "null hypothesis", you have understood it.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Reporting only a mean | Add the median, the spread and the number of values |
| Ignoring the base rate | Count people in a table |
| Stopping a test as soon as it looks good | Fix the duration in advance |
| "p < 0.05, so it matters" | Look at the size of the effect |
| Concluding a cause from a correlation | Look for a confounder, or run an experiment |

## Exercises

1. The mean of 5 numbers is 10. A sixth number, 40, is added. What is the new mean?
2. In a group of 23 people, how likely is it that two share a birthday? Simulate it.
3. A service has five parts, and each works 99% of the time, independently. How often does the whole work?

<details><summary>Solution to exercise 1</summary>

The sum was 50, now it is 90. 90 / 6 = 15.
</details>

<details><summary>Solution to exercise 2</summary>

```python
import random
rng = random.Random(1)
trials = 20_000
hits = sum(len({rng.randrange(365) for _ in range(23)}) < 23 for _ in range(trials))
print(round(hits / trials, 2))
```

About one half, which surprises most people. There are 253 pairs, and each has a chance.
</details>

<details><summary>Solution to exercise 3</summary>

0.99⁵ ≈ 0.951, so it fails in almost 5% of the cases. A chain is weaker than each of its links. The same holds for an agent with five steps.
</details>

```questions
[B] What is the difference between mean and median?
The mean is the sum divided by the count. The median is the middle value after sorting. Extreme values pull the mean but hardly change the median.
[B] What does the standard deviation tell you?
How far values typically lie from the mean, in the same unit as the data.
[B] What are a population and a sample?
The population is everything you want to know about. The sample is the part you measured, and it should be chosen at random.
[I] What is a p-value?
The probability of seeing a result at least as extreme as yours if there were no real effect. It is not the probability that your hypothesis is true.
[I] Explain Bayes' theorem with an example.
It updates a probability after new evidence. With a rare illness, even a good test produces mostly false alarms, because the healthy are so many. The result depends on the base rate.
[I] What does the central limit theorem say?
Averages of many independent values are approximately normally distributed, whatever the shape of the single values, as long as their variance is finite. Their spread shrinks with the square root of the sample size.
[A] What are type I and type II errors, and what is power?
Type I is a false alarm: you see an effect that is not there. Type II means missing a real one. Power is the chance of finding a real effect of a given size. It grows with the sample size, the effect and a looser threshold, and you calculate the needed sample before the test.
[A] Your A/B test is significant on day 3 of 14. Do you stop?
No, not with a normal test. Looking every day and stopping at the first success raises the rate of false alarms far above 5%, and early days may not represent a full week. Wait, or use a method made for repeated looks, such as sequential testing.
```

```quiz
[
  {"q": "The mean is 80 and the median is 45. What do you suspect?", "options": ["An error in the code", "A few very large values", "A symmetric bell"], "answer": 1, "why": "They pull the mean upwards."},
  {"q": "You want an average with half the uncertainty. How much data do you need?", "options": ["Twice as much", "Four times as much", "The same"], "answer": 1, "why": "The uncertainty shrinks with the square root of n."},
  {"q": "Two things correlate at 0.9. What do you know?", "options": ["One causes the other", "They move together", "The data is wrong"], "answer": 1, "why": "A third factor could drive both."}
]
```
