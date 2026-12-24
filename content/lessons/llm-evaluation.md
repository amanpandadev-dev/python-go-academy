"It looks good to me" is how most LLM projects begin and how many of them fail. Evaluation replaces that feeling with a number you can trust, so that you can change a prompt or a model and know whether things got better. Interviewers ask about it more than almost anything else, because it separates people who have built demos from people who have run products.

## The problem it solves

Normal software gives the same output for the same input, so a test compares two values. An LLM may word a right answer in a hundred ways, and it can be wrong in ways that look right. You change the prompt to fix one complaint and quietly break ten other cases. Without a test set, your users find out first.

**An analogy.** A school does not judge students by one conversation. It uses an exam with questions chosen in advance, a marking guide, and teachers whose marking is checked by others. You need the same three things: a **test set**, a **scoring method**, and a check that **the scoring itself is right**.

## Step 1: read before you measure

Start by reading 50 to 100 real outputs and writing a short note about each failure. Then group the notes. This is called **error analysis**, and it is the most valuable hour in the whole process, because it tells you *what* to measure.

```python
from collections import Counter

notes = [("q3", "invented a phone number"), ("q7", "too long"), ("q9", "invented a price"),
         ("q12", "ignored the date"), ("q15", "invented a policy"), ("q21", "too long"), ("q30", "invented a date")]

def group(note):
    if "invented" in note:
        return "invented facts"
    return "too long" if "long" in note else "missed a detail"

counts = Counter(group(n) for _, n in notes)
for name, n in counts.most_common():
    print(f"{name:16} {n}  {'#' * n}")
```

```text
invented facts   4  ####
too long         2  ##
missed a detail  1  #
```

Here invented facts are more than half of the failures. A general "quality score from 1 to 10" would never have told you that. Measure the failures you really have.

## Step 2: build the test set

Each case has an input and something to check: a reference answer, or facts that must appear, or a rule. Take cases from real use and include:

- typical questions, in about the proportion you see them
- difficult and rare ones
- questions that should be **refused** or answered with "I don't know"
- **every bug you have fixed**, so that it cannot come back

Begin with 30 to 50. Keep a part that you never look at while improving the prompt, the **holdout**. If you tune for the same questions again and again, you will do well on those questions and learn nothing about new ones.

## Step 3: choose the cheapest check that works

| Check | Example | Use it when |
| --- | --- | --- |
| Code | JSON is valid, number is right, under 80 words | Always the first choice: free, fast, certain |
| Compare with a reference | Label equals the expected label | Classification, extraction |
| A model as judge | "Is every claim supported by the source?" | Meaning, tone, faithfulness |
| People | An expert marks 50 answers | To check the judge, and for high stakes |

```python
import re

def check(answer, case):
    fails = []
    for fact in case.get("must", []):
        if fact.lower() not in answer.lower():
            fails.append(f"missing {fact!r}")
    for bad in case.get("must_not", []):
        if bad.lower() in answer.lower():
            fails.append(f"contains {bad!r}")
    if len(answer.split()) > case.get("max_words", 10_000):
        fails.append("too long")
    allowed = set(re.findall(r"\d+", case["source"]))
    invented = set(re.findall(r"\d+", answer)) - allowed
    if invented:
        fails.append(f"numbers not in the source: {sorted(invented)}")
    return fails

case = {"source": "Refunds take 5 days. Gift cards are excluded.",
        "must": ["5 days"], "must_not": ["guarantee"], "max_words": 20}
for a in ("Refunds take 5 days.", "We guarantee a refund in 3 days."):
    print(a, "->", check(a, case) or "pass")
```

```text
Refunds take 5 days. -> pass
We guarantee a refund in 3 days. -> ["missing '5 days'", "contains 'guarantee'", "numbers not in the source: ['3']"]
```

The check for invented numbers is only two lines and catches one of the worst kinds of error. Always ask what code can verify before you pay a model to do it.

## Step 4: a model as judge

For meaning, use an **LLM judge**. It works when the task is narrow and the instructions are clear:

- **One question per judge.** "Is every claim supported by the source?" is good. "Is this answer good?" is not.
- **Pass or fail** beats a scale of 1 to 10. Nobody, human or model, can say what separates a 6 from a 7.
- **Explain first, verdict last**, so that the verdict follows from the evidence.
- **Include examples** of a pass, a fail and a borderline case.

