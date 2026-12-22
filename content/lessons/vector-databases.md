You have a way to compare meanings. Now you need to cut documents into useful pieces and find the closest piece among millions in a few milliseconds. This lesson covers both: **chunking** and **vector databases**.

## The problem it solves

One vector for a whole 40-page handbook is a blur of every topic in it. A question about parking matches it no better than a question about pay. And when it does match, you would have to send all 40 pages to the model. So you split documents into **chunks**, embed each one, and retrieve only the few that matter.

**An analogy.** A cookbook has an index at the back because nobody reads the whole book to find a recipe. A good index points to one recipe. If it pointed to "the first half of the book", it would be useless, and if it pointed to single sentences such as "add salt", it would be useless too. Chunking is choosing the size of the thing that your index points to.

## Chunking

The simplest method cuts every N characters. **Overlap** repeats the end of one chunk at the start of the next, so a sentence on the boundary survives in at least one of them.

```python
def fixed_chunks(text, size=60, overlap=15):
    step = size - overlap
    return [text[i:i + size] for i in range(0, max(len(text) - overlap, 1), step)]

text = ("Refunds take five days. They go to the original card. "
        "Gift cards cannot be refunded. Seats can be changed twice.")
for c in fixed_chunks(text):
    print(repr(c))
```

```text
'Refunds take five days. They go to the original card. Gift c'
'al card. Gift cards cannot be refunded. Seats can be changed'
' can be changed twice.'
```

It works, but it cuts through words and ideas. A better method respects structure. It splits on paragraphs, then on sentences if a paragraph is too long, and packs neighbouring pieces together until the chunk is full:

```python
import re

def smart_chunks(text, limit=80):
    pieces = []
    for para in text.split("\n\n"):
        pieces += [para] if len(para) <= limit else re.split(r"(?<=[.!?])\s+", para)
    chunks, current = [], ""
    for p in pieces:
        if current and len(current) + len(p) + 1 > limit:
            chunks.append(current)
            current = p
        else:
            current = f"{current} {p}".strip()
    return chunks + [current] if current else chunks

text = ("Refunds take five days. They go to the original card. Gift cards cannot be refunded.\n\n"
        "Seats can be changed twice.")
for c in smart_chunks(text):
    print(repr(c))
```

```text
'Refunds take five days. They go to the original card.'
'Gift cards cannot be refunded. Seats can be changed twice.'
```

In a project you would use a library, such as `RecursiveCharacterTextSplitter`, which tries paragraphs, then lines, then words:

```python
# env: local
# pip install langchain-text-splitters
from langchain_text_splitters import RecursiveCharacterTextSplitter

splitter = RecursiveCharacterTextSplitter(chunk_size=80, chunk_overlap=20)
text = "Refunds take five days. They go to the original card.\n\nSeats can be changed twice before departure."
for c in splitter.split_text(text):
    print(repr(c))
```

```text
'Refunds take five days. They go to the original card.'
'Seats can be changed twice before departure.'
```

### What size?

| Chunk | Good | Bad |
| --- | --- | --- |
| Small (100–200 tokens) | Precise matches | Loses context: "It takes five days." What does? |
| Medium (300–600 tokens) | A sensible start for most text | |
| Large (1,000+ tokens) | Keeps context | A blurry vector, and more tokens to pay for |

There is no best size in general. Try two or three and measure with real questions.

Four improvements usually matter more than the exact number:

- **Add the title and section to each chunk.** "Refund policy > Gift cards: they cannot be refunded" can be found and understood alone. "They cannot be refunded" cannot.
- **Split by the document's own structure.** Use headings for guides, functions for code, and questions for FAQs. Never cut a table in the middle.
- **Search small, send large.** Match on small chunks but give the model the whole section around the match. This is called *parent document* retrieval.
- **Keep metadata.** Store the source, page, date, language and who may read it. You need these for citations, filters and permissions.

## Why a special index?

