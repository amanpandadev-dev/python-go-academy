The internet makes no promises. A packet can get lost, arrive twice, or overtake another one. Yet your downloads are complete and your messages arrive in order. The program that makes this possible is **TCP**, and it runs in the operating system of nearly every device you own.

Interviewers love TCP, because it can be asked at every level: "What is the three-way handshake?" for a first job, "Why do we have thousands of connections in TIME_WAIT?" for a senior.

> **In one sentence:** "TCP connects two programs, numbers every byte, repeats what was not confirmed, and closes each direction separately."

## Break it yourself

First press **Restart** and **Next** to see a perfect connection. Then lose something: press an arrow, or one of the buttons below. TCP will repair it. Find out *how it noticed*.

```visual
tcp
```

Waiting times are drawn shorter than they are. The sequence numbers start at 0, as in Wireshark. Real connections start at a number that is hard to guess.

## The problem it solves

IP is like sending single postcards. Each is delivered "if possible". For a video call that may be fine: a lost picture is old after a moment. For a bank transfer, an email or a program file, it is not. One missing byte makes the file useless.

Every application could solve this alone: number the pieces, confirm them, repeat the lost ones, slow down when the network is full. TCP does it once, for all.

**An analogy.** You dictate a long text by phone over a bad line. First you make sure that you hear each other. You read numbered sentences. Your friend says from time to time "I have everything up to 12". If you hear "I have everything up to 12" again and again, although you are already at 16, you know that 13 got lost, and you repeat it. At the end you say "that was all", your friend says "okay", perhaps adds something, and says "that was all from me, too".

## Part 1: connecting

| Message | From | Meaning |
| --- | --- | --- |
| SYN, seq 0 | Client | "I want to talk. I start counting at 0." |
| SYN-ACK, seq 0, ack 1 | Server | "Fine, I heard you. *I* start counting at 0." |
| ACK, ack 1 | Client | "I heard you, too." |

**Why three messages, not two?** Each side must learn that the other one heard its starting number. The server's SYN-ACK does two jobs at once, so four messages become three. With only two, the server would not know whether its answer arrived. An old, delayed SYN could make it open a connection that nobody wants.

The SYN counts as one byte, although it carries no data. That is why the ACK says 1, not 0.

The cost: one full round trip before the client may send. You saw this in the lesson about the URL.

## Part 2: sending

TCP sees your data as a **stream of bytes**, and each byte has a number. The receiver confirms with the number of the byte that it *expects next*. "ack 301" means "I have everything up to 300".

This confirmation is **cumulative**. Lose one ACK in the picture: nothing happens, because the next one says the same and more.

Here is the receiver's work as a program:

```python
class Receiver:
    def __init__(self, start=1):
        self.next, self.waiting, self.text = start, {}, ""

    def segment(self, seq, data):
        if seq >= self.next:
            self.waiting[seq] = data                  # keep it, even if it came too early
        while self.next in self.waiting:              # hand over everything without a gap
            piece = self.waiting.pop(self.next)
            self.text += piece
            self.next += len(piece)
        return self.next                              # this is the ACK

r = Receiver()
for seq, data in [(1, "The "), (9, "brown "), (15, "fox "), (5, "tea "), (5, "tea ")]:
    print(f"got seq {seq:2} {data!r:9} -> ack {r.segment(seq, data):2}   ready: {r.text!r}")
```

```text
got seq  1 'The '    -> ack  5   ready: 'The '
got seq  9 'brown '  -> ack  5   ready: 'The '
got seq 15 'fox '    -> ack  5   ready: 'The '
got seq  5 'tea '    -> ack 19   ready: 'The tea brown fox '
got seq  5 'tea '    -> ack 19   ready: 'The tea brown fox '
```

Line by line: the pieces 9 and 15 come too early, so they wait, and the ACK stays at 5. When piece 5 arrives, the gap closes and the ACK jumps to 19. The last line is a **duplicate**, and it does no harm. Order and completeness come from numbers, not from luck.

### How does the sender notice a loss?

In two ways. You can see both in the picture:

1. **Repeated ACKs.** Lose piece 1. The server gets the pieces 2 to 5 and says each time "I still need 1". After **three** repeated ACKs, the client sends the piece again at once. This is **fast retransmit**.
2. **The timer.** Lose piece 4. Only one piece follows it, so there are not enough repeated ACKs. The client must wait until its timer rings. That takes much longer.

