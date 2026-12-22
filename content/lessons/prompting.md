A prompt is a specification written in ordinary language. Good prompting has little to do with magic phrases. It means giving a capable reader, who knows nothing about your situation, everything needed to do the job, and then testing whether it worked.

## The problem it solves

"Summarise this" sounds clear until you see the result. How long? For whom? Which details matter? The model fills every gap with a guess, and its guesses change between runs. Better instructions remove the guessing.

**An analogy.** Imagine a brilliant new colleague on their first day. They are quick and well read, but they have never seen your company, your customers or your last report. "Handle this ticket" will go badly. Explaining the goal, the audience, the rules and one good past example will go well. Write prompts for that colleague. A useful test: if a person would need to ask a question before starting, the prompt is missing the answer.

## The parts of a strong prompt

| Part | Question it answers | Example |
| --- | --- | --- |
| Role | Who is speaking? | "You are a support agent for a bus booking app" |
| Task | What should happen? | "Decide whether this ticket needs a refund" |
| Context | What must be known? | The policy, the customer's booking |
| Rules | What are the limits, and why? | "Never promise a date, because banks vary" |
| Examples | What does good look like? | Two solved tickets |
| Output | What shape? | "One word: refund, reject or human" |

You do not always need all six. A simple question needs one line. Add a part when its absence causes a real failure.

## Before and after

**Before:**

```text
Write a reply to this customer.
```

**After:**

```text
You are a support agent for GoBus, a bus booking app in India.

Write a reply to the customer message below. The reader is annoyed and is
probably on a phone, so keep it under 80 words and put the outcome first.

Rules:
- Use only facts from <policy>. If the policy does not cover the case, say a
  colleague will check, because a wrong promise costs us a refund dispute.
- Do not give a refund date. Banks take different times.

<policy>
Cancelled more than 24 hours before departure: full refund.
Cancelled less than 24 hours before departure: 50% refund.
</policy>

<message>
I cancelled 3 hours before the bus and you took half my money!!
</message>
```

Look at what changed. The audience is known, the length has a reason, the facts are supplied, and there is a plan for the uncovered case. Notice also that the rules explain **why**. A reason lets the model handle cases you did not list. "Do not give a refund date, because banks vary" also stops it saying "it should be there by Friday", which a bare rule might not.

## Separate instructions from data

Put data inside clear markers, such as XML-style tags. Two benefits follow. The model can tell your instructions from the customer's text, and your own code can build prompts from templates safely.

```python
from string import Template

REPLY = Template("""You classify support tickets for a bus booking app.

Categories: refund, delay, lost_item, other.
Reply with the category name only.

<ticket>
$ticket
</ticket>""")

def build(ticket):
    clean = ticket.replace("</ticket>", "")      # the data must not close our tag
    return REPLY.substitute(ticket=clean.strip())

print(build("  My bag is still on the bus to Cuttack  "))
```

```text
You classify support tickets for a bus booking app.

Categories: refund, delay, lost_item, other.
Reply with the category name only.

<ticket>
My bag is still on the bus to Cuttack
</ticket>
```

Tags reduce confusion. They are **not a security barrier**: text inside a tag can still influence the model. The guardrails lesson deals with that.

For long inputs, put the documents first and the question at the end. The question is then close to where the answer begins, and the stable part at the front can be cached.

## Show examples (few-shot)

When a rule is hard to state, show it. Giving a few solved examples is called **few-shot prompting**. Giving none is **zero-shot**.

```python
EXAMPLES = [
    ("The app crashed when I paid and I was charged twice", "billing"),
    ("App crashes on the home screen", "bug"),
    ("Can you add dark mode?", "feature"),
]

def few_shot(ticket):
    shots = "\n".join(f"<example>\n<ticket>{t}</ticket>\n<label>{l}</label>\n</example>"
                      for t, l in EXAMPLES)
    return ("Label the ticket as billing, bug or feature.\n"
            "If money was lost, choose billing even when a bug caused it.\n\n"
            f"{shots}\n\n<ticket>{ticket}</ticket>")

prompt = few_shot("Paid but no ticket arrived")
print(prompt)
print("\nlength:", len(prompt), "characters")
```

```text
Label the ticket as billing, bug or feature.
If money was lost, choose billing even when a bug caused it.

<example>
<ticket>The app crashed when I paid and I was charged twice</ticket>
<label>billing</label>
</example>
<example>
<ticket>App crashes on the home screen</ticket>
<label>bug</label>
</example>
<example>
<ticket>Can you add dark mode?</ticket>
<label>feature</label>
</example>

<ticket>Paid but no ticket arrived</ticket>

length: 436 characters
```

