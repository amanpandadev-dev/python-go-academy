Meetings, bookings, shifts, log periods and IP ranges are all intervals: a start and an end. The problems look different, but almost all of them begin with the same step, sorting, and end with a single comparison.

## The problem it solves

Given 10,000 bookings, does any pair overlap? Comparing every pair takes 50 million checks. After sorting by start time, only neighbours can cause the first conflict, so 10,000 checks are enough.

**An analogy.** Strips of coloured paper lie scattered on a table, and you want to see which cover each other. First you push them into order by their left edges. Then you run your finger from left to right, and only have to remember how far the current strip reaches.

## How to spot it

- Pairs `[start, end]`, or words such as meeting, booking, shift, range
- "Overlap", "conflict", "free time", "merge"
- "How many at the **same time**?"

## When do two intervals overlap?

There are six ways in which two intervals can lie, and people try to list them all. It is easier to ask when they do **not** overlap: one ends before the other starts. Everything else is an overlap.

```python
def overlap(a, b):                            # touching does not count
    return a[0] < b[1] and b[0] < a[1]

def shared(a, b):                             # the common part, or None
    start, end = max(a[0], b[0]), min(a[1], b[1])
    return (start, end) if start < end else None

for pair in [((1, 5), (4, 8)), ((1, 5), (5, 8)), ((1, 9), (3, 4)), ((1, 2), (6, 7))]:
    print(*pair, overlap(*pair), shared(*pair))
```

```text
(1, 5) (4, 8) True (4, 5)
(1, 5) (5, 8) False None
(1, 9) (3, 4) True (3, 4)
(1, 2) (6, 7) False None
```

**Ask whether touching counts.** Do 9:00–10:00 and 10:00–11:00 conflict? For meetings, no. For days in a hotel or for merging ranges, it may be different. The answer decides between `<` and `<=`, and asking the question makes a good impression.

In code, the cleanest convention is the **half-open** interval: the start is included and the end is not. Then touching intervals do not overlap, the length is simply `end - start`, and there are no gaps between neighbours. Python's `range` and slices work this way.

## Pattern 1: sort by start and merge

After sorting by start, a new interval can only overlap with the **last** one in the result. Everything before that ended even earlier.

```python
def merge(intervals):
    out = []
    for start, end in sorted(intervals):
        if out and start <= out[-1][1]:       # touches or overlaps the last one
            out[-1][1] = max(out[-1][1], end)
        else:
            out.append([start, end])
    return out

print(merge([[8, 10], [1, 3], [2, 6], [15, 18], [9, 9]]))
```

```text
[[1, 6], [8, 10], [15, 18]]
```

`max` is needed because an interval can lie completely inside the last one. In `[1, 10], [2, 3]`, taking the new end would shrink the result to 3. This is the most common mistake here.

From a merged list you easily get the **gaps**, which is the question "when is everybody free?":

```python
def free_times(calendars, day_start, day_end):
    busy = sorted(slot for person in calendars for slot in person)
    free, now = [], day_start
    for start, end in busy:
        if start > now:
            free.append((now, start))
        now = max(now, end)                   # the latest end seen so far
    if now < day_end:
        free.append((now, day_end))
    return free

asha = [(9, 10), (13, 14)]
ravi = [(9, 11), (15, 16)]
print(free_times([asha, ravi], 9, 18))
```

```text
[(11, 13), (14, 15), (16, 18)]
```

## Pattern 2: sort by end and choose

"What is the largest number of meetings that one room can take?" Here you sort by **end**. The meeting that finishes first leaves the most time for the others.

```python
def most_meetings(meetings):
    chosen, last_end = [], float("-inf")
    for start, end in sorted(meetings, key=lambda m: m[1]):
        if start >= last_end:
            chosen.append((start, end))
            last_end = end
    return chosen

print(most_meetings([(1, 10), (2, 3), (3, 5), (4, 6), (6, 8)]))
```

```text
[(2, 3), (3, 5), (6, 8)]
```