The timer adapts to the measured round trip time. After each failure it doubles, so that a network in trouble is not flooded. This is **exponential backoff**, the same idea that you use for retries of API calls.

(Modern systems also use *selective ACKs*, which list exactly what arrived, and cleverer timers, so they repair the second case faster than the picture shows.)

### How fast may it send?

Two limits, and the smaller one counts:

- **Flow control** protects the *receiver*. It says in each ACK how much free space it has: the **receive window**.
- **Congestion control** protects the *network*. The sender starts small, grows quickly, and slows down when packets get lost: the **congestion window**.

```python
import math

def round_trips(size, first=10, segment=1460):
    """How many round trips until everything is sent, if the window doubles each time (slow start)?"""
    packets, window, trips = math.ceil(size / segment), first, 0
    while packets > 0:
        packets -= window
        window *= 2
        trips += 1
    return trips

for name, size in [("small page", 14_000), ("page of 100 KB", 100_000), ("photo of 2 MB", 2_000_000)]:
    n = round_trips(size)
    print(f"{name:15} {n} round trips = {n * 100} ms at 100 ms each")
```

```text
small page      1 round trips = 100 ms at 100 ms each
page of 100 KB  3 round trips = 300 ms at 100 ms each
photo of 2 MB   8 round trips = 800 ms at 100 ms each
```

A new connection is slow because TCP does not know the network yet. That is one more reason to keep connections open, and why some websites try to fit the most important part into the first 14 KB. (This is a simple model without losses.)

## Part 3: closing

A TCP connection is two one-way streets. Each side closes its own:

1. The client sends **FIN**: "I have nothing more to say." Like the SYN, it counts as one byte.
2. The server confirms. It may still send the rest of its answer.
3. When the server is ready, it sends its own **FIN**.
4. The client confirms, and then **waits**: this is the state **TIME-WAIT**.

Often the server has nothing more to say, and puts steps 2 and 3 into one message. Then you see three packets, not four. Both are correct.

**Why wait?** Lose the last ACK in the picture. The server repeats its FIN, and the waiting client can answer again. If the client had already forgotten everything, the server would get an error. The second reason: old, delayed packets of this connection must die before a new connection with the same addresses and ports starts. The standard says to wait twice the maximum lifetime of a packet. Linux waits 60 seconds.

**Who waits? The side that closes first.** This is the detail that shows whether somebody understood it.

## The most important consequence for your code

TCP delivers a stream, **not messages**. If you send twice, the other side may read once and get everything together, or read three times. This program shows it on your own computer:

```python
# env: local
import socket, struct, threading, time

listener = socket.create_server(("127.0.0.1", 0))

def client():
    with socket.create_connection(listener.getsockname()) as s:
        s.sendall(b"PAY 100")
        s.sendall(b"PAY 250")                         # two sends ...

threading.Thread(target=client).start()
conn, _ = listener.accept()
time.sleep(0.2)
print("one recv got:", conn.recv(1024))               # ... and one read gets both

# The cure: send the length first, then the message.
def send_message(s, data):
    s.sendall(struct.pack("!I", len(data)) + data)

def exactly(s, n):
    data = b""
    while len(data) < n:
        piece = s.recv(n - len(data))
        if not piece:                                 # empty means: the other side has closed
            raise ConnectionError("closed in the middle of a message")
        data += piece
    return data

def read_message(s):
    return exactly(s, struct.unpack("!I", exactly(s, 4))[0])

a, b = socket.socketpair()
for text in (b"PAY 100", b"PAY 250"):
    send_message(a, text)
print("with lengths:", read_message(b), read_message(b))
```

```text
one recv got: b'PAY 100PAY 250'
with lengths: b'PAY 100' b'PAY 250'
```

- `recv(1024)` means "give me *up to* 1024 bytes", never "one message".
- `sendall` repeats until everything is handed to the operating system. Plain `send` may send only a part.
- An empty result from `recv` is not "nothing yet". It means that the other side has sent its FIN.
- HTTP solves the same problem with `Content-Length`.

## The same in Go