Comparing a question with every vector is called **exact** or flat search. It is always right, and its cost grows with the number of vectors. At ten million, it is too slow for a live product. **Approximate nearest neighbour** (ANN) search looks at a small part of the data and accepts that it occasionally misses a true neighbour.

Two families are worth knowing.

**IVF** groups vectors into clusters and searches only the clusters nearest to the question. It is like going to the right shelf in a library before looking at individual books.

**HNSW** links each vector to its neighbours in a graph with several levels. The search starts at the top, where links are long, and moves down to short ones, like taking a motorway, then a main road, then a street. It is fast and accurate and uses more memory. Most vector databases use it by default.

Here is IVF from scratch, compared with exact search:

```python
import numpy as np
from sklearn.cluster import KMeans

rng = np.random.default_rng(0)
centres = rng.normal(size=(20, 32))
X = np.vstack([c + 0.6 * rng.normal(size=(200, 32)) for c in centres])     # 4,000 vectors
X /= np.linalg.norm(X, axis=1, keepdims=True)

km = KMeans(n_clusters=40, n_init=1, random_state=0).fit(X)
lists = [np.where(km.labels_ == c)[0] for c in range(40)]

def exact(q, k=10):
    return set(np.argsort(-(X @ q))[:k])

def ivf(q, k=10, probe=1):
    near = np.argsort(-(km.cluster_centers_ @ q))[:probe]        # the closest clusters
    ids = np.concatenate([lists[c] for c in near])
    return set(ids[np.argsort(-(X[ids] @ q))[:k]]), len(ids)

queries = X[rng.choice(len(X), 50, replace=False)]
for probe in (1, 2, 5):
    found = looked = 0
    for q in queries:
        ids, n = ivf(q, probe=probe)
        found += len(ids & exact(q))
        looked += n
    print(f"probe {probe}: recall {found / 500:.0%}, looked at {looked / 50 / len(X):.0%} of the data")
```

```text
probe 1: recall 76%, looked at 3% of the data
probe 2: recall 96%, looked at 6% of the data
probe 5: recall 100%, looked at 13% of the data
```

**Recall** here is the share of true neighbours that were found. Searching more clusters raises recall and costs more time. Every ANN index has such a dial: `nprobe` in IVF and `ef_search` in HNSW.

The same comparison with FAISS, a widely used library:

```python
# env: local
# pip install faiss-cpu
import faiss
import numpy as np

rng = np.random.default_rng(0)
X = rng.normal(size=(5000, 64)).astype("float32")
faiss.normalize_L2(X)

flat = faiss.IndexFlatIP(64)                      # exact search, inner product
flat.add(X)
hnsw = faiss.IndexHNSWFlat(64, 8, faiss.METRIC_INNER_PRODUCT)    # 8 links per vector
hnsw.add(X)

_, truth = flat.search(X[:100], 10)
for ef in (10, 200):
    hnsw.hnsw.efSearch = ef
    _, got = hnsw.search(X[:100], 10)
    recall = np.mean([len(set(a) & set(b)) / 10 for a, b in zip(truth, got)])
    print(f"ef {ef}: recall about {recall:.0%}")
```

```text
ef 10: recall about 69%
ef 200: recall about 96%
```

Your numbers may differ slightly. Random vectors like these are the hardest case for an index, because they have no natural groups. Real text does better.

## A vector database does more than search

An index such as FAISS finds neighbours. A database adds what a product needs: saving to disk, updating and deleting, filtering by metadata, access from many users and backups.

```python
# env: local
# pip install chromadb
import chromadb

client = chromadb.EphemeralClient()               # PersistentClient(path="db") saves to disk
col = client.create_collection("help", embedding_function=None,
                               configuration={"hnsw": {"space": "cosine"}})
col.add(ids=["a", "b", "c"],
        embeddings=[[0.9, 0.1], [0.8, 0.3], [0.1, 0.9]],
        documents=["Refunds take 5 days", "Refunds take 7 days (old policy)", "Seats can be changed"],
        metadatas=[{"year": 2026}, {"year": 2023}, {"year": 2026}])

r = col.query(query_embeddings=[[1.0, 0.2]], n_results=2, where={"year": 2026})
print(r["documents"][0])
```

