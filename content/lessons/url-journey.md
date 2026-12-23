You type `https://shop.example/tea` and press Enter. Less than half a second later, a page about tea is on the screen. In between, your computer asked a stranger for directions, shook hands with a machine far away, checked an identity card, agreed on a secret, asked a question and painted the answer.

This is one of the most popular interview questions, because there is something in it for everybody. A beginner can name five steps. An experienced engineer can talk for thirty minutes. After this lesson you can do the first, and you know where to go deeper.

> **In one sentence:** "The browser turns the name into an address with DNS, opens a TCP connection, secures it with TLS, sends an HTTP request, and draws the HTML that comes back."

## The whole journey in one picture

Press **Next** to go through it. Then move the slider and watch which parts grow.

```visual
url-journey
```

Did you notice? When the server is far away, almost everything grows, although the server itself is not slower. **Distance is paid for in round trips.** Remember this sentence. It explains most of web performance.

## The problem it solves

Two computers that have never met must exchange a page, over cables that belong to other people, where messages get lost and strangers can listen. No single program could handle all of that well. So the work is cut into small jobs, and each job has its own rules, called a **protocol**:

| Job | Protocol | Question that it answers |
| --- | --- | --- |
| Find the address | DNS | Where is `shop.example`? |
| Deliver everything, in order | TCP | Did you get all pieces? |
| Keep it secret and check who it is | TLS | Are you really this shop? |
| Ask and answer | HTTP | May I have the page `/tea`? |

**An analogy.** You want to order a cake by phone. You look up the bakery's number (DNS). You dial, somebody answers, you say hello (TCP). You make sure that you really reached your bakery, and you speak so that nobody on the bus understands you (TLS). Then you order, and get an answer (HTTP). Finally, you unpack the cake at home (drawing the page).

## Step 0: the browser reads what you typed

A URL has parts, and each part is used by a different step.

```python
from urllib.parse import urlsplit, parse_qs

url = urlsplit("https://shop.example/tea?sort=price&page=2#reviews")
print("scheme  ", url.scheme)                       # which protocol, and the usual port
print("host    ", url.hostname)                     # goes to DNS, to TLS and into the Host header
print("port    ", url.port or {"https": 443, "http": 80}[url.scheme])
print("path    ", url.path)                         # goes into the HTTP request
print("query   ", parse_qs(url.query))
print("fragment", url.fragment)                     # stays in the browser!
```

```text
scheme   https
host     shop.example
port     443
path     /tea
query    {'sort': ['price'], 'page': ['2']}
fragment reviews
```

Line by line:

- `scheme` says how to talk. For `https`, the port is 443 if nothing else is written.
- `hostname` is the only part that DNS needs.
- `path` and `query` say *which* page you want.
- `fragment`, the part after `#`, is **never sent to the server**. The browser uses it to jump to a place in the page. Interviewers like this detail.

Before it uses the network, the browser checks whether it needs the network at all. Perhaps the page is in its cache and still fresh. Perhaps a connection to this server is still open.

## Step 1: DNS, from the name to a number

Computers find each other by numbers, called IP addresses, such as `203.0.113.7`. DNS is the phone book.

The answer may be known already, so caches are asked first, from near to far: the browser, the operating system, then the **resolver**, often a server of your internet provider. Only if the resolver does not know, it asks the real owners of the information, from right to left in the name: the root servers ("who knows about `.example`?"), the servers of `.example` ("who knows about `shop.example`?"), and finally the shop's own name server.

```python
import time

class Resolver:
    """A cache in front of a slow question, with an expiry time for each answer."""
    def __init__(self, ask, now=time.monotonic):
        self.ask, self.now, self.cache = ask, now, {}

    def lookup(self, name):
        if name in self.cache:
            address, valid_until = self.cache[name]
            if self.now() < valid_until:
                return address, "from the cache"
        address, ttl = self.ask(name)                # the slow way, over the network
        self.cache[name] = (address, self.now() + ttl)
        return address, f"asked, valid for {ttl} s"

clock = [0]                                          # a clock that we move by hand
r = Resolver(lambda name: ("203.0.113.7", 300), now=lambda: clock[0])
for t in (0, 100, 299, 300):
    clock[0] = t
    print(f"second {t:3}:", *r.lookup("shop.example"))
```

