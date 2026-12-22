Now you run a complete fine-tuning: data in, training, a measured result out. The model is tiny, so it trains in seconds on any laptop. Every step is the same for a model with billions of weights. At the end you learn a second method, DPO, which trains with *better and worse* answers.

## The problem it solves

You have a JSONL file with good examples. Between that file and a better model lie several decisions that go wrong silently: which part of the text the model is judged on, when to stop, and how you prove that it got better. A training that runs without an error message can still produce a useless model.

**An analogy.** A student practises with old exams. She should be marked on her *answers*, not on how well she copies the question. She needs exams she has never seen to know if she is ready. And if she reads the same three exams a hundred times, she knows them by heart and fails the real one. These are the three big topics: loss masking, a test set, and overfitting.

## Which part is learned? Loss masking

A language model learns by predicting the next token. In a conversation, it should learn to predict the *assistant's* words and not the user's. So the labels of all other tokens are set to `-100`, a value the loss function ignores:

```python
# env: local
import torch
import torch.nn.functional as F

tokens = ["<user>", "bus", "late", "<assistant>", "delay", "<end>"]
ids = torch.tensor([3, 11, 12, 4, 7, 2])
start = tokens.index("<assistant>") + 1

labels = ids.clone()
labels[:start] = -100
print(list(zip(tokens, labels.tolist())))

scores = torch.zeros(len(ids), 20)                 # a model that knows nothing: all 20 words equal
loss = F.cross_entropy(scores[:-1], labels[1:])    # position i predicts token i + 1
print(round(loss.item(), 3), "from", int((labels[1:] != -100).sum()), "tokens")
```

```text
[('<user>', -100), ('bus', -100), ('late', -100), ('<assistant>', -100), ('delay', 7), ('<end>', 2)]
2.996 from 2 tokens
```

Look at the last token, `<end>`. It *must* be part of the labels. If the model never learns to produce the end token, it answers correctly and then keeps talking until the length limit. This is one of the most frequent faults in home-made training code.

## A complete run

The libraries do the masking for you. `trl` is the standard library for this kind of training; `SFTTrainer` means *supervised fine-tuning*, so training with examples of right answers. We let a small model sort the messages of a bus company.

```python
# env: local
# file: data.py
import random

parts = {
    "refund": ["i want my money back", "please return my payment", "refund my ticket", "give me the money"],
    "delay": ["the bus came late", "we waited two hours", "it left after midnight", "no bus arrived on time"],
    "other": ["do you sell passes", "can i bring a dog", "where is the office", "is there wifi"],
}
starts = ["hello", "hi", "good morning", "sorry", "please help"]
ends = ["today", "thanks", "asap", "again", "for puri"]

rows = [(f"{s} {p} {e}", label) for label, ps in parts.items() for p in ps for s in starts for e in ends]
random.Random(0).shuffle(rows)
train, test = rows[:240], rows[240:]
```

