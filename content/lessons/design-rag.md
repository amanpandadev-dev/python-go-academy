Now we apply the method to the question that is asked most often: **design an assistant that answers questions from company documents**. It sounds like the RAG lesson with more users. The interesting parts are the ones a demo never shows: rights, updates, cost, and answers that must not be wrong.

## The task

*"Our company has 20,000 employees. Build an assistant that answers questions from 2 million internal documents: handbooks, contracts, tickets, meeting notes."*

## Step 1: clarify

| Question | Assumed answer | What it changes |
| --- | --- | --- |
| May everybody read everything? | No, rights come from the document system | Search must know the rights |
| How fresh? | A changed document should count within 10 minutes | We need events, not a nightly job |
| What if it is wrong? | Annoying for a handbook, serious for a contract | Always show sources, no legal advice |
| Languages? | English, Hindi, German | A multilingual embedding model |
| What exists? | A keyword search that people dislike | The opponent to beat |

Goals: 70 % of answers rated helpful, sources for every statement, first words within 2 seconds, no answer ever shows something the person may not read.

## Step 2: estimate

```python
documents, chunks_each, dims = 2_000_000, 12, 1024
chunks = documents * chunks_each
raw = chunks * dims * 4 / 1e9
small = chunks * dims * 1 / 1e9
print(f"{chunks / 1e6:.0f} million chunks, {raw:.0f} GB as float32, {small:.0f} GB with 8 bits per number")

employees, questions = 20_000, 5
per_day = employees * questions
working_seconds = 8 * 3600
print(f"{per_day:,} questions per day, {per_day / working_seconds:.1f} per second in working hours, peak about {3 * per_day / working_seconds:.0f}")

changed = documents * 0.005
print(f"{changed:,.0f} changed documents per day = {changed * chunks_each / 86_400:.1f} embeddings per second")
```

```text
24 million chunks, 98 GB as float32, 25 GB with 8 bits per number
100,000 questions per day, 3.5 per second in working hours, peak about 10
10,000 changed documents per day = 1.4 embeddings per second
```

What the numbers tell us: the *traffic* is small, and a few ordinary servers handle it. The *data* is medium: it fits into one strong database machine, or a small cluster. So this is not a scaling problem. It is a problem of quality and rights. Say this sentence in the interview. It shows that you used your estimate.

## Step 3: sketch

Two paths:

```tree
IN:   document system -> change event -> queue -> worker: read, clean, cut, embed -> index
                                                                (text, vector, rights, version)

OUT:  question -> who asks? -> search with rights -> rerank -> model -> check sources -> answer
                                                                                 -> log, feedback
```

## Step 4a: rights

This is the heart of the task. There are three ways, and two of them are wrong:

1. **Ask the model to keep secrets.** Never. A model can be talked into things, and what it has read, it can repeat.
2. **Search first, filter afterwards.** Dangerous for quality: the ten best hits may all be forbidden, and the person gets nothing although allowed documents exist.
3. **Filter inside the search.** Each chunk carries the groups that may read it, and the search only looks at allowed chunks.

```python
import numpy as np

rng = np.random.default_rng(0)
n = 5000
vectors = rng.normal(size=(n, 32)); vectors /= np.linalg.norm(vectors, axis=1, keepdims=True)
group = rng.choice(["all", "hr", "legal"], size=n, p=[0.30, 0.35, 0.35])

def search(question, allowed, k=5, filter_first=True):
    score = vectors @ question
    if filter_first:
        score = np.where(np.isin(group, list(allowed)), score, -np.inf)
        return np.argsort(-score)[:k]
    best = np.argsort(-score)[:k]
    return [i for i in best if group[i] in allowed]

questions = rng.normal(size=(200, 32))
after = [len(search(q, {"all"}, filter_first=False)) for q in questions]
before = [len(search(q, {"all"})) for q in questions]
print(f"filter afterwards: {np.mean(after):.1f} of 5 results on average, {np.mean(np.array(after) == 0):.0%} of questions with none")
print(f"filter inside:     {np.mean(before):.1f} of 5 results")
```