```go
package main

import (
	"bufio"
	"encoding/binary"
	"fmt"
	"io"
	"net"
)

func send(w io.Writer, text string) error {
	if err := binary.Write(w, binary.BigEndian, uint32(len(text))); err != nil {
		return err
	}
	_, err := io.WriteString(w, text)
	return err
}

func read(r io.Reader) (string, error) {
	var n uint32
	if err := binary.Read(r, binary.BigEndian, &n); err != nil {
		return "", err // io.EOF here means: closed cleanly between two messages
	}
	data := make([]byte, n)
	_, err := io.ReadFull(r, data) // waits for exactly n bytes
	return string(data), err
}

func main() {
	a, b := net.Pipe() // two connected ends, in memory
	go func() { send(a, "PAY 100"); send(a, "PAY 250"); a.Close() }()
	in := bufio.NewReader(b)
	for {
		text, err := read(in)
		if err != nil {
			fmt.Println("end:", err)
			return
		}
		fmt.Println(text)
	}
}
```

```text
PAY 100
PAY 250
end: EOF
```

In a real server, also refuse a length that is too large. Otherwise one bad client can make you reserve 4 GB of memory.

## TIME-WAIT in real work

A service opens a new connection to the same database for every request and closes it. Each closed connection blocks one local port for 60 seconds. Is that a problem?

```python
ports = 60999 - 32768 + 1                             # the usual range on Linux for outgoing connections
seconds = 60
print(ports, "ports, so at most", ports // seconds, "new connections per second to one address")
```

```text
28232 ports, so at most 470 new connections per second to one address
```

Above this rate, connecting fails with "cannot assign requested address". The cure is not to shorten TIME-WAIT. It is a **connection pool**: open a few connections and use them again. That also saves the handshake.

To see the states on a Linux machine (these two commands were not run for this lesson):

```bash
ss -tan state time-wait | wc -l      # how many are waiting
ss -tan state close-wait             # these are often a bug in YOUR program
```

**CLOSE-WAIT** is different: the other side has closed, and *your* program has not called `close()` yet. If this number grows, your code forgets to close connections.

## In the interview: how it sounds

**Interviewer:** "We see 25,000 sockets in TIME_WAIT on our API server. Is that bad?"

**You:** "Not by itself. TIME-WAIT is normal for the side that closes first, and it costs little memory. I would ask who closes and to whom. If these are outgoing connections to one database, we are close to running out of local ports, because each blocks one for a minute. Then the real cause is that we open a connection per request, and I would use a pool or keep-alive. If I saw CLOSE-WAIT instead, I would look for a missing `close()` in our code."

## Common mistakes

| Mistake | Better |
| --- | --- |
| "TCP guarantees delivery" | It guarantees order and no gaps *or* an error. If the cable is cut, nothing arrives |
| "An ACK means the other program has processed it" | It means that the other *operating system* has it. For payments you need an answer from the application |
| One `recv` = one message | Use lengths or separators, and read in a loop |
| "Four packets are always needed to close" | Often three, when ACK and FIN travel together |
| "TIME-WAIT is on the server" | It is on the side that closes first |
| Mixing up flow and congestion control | Flow: the receiver is full. Congestion: the network is full |

## Task against the clock

Without looking: draw the whole life of a connection that sends one request of 100 bytes. Write the sequence and ACK numbers on the arrows, and the states on both sides. Then explain what happens if the last ACK is lost.

```task
minutes: 12
- [2] SYN, SYN-ACK, ACK with the right directions
- [2] ack = seq + 1 for the SYN, because it counts as one byte
- [1] Data 1-100 is confirmed with ack 101
- [2] FIN and ACK for each direction
- [1] The side that closes first is in TIME-WAIT
- [1] Last ACK lost: the FIN is repeated, and TIME-WAIT answers
- [1] I said why there are three messages at the start, not two
```

## Exercises

1. A sender has sent the bytes 1 to 600 in pieces of 100. It gets these ACKs: 101, 201, 201, 201, 201. What was lost, what does it do, and which ACK will come next?
2. Write `split_lines(chunks)`: it gets pieces of a stream as bytes, cut at any place, and returns whole messages that end with `\n`.
3. When would you choose UDP? Name three examples, with a reason for each.
4. A colleague says: "The ACK came, so the order is saved." Explain what can still go wrong.

<details><summary>Solution to exercise 1</summary>

The piece 201-300 was lost. The first `ack 201` is normal: it confirms the piece 101-200. The three repeats were caused by the pieces 301, 401 and 501, which arrived too early. Three repeats mean fast retransmit, so the sender sends 201-300 again at once. The receiver has kept the later pieces, so the next ACK is 601.
</details>

<details><summary>Solution to exercise 2</summary>

