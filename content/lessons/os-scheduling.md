There is one checkout in the supermarket. A man with a full trolley stands first, and behind him five people with one bottle of water each. All five wait ten minutes. Would it not be better to let them go first? And would the man with the trolley agree?

The operating system answers this question thousands of times per second. The part that decides is the **scheduler**. In interviews for a first job, you get a small table of jobs and must calculate the average waiting time. This lesson makes you fast and safe at it.

> **In one sentence:** "The scheduler decides which ready thread gets the core next, and every rule is a trade between short average waiting, fairness, and a quick first reaction."

## Play with the rules

Four jobs arrive one after the other. Choose a rule and compare. Then change the numbers.

```visual
scheduler
```

What you should see: "first come" makes the small job C wait behind the large A. "Shortest time left" has the lowest average wait. "Round robin" has a longer wait, but everybody gets a first turn soon.

## Four words you need

| Word | Meaning | Formula |
| --- | --- | --- |
| Arrival time | When the job becomes ready | given |
| Burst time | How long it needs the core | given |
| **Turnaround time** | From arrival to the end | end − arrival |
| **Waiting time** | Ready, but not running | turnaround − burst |

And the **response time**: from arrival until the *first* turn. For a program with a screen, this one matters most.

**Remember only two lines:** turnaround = end − arrival. Waiting = turnaround − burst. Everything else follows.

## The rules

**First come, first served (FCFS).** A simple queue. Its weakness is the **convoy effect**: one long job delays all others.

**Shortest job first (SJF).** Among those that are ready, the shortest goes next. It is not interrupted. Weakness one: how do we know how long a job will take? Systems estimate it from the past. Weakness two: if short jobs keep coming, a long one may never get a turn. This is **starvation**.

**Shortest remaining time first (SRTF).** Like SJF, but a new job with less time left interrupts the running one. No other rule has a lower average waiting time.

**Round robin.** Each job gets a small **time slice** (quantum), then it goes to the end of the queue. If the slice is very large, it becomes FCFS. If it is very small, the core only switches and hardly works.

**Priority.** The most important goes next. It has the same starvation problem. The cure is **aging**: whoever waits long gets more important step by step.

*Preemptive* means that a running job may be interrupted. SRTF and round robin are preemptive. FCFS and SJF are not.

## A calculation, step by step

Jobs: A arrives at 0 and needs 7. B arrives at 1 and needs 3. C arrives at 2 and needs 1. D arrives at 3 and needs 4. The rule is **SJF**.

1. At 0, only A is there. It runs from 0 to 7, without interruption.
2. At 7, B (3), C (1) and D (4) are ready. The shortest is C: from 7 to 8.
3. Then B: from 8 to 11. Then D: from 11 to 15.

| Job | Arrival | Burst | End | Turnaround | Waiting |
| --- | --- | --- | --- | --- | --- |
| A | 0 | 7 | 7 | 7 | 0 |
| B | 1 | 3 | 11 | 10 | 7 |
| C | 2 | 1 | 8 | 6 | 5 |
| D | 3 | 4 | 15 | 12 | 8 |

The average wait is (0 + 7 + 5 + 8) / 4 = **5**. Check it in the picture.

**The typical exam trap:** SJF looks only at jobs that have *arrived*. C is the shortest of all, but at time 0 it does not exist yet, so A starts.

## The rules as a program

```python
def average_wait(jobs, choose):
    """jobs: name -> (arrival, burst). choose picks one of the ready jobs. Not interrupted."""
    time, waits, left = 0, {}, dict(jobs)
    while left:
        ready = [n for n in left if left[n][0] <= time]
        if not ready:                                 # nobody is here: jump to the next arrival
            time = min(arrival for arrival, _ in left.values())
            continue
        name = choose(ready, left)
        arrival, burst = left.pop(name)
        waits[name] = time - arrival                  # not interrupted, so it waits only before its start
        time += burst
    return waits, sum(waits.values()) / len(waits)

jobs = {"A": (0, 7), "B": (1, 3), "C": (2, 1), "D": (3, 4)}
print("FCFS", average_wait(jobs, lambda ready, j: min(ready, key=lambda n: j[n][0])))
print("SJF ", average_wait(jobs, lambda ready, j: min(ready, key=lambda n: j[n][1])))
```

```text
FCFS ({'A': 0, 'B': 6, 'C': 8, 'D': 8}, 5.5)
SJF  ({'A': 0, 'C': 5, 'B': 7, 'D': 8}, 5.0)
```

Only the function `choose` differs. That is a good thing to say in an interview: the *mechanism* is the same, the *policy* is exchangeable.

## Round robin by hand and by program