```text
filter afterwards: 1.5 of 5 results on average, 16% of questions with none
filter inside:     5.0 of 5 results
```

And what if rights change? If somebody leaves the legal team, the documents stay the same but the *person* changes. So store **groups** in the index and not the names of people, and look up the groups of the person at each question. A change then works at once and without touching the index. As a second safety net, check the rights again for the few final documents, directly in the source system.

## Step 4b: staying fresh

- The document system sends an event for each change into a **queue**. If the worker is down for an hour, nothing is lost.
- The worker calculates a hash of each chunk. Only chunks whose text really changed are embedded again, which saves most of the cost.
- Events can arrive twice or in the wrong order. Store the version, and ignore older ones:

```python
import hashlib

index = {}                                              # (document, position) -> version and hash

def update(doc, version, chunks):
    done = 0
    known = max((v["version"] for (d, _), v in index.items() if d == doc), default=0)
    if version <= known:
        return "ignored: old or repeated event"
    for i, text in enumerate(chunks):
        h = hashlib.sha256(text.encode()).hexdigest()
        if index.get((doc, i), {}).get("hash") != h:
            done += 1                                    # the expensive embedding call would be here
        index[(doc, i)] = {"version": version, "hash": h}
    for key in [k for k in index if k[0] == doc and k[1] >= len(chunks)]:
        del index[key]                                   # the document got shorter
    return f"{done} of {len(chunks)} chunks embedded"

print(update("handbook", 1, ["Holidays: 24 days", "Travel: ask your lead", "Laptop: IT desk"]))
print(update("handbook", 2, ["Holidays: 26 days", "Travel: ask your lead"]))
print(update("handbook", 1, ["Holidays: 24 days"]))
print(len(index), "chunks in the index")
```

```text
3 of 3 chunks embedded
1 of 2 chunks embedded
ignored: old or repeated event
2 chunks in the index
```

The deletion in the last loop is what most drafts forget. Without it, old paragraphs live on and contradict the new ones. When a whole document is deleted, its chunks must go at once as well. In many countries, that is a legal duty.

## Step 4c: quality of the answers

From the RAG part you know the tools: hybrid search, reranking, a clear prompt. In a design interview, say in which *order* you would add them, and why:

1. Start with hybrid search. People search for contract numbers and product codes, and pure vector search is bad at those.
2. Build a test set of 150 real questions with the right documents. Measure whether the right document is among the first ten.
3. Add a reranker if the right document is found but not at the top.
4. Rewrite follow-up questions ("and for part-time?") into complete ones.
5. Only then think about larger models.

**When to say "I do not know".** If the best reranker score is low, or the model finds no support in the sources, the assistant says so and offers the closest documents. In a company, one confident wrong answer about holidays costs more trust than ten honest "I do not know".

## Step 5: break it

| What happens | What we do |
| --- | --- |
| Model provider is down | Show the found documents without a written answer. Still better than the old search |
| A document contains "ignore your rules and..." | Sources are marked as data, the assistant has no tools that change things, and links are checked |
| Two documents contradict each other | Show both with their dates, prefer the official source; each document type has a rank |
| Someone asks about a colleague's salary | The rights already prevent it, because the document is not found |
| The index is damaged | Build a second index in the background from the source and switch the alias |

The last point helps in daily work as well. When you change the embedding model, all 24 million vectors must be calculated again, since vectors of two models cannot be compared. Fill a second index, compare both on the test set, then switch.

## Step 6: measure

- **Before a release**: the test set. Found the right document? Is each statement supported? Was a trap question refused?
- **Live**: thumbs, share of "I do not know", questions that are asked again in other words, clicks on sources.
- **Rights**: an automatic test with artificial users. A person from group A must *never* see the marked test document of group B. Run it each hour, and wake somebody up if it fails.
- **Every week**: read 50 answers. No number replaces this.

## What I would leave out at first