```python
# env: api
from typing import Literal
import anthropic
from pydantic import BaseModel

class Judgement(BaseModel):
    unsupported_claims: list[str]                         # evidence first
    verdict: Literal["pass", "fail"]                      # then the decision

JUDGE = """Check whether the answer is supported by the source.

A claim is supported if the source says it or it follows directly. General politeness is not a claim.
List every unsupported claim. The verdict is fail if there is at least one.

Example: source "Refunds take 5 days", answer "Refunds take 5 days, or 2 with a card" -> fail,
because the source says nothing about cards.

<source>{source}</source>
<answer>{answer}</answer>"""

client = anthropic.Anthropic()

def judge(source, answer):
    r = client.messages.parse(model="claude-sonnet-5-6", max_tokens=1500, output_format=Judgement,
                              messages=[{"role": "user", "content": JUDGE.format(source=source, answer=answer)}])
    return r.parsed_output

print(judge("Refunds take 5 days.", "Refunds take 5 days.").verdict)
```

Judges have known biases. They tend to prefer longer answers, the first of two answers, and text in their own style. When you compare two answers, ask twice with the order swapped and count a win only if both agree.

## Step 5: check the judge

A judge you have not tested is just another unproven model. Have a person label 50 to 100 answers, then compare. Do not look only at the overall agreement:

```python
def compare(human, judge):
    pairs = list(zip(human, judge))
    caught = sum(h == j == "fail" for h, j in pairs)
    agree = sum(h == j for h, j in pairs) / len(pairs)
    p = sum(h == "fail" for h in human) / len(human)
    q = sum(j == "fail" for j in judge) / len(judge)
    chance = p * q + (1 - p) * (1 - q)                    # agreement expected by luck
    return {"agreement": round(agree, 2),
            "failures caught": f"{caught} of {human.count('fail')}",
            "kappa": round((agree - chance) / (1 - chance), 2) if chance < 1 else 1.0}

human = ["pass"] * 90 + ["fail"] * 10
lazy = ["pass"] * 100
better = ["pass"] * 85 + ["fail"] * 5 + ["fail"] * 8 + ["pass"] * 2
print("always says pass:", compare(human, lazy))
print("a real judge    :", compare(human, better))
```

```text
always says pass: {'agreement': 0.9, 'failures caught': '0 of 10', 'kappa': 0.0}
a real judge    : {'agreement': 0.93, 'failures caught': '8 of 10', 'kappa': 0.66}
```

The lazy judge agrees 90% of the time and catches **nothing**. **Cohen's kappa** corrects for luck: 0 means no better than chance and 1 is perfect. If the judge disagrees with your expert, read those cases. Often the instructions were unclear, and sometimes two people would disagree as well.

## Step 6: is the difference real?

Version A passes 80% and B passes 86% on 50 questions. Is B better? Perhaps. That is three questions. **Bootstrap** the difference: draw the same questions again many times at random and see how much it moves.

```python
import random

def bootstrap(a, b, rounds=1000, seed=0):
    rng = random.Random(seed)
    n = len(a)
    diffs = sorted(sum(b[i] - a[i] for i in rng.choices(range(n), k=n)) / n for _ in range(rounds))
    return diffs[int(rounds * 0.025)], diffs[int(rounds * 0.975)]

def results(n):                                           # B fixes 14% and breaks 8%
    fixed, broken = round(n * 0.14), round(n * 0.08)
    both = round(n * 0.72)
    a = [0] * fixed + [1] * broken + [1] * both
    b = [1] * fixed + [0] * broken + [1] * both
    pad = n - len(a)
    return a + [0] * pad, b + [0] * pad

for n in (50, 500):
    a, b = results(n)
    low, high = bootstrap(a, b)
    print(f"{n:4} questions: {sum(a) / n:.0%} -> {sum(b) / n:.0%}, difference between {low:+.0%} and {high:+.0%}")
```

```text
  50 questions: 80% -> 86%, difference between -6% and +18%
 500 questions: 80% -> 86%, difference between +2% and +10%
```

With 50 questions the range includes zero, so B may even be worse. With 500 the improvement is clear. If you cannot collect more questions, at least read the cases that changed. The four that B broke tell you more than the average does.

## Testing agents

An agent can reach the right answer in a bad way, so look at two levels:

- **Outcome**: is the final state right? Check the database, not the message. "Your refund is done" proves nothing.
- **Path**: were the tools reasonable, with no forbidden action, and not too many steps? Do not demand one exact order, since several paths can be fine.

Run each case several times. An agent that succeeds 80% of the time fails at least once in three runs about half the time (1 − 0.8³ ≈ 49%). A customer who uses it every day will notice.

