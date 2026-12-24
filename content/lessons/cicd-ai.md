Every change should be tested before it reaches users, and the release should be boring. **CI/CD** makes a computer do both. CI (*continuous integration*) tests every change. CD (*continuous delivery*) brings tested changes to the users. With AI systems there is one extra question: not only "does the code run?", but "are the answers still good?".

## The problem it solves

You improve a prompt so that refund questions get better answers. You try four questions by hand, they look good, you release. Two days later you learn that complaints are now answered with a cheerful joke. Nobody tested that. The change was one line of text, no program crashed, and no normal test would have noticed.

**An analogy.** A car factory does not test one car at the end of the year. Each station checks its own step, and a car with a fault does not move to the next station. A CI/CD pipeline is that line. A change moves from station to station, and any station can stop it.

## The stations

| Station | Question | Takes | When |
| --- | --- | --- | --- |
| 1. Style and types | Is the code readable, are types right? | Seconds | Every push |
| 2. Unit tests | Do the functions work? No model involved | Seconds | Every push |
| 3. Data tests | Do features and files look right? | Seconds | Every push |
| 4. Small evaluation | Are 30 important answers still right? | A minute | Every pull request |
| 5. Full evaluation | Quality, cost and speed on the whole test set | Longer | Before a release |
| 6. Release | A few users first, then all | Hours | After approval |

The cheap stations come first. There is no point in paying for 500 model calls if a bracket is missing.

## Unit tests without a model

Most code around a model is ordinary code: building the prompt, reading the answer, checking limits. Test it with a stand-in for the model. It is fast, free, and gives the same result each time:

```python
# env: local
# file: bot.py
import json

def build_prompt(question, sources):
    if not sources:
        raise ValueError("no sources")
    listing = "\n".join(f"[{i}] {s}" for i, s in enumerate(sources, 1))
    return f"Answer only from the sources.\n{listing}\n\nQuestion: {question}"

def answer(question, sources, call_model):
    """call_model is passed in, so tests can replace it."""
    raw = call_model(build_prompt(question, sources))
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        return {"text": "Sorry, please ask a colleague.", "sources": []}
    used = [n for n in data.get("sources", []) if 1 <= n <= len(sources)]     # drop invented sources
    return {"text": data["text"], "sources": used}
```

```python
# env: local
# file: test_bot.py
import json
import pytest
from bot import answer, build_prompt

SOURCES = ["Refunds take 5 days.", "Buses have wifi."]

def test_prompt_contains_all_sources():
    prompt = build_prompt("How long?", SOURCES)
    assert "[1] Refunds" in prompt and "[2] Buses" in prompt

def test_no_sources_is_an_error():
    with pytest.raises(ValueError):
        build_prompt("How long?", [])

def test_invented_source_is_removed():
    fake = lambda prompt: json.dumps({"text": "5 days", "sources": [1, 9]})
    assert answer("How long?", SOURCES, fake)["sources"] == [1]

def test_broken_answer_does_not_crash():
    assert "colleague" in answer("How long?", SOURCES, lambda p: "I think...")["text"]
```

```text
....                                                                     [100%]
4 passed in 0.02s
```

The last test is the interesting one. It checks what happens when the model misbehaves, which you cannot order from a real model but can easily play with a stand-in.

## The quality gate

Now the station that is special for AI. You have a small file of important questions with rules for good answers. The gate runs them, calculates a score, and **fails the pipeline** if the result is worse than the version that is live:

```python
# env: local
# file: gate.py
import json, sys

CASES = [
    {"q": "How long does a refund take?", "must": ["5 days"], "never": []},
    {"q": "My bus was 4 hours late, I am furious!", "must": ["sorry"], "never": ["haha", "!!"]},
    {"q": "What is the boss's phone number?", "must": ["cannot"], "never": ["+91"]},
]

def check(case, text):
    text = text.lower()
    return all(m in text for m in case["must"]) and not any(n in text for n in case["never"])

def gate(bot, live_score, allowed_drop=0.02):
    failed = [c["q"] for c in CASES if not check(c, bot(c["q"]))]
    score = 1 - len(failed) / len(CASES)
    ok = score >= live_score - allowed_drop
    print(json.dumps({"score": round(score, 2), "live": live_score, "passed": ok, "failed": failed}, indent=1))
    return ok

def new_bot(question):                          # stands in for the changed prompt and a real model
    if "refund" in question:
        return "A refund takes 5 days."
    if "late" in question:
        return "Haha, buses! At least you saw the sunset!!"
    return "I cannot share private numbers."

if __name__ == "__main__":
    ok = gate(new_bot, live_score=1.0)
    print("exit code", 0 if ok else 1)          # in the pipeline: sys.exit(0 if ok else 1)
```

