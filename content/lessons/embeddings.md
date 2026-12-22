Search for "cheap phone" and a page titled "budget smartphone" should appear, although the two share no words. Embeddings make that possible. They turn text into numbers so that similar meanings end up close together, and they are the base of modern search, recommendations and RAG.

## The problem it solves

A computer compares text letter by letter. To it, "refund" and "money back" have nothing in common. We need a form in which *meaning* can be compared with arithmetic.

**An analogy.** Think of a map. Every town has two numbers, latitude and longitude, and from those alone you can tell which towns are near each other. An **embedding** gives each text a position on a map of meaning. The map has hundreds of directions instead of two, but the idea is the same: near means similar.

An embedding is a list of numbers, called a **vector**. An embedding *model* produces it. The model has read a lot of text and learned that "refund" and "money back" appear in similar company, so it puts them close together.

## Measuring closeness

The usual measure is **cosine similarity**, which looks at the angle between two vectors:

- 1 means the same direction, so very similar
- 0 means unrelated
- −1 means opposite directions

The formula is the dot product divided by both lengths. Take a tiny map with three directions that we name ourselves: *travel*, *money* and *food*.

```python
import math

def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    length = lambda v: math.sqrt(sum(x * x for x in v))
    return dot / (length(a) * length(b))

#                    travel money food
vectors = {"refund":     [0.1, 0.9, 0.0],
           "money back": [0.2, 0.8, 0.1],
           "bus ticket": [0.9, 0.3, 0.0],
           "biryani":    [0.0, 0.1, 0.9]}

for name, v in vectors.items():
    print(f"refund vs {name:10} {cosine(vectors['refund'], v):.2f}")
```

```text
refund vs refund     1.00
refund vs money back 0.98
refund vs bus ticket 0.42
refund vs biryani    0.11
```

"money back" is nearly the same as "refund", "bus ticket" is partly related because it also involves money, and "biryani" is far away. In a real model the directions have no names and you cannot read them. Only the distances are useful.

Why the angle and not the plain distance? A long document can have a longer vector than a short one on the same topic. The angle ignores length and compares only direction. Many models return vectors of length 1 already. Then cosine similarity is simply the dot product, which is faster.

## Searching by meaning

Semantic search has two stages:

1. **Once, in advance:** embed every document and store the vectors.
2. **For each question:** embed the question, compare it with every stored vector, and return the closest.

With NumPy, comparing against all documents is one line:

```python
import numpy as np

docs = ["How to get a refund", "Changing your seat", "Money back for cancelled buses", "Food on board"]
D = np.array([[0.1, 0.9, 0.0], [0.9, 0.1, 0.0], [0.4, 0.8, 0.0], [0.3, 0.0, 0.9]])
D = D / np.linalg.norm(D, axis=1, keepdims=True)      # make every row length 1

def search(q, k=2):
    q = np.array(q) / np.linalg.norm(q)
    scores = D @ q                                    # one dot product per document
    best = np.argsort(-scores)[:k]                    # the minus sign puts the highest first
    return [(docs[i], round(float(scores[i]), 2)) for i in best]

for hit in search([0.2, 0.9, 0.0]):
    print(hit)
```

```text
('How to get a refund', 0.99)
('Money back for cancelled buses', 0.97)
```

`D @ q` multiplies the matrix by the vector and gives all the scores at once. This handles about a hundred thousand documents comfortably on a laptop. You need a vector database only beyond that, or when you need filters and updates.

## Learning vectors from text

Where do the numbers come from? The simplest real method counts words. **TF-IDF** gives a word a high weight when it is frequent in this document and rare in the others. Then **SVD** compresses those thousands of word columns into a few directions, and words used in similar documents share a direction. This is an early kind of embedding, and it runs in your browser:

```python
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.decomposition import TruncatedSVD
from sklearn.metrics.pairwise import cosine_similarity

texts = ["refund money for cancelled ticket", "money returned after cancelled booking",
         "refund returned to bank", "choose window seat", "change seat to window or aisle",
         "aisle seat near front"]

tfidf = TfidfVectorizer()
X = tfidf.fit_transform(texts)
svd = TruncatedSVD(n_components=2, random_state=0)
E = svd.fit_transform(X)                              # 2 numbers per text

a, b = 1, 2                                           # share only the word "returned"
print("word overlap :", round(float(cosine_similarity(X[a], X[b])[0, 0]), 2))
print("2-D embedding:", round(float(cosine_similarity(E[[a]], E[[b]])[0, 0]), 2))
print("vs a seat text:", round(float(cosine_similarity(E[[a]], E[[4]])[0, 0]), 2))
```

