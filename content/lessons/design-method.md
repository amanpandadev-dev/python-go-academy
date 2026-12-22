"Design a support assistant for ten million customers." You have 45 minutes, a whiteboard, and no perfect answer exists. System design interviews test how you think when a task is large and unclear. That is also the daily work of a senior engineer. This lesson gives you a method of six steps that works for every such question, and the arithmetic that makes your answer credible.

## The problem it solves

Most candidates start drawing boxes after ten seconds: "Here is the vector database..." Fifteen minutes later they notice that the data changes every minute, or that answers must be ready in 200 milliseconds, and the drawing no longer fits. They knew all the parts. What was missing was the order.

**An analogy.** An architect does not start with the roof. She first asks: who will live here, how many people, what is the budget, is there water on the land? Only then does she draw. And she draws the whole house roughly before she thinks about door handles.

## The six steps

| Step | Minutes | What you do |
| --- | --- | --- |
| 1. Clarify | 5 | Who uses it, what is a good result, what is out of scope |
| 2. Estimate | 5 | Requests, data, cost, time limits |
| 3. Sketch | 5 | The simple version, from request to answer |
| 4. Go deep | 15 | Two or three difficult parts |
| 5. Break it | 10 | What fails, how do you notice, what then |
| 6. Measure | 5 | How do you know it is good, how does it improve |

Say the plan aloud at the beginning: "I would first ask a few questions, then estimate, then sketch." The interviewer relaxes, because somebody is steering.

## Step 1: questions that change the design

Do not ask everything. Ask what leads to a *different* system:

- **What happens if an answer is wrong?** A wrong film tip is harmless. A wrong medicine dose is not. This decides if a human must check.
- **How fast must it be?** Under 100 ms means prepare everything in advance. Ten seconds allow several model calls.
- **How fresh must the data be?** A nightly update is easy. Seconds are expensive.
- **Who may see what?** If rights differ per person, they belong into the search itself and not into a later filter.
- **What exists today?** The current way, even a table in Excel, is what you have to beat.

Then write down two or three numbers as goals. For example: "80 % of questions solved without a person, first words after two seconds, below 2 rupees per conversation." Now you can judge every later decision.

## Step 2: estimate

You need rough numbers, not exact ones. The question is whether it is ten or ten thousand per second.

```python
def per_second(per_day, peak_factor=3):
    average = per_day / 86_400
    return average, average * peak_factor

customers = 10_000_000
conversations = customers * 0.02                 # 2 % write on a normal day
calls = conversations * 4                        # 4 questions per conversation
average, peak = per_second(calls)
print(f"{calls:,.0f} calls per day, {average:.0f} per second, {peak:.0f} at peak")

tokens_in, tokens_out = 2500, 250
price_in, price_out = 0.30, 1.20                 # per million tokens; example prices for a small model
per_call = (tokens_in * price_in + tokens_out * price_out) / 1e6
print(f"{per_call:.5f} per call, {per_call * calls:,.0f} per day, {per_call * calls * 30:,.0f} per month")

seconds_per_answer = 4
print(f"{peak * seconds_per_answer:.0f} answers are being written at the same time")
```

```text
800,000 calls per day, 9 per second, 28 at peak
0.00105 per call, 840 per day, 25,200 per month
111 answers are being written at the same time
```

The last line uses a small law with a big effect, **Little's law**: *things in progress = arrivals per second × time each one takes*. If 28 calls arrive per second and each takes 4 seconds, about 110 are open at the same time. That tells you how many connections, how much memory and which rate limit you need.

Some numbers are worth knowing by heart:

| What | Order of magnitude |
| --- | --- |
| Reading from memory or Redis in the same data centre | 1 ms |
| Query with an index in a database | 1 to 10 ms |
| Vector search in a few million items | 10 to 50 ms |
| Reranking 50 texts | 50 to 300 ms |
| First words of a language model | 300 to 1,500 ms |
| One day | 86,400 seconds, so 100,000 per day is about 1 per second |

## Step 3: the simple version first

Draw the path of *one* request with as few boxes as possible, and say what each box does. Then ask yourself: would this work for a hundred users? Good. You now have something that works, and everything after this is improvement.

```tree
user -> API -> check rights -> search -> model -> check answer -> user
                                  |                    |
                              documents            log and feedback
```

Also draw the second path, which many forget: how do the documents get *in*? Loading, cutting, embedding and updating is often half of the work.

## Step 4: go deep, with alternatives

Now choose the parts that are really hard in *this* task. For each one, name two options, one advantage and one disadvantage, and decide. This is the sentence pattern that interviewers want to hear:

> "For X, I see A and B. A is simpler, B scales better. With our 30 calls per second, A is enough, so I take A, and I would change to B when we reach about 500."

It shows that you know both, that you use your numbers, and that you do not build for a future that may never come.

A useful picture for AI systems is the **latency budget**. Give each part a share of the allowed time and see if it fits:

```python
budget_ms = 2000
steps = {"network and login": 80, "rewrite the question": 350, "search": 60, "rerank": 200, "first words of the model": 900}
total = 0
for name, ms in steps.items():
    total += ms
    print(f"{name:<26}{ms:>5} ms   {'#' * (ms // 50)}")
print(f"{'total':<26}{total:>5} ms   {budget_ms - total} ms left")
```

```text
network and login            80 ms   #
rewrite the question        350 ms   #######
search                       60 ms   #
rerank                      200 ms   ####
first words of the model    900 ms   ##################
total                      1590 ms   410 ms left
```

If it does not fit, you have four tools: do things at the same time, do them in advance, cache them, or leave them out. Rewriting the question, for example, is only needed from the second message on.

