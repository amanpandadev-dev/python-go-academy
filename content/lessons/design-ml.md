Not every AI system is a chatbot. Two classics appear in interviews again and again: **recommendations** ("what should we show this person?") and **fraud detection** ("may this payment go through?"). They are the opposite of each other in almost every respect. If you understand both, you can handle most other questions.

## Two tasks side by side

| | Recommendations | Fraud |
| --- | --- | --- |
| A mistake means | A boring suggestion | Lost money, or an angry honest customer |
| Time | 200 ms, a lot can be prepared | 100 ms, and much is only known now |
| Truth arrives | After minutes (click) or days (purchase) | After weeks (complaint) |
| Positive examples | Many | Very rare, maybe 1 in 1,000 |
| The other side | Wants to be understood | Fights back and adapts |

## Part 1: recommendations

*"A shop has 5 million products and 20 million customers. Fill the start page with 20 products per person."*

A good model could score how well one product fits one person. But 5 million scores per page view are impossible in 200 milliseconds. The solution is the same as in RAG: **a funnel**.

```tree
5,000,000 products -> candidates: 500 (fast and rough) -> ranking: 500 scored (exact) -> rules: 20 shown
```

1. **Candidates.** Several cheap sources, each bringing 100 to 200 products: similar to what you viewed, bought by similar people, popular in your city, new items.
2. **Ranking.** A model with many features scores only these 500.
3. **Rules.** Sold out? Out. Not five phones in a row. Something new now and then.

### Candidates with embeddings

Learn a vector for each customer and each product, such that their product is high when they fit. It is called a **two-tower model**, because one half reads the customer and the other the product. Here the simplest form, learned from a table of purchases:

```python
import numpy as np

rng = np.random.default_rng(3)
people, products, dims = 300, 120, 8
taste = rng.integers(0, 4, people); kind = rng.integers(0, 4, products)               # hidden truth: 4 groups
bought = (rng.random((people, products)) < np.where(taste[:, None] == kind[None, :], 0.30, 0.02)).astype(float)
hidden = rng.random(bought.shape) < 0.2                                               # hide 20 % for the test
train = np.where(hidden, 0, bought)

P, Q = rng.normal(0, 0.1, (people, dims)), rng.normal(0, 0.1, (products, dims))
for _ in range(300):
    error = train - P @ Q.T
    P, Q = P + 0.01 * (error @ Q - 0.1 * P), Q + 0.01 * (error.T @ P - 0.1 * Q)

scores = np.where(train > 0, -np.inf, P @ Q.T)                                        # do not suggest what they have
top = np.argsort(-scores, axis=1)[:, :10]
popular = np.argsort(-train.sum(0), kind="stable")[:10]

def hit_rate(lists):
    hits = [len(set(lists[p]) & set(np.flatnonzero(bought[p] * hidden[p]))) > 0 for p in range(people) if (bought[p] * hidden[p]).any()]
    return np.mean(hits)

print(f"a hidden purchase is among 10 suggestions: learned {hit_rate(top):.0%}, most popular {hit_rate([popular] * people):.0%}")
```

```text
a hidden purchase is among 10 suggestions: learned 60%, most popular 14%
```

Always compare with "most popular". It is a surprisingly strong opponent, and if your clever model cannot beat it, you do not need it.

The product vectors are calculated at night and stored in a vector index. The customer vector is calculated from the last clicks at the moment of the visit. That makes the search fast and still personal.

### New customers, new products

Someone who has never clicked has no vector. This is the **cold start**. For new customers: popular items in their region, and two questions at the start. For new products: use the content, because text and picture give a vector on the first day.

### The loop that eats itself

You show phones, so people click phones, so the model learns that people like phones. What was never shown can never be clicked. Two cures:

- **Explore.** Reserve about 5 % of the places for things the model is unsure about.
- **Correct for position.** The first place is clicked more often, simply because it is first. Give the position to the model as a feature during training and set it to a fixed value for prediction.

### Does it help?