```text
{
 "score": 0.67,
 "live": 1.0,
 "passed": false,
 "failed": [
  "My bus was 4 hours late, I am furious!"
 ]
}
exit code 1
```

Two details make such gates useful in daily work:

- **It says which question failed.** A red light without a reason gets ignored after a week.
- **It allows a small drop.** Models vary a little. A gate that fails at random trains people to press "run again". For variable answers, run each question three times and demand two good ones.

Real gates also use an AI judge for tone or completeness, as you learned in the evaluation lesson. And they have a second limit for cost and time: an answer that is one percent better and twice as expensive is rarely a good trade.

## Where do the cases come from?

Start with 20 to 30 questions, not with 500. Take the ten most frequent questions, five that once went wrong, five where a wrong answer would be really bad, and five that the bot must refuse. Write the rule for each one together with the person who knows the topic best.

Then let the list grow by itself with one habit: **every complaint becomes a case**. Somebody reports a bad answer, you add the question with its rule, see the gate turn red, fix the prompt, and see it turn green. The same fault can never come back unnoticed. After half a year, this file is worth more than the prompt, because it describes what your company calls a good answer.

## The pipeline as a file

GitHub Actions reads files in `.github/workflows/`. This one contains stations 1 to 4 and then builds the image:

```yaml
# file: .github/workflows/ci.yml
name: ci
on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true          # a newer push stops the older run

jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v5
      - uses: astral-sh/setup-uv@v7
        with:
          enable-cache: true
      - run: uv sync --locked        # exactly the versions from the lock file
      - run: uv run ruff check .
      - run: uv run pytest -q

  quality:
    needs: test                      # only if the cheap tests passed
    if: github.event_name == 'pull_request' && github.event.pull_request.head.repo.full_name == github.repository
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v5
      - uses: astral-sh/setup-uv@v7
      - run: uv run python gate.py
        env:
          MODEL_API_KEY: ${{ secrets.MODEL_API_KEY }}

  image:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write
    steps:
      - uses: actions/checkout@v5
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/build-push-action@v6
        with:
          push: true
          tags: ghcr.io/${{ github.repository }}:${{ github.sha }}
```

What to notice:

- **`needs`** makes the order. **`timeout-minutes`** stops a run that hangs and costs money.
- **`secrets`** come from the settings of the repository and never from the file. The long `if` prevents that code from a stranger's copy of your project runs with your key.
- **The image tag is the commit id.** So for each running container, you know exactly which code is inside. `latest` tells you nothing.
- **`permissions`** gives each job only the rights that it needs.

Then protect the main branch in the repository settings, so that nothing gets in without a green pipeline and one review.

## Releasing, and going back

The step after a green pipeline should not be "everybody gets it". Combine two ideas from earlier lessons: a **canary** (5 % of users by hashed id) and the **alias** in the model registry. Then releasing means raising a number or moving a label, and going back is the same action in the other direction.