```python
# env: local
# file: train.py
import logging, warnings
warnings.filterwarnings("ignore")
import torch
from datasets import Dataset, disable_progress_bars
from tokenizers import Tokenizer, models, pre_tokenizers, trainers
from transformers import LlamaConfig, LlamaForCausalLM, PreTrainedTokenizerFast, PrinterCallback
from trl import SFTConfig, SFTTrainer
from data import rows, test, train

disable_progress_bars()
torch.manual_seed(0)

# With a real model, the next 9 lines are just two calls of from_pretrained("model-name").
special = ["<unk>", "<pad>", "<end>", "<user>", "<assistant>"]
words = Tokenizer(models.WordLevel(unk_token="<unk>"))
words.pre_tokenizer = pre_tokenizers.WhitespaceSplit()
words.train_from_iterator([f"{q} {a}" for q, a in rows], trainers.WordLevelTrainer(special_tokens=special))
tokenizer = PreTrainedTokenizerFast(tokenizer_object=words, unk_token="<unk>", pad_token="<pad>", eos_token="<end>")
model = LlamaForCausalLM(LlamaConfig(vocab_size=len(tokenizer), hidden_size=64, intermediate_size=128,
                                     num_hidden_layers=2, num_attention_heads=4, pad_token_id=1, eos_token_id=2))

def answer(question):
    inputs = tokenizer(f"<user> {question} <assistant>", return_tensors="pt", return_token_type_ids=False)
    out = model.generate(**inputs, max_new_tokens=5, do_sample=False)
    return tokenizer.decode(out[0, inputs["input_ids"].shape[1]:], skip_special_tokens=True)

def score():
    return sum(answer(q) == a for q, a in test) / len(test)

print(f"before: {score():.0%}")
dataset = Dataset.from_list([{"prompt": f"<user> {q} <assistant>", "completion": f" {a}"} for q, a in train])
settings = SFTConfig(
    output_dir="out",
    num_train_epochs=4,                    # how often the model sees each example
    per_device_train_batch_size=16,        # examples per step
    learning_rate=3e-3,                    # large, because this model starts from zero; use 1e-4 with LoRA
    logging_steps=15, report_to="none", save_strategy="no", disable_tqdm=True, use_cpu=True, bf16=False,
)
trainer = SFTTrainer(model=model, args=settings, train_dataset=dataset, processing_class=tokenizer)
trainer.remove_callback(PrinterCallback)      # we print our own summary
trainer.train()
losses = [round(float(x["loss"]), 2) for x in trainer.state.log_history if "loss" in x]
print("loss:", losses)
print(f"after: {score():.0%}")
print(answer("hello the bus came late thanks"), "|", answer("hi is there wifi asap"))
```

```text
before: 0%
loss: [2.06, 0.38, 0.08, 0.04]
after: 100%
delay | other
```

`SFTTrainer` does several things for you. It joins prompt and completion, adds the end token, masks the prompt, pads the examples of a batch to the same length, and runs the training loop you wrote yourself in the PyTorch lesson.

Be honest about the last number. Our test sentences are built from the same building blocks as the training sentences, so the test is easy. With real messages, a perfect score would be a reason to look for a mistake, not to celebrate.

Read the code once more from the view of the data. `prompt` is what the model gets, `completion` is what it must produce. If you find yourself writing the answer into the prompt by accident, the score will be wonderful in training and terrible in use, because at that moment the answer is not there.

## The same with a real model

With a graphics card, these are the only differences: a real model name, a LoRA configuration, and the chat format, for which the library uses the template that belongs to the model.

```python
# env: docs
from datasets import load_dataset
from peft import LoraConfig
from trl import SFTConfig, SFTTrainer

data = load_dataset("json", data_files={"train": "train.jsonl", "validation": "validation.jsonl"})
trainer = SFTTrainer(
    model="Qwen/Qwen3-0.6B",
    train_dataset=data["train"],               # each line has a "messages" list
    eval_dataset=data["validation"],
    peft_config=LoraConfig(r=16, lora_alpha=32, target_modules="all-linear"),
    args=SFTConfig(
        output_dir="ticket-model",
        learning_rate=2e-4,
        num_train_epochs=2,
        per_device_train_batch_size=4,
        gradient_accumulation_steps=4,         # acts like a batch of 16 with the memory of 4
        assistant_only_loss=True,              # mask everything except the assistant's words
        eval_strategy="steps", eval_steps=50,
    ),
)
trainer.train()
trainer.save_model()                           # saves the adapter
```

No graphics card? Free notebook services give you one for some hours. Start with the smallest model and 50 examples. The goal of the first run is not quality. It is to see that the whole chain works.

## Reading the curves

| What you see | What it means | What to do |
| --- | --- | --- |
| Both losses fall | It learns | Continue |
| Training falls, validation rises | It memorises | Stop at the lowest point, or add data |
| Nothing moves | Learning rate too low, or everything is masked | Print one batch with its labels |
| The loss jumps or becomes `nan` | Learning rate too high | Divide it by 3 |
| Loss is excellent, answers are bad | Format differs between training and use | Compare the exact text that goes into the model |

