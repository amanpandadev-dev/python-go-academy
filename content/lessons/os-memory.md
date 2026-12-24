Your laptop has 8 GB of memory. You open a browser, an editor, a meeting, a database, and a model that needs 6 GB. Together they want 14 GB. Nothing crashes. It only gets slower, then very slow, and then the fan tells you what it thinks.

How can programs use more memory than there is? And why does each of them believe it has the whole memory for itself? The answer is **virtual memory**. It is one of the best tricks in computing, and a standard topic in basics rounds.

> **In one sentence:** "Each process sees its own address space, cut into pages; the hardware translates each page to a place in real memory, and a page that is missing is loaded by the operating system: a page fault."

## Watch the memory fill up

The program asks for pages from left to right. There is only room for three. Red: a page fault. Green: found in memory. Compare the rules.

```visual
paging
```

Then choose "Strange list" and "Oldest (FIFO)", first with 3 pages, then with 4. More memory, and *more* faults. We will come back to this.

## The problem it solves

Without virtual memory, each program would use real addresses:

- Program A could read the passwords of program B, by mistake or on purpose.
- Every program would have to know which part of the memory is free today.
- After an hour of starting and stopping, the free memory would consist of small holes, and no large program would fit.

**An analogy.** A library has many reading rooms. Each reader gets a list that says "book 1, book 2, book 3 ...". The reader asks for "book 2". A librarian looks into *this reader's* list and brings the right book from some shelf. Two readers can both say "book 2" and get different books. Nobody can ask for a book that is not on their list. And books that nobody has used for a long time are taken to the cellar.

The reader is the process, the list is the **page table**, the librarian is a part of the processor, the **MMU**, the shelves are real memory (RAM), and the cellar is the disk.

## Pages, frames and translation

Memory is not managed byte by byte. The address space of a process is cut into **pages**, usually of 4 KB (Macs with Apple chips use 16 KB). Real memory is cut into **frames** of the same size. The page table says which page is in which frame.

An address has two parts: the number of the page, and the position inside the page, the **offset**. Only the first part is translated.

```python
PAGE = 4096
table = {0: 5, 1: 2, 2: None, 3: 7}                   # page -> frame; None: not in memory

def translate(address):
    page, offset = divmod(address, PAGE)
    if page not in table:
        return f"{address}: page {page} does not belong to you -> segmentation fault"
    if table[page] is None:
        return f"{address}: page {page}, offset {offset} -> page fault, load it first"
    return f"{address}: page {page}, offset {offset} -> frame {table[page]}, real address {table[page] * PAGE + offset}"

for a in (100, 4096, 5000, 9000, 50_000):
    print(translate(a))
```

```text
100: page 0, offset 100 -> frame 5, real address 20580
4096: page 1, offset 0 -> frame 2, real address 8192
5000: page 1, offset 904 -> frame 2, real address 9096
9000: page 2, offset 808 -> page fault, load it first
50000: page 12 does not belong to you -> segmentation fault
```

Line by line:

- `divmod(address, PAGE)` gives the page and the offset. For the processor this is even simpler: with 4096 = 2¹², the lowest 12 bits *are* the offset.
- Address 5000 is in page 1 at position 904. Page 1 is in frame 2, so the real address is 2 × 4096 + 904 = 9096.
- **Page fault** and **segmentation fault** are different things! A page fault is normal: the page is yours, it is just not here yet. A segmentation fault ends the program: this address was never yours.

## Why this is not terribly slow

Every access to memory now needs a look into the page table, which is in memory as well. That would double the time. So the processor remembers the latest translations in a small, very fast cache, the **TLB**.

```python
def average_ns(tlb_hit, memory=100, tlb=1, levels=4, fault_rate=0.0, disk=100_000):
    walk = levels * memory                            # look through the levels of the table
    normal = tlb + memory + (1 - tlb_hit) * walk
    return (1 - fault_rate) * normal + fault_rate * disk

print(f"TLB hit 99 %:                   {average_ns(0.99):8.1f} ns")
print(f"TLB hit 80 %:                   {average_ns(0.80):8.1f} ns")
print(f"and 1 page fault per 1,000:     {average_ns(0.99, fault_rate=0.001):8.1f} ns")
print(f"and 1 page fault per 100:       {average_ns(0.99, fault_rate=0.01):8.1f} ns")
```

```text
TLB hit 99 %:                      105.0 ns
TLB hit 80 %:                      181.0 ns
and 1 page fault per 1,000:        204.9 ns
and 1 page fault per 100:         1104.0 ns
```

The numbers are typical orders of magnitude (100 ns for memory, 100 µs for a fast disk). Look at the last two lines: **one page fault in 1,000 accesses doubles the time**, one in 100 makes it ten times slower. So the art is to have the right pages in memory.

