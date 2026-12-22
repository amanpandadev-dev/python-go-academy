Semantic search finds "money back" when you type "refund". It can also miss the page that contains the exact error code you pasted. Keyword search has the opposite strengths. Good systems use **both**, merge the results, and then let a stronger model put the best on top.

## The problem it solves

Look at three real questions to a support bot:

1. "How do I get my money back?" No document uses those words. Keywords fail.
2. "What does error E-4042 mean?" Embeddings see "some error code" and return the wrong one.
3. "Can I cancel an AC sleeper ticket on the day of travel?" There are twenty pages about cancelling, and only one covers this case.

**Hybrid search** solves the first two together. **Reranking** solves the third.

**An analogy.** Think of hiring. First you make a rough shortlist quickly, from job titles and keywords as well as from recommendations by people who understand the role. Then you interview only the ten on the list, slowly and carefully. You could never interview a thousand people, and you should not hire from the CV alone.

## Keyword search with BM25

BM25 is the standard keyword formula, used by Elasticsearch and many others. It scores a document by three ideas:

- **Rare words count more.** "E-4042" says a lot, and "the" says nothing (*inverse document frequency*).
- **Repetition helps, but less each time.** Ten mentions are not ten times better than one (*saturation*, controlled by `k1`).
- **Long documents get a small penalty**, since they contain more words by chance (controlled by `b`).

```python
import math
import re
from collections import Counter

def words(text):
    return re.findall(r"[a-z0-9-]+", text.lower())

class BM25:
    def __init__(self, docs, k1=1.5, b=0.75):
        self.tf = [Counter(words(d)) for d in docs]
        self.len = [sum(t.values()) for t in self.tf]
        self.avg = sum(self.len) / len(docs)
        df = Counter(w for t in self.tf for w in t)            # in how many documents?
        self.idf = {w: math.log(1 + (len(docs) - n + 0.5) / (n + 0.5)) for w, n in df.items()}
        self.k1, self.b = k1, b

    def scores(self, query):
        out = []
        for tf, n in zip(self.tf, self.len):
            norm = self.k1 * (1 - self.b + self.b * n / self.avg)
            out.append(sum(self.idf[w] * tf[w] * (self.k1 + 1) / (tf[w] + norm)
                           for w in words(query) if w in tf))
        return out

docs = ["Error E-4042 means the bank refused the payment",
        "Error E-4041 means the seat was already taken",
        "Refunds return to the original card in five days"]
bm = BM25(docs)
for q in ("what is E-4042", "money back"):
    print(q, "->", [round(s, 2) for s in bm.scores(q)])
```

```text
what is E-4042 -> [1.0, 0, 0]
money back -> [0, 0, 0]
```

The code finds its page. "money back" scores zero everywhere, which is the gap that embeddings fill.

Notice the word pattern in `words`: it keeps the hyphen, so `E-4042` stays one word. A careless tokenizer would split it into "e" and "4042". Check this first whenever keyword search misses an obvious match.

## Merging two rankings

You now have two lists. You cannot simply add the scores, because BM25 might range from 0 to 25 and cosine from 0 to 1. **Reciprocal rank fusion** (RRF) ignores the scores and uses only positions. Each list gives a document 1 / (k + rank) points, with k usually 60:

```python
def rrf(rankings, k=60):
    points = {}
    for ranking in rankings:
        for rank, doc in enumerate(ranking, start=1):
            points[doc] = points.get(doc, 0) + 1 / (k + rank)
    return sorted(points.items(), key=lambda kv: -kv[1])

keyword = ["E-4042 page", "payment page", "error list"]
semantic = ["payment page", "refund page", "E-4042 page"]
for doc, p in rrf([keyword, semantic]):
    print(f"{p:.4f}  {doc}")
```

```text
0.0325  payment page
0.0323  E-4042 page
0.0161  refund page
0.0159  error list
```

"payment page" wins with ranks 2 and 1, just ahead of "E-4042 page" with ranks 1 and 3. A document that both methods like beats one that only a single method likes. The constant 60 keeps first place from dominating.

RRF needs no tuning, which makes it a strong default. The alternative is to scale both scores to 0–1 and use a weighted sum. That can do better if you have labelled questions to tune the weight, and worse if you do not.

## Reranking

An embedding model reads the question and the document **separately**, so it never compares them word by word. A **cross-encoder** reads both **together** and gives one relevance score. It is far more accurate and far slower, because nothing can be computed in advance.

| | Bi-encoder (embeddings) | Cross-encoder (reranker) |
| --- | --- | --- |
| Reads | Each text alone | Question and document together |
| Prepare in advance? | Yes | No |
| Speed | Millions of documents | Tens to a few hundred |
| Used for | Finding candidates | Ordering candidates |

So you use both: retrieve 50 cheaply, rerank them, keep the best 5.

