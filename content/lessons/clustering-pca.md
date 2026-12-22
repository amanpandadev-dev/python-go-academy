Sometimes nobody has labelled the data. There are thousands of customers, tickets or documents, and you want to know: *are there groups, and what do they look like?* This is **unsupervised learning**. It is powerful for exploring and dangerous for jumping to conclusions.

## The problem it solves

With labels, you can check whether a model is right. Without them, there is no right answer, only more or less useful ones. The task changes from "predict" to "describe".

**An analogy.** You empty a box of mixed buttons on a table and sort them. By colour? By size? By the number of holes? All of these are correct. Which one is *useful* depends on what you are sewing. Clustering algorithms sort buttons, but you must decide by what.

## k-means

**k-means** is the best-known method. You say how many groups you want (k), and it alternates between two steps:

1. Assign every point to the nearest centre.
2. Move every centre to the middle of its points.

Repeat until nothing changes:

```python
import numpy as np

rng = np.random.default_rng(0)
X = np.vstack([rng.normal(c, 0.6, (50, 2)) for c in ([0, 0], [4, 0], [2, 4])])       # three clouds

def k_means(X, k, rng):
    centres = X[rng.choice(len(X), k, replace=False)]                # start: k random points
    while True:
        distances = np.linalg.norm(X[:, None] - centres[None], axis=2)   # every point to every centre
        group = distances.argmin(axis=1)
        new = np.array([X[group == i].mean(axis=0) for i in range(k)])
        if np.allclose(new, centres):
            return group, (distances.min(axis=1) ** 2).sum()
        centres = new

for attempt in range(1, 5):
    group, total = k_means(X, 3, rng)
    print(f"attempt {attempt}: sizes {sorted(np.bincount(group).tolist())}, sum of squared distances {total:.0f}")
```

```text
attempt 1: sizes [21, 29, 100], sum of squared distances 480
attempt 2: sizes [50, 50, 50], sum of squared distances 109
attempt 3: sizes [50, 50, 50], sum of squared distances 109
attempt 4: sizes [50, 50, 50], sum of squared distances 109
```

Look at the attempts. Not all of them are equally good. When two of the starting points happen to lie in the same cloud, the algorithm can get stuck: it splits one cloud and throws two others together. Every step makes the result better, but it only finds the nearest valley and not the deepest one.

The cure is simple. **Start several times and keep the result with the smallest sum.** scikit-learn does this with `n_init`, and it also chooses its starting points cleverly (*k-means++*), so that they lie far apart.

### Scale first

k-means measures distances. If one feature is income in rupees and another one is age in years, the income decides everything:

```python
import numpy as np
from sklearn.cluster import KMeans
from sklearn.metrics import adjusted_rand_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

rng = np.random.default_rng(0)
truth = np.repeat([0, 1], 200)
age = np.where(truth == 0, rng.normal(25, 3, 400), rng.normal(60, 3, 400))     # two clear groups by age
income = rng.normal(50_000, 15_000, 400)                                       # says nothing
X = np.column_stack([age, income])

raw = KMeans(2, n_init=10, random_state=0).fit_predict(X)
scaled = make_pipeline(StandardScaler(), KMeans(2, n_init=10, random_state=0)).fit_predict(X)
print("agreement without scaling:", abs(round(adjusted_rand_score(truth, raw), 1)))
print("agreement with scaling   :", round(adjusted_rand_score(truth, scaled), 1))
```

```text
agreement without scaling: 0.0
agreement with scaling   : 1.0
```

0 means "no better than chance", and 1 means "the same groups".

### How many groups?

There is no formula, but there are aids. The **silhouette** measures for each point whether it is closer to its own group than to the next one. It lies between −1 and 1, and higher is better:

```python
import numpy as np
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score

rng = np.random.default_rng(0)
X = np.vstack([rng.normal(c, 0.7, (80, 2)) for c in ([0, 0], [5, 0], [0, 5], [5, 5])])
for k in range(2, 8):
    m = KMeans(k, n_init=10, random_state=0).fit(X)
    print(f"k={k}  inertia {m.inertia_:6.0f}  silhouette {silhouette_score(X, m.labels_):.2f}")
```

```text
k=2  inertia   2289  silhouette 0.48
k=3  inertia   1279  silhouette 0.56
k=4  inertia    311  silhouette 0.73
k=5  inertia    282  silhouette 0.62
k=6  inertia    252  silhouette 0.53
k=7  inertia    224  silhouette 0.43
```

The **inertia**, the sum of squared distances to the centres, falls *always* when k grows, so its minimum is useless. People look for the bend, the "elbow", after which it falls only slowly. Here it is at 4, and the silhouette agrees.

In real data, the picture is rarely that clear. Then the use decides. If marketing can write three different letters, seven groups are of no help to anybody.