Offline numbers like the hit rate choose the candidates for a test. The decision comes from an **A/B test**: half of the people see the new version, and you compare purchases per visitor after two weeks. Watch counter-measures as well: returns, unsubscribed mails, loading time. More clicks with less satisfaction is a bad trade.

## Part 2: fraud

*"Decide for each card payment within 100 milliseconds: allow, ask for a code, or block."*

### The features are the system

One payment alone says little. The *history* says a lot: how often was this card used in the last ten minutes? Is this country normal for this person? Such counters over time windows must be exact to the second:

```python
from collections import defaultdict, deque

class Counter10Minutes:
    def __init__(self, window=600):
        self.window, self.events = window, defaultdict(deque)

    def add(self, card, time, amount):
        q = self.events[card]
        q.append((time, amount))
        while q and q[0][0] <= time - self.window:
            q.popleft()                                   # forget what is older than the window
        return {"count": len(q), "sum": sum(a for _, a in q)}

c = Counter10Minutes()
for time, amount in ((0, 20), (30, 15), (60, 900), (70, 950), (800, 25)):
    print(f"second {time:>3}: {c.add('card-1', time, amount)}")
```

```text
second   0: {'count': 1, 'sum': 20}
second  30: {'count': 2, 'sum': 35}
second  60: {'count': 3, 'sum': 935}
second  70: {'count': 4, 'sum': 1885}
second 800: {'count': 1, 'sum': 25}
```

In production, these counters live in Redis or are kept by a stream processor such as Flink. And they must be calculated **in the same way** for training, with only what was known at that second. If you calculate training features from the complete table, the model sees the future. It looks brilliant in the test and fails in reality. This is the most frequent serious mistake in such projects.

### Rare events and three decisions

With 1 fraud in 1,000 payments, a model that always says "honest" is 99.9 % right and useless. Think in money instead. Two thresholds divide the payments into three groups:

```python
import numpy as np

rng = np.random.default_rng(0)
n = 200_000
fraud = rng.random(n) < 0.002
score = np.clip(np.where(fraud, rng.beta(5, 2, n), rng.beta(1, 12, n)), 0, 1)
amount = rng.gamma(2, 40, n)

def cost(ask, block):
    allowed, asked, blocked = score < ask, (score >= ask) & (score < block), score >= block
    lost = amount[fraud & allowed].sum() + 0.1 * amount[fraud & asked].sum()      # a code stops 9 of 10
    annoyed = 0.50 * (asked & ~fraud).sum() + 15 * (blocked & ~fraud).sum()       # asking is cheap, blocking is not
    return lost + annoyed

print(f"allow everything:      {cost(1.1, 1.2):>9,.0f}")
print(f"block above 0.5:       {cost(0.5, 0.5):>9,.0f}")
best = min(((cost(a, b), a, b) for a in np.arange(0.1, 0.9, 0.05) for b in np.arange(a, 1.01, 0.05)))
print(f"best two thresholds:   {best[0]:>9,.0f}  (ask from {best[1]:.2f}, block from {best[2]:.2f})")
```

```text
allow everything:         33,433
block above 0.5:           4,634
best two thresholds:       2,052  (ask from 0.35, block from 0.55)
```

The middle way, asking for a code, is the most valuable tool in the whole system. It is cheap for honest people and stops most criminals. In an interview, look for such a middle way in every task with hard decisions.

### Rules and model together

Real systems combine both. **Rules** react within minutes ("block this shop now") and can be explained. The **model** finds patterns that nobody wrote down. If the model does not answer in 50 milliseconds, the rules decide alone.

And there is an opponent. When a pattern is blocked, criminals change it. So train often, watch new patterns with the methods from the monitoring lesson, and let a small random share of suspicious but not dangerous payments pass. Otherwise you never learn whether your blocks were right, because a blocked payment never shows if it was honest.

One more point that interviewers like: the law. In many countries, a person may ask why a payment was refused. Store the three features that pushed the score up the most, together with the decision. Then your support team can explain it in one sentence, and you can find out why honest customers get blocked.

## What both have in common

```tree
events -> stream -> features (one definition) -> online store -> model service -> decision
                          |                                                       |
                          +-> offline store -> training <- results, joined later -+
```

