**Retrieval-augmented generation** (RAG) means: find the relevant text first, then let the model answer from it. It is the most common LLM system in companies and one of the most common interview topics. This lesson joins the pieces from the last three and, just as important, shows how to tell whether the result is any good.

## The problem it solves

A model does not know your company's leave policy, last week's price list or this customer's contract. If you ask anyway, it may invent an answer. Training it again for each change is slow and expensive. With RAG you put the right paragraph into the prompt at the moment of the question.

**An analogy.** It is an open-book exam. A closed-book student relies on memory and guesses when unsure. An open-book student finds the page, reads it and answers with a page number. The result depends on two separate skills, **finding the right page** and **reading it correctly**. RAG has the same two halves, and you must measure each one.

## The two pipelines

**Indexing**, done in advance: load documents → clean → chunk → embed → store.

**Answering**, done per question: rewrite the question → retrieve → rerank → build the prompt → generate → check → answer with sources.

You can watch the second one in **Playgrounds → RAG retrieval**. Here is a complete, small version. Only the final model call is a stand-in, and it does what a careful model would do:

```python
from sklearn.feature_extraction.text import TfidfVectorizer

CHUNKS = [
    {"id": "leave#1", "text": "Employees get 18 days of paid leave each year."},
    {"id": "leave#2", "text": "Unused leave can be carried over, up to 5 days."},
    {"id": "travel#1", "text": "Train tickets are paid back within 10 days after the claim."},
]
vec = TfidfVectorizer(stop_words="english")
M = vec.fit_transform(c["text"] for c in CHUNKS)

def retrieve(question, k=2, minimum=0.15):
    scores = (M @ vec.transform([question]).T).toarray().ravel()
    ranked = sorted(zip(scores, CHUNKS), key=lambda p: -p[0])[:k]
    return [c for s, c in ranked if s >= minimum]          # weak matches are dropped

def build_prompt(question, chunks):
    sources = "\n".join(f'<source id="{c["id"]}">{c["text"]}</source>' for c in chunks)
    return (f"{sources}\n\nAnswer the question using only the sources above. "
            "Give the source id after each fact, like [leave#1]. "
            "If the sources do not contain the answer, say you could not find it.\n\n"
            f"Question: {question}")

def answer(question, llm):
    chunks = retrieve(question)
    if not chunks:
        return "I could not find this in the documents."   # no call, no cost, no invention
    return llm(build_prompt(question, chunks), chunks)

def careful_model(prompt, chunks):
    return f'{chunks[0]["text"]} [{chunks[0]["id"]}]'

for q in ("How many days of paid leave do I get?", "When are train tickets paid?", "Is there a gym?"):
    print(q, "\n  ", answer(q, careful_model))
```

```text
How many days of paid leave do I get? 
   Employees get 18 days of paid leave each year. [leave#1]
When are train tickets paid? 
   Train tickets are paid back within 10 days after the claim. [travel#1]
Is there a gym? 
   I could not find this in the documents.
```

Look at the third question. Nothing relevant was found, so the system said so **without calling the model**. That single `if` prevents a large share of invented answers.

## The prompt

Four parts of `build_prompt` carry the weight:

- **Sources first, question last**, each source inside a tag with an id.
- **"Using only the sources above"** ties the answer to the text.
- **A citation format with an example**, so that your code can check it.
- **Permission to say "not found"**. Without it, the model feels obliged to produce something.

With a real model, the call is short:

```python
# env: api
import anthropic

client = anthropic.Anthropic()

def llm(prompt):
    r = client.messages.create(model="claude-sonnet-5-6", max_tokens=1000,
                               messages=[{"role": "user", "content": prompt}])
    return "".join(b.text for b in r.content if b.type == "text")

print(llm('<source id="leave#1">Employees get 18 days of paid leave.</source>\n\n'
          "Answer using only the source, with its id in square brackets. "
          "If it is not there, say you could not find it.\n\nQuestion: How much paid leave do I get?"))
```

## Check the citations in code

A model can cite a source that does not exist or was not in the prompt. A small function catches that every time:

```python
import re

def check_citations(answer, given_ids):
    cited = set(re.findall(r"\[([\w-]+#\d+)\]", answer))
    sentences = [s for s in re.split(r"(?<=[.!?\]])\s+(?=[A-Z])", answer) if s.strip()]
    return {"unknown": sorted(cited - set(given_ids)),
            "uncited": [s for s in sentences if not re.search(r"\[[\w-]+#\d+\]", s)]}

text = "You get 18 days of leave [leave#1]. You may carry over 5 [leave#9]. Sick leave is unlimited."
print(check_citations(text, ["leave#1", "leave#2"]))
```

