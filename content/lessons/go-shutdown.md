A service on your laptop is started once and stopped with Ctrl+C. In production, it is started and stopped many times a day: for each release, when machines are replaced, when the load falls. If it is not prepared, customers lose their orders in exactly these seconds. This lesson makes your service a good citizen: configured from outside, honest about its health, and polite when it leaves.

## The problem it solves

You release a new version. The platform stops the old program. At this moment, 40 requests are being processed. The program disappears, 40 customers see an error, and some of them have paid already. It happens at every release, ten times a week. People then say "releases are risky" and release less often, which makes each one larger and really risky.

**An analogy.** A shop that closes at eight does not switch off the light at eight while people stand at the checkout. It locks the entrance, serves the customers who are inside, counts the money, and then turns off the light. This is a **graceful shutdown**.

## Configuration from outside

The same program must run on your laptop, in the test system and in production. So everything that differs comes from **environment variables**. Read them in one place at the start, check them, and stop with a clear message if something is missing:

```go
// file: config/config.go
package config

import (
	"errors"
	"fmt"
	"strconv"
	"time"
)

type Config struct {
	Addr        string
	DatabaseURL string
	Workers     int
	Grace       time.Duration
}

// Load gets the lookup function as a parameter, so tests can pass a map instead of real variables.
func Load(getenv func(string) string) (Config, error) {
	var errs []error
	text := func(key, def string) string {
		v := getenv(key)
		if v == "" {
			v = def
		}
		if v == "" {
			errs = append(errs, fmt.Errorf("%s is missing", key))
		}
		return v
	}
	number := func(key string, def, lo, hi int) int {
		v := getenv(key)
		if v == "" {
			return def
		}
		n, err := strconv.Atoi(v)
		if err != nil || n < lo || n > hi {
			errs = append(errs, fmt.Errorf("%s must be a number from %d to %d, got %q", key, lo, hi, v))
		}
		return n
	}
	c := Config{
		Addr:        text("ADDR", ":8080"),
		DatabaseURL: text("DATABASE_URL", ""), // no default: it must be set
		Workers:     number("WORKERS", 4, 1, 100),
		Grace:       time.Duration(number("GRACE_SECONDS", 20, 1, 300)) * time.Second,
	}
	return c, errors.Join(errs...)
}
```

```go
// file: config/config_test.go
package config

import (
	"fmt"
	"testing"
)

func TestLoad(t *testing.T) {
	env := map[string]string{"WORKERS": "many"}
	_, err := Load(func(k string) string { return env[k] })
	fmt.Println(err)
	env = map[string]string{"DATABASE_URL": "postgres://...", "WORKERS": "8"}
	c, err := Load(func(k string) string { return env[k] })
	fmt.Println(c.Addr, c.Workers, c.Grace, err)
}
```

```bash
go test ./config -v | grep -v -e "^=== " -e "^--- " -e "^ok" -e PASS
```

```text
DATABASE_URL is missing
WORKERS must be a number from 1 to 100, got "many"
:8080 8 20s <nil>
```

All problems are reported together. That is a small kindness for the person who sets up the service at night and does not want to restart it five times to learn about five missing variables.

Never print the whole configuration into the log. It contains the password of the database.

Should you use a configuration file instead? For one or two dozen values, variables are simpler, and all platforms support them: Docker, Kubernetes, Cloud Run, GitHub Actions. A file is useful if the settings have a structure, such as a list of partners with several fields each. Then load the file from a path that is itself given by a variable. Do not build a system with five sources that override each other. When something is wrong at night, nobody remembers the order.

Think about defaults as well. A good default is safe and works on a laptop. `ADDR=:8080` is fine. For the database address there is deliberately none: a service that quietly connects to `localhost` in production, because a variable was forgotten, is worse than one that refuses to start.

## Signals: how a program is asked to stop

The operating system sends a **signal**. Ctrl+C sends `SIGINT`. Docker and Kubernetes send `SIGTERM`, wait for some seconds, and then use `SIGKILL`, which cannot be refused. So after SIGTERM, you have a limited time to tidy up.

`signal.NotifyContext` turns the signal into a cancelled context, and with contexts you already know how to work:

