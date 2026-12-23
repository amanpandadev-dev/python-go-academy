Your message "GET /tea" never travels alone. It is put into an envelope, that envelope into a bigger one, and that one into another. At each station on the way, somebody opens the outer envelope, reads it, and puts the rest into a new one. If you understand these envelopes, you understand most words that sound difficult in networking: port, IP address, router, switch, MTU.

> **In one sentence:** "Each layer has one job and adds its own header, so that you can change one layer, for example from cable to Wi-Fi, without touching the others."

## Wrap a message yourself

Press **Next** until the message is ready for the cable. Then press **Router** and see how far a router looks into it. (On port 443 the inside would be encrypted by TLS. Here it stays readable, so that you can see it.)

```visual
packet
```

## The problem it solves

Imagine one huge program that knows everything: how a website works, how lost data is repeated, how to find a way through the world, and how to send bits by radio. When somebody invents a new kind of Wi-Fi, this program must be changed, for each website and each device. Nobody could maintain that.

So the work is split into layers. Each layer offers a simple service to the one above, and uses the one below. The browser does not know whether you use a cable. The Wi-Fi card does not know that you are looking at tea.

**An analogy.** You write a letter to your aunt and give it to your company's post room. They put it into an envelope with the address of her office. The courier puts the envelope into a bag that says "Pune". The lorry driver reads only the bag. The courier in Pune reads only the envelope. Only your aunt reads the letter. If the company changes from lorry to train, your letter does not change.

## The four layers

| Layer | Its job | Address that it uses | Examples | Who handles it |
| --- | --- | --- | --- | --- |
| Application | The meaning of the message | Names, URLs | HTTP, DNS, SMTP | Your program |
| Transport | To the right program, complete and in order | Port | TCP, UDP | The operating system |
| Network (internet) | To the right computer in the world | IP address | IP | Routers |
| Link | To the next device | MAC address | Ethernet, Wi-Fi | Network card, switch |