```text
{'unknown': ['leave#9'], 'uncited': ['Sick leave is unlimited.']}
```

It found an invented source and a sentence with no source at all. Whether the source truly *supports* the sentence is a harder question, which needs a model as a judge. That is the *faithfulness* measure below.

## Evaluate the two halves separately

If an answer is wrong, was the right text never found, or was it found and misread? The fixes are completely different, so measure both.

### Retrieval

You need questions with the correct chunk ids. Then:

- **Recall@k**: of the relevant chunks, how many are in the top k? Most important, since what is not retrieved cannot be used.
- **Precision@k**: of the top k, how many are relevant? Low precision means noise and cost.
- **MRR**: the average of 1 / (rank of the first relevant chunk). It rewards putting the right one high.
- **nDCG@k**: like MRR, but for several relevant chunks with different degrees of relevance.

```python
def metrics(results, truth, k):
    recall = precision = mrr = 0.0
    for q, ranked in results.items():
        good, top = truth[q], ranked[:k]
        hits = [d for d in top if d in good]
        recall += len(hits) / len(good)
        precision += len(hits) / k
        mrr += next((1 / r for r, d in enumerate(top, 1) if d in good), 0)
    n = len(results)
    return {"recall": round(recall / n, 2), "precision": round(precision / n, 2), "mrr": round(mrr / n, 2)}

truth = {"q1": {"a"}, "q2": {"b", "c"}, "q3": {"d"}}
results = {"q1": ["a", "x", "y"], "q2": ["x", "b", "y"], "q3": ["x", "y", "z"]}
for k in (1, 3):
    print("k =", k, metrics(results, truth, k))
```

```text
k = 1 {'recall': 0.33, 'precision': 0.33, 'mrr': 0.33}
k = 3 {'recall': 0.5, 'precision': 0.22, 'mrr': 0.5}
```

Work through q2 by hand. It has two relevant chunks and the top 3 holds one, so recall is 0.5. The first hit is at rank 2, so it adds 1/2 to MRR. q3 found nothing and adds 0 everywhere.

### Generation

Three questions, often called the **RAG triad**, usually scored by a model acting as judge:

| Measure | Question | Low score means |
| --- | --- | --- |
| Context relevance | Is the retrieved text about the question? | Retrieval problem |
| Faithfulness (groundedness) | Is every claim supported by the text? | The model is inventing |
| Answer relevance | Does it answer what was asked? | Prompt problem |

Add **answer correctness** against a reference answer whenever you have one. A reply can be perfectly faithful to an outdated document and still be wrong.

### Finding the cause

```python
def diagnose(recall, faithful, relevant):
    if recall < 0.8:
        return "Fix retrieval: chunking, hybrid search, query rewriting"
    if faithful < 0.9:
        return "Fix grounding: stricter prompt, fewer chunks, citation checks"
    if relevant < 0.9:
        return "Fix the prompt: say what a complete answer contains"
    return "Good. Look for harder questions and stale documents"

print(diagnose(0.62, 0.97, 0.95))
print(diagnose(0.91, 0.74, 0.92))
```

```text
Fix retrieval: chunking, hybrid search, query rewriting
Fix grounding: stricter prompt, fewer chunks, citation checks
```

The limits are examples. The **order** is the lesson: fix retrieval first, because everything after it depends on it.

## Building the test set

Fifty good questions beat five hundred poor ones. Take them from real users where you can: search logs, tickets, or the people who answer such questions today. Include these kinds:

- Simple facts, and questions that need two documents
- Questions in different words from the document
- **Questions with no answer in the documents.** Most teams forget these, and they show whether the bot can say "I don't know"
- Questions where an old and a new version disagree

You can also have a model write a question for each chunk. That is quick, but the questions copy the chunk's wording and are too easy, so a person should review them.

## When a basic pipeline is not enough

- **Questions across many documents** ("What are the main complaints this year?"). Fetching five chunks cannot answer this. Summarise in advance, or use a database query.
- **Relationships** ("Which suppliers are connected to this director?"). A knowledge graph helps (GraphRAG).
- **Several steps.** In **agentic RAG**, search is a tool. The model looks, reads, notices what is missing and searches again. It is stronger and slower.
- **Tables and scans.** Extraction quality decides everything. If the text came out broken, no index can repair it.

And sometimes RAG is the wrong tool. If all your material fits in a 50-page file, put the whole file in a cached prompt. If the question is about numbers in a database, let the model write a query.

## A real use: an HR assistant