One feature definition feeds two stores: a fast one for the live service and a large one for training. Every decision is stored with its features and model version. The results arrive later and are joined. Draw this picture, and you have the skeleton for most classic ML questions: prices, delivery times, credit, search ranking.

## In the interview: how it sounds

**Interviewer:** "Your new ranking has better offline results, but the A/B test shows nothing. Why?"

**You:** "Several reasons are possible. The offline data was collected with the old ranking, so it favours what the old one showed. The offline measure may not match the goal: clicks are not purchases. The test may be too small to see a one percent effect, so I check its power. And I verify that the live features have the same values as in training. I would first compare logged features for a hundred requests, because this fault is common and quick to find."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Scoring all products with the large model | A funnel: candidates, ranking, rules |
| Features with knowledge from the future | Calculate them "as of" the moment of the event |
| Accuracy for rare events | Cost, precision and recall at the chosen threshold |
| No comparison with a simple baseline | "Most popular" and simple rules |
| Only learning from what the system showed | A small share of exploration |

## Exercises

1. Which of the three funnel stages would you change if customers complain "it only shows what I already bought"?
2. A feature is "number of complaints about this shop". Why is it dangerous in training?
3. Change the fraud costs so that asking for a code costs 5 instead of 0.50. What happens to the thresholds, and why?

<details><summary>Solution to exercise 1</summary>

The rules at the end are the fastest place: remove what was bought in the last months. But think about products that people buy again, such as milk or ink. For those, a reminder is useful. So the rule needs the type of the product, or better, a feature "days since last purchase" in the ranking, so the model can learn the difference.
</details>

<details><summary>Solution to exercise 2</summary>

Complaints arrive weeks after the payment. If you take the number from today's table for a payment of last March, it contains complaints that nobody knew in March, perhaps about this very payment. Store the date of each complaint and count only those that were known at the time.
</details>

<details><summary>Solution to exercise 3</summary>

Replace `0.50` by `5` in `cost` and run it again. The threshold for asking rises, because each unnecessary question is now expensive, so the system only asks when it is more certain. More small frauds pass, and that is the right decision with these costs. The technical model did not change at all. Only the business numbers did, and they moved the decision. That is why you ask for them in step 1.
</details>

```questions
[B] What are candidate generation and ranking?
First, cheap methods pick some hundred items out of millions. Then an exact model scores and sorts only these.
[B] What is the cold start problem?
For new customers or products there is no history, so methods based on behaviour cannot say anything. Popular items, content features and a few questions help.
[B] Why is accuracy a bad measure for fraud?
Fraud is so rare that a model which never reports it is almost always right and still useless.
[I] What is a two-tower model?
Two networks turn user and item into vectors, trained so that fitting pairs have a high product. Item vectors are stored in an index for fast search.
[I] What does point-in-time correct mean?
Training features contain only what was known at the moment of the event, so no information from the future leaks in.
[I] What is position bias?
Items at the top are clicked more because of their place. Without correction, the model learns the old order instead of real interest.
[A] How do you choose thresholds for allow, check and block?
Give each error a cost, use calibrated scores, search the thresholds with the lowest expected cost on recent data, respect the capacity of the checking team, and adjust regularly.
[A] How do you learn from cases that the system blocked?
Their true result is unknown. Let a small random share pass where the risk is acceptable, use the results of manual checks and codes, and weight these cases in training so that they represent the blocked group.
```

```quiz
[
  {"q": "Why not score all 5 million products with the best model?", "options": ["It would take too long per page", "The results would be worse", "It is not allowed"], "answer": 0, "why": "That is what the funnel is for."},
  {"q": "What is the strongest simple opponent for recommendations?", "options": ["Random products", "The most popular products", "The cheapest products"], "answer": 1, "why": "Beat it, or keep it."},
  {"q": "Which decision between allow and block saves the most?", "options": ["Asking for a code", "Waiting a day", "Closing the account"], "answer": 0, "why": "Cheap for honest people, effective against most fraud."}
]
```