The only difficult point: a job arrives at the exact moment when another one's slice ends. Who goes into the queue first? The usual convention is **the new arrival first, then the interrupted job**. Say aloud which one you use.

```python
from collections import deque

def round_robin(jobs, quantum):
    coming = deque(sorted(jobs, key=lambda n: jobs[n][0]))
    left = {n: burst for n, (_, burst) in jobs.items()}
    queue, time, order, end = deque(), 0, [], {}
    while len(end) < len(jobs):
        while coming and jobs[coming[0]][0] <= time:
            queue.append(coming.popleft())
        if not queue:
            time = jobs[coming[0]][0]
            continue
        name = queue.popleft()
        run = min(quantum, left[name])
        order.append(f"{name}:{time}-{time + run}")
        time += run
        left[name] -= run
        while coming and jobs[coming[0]][0] <= time:  # new arrivals first ...
            queue.append(coming.popleft())
        if left[name]:
            queue.append(name)                        # ... then the interrupted one
        else:
            end[name] = time
    waits = {n: end[n] - arrival - burst for n, (arrival, burst) in jobs.items()}
    return order, waits, sum(waits.values()) / len(waits)

for q in (2, 4, 100):
    order, waits, average = round_robin({"A": (0, 7), "B": (1, 3), "C": (2, 1), "D": (3, 4)}, q)
    print(f"slice {q}: average {average}  {' '.join(order)}")
```

```text
slice 2: average 5.75  A:0-2 B:2-4 C:4-5 A:5-7 D:7-9 B:9-10 A:10-12 D:12-14 A:14-15
slice 4: average 5.25  A:0-4 B:4-7 C:7-8 D:8-12 A:12-15
slice 100: average 5.5  A:0-7 B:7-10 C:10-11 D:11-15
```

With a slice of 100, nobody is ever interrupted. The result is the same as FCFS: 5.5.

## What does a small slice cost?

```python
def useful(quantum_ms, switch_us):
    return quantum_ms * 1000 / (quantum_ms * 1000 + switch_us)

for q in (0.01, 0.1, 1, 10):
    print(f"slice {q:5} ms, switch 5 µs: {useful(q, 5):.1%} of the time is real work")
```

```text
slice  0.01 ms, switch 5 µs: 66.7% of the time is real work
slice   0.1 ms, switch 5 µs: 95.2% of the time is real work
slice     1 ms, switch 5 µs: 99.5% of the time is real work
slice    10 ms, switch 5 µs: 100.0% of the time is real work
```

So slices of some milliseconds are a good compromise: hardly any loss, and with ten jobs, everybody gets a turn within a blink.

## What real systems do

Linux does not use any of these rules in the pure form. For many years it had the *Completely Fair Scheduler*: it gave the core to the thread that had received the **least** time so far. Since version 6.6, it has moved to **EEVDF**, which keeps the fair shares and adds a deadline, so that threads that need a quick reaction get their turn earlier. Threads with a lower `nice` value get a larger share.

Kubernetes and containers use the same scheduler. If a container has a CPU limit of half a core, it gets 50 ms in each period of 100 ms, and is **stopped** for the rest. A service with "only 40 % CPU" can still have slow answers for this reason. This is called throttling, and it is a favourite question for experienced people.

The same rules also appear in your own programs, in the choice of the next job from a queue. "Interactive questions first, nightly reports later, but no report waits for more than an hour" is priority with aging.

## In the interview: how it sounds

**Interviewer:** "Which scheduling algorithm is the best?"

**You:** "It depends on what we want to be small. For the average waiting time, shortest remaining time first cannot be beaten, but we would need to know the burst times, and long jobs can starve. For programs with a screen I care about the first reaction, so round robin or a fair scheduler. For nightly batch jobs, switches are waste, so FCFS or shortest job is fine. Linux shares time fairly and lets waiting programs react quickly, which fits a machine that does a bit of everything."

## Common mistakes

| Mistake | Better |
| --- | --- |
| SJF picks a job that has not arrived yet | Look only at jobs with arrival ≤ now |
| Waiting = start − arrival, also when it was interrupted | Use turnaround − burst. It is always right |
| Dividing by the number of slices | Divide by the number of jobs |
| Forgetting that the core can be idle | If nobody is ready, jump to the next arrival |
| "Round robin has the best average" | It has a good *response* time |

## Task against the clock

On paper: P1 (arrives 0, needs 5), P2 (1, 3), P3 (2, 8), P4 (3, 2). Calculate the average waiting time with FCFS, SJF, SRTF, and round robin with a slice of 2. Then check with the picture above (use the + and − buttons).

