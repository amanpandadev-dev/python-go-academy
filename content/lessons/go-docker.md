Your order system now consists of an API and a worker. Until now, both run only on your laptop. A **container** packs a program with everything it needs, so that it runs the same way everywhere. Go is a perfect match for this: the result is a single file, and the finished image is smaller than a short video from your phone.

## The problem it solves

You copy your program to a server. It does not start, because the server has another version of a system library. Or it starts, but the time zones are missing, or the certificates for HTTPS. Then a second program arrives that needs the opposite of everything. After a year, nobody dares to touch the server any more.

**An analogy.** You move house. You could carry each cup and each book on its own. Or you pack boxes, and every box has the same shape, so the movers do not need to know what is inside. A container image is such a box. Docker, Kubernetes and every cloud know how to carry it.

| Word | Meaning |
| --- | --- |
| **Image** | The packed box. It never changes |
| **Container** | A running copy of an image |
| **Dockerfile** | The packing list |
| **Registry** | The warehouse for images |

## Two programs to pack

An API that publishes an event, and a worker that receives it. Both are cut down to the essentials here, so that you can see the packing:

```go
// file: cmd/api/main.go
package main

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"cloud.google.com/go/pubsub/v2"
)

var version = "dev" // replaced when the image is built

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	c, err := pubsub.NewClient(ctx, os.Getenv("PROJECT_ID"))
	if err != nil {
		slog.Error("pubsub", "err", err)
		os.Exit(1)
	}
	defer c.Close()
	pub := c.Publisher(os.Getenv("TOPIC"))

	mux := http.NewServeMux()
	mux.HandleFunc("GET /readyz", func(w http.ResponseWriter, r *http.Request) { fmt.Fprintln(w, "ready", version) })
	mux.HandleFunc("GET /livez", func(w http.ResponseWriter, r *http.Request) { fmt.Fprintln(w, "alive") })
	mux.HandleFunc("POST /orders/{item}", func(w http.ResponseWriter, r *http.Request) {
		id, err := pub.Publish(r.Context(), &pubsub.Message{Data: []byte(r.PathValue("item"))}).Get(r.Context())
		if err != nil {
			slog.Error("publish", "err", err)
			http.Error(w, "please try again later", http.StatusServiceUnavailable)
			return
		}
		w.WriteHeader(http.StatusAccepted)
		fmt.Fprintln(w, "accepted, message", id != "")
	})
	srv := &http.Server{Addr: ":8080", Handler: mux, ReadHeaderTimeout: 5 * time.Second}
	go srv.ListenAndServe()
	slog.Info("api started", "version", version)
	<-ctx.Done()
	grace, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	srv.Shutdown(grace)
	pub.Stop()
	slog.Info("api stopped cleanly")
}
```

```go
// file: cmd/worker/main.go
package main

import (
	"context"
	"log/slog"
	"os"
	"os/signal"
	"syscall"

	"cloud.google.com/go/pubsub/v2"
)

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	c, err := pubsub.NewClient(ctx, os.Getenv("PROJECT_ID"))
	if err != nil {
		slog.Error("pubsub", "err", err)
		os.Exit(1)
	}
	defer c.Close()
	sub := c.Subscriber(os.Getenv("SUBSCRIPTION"))
	sub.ReceiveSettings.MaxOutstandingMessages = 10
	slog.Info("worker started")
	err = sub.Receive(ctx, func(_ context.Context, m *pubsub.Message) {
		slog.Info("processing", "item", string(m.Data))
		m.Ack()
	})
	if err != nil {
		slog.Error("worker stopped", "err", err)
		os.Exit(1)
	}
	slog.Info("worker stopped cleanly")
}
```

## The Dockerfile

```dockerfile
# file: Dockerfile
FROM golang:1.27 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
ARG CMD VERSION=dev
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w -X main.version=${VERSION}" -o /app ./cmd/${CMD}

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /app /app
USER 65532
ENTRYPOINT ["/app"]
```

Line by line:

- **Two stages.** The first has the complete Go toolchain, several hundred MB. The second starts from nearly nothing and receives only the finished program.
- **`go.mod` before the code.** Docker keeps the result of each line. As long as `go.mod` does not change, the libraries are not downloaded again.
- **`ARG CMD`.** The same Dockerfile builds API and worker. You choose with `--build-arg`.
- **`CGO_ENABLED=0`** makes a program that needs no system library at all.
- **`-ldflags`**: `-s -w` leaves out information for debuggers and saves space. `-X main.version=...` writes the version into the variable, so that you can always ask a running program who it is.
- **`distroless/static`** contains certificates, time zones, a user without rights, and otherwise *nothing*. No shell, no package manager. What is not there cannot be attacked, and it needs no updates.
- **`ENTRYPOINT ["/app"]`** in square brackets starts the program directly. If you write `ENTRYPOINT /app`, a shell sits in between and swallows the SIGTERM. Then your careful graceful shutdown never happens.

And a `.dockerignore`, so that neither secrets nor junk get into the box:

```text
.git
.env
*.md
bin/
```

A few words on *why* the final image matters so much. Every tool inside it is a present for an attacker. Suppose somebody finds a hole in your program and can run a command. In a normal image, there is a shell, there is `curl` to load more tools, and there is a package manager. In ours, there is nothing. The attacker stands in an empty room.

The second advantage is quiet. Security scanners report holes in system packages all the time, also in ones that you never use. With a full Linux image, your team gets a list of 200 findings each week and soon stops reading it. With an empty image, the list contains only what concerns your program.

## Build and look

```bash
docker build --build-arg CMD=api    --build-arg VERSION=1.0.0 -t orders-api:1.0.0 .
docker build --build-arg CMD=worker --build-arg VERSION=1.0.0 -t orders-worker:1.0.0 .
```

Now start everything: the stand-in for Pub/Sub, the API and the worker.

```bash
docker run -d --name api    --network host -e PROJECT_ID=demo -e TOPIC=orders      -e PUBSUB_EMULATOR_HOST=localhost:8085 orders-api:1.0.0
docker run -d --name worker --network host -e PROJECT_ID=demo -e SUBSCRIPTION=mail -e PUBSUB_EMULATOR_HOST=localhost:8085 orders-worker:1.0.0
curl localhost:8080/readyz
curl -X POST localhost:8080/orders/book
curl -X POST localhost:8080/orders/lamp
docker stop api worker
docker logs worker
docker logs api
```

```text
ready 1.0.0
accepted, message true
accepted, message true
--- worker
INFO worker started
INFO processing item=book
INFO processing item=lamp
INFO worker stopped cleanly
--- api
INFO api started version=1.0.0
INFO api stopped cleanly
```

"Stopped cleanly" is the line you want to see. `docker stop` sent SIGTERM, and both programs finished their work.

Topic and subscription must exist before you start, so run your `events.Setup` from the lesson on the client once. If the worker ends with `NotFound`, exactly that is missing.

`--network host` lets the containers use the network of your computer, so `localhost` is the same for all. It works on Linux. With Docker Desktop on Mac or Windows, leave it out, publish the port with `-p 8080:8080`, and use `host.docker.internal:8085` as the address of the stand-in.

How large are the finished images?

```text
orders-api:1.0.0 25.1MB
orders-worker:1.0.0 24.6MB
```

Both are a small part of the 800 MB and more that a complete Go image needs. That matters in daily life. When the load rises suddenly, a new machine must first download the image. With a few MB, that takes about a second.

## Without a shell: how do I look inside?

`docker exec -it api sh` fails, because there is no shell. That is intended. Three ways out:

- `docker logs api` is enough in most cases, if you log well.
- `docker debug api`, or `kubectl debug` later, attaches a second container with tools to the running one.
- For a quick test, build with `FROM gcr.io/distroless/static-debian12:debug-nonroot`, which contains a tiny shell.

## Limits: what a container may use

A container is a normal process with walls around it, and you decide how large the room is: `docker run --memory 256m --cpus 0.5 ...`. If the program needs more memory, the system ends it without a warning. If it wants more processor time, it is only slowed down.

Go should know about these limits. For the processor, current versions read the limit by themselves. For memory, set the variable `GOMEMLIMIT` to about 90 % of the limit, for example `230MiB` for 256 MB. The garbage collector then works harder when it gets tight, instead of running into the wall. You will need both numbers again in the next lesson, because Kubernetes asks for them.