```python
# env: docs
# pip install sentence-transformers
from sentence_transformers import CrossEncoder

reranker = CrossEncoder("cross-encoder/ms-marco-MiniLM-L6-v2")
question = "Can I cancel an AC sleeper ticket on the day of travel?"
candidates = ["You can cancel online.", "AC sleeper tickets cannot be cancelled within 24 hours."]
scores = reranker.predict([(question, c) for c in candidates])
best = sorted(zip(scores, candidates), reverse=True)
print(best[0][1])
```

Hosted rerankers do the same through an API. A small LLM can also rerank. Give it the question and the numbered passages and ask for the relevant numbers as structured output. It is flexible but slower.

**A reranker cannot find what was never retrieved.** If the right page is not in the 50 candidates, no ordering helps. Check the recall of the first stage before you add a second one.

## The whole pipeline

Here all the stages run together. The "semantic" part uses a small list of synonyms instead of a real model, so you can see it work in the browser:

```python
import re

DOCS = {1: "Error E-4042: the bank refused the payment",
        2: "Refunds return to the original card in five days",
        3: "Refunds for AC sleeper tickets need 24 hours notice",
        4: "Change your seat twice for free"}
SAME = {"money": "refund", "back": "refund", "refunds": "refund", "tickets": "ticket"}

def terms(t, meaning=False):
    w = re.findall(r"[a-z0-9-]+", t.lower())
    return {SAME.get(x, x) for x in w} if meaning else set(w)

def rank(q, meaning):
    s = {i: len(terms(q, meaning) & terms(d, meaning)) for i, d in DOCS.items()}
    return [i for i in sorted(s, key=lambda i: -s[i]) if s[i] > 0]

def rerank(q, ids):                                # share of the question that is covered
    qt = terms(q, True)
    return sorted(ids, key=lambda i: -len(qt & terms(DOCS[i], True)) / len(qt))

def hybrid(q, k=2):
    points = {}
    for ranking in (rank(q, False), rank(q, True)):
        for r, i in enumerate(ranking, 1):
            points[i] = points.get(i, 0) + 1 / (60 + r)
    candidates = sorted(points, key=lambda i: -points[i])[:10]
    return [DOCS[i] for i in rerank(q, candidates)[:k]]

for q in ("E-4042", "money back", "money back for AC sleeper ticket"):
    print(q, "->", hybrid(q, 1))
```

```text
E-4042 -> ['Error E-4042: the bank refused the payment']
money back -> ['Refunds return to the original card in five days']
money back for AC sleeper ticket -> ['Refunds for AC sleeper tickets need 24 hours notice']
```

All three kinds of question now work: the exact code, the different wording and the specific case.

## Improving the question itself

Sometimes the documents are fine and the question is the problem.

- **Rewriting.** In a chat, "What about for students?" means nothing alone. Ask a small model to turn it into a complete question using the history. Do this first in any chatbot. It often fixes more than a better index would.
- **Multiple queries.** Generate three phrasings, search with each, and merge with RRF.
- **Splitting.** "Compare the refund rules for AC and sleeper" is two searches.
- **HyDE.** Ask the model to write a pretend answer, and search with *that*. A made-up answer often looks more like the real document than the question does. Never show it to the user.
- **Filters from the question.** "Policies from 2026" should become a filter on the year, not words to match.

Each adds a model call and some delay, so add one only when tests show a gain.

## Keep the stages visible

Log what each stage returned, with ids, ranks and scores, for every question. When somebody reports a bad answer, you can then see at a glance whether the right page was found by keywords, by vectors, by both or by neither, and whether the reranker moved it up or down. Without that record you can only guess, and people usually guess that the model is at fault when the cause is two stages earlier. This log is also the raw material for your next test set.

## Diversity

The top five can be five copies of the same paragraph from five versions of a document. **Maximal marginal relevance** (MMR) picks results one at a time, balancing "close to the question" against "different from what I already have":

```python
import numpy as np

def mmr(q, D, k=2, balance=0.6):
    relevance, chosen = D @ q, []
    while len(chosen) < min(k, len(D)):
        best, best_score = None, -np.inf
        for i in range(len(D)):
            if i in chosen:
                continue
            repeat = max((D[i] @ D[j] for j in chosen), default=0)
            score = balance * relevance[i] - (1 - balance) * repeat
            if score > best_score:
                best, best_score = i, score
        chosen.append(best)
    return chosen

D = np.array([[1.0, 0.0], [0.99, 0.14], [0.6, 0.8]])         # rows 0 and 1 are near copies
q = np.array([0.95, 0.312])
print("by similarity:", [int(i) for i in np.argsort(-(D @ q))[:2]], " with MMR:", mmr(q, D))
```

```text
by similarity: [1, 0]  with MMR: [1, 2]
```