```task
minutes: 15
- [2] FCFS: 5.75
- [2] SJF: 4
- [2] SRTF: 3.5
- [2] Round robin: 7.25
- [1] I drew a time line for each, not only a table
- [1] I said which convention I use when an arrival and the end of a slice fall together
```

## Exercises

1. Three jobs arrive together at 0 and need 24, 3 and 3. Compare FCFS in this order with SJF.
2. Write SRTF: in each time unit, run the job with the least time left.
3. Short jobs keep arriving, and a long one never gets its turn. Add aging to a priority rule: 1 point more for each 10 time units of waiting. After how long does a job with priority 1 beat new jobs with priority 5?

<details><summary>Solution to exercise 1</summary>

FCFS: the waits are 0, 24 and 27, the average is 17. SJF: 0, 3 and 6, the average is 3. The same work, the same end at 30, and nearly six times less waiting. This is the convoy effect with numbers.
</details>

<details><summary>Solution to exercise 2</summary>

```python
def srtf(jobs):
    left = {n: burst for n, (_, burst) in jobs.items()}
    time, end = 0, {}
    while left:
        ready = [n for n in left if jobs[n][0] <= time]
        if ready:
            name = min(ready, key=lambda n: (left[n], jobs[n][0]))
            left[name] -= 1
            if not left[name]:
                del left[name]
                end[name] = time + 1
        time += 1
    waits = {n: end[n] - arrival - burst for n, (arrival, burst) in jobs.items()}
    return waits, sum(waits.values()) / len(waits)

print(srtf({"P1": (0, 5), "P2": (1, 3), "P3": (2, 8), "P4": (3, 2)}))
print(srtf({"A": (0, 7), "B": (1, 3), "C": (2, 1), "D": (3, 4)}))
```

```text
({'P1': 5, 'P2': 0, 'P3': 8, 'P4': 1}, 3.5)
({'A': 8, 'B': 1, 'C': 0, 'D': 2}, 2.75)
```

`(left[n], jobs[n][0])` compares the time left first, and the arrival only if the time left is equal.
</details>

<details><summary>Solution to exercise 3</summary>

It needs more than 4 additional points, so 5 points, which means 50 time units. New jobs start with 5, and the old job has 1 + 5 = 6. If equal priorities are decided by arrival, 40 units are enough, because the old job came first. Say which one you assume.
</details>

## Read the source

[The Linux documentation of EEVDF](https://docs.kernel.org/scheduler/sched-eevdf.html) and [the manual page about scheduling](https://man7.org/linux/man-pages/man7/sched.7.html).

```questions
[B] What are turnaround time and waiting time?
Turnaround is the time from arrival to the end. Waiting is turnaround minus burst time, so the time in which the job was ready but did not run.
[B] What does preemptive mean?
The system may take the core away from a running job. Round robin and shortest remaining time first are preemptive. First come first served is not.
[B] What is the convoy effect?
Many short jobs wait behind one long job, so the average waiting time gets large. It happens with first come, first served.
[B] What is a time slice?
The longest time that a job may run in one turn with round robin. After that, it goes back to the end of the queue.
[I] What is starvation, and what helps against it?
A job never gets a turn because others are always preferred, for example with shortest job first or with priorities. Aging helps: the longer a job waits, the higher its priority becomes.
[I] What happens if the time slice is very large or very small?
Very large: round robin behaves like first come, first served. Very small: the core spends much of its time on context switches.
[I] Why is shortest job first not used in this pure form?
Nobody knows the burst time in advance, and long jobs can starve. Real systems estimate from the past or share the time fairly.
[A] A service in Kubernetes has slow answers, although it uses only 40 percent of its CPU limit on average. What can it be?
Throttling. The limit counts per short period, usually 100 ms. A burst with several threads uses up the share early, and the container is stopped until the next period. Look at the throttling metrics, then raise or remove the limit or use fewer threads.
[A] How does a fair scheduler treat a program that mostly waits, compared with one that calculates all the time?
The waiting program has received little time, so it is owed some, and gets the core soon after it wakes up. The calculating program uses the rest. That keeps an editor quick while a build is running.
```

```quiz
[
  {"q": "A job arrives at 2, needs 3, and ends at 9. How long did it wait?", "options": ["2", "4", "7"], "answer": 1, "why": "Turnaround 9 - 2 = 7. Waiting 7 - 3 = 4."},
  {"q": "Which rule gives the lowest average waiting time?", "options": ["Round robin", "First come, first served", "Shortest remaining time first"], "answer": 2, "why": "It always finishes the one that can be finished soonest."},
  {"q": "What is the usual cure for starvation?", "options": ["Aging", "A smaller time slice", "More memory"], "answer": 0, "why": "Waiting raises the priority, so everybody gets a turn at some time."}
]
```