## When k-means fails: DBSCAN

k-means assumes round groups of similar size, and it puts *every* point into some group. **DBSCAN** works differently. It joins points that lie densely together, whatever the shape, and marks lonely points as noise:

```python
import numpy as np
from sklearn.cluster import DBSCAN, KMeans
from sklearn.datasets import make_moons
from sklearn.metrics import adjusted_rand_score

X, truth = make_moons(400, noise=0.05, random_state=0)           # two interlocking half-moons
print("k-means:", round(adjusted_rand_score(truth, KMeans(2, n_init=10, random_state=0).fit_predict(X)), 1))
labels = DBSCAN(eps=0.2, min_samples=5).fit_predict(X)
print("DBSCAN :", round(adjusted_rand_score(truth, labels), 1))

X = np.vstack([X, [[3, 3], [-2, 2]]])                            # two points far away
print("label of the lonely points:", DBSCAN(eps=0.2, min_samples=5).fit_predict(X)[-2:], "(-1 = noise)")
```

```text
k-means: 0.3
DBSCAN : 1.0
label of the lonely points: [-1 -1] (-1 = noise)
```

You do not have to know the number of groups, but you must choose `eps`, the distance that counts as "near". It has trouble when groups have different densities. **HDBSCAN** largely solves that and is a good first choice today, for example for grouping embeddings.

| | k-means | DBSCAN / HDBSCAN | Hierarchical |
| --- | --- | --- | --- |
| Number of groups | You choose | Found | Cut the tree where you like |
| Shape | Round | Any | Depends on the setting |
| Noise | No | Yes | No |
| Large data | Very fast | Good | Slow from some 10,000 points |

## Fewer dimensions: PCA

You cannot look at 50 columns. **PCA** (principal component analysis) finds new axes along which the data differs most. The first axis carries the most information, the second the most of the rest, and so on. You know the mathematics from the linear algebra lesson:

```python
import numpy as np
from sklearn.datasets import load_digits
from sklearn.decomposition import PCA
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score
from sklearn.pipeline import make_pipeline

X, y = load_digits(return_X_y=True)           # 1,797 small pictures of digits, 8 x 8 pixels
pca = PCA().fit(X)
share = np.cumsum(pca.explained_variance_ratio_)
for n in (2, 10, 20, 40):
    print(f"{n:2} of 64 axes keep {share[n - 1]:.0%} of the variation")

for n in (2, 20, 64):
    s = cross_val_score(make_pipeline(PCA(n), LogisticRegression(max_iter=5000)), X, y, cv=3).mean()
    print(f"accuracy with {n:2} axes: {s:.1f}")
```

```text
 2 of 64 axes keep 29% of the variation
10 of 64 axes keep 74% of the variation
20 of 64 axes keep 89% of the variation
40 of 64 axes keep 99% of the variation
accuracy with  2 axes: 0.6
accuracy with 20 axes: 0.9
accuracy with 64 axes: 0.9
```

With 20 numbers instead of 64, the digits are recognised almost as well. That saves memory and time, and often removes some noise.

Good to know:

- **Scale before PCA** if the units differ. Otherwise the column with the largest numbers wins.
- The new axes are mixtures of all columns. You lose the clear meaning ("age", "income").
- PCA only finds *straight* directions.

For **pictures** in two dimensions, people use **t-SNE** and **UMAP**. They keep neighbours together and produce beautiful islands. But take care when you read them. The *distance between* islands and their *size* mean little, and with other settings you get another picture. Use them to look at data, and not as input for clustering without a second thought.

## Finding the unusual

A close relative is **anomaly detection**. An **isolation forest** cuts the data at random and counts how many cuts it takes to isolate a point. Unusual points stand alone after a few:

```python
import numpy as np
from sklearn.ensemble import IsolationForest

rng = np.random.default_rng(0)
normal = rng.normal([100, 10], [15, 2], (500, 2))                # amount and hour of payments
strange = np.array([[900, 11], [110, 3], [105, 10]])
m = IsolationForest(contamination=0.02, random_state=0).fit(normal)
for point, verdict in zip(strange, m.predict(strange)):
    print(point, "unusual" if verdict == -1 else "normal")
```

```text
[900  11] unusual
[110   3] unusual
[105  10] normal
```

`contamination` is the share of points that you expect to be unusual. It sets the limit, so it is a decision and not a discovery. The payment of 900 stands out by its amount, and the one at three in the morning by its hour.

Unusual does not mean bad. It means "worth a look".

## A real use: what are customers writing about?

You have 20,000 support messages and no categories. A modern recipe:

1. Compute an **embedding** for each message.
2. Reduce them to about 10 dimensions with UMAP or PCA, because distances become less meaningful in very high dimensions.
3. Cluster with HDBSCAN.
4. For each group, take the ten messages nearest to the centre and let a language model propose a name.
5. **Let a person read samples**, rename, join and split.