Plain similarity returns the two near copies. MMR keeps one and adds something new.

## A real use: search in a hospital's policy library

Nurses search by drug name, form number and plain questions. Keyword search handles the names and numbers, and embeddings handle "what do I do if a patient falls". A reranker puts the current procedure above general advice. The team keeps 100 real questions with the correct page for each, and records recall@50 for the first stage and recall@5 after reranking. When recall@50 is low they fix chunking or tokenising. When it is high but recall@5 is low, they work on the reranker. Those two numbers tell them where to look. And because this is a medical setting, the screen shows the source page itself, not only a generated answer.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Adding BM25 and cosine scores directly | Use RRF, or scale both first |
| Reranking the whole collection | Rerank 20 to 100 candidates |
| Adding a reranker when stage one has low recall | Fix retrieval first |
| Searching with the raw follow-up question | Rewrite it into a full question |
| A tokenizer that breaks codes | Test with your real ids |

## Exercises

1. Add a third ranking to the RRF example in which "refund page" is first. Who wins now?
2. Write a function that merges two score dictionaries with min–max scaling and a weight.
3. A search has recall@50 of 95% and recall@5 of 60%. What do you improve? What if it is 60% and 58%?

<details><summary>Solution to exercise 1</summary>

"payment page" has 1/62 + 1/61 ≈ 0.0325. "refund page" now has 1/62 + 1/61 as well (rank 2 in semantic, rank 1 in the new list), so they tie. Ties are common in RRF, so decide how to break them, for example by the semantic rank.
</details>

<details><summary>Solution to exercise 2</summary>

```python
def scale(s):
    lo, hi = min(s.values()), max(s.values())
    return {k: (v - lo) / (hi - lo) if hi > lo else 0.0 for k, v in s.items()}

def weighted(a, b, w=0.5):
    a, b = scale(a), scale(b)
    both = {k: w * a.get(k, 0) + (1 - w) * b.get(k, 0) for k in a.keys() | b.keys()}
    return sorted(both.items(), key=lambda kv: (-kv[1], kv[0]))

print(weighted({"x": 12.0, "y": 3.0}, {"y": 0.9, "z": 0.5}))
```

</details>

<details><summary>Solution to exercise 3</summary>

With 95% and 60%, the right page is found but ranked too low, so improve or add a reranker. With 60% and 58%, the first stage misses it, so work on chunking, tokenising, embeddings or query rewriting. A reranker could not raise the result above 60%.
</details>

```questions
[B] What is hybrid search?
Running keyword search and vector search for the same question and merging the results. Keywords catch exact terms and vectors catch different wording.
[B] What does BM25 take into account?
How rare each query word is, how often it appears in the document with diminishing returns, and the document's length compared with the average.
[B] What is a reranker?
A more accurate and slower model that reorders a short list of candidates. It usually reads the question and each document together.
[I] Why use reciprocal rank fusion rather than adding scores?
Scores from different methods have different scales and distributions. RRF uses only ranks, so it needs no scaling or training and rewards documents that several methods rank well.
[I] What is the difference between a bi-encoder and a cross-encoder?
A bi-encoder embeds each text separately, so document vectors can be stored and searched quickly. A cross-encoder processes the pair together, which is more accurate but must run at query time for each candidate.
[I] What is HyDE?
Hypothetical document embeddings. The model writes a pretend answer, which is embedded and used for the search because it resembles real documents more than a short question does. It helps vague questions and can mislead when the model invents wrong terms.
[A] Retrieval quality is poor. How do you find the cause?
Build a labelled set of questions with the correct chunks. Check whether the answer exists in the source, then in a chunk, then in the top 50, then in the top 5. The first step where it disappears is the one to fix: ingestion, chunking, retrieval or ranking. Read failures by type, such as codes, follow-ups and multi-part questions.
[A] Design search for 20 million documents with a 300 ms limit.
Run BM25 and ANN search in parallel with permission filters inside each, about 50 ms. Merge with RRF, rerank the top 50 with a small cross-encoder on a GPU in one batch, about 100 ms, and return 5 to 10. Shard the indexes, cache frequent queries per permission group, set a timeout that skips the reranker under load, and track recall and p95 per stage.
```

```quiz
[
  {"q": "Recall@50 is 60%. Will a reranker raise recall@5 to 80%?", "options": ["Yes", "No, it can only reorder what was retrieved", "Only with an LLM"], "answer": 1, "why": "The first stage sets the ceiling."},
  {"q": "What does RRF use from each list?", "options": ["Scores", "Positions", "Text length"], "answer": 1, "why": "Ranks can be compared across methods; raw scores cannot."},
  {"q": "A user follows up with \"and for students?\". What should happen first?", "options": ["Search with those words", "Rewrite it as a full question", "Rerank"], "answer": 1, "why": "Alone, the phrase has no topic to search for."}
]
```