```go
// file: main.go
package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"sync/atomic"
	"syscall"
	"time"
)

func main() {
	if err := run(context.Background()); err != nil {
		slog.Error("stopped", "err", err)
		os.Exit(1)
	}
}

func run(ctx context.Context) error {
	ctx, stop := signal.NotifyContext(ctx, os.Interrupt, syscall.SIGTERM)
	defer stop()

	var ready atomic.Bool
	mux := http.NewServeMux()
	mux.HandleFunc("GET /livez", func(w http.ResponseWriter, r *http.Request) { fmt.Fprint(w, "alive") })
	mux.HandleFunc("GET /readyz", func(w http.ResponseWriter, r *http.Request) {
		if !ready.Load() {
			http.Error(w, "not ready", http.StatusServiceUnavailable)
			return
		}
		fmt.Fprint(w, "ready")
	})
	mux.HandleFunc("GET /slow", func(w http.ResponseWriter, r *http.Request) {
		time.Sleep(2 * time.Second)
		fmt.Fprint(w, "slow order finished")
	})

	srv := &http.Server{Addr: ":8080", Handler: mux, ReadHeaderTimeout: 5 * time.Second}
	failed := make(chan error, 1)
	go func() { failed <- srv.ListenAndServe() }()

	// Connect to the database, load what you need, and only then:
	ready.Store(true)
	fmt.Println("ready")

	select {
	case err := <-failed: // for example: the port is already in use
		return err
	case <-ctx.Done():
	}
	stop() // a second Ctrl+C now ends the program at once

	fmt.Println("1. not ready any more, no new customers")
	ready.Store(false)
	time.Sleep(500 * time.Millisecond) // give the load balancer time to notice; about 5 s in production

	fmt.Println("2. finishing running requests")
	grace, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	if err := srv.Shutdown(grace); err != nil && !errors.Is(err, http.ErrServerClosed) {
		return fmt.Errorf("some requests were cut off: %w", err)
	}

	fmt.Println("3. closing queue and database")
	return nil
}
```

Now start it, send a slow request, and stop the program while the request is running:

```bash
go build -o service . && ./service &
curl -w "readyz: %{http_code}\n" localhost:8080/readyz
curl localhost:8080/slow &                                  # takes 2 seconds
kill -TERM $!                                               # what Kubernetes does
curl -w "readyz: %{http_code}\n" localhost:8080/readyz
```

```text
readyz: 200
readyz: 503
slow order finished (status 200)
--- output of the service
ready
1. not ready any more, no new customers
2. finishing running requests
3. closing queue and database
```

The slow order was finished, although the stop signal came in the middle of it. The customer noticed nothing.

The order of the steps matters:

1. **Say "not ready".** The load balancer sends no new requests. But it needs a few seconds to notice, and in this time requests still arrive. That is why we wait a little before we close the door.
2. **`Shutdown`** accepts no new connections and waits for the running requests.
3. **Then** close the queue and the database, because the last requests still needed them. Close things in the opposite order of opening them.

`Shutdown` waits for normal requests. It does not know about goroutines that you started yourself, about your worker queue, or about long connections such as WebSockets. For these you need your own waiting: `queue.Close()` from the last lesson finishes the jobs that are already in the queue. Give everything together one time limit. If it is reached, write into the log what was still open, and end anyway. You will be ended in any case, so it is better to leave a note.

Test the shutdown like any other function of your program. The commands above are such a test. Let them run in your pipeline, and you will never again hear that somebody was thrown out during a release.

## Alive or ready?

Two questions sound alike and mean very different things:

| | `/livez` | `/readyz` |
| --- | --- | --- |
| Question | Is the program stuck? | Can it work *now*? |
| If not | It is restarted | It gets no requests for a while |
| Checks | Almost nothing | Start finished, not shutting down |

A classic and expensive mistake is to check the database in `/livez`. The database has a short problem. All copies of your service report "not alive". The platform restarts all of them at the same time. Now they all start together, open hundreds of connections, and the database, which had almost recovered, falls over again. **A liveness check never looks at other systems.**

And the readiness check? Be careful there as well. If all copies become "not ready" when the database is away, customers see an error page of the load balancer. If they stay ready, your service can answer with a helpful message, or serve some pages from the cache. So check only things that belong to this copy.

## Calls to others: time limits and repetition

Your service will call other services, and they will fail now and then. The default client in Go waits *for ever*. Always create your own:

```go
package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"math/rand/v2"
	"net/http"
	"net/http/httptest"
	"time"
)

var client = &http.Client{Timeout: 2 * time.Second}

// GetWithRetry repeats only what can be repeated safely: a GET that failed on the side of the server.
func GetWithRetry(ctx context.Context, url string, attempts int) (string, error) {
	var last error
	for i := range attempts {
		if i > 0 {
			pause := 50 * time.Millisecond << i                          // 100, 200, 400 ms ...
			pause = pause/2 + time.Duration(rand.Int64N(int64(pause/2))) // a random part, so that not all come back together
			select {
			case <-time.After(pause):
			case <-ctx.Done():
				return "", ctx.Err()
			}
		}
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
		if err != nil {
			return "", err
		}
		res, err := client.Do(req)
		if err != nil {
			last = err
			continue
		}
		body, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
		res.Body.Close()
		switch {
		case err != nil:
			last = err
		case res.StatusCode < 300:
			return string(body), nil
		case res.StatusCode < 500 && res.StatusCode != http.StatusTooManyRequests:
			return "", fmt.Errorf("status %d", res.StatusCode) // our mistake: asking again does not help
		default:
			last = fmt.Errorf("status %d", res.StatusCode)
		}
	}
	return "", errors.Join(fmt.Errorf("gave up after %d attempts", attempts), last)
}

func main() {
	calls := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		if r.URL.Path == "/missing" {
			w.WriteHeader(404)
		} else if calls < 3 {
			w.WriteHeader(503)
		} else {
			fmt.Fprint(w, "price: 499")
		}
	}))
	defer srv.Close()

	body, err := GetWithRetry(context.Background(), srv.URL+"/price", 4)
	fmt.Println(body, err, "- calls:", calls)
	calls = 0
	_, err = GetWithRetry(context.Background(), srv.URL+"/missing", 4)
	fmt.Println(err, "- calls:", calls)
}
```