The result is a list of topics with counts, which no manager could have given you. Step 5 is not optional. The algorithm always finds groups, *even in random data*.

```python
import numpy as np
from sklearn.cluster import KMeans

rng = np.random.default_rng(0)
X = rng.uniform(size=(300, 2))                # evenly spread: no groups at all
print("sizes of the 'groups':", sorted(np.bincount(KMeans(3, n_init=10, random_state=0).fit_predict(X)).tolist()))
```

```text
sizes of the 'groups': [99, 99, 102]
```

Three tidy groups of nearly equal size, and none of them means anything.

## Are the groups real?

- **Repeat** with another random start and with a random half of the data. Do you get similar groups?
- **Describe** each group: the mean of each feature against the overall mean. Can you give it a name that others understand?
- **Use** it: do the groups differ in something that was *not* used for clustering, such as how often they buy again?

If all three answers are yes, you have found something.

## In the interview: how it sounds

**Interviewer:** "Explain k-means and its weaknesses."

**You:** "It places k centres, assigns every point to the nearest, moves each centre to the mean of its points, and repeats. Each step lowers the sum of squared distances, so it always stops, but perhaps at a result that is not the best. That is why we start several times."

**You:** "The weaknesses: I must choose k. It assumes round groups of similar size. It is sensitive to outliers, because it uses means, and to scale, because it uses distances."

**Interviewer:** "How would you choose k for customer segments?"

**You:** "I look at the silhouette and at stability, but I decide with the people who will use the segments. A split that nobody can act on is useless, whatever its score."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Clustering without scaling | `StandardScaler` |
| Believing in groups because the algorithm returned some | Check for stability and use |
| Choosing k by the lowest inertia | It always falls. Use the silhouette or the purpose |
| Reading distances in a t-SNE picture | Only near neighbours are meaningful |
| Clustering raw data with hundreds of dimensions | Reduce first |

## Exercises

1. Two features are used: distance in km (0–10) and rating (1–5). What do you do before clustering?
2. Why does the inertia fall when you add another centre?
3. You reduce 100 columns to 2 by PCA, and they keep 30% of the variation. May you use the picture?

<details><summary>Solution to exercise 1</summary>

Scale both. Then ask whether both should count the same. Scaling makes them equally important, and that is a decision too. If the distance matters more to your question, give it a larger factor on purpose.
</details>

<details><summary>Solution to exercise 2</summary>

Each point belongs to its nearest centre. A new centre can only bring points closer to one, never further away. With as many centres as points, the inertia is 0, and nothing is learned.
</details>

<details><summary>Solution to exercise 3</summary>

Yes, with care. Points that are far apart in the picture really are far apart. But points that lie close together may differ greatly in the 70% that you do not see. Say so when you show it.
</details>

```questions
[B] What is clustering?
Dividing data without labels into groups, so that members of one group are more similar to each other than to those of other groups.
[B] How does k-means work?
Choose k centres, assign each point to the nearest one, move each centre to the mean of its points, and repeat until nothing changes.
[B] What does PCA do?
It finds new axes, ordered by how much the data varies along them. Keeping the first few reduces the number of columns with little loss.
[I] Why must you scale data before k-means or PCA?
Both depend on distances or variance, so features with large numbers would dominate only because of their unit.
[I] What is the difference between k-means and DBSCAN?
k-means needs the number of groups, prefers round ones and assigns every point. DBSCAN finds groups of any shape from density, marks noise, and needs a distance and a minimum number of points.
[I] What does the silhouette score measure?
For each point, how much closer it is to its own cluster than to the nearest other one. The average lies between −1 and 1.
[A] How do you evaluate a clustering without labels?
Use internal measures such as the silhouette, stability under resampling and different seeds, comparison with random data, and descriptions of the groups that experts can check. In the end, test whether the groups predict something useful that was not used to build them.
[A] What is the curse of dimensionality?
With many dimensions, data becomes sparse and the distances between points become nearly equal, so "nearest" loses its meaning. Reduce dimensions, choose relevant features, or use representations in which distance is meaningful, such as trained embeddings.
```

```quiz
[
  {"q": "k-means on completely random points with k = 5 gives...", "options": ["An error", "Five groups", "One group"], "answer": 1, "why": "It always returns what you ask for."},
  {"q": "Points form two rings, one inside the other. What works?", "options": ["k-means", "DBSCAN"], "answer": 1, "why": "It follows dense regions of any shape."},
  {"q": "What does the first principal component show?", "options": ["The most important column", "The direction in which the data varies most", "The mean"], "answer": 1, "why": "It is usually a mixture of several columns."}
]
```
