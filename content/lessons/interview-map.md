Many people prepare for months and still fail, because they prepared for the wrong round. They solved 400 puzzles and could not explain their own project. Or they learned system design for a first job where nobody asked for it.

This lesson is the map. It shows which rounds are common, what each one really tests, and how to use your weeks.

> **In one sentence:** "Each round answers one question that the company has about you, so find out the question before you prepare the answer."

## The rounds

Choose your situation. Then press the rounds and read one example question for each.

```visual
rounds
```

These are typical paths for off-campus interviews in India, put together from many candidates' reports. **No company promises this order.** Some mix two rounds, some leave one out. So ask the recruiter: "Which rounds are planned, how long are they, and what is each one about?" This is a normal question. It makes a good impression, and it is the cheapest preparation that exists.

## The problem it solves

A company must decide in a few hours whether to work with you for years. It cannot test everything. So it asks a few questions about you, and each round answers one:

| The company wonders | The round | What gives you points | Where to prepare |
| --- | --- | --- | --- |
| Can this person write code that works? | Online test, coding | Correct, tested with edge cases, explained | [100 problems](#problems) |
| Does this person understand what happens underneath? | Basics: networks, databases, operating systems | Simple words, one example, honest limits | The lessons on networks, operating systems and databases in this track |
| Can this person build something larger? | Machine coding, class design | It runs, clean names, easy to extend | Later in this track |
| Can this person decide with incomplete information? | System design | Questions, numbers, trade-offs | The system design lessons of this track, starting with [the method](#iv-sd-method) |
| Is the experience on the CV real? | Project, hiring manager | *Why* you did it, what went wrong | This lesson, below |
| Do we want to work together? | HR | Clear, polite, honest examples | This lesson, below |

**An analogy.** A driving test has a theory part, parking, and driving in traffic. Nobody passes the parking part by knowing the traffic signs perfectly. And nobody fails because the car is not washed. Prepare the part that is tested.

## First job or switching?

The same topics are weighed differently:

- **First job.** Coding and basics decide. Your projects replace the experience. System design is rare, or very small ("How would you store the likes?"). An online test comes first and filters out most people, so *speed on easy and medium tasks* is worth more than hard puzzles.
- **Switching with 2 to 5 years.** Your work is examined in depth. System design and machine coding appear. "We used Kafka" leads to "Why not a table in the database?".
- **AI engineer.** Fewer puzzles, more practical Python, and always the question of **how you know that it works**: test sets, measurements, cost. A demo without a measurement is the most common weak point.

## What a good answer sounds like

Four habits help in *every* round:

1. **Repeat the task in your own words.** "So I get a list of meetings and return the merged ones. May they touch?" This takes ten seconds and prevents the worst mistake: solving another task.
2. **Think aloud.** The interviewer can only judge what you say. Silence for five minutes looks like being stuck.
3. **Simple first, then better.** "The simple way is two loops, which is slow for large lists. Let me write that, or go straight to the sorted version?"
4. **Say what you do not know.** "I have not used Kafka in production. I know that it keeps messages in order within a partition. I would check the rest." This gains trust. Guessing loses it.

Here is the difference on one question, "What is an index in a database?"

| Weak | Strong |
| --- | --- |
| "An index is a data structure that improves the speed of data retrieval operations." (learned by heart, and then silence) | "Like the index of a book: I don't read every page to find a word. The database keeps a sorted structure, mostly a B-tree, for one column. Reading gets faster, writing a bit slower, because the index must be updated too. In my project I added one on `user_id`, and a query went from 800 to 5 milliseconds." |

(The numbers are an example. In the interview, use your own, and only true ones.)

The pattern behind it: **picture, mechanism, price, own example.** You will find it in all lessons of this track.

## Your project: prepare this one best

Every round can end with "tell me about your project", and you know the questions in advance. Write down your answers to these seven:

1. What problem does it solve, and for whom? (Two sentences, no technology.)
2. Draw it. Which parts are there?
3. Why this database, this model, this framework? What did you *not* choose?
4. How do you know that it works? Give a number.
5. What was the hardest bug, and how did you find it?
6. What breaks first with ten times the users?
7. What would you do differently today?

If you worked in a team, say "I" for your part and "we" for the rest. Interviewers ask exactly there.

## Questions about behaviour: four parts

"Tell me about a conflict." Without a structure, such answers get long and end nowhere. Use **STAR**: situation (one sentence), task (one sentence), action (most of the time, with "I"), result (with a number, or with what you learned).

> "Our tests took 40 minutes, so people stopped running them. I wanted to get them under ten. I measured first and found that 5 of 300 tests needed half of the time. I replaced their real database calls, and ran the rest in parallel. After that it took 8 minutes, and we found two bugs in the first week. My mistake was that I did not tell the team beforehand, and two people had to redo their changes."

Prepare five true stories: a conflict, a failure, something you are proud of, a time when you learned quickly, a time when you disagreed. With small changes, they answer nearly every question of this kind.

## Make a plan with numbers

Do not plan by feeling, because by feeling we practise what we already like. Give each topic two numbers from 0 to 5: how important it is for *your* next interview, and how good you are, measured with a real task.

```python
def plan(topics, weeks, hours_per_week):
    """Share the time by importance x gap. Returns hours for each topic."""
    need = {name: weight * (5 - skill) for name, (weight, skill) in topics.items()}
    total = sum(need.values())
    return {name: round(weeks * hours_per_week * n / total) for name, n in sorted(need.items(), key=lambda x: -x[1])}

#                        (important, how good am I)
first_job = {"coding": (5, 2), "networks, OS, databases": (4, 1), "my projects": (5, 3), "class design": (3, 1), "HR stories": (2, 2), "system design": (1, 0)}
switching = {"coding": (4, 3), "networks, OS, databases": (2, 3), "my projects": (5, 3), "class design": (4, 2), "HR stories": (3, 2), "system design": (5, 1)}

for name, topics in [("First job", first_job), ("Switching", switching)]:
    print(name, "- 6 weeks with 12 hours:")
    for topic, hours in plan(topics, 6, 12).items():
        print(f"  {hours:3} h  {topic}")
```

```text
First job - 6 weeks with 12 hours:
   18 h  networks, OS, databases
   17 h  coding
   14 h  class design
   11 h  my projects
    7 h  HR stories
    6 h  system design
Switching - 6 weeks with 12 hours:
   23 h  system design
   14 h  class design
   11 h  my projects
   10 h  HR stories
    9 h  coding
    5 h  networks, OS, databases
```

Line by line: `5 - skill` is the gap. A topic that is important *and* weak gets the most time. A topic that you can already do gets little, although it feels good to practise it. Open the code in the Code Lab and enter your own numbers.

## A week that works

| Day | What | Why |
| --- | --- | --- |
| Mon, Wed, Fri | 1 coding task, 45 minutes with a clock, then study the best solution | The interview has a clock, too |
| Tue, Thu | 1 lesson of this track. Close it and explain it aloud | Reading feels like knowing. Explaining shows the gaps |
| Sat | A mock interview with a friend, or alone with the [question bank](#questions) | Practise speaking, not only thinking |
| Sun | Repeat what went wrong this week. Then rest | Without repetition, most of it is gone after some days |

```python
from datetime import date, timedelta

def repeat_on(day, gaps=(1, 3, 7, 21)):
    """When to look at a topic again: the gaps get longer each time."""
    return [f"{day + timedelta(days=g):%d %b}" for g in gaps]

print("Learned on 5 January, repeat on:", ", ".join(repeat_on(date(2027, 1, 5))))
```

```text
Learned on 5 January, repeat on: 06 Jan, 08 Jan, 12 Jan, 26 Jan
```

This is called **spaced repetition**. Four short looks at a topic are worth more than one long evening. You can use [your queue](#queue) for it: put the lesson back in.

## After an interview

Within one hour, write down every question you remember, and how you answered. This list is better than any book, because it is about *you* and the companies *you* want. After a rejection, ask politely for feedback. Often you get none. Sometimes one sentence saves you months.

Rejections are normal, also for very good people. One interviewer had a bad day, or the place was filled inside the company. Look for patterns, not for guilt: if you fail three times in the *same* round, change the preparation for this round.

## Common mistakes

| Mistake | Better |
| --- | --- |
| Applying first to the dream company | First two or three others, for practice |
| Only reading solutions | Try alone for 30 minutes, then read, then write it again the next day |
| Learning the wording of definitions | Picture, mechanism, price, own example |
| A CV with 25 technologies | Only what you can talk about for ten minutes |
| Accusing the old employer | "I learned a lot there. Now I would like to work on ..." |
| Naming a salary in the first minute | Ask for the range of the position first, and know the market value |

## Task against the clock

Take one of your projects. Explain it aloud in **three minutes**: problem, parts, one decision with the alternative that you rejected, one number, one thing you would do differently. Record yourself with your phone. Then listen, with the scoring sheet open.

```task
minutes: 3
- [2] The first two sentences explain the problem without any technology
- [1] I named the main parts in the order in which data flows
- [2] One decision, **and** the alternative that I rejected, with a reason
- [2] One number that I measured myself
- [1] One honest weakness
- [1] It was clear what *I* did
- [1] I finished within three minutes
```

## Exercises

1. Enter your own numbers into `plan`. Which topic surprises you?
2. Rewrite this answer with picture, mechanism, price and own example: "A cache stores data so that it is faster."
3. Turn this into STAR: "Once production was down, and I fixed it with a colleague, and it was very stressful, but in the end it worked."
4. The recruiter says: "The next round is technical." Write the message that you send back.

<details><summary>Solution to exercise 1</summary>

There is no single right answer. Two signs of honest numbers: you gave yourself a 5 almost nowhere, and you can name a task that you solved or failed for each number. If "HR stories" or "my projects" comes out on top, believe it. People like to skip them, because they do not feel like learning.
</details>

<details><summary>Solution to exercise 2</summary>

"A cache is like the notes on my desk: I don't walk to the archive for something I need every hour. The program first looks into fast memory, and asks the slow database only if nothing is there. The price is that a note can be out of date, so I need a rule for when it is thrown away. In my project, I kept product pages for 60 seconds. The database had 80 % less to do, and nobody minded a price that was one minute old." Use your own true example here.
</details>

<details><summary>Solution to exercise 3</summary>

*Situation:* "On a Friday evening, customers could not pay for 20 minutes." *Task:* "I was on call and had to bring payments back." *Action:* "I compared the start of the errors with our list of releases, saw that one had gone out four minutes earlier, and rolled it back, although we did not know the exact reason yet. Then I looked for the cause with a colleague: a missing setting." *Result:* "Payments worked again after 20 minutes. We added a check that stops a release if this setting is missing. It has caught two mistakes since then." Stress is not part of the story. What you did is.
</details>

<details><summary>Solution to exercise 4</summary>

"Thank you, I am looking forward to it. So that I can prepare well: is it mainly coding, system design, or a talk about my projects? How long will it take, and will I write code in an editor or on a board? Is there anything that you recommend to look at beforehand?"
</details>

```questions
[B] Tell me about yourself.
Three parts in about 90 seconds: what you do now, one or two things you did that fit this job, and why you are here. Not the whole CV, no family story. End with something that the interviewer can ask about.
[B] What do you do if you do not know the answer?
Say so, say what you do know, and think aloud from there. "I have not used it. From the name I expect ... I would check it like this." Guessing with confidence is worse than a clear limit.
[B] What does STAR stand for?
Situation, task, action, result. It keeps answers about experience short. Most of the time belongs to the action, told with "I".
[I] How do you explain a project well?
The problem first, without technology. Then the parts in the order of the data, one decision with its alternative, a number that shows that it works, and what you would do differently.
[I] You are stuck in a coding round. What do you do?
Say where you are stuck, try a small example by hand, write the simple slow solution, and ask whether your direction makes sense. A working simple solution is worth more than half of a clever one.
[I] Why do you want to leave your company?
Name something that you are looking for, not something that you are running from, and connect it with this position. Stay polite about the old employer and do not invent anything.
[A] How do you answer "Why should we hire you for a senior role?"
With evidence of effect beyond your own code: a decision that others followed, a problem that you prevented, people who got better through you. One example in depth is stronger than five claims.
[A] The interviewer says that your design is wrong. How do you react?
Ask for the case where it fails, think it through aloud, and change the design if they are right. If you still disagree, explain the condition under which your choice is better. The round tests how you handle disagreement as much as the design.
```

```quiz
[
  {"q": "You have an interview for a first job in three weeks. Where is your time best used?", "options": ["Hard graph puzzles", "Easy and medium tasks with a clock, basics, own projects", "Designing a video platform for millions"], "answer": 1, "why": "This is what the first rounds test. Large designs are rare for a first job."},
  {"q": "What belongs in the largest part of a STAR answer?", "options": ["Situation", "Action", "Result"], "answer": 1, "why": "The company wants to know what you do."},
  {"q": "Which question should you ask the recruiter?", "options": ["Which rounds are planned, and what is each about?", "None, it looks weak", "What are the exact questions?"], "answer": 0, "why": "It is normal and helpful for both sides."}
]
```