A company has 400 policy pages. Version one uses 500-token chunks, vector search and the top 5. On 60 questions, recall@5 is 68%. Reading the 19 failures shows a pattern: 11 use form numbers or abbreviations. Adding BM25 with RRF lifts recall to 84%. Six more failures are follow-up questions, so the team adds query rewriting and reaches 92%. Only then do they touch the prompt, where faithfulness rises after they add "if the sources disagree, use the one with the latest date and say so". These numbers are an example, but the method is real: **read the failures, group them, fix the largest group, measure again**.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Tuning the prompt when retrieval is broken | Measure recall first |
| Always answering, even with no good match | Use a minimum score and an honest "not found" |
| Stuffing in 30 chunks | Rerank and send the best few |
| Showing citations without checking them | Verify ids in code |
| Testing only questions that have answers | Add unanswerable ones |
| Letting old documents stay | Sync, and filter by date |

## Exercises

1. Compute recall@2, precision@2 and reciprocal rank for the results `["x", "a", "b"]` when the truth is `{"a", "b"}`.
2. Extend `retrieve` so that it returns the neighbouring chunks of each hit as well.
3. The bot answers "20 days of leave". The document says 18, and chunk `leave#1` was in the prompt. Which measure is low, and what do you try?

<details><summary>Solution to exercise 1</summary>

The top 2 is `x, a`. Recall is 1/2, precision is 1/2, and the first hit is at rank 2, so the reciprocal rank is 1/2.
</details>

<details><summary>Solution to exercise 2</summary>

```python
def expand(hits, order, width=1):
    keep = set()
    for h in hits:
        i = order.index(h)
        doc = h.split("#")[0]
        for j in range(max(0, i - width), min(len(order), i + width + 1)):
            if order[j].split("#")[0] == doc:        # stay inside the same document
                keep.add(j)
    return [order[j] for j in sorted(keep)]

print(expand(["leave#2"], ["leave#1", "leave#2", "travel#1"]))
```

</details>

<details><summary>Solution to exercise 3</summary>

Faithfulness is low, because the right text was present and the answer contradicts it. Look for another chunk with "20" in it, such as an older policy. Then ask for the exact quote before the answer, send fewer chunks, and add a check that numbers in the answer appear in the cited source.
</details>

```questions
[B] What is RAG and why use it?
Retrieval-augmented generation finds relevant documents and puts them into the prompt, so the model answers from them. It gives access to private and current information, allows citations, and updates by changing documents instead of retraining.
[B] What are the steps of a RAG pipeline?
Indexing: load, clean, chunk, embed, store. Answering: rewrite the question, retrieve, rerank, build the prompt, generate, check and return the answer with sources.
[B] What should the system do when nothing relevant is found?
Say so, without calling the model or with a prompt that clearly allows it. Offer a next step such as rephrasing or contacting a person.
[I] Explain recall@k and precision@k for retrieval.
Recall@k is the share of all relevant chunks that appear in the top k. Precision@k is the share of the top k that is relevant. In RAG, recall usually matters more, because a missing chunk cannot be repaired later.
[I] What is the RAG triad?
Context relevance (is the retrieved text about the question), faithfulness or groundedness (is the answer supported by it) and answer relevance (does it address the question). Together they show which part of the system fails.
[I] When would you choose long context over RAG?
When the material is small and stable enough to send whole, when questions need the full document, and when caching makes it affordable. RAG suits large, changing or permission-controlled collections.
[A] Users say the bot is wrong. How do you investigate?
Collect the traces and label each failure: missing document, bad extraction, not retrieved, ranked too low, retrieved but misread, or outdated source. Count them and fix the biggest group. Add those cases to the test set, then compare retrieval and generation scores before release.
[A] How do you handle documents that contradict each other?
Prefer to fix it at indexing: keep the version, the effective date and the owner as metadata, and remove or down-rank superseded text. At answer time, filter to current versions, tell the model to use the latest and mention the conflict, and show the date in the citation. Include such cases in the evaluation set.
```

```quiz
[
  {"q": "Recall is 95% but answers contain facts that are not in the sources. What is low?", "options": ["Context relevance", "Faithfulness", "MRR"], "answer": 1, "why": "The text was found, but the answer goes beyond it."},
  {"q": "Which test questions do teams forget most often?", "options": ["Easy ones", "Ones with no answer in the documents", "Long ones"], "answer": 1, "why": "They show whether the bot can admit it does not know."},
  {"q": "What should you fix first?", "options": ["Retrieval", "The tone of the answer", "The model size"], "answer": 0, "why": "Everything after it depends on finding the right text."}
]
```