The first example does the real work. It is the **confusing** case, a crash that also cost money. Choose examples like that rather than easy ones. Keep them varied too: if every example is short, the model learns that answers must be short, even when you did not mean it.

## Let it think

Hard problems improve when the model works through steps first. This is **chain of thought**. Many current models do it on their own and expose a setting for how much. With those, describe the goal and what counts as a good answer, and avoid scripting each step. With models that do not think by default, asking "work through the options before giving your answer" still helps.

```python
# env: api
import anthropic

client = anthropic.Anthropic()
r = client.messages.create(
    model="claude-sonnet-5-6",
    max_tokens=4000,                              # leave room for thinking
    output_config={"effort": "high"},             # low | medium | high | xhigh | max
    messages=[{"role": "user", "content":
        "Three trains share one track. A needs it 9:00-9:20, B 9:15-9:30, C 9:30-9:45. "
        "Which can all run without changes? Give the answer, then one line of reasoning."}],
)
print("".join(b.text for b in r.content if b.type == "text"))
```

Higher effort costs more and takes longer. Use it for planning, maths and difficult code. For a yes-or-no label it is waste.

## Break big jobs into steps

One prompt that extracts, checks, translates and formats will do each part slightly badly, and you cannot see which part failed. **Prompt chaining** gives each step its own prompt, with ordinary code between them:

```python
def chain(text, llm):
    facts = llm("extract", text)
    if not facts:                                 # plain code can stop the chain early
        return "Nothing to report."
    draft = llm("write", facts)
    problems = llm("check", {"facts": facts, "draft": draft})
    return llm("fix", {"draft": draft, "problems": problems}) if problems else draft

def fake_llm(step, data):                         # stands in for real calls
    print("step:", step)
    return {"extract": ["bus 42 late by 3 hours"],
            "write": "Bus 42 was late by 2 hours.",
            "check": ["draft says 2 hours, facts say 3"],
            "fix": "Bus 42 was late by 3 hours."}[step]

print(chain("...long email...", fake_llm))
```

```text
step: extract
step: write
step: check
step: fix
Bus 42 was late by 3 hours.
```

Each step can be tested alone and can use a different model. The price is more calls and more waiting.

## A real use: improving a prompt step by step

Here is how a real improvement session goes. The job is to summarise support calls for a team lead.

**Version 1:** "Summarise this call." The summaries are fine to read but useless to act on. They retell the conversation in order, and the lead still has to work out what to do.

**Version 2:** "Summarise this call in three bullets: the problem, what we promised, and who does what next." Now they are useful, but when no promise was made the model invents one, because the format demands a second bullet.

**Version 3:** adds "If we promised nothing, write 'No promise made'. The lead calls customers about these promises, so a made-up one causes a real complaint." The invented promises stop.

**Version 4:** adds one example of a messy call, where the customer changes their mind halfway. The model now records the final request rather than the first.

Each version came from **reading failures**, not from guessing. Notice the pattern in version 3 as well: a rigid format creates pressure to fill every field, so always say what to write when a field has no answer.

## Asking for the right format and length

Say what you want in terms you could check. "Short" is an opinion; "under 80 words" is a test. "Professional" is an opinion; "no slang, no exclamation marks, first name only" is a test. If the output goes to a screen reader, a text message or a spreadsheet, say so, because the model will then avoid tables or symbols that break there. The style of your prompt also leaks into the answer: a prompt full of bullet points tends to get bullet points back, so write in paragraphs when you want paragraphs.

## Treat prompts like code

A prompt that worked on three inputs is not finished. Work in this loop:

1. Collect 20 to 50 real inputs, including awkward ones, and write down the right answer for each.
2. Run the prompt on all of them and count the passes.
3. Read the failures and find the **shared cause**.
4. Change one thing, then run everything again. A fix for one case often breaks another.
5. Keep prompts in version control, with the score in the commit message.

```python
CASES = [("refund please, bus cancelled", "refund"),
         ("bus is 2 hours late", "delay"),
         ("left my phone on seat 12", "lost_item"),
         ("bus was late so I want my money back", "refund")]

def v1(t):                                        # stands in for prompt version 1
    return "delay" if "late" in t else "refund" if "refund" in t else "lost_item"

def v2(t):                                        # version 2: money comes first
    return "refund" if "refund" in t or "money" in t else v1(t)

for name, prompt in [("v1", v1), ("v2", v2)]:
    fails = [(t, want, prompt(t)) for t, want in CASES if prompt(t) != want]
    print(name, f"{len(CASES) - len(fails)}/{len(CASES)}", fails)
```