Programs help without knowing it. They use the same things again soon (*temporal locality*) and things that are next to each other (*spatial locality*).

## Who has to go?

If memory is full, a page must leave. The rules in the picture:

- **FIFO:** the one that was loaded first. Simple, but it also throws out a page that is used all the time.
- **LRU:** the one that has not been used for the longest time. The idea: what was not needed lately will probably not be needed soon.
- **Best possible (OPT):** the one that is needed latest in the future. Nobody knows the future, so this is only a ruler to measure the others with.

```python
from collections import OrderedDict

def faults(pages, room, rule):
    memory, count = OrderedDict(), 0
    for page in pages:
        if page in memory:
            if rule == "LRU":
                memory.move_to_end(page)              # used just now, so it goes to the back
        else:
            count += 1
            if len(memory) == room:
                memory.popitem(last=False)            # the one in front has to go
            memory[page] = True
    return count

strange = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5]
for room in (3, 4):
    print(f"room for {room}: FIFO {faults(strange, room, 'FIFO')} faults, LRU {faults(strange, room, 'LRU')} faults")
```

```text
room for 3: FIFO 9 faults, LRU 10 faults
room for 4: FIFO 10 faults, LRU 8 faults
```

FIFO and LRU differ in **one line**. And here is the strange effect again: with FIFO, 4 frames give *more* faults than 3. This is **Belady's anomaly**, and it cannot happen with LRU. Interviewers like it because it goes against intuition.

A real system cannot write down the time of every access. Linux uses an approximation: the hardware sets a mark when a page is used, and the system looks at these marks from time to time.