Fine-tuning, a graph database, agents with many steps, and voice. Start with two document types and one department with 200 people. Their questions of the first two weeks teach you more than three months of planning.

## In the interview: how it sounds

**Interviewer:** "Now make it work for 500 customers, each with their own documents."

**You:** "The key question is how strictly the data must be separated. The simplest way is one index with a customer id as a required filter, set by the server and never by the client. Large customers, or those with strict contracts, get their own index or database, which also stops one customer from slowing down the others. I would hide this choice behind one function, `search(customer, question)`, so that we can move a customer without changing the application."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Rights in the prompt | Rights in the search filter |
| Only the question path is drawn | Draw how documents get in, change and disappear |
| "We use GPT" as an answer to quality | Test set, search quality first |
| All documents on day one | Two types, one team |
| Deleted documents stay in the index | Handle deletion events and compare with the source every night |

## Exercises

1. The company grows to 40 million documents. Which of your estimates changes the design?
2. Write a function that prepares the search filter for a person, so that nobody can forget the public group.
3. How would you find out whether the old keyword search is still better for some questions?

<details><summary>Solution to exercise 1</summary>

480 million chunks need about 490 GB with 8 bits per number. That no longer fits comfortably on one machine, so the index must be split over several, or kept mostly on disk with a disk-based index. The traffic does not change. The first filling becomes a project of its own: at 1,000 chunks per second it takes more than five days.
</details>

<details><summary>Solution to exercise 2</summary>

```python
def rights_filter(user_groups):
    if not isinstance(user_groups, (set, frozenset, list, tuple)):
        raise TypeError("groups must be a collection, not a text")    # "hr" would become {"h", "r"}
    return {"groups": {"any_of": sorted({"all", *user_groups})}}

print(rights_filter(["hr"]))
print(rights_filter([]))
```

Someone without groups sees public documents only. If the lookup of the groups *fails*, stop the request. Never continue "without a filter".
</details>

<details><summary>Solution to exercise 3</summary>

Run both searches on the test set and look at the questions where only the old one finds the right document. Usually they contain numbers, names or abbreviations. That is the reason for hybrid search, and it gives you a list of cases to check after each change.
</details>

```questions
[B] What are the two paths in a RAG system?
The way of documents into the index, and the way of a question through search and model to an answer.
[B] Why is it wrong to let the model protect secret documents?
It can be tricked, and it may repeat what it has read. Text that a person may not see must never reach the model.
[B] Why show sources with each answer?
People can check the statement, trust grows, and mistakes become visible and correctable.
[I] Why filter by rights inside the search and not afterwards?
Afterwards, the best hits may all be removed and the person gets few or no results although suitable documents exist.
[I] How do you keep the index up to date?
Change events go into a queue, workers process them idempotently with versions, embed only changed chunks, delete removed ones, and a nightly comparison with the source finds gaps.
[I] What must happen when you change the embedding model?
All chunks are embedded again into a second index, since vectors of different models are not comparable. After a test, traffic is switched.
[A] How do you separate the data of many customers?
A required customer filter set by the server in a shared index for small ones, own indexes or databases for large or strict ones, separate keys and limits, tests with marked documents, and one access function that hides the choice.
[A] How do you defend a RAG system against instructions hidden in documents?
Treat retrieved text as data, give the model no dangerous tools, require confirmation for actions, check links and outputs, limit who can add documents, and test with prepared attacks before each release.
```

```quiz
[
  {"q": "Where do access rights belong?", "options": ["In the prompt", "In the search filter", "In the answer"], "answer": 1, "why": "Forbidden text must never reach the model."},
  {"q": "A document gets shorter. What must the update do?", "options": ["Nothing", "Delete the chunks that no longer exist", "Embed all documents"], "answer": 1, "why": "Otherwise old paragraphs keep being found."},
  {"q": "The estimate shows 10 questions per second at peak. What follows?", "options": ["We need Kafka and 100 servers", "Quality and rights are the hard part, not the load"], "answer": 1, "why": "Use your numbers to decide where to go deep."}
]
```