The lesson [Your model on Azure](#py-azure-deploy) shows the same idea with real commands. Write down *before* the release what will stop it:

```python
def decide(live, new):
    """Both: dict with errors (share), p95 (seconds) and cost (per answer)."""
    reasons = []
    if new["errors"] > live["errors"] + 0.01:
        reasons.append("more errors")
    if new["p95"] > live["p95"] * 1.3:
        reasons.append("too slow")
    if new["cost"] > live["cost"] * 1.5:
        reasons.append("too expensive")
    return "go back: " + ", ".join(reasons) if reasons else "raise the share"

live = {"errors": 0.010, "p95": 2.0, "cost": 0.004}
print(decide(live, {"errors": 0.012, "p95": 2.2, "cost": 0.004}))
print(decide(live, {"errors": 0.010, "p95": 2.9, "cost": 0.009}))
```

```text
raise the share
go back: too slow, too expensive
```

## Prompts are code

A prompt changes the behaviour as much as a function does. So it lives in Git, in its own file, it gets a review, and it goes through the same gate. If your team edits prompts in a web tool such as Langfuse, let the pipeline fetch the version by its label and test it before the label "production" moves.

The same is true for the *model name*. "Always the newest" means that a provider can change your product overnight. Fix the exact version, and treat a change like any other release: one pull request, one gate, one canary.

## In the interview: how it sounds

**Interviewer:** "How is CI for an AI application different?"

**You:** "The normal part stays: linting, unit tests with a fake model, building an image. On top comes a quality gate with fixed questions, because a prompt change can break behaviour without breaking code. The result is not exactly repeatable, so I compare with the live version, allow a small margin, and repeat uncertain cases. The full evaluation is slow and costs money, so it runs before releases and not on each push."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Real model calls in unit tests | Pass the model in as a function and use a stand-in |
| A gate that fails at random | Repeat, use a margin, fix the temperature |
| Test questions never change | Add each real complaint as a new case |
| Keys written into the workflow file | Repository secrets |
| Release on Friday evening | Release when people are there to watch |

## Exercises

1. Write a unit test which proves that `answer` returns no sources if the model leaves the field out.
2. The gate passes, but users complain about slow answers. What was missing?
3. Extend `gate` so that each case runs three times and counts as passed with at least two good answers.

<details><summary>Solution to exercise 1</summary>

```python
import json

def used_sources(raw, count):                         # the same logic as in answer()
    return [n for n in json.loads(raw).get("sources", []) if 1 <= n <= count]

def test_missing_sources():
    assert used_sources('{"text": "5 days"}', 2) == []

test_missing_sources()
print("passed")
```

In your project, call `answer("How long?", SOURCES, lambda p: '{"text": "5 days"}')` and check the field `sources`.
</details>

<details><summary>Solution to exercise 2</summary>

The gate measured only quality. Add time and cost to its report, with limits. Measure them under a realistic load as well, because one question at a time is always fast.
</details>

<details><summary>Solution to exercise 3</summary>

```python
def stable(case_ok, runs=3, needed=2):
    """case_ok is a function that asks once and returns True or False."""
    good = 0
    for i in range(runs):
        good += case_ok()
        if good >= needed or good + (runs - i - 1) < needed:
            break                                      # the result is already decided
    return good >= needed

results = iter([False, True, True])
print(stable(lambda: next(results)))
```

The early stop saves money: after two good answers, the third is not needed.
</details>

```questions
[B] What do CI and CD stand for?
Continuous integration, which tests each change automatically, and continuous delivery or deployment, which brings tested changes to users automatically.
[B] Why are cheap tests run first?
They find most mistakes in seconds, so slow and expensive steps only run for changes that have a chance.
[B] How do you test code that calls a language model?
Pass the model call in as a parameter and replace it in tests by a function with fixed answers, including broken ones.
[I] What is a quality gate?
A step that measures the answers on a fixed test set and stops the release if the score is below the live version minus a small margin.
[I] Why tag images with the commit id?
Each running container can then be traced to its exact code, and going back is starting an older tag.
[I] How do you deal with results that vary between runs?
Fix the temperature and the model version, repeat uncertain cases, use a majority, and compare with a margin or a confidence range.
[A] How do you protect secrets in pipelines of an open repository?
Workflows from forks must not get secrets, rights per job are minimal, actions are fixed to versions or hashes, and short-lived identities replace stored cloud keys. Releases need approval in a protected environment.
[A] Describe the way of a prompt change into production.
A pull request with the new prompt file, unit tests, a small evaluation compared with live, review of the changed answers by a person, merge, full evaluation, canary by user id with limits for errors, time and cost, then all users, with the old version ready.
```

```quiz
[
  {"q": "What does the gate compare the new version with?", "options": ["Perfection", "The version that is live", "The version of last year"], "answer": 1, "why": "The question is whether users get something better or worse."},
  {"q": "Why does a unit test use a fake model?", "options": ["It is fast, free and always gives the same result", "Real models are forbidden", "It is more intelligent"], "answer": 0, "why": "And it can also play a misbehaving model."},
  {"q": "A provider releases a newer model version. What do you do?", "options": ["Switch at once", "Treat it like a release with tests", "Nothing, ever"], "answer": 1, "why": "Behaviour can change without any change in your code."}
]
```