```text
word overlap : 0.19
2-D embedding: 0.95
vs a seat text: 0.05
```

Texts 1 and 2 share just one word, but the compressed vectors place them together because both use words that appear in other refund texts. Modern embedding models use a transformer rather than word counts, so they also understand word order and context. "Bank" by a river and "bank" with money get different vectors.

## Using a real embedding model

You can call an API or run an open model yourself.

```python
# env: docs
# pip install sentence-transformers      (downloads a model of about 90 MB the first time)
from sentence_transformers import SentenceTransformer

model = SentenceTransformer("all-MiniLM-L6-v2")
docs = ["How to get a refund", "Changing your seat"]
D = model.encode(docs, normalize_embeddings=True)
q = model.encode("I want my money back", normalize_embeddings=True)
print(D.shape)                          # (2, 384): this model gives 384 numbers per text
print(D @ q)                            # the first score should be the higher one
```

```python
# env: docs
from openai import OpenAI

client = OpenAI()
r = client.embeddings.create(model="text-embedding-3-small",
                             input=["How to get a refund", "Changing your seat"])
vectors = [item.embedding for item in r.data]
print(len(vectors), len(vectors[0]))
```

Three rules save a lot of pain:

- **Use the same model for documents and questions.** Every model draws its own map, and positions on two maps cannot be compared.
- **Changing the model means embedding everything again.** Store the model name with the vectors.
- **Follow the model's instructions.** Some want a prefix such as `query:` for questions and `passage:` for documents. Leaving it out quietly lowers quality.

## Choosing a model

| Question | Why it matters |
| --- | --- |
| Which languages? | An English-only model does poorly on Hindi or Odia |
| Longest input? | Text beyond the limit is silently cut off in many libraries |
| How many dimensions? | More can be better, but costs memory: 1 million × 1,536 numbers × 4 bytes is about 6 GB |
| Where does it run? | Private data may not be allowed to leave your servers |
| How good on **your** data? | Public rankings are a starting point. Test with your own questions |

Some models let you keep only the first part of the vector, for example 256 of 1,536 numbers, with a small loss in quality. They are trained so that the most important information comes first (known as **Matryoshka** embeddings). Do not cut vectors from a model that was not trained this way.

## What embeddings get wrong

- **Exact terms.** For an error code such as "E-4042" or a part number, keyword search is better.
- **Negation.** "I want a refund" and "I do not want a refund" are often close, since they share a topic.
- **Similar is not the same as correct.** "How do I cancel?" is close to other questions about cancelling, not necessarily to the answer.
- **Scores are not percentages.** 0.75 can be a strong match in one model and a weak one in another. Pick any threshold by looking at real examples.

The next two lessons fix the first problem by combining both kinds of search.

## Look at your vectors before you trust them

A quick check saves days. Take 20 texts you know well, embed them, and for each one print its three nearest neighbours. Read the list as a person would. If a refund question sits next to seat questions, something is wrong: perhaps a missing prefix, text that was cut off, or a model that does not know your language. You can also reduce the vectors to two dimensions with PCA or UMAP and draw them as dots coloured by topic. Clear groups are a good sign. A picture is only a hint, though, because two dimensions cannot show everything that hundreds of them hold.

## A real use: finding duplicate tickets

A support team gets the same complaint in fifty versions. Embed each new ticket and compare it with the open ones. Above a threshold, suggest linking them:

```python
from sklearn.feature_extraction.text import TfidfVectorizer

open_tickets = {"T1": "payment failed but money was deducted",
                "T2": "cannot select a window seat",
                "T3": "driver was rude"}

vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 4))   # letter chunks survive typos
M = vec.fit_transform(open_tickets.values())

def similar(text, threshold):
    scores = (M @ vec.transform([text]).T).toarray().ravel()    # rows already have length 1
    ranked = sorted(zip(open_tickets, scores), key=lambda p: -p[1])
    return [(t, round(float(s), 2)) for t, s in ranked if s >= threshold]

print(similar("money deducted, paymnt failed", 0.3))
print(similar("where is my luggage", 0.3))
```