## Step 5: break your own design

Do not wait until the interviewer finds the hole. Walk along your drawing and ask at each arrow: *what if this is slow, wrong or gone?*

| What fails | How you notice | What the user gets |
| --- | --- | --- |
| Model provider is down | Error rate | A second provider, or a good search result without a written answer |
| Search finds nothing | Low score | "I do not know", and a way to a person |
| One customer sends 1,000 calls | Counter per user | A friendly limit for this user only |
| Somebody hides orders in a document | Checks, tests | The model has no dangerous rights in the first place |
| Costs explode | Budget per day | A smaller model, shorter answers, an alarm |

A system that gets *worse slowly* is better than one that falls over. This is called **graceful degradation**: fewer features, but still help.

## Step 6: measure and improve

End with the loop that makes the system better each week: a test set, a small release to 5 % of users, live measures, bad cases become new tests. And say what you would *not* build in the first version. That one sentence sounds more senior than three additional boxes.

## An example in fast forward

*"Design automatic tagging for incoming support mails."*

1. **Clarify.** 50,000 mails per day, 40 tags, a wrong tag costs a colleague one minute. Result needed within a minute, not a second.
2. **Estimate.** Less than one mail per second on average, perhaps two at peak. 500 tokens each: 25 million tokens per day, some dollars with a small model.
3. **Sketch.** Mail → queue → worker → model with fixed output format → database.
4. **Deep.** A small language model or a classic classifier? We have 200,000 mails that people tagged by hand, so a classifier is cheap and fast. I start with the language model, because it is live in two days, and compare the classifier later with the collected data.
5. **Break.** The provider is down: mails wait in the queue, nothing is lost. The model is unsure: the mail goes to a person without a tag.
6. **Measure.** The share of tags that people correct. Corrections are new training data.

This took two minutes. You would now ask: "Which part would you like to see in more detail?"

## In the interview: how it sounds

**Interviewer:** "Why don't you use Kafka here?"

**You:** "At two mails per second, a table in our database or a managed queue is enough, and the team already knows how to run it. I would choose Kafka if several systems had to read the same stream independently, or if we had to replay weeks of messages. I do not see either in this task. Did I miss something?"

Calm, with a number, and open for correction. Changing your mind for a good reason is a plus and not a defeat.

## Common mistakes

| Mistake | What to do instead |
| --- | --- |
| Drawing at once | Five minutes of questions |
| Naming products instead of reasons | First the need, then the kind of tool, then an example |
| Building for a billion users | Use the numbers from step 2 |
| Forgetting how data gets in | Always draw the second path |
| Silence while thinking | Think aloud: "I am comparing two options..." |

## Exercises

1. A service gets 5 million requests per day, each takes 200 ms, the peak is 4 times the average. How many are in progress at peak?
2. Name three questions you would ask for "design a system that finds fake product reviews".
3. The latency budget is 1,000 ms. Which parts of the example above would you change?

<details><summary>Solution to exercise 1</summary>

```python
average = 5_000_000 / 86_400
print(round(average), "per second,", round(average * 4), "at peak,", round(average * 4 * 0.2), "in progress")
```

So a few servers with some dozen workers are enough. The big number in the question sounded frightening and is not.
</details>

<details><summary>Solution to exercise 2</summary>

What happens with a detected review: deleted, hidden or checked by a person? This decides whether a false alarm is terrible. Must it be decided before publishing, or is an hour later fine? Which examples do we have, and who decided that they were fake? A good fourth one: how do the cheaters react when we start? They will adapt, so the system must be updated often.
</details>

<details><summary>Solution to exercise 3</summary>

Leave out rewriting for the first message of a conversation, which saves 350 ms. Rerank fewer texts or use a smaller reranker. Start the search while the login is still being checked, and throw the result away if the login fails. Use a faster model or a cached prompt start. And show something early: "I am looking at your order..." makes waiting shorter without changing the clock.
</details>

```questions
[B] What are the steps of a system design interview?
Clarify the task, estimate the size, sketch a simple version, go deep in the hard parts, discuss failures, and explain how to measure and improve.
[B] What is a latency budget?
The allowed total time divided among the steps of a request, to see early if the design can be fast enough.
[B] Why estimate the load before drawing?
Because ten and ten thousand requests per second need different systems, and simple solutions are better where they are enough.
[I] What does Little's law say?
The number of requests in progress equals arrivals per second times the time each one takes.
[I] What is graceful degradation?
When a part fails, the system offers less instead of nothing, for example search results without a written answer.
[I] How do you decide between two technologies in an interview?
Name one advantage and disadvantage each, connect them with the numbers and goals of the task, decide, and say at which point you would change.
[A] How do you design for a failing model provider?
Timeouts and limited retries with growing pauses, a circuit breaker, a second provider or smaller model tested with the same evaluation set, cached answers for frequent questions, and a clear message with a way to a person.
[A] Which parts of an AI system design are most often forgotten?
Getting data in and keeping it fresh, access rights in the search, evaluation before and after the release, cost limits per user, the feedback loop, and deletion of data on request.
```

```quiz
[
  {"q": "100 requests arrive per second and each takes 3 seconds. How many are open?", "options": ["33", "100", "300"], "answer": 2, "why": "Arrivals times duration."},
  {"q": "What do you do first?", "options": ["Draw the database", "Ask questions about users and goals", "Name a cloud provider"], "answer": 1, "why": "The answers decide which system you need."},
  {"q": "About how many requests per second are 1 million per day?", "options": ["12", "1,000", "0.1"], "answer": 0, "why": "A day has 86,400 seconds."}
]
```