This is the model of the real internet, described in [RFC 1122](https://www.rfc-editor.org/rfc/rfc1122.html). Schools also teach the **OSI model** with seven layers. It splits the top one into three (application, presentation, session) and has a physical layer for the signal in the cable. People count in OSI numbers when they speak: a "layer 4 load balancer" looks at TCP and ports, a "layer 7 load balancer" reads the HTTP request. TLS sits between transport and application, and fits into no layer perfectly. Say so if you are asked. It is honest and correct.

## Three addresses, three questions

Beginners often ask why one address is not enough. Each answers a different question:

- **MAC address** (`00:1a:2b:3c:4d:5e`): which device *next to me*? It changes on every hop.
- **IP address** (`203.0.113.7`): which computer *in the world*? It stays the same on the way.
- **Port** (`443`): which *program* on that computer?

How does your computer know the MAC address of the router? It shouts into the local network: "Who has 10.0.0.1?", and the router answers. This is **ARP**, a favourite follow-up question.

There is one exception to "the IP address stays the same". At home, all your devices share one public address. Your router replaces the private address, such as `10.0.0.5`, by the public one, and remembers who asked. This is **NAT**.

## Build the envelopes in code

A header is nothing magical. It is a few bytes in a fixed order. Python's `struct` module writes them: `B` is 1 byte, `H` is 2 bytes, `I` is 4 bytes, and `!` means "in network order, big end first".

```python
import struct, socket

message = b"GET /tea HTTP/1.1\r\nHost: shop.example\r\n\r\n"

def tcp(data, source, target, seq):
    # ports, sequence number, ack number, header length (5 words) and flags, window, checksum, urgent
    return struct.pack("!HHIIHHHH", source, target, seq, 0, (5 << 12) | 0x18, 65535, 0, 0) + data

def ip(data, source, target, ttl=64):
    # version 4 and length 5 words, service, total length, id, fragments, ttl, 6 = TCP, checksum, addresses
    return struct.pack("!BBHHHBBH4s4s", 0x45, 0, 20 + len(data), 1, 0, ttl, 6, 0,
                       socket.inet_aton(source), socket.inet_aton(target)) + data

def ethernet(data, source, target):
    mac = lambda text: bytes.fromhex(text.replace(":", ""))
    return mac(target) + mac(source) + struct.pack("!H", 0x0800) + data      # 0x0800 = IPv4 inside

segment = tcp(message, 51514, 443, 1001)
packet = ip(segment, "10.0.0.5", "203.0.113.7")
frame = ethernet(packet, "a4:83:e7:10:2b:9c", "00:1a:2b:3c:4d:5e")
for name, data in [("message", message), ("segment", segment), ("packet", packet), ("frame", frame)]:
    print(f"{name:8} {len(data):3} bytes   starts with {data[:8].hex(' ')}")
```

```text
message   41 bytes   starts with 47 45 54 20 2f 74 65 61
segment   61 bytes   starts with c9 3a 01 bb 00 00 03 e9
packet    81 bytes   starts with 45 00 00 51 00 01 00 00
frame     95 bytes   starts with 00 1a 2b 3c 4d 5e a4 83
```

Each function puts its header **in front** and does not look inside `data`. That is the whole idea of layers. (In real life, an Ethernet frame also has 4 bytes of check value at the end, and the two checksums are not zero. Exercise 3 calculates one.)

## Open them again

The receiver goes the other way, from the outside to the inside.

```python
import struct, socket
frame = bytes.fromhex("001a2b3c4d5ea483e7102b9c0800"
                      "450000300001000040060000" "0a000005" "cb007107"
                      "c93a01bb000003e9000000005018ffff00000000") + b"GET /tea"

kind = struct.unpack("!H", frame[12:14])[0]
print("link       to", frame[0:6].hex(":"), " inside:", {0x0800: "IPv4", 0x86DD: "IPv6", 0x0806: "ARP"}[kind])

packet = frame[14:]
words = packet[0] & 0x0F                                   # header length in groups of 4 bytes
ttl, protocol = packet[8], packet[9]
print("network    to", socket.inet_ntoa(packet[16:20]), " ttl:", ttl, " inside:", {6: "TCP", 17: "UDP"}[protocol])

segment = packet[words * 4:]
source, target, seq = struct.unpack("!HHI", segment[:8])
print("transport  to port", target, " from port", source, " seq:", seq)
print("application  ", segment[(segment[12] >> 4) * 4:].decode())
```

```text
link       to 00:1a:2b:3c:4d:5e  inside: IPv4
network    to 203.0.113.7  ttl: 64  inside: TCP
transport  to port 443  from port 51514  seq: 1001
application   GET /tea
```

Look at `kind` and `protocol`: each header says **what is inside it**. Without this number, the receiver would not know which program should continue. Tools such as Wireshark do exactly what this code does, for hundreds of protocols.

## The same in Go

```go
package main

import (
	"encoding/binary"
	"fmt"
	"net/netip"
)

func main() {
	packet := []byte{0x45, 0, 0, 48, 0, 1, 0, 0, 64, 6, 0, 0, 10, 0, 0, 5, 203, 0, 113, 7}
	length := binary.BigEndian.Uint16(packet[2:4]) // two bytes, big end first
	from, _ := netip.AddrFromSlice(packet[12:16])
	to, _ := netip.AddrFromSlice(packet[16:20])
	fmt.Printf("%v -> %v, %d bytes, ttl %d, protocol %d\n", from, to, length, packet[8], packet[9])
}
```

```text
10.0.0.5 -> 203.0.113.7, 48 bytes, ttl 64, protocol 6
```

## What a router does

Now you can describe one hop exactly: open the frame, look at the target IP address, subtract 1 from the TTL, choose the next hop, wrap the packet in a **new** frame.

```python
from ipaddress import ip_address, ip_network

table = [(ip_network("0.0.0.0/0"), "to the provider"),
         (ip_network("203.0.0.0/8"), "cable to Singapore"),
         (ip_network("203.0.113.0/24"), "cable to the data centre")]

def forward(packet):
    packet = {**packet, "ttl": packet["ttl"] - 1}
    if packet["ttl"] == 0:
        return "thrown away, and the sender gets a message"
    fits = [(net.prefixlen, way) for net, way in table if ip_address(packet["to"]) in net]
    return max(fits)[1]                                    # the most exact entry wins

for to, ttl in [("203.0.113.7", 64), ("203.9.9.9", 64), ("8.8.8.8", 64), ("203.0.113.7", 1)]:
    print(f"{to:12} ttl {ttl:2} -> {forward({'to': to, 'ttl': ttl})}")
```

```text
203.0.113.7  ttl 64 -> cable to the data centre
203.9.9.9    ttl 64 -> cable to Singapore
8.8.8.8      ttl 64 -> to the provider
203.0.113.7  ttl  1 -> thrown away, and the sender gets a message
```

The rule "the most exact entry wins" is called **longest prefix match**. The TTL protects the network from packets that run in circles for ever. The tool `traceroute` uses it in a clever way: it sends packets with TTL 1, 2, 3 and so on, and each router on the path reveals itself with an error message.

## Envelopes are not free: MTU and overhead

An Ethernet frame usually carries at most 1,500 bytes. This limit is the **MTU**. The IP and TCP headers need 40 of them, so 1,460 bytes remain for your data.

```python
import math

def cost(message, headers=58, room=1460):
    packets = math.ceil(message / room)
    wire = message + packets * headers
    return packets, message / wire

for size in (1, 100, 1460, 1461, 1_000_000):
    packets, share = cost(size)
    print(f"{size:9,} bytes -> {packets:3} packets, {share:.0%} of the traffic is your data")
```

```text
        1 bytes ->   1 packets, 2% of the traffic is your data
      100 bytes ->   1 packets, 63% of the traffic is your data
    1,460 bytes ->   1 packets, 96% of the traffic is your data
    1,461 bytes ->   2 packets, 93% of the traffic is your data
1,000,000 bytes -> 685 packets, 96% of the traffic is your data
```

A program that sends one byte at a time wastes 98 % of the network. That is the reason to collect small writes before sending.

## In real work

- **"The site does not open."** Go through the layers from below: is the cable or Wi-Fi connected (link)? Does the address answer (network)? Is the port open (transport)? What does the server say (application)? This order finds the problem quickly, and it is a perfect answer to "how do you debug a network problem?"
- **Kubernetes and Docker** build networks in software: they put a whole frame inside another packet. After this lesson you know what that means: one more envelope, and a little less room for data.
- **Firewalls** in the cloud often work on layers 3 and 4: address and port. They cannot see which URL was asked for.

## In the interview: how it sounds

**Interviewer:** "Why do we need both IP and MAC addresses?"

**You:** "They work at different distances. The IP address says where the packet must finally arrive, so it stays the same. The MAC address says which device takes it on the *next hop*, so it changes at every router. Without IP there would be no way to find a computer on another network. Without MAC addresses, the devices on one local network would not know whom a frame is for."

## Common mistakes

| Mistake | Better |
| --- | --- |
| Reciting seven layer names, and nothing else | Say what each layer is *for*, with one example |
| "The router changes the IP address" | Only with NAT. A normal router changes the frame and the TTL |
| "TCP finds the way through the internet" | IP does. TCP only cares about the two ends |
| "A port is a physical plug" | It is a number that selects a program |
| "HTTPS is a layer" | HTTPS is HTTP on top of TLS on top of TCP |

## Task against the clock

On paper: draw the message "GET /tea" with all envelopes, write one address into each, and describe what changes when the packet passes through two routers.

```task
minutes: 10
- [2] Four envelopes in the right order: frame, packet, segment, message
- [1] MAC addresses on the frame
- [1] IP addresses on the packet
- [1] Ports on the segment
- [2] New frame at each router, with new MAC addresses
- [1] The TTL gets smaller at each router
- [1] The IP addresses stay the same, and I mentioned NAT as the exception
- [1] I said which device reads which envelope
```

## Exercises

1. A switch, a router and a web server: which headers does each one read?
2. A photo has 3 MB (3,000,000 bytes). How many packets are needed with 1,460 bytes each, and how much do 58 bytes per packet add?
3. Write the internet checksum: add all 16-bit numbers, add the overflow back, flip all bits. Test it with the 20 bytes of an IP header.
4. Your colleague can open `http://203.0.113.7` but not `http://shop.example`. Which layer do you suspect?

<details><summary>Solution to exercise 1</summary>

The switch reads the Ethernet header. The router reads the Ethernet header, because the frame is addressed to it, and the IP header. The web server's machine reads all of them: the network card and the operating system handle the link, network and transport headers, and the server program reads the HTTP message.
</details>

<details><summary>Solution to exercise 2</summary>

```python
import math
packets = math.ceil(3_000_000 / 1460)
print(packets, "packets,", packets * 58, "extra bytes,", f"{packets * 58 / 3_000_000:.1%}")
```

```text
2055 packets, 119190 extra bytes, 4.0%
```
</details>

<details><summary>Solution to exercise 3</summary>

```python
import struct

def checksum(data):
    if len(data) % 2:
        data += b"\0"
    total = sum(struct.unpack(f"!{len(data) // 2}H", data))
    while total >> 16:                                     # add the overflow back
        total = (total & 0xFFFF) + (total >> 16)
    return ~total & 0xFFFF

header = bytearray.fromhex("45000030000100004006" "0000" "0a000005cb007107")
header[10:12] = struct.pack("!H", checksum(bytes(header)))
print(header[10:12].hex(), "and the check of the finished header gives", checksum(bytes(header)))
```

```text
34bb and the check of the finished header gives 0
```

The receiver calculates the checksum over the whole header, with the stored value in it. If nothing changed, the result is 0. Each router must calculate it again, because the TTL changed.
</details>

<details><summary>Solution to exercise 4</summary>

The network and the server work, since the address answers. Only the translation of the name fails, so suspect DNS, which is an application layer service. Check with `nslookup shop.example`. A second possibility: the server treats requests by name differently, because the Host header is different.
</details>

## Read the source

[Internet layers, RFC 1122](https://www.rfc-editor.org/rfc/rfc1122.html), [IP, RFC 791](https://www.rfc-editor.org/rfc/rfc791.html), [ARP, RFC 826](https://www.rfc-editor.org/rfc/rfc826.html). The addresses in this lesson, `203.0.113.x`, are reserved for examples by [RFC 5737](https://www.rfc-editor.org/rfc/rfc5737.html).

```questions
[B] Why are networks built in layers?
Each layer has one job and hides its details. You can replace one, for example cable by Wi-Fi, without changing the others, and problems can be searched layer by layer.
[B] What are the four layers of the TCP/IP model?
Application (HTTP, DNS), transport (TCP, UDP), network or internet (IP), and link (Ethernet, Wi-Fi).
[B] What is a port?
A number from 0 to 65535 that selects a program on a computer. A server listens on a known port, such as 443. The client gets a temporary one from its operating system.
[B] What is the difference between a switch and a router?
A switch connects devices inside one network and looks at MAC addresses. A router connects different networks and looks at IP addresses.
[I] What happens to the headers when a packet passes a router?
The old frame is removed. The router lowers the TTL, updates the IP checksum in IPv4, chooses the next hop from its table and puts the packet into a new frame with new MAC addresses. The IP addresses stay, unless NAT is used.
[I] What is ARP?
A way to find the MAC address that belongs to an IP address in the local network. The computer asks everybody, the owner answers, and the answer is cached. IPv6 uses Neighbor Discovery instead.
[I] What does NAT do, and why does it exist?
It replaces private addresses by a public one and remembers which inner device and port belongs to each connection. It exists mainly because there are too few IPv4 addresses.
[I] What is the difference between a layer 4 and a layer 7 load balancer?
Layer 4 decides by address and port, is fast and does not read the content. Layer 7 reads the HTTP request, so it can choose by path or cookie, repeat requests and end TLS, but it does more work.
[A] What happens if a packet is larger than the MTU of a link on the way?
With IPv4 it may be split, if splitting is allowed. Normally it is forbidden, so the packet is thrown away and the sender gets a message with the right size: Path MTU Discovery. IPv6 routers never split. If a firewall blocks these messages, small requests work and large ones hang, which is a classic bug in VPNs.
[A] How does longest prefix match work?
Several entries of a routing table can contain the target address. The router takes the one with the longest prefix, because it is the most exact. The default route `0.0.0.0/0` fits everything and wins only if nothing else fits.
```

```quiz
[
  {"q": "Which address changes on every hop?", "options": ["The IP address", "The MAC address", "The port"], "answer": 1, "why": "Each hop uses a new frame, addressed to the next device."},
  {"q": "What does a normal router read to choose the way?", "options": ["The URL", "The target port", "The target IP address"], "answer": 2, "why": "Routing is the job of the network layer."},
  {"q": "What is the TTL of an IP packet for?", "options": ["It stops packets that run in circles", "It says how long a page may be cached", "It encrypts the packet"], "answer": 0, "why": "Each router subtracts 1, and at 0 the packet is thrown away."},
  {"q": "'The IP address answers, but the port is closed.' Which layer has the problem?", "options": ["Link", "Network", "Transport"], "answer": 2, "why": "The computer is reachable. No program listens on that port, or a firewall blocks it."}
]
```