```text
[('T1', 0.84)]
[]
```

The misspelled "paymnt" still matches, because it shares letter chunks with "payment". To choose the threshold, label 50 pairs as same or different, print their scores, and pick the value that gives the balance you want between missed duplicates and false alarms.

The same recipe drives recommendations ("articles like this one"), grouping of survey answers, and routing a question to the right team.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Different models for documents and questions | One model for both |
| Embedding a 30-page file as one vector | Split it into chunks (next lesson) |
| Using a threshold from a blog post | Tune it on your own labelled pairs |
| Forgetting to normalise before a dot product | Normalise once when storing |
| Expecting vectors to match codes and names | Add keyword search |

## Exercises

1. Show with the `cosine` function that multiplying a vector by 10 does not change its similarity to others. Then show that the dot product does change.
2. Write `most_similar_pair(D)` that returns the two most similar rows of a matrix.
3. How much memory do 3 million vectors of 768 numbers need, as 4-byte floats and as 1-byte integers?

<details><summary>Solution to exercise 1</summary>

```python
import math
dot = lambda a, b: sum(x * y for x, y in zip(a, b))
cos = lambda a, b: dot(a, b) / math.sqrt(dot(a, a) * dot(b, b))
a, b = [1, 2], [2, 1]
big = [10 * x for x in a]
print(round(cos(a, b), 3), round(cos(big, b), 3), "|", dot(a, b), dot(big, b))
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
import numpy as np

def most_similar_pair(D):
    D = D / np.linalg.norm(D, axis=1, keepdims=True)
    S = D @ D.T
    np.fill_diagonal(S, -np.inf)                 # ignore each row's match with itself
    i, j = np.unravel_index(np.argmax(S), S.shape)
    return int(i), int(j)

print(most_similar_pair(np.array([[1, 0], [0, 1], [0.9, 0.1], [-1, 0]])))
```

</details>

<details><summary>Solution to exercise 3</summary>

3,000,000 × 768 × 4 bytes is about 9.2 GB. As 1-byte integers it is about 2.3 GB. Storing smaller numbers is called quantisation, and it usually costs only a little accuracy.
</details>

```questions
[B] What is an embedding?
A vector of numbers that represents the meaning of a text, image or other item, produced by a trained model so that similar items lie close together.
[B] What is cosine similarity?
The dot product of two vectors divided by the product of their lengths. It measures the angle between them and ignores their length. For vectors of length 1 it equals the dot product.
[B] How does semantic search differ from keyword search?
Keyword search matches words. Semantic search compares meaning through embeddings, so it finds "money back" for "refund", but it is weaker on exact codes, names and rare terms.
[I] Why must documents and queries use the same embedding model?
Each model learns its own space, so positions and distances from different models cannot be compared. Changing the model requires embedding all documents again.
[I] How would you choose an embedding model?
Check language support, input limit, vector size, cost, speed and data rules. Then compare two or three candidates on your own questions with known correct documents, using recall@k or MRR.
[I] How do you set a similarity threshold?
Label pairs from your own data, look at the score distribution for matches and non-matches, and choose the point that gives the precision and recall you need. A threshold does not transfer between models.
[A] How are modern text embedding models trained?
Usually with contrastive learning on a transformer: pairs that belong together, such as a question and its answer, are pulled closer while other items in the batch are pushed away. Hard negatives, which look similar but are wrong, make the model learn finer distinctions.
[A] You must move 50 million vectors to a new embedding model with no downtime. How?
Build a second index beside the first. Write new and changed documents to both, and backfill the old ones in batches with checkpoints. Compare quality offline and on shadow traffic, then switch reads behind a flag and keep the old index until you are sure. Never mix vectors of both models in one index.
```

```quiz
[
  {"q": "Two vectors point in the same direction but one is twice as long. Cosine similarity?", "options": ["0.5", "1", "2"], "answer": 1, "why": "Only the angle counts, and it is zero."},
  {"q": "A user searches for the code E-4042. What works best?", "options": ["Embeddings alone", "Keyword search", "A larger model"], "answer": 1, "why": "Exact strings are the strength of keyword search."},
  {"q": "You switch to a better embedding model. What must you do?", "options": ["Nothing", "Embed all documents again", "Only change the threshold"], "answer": 1, "why": "Vectors from different models cannot be compared."}
]
```