```text
price: 499 <nil> - calls: 3
status 404 - calls: 1
```

Repeat with care. If a service is overloaded and every caller asks three times, the load triples, and the service never recovers. So use growing pauses, a random part, and few attempts. And never repeat a POST that orders or pays something, unless the other side can recognise the repetition. How it does that is a main topic of the pub/sub part.

Look at the three cases in the `switch` again. Status 404 is final: the thing does not exist, and it will not appear in 200 milliseconds. Status 503 says "not now", so waiting makes sense. An error without any status, such as a broken connection, is the unpleasant one. You do not know whether the other side did the work or not. Perhaps only the *answer* was lost. For a GET this does not matter. For a payment it is the most important question of all, and you cannot answer it by trying again.

Add up the times as well. Four attempts with a limit of 2 seconds each, plus the pauses, can take almost 9 seconds. If your own caller waits only 5, you are still trying when nobody listens any more. The context solves this: it carries the time limit of the *whole* request, and every attempt respects it.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| `os.Exit` or `log.Fatal` deep in the code | Return errors up to `main`; `defer` does not run after Exit |
| Liveness checks the database | Check only the program itself |
| The program runs as a child of a shell in the container | Use the list form, `CMD ["/app"]`, otherwise the signal never arrives |
| Grace period longer than the platform allows | Shorter than `terminationGracePeriodSeconds` |
| `http.Get` without a limit | Own client with `Timeout` |

## Exercises

1. Why does `run` return an error instead of calling `os.Exit` itself?
2. Your slowest request takes 40 seconds, and Kubernetes waits for 30. What happens at each release, and what are two ways to solve it?
3. Add a test for `Load` that proves that `WORKERS=0` is refused.

<details><summary>Solution to exercise 1</summary>

`os.Exit` ends the program at once, without running any `defer`. Database connections and files would not be closed. With `run` returning normally, everything is tidied up first. It also makes the start testable: a test can call `run` with a context and cancel it.
</details>

<details><summary>Solution to exercise 2</summary>

Requests that started more than 30 seconds before their end are cut off by SIGKILL. Either raise `terminationGracePeriodSeconds` to about 60. Or, better, do not do such long work inside a request: accept it, answer with 202 and an id, and let a worker do it through a queue.
</details>

<details><summary>Solution to exercise 3</summary>

```go
// env: docs
func TestWorkersZero(t *testing.T) {
	env := map[string]string{"DATABASE_URL": "x", "WORKERS": "0"}
	if _, err := Load(func(k string) string { return env[k] }); err == nil {
		t.Fatal("0 workers must be refused")
	}
}
```

A service with 0 workers would start, look healthy, and do nothing at all. That is the kind of fault you search for hours.
</details>

```questions
[B] What is a graceful shutdown?
After the stop signal, the service takes no new work, finishes the running requests, closes its connections and then ends.
[B] Why does configuration come from environment variables?
The same program can then run unchanged in every environment, and secrets stay out of the code.
[B] What is the difference between SIGTERM and SIGKILL?
SIGTERM asks the program to stop and can be handled. SIGKILL ends it at once and cannot be caught.
[I] What is the difference between liveness and readiness?
Liveness: is the process stuck and should it be restarted? Readiness: should it get requests at the moment?
[I] Why should a liveness check not test the database?
If the database has a problem, all copies would be restarted together, which does not help and makes the situation worse.
[I] Which requests may be repeated automatically?
Those without side effects, or those the receiver can recognise as repeated, after errors such as timeouts, 429 or 5xx, with growing random pauses and a limit.
[A] During a rollout, some requests fail although Shutdown is used. Why?
The load balancer still sends requests for a moment after the process stopped accepting them. Report not ready, wait a few seconds, and only then call Shutdown.
[A] What is a circuit breaker and when does it help?
It counts failures of a called service and, above a limit, refuses calls at once for a while, then lets a few through as a test. It saves the caller from waiting and gives the other side time to recover.
```

```quiz
[
  {"q": "Which step comes first after SIGTERM?", "options": ["Close the database", "Report not ready", "os.Exit"], "answer": 1, "why": "First stop new requests, then finish, then close."},
  {"q": "A call fails with status 404. Do you repeat it?", "options": ["Yes, three times", "No"], "answer": 1, "why": "The thing does not exist. Asking again changes nothing."},
  {"q": "What is the timeout of http.Get in Go?", "options": ["30 seconds", "None", "1 minute"], "answer": 1, "why": "It can wait for ever, so create your own client."}
]
```