Sorting by start would take (1, 10) first and block the whole day. The proof that "ends first" is right is in the next lesson, on greedy algorithms.

**How do you remember which one to sort by?** Merging builds something up from left to right, so use the start. Choosing as many as possible wants to be free again soon, so use the end.

## Pattern 3: events on a timeline

"How many rooms do we need?" means "how many meetings run at the busiest moment?" Cut every interval into two events: +1 at the start and −1 at the end. Sort the events and keep a running count. This is called a **sweep line**.

```python
def busiest(meetings):
    events = []
    for start, end in meetings:
        events += [(start, 1), (end, -1)]
    count, best, when = 0, 0, None
    for time, change in sorted(events):       # at equal times -1 comes before +1
        count += change
        if count > best:
            best, when = count, time
    return best, when

print(busiest([(9, 11), (10, 12), (11, 13), (10.5, 11.5)]))
```

```text
(3, 10.5)
```

Look at the comment. `(11, -1)` sorts before `(11, 1)`, so the room is released before the next meeting takes it. If touching *should* count as an overlap, the order must be the other way round.

The sweep line is the most general of the three patterns. The events can carry weights, such as the number of passengers or the memory that a job needs. If you also want to know *which* room each meeting gets, use a heap with the end times of the occupied rooms:

```python
import heapq

def assign_rooms(meetings):
    rooms, out = [], {}                       # heap of (free from, room number)
    for start, end in sorted(meetings):
        if rooms and rooms[0][0] <= start:
            _, room = heapq.heappop(rooms)    # the room that became free first
        else:
            room = len(rooms) + 1
        heapq.heappush(rooms, (end, room))
        out[(start, end)] = room
    return out

print(assign_rooms([(9, 11), (10, 12), (11, 13)]))
```

```text
{(9, 11): 1, (10, 12): 2, (11, 13): 1}
```

`len(rooms) + 1` is a correct new number, because a room is never taken off the heap without being put back.

## Two sorted lists

To intersect two calendars, use a pointer in each and always advance the interval that ends **first**, since it cannot overlap anything later in the other list. You already know this from two pointers. When both lists are sorted, this takes O(n + m) and no sorting.

## A real use: does this booking conflict?

A booking system must check conflicts in the database and not in Python, because two requests can arrive at the same moment. The condition is the overlap test from the start of this lesson, written in SQL:

```sql
SELECT 1 FROM bookings
WHERE room_id = 7
  AND starts_at < '2026-12-22 15:00'      -- the end of the new booking
  AND ends_at   > '2026-12-22 14:00'      -- the start of the new booking
LIMIT 1;
```

If two requests run this check together, both may find nothing and both may insert. PostgreSQL has **exclusion constraints** that refuse overlapping ranges, so the database itself guarantees that it cannot happen. Mention that in an interview about booking systems. It shows that you see past the algorithm.

Other places where you will meet intervals are the busy periods of machines, merging the time ranges of log files, compressed memory maps, and annotated spans in text for language processing.

## In the interview: how it sounds

The question is *Fewest meeting rooms*.

**You:** "If one meeting ends at 10 and the next starts at 10, can they share a room?" **Interviewer:** "Yes." *Always ask this first.*

**You:** "The number of rooms is the largest number of meetings that run at the same time. I could check each minute of the day, but that depends on the length of the day and not on the number of meetings."

**You:** "The number only changes when a meeting starts or ends. So I sort these moments, add one for a start, subtract one for an end, and keep the maximum. Sorting costs O(n log n), and that is the total."

**You:** "At equal times, the end must come first. If I use −1 and +1 as the second part of the pair, sorting takes care of that."

**Interviewer:** "Now I also want to know which room each meeting gets."

**You:** "Then I use a heap with the time at which each room becomes free. For each meeting I look at the earliest one. If it is free in time, I reuse it, and if not, I open a new room."

This follow-up is common, so have both solutions ready. The sweep is shorter, and the heap knows more. Say which one you would choose and why.

