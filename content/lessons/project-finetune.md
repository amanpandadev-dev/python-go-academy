The fourth project answers a question that companies really pay for: *can a small, cheap model do this one job as well as a large, expensive one?* You will compare three ways honestly, with quality, speed and price in one table. Whatever the result is, the table is the project.

## What you build

**"Ticket router"**: incoming messages are sorted to the right team. You compare:

1. a **classic classifier** with word counts, which costs almost nothing,
2. a **large model with a prompt**, which needs no training,
3. a **small fine-tuned model** that you run yourself.

**What it shows to an employer:** you do not love a technology, you choose one. You can prepare data, fine-tune with LoRA, evaluate, and explain a decision with money in it.

```tree
router/
  data/            train.jsonl, validation.jsonl, test.jsonl
  prepare.py       clean, check, split
  baseline.py      the classic classifier
  tune.py          LoRA training, runs on a rented or free GPU
  compare.py       one table for all
  MODEL_CARD.md    what the model can and cannot do
```

## How to work on it

Do the steps in this order, even if you came for the fine-tuning. The baseline takes half an hour and gives you the number to beat. The evaluation must exist before the first training, because otherwise you cannot tell whether a change helped. Many people do it the other way round: they train for a week and then look for a way to show that it was worth it.

Choose a task with *your own* data if you can: your mails, the questions in a forum of your hobby, messages of a club. A few hundred honest examples are enough.

## Step 1: prepare the data

```python
# env: local
# file: prepare.py
import hashlib, json, random
from pathlib import Path

TEAMS = {
    "refund": ["i want my money back", "please refund ticket {n}", "you charged me twice", "cancel booking {n} and return the money", "why is my refund not here yet"],
    "delay": ["bus {n} is late again", "we have been waiting for two hours", "when will the bus arrive", "nobody tells us why it is late", "missed my train because of you"],
    "app": ["the app crashes when i pay", "cannot log in since the update", "the map does not load", "error {n} after the update", "my password does not work"],
    "praise": ["great driver on route {n}", "thank you, very comfortable trip", "best bus company", "the crew was so friendly", "loved the new seats"],
}
OPEN = ["hello,", "hi", "good morning", "", "urgent!", "dear team,", "listen,"]
CLOSE = ["thanks", "", "please answer", "regards, a customer", "!!!", "waiting for a reply"]

def example(rng):
    team = rng.choice(list(TEAMS))
    middle = rng.choice(TEAMS[team]).format(n=rng.randint(10, 99))
    text = " ".join(f"{rng.choice(OPEN)} {middle} {rng.choice(CLOSE)}".split())
    if rng.random() < 0.3:                                      # a typing mistake: two letters change places
        i = rng.randrange(len(text) - 1)
        text = text[:i] + text[i + 1] + text[i] + text[i + 2:]
    return {"text": text, "team": team}

def split_of(text):
    n = int(hashlib.sha256(text.encode()).hexdigest(), 16) % 10
    return "test" if n < 2 else "validation" if n == 2 else "train"

def build(n=1500, seed=0):
    rng, seen, parts = random.Random(seed), set(), {"train": [], "validation": [], "test": []}
    for _ in range(n):
        row = example(rng)
        if row["text"] not in seen:                             # exact copies would cross the split
            seen.add(row["text"])
            parts[split_of(row["text"])].append(row)
    return parts

if __name__ == "__main__":
    parts = build()
    Path("data").mkdir(exist_ok=True)
    for name, rows in parts.items():
        Path(f"data/{name}.jsonl").write_text("\n".join(json.dumps(r) for r in rows))
        print(name, len(rows), rows[0])
```

```text
train 808 {'text': 'good morning the crew was so friendly !!!', 'team': 'praise'}
validation 109 {'text': 'listen, we have been waiting for two hours !!!', 'team': 'delay'}
test 220 {'text': 'hello, error 81 after the update please answer', 'team': 'app'}
```

Say openly in your README that this data is artificial, if you keep it. With real data, let a second person label 100 examples without seeing your labels, and calculate how often you agree. If two people agree in 92 % of the cases, no model can honestly reach 99 %. This number is the ceiling, and hardly any portfolio mentions it.

## Step 2: the baseline

```python
# env: local
# file: baseline.py
import time
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from prepare import build

def train_baseline(rows):
    model = make_pipeline(TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 4)), LogisticRegression(max_iter=2000))
    return model.fit([r["text"] for r in rows], [r["team"] for r in rows])

if __name__ == "__main__":
    parts = build()
    for n in (20, 60, 200, len(parts["train"])):
        model = train_baseline(parts["train"][:n])
        score = model.score([r["text"] for r in parts["test"]], [r["team"] for r in parts["test"]])
        print(f"{n:>5} examples: {score:.1%}")
    start = time.perf_counter()
    model.predict([r["text"] for r in parts["test"]])
    print("under 1 ms per message:", (time.perf_counter() - start) / len(parts["test"]) < 0.001)
```