```text
['Refunds take 5 days', 'Seats can be changed']
```

Without the filter, the old policy would have been the second result, and the bot could have quoted a rule from 2023. In this example we pass our own vectors. Normally you give the collection an embedding function and pass only text.

### Which one?

| Option | Choose it when |
| --- | --- |
| NumPy or FAISS | Fewer than about 100,000 vectors that rarely change, or experiments |
| Chroma | Prototypes and small apps |
| PostgreSQL with pgvector | You already run PostgreSQL and want vectors beside your other data |
| Qdrant, Weaviate, Milvus | Large collections, heavy filtering, your own hosting |
| Pinecone and cloud search services | You prefer to pay someone to run it |

For many teams pgvector is the sensible first choice: one database to back up, normal SQL and normal transactions.

```sql
-- env: docs
CREATE EXTENSION vector;
CREATE TABLE chunks (id bigserial PRIMARY KEY, team_id int, body text, embedding vector(384));
CREATE INDEX ON chunks USING hnsw (embedding vector_cosine_ops);

SELECT body FROM chunks
WHERE team_id = 7                       -- permission check inside the query
ORDER BY embedding <=> '[...]'          -- <=> is cosine distance: smaller is closer
LIMIT 5;
```

## Getting clean text first

Chunking can only be as good as the text it receives. PDF files are the usual trouble. They store positions of letters, not paragraphs, so a two-column page may come out with its columns mixed, headers may repeat in the middle of sentences, and tables may turn into a string of loose numbers. Open ten extracted pages and read them before you build anything else. For scans you need OCR, and for complicated layouts a document parser or a model that can read images often works better. An hour here is worth more than a week of tuning the index.

## Filters and permissions

Say you ask for the top 5 and then remove those the user may not see. You might be left with none, although allowed matches exist further down. That is **post-filtering**. With **pre-filtering**, the database applies the condition during the search. For permissions, always filter inside the query. It gives the right number of results, and forbidden text never reaches your application or the model.

## A real use: keeping an index fresh

Documents change every day. Give each chunk an id built from its document and position, and store a **hash** of its text. On each run, embed only what changed and delete what disappeared:

```python
import hashlib

def plan_sync(stored, chunks):
    """stored: id -> hash. chunks: id -> text."""
    new = {i: hashlib.sha256(t.encode()).hexdigest()[:8] for i, t in chunks.items()}
    return {"embed": sorted(i for i, h in new.items() if stored.get(i) != h),
            "delete": sorted(i for i in stored if i not in new),
            "keep": sorted(i for i, h in new.items() if stored.get(i) == h)}

h = lambda t: hashlib.sha256(t.encode()).hexdigest()[:8]
stored = {"faq#0": h("Refunds take 7 days"), "faq#1": h("Seats"), "old#0": h("Closed route")}
print(plan_sync(stored, {"faq#0": "Refunds take 5 days", "faq#1": "Seats", "new#0": "Wi-Fi on board"}))
```

```text
{'embed': ['faq#0', 'new#0'], 'delete': ['old#0'], 'keep': ['faq#1']}
```

Forgetting the delete step is a classic bug. The old policy stays in the index and the bot keeps quoting it.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Chunks with no title or context | Put the title and section into the chunk |
| Filtering permissions after the search | Filter inside the query |
| Never deleting old chunks | Sync by id and hash |
| Starting with a big cluster of servers | Start with pgvector or FAISS and measure |
| Never checking recall | Compare with exact search on a sample |

## Exercises

1. Change `smart_chunks` so that each chunk starts with a title passed as an argument.
2. In the IVF example, find the smallest `probe` with at least 99% recall.
3. An 800-word page is split into chunks of 200 words with an overlap of 50. How many chunks are there?

<details><summary>Solution to exercise 1</summary>