```python
def split_lines(chunks):
    messages, rest = [], b""
    for chunk in chunks:
        rest += chunk
        *whole, rest = rest.split(b"\n")              # the last part has no end yet
        messages += whole
    return messages, rest

print(split_lines([b"PAY 1", b"00\nPAY 250\nPA", b"Y 7\nPAY"]))
```

```text
([b'PAY 100', b'PAY 250', b'PAY 7'], b'PAY')
```

The `rest` is important. At the end of the stream, a rest that is not empty means that the connection broke in the middle of a message.
</details>

<details><summary>Solution to exercise 3</summary>

**Video calls:** a repeated picture would come too late. **DNS:** one small question and one small answer, where a handshake would cost more than the work itself. **Games:** the newest position replaces the old one. A fourth: **QUIC**, the base of HTTP/3, builds its own reliable streams on top of UDP, so that it can improve without waiting for new operating systems.
</details>

<details><summary>Solution to exercise 4</summary>

The ACK comes from the operating system of the server. The program may not have read the data yet, it may crash, or the database may refuse the order. Only an answer from the application, sent after the order was stored, counts. And if this answer gets lost, the client does not know what happened. So it sends the order again with the same **idempotency key**, and the server recognizes it.
</details>

## Read the source

[TCP, RFC 9293](https://www.rfc-editor.org/rfc/rfc9293.html) (the current standard, it replaced RFC 793), [the timer, RFC 6298](https://www.rfc-editor.org/rfc/rfc6298.html), [congestion control and fast retransmit, RFC 5681](https://www.rfc-editor.org/rfc/rfc5681.html).

```questions
[B] Describe the three-way handshake.
The client sends SYN with its starting number. The server answers SYN-ACK: it confirms this number and sends its own. The client confirms with ACK. After that, both know that the other side can send and receive.
[B] What is the difference between TCP and UDP?
TCP has a connection, delivers bytes in order and without gaps, and controls its speed. UDP sends single packets without any of that, so it is simpler and has less delay. TCP suits files and web pages, UDP suits calls, games and DNS.
[B] What is an ACK number?
The number of the next byte that the receiver expects. It confirms everything before it.
[B] Which side is in TIME-WAIT?
The side that closed first.
[I] Why does the handshake need three messages, not two?
Both sides must know that the other one received their starting number. With two messages the server could not know this, and an old, delayed SYN could open a connection that nobody wants.
[I] How does TCP notice a lost packet?
Through three repeated ACKs, which lead to an immediate repeat, or through a timer that depends on the measured round trip time and doubles after each failure.
[I] Why does TIME-WAIT exist?
So that the last ACK can be repeated if it gets lost, and so that old packets of this connection cannot appear in a new one with the same addresses and ports.
[I] What is the difference between flow control and congestion control?
Flow control protects the receiver: it announces how much it can take. Congestion control protects the network: the sender guesses from losses and delays how much fits. The smaller window counts.
[A] A server has thousands of sockets in CLOSE-WAIT. What is wrong?
The other sides have closed, but the server's own program never calls close. Usually a code path, often the error path, forgets it. Fix the code. Changing kernel settings does not help.
[A] What is head-of-line blocking in TCP, and how does HTTP/3 avoid it?
TCP hands over bytes only in order. If one packet is lost, all later data waits, even when it belongs to a different request on the same HTTP/2 connection. QUIC numbers each stream on its own, so a loss stops only the stream that it belongs to.
```

```quiz
[
  {"q": "The receiver has the bytes 1-200 and 301-400. Which ACK does it send?", "options": ["ack 401", "ack 201", "ack 301"], "answer": 1, "why": "It names the next byte that it needs. The later piece waits."},
  {"q": "What does conn.recv(1024) return?", "options": ["Exactly one message", "Exactly 1024 bytes", "Between 1 and 1024 bytes, or nothing if the other side has closed"], "answer": 2, "why": "TCP is a stream. Message borders are your job."},
  {"q": "Your client opens and closes 1,000 connections per second to one server and starts to fail. What is the best cure?", "options": ["A connection pool", "Switching off TIME-WAIT", "UDP"], "answer": 0, "why": "Reusing connections saves ports and handshakes."},
  {"q": "The handshake's last ACK is lost, but the client's data arrives. What happens?", "options": ["The connection fails", "The data confirms the same thing, so all is well", "The client waits one minute"], "answer": 1, "why": "Every segment after the SYN carries an ACK number. Try it in the picture by losing that arrow."}
]
```