## Architectures

Your Mac has an ARM processor, the server probably an Intel or AMD one. The message `exec format error` means exactly this. Go can build for the other world without any extra tools:

```bash
docker buildx build --platform linux/amd64,linux/arm64 --build-arg CMD=api -t registry.example.com/orders-api:1.0.0 --push .
```

In the Dockerfile, write `FROM --platform=$BUILDPLATFORM golang:1.27 AS build` and pass `GOOS=$TARGETOS GOARCH=$TARGETARCH` to `go build`. Then the compiler runs at full speed on your machine and only the *result* is for the other one.

## Versions, and what is inside

- **Never use `latest` for your own images.** Take the version or the Git commit. A tag should always mean the same content.
- Even safer is the **digest**, `orders-api@sha256:...`. It is calculated from the content and cannot be moved.
- Scan images for known holes, for example with `trivy image orders-api:1.0.0`. With distroless, the list is usually empty, and that is a pleasant morning.
- Use fixed versions of the base images as well, and let a bot such as Dependabot suggest updates.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| One stage, image with 1 GB | Two stages |
| `COPY . .` before `go mod download` | First only `go.mod` and `go.sum` |
| Program runs as root | `nonroot` image and `USER` |
| Password with `ARG` or `ENV` in the Dockerfile | It stays readable in the image; pass it at the start |
| Shell form of `ENTRYPOINT` | Square brackets |

## Exercises

1. You change one line in `cmd/api/main.go`. Which steps of the Dockerfile run again?
2. The container starts and ends at once with "no such file or directory", although `/app` is there. What is the likely reason?
3. How do you find out which version of the API is running at the moment?

<details><summary>Solution to exercise 1</summary>

`COPY . .` and the `go build` after it, and then the copy into the second stage. The two steps with `go.mod` and `go mod download` come from the cache, since these files did not change.
</details>

<details><summary>Solution to exercise 2</summary>

The program was built with CGO and looks for a system library that does not exist in the small image. The message means the *loader* and not your file. Build with `CGO_ENABLED=0`.
</details>

<details><summary>Solution to exercise 3</summary>

Ask it: `curl localhost:8080/readyz` answers `ready 1.0.0`, because the version was written into the program when it was built. Also log it at the start. When somebody reports a fault, this is the first question.
</details>

```questions
[B] What is the difference between an image and a container?
An image is the unchangeable package, a container is a running process started from it.
[B] Why are Go images so small?
Go builds one static file without external libraries, so the final image needs only this file, certificates and time zone data.
[B] What does a multi-stage build do?
It uses one stage with all tools for building and copies only the result into a small final image.
[I] Why is go.mod copied before the source code?
Downloading libraries then stays in the cache as long as the dependencies do not change, and builds take seconds.
[I] Why does the exec form of ENTRYPOINT matter for shutdown?
The program is then process number 1 and receives SIGTERM directly, instead of a shell that does not pass it on.
[I] What does distroless mean?
A base image without shell and package manager, with only what is needed to run a program. Less can be attacked and less has to be updated.
[A] How do you make sure that the image in production is the one that was tested?
Build once, push it, and refer to it by digest in all environments. Sign it, check the signature at deployment, and never build again per environment.
[A] How do you get secrets into a build, for example for private modules?
With BuildKit secrets, mounted for one RUN step, so that they are neither in a layer nor in the history. Never with ARG or COPY.
```

```quiz
[
  {"q": "Which tag is a good idea for your own image?", "options": ["latest", "The Git commit", "new"], "answer": 1, "why": "It always means the same content."},
  {"q": "docker stop takes 10 seconds each time and the log shows no clean end. Why?", "options": ["The image is too large", "The program does not receive SIGTERM", "Docker is slow"], "answer": 1, "why": "Often a shell sits in between. After 10 seconds follows SIGKILL."},
  {"q": "What does CGO_ENABLED=0 do?", "options": ["It creates a program without system libraries", "It is faster", "It switches off the garbage collector"], "answer": 0, "why": "So it runs in an almost empty image."}
]
```