In all of these, write down first which of the three patterns you use and what you sort by. Most wrong interval solutions have correct code and the wrong order.

Test your code with touching, nested and equal intervals, since those three break most solutions.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Taking the new end when merging | Take the maximum of both ends |
| Sorting by start when choosing as many as possible | Sort by end |
| Not asking whether touching counts | Ask, then choose `<` or `<=` |
| Wrong order of events at equal times | Decide whether −1 or +1 comes first |
| Forgetting to sort | Check whether the input is already sorted, and say so |

## Exercises

1. Can one person attend all meetings?
2. Balloons are intervals on a line. An arrow shot at a point bursts all intervals that contain it, borders included. How many arrows do you need?
3. Return the total time covered by at least one interval.

<details><summary>Solution to exercise 1</summary>

```python
def can_attend(meetings):
    m = sorted(meetings)
    return all(a[1] <= b[0] for a, b in zip(m, m[1:]))

print(can_attend([(9, 10), (10, 11)]), can_attend([(9, 11), (10, 12)]))
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
def arrows(balloons):
    count, last = 0, float("-inf")
    for start, end in sorted(balloons, key=lambda b: b[1]):
        if start > last:                      # not hit yet: shoot at its end
            count, last = count + 1, end
    return count

print(arrows([(10, 16), (2, 8), (1, 6), (7, 12)]), arrows([(1, 2), (2, 3)]))
```

Pattern 2 again. Shooting as far right as the first balloon allows hits as many others as possible.
</details>

<details><summary>Solution to exercise 3</summary>

```python
def covered(intervals):
    total, reach = 0, float("-inf")
    for start, end in sorted(intervals):
        if end > reach:
            total += end - max(start, reach)
            reach = end
    return total

print(covered([(1, 5), (3, 7), (10, 12), (11, 11.5)]))
```

</details>

## Problems to practise

```problems
intervals
```

```questions
[B] When do two intervals overlap?
When each one starts before the other ends: a.start < b.end and b.start < a.end. Use <= if touching counts.
[B] How do you merge overlapping intervals?
Sort by start. For each interval, extend the last result if it overlaps, using the larger end, or else append it. O(n log n).
[B] What is a half-open interval, and why is it practical?
The start belongs to it and the end does not. Neighbours touch without overlapping, and the length is end − start.
[I] When do you sort by start and when by end?
By start for merging and for walking through time. By end for choosing the largest number that do not overlap, because finishing early leaves the most room.
[I] How do you compute the smallest number of meeting rooms?
Sweep over sorted start and end events with a running count and take its maximum. Or keep a heap of end times and reuse a room when the earliest end is not after the new start. Both take O(n log n).
[I] How do you insert an interval into a sorted list without sorting again?
Copy everything that ends before it, merge everything that overlaps, and copy the rest. O(n).
[A] How do you prevent double bookings when many requests arrive at once?
A check followed by an insert is a race. Use a database guarantee, such as an exclusion constraint on room and time range, or lock the room's row within the transaction. The application then handles the conflict error and offers another time.
[A] Intervals arrive as a stream and you must report the merged list at any time. What do you use?
Keep the disjoint intervals in a sorted structure. For a new one, find its neighbours by binary search and merge with those it touches. With a balanced tree this is O(log n) amortised, since each interval is merged away at most once. A Python list with bisect needs O(n) for shifting but is fast in practice.
```

```quiz
[
  {"q": "Why max() when merging [1, 10] and [2, 3]?", "options": ["For speed", "The second lies inside the first", "To sort them"], "answer": 1, "why": "Taking the new end would cut the result to 3."},
  {"q": "You want as many non-overlapping meetings as possible. Sort by...", "options": ["Start", "Length", "End"], "answer": 2, "why": "The one that ends first leaves the most time."},
  {"q": "A meeting ends at 11 and another starts at 11 in the same room. Which event must be handled first?", "options": ["The end (−1)", "The start (+1)", "Either"], "answer": 0, "why": "Then the room is free in time."}
]
```