```text
   20 examples: 43.2%
   60 examples: 94.5%
  200 examples: 100.0%
  808 examples: 100.0%
under 1 ms per message: True
```

Look at this before you rent a graphics card. A method from the last century, trained in a second, solves the artificial task completely, and 60 examples were nearly enough. **If that happens with your real data as well, you are finished**, and your README tells a great story: "I planned to fine-tune a model and proved that it was not needed."

To make the comparison interesting, the task must be hard for word counts: irony ("great, two hours late, bravo"), several languages in one message, or a decision that needs the whole text. Add 50 such examples to the test set as an own group.

## Step 3: a fair comparison

All ways get the same interface: a function from text to team. The table then treats them equally, and gives a range, not only a number:

```python
# env: local
# file: compare.py
import random, time
from baseline import train_baseline
from prepare import build

HARD = [("great, two hours late, bravo", "delay"), ("wow what a wonderful app, it only crashes daily", "app"),
        ("the driver was lovely but where is my money", "refund"), ("thank you for charging me two times", "refund"),
        ("love how the map never loads", "app"), ("late again, my best friends at the bus company", "delay")]

def measure(name, predict, tests, price_per_1000, rounds=2000):
    start = time.perf_counter()
    right = [int(predict(text) == team) for text, team in tests]
    ms = (time.perf_counter() - start) / len(tests) * 1000
    rng = random.Random(0)
    means = sorted(sum(rng.choices(right, k=len(right))) / len(right) for _ in range(rounds))
    low, high = means[int(0.025 * rounds)], means[int(0.975 * rounds)]
    return {"name": name, "score": sum(right) / len(right), "low": low, "high": high, "price": price_per_1000, "slow": ms > 50}

def show(rows):
    print(f"{'method':<22}{'right':>7}  {'plausible':<13}{'price per 1,000':>16}")
    for r in rows:
        print(f"{r['name']:<22}{r['score']:>7.0%}  {r['low']:.0%} to {r['high']:.0%}{r['price']:>17.2f}")

if __name__ == "__main__":
    parts = build()
    classic = train_baseline(parts["train"])
    predict = lambda text: classic.predict([text])[0]
    normal = [(r["text"], r["team"]) for r in parts["test"]]
    show([measure("classic, normal", predict, normal, 0.00), measure("classic, hard", predict, HARD, 0.00)])
```

```text
method                  right  plausible     price per 1,000
classic, normal          100%  100% to 100%             0.00
classic, hard             67%  33% to 100%             0.00
```

There it is: perfect on normal messages, and poor on the hard ones. Word counts see "wonderful" and think of praise. *Here* a language model can show what it is worth. Also look at the second range. With only six hard examples, it is so wide that the score means little. That is why you need at least 50.

Now add your two other ways as functions. The large model with a prompt:

```python
# env: docs
import anthropic

client = anthropic.Anthropic()
PROMPT = "Sort this message of a bus customer to one team: refund, delay, app or praise. Watch out for irony. Answer with one word.\n\nMessage: "

def large_model(text):
    reply = client.messages.create(model="claude-haiku-4-5", max_tokens=5, messages=[{"role": "user", "content": PROMPT + text}])
    return reply.content[0].text.strip().lower()
```

Two rules keep the comparison honest. First, give every way the same effort. If you improve your own model for a week and write the prompt for the large one in two minutes, you have measured your diligence and not the models. Second, improve prompts and settings on the *validation* messages only. The test messages are opened once, at the end, for all ways together.

Save every answer of every way in a file, with the message, the expected team and the given team. You will read these files again and again: where do all three fail? Those messages are often unclear for people as well. Where does only one fail? That tells you what this way cannot do.

## Step 4: the fine-tuning

This part needs a graphics card, for example in a free notebook. It is the code from the fine-tuning lessons, now with your files:

```python
# env: docs
# file: tune.py
import json
from datasets import Dataset
from peft import LoraConfig
from trl import SFTConfig, SFTTrainer

SYSTEM = "Sort the message to one team: refund, delay, app or praise. Answer with one word."

def load(name):
    rows = [json.loads(line) for line in open(f"data/{name}.jsonl")]
    return Dataset.from_list([{"messages": [
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": r["text"]},
        {"role": "assistant", "content": r["team"]}]} for r in rows])

trainer = SFTTrainer(
    model="Qwen/Qwen3-0.6B",
    train_dataset=load("train"), eval_dataset=load("validation"),
    peft_config=LoraConfig(r=16, lora_alpha=32, target_modules="all-linear"),
    args=SFTConfig(output_dir="router-lora", num_train_epochs=2, learning_rate=2e-4, per_device_train_batch_size=16,
                   assistant_only_loss=True, eval_strategy="epoch", report_to="none"),
)
trainer.train()
trainer.save_model()
```

Put hard examples into the *training* data as well, otherwise the model never learns irony. Write new ones for that. Never move examples from the test set into the training.

Then serve it with vLLM, write a third function, and fill the table. Train twice with different seeds. If the two results differ by three points, a difference of two points to another method means nothing.