```text
second   0: 203.0.113.7 asked, valid for 300 s
second 100: 203.0.113.7 from the cache
second 299: 203.0.113.7 from the cache
second 300: 203.0.113.7 asked, valid for 300 s
```

The number 300 is the **TTL**, the time to live. The owner of the name chooses it. A long TTL means fewer questions. A short TTL means that a move to a new server is noticed quickly. That is why engineers *lower the TTL some days before* they move a website.

## Step 2: TCP, "can you hear me?"

Now the browser knows the address and opens a connection: SYN, SYN-ACK, ACK. This is the famous three-way handshake, and it costs one round trip before the browser may send anything useful. The lesson about TCP later in this track shows it in detail.

## Step 3: TLS, "prove who you are"

Anybody could stand between you and the shop. TLS solves three problems at once:

1. **Identity.** The server shows a certificate: "I am `shop.example`", signed by an organization that your browser trusts.
2. **Secrecy.** Both sides calculate a shared key from numbers that they exchange. A listener sees the numbers but cannot calculate the key.
3. **No changes on the way.** Each piece carries a check value that only the holder of the key can produce.

With TLS 1.3 this needs one round trip. With TLS 1.2 it needed two. (Older articles call RFC 8446 the standard for TLS 1.3. Since July 2026 it is [RFC 9846](https://www.rfc-editor.org/rfc/rfc9846.html), with the same version number.)

## Step 4: HTTP, the real question

Everything until now was preparation. Now the browser sends text. Really: HTTP/1.1 is text that you could type yourself. This example starts a small server on your own computer and talks to it without any HTTP library.

```python
# env: local
import http.server, socket, threading

class Tea(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        body = b"<h1>Tea</h1>" if self.path == "/tea" else b"not here"
        self.send_response_only(200 if self.path == "/tea" else 404)
        self.send_header("Content-Type", "text/html")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def log_message(self, *args): pass

server = http.server.HTTPServer(("127.0.0.1", 0), Tea)      # port 0: take any free port
threading.Thread(target=server.serve_forever, daemon=True).start()

with socket.create_connection(server.server_address) as s:  # TCP: connect
    s.sendall(b"GET /tea HTTP/1.1\r\nHost: shop.example\r\nConnection: close\r\n\r\n")
    answer = b""
    while piece := s.recv(4096):                            # read until the server closes
        answer += piece
print(answer.decode())
server.shutdown()
```

```text
HTTP/1.0 200 OK
Content-Type: text/html
Content-Length: 12

<h1>Tea</h1>
```

- The first line of the request holds the **method** (`GET`), the path and the version.
- The `Host` line is necessary because one server, at one address, often serves hundreds of websites.
- An **empty line** ends the headers.
- The answer starts with a **status code**. 2xx: it worked. 3xx: go somewhere else. 4xx: *you* made a mistake. 5xx: *the server* made a mistake. (The answer says `HTTP/1.0` because Python's small test server speaks the older version by default.)

HTTP/2 sends the same information in a compact binary form, with many questions at once on one connection. HTTP/3 does this on top of QUIC, which saves the separate TCP handshake.

On the server's side, the request often passes more stations: a CDN near the user, a load balancer, the application, a cache, a database. In a design interview, this is the place to go deeper.

## Step 5: drawing the page

The browser reads the HTML from top to bottom and builds a tree of elements, the DOM. It finds links to styles, scripts and pictures and asks for them, over the connection that is already open. With the styles it calculates where everything goes, and paints. A script in the `<head>` without `defer` stops the reading until it is loaded. That is why it makes pages slow.

## How long does it take?

Here is the calculation behind the picture. This is an answer with numbers, and few candidates give one.

```python
def first_answer(rtt, dns=20, server=40, tls_trips=1, known=False, open_already=False):
    """Milliseconds until the first byte of the page arrives."""
    if open_already:
        return rtt + server
    return (0 if known else dns) + rtt + tls_trips * rtt + rtt + server

for place, rtt in [("Same city", 10), ("Mumbai - Singapore", 60), ("Mumbai - New York", 200)]:
    print(f"{place:20} new: {first_answer(rtt):4} ms   TLS 1.2: {first_answer(rtt, tls_trips=2):4} ms   connection open: {first_answer(rtt, open_already=True):4} ms")
```

```text
Same city            new:   90 ms   TLS 1.2:  100 ms   connection open:   50 ms
Mumbai - Singapore   new:  240 ms   TLS 1.2:  300 ms   connection open:  100 ms
Mumbai - New York    new:  660 ms   TLS 1.2:  860 ms   connection open:  240 ms
```

The round trip times are typical orders of magnitude, not measurements. To New York, 600 of the 660 ms are waiting for light and cables. A faster server would save almost nothing. What helps: a server closer to the user (a CDN), fewer round trips (TLS 1.3, HTTP/3), and connections that stay open.

## In real work

When "the website is slow", engineers walk through exactly this list. `curl` shows the time of each step. Try it in your own terminal. (It was not run for this lesson, so no output is shown.)

```bash
curl -o /dev/null -s -w "dns %{time_namelookup}  tcp %{time_connect}  tls %{time_appconnect}  first byte %{time_starttransfer}  total %{time_total}\n" https://example.com/
```

The numbers are seconds since the start. A large first number: DNS. A large gap between `tcp` and `tls`: distance or TLS. A large gap before `first byte`: the server is thinking.

## In the interview: how it sounds

**Interviewer:** "What happens when I type a URL and press Enter?"

**You:** "Shall I give the overview first, and then go deeper where you like? The browser splits the URL and checks its cache. It gets the IP address from DNS. It opens a TCP connection, one round trip, and a TLS session, one more with version 1.3. Then it sends the HTTP request, and the server answers with HTML. The browser builds the page and loads styles, scripts and images over the same connection. For a far server, most of the time is round trips, not work. Where should I go deeper?"

This takes forty seconds. You offered a plan, gave numbers, and let the interviewer choose. If you start with "the keyboard sends an interrupt", you lose ten minutes before the interesting part.

## Common mistakes

| Mistake | Better |
| --- | --- |
| Forgetting TLS | Almost every site uses https. It belongs between TCP and HTTP |
| "DNS asks the root server each time" | Caches answer nearly all questions |
| "The browser sends the URL to the server" | It sends the path and the Host header. The `#` part never leaves the browser |
| "HTTPS hides everything" | Others still see the IP address, and usually the host name in the TLS greeting |
| Talking for ten minutes without a pause | Overview in one minute, then ask where to go deeper |

## Task against the clock

Explain aloud, to a friend or a recording, what happens when you open `https://news.example/today` for the first time, and then what is different when you open a second article one minute later. Then open the scoring sheet.

```task
minutes: 8
- [1] I gave an overview before any detail
- [2] DNS: name to address, and I mentioned caches
- [2] TCP handshake before TLS, and TLS before HTTP
- [1] TLS: identity **and** encryption
- [1] The request has a method, a path and a Host header
- [1] A status code, with one example
- [1] The browser loads more files after the HTML
- [2] Second article: no DNS, no TCP, no TLS, because the connection is still open
- [1] I named round trips as the main cost
```

## Exercises

1. Which parts of `https://shop.example:8443/tea?page=2#top` does DNS see? Which does the server see?
2. Write a function `parse_response(text)` that splits an HTTP/1.1 answer into status code, headers and body. Header names must work in any case.
3. A team moves its website to a new server on Saturday. The DNS TTL is 86,400. What will happen, and what should they do?
4. A page needs 1 HTML file and then 30 small images. The round trip is 100 ms. Estimate the time for the images with one request after the other, with 6 connections at the same time, and with all requests at once. Ignore the server's work and the setup of connections.

<details><summary>Solution to exercise 1</summary>

DNS sees only `shop.example`. The server sees the path and the query, `/tea?page=2`, and in the Host header `shop.example:8443`. The port is used for the TCP connection. `#top` stays in the browser.
</details>

<details><summary>Solution to exercise 2</summary>

```python
def parse_response(text):
    head, _, body = text.partition("\r\n\r\n")            # the empty line
    first, *lines = head.split("\r\n")
    version, code, *reason = first.split(" ", 2)
    headers = {}
    for line in lines:
        name, _, value = line.partition(":")
        headers[name.strip().lower()] = value.strip()
    return int(code), headers, body

code, headers, body = parse_response("HTTP/1.1 404 Not Found\r\nContent-Type: text/plain\r\nX-Time: 10:30\r\n\r\nno tea")
print(code, headers, body)
```

```text
404 {'content-type': 'text/plain', 'x-time': '10:30'} no tea
```

`partition(":")` cuts only at the first colon, so a value such as `10:30` stays whole. `split(":")` would break it. That is the bug most people write first.
</details>

<details><summary>Solution to exercise 3</summary>

86,400 seconds are one day. Resolvers that asked on Saturday morning may send people to the old server until Sunday. The team should lower the TTL to, for example, 300 at least one day before the move, wait until the old answers have expired, then move. The old server should keep running for some days, and later the TTL can go up again.
</details>

<details><summary>Solution to exercise 4</summary>

```python
import math
rtt, images = 100, 30
for name, at_once in [("one after the other", 1), ("6 connections", 6), ("all at once", images)]:
    print(f"{name:20} {math.ceil(images / at_once) * rtt} ms")
```

```text
one after the other  3000 ms
6 connections        500 ms
all at once          100 ms
```

Browsers open about 6 connections per host with HTTP/1.1. HTTP/2 sends all questions over one connection. In reality the bandwidth also sets a limit.
</details>

## Read the source

The standards are readable, at least their introductions: [DNS, RFC 1034](https://www.rfc-editor.org/rfc/rfc1034.html), [TCP, RFC 9293](https://www.rfc-editor.org/rfc/rfc9293.html), [TLS 1.3, RFC 9846](https://www.rfc-editor.org/rfc/rfc9846.html), [HTTP, RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html), [HTTP/3, RFC 9114](https://www.rfc-editor.org/rfc/rfc9114.html).

```questions
[B] What does DNS do?
It translates a host name such as `shop.example` into an IP address. Answers are cached for the time that the owner sets, the TTL.
[B] In which order do DNS, TLS, HTTP and TCP happen?
DNS, TCP, TLS, HTTP. You need the address before you can connect, the connection before you can secure it, and the secure channel before you ask.
[B] What do the status codes 200, 301, 404 and 500 mean?
200: it worked. 301: moved for good, here is the new address. 404: the page does not exist. 500: the server had an internal error.
[B] What is the difference between http and https?
https is HTTP inside TLS. The content is encrypted, changes on the way are noticed, and the certificate shows that you talk to the real server. The usual port is 443 instead of 80.
[I] Why is the second page of the same website faster?
DNS, TCP and TLS are already done and the connection is still open, so only the request itself costs a round trip. Styles, scripts and images are often in the cache.
[I] Can somebody on the same Wi-Fi see which page you read over https?
Not the path or the content. They see the IP address and usually the host name, because the first TLS message normally names it in plain text. Encrypted Client Hello hides the name where both sides support it.
[I] What does a certificate prove, and who checks it?
That the holder of a certain key controls the host name. The browser checks the name, the dates and the chain of signatures up to an organization that it trusts.
[I] Why does a CDN make a page faster, even if the server is quick?
Connecting and asking cost several round trips. A CDN answers from a place close to the user, so each round trip is short, and many files need not be fetched from the origin at all.
[A] Your page takes 900 ms from Australia and 100 ms from Mumbai, where the server is. What do you do first?
Measure the steps, for example with curl or the browser's network tab. If DNS, TCP and TLS take most of the time, the problem is distance: use a CDN or a second region, TLS 1.3, HTTP/3, and keep connections open. If the first byte is slow in Mumbai as well, look at the server and its database.
[A] How does HTTP/3 save time compared with HTTP/2?
It runs on QUIC over UDP. The transport and the encryption handshake happen together, which saves one round trip on new connections. A lost packet also holds up only the stream that it belongs to, not all of them.
```

```quiz
[
  {"q": "Which part of a URL is never sent to the server?", "options": ["The path", "The query after ?", "The part after #", "The host name"], "answer": 2, "why": "The fragment is for the browser only."},
  {"q": "The server is far away: 200 ms per round trip. What helps most for a new visitor?", "options": ["A faster database", "A server close to the visitor", "Shorter HTML"], "answer": 1, "why": "Several round trips are needed before the first byte. Shorter trips make all of them cheaper."},
  {"q": "What does a DNS TTL of 300 mean?", "options": ["The site may be slow for 300 ms", "The answer may be cached for 300 seconds", "300 servers know the name"], "answer": 1, "why": "After that time the resolver asks again."},
  {"q": "With TLS 1.3, how many round trips does the TLS handshake of a new connection need?", "options": ["One", "Two", "Three"], "answer": 0, "why": "TLS 1.2 needed two."}
]
```