```text
v1 3/4 [('bus was late so I want my money back', 'refund', 'delay')]
v2 4/4 []
```

Version 1 failed where two categories overlap. That told us exactly which rule to add. Without the test list, you would have changed words at random.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| "Be accurate and professional" | Say what accurate means here, and supply the facts |
| Writing in capitals to add emphasis | State the reason instead. Shouting often causes over-correction |
| A long list of "do not" rules | Say what to do. Keep "do not" for real risks |
| Only easy examples | Show the cases that confuse people |
| Changing five things at once | Change one and measure |
| No plan for missing information | Say what to do when the answer is not there |

## Exercises

1. Rewrite "Make this email better" as a full prompt for a student writing to a professor to ask for an extension.
2. Add one example to `EXAMPLES` that would teach the model to label "Please make refunds faster" as `feature`. Why is this case confusing?
3. Your classifier says "Category: refund" when you wanted "refund". Give two fixes, one in the prompt and one in code.

<details><summary>Solution to exercise 1</summary>

One good version:

"You help university students write email. Rewrite the draft inside `<draft>` as a message to a professor asking for a two-day extension. The professor is busy, so put the request in the first two sentences and keep it under 120 words. Be polite without over-apologising. Keep every fact in the draft and do not add reasons the student did not give, because an invented excuse could get them into trouble. If the draft does not name the assignment, leave `[assignment name]` for the student to fill in. Return only the email."

It names the reader, the goal, the length with a reason, a rule with a reason, and a plan for missing information.
</details>

<details><summary>Solution to exercise 2</summary>

Add `("The refund button is hard to find, please move it to the top", "feature")`. The case is confusing because the word "refund" suggests billing. But nobody lost money. The customer asks for a change to the product. The example teaches the difference between *having* a money problem and *mentioning* money, without repeating the exact sentence that you want to test. If you put the test sentence itself into the examples, you would only measure whether the model can copy.
</details>

<details><summary>Solution to exercise 3</summary>

In the prompt: "Reply with the category name only, for example: refund". In code: use structured output with an enum, so no other value is possible. The code fix is stronger, because it cannot be ignored.
</details>

```questions
[B] What is the difference between zero-shot and few-shot prompting?
Zero-shot gives only instructions. Few-shot adds solved examples. Examples help when a format or a boundary is easier to show than to describe, and they cost extra tokens on every call.
[B] What belongs in the system prompt and what in the user message?
Stable things go in the system prompt: role, rules, tone, output format. What changes per request goes in the user message: the question and the data. Keeping the stable part first also makes caching possible.
[B] Why wrap data in tags or other markers?
So the model can tell instructions from content, and so templates stay readable. It reduces accidents but does not stop a deliberate prompt injection.
[I] What is chain-of-thought prompting, and is it still needed?
Asking the model to reason through steps before answering, which improves multi-step problems. Models with built-in thinking already do this, so with them you state the goal and adjust the effort setting rather than scripting the steps.
[I] When would you split one prompt into a chain?
When the steps have different goals, when you need a check or a branch between them, or when you cannot tell which part fails. The cost is extra latency and more places where an error can carry forward.
[I] How do you choose few-shot examples?
Cover the confusing boundaries, vary the length and style, keep labels balanced, match real inputs, and keep the examples out of your test set. For large sets you can retrieve the most similar examples for each input.
[A] A prompt change fixes a reported bug. How do you decide whether to ship it?
Run the full evaluation set on the old and new versions, compare pass rates by category, read every case that changed from pass to fail, and check cost and latency. Then release to a small share of traffic, watch the metrics, and keep the old version ready to restore.
[A] A prompt works on one model and gets worse on a newer one. Why, and what do you do?
Prompts carry fixes for the old model's habits, such as strong emphasis or step scripts, and a newer model may follow them too literally. Start from a simpler version, run your evaluation set, and add rules back only where a failure shows they are needed.
```

```quiz
[
  {"q": "Why give a reason with a rule?", "options": ["It makes the prompt longer", "The model can apply it to cases you did not list", "It is required by the API"], "answer": 1, "why": "A reason generalises; a bare rule covers only its own words."},
  {"q": "Which few-shot examples help most?", "options": ["Easy, typical ones", "The confusing boundary cases", "As many as possible"], "answer": 1, "why": "They teach the distinction that the model would otherwise miss."},
  {"q": "You changed four things and the score rose. What is the problem?", "options": ["Nothing", "You do not know which change helped", "The score is too high"], "answer": 1, "why": "Change one thing at a time so you can learn from the result."}
]
```