## Step 5: decide, with money

The best score does not win automatically. Calculate the cost of the *mistakes* as well:

```python
def yearly(messages_per_day, wrong, minutes_per_mistake, wage_per_hour, price_per_1000, fixed=0):
    n = messages_per_day * 365
    return n * wrong * minutes_per_mistake / 60 * wage_per_hour + n / 1000 * price_per_1000 + fixed

for name, wrong, price, fixed in (("classic", 0.10, 0.0, 0), ("large model", 0.03, 0.40, 0), ("own small model", 0.04, 0.0, 6000)):
    print(f"{name:<16}{yearly(3000, wrong, 3, 12, price, fixed):>9,.0f} per year")
```

```text
classic            65,700 per year
large model        20,148 per year
own small model    32,280 per year
```

The error rates are assumptions to show the method; use your measured ones. In this example, the large model with a prompt wins, although each call costs money. The free classifier is the most expensive way of all, since every wrong message costs a colleague three minutes.

Would the own small model win with more messages? Most people say yes at once, because its price is fixed. Guess, and then do exercise 1. The result surprises almost everybody, and it shows why you should calculate such sentences before you say them in a meeting.

Money is not the only reason. The own model can still be right if the messages must not leave the company, if answers are needed in a few milliseconds, or if the service must work without the internet. Then write exactly that into the README: "It costs more, and we choose it because of the data protection rules." A reason that is spoken aloud is always better than a calculation bent until it fits.

## Step 6: the model card

A model without a description is dangerous for the next person. One page is enough:

- **Purpose**: sorts messages of bus customers in English to four teams.
- **Not for**: other languages, medical or legal decisions, messages longer than 500 characters.
- **Data**: source, number, time span, who labelled, how often two people agreed.
- **Results**: the table, also for the hard group and for short and long messages.
- **Known weaknesses**: three real examples that go wrong.
- **Version**: base model, adapter, date, licence.

## Talking about it in an interview

- **"Why did you fine-tune?"** Or even better: "Why did you *not*?" Both answers come from your table.
- **"How did you make sure the comparison is fair?"** "The same test set, no example in two parts, a range for each number, and the prompt was improved only on the validation set."
- **"What surprised you?"** Have a real example ready. "Thank you for charging me two times" is a good one.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Only the fine-tuned model is measured | Always three ways in one table |
| The prompt for the large model is careless | Give it an honest chance: rules, examples |
| Hard cases only in the test | New hard examples for training too |
| Choosing the model with the test set | Choose with validation, report the test once |

## Exercises

1. Find the number of messages per day at which the own small model becomes cheaper than the large one, with the numbers above.
2. Why must hard examples be reported as a separate group?
3. Your fine-tuned model reaches 97 %, the large one 96 %, with 200 test messages. What do you write?

<details><summary>Solution to exercise 1</summary>

```python
def yearly(per_day, wrong, price, fixed):
    n = per_day * 365
    return n * wrong * 3 / 60 * 12 + n / 1000 * price + fixed

per_day = next((d for d in range(100, 2_000_000, 100) if yearly(d, 0.04, 0, 6000) < yearly(d, 0.03, 0.40, 0)), None)
print(per_day)
```

`None`: never. One percent more mistakes costs 6 per 1,000 messages, but the calls that you save cost only 0.40. The mistakes are far more expensive than the model. Only a better score would help the small model, not more messages. Check such statements before you write "with more traffic it pays off".
</details>

<details><summary>Solution to exercise 2</summary>

They are few, so they disappear in the average. A model could fail on every ironic message and still show 98 %. If these customers are the angry ones, exactly this group matters.
</details>

<details><summary>Solution to exercise 3</summary>

"Both are equally good in our test." One percent of 200 messages is two messages. The ranges overlap almost completely. Then decide by price, speed, privacy and the effort of running it.
</details>

```questions
[B] What is a baseline and why do you need one?
A simple solution that any better one must beat. It shows if the effort is worth it.
[B] What belongs in a model card?
Purpose, limits, data, results also for groups, known weaknesses, version and licence.
[I] How do you find the best possible score for a labelling task?
Let two people label the same examples independently. Their agreement shows how clear the task is and limits what a model can honestly reach.
[I] Why compare costs of mistakes and not only the price per call?
A wrong result often costs more time than thousands of calls. The cheapest model can be the most expensive solution.
[A] When does a fine-tuned small model beat a large model with a prompt?
With a narrow stable task, good data, high volume, strict limits for time or privacy, and equal quality on the hard cases. Otherwise the flexibility and lower effort of the large model usually win.
```

```quiz
[
  {"q": "The classic classifier reaches 99 % on your real data. What do you do?", "options": ["Fine-tune anyway", "Use it and explain why", "Delete the test set"], "answer": 1, "why": "It is fast, cheap and good enough."},
  {"q": "Six hard examples, five right. How sure is that score?", "options": ["Very sure", "Hardly at all"], "answer": 1, "why": "One more mistake changes it by 17 points."}
]
```