```python
def with_title(title, chunks):
    return [f"{title}\n{c}" for c in chunks]

print(with_title("Refund policy > Gift cards", ["They cannot be refunded."]))
```

Do it after splitting, so every chunk gets the title. Remember that the title uses part of your size limit.
</details>

<details><summary>Solution to exercise 2</summary>

```python
import numpy as np
from sklearn.cluster import KMeans

rng = np.random.default_rng(0)
centres = rng.normal(size=(20, 32))
X = np.vstack([c + 0.6 * rng.normal(size=(200, 32)) for c in centres])
X /= np.linalg.norm(X, axis=1, keepdims=True)
km = KMeans(n_clusters=40, n_init=1, random_state=0).fit(X)
lists = [np.where(km.labels_ == c)[0] for c in range(40)]
queries = X[rng.choice(len(X), 50, replace=False)]

for probe in range(1, 41):
    found = 0
    for q in queries:
        near = np.argsort(-(km.cluster_centers_ @ q))[:probe]
        ids = np.concatenate([lists[c] for c in near])
        got = ids[np.argsort(-(X[ids] @ q))[:10]]
        found += len(set(got) & set(np.argsort(-(X @ q))[:10]))
    if found / 500 >= 0.99:
        print("probe", probe, "gives a recall of", found / 500)
        break
```

A small number of extra clusters is enough here, because this data has clear groups. On your own data you would run the same loop and pick the smallest value that reaches your goal.
</details>

<details><summary>Solution to exercise 3</summary>

The step is 200 − 50 = 150 words. Chunks start at 0, 150, 300, 450 and 600, and the last covers words 600 to 800. That makes 5 chunks.
</details>

```questions
[B] What is chunking and why is it needed?
Splitting documents into smaller pieces before embedding. One vector for a long document mixes many topics and matches nothing well, and smaller pieces mean the model receives only relevant text.
[B] What is chunk overlap for?
It repeats some text between neighbouring chunks so that a sentence or idea on the boundary is complete in at least one of them. Too much overlap wastes storage and returns near duplicates.
[B] What does a vector database add over a vector index?
Storage on disk, updates and deletes, metadata filters, access control, concurrent use, replication and backups. An index only finds neighbours.
[I] What is the trade-off in approximate nearest neighbour search?
It gives up a little recall for a large gain in speed. Settings such as nprobe or ef_search move the balance. You measure it by comparing with exact search on sample queries.
[I] How does HNSW work?
It builds a layered graph in which each vector links to near neighbours. A search enters at the sparse top layer, moves greedily towards the query, and drops to denser layers to refine. It is fast with high recall but uses more memory, and deletes are awkward.
[I] How do you choose chunk size?
Begin with 300 to 600 tokens split along the document's structure, then compare a few sizes on real questions by recall@k and answer quality. Short factual questions favour smaller chunks, and questions about explanations favour larger ones.
[A] How would you enforce document permissions in vector search?
Store the allowed groups with every chunk and filter inside the query, using the identity from the login. Update the metadata when permissions change, separate tenants by partition or collection where the risk is high, and test with a user who should see nothing. Never rely on the prompt.
[A] Recall is fine without filters and poor with a strict filter. Why?
In a graph index, most neighbours visited fail the filter, so the search runs out of candidates before finding enough valid ones. Options are a filter-aware index, a higher ef_search or iterative scan, partitions for common filters, or exact search when the filter leaves only a small set.
```

```quiz
[
  {"q": "Why add the section title to a chunk?", "options": ["To make it longer", "So the chunk makes sense and can be found on its own", "The database requires it"], "answer": 1, "why": "\"They cannot be refunded\" is useless without knowing what \"they\" are."},
  {"q": "What does recall measure for an ANN index?", "options": ["Its speed", "The share of true neighbours it found", "Its memory"], "answer": 1, "why": "You compare its results with exact search."},
  {"q": "Where should a permission filter run?", "options": ["Inside the search query", "In the prompt", "After the answer is written"], "answer": 0, "why": "Then forbidden text never leaves the database."}
]
```
