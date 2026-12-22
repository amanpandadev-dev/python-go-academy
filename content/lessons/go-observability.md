"The site is slow." Which site, which page, since when, for whom? In production you cannot put a `Println` into the code and try again. Your service must be able to answer questions that you did not think of when you wrote it. That ability is called **observability**, and it stands on three legs: logs, metrics and traces.

## The problem it solves

On Tuesday at 11:40, orders take eight seconds instead of a fifth of a second. The program is not broken, there is no error in the log, the processor is bored. An hour later it is over. Next Tuesday, it happens again. Without measurements, you can only guess. With them, you see in two minutes that a report runs on the database every Tuesday at 11:40.

**An analogy.** A doctor has three kinds of information about you. The **diary** says what happened when: that is the log. The **curve of your temperature** shows how things change over time: these are metrics. And an **X-ray** shows the way through your body for one single examination: that is a trace. No doctor would work with only one of them.

| | Answers | Costs |
| --- | --- | --- |
| **Metrics** | How many, how fast, since when? | Almost nothing, whatever the traffic |
| **Logs** | What exactly happened with order 42? | Grow with the traffic |
| **Traces** | Where did the time go in this request? | Usually only a sample is kept |

The normal way through an incident is from the top to the bottom. A metric raises the alarm. A trace shows which part is slow. The logs of that part tell you why.

## Metrics with Prometheus

Your service offers its numbers on the page `/metrics`. **Prometheus** visits it every few seconds and stores the values. You need only three kinds:

- a **counter** only goes up: number of requests, number of errors,
- a **gauge** goes up and down: open connections, length of a queue,
- a **histogram** counts values in ranges: how many requests took less than 0.1 seconds?

```go
// file: metrics/metrics.go
package metrics

import (
	"net/http"
	"strconv"
	"time"

	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/promauto"
)

type Metrics struct {
	requests *prometheus.CounterVec
	seconds  *prometheus.HistogramVec
	Queue    prometheus.Gauge
}

func New(reg prometheus.Registerer) *Metrics {
	f := promauto.With(reg)
	return &Metrics{
		requests: f.NewCounterVec(prometheus.CounterOpts{
			Name: "http_requests_total", Help: "Finished requests."}, []string{"route", "status"}),
		seconds: f.NewHistogramVec(prometheus.HistogramOpts{
			Name: "http_request_seconds", Help: "Time per request.", Buckets: []float64{.01, .05, .1, .5, 1, 5}}, []string{"route"}),
		Queue: f.NewGauge(prometheus.GaugeOpts{Name: "jobs_waiting", Help: "Jobs in the queue."}),
	}
}

type recorder struct {
	http.ResponseWriter
	status int
}

func (r *recorder) WriteHeader(code int) { r.status = code; r.ResponseWriter.WriteHeader(code) }

// Watch measures every request of the router.
func (m *Metrics) Watch(mux *http.ServeMux) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start, rec := time.Now(), &recorder{w, http.StatusOK}
		mux.ServeHTTP(rec, r)
		route := r.Pattern // "GET /orders/{id}", set by the router
		if route == "" {
			route = "unknown"
		}
		m.requests.WithLabelValues(route, strconv.Itoa(rec.status)).Inc()
		m.seconds.WithLabelValues(route).Observe(time.Since(start).Seconds())
	})
}
```

```go
// file: main.go
package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"time"

	"example.com/orders/metrics"
	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/promhttp"
)

func main() {
	reg := prometheus.NewRegistry()
	m := metrics.New(reg)
	mux := http.NewServeMux()
	mux.Handle("GET /metrics", promhttp.HandlerFor(reg, promhttp.HandlerOpts{}))
	mux.HandleFunc("GET /orders/{id}", func(w http.ResponseWriter, r *http.Request) {
		if r.PathValue("id") == "99" {
			http.Error(w, "not found", 404)
			return
		}
		time.Sleep(20 * time.Millisecond)
	})
	h := m.Watch(mux)

	get := func(path string) string {
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, httptest.NewRequest("GET", path, nil))
		return rec.Body.String()
	}
	for _, id := range []string{"1", "2", "3", "99"} {
		get("/orders/" + id)
	}
	m.Queue.Set(7)
	for _, line := range strings.Split(get("/metrics"), "\n") {
		if !strings.HasPrefix(line, "#") && !strings.Contains(line, "_sum") && line != "" {
			fmt.Println(line)
		}
	}
}
```

```bash
go run .
```

```text
http_request_seconds_bucket{route="GET /orders/{id}",le="0.01"} 1
http_request_seconds_bucket{route="GET /orders/{id}",le="0.05"} 4
http_request_seconds_bucket{route="GET /orders/{id}",le="0.1"} 4
http_request_seconds_bucket{route="GET /orders/{id}",le="0.5"} 4
http_request_seconds_bucket{route="GET /orders/{id}",le="1"} 4
http_request_seconds_bucket{route="GET /orders/{id}",le="5"} 4
http_request_seconds_bucket{route="GET /orders/{id}",le="+Inf"} 4
http_request_seconds_count{route="GET /orders/{id}"} 4
http_requests_total{route="GET /orders/{id}",status="200"} 3
http_requests_total{route="GET /orders/{id}",status="404"} 1
jobs_waiting 7
```