The last row is worth a habit: **print one finished training example as text**, exactly as the model gets it, before you start a long run. Ten seconds of reading save hours of training.

## Proving that it is better

The loss is for you as a developer. The decision needs a comparison on the test set with the *best prompt* as the opponent. Small test sets lie, so add a range:

```python
import random

def compare(a, b, rounds=1000, seed=0):
    """a and b: 1 for a right answer, 0 for a wrong one, on the same questions."""
    rng, n, diffs = random.Random(seed), len(a), []
    for _ in range(rounds):
        pick = [rng.randrange(n) for _ in range(n)]
        diffs.append(sum(b[i] - a[i] for i in pick) / n)
    diffs.sort()
    return sum(b) / n - sum(a) / n, diffs[int(0.025 * rounds)], diffs[int(0.975 * rounds)]

rng = random.Random(1)
prompt_model = [int(rng.random() < 0.90) for _ in range(200)]
tuned_model = [1 if x else int(rng.random() < 0.5) for x in prompt_model]
tuned_model = [x if rng.random() > 0.02 else 0 for x in tuned_model]

diff, low, high = compare(prompt_model, tuned_model)
print(f"tuned model: {diff:+.1%}, plausible range {low:+.1%} to {high:+.1%}")
```

```text
tuned model: +2.0%, plausible range -1.0% to +5.5%
```

If the range contains zero, you have not shown an improvement. Collect more test questions before you replace the working system. And check what got *worse*: a model trained only on ticket sorting may have become rude or clumsy in normal conversation. This is called **forgetting**. Keep 50 general questions as a second test.

## DPO: learning from better and worse

For some tasks nobody can write *the* right answer, but everybody can say which of two is better. **DPO** (direct preference optimisation) trains with such pairs. Each example has a prompt, a `chosen` and a `rejected` answer. The training raises the probability of the chosen answer *relative* to the rejected one, compared with the model before training:

```python
import math

def dpo_loss(chosen, rejected, old_chosen, old_rejected, beta=0.1):
    """All four are log probabilities. 'old' comes from the frozen model before training."""
    margin = (chosen - old_chosen) - (rejected - old_rejected)
    return math.log(1 + math.exp(-beta * margin))

print(round(dpo_loss(-20, -20, -20, -20), 3), "nothing learned yet")
print(round(dpo_loss(-15, -30, -20, -20), 3), "prefers the chosen answer")
print(round(dpo_loss(-30, -15, -20, -20), 3), "prefers the rejected answer")
```

```text
0.693 nothing learned yet
0.201 prefers the chosen answer
1.701 prefers the rejected answer
```

Why compare with the old model? It is a leash. Without it, the model could reach a perfect preference by producing nonsense that only avoids the rejected answers. `beta` is the length of the leash.

The usual order is: first SFT until the format and the task work, then DPO with a few hundred to a few thousand pairs for tone and quality. You get pairs from users who press thumbs up or down, or from experts who compare two answers.

## In the interview: how it sounds

**Interviewer:** "Your fine-tuned model is worse than the prompt. What now?"

**You:** "First I check the chain: the same template in training and use, the end token in the labels, and one printed training example. Then I look at 30 wrong answers and sort them. If they come from contradictions in the data, I fix the data. If the model memorised, I train fewer epochs. If it is still worse, I keep the prompt. The comparison was there to answer exactly that question."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| The model does not stop talking | The end token is missing in the labels |
| Judging by the training loss | Validation loss for stopping, test set for the decision |
| Tuning settings on the test set | Use the validation set, look at the test set once |
| Ten settings changed at once | One change per run, and log every run |
| No second test for general abilities | Keep 50 general questions |

A last piece of advice that is not technical: keep a small table with one row per training run. Write down the data version, the settings, both losses, the test score, and one sentence about what you learned. After ten runs nobody remembers what "the good one from Tuesday" was. The MLflow lesson in the next part does this for you.

## Exercises