`OrderedDict` is also the short answer to a famous coding task, the **LRU cache**. The site has it as [a problem](#problem-lru-cache).

## Thrashing: when everything stands still

If all programs together need far more than the memory, each page that is loaded pushes out one that is needed next. The disk works, the processor waits, nothing moves on. This is **thrashing**. Starting *more* programs makes it worse. The cure: fewer programs at once, or more memory.

On servers, the system often does not let it get that far: Linux has the **OOM killer** ("out of memory"), which ends a process. In Kubernetes, a container over its memory limit is killed, and you see `OOMKilled` and exit code 137.

## Stack and heap

This question comes together with memory nearly always:

| | Stack | Heap |
| --- | --- | --- |
| What is there | Local variables and calls | Objects that live longer |
| Order | Last in, first out | Any |
| Speed | Very fast, only a pointer moves | Slower, a free place must be found |
| Cleaned up | Automatically at the end of the function | By you (C), or by the garbage collector (Python, Go) |
| Typical error | Stack overflow by endless recursion | Memory leak: nobody lets go |

## In real work

- **"The container uses more and more memory."** In Python, a leak is mostly a list or a dictionary that only grows, such as a cache without a limit. Look for that first.
- **Loading large models:** programs such as llama.cpp can map a model file into memory (`mmap`). The file looks like memory, and pages are loaded when they are first used. Two processes with the same file share the pages. A model larger than the free memory "works", but every word causes page faults. Now you know why it is slow.
- **Databases** keep often-used pages in a buffer cache with a rule like LRU. It is the same idea one floor higher.

## In the interview: how it sounds

**Interviewer:** "What happens at a page fault?"

**You:** "The program uses an address, and the MMU finds that the page is not in memory. It raises an exception, so the kernel takes over. The kernel checks whether the address belongs to the process. If not, it is a segmentation fault. If yes, it finds a free frame, and if there is none, it chooses a page to throw out and writes it to disk if it was changed. Then it loads the page, updates the page table, and repeats the instruction. The program notices nothing except time. While the disk is working, another thread gets the core."

## Common mistakes

| Mistake | Better |
| --- | --- |
| "Virtual memory is memory on the disk" | It is a separate address space for each process. Swapping to disk is only one use of it |
| Page fault = error | It is normal. A segmentation fault is an error |
| Page and frame are the same | Page: piece of the address space. Frame: place in real memory |
| "LRU is the best rule" | It is a good guess. The best possible rule would need the future |
| "Free memory should be large" | Unused memory is wasted. Linux uses it as a cache for files and gives it back when needed |

## Task against the clock

On paper: the pages 7, 0, 1, 2, 0, 3, 0, 4, 2, 3 are used, with room for 3. Count the faults with FIFO, LRU and the best possible rule. Then translate the address 13,000 with pages of 4 KB, if page 3 is in frame 6.

```task
minutes: 12
- [2] FIFO: 9 faults
- [2] LRU: 8 faults
- [2] Best possible: 6 faults
- [2] Page 3, offset 712, real address 25,288
- [1] I drew the content of the memory after each step
- [1] I can say in one sentence why the best possible rule cannot be built
```

## Exercises

1. How many bits of a 32-bit address are the offset with 4 KB pages, and how many pages can there be?
2. Add the best possible rule to `faults`, and check it with the list 7, 0, 1, 2, 0, 3, 0, 4, 2, 3.
3. This loop is several times slower in C if the two loops are swapped. Why? `for row: for column: sum += table[row][column]`
4. A Python service in Kubernetes is restarted every night at about 3 o'clock with exit code 137. How do you search?

<details><summary>Solution to exercise 1</summary>

4 KB = 2¹², so 12 bits are the offset. 20 bits remain, so 2²⁰, about one million pages, which together are 4 GB. With 64-bit systems, one flat table would be huge, so tables have several levels, and empty parts take no room.
</details>

<details><summary>Solution to exercise 2</summary>

```python
def best_faults(pages, room):
    memory, count = set(), 0
    for i, page in enumerate(pages):
        if page in memory: continue
        count += 1
        if len(memory) == room:
            def next_use(p):
                return pages.index(p, i) if p in pages[i:] else float("inf")
            memory.remove(max(memory, key=next_use))  # needed latest, or never again
        memory.add(page)
    return count

print(best_faults([7, 0, 1, 2, 0, 3, 0, 4, 2, 3], 3), best_faults([1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5], 3))
```

```text
6 7
```
</details>

<details><summary>Solution to exercise 3</summary>

In C, a row lies in memory piece after piece. Going along the row uses neighbours, and the processor loads 64 bytes at once into its cache. Going down a column jumps far with each step, so nearly every access misses the cache, and for large tables the TLB as well. This is spatial locality. The same is true for NumPy arrays.
</details>

<details><summary>Solution to exercise 4</summary>

137 = 128 + 9: the process was ended by signal 9, typically because it used more memory than its limit. Check with `kubectl describe pod` whether it says `OOMKilled`. Then ask what happens at 3 o'clock: a report that loads a whole table? Look at the memory curve. A slow rise all day means a leak, a sudden jump means one large job. For the job: read in portions. For the leak: compare two snapshots with `tracemalloc`. Raising the limit only moves the time.
</details>

## Read the source

[Memory management in the Linux documentation](https://docs.kernel.org/admin-guide/mm/concepts.html) explains these ideas in a few pages.

```questions
[B] What is virtual memory?
Each process gets its own address space. The hardware translates its pages to frames in real memory with a page table. This separates processes, makes memory simple to use, and allows more memory to be promised than exists.
[B] What is a page fault?
The process uses a page that is not in real memory at the moment. The kernel loads it, updates the table and repeats the instruction. It is normal and not an error.
[B] What is the difference between stack and heap?
The stack holds local variables and calls, in order, and cleans itself up at the end of a function. The heap holds objects that live longer and must be freed by the program or a garbage collector.
[B] What is the difference between a page and a frame?
A page is a piece of a process's address space. A frame is a place of the same size in real memory.
[I] What is the TLB?
A small and very fast cache in the processor for the latest translations from page to frame. Without it, every access would need several extra looks into the page table.
[I] How does LRU work, and why is it only approximated in operating systems?
It throws out the page that was not used for the longest time. An exact version would have to note the time of every memory access, which is too expensive, so systems use marks that the hardware sets.
[I] What is Belady's anomaly?
With FIFO, more frames can cause more page faults. It does not happen with LRU or the optimal rule.
[I] What is thrashing?
The programs need more pages than fit, so pages are thrown out just before they are needed again. The system is busy with loading and hardly does any work.
[A] What happens in memory after fork, and what does it mean for Redis or for Python workers?
Both processes share all pages, marked read-only, and a page is copied only when one side writes to it. Redis uses this for snapshots, so heavy writing during a snapshot can nearly double its memory. In Python, even reading changes reference counters, so shared pages get copied over time.
[A] What does mmap do, and when is it good?
It maps a file into the address space, so that reading memory reads the file, page by page, on first use. It is good for large files that are read in parts or shared by several processes. The price: each first access can be a page fault, and errors of the disk appear as signals.
```

```quiz
[
  {"q": "Pages have 4096 bytes. In which page is the address 10,000?", "options": ["Page 1", "Page 2", "Page 3"], "answer": 1, "why": "10,000 / 4096 = 2.44, so page 2 with offset 1808."},
  {"q": "A program uses an address that does not belong to it. What happens?", "options": ["A page fault, then it goes on", "A segmentation fault", "The TLB is emptied"], "answer": 1, "why": "The kernel sees that the address is not in the process's space and ends the program."},
  {"q": "The disk is busy, the processor is idle, and everything is slow. What is likely?", "options": ["Thrashing", "A race condition", "Aging"], "answer": 0, "why": "Pages are loaded and thrown out all the time."}
]
```