Look at the label `route`. It contains the *pattern* `GET /orders/{id}` and not the real path `/orders/1`. This is important. Every new combination of labels creates a new time series that Prometheus has to store. With the real path, a million orders would create a million series and take down your monitoring. Never use ids, email addresses or free text as labels.

## Asking questions

Prometheus has its own language, PromQL. Four questions cover most of your needs. They are known as the **golden signals**:

| Signal | Question | PromQL |
| --- | --- | --- |
| Traffic | Requests per second | `sum(rate(http_requests_total[5m]))` |
| Errors | Share of 5xx | `sum(rate(http_requests_total{status=~"5.."}[5m])) / sum(rate(http_requests_total[5m]))` |
| Latency | Time that 95 % stay below | `histogram_quantile(0.95, sum by (le) (rate(http_request_seconds_bucket[5m])))` |
| Saturation | How full are we? | `jobs_waiting`, CPU, connections in the pool |

Why the 95th percentile and not the average? Suppose 94 requests take 0.1 seconds and 6 take 10 seconds. The average is 0.7 seconds, and nobody experienced that. The percentile says: one person in twenty waits ten seconds. Those people write to you, or they leave.

## Alarms that people respect

Do not raise an alarm for causes ("CPU at 90 %"), but for what **customers feel** ("2 % of the orders fail"). A busy processor without any effect is good use of your money. Agree on a target, such as "99.9 % of the orders succeed, 95 % within half a second". This is called a **service level objective**, SLO.

The 0.1 % that remain are your **error budget**: about 43 minutes per month. While there is some left, you may release boldly. When it is used up, you work on stability. This ends many quarrels between "we need features" and "we need quiet", because now there is a number.

Every alarm should name its first step: which page to open, whom to ask, how to go back to the last version. If an alarm goes off and nobody has to do anything, delete it. After ten false alarms, people ignore the eleventh, and that is the real one.

Where do you begin if you have nothing today? With three panels on one page: requests per second, share of errors, and the 95th percentile, each for the last 24 hours and compared with the same day last week. It takes an afternoon. Put the time of each release into the same picture as a line. Most problems begin at one of these lines, and you will see it at the first glance.

## Traces: one request through many services

A request passes the order service, the stock service and the payment. Which one was slow? In a trace, each step is a **span** with a start and an end. All spans of one request share a trace id, and the id travels to the next service in the header `traceparent`. The idea is small enough to build:

```go
package main

import (
	"context"
	"fmt"
	"strings"
	"time"
)

type span struct {
	name       string
	depth      int
	start, end time.Duration
}

type trace struct {
	begin time.Time
	spans []*span
}

type key struct{}
type place struct {
	t     *trace
	depth int
}

func Start(ctx context.Context, name string) (context.Context, func()) {
	p, ok := ctx.Value(key{}).(place)
	if !ok {
		p = place{&trace{begin: time.Now()}, 0}
	}
	s := &span{name: name, depth: p.depth, start: time.Since(p.t.begin)}
	p.t.spans = append(p.t.spans, s)
	return context.WithValue(ctx, key{}, place{p.t, p.depth + 1}), func() {
		s.end = time.Since(p.t.begin)
		if p.depth == 0 {
			show(p.t)
		}
	}
}

func show(t *trace) {
	for _, s := range t.spans {
		unit := 10 * time.Millisecond
		bar := strings.Repeat(" ", int(s.start/unit)) + strings.Repeat("#", max(1, int((s.end-s.start)/unit)))
		fmt.Printf("%-22s|%s\n", strings.Repeat("  ", s.depth)+s.name, bar)
	}
}

func step(ctx context.Context, name string, ms int, inner ...func(context.Context)) {
	ctx, end := Start(ctx, name)
	defer end()
	time.Sleep(time.Duration(ms)*time.Millisecond + 500*time.Microsecond)
	for _, f := range inner {
		f(ctx)
	}
}

func main() {
	step(context.Background(), "POST /orders", 10,
		func(ctx context.Context) { step(ctx, "check stock", 20) },
		func(ctx context.Context) {
			step(ctx, "payment", 10, func(ctx context.Context) { step(ctx, "call the bank", 150) })
		},
		func(ctx context.Context) { step(ctx, "save order", 10) })
}
```

```text
POST /orders          |####################
  check stock         | ##
  payment             |   ################
    call the bank     |    ###############
  save order          |                   #
```

One look is enough: the bank takes most of the time. Making your own code twice as fast would change nothing here. In real projects, use **OpenTelemetry**. It is the common standard for traces, metrics and logs, and nearly all tools understand it. There is a ready middleware for `net/http`, for pgx and for gRPC, so most spans appear without any work.