1. In the masking example, what is the loss if the model gives the right answer token and the end token a very high score?
2. Train the small model with only 24 examples instead of 240. Write down which score you expect before you run it. Then explain the result.
3. Write a function that turns a list of ratings `(prompt, answer, "up" or "down")` into DPO pairs.

<details><summary>Solution to exercise 1</summary>

```python
# env: local
import torch
import torch.nn.functional as F

ids = torch.tensor([3, 11, 12, 4, 7, 2])
labels = ids.clone(); labels[:4] = -100
scores = torch.zeros(6, 20)
scores[3, 7] = 10; scores[4, 2] = 10          # after <assistant> comes 7, after 7 comes <end>
print(round(F.cross_entropy(scores[:-1], labels[1:]).item(), 4))
```

Close to zero. What the model predicts inside the question does not matter at all.
</details>

<details><summary>Solution to exercise 2</summary>

Change one line in `data.py` to `train, test = rows[:24], rows[240:]`. Most people expect a disaster. In our run, the score was still 93 %.

The reason is the data and not the model. All 300 messages are built from only 12 key sentences, so 24 random messages already contain nearly all of them. The other 216 examples added almost nothing new. This is the difference between *many* examples and *varied* examples, and it is just as true for real data: 5,000 messages that say the same five things teach as much as 50.

It also shows how kind this test is. A customer who writes "kindly reverse the transaction" uses words that the model has never seen, and no score in this lesson tells you what happens then.
</details>

<details><summary>Solution to exercise 3</summary>

```python
from collections import defaultdict

def to_pairs(ratings):
    groups = defaultdict(lambda: {"up": [], "down": []})
    for prompt, answer, vote in ratings:
        groups[prompt][vote].append(answer)
    return [{"prompt": p, "chosen": good, "rejected": bad}
            for p, g in groups.items() for good in g["up"] for bad in g["down"]]

print(to_pairs([("Refund?", "Sure, within 5 days.", "up"), ("Refund?", "No.", "down"), ("Wifi?", "Yes.", "up")]))
```

A prompt with only good or only bad answers gives no pair. "Wifi?" is dropped here.
</details>

```questions
[B] What is supervised fine-tuning (SFT)?
Training a model with prompts and the right answers, so that it learns to produce such answers.
[B] What are epochs and batch size?
An epoch is one pass over all training examples. The batch size is how many examples are processed before the weights are changed once.
[B] What is overfitting in fine-tuning?
The model learns the training examples by heart. Training loss keeps falling while validation loss rises and answers to new inputs get worse.
[I] Why are the prompt tokens masked in the loss?
The model should learn to answer and not to repeat questions. Labels of -100 are ignored by the loss function.
[I] What does gradient accumulation do?
It adds the gradients of several small batches before changing the weights. This has the effect of a large batch with the memory of a small one.
[I] What is DPO and what data does it need?
Direct preference optimisation. It needs a prompt with a better and a worse answer, and raises the probability of the better one relative to the worse one, held close to the original model.
[A] How do you decide if a fine-tuned model goes live?
Compare it with the best prompt on an untouched test set with a confidence range, check cost and speed, run a second set for general abilities and safety, then give it to a small share of real traffic and watch the same measures.
[A] A model answers correctly but never stops. What is the cause and how do you confirm it?
The end-of-turn token was masked or missing in training. Print the labels of one batch: the last trained token must be the end token of the chat template. Also check that generation stops at the same token.
```

```quiz
[
  {"q": "What does the label -100 mean?", "options": ["A very bad answer", "This token is ignored by the loss", "End of text"], "answer": 1, "why": "Prompt and padding tokens get it."},
  {"q": "Validation loss rises while training loss falls. What is happening?", "options": ["Overfitting", "The learning rate is zero", "Everything is fine"], "answer": 0, "why": "The model starts to memorise."},
  {"q": "What does a DPO example contain?", "options": ["One perfect answer", "A chosen and a rejected answer", "Only a score"], "answer": 1, "why": "It learns from the comparison."}
]
```