The lesson [Testing agents and releasing a new version](#py-agent-testing) builds such a test step by step, with a test world, shadow mode and a way back.

## Offline and online

**Offline** evaluation runs your test set before a release. Put it into CI, so that a pull request that lowers the score cannot be merged unnoticed. **Online** evaluation watches real traffic: thumbs up and down, how often people repeat a question, how often they ask for a person, and a judge on a sample of 1–5%. Users rarely press the buttons, so behaviour tells you more than votes. Send interesting failures back into the test set. That loop is what improves a product over time.

## A real use: changing the model

A new, cheaper model appears. The team runs 200 cases on both. The pass rate falls from 91% to 89%, which is within the noise. They do not stop at the average. Split by category, "refund disputes" fell from 90% to 70% while the rest improved. They send only that category to the old model and release to 5% of users for a week. Costs fall by half and complaints stay the same. The average would have hidden the one problem that mattered. (The numbers are an example.)

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Generic scores such as "helpfulness 7/10" | Measure your own failures, pass or fail |
| A judge that nobody has checked | Compare with human labels |
| Only easy or invented questions | Use real ones, with refusals and old bugs |
| Tuning on the whole test set | Keep a holdout |
| Reporting one average | Split by category and give a range |

## Exercises

1. Write checks in code for a bot that must answer in Hindi, in fewer than 60 words, with a link to the help page.
2. A judge agrees with people 95% of the time, and 95% of the answers are good. Is it a good judge?
3. An agent succeeds in 90% of runs. What is the chance that five runs in a row all succeed?

<details><summary>Solution to exercise 1</summary>

```python
import re

def check(answer):
    letters = re.findall(r"[^\W\d_]", re.sub(r"https?://\S+", "", answer))
    hindi = sum("\u0900" <= c <= "\u097f" for c in letters)
    return {"hindi": bool(letters) and hindi / len(letters) > 0.8,
            "short": len(answer.split()) < 60,
            "link": "https://example.com/help" in answer}

print(check("रिफंड पाँच दिन में आता है। https://example.com/help"))
```

Remove the link before you count letters, or its Latin letters spoil the ratio.
</details>

<details><summary>Solution to exercise 2</summary>

You cannot tell. A judge that always says "good" would also reach 95%. Look at how many of the bad answers it catches, and at kappa.
</details>

<details><summary>Solution to exercise 3</summary>

0.9⁵ ≈ 0.59, so about 59%. Reliability over repeated use is much lower than the rate for one run suggests.
</details>

```questions
[B] Why is testing LLM applications different from testing normal software?
Outputs vary, many wordings can be right, and wrong answers can look convincing. So you score properties over a set of cases instead of comparing one exact value.
[B] What is a golden or evaluation dataset?
A set of inputs with expected answers, facts or rules, chosen to represent real use including hard cases and refusals. You run every new version against it.
[B] What is an LLM judge?
A model that scores another model's output against written criteria. It suits meaning and tone, where code cannot decide, and must be checked against human labels.
[I] How do you make an LLM judge reliable?
Ask one narrow question, use pass or fail, ask for evidence before the verdict, include borderline examples, and measure agreement with experts, especially the share of real failures it catches. In comparisons, swap the order.
[I] Why can high agreement be misleading?
If most answers are good, a judge that always says "pass" agrees most of the time and catches nothing. Look at recall on failures and at Cohen's kappa.
[I] How do you evaluate an agent?
Check the final state, such as the record in the database, and then the path: allowed tools, correct arguments, number of steps and cost. Run each case several times, because results vary.
[A] Version B scores 3 points higher on 100 cases. Do you ship it?
Not on that alone. Estimate the uncertainty with a paired bootstrap or McNemar's test, inspect the cases that changed, split by category, and check cost, latency and safety. If it is unclear, add cases or run a small online test with a rollback plan.
[A] How do you stop an evaluation set from going stale?
Add new failures from production regularly, compare its topic mix with real traffic, keep a holdout, retire cases that every version passes, and version the set so that scores stay comparable. Check reference answers again when policies change.
```

```quiz
[
  {"q": "What should you do first?", "options": ["Buy an evaluation tool", "Read real outputs and group the failures", "Write a judge prompt"], "answer": 1, "why": "Only then do you know what to measure."},
  {"q": "A judge always says \"pass\" and 90% of answers are good. Its agreement is 90%. How many failures does it catch?", "options": ["90%", "10%", "None"], "answer": 2, "why": "Agreement hides it, and kappa would be 0."},
  {"q": "Which check comes first when several would work?", "options": ["Code", "A model as judge", "A person"], "answer": 0, "why": "Code is free, fast and certain."}
]
```