Write the trace id into every log line. Then one click leads from the slow trace to exactly its logs.

## Profiling: why is my own code slow?

If the trace shows that your own service is the slow part, ask **pprof**. It is built into Go. It looks a hundred times per second at what the program is doing, and at the end it tells you where it was seen most often:

```go
// file: slow/slow.go
package slow

import "strings"

func Join(words []string) string {
	s := ""
	for _, w := range words {
		s += w + "," // copies the whole text each time
	}
	return s
}

func JoinFast(words []string) string {
	var b strings.Builder
	for _, w := range words {
		b.WriteString(w)
		b.WriteByte(',')
	}
	return b.String()
}
```

```go
// file: slow/slow_test.go
package slow

import (
	"strings"
	"testing"
)

var words = strings.Fields(strings.Repeat("order ", 2000))

func BenchmarkJoin(b *testing.B) {
	for b.Loop() {
		Join(words)
	}
}

func BenchmarkJoinFast(b *testing.B) {
	for b.Loop() {
		JoinFast(words)
	}
}
```

```bash
go test ./slow -bench . -benchmem
go test ./slow -bench Join -cpuprofile cpu.out && go tool pprof -top cpu.out
```

```text
BenchmarkJoin        memory per call  12728111 bytes, allocations  2000
BenchmarkJoinFast    memory per call     46584 bytes, allocations    16
```

The same result, with a tiny part of the memory. For a running service, import `net/http/pprof` and offer it on a *separate, internal* port. Then `go tool pprof http://localhost:6060/debug/pprof/profile?seconds=10` shows what production is doing right now. `/debug/pprof/goroutine` finds leaks, and `/debug/pprof/heap` shows who holds the memory. Never make this port public.

Measure first, then change one thing, then measure again. Most guesses about slow code are wrong, also those of experienced people.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Ids as metric labels | The route pattern; ids belong into logs and traces |
| Looking at averages | Percentiles |
| Alarms on CPU and memory only | Alarms on errors and waiting time of customers |
| Everything logged at level Error | Error only if somebody must act |
| Optimising by feeling | Trace, then profile, then change |

## Exercises

1. Which kind of metric do you use for: failed payments, active WebSocket connections, size of uploaded files?
2. Your SLO is 99.9 % of successful requests per month. You have 10 million requests. How many may fail?
3. The p95 of your service is 200 ms, but one customer complains about 8 seconds each time. How do you search?

<details><summary>Solution to exercise 1</summary>

Failed payments only go up: a counter. Active connections go up and down: a gauge. Sizes of files are many different values: a histogram, with ranges such as 10 KB, 100 KB, 1 MB, 10 MB.
</details>

<details><summary>Solution to exercise 2</summary>

0.1 % of 10 million are 10,000. 10 million per month are about 4 per second. If a faulty release makes half of all requests fail, that is 2 per second, and the whole budget of the month is gone after less than an hour and a half. That shows how valuable a quick way back is.
</details>

<details><summary>Solution to exercise 3</summary>

The percentile hides this person, who belongs to the 5 %. Ask for the request id or the time, find the trace, and look at the longest span. Typical reasons: this customer has 40,000 orders and the query has no limit, or the customer is far away and the page makes thirty calls one after the other.
</details>

```questions
[B] What are the three pillars of observability?
Logs for single events, metrics for numbers over time, and traces for the path of one request through several services.
[B] What is the difference between a counter and a gauge?
A counter only increases, such as the number of requests. A gauge can rise and fall, such as the length of a queue.
[B] What does p95 mean?
95 % of the requests were at least this fast, and 5 % were slower.
[I] Why must labels of a metric have few different values?
Each combination of values is stored as its own time series. Ids as labels create millions of them and overload the monitoring.
[I] What are the four golden signals?
Traffic, errors, latency and saturation.
[I] How do traces work across several services?
Each request has a trace id that is passed on in a header. Every step records a span with start, end and parent, and a central system puts them together.
[A] What is an error budget and how does it guide decisions?
The share of failures that the target allows. While it lasts, teams can take risks with releases. When it is used up, stability gets priority. It replaces opinions with a number.
[A] A service gets slower over days until it is restarted. What do you look at?
Memory, number of goroutines and open connections over time. Then compare two heap or goroutine profiles from different moments to see what grows, for example a map without a limit or goroutines that wait for ever.
```

```quiz
[
  {"q": "Which label is dangerous for a metric?", "options": ["route", "status", "customer_id"], "answer": 2, "why": "It has as many values as you have customers."},
  {"q": "What should wake you up at night?", "options": ["CPU at 85 %", "3 % of all orders fail", "A slow test"], "answer": 1, "why": "Customers feel it, and somebody must act."},
  {"q": "A trace shows 150 of 200 ms in \"call the bank\". What do you improve?", "options": ["Your JSON code", "How you call the bank, for example later or in the background", "The database"], "answer": 1, "why": "Work where the time is spent."}
]
```
