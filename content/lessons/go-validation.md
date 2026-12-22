Your API works when people use it correctly. Now make it survive the rest: broken input, giant bodies, bugs in your own code, and the question "what happened at 14:03?". The tool for things that every request needs is called **middleware**, and in Go it is one simple idea.

## The problem it solves

You want to log each request. Also give each one an id, stop panics from killing the connection, and limit the size of bodies. You could copy ten lines into every handler. After twenty handlers, three of them have a mistake, and one was forgotten.

**An analogy.** At an airport, all passengers go through the same security check, no matter where they fly. The gates do not check passports again and again. Middleware is the security check, and handlers are the gates.

## Middleware is a function around a handler

A handler has the type `http.Handler`. A middleware takes one and returns another one that does something before or after:

```go
package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
)

type Middleware func(http.Handler) http.Handler

func say(name string) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			fmt.Println("->", name)
			next.ServeHTTP(w, r) // the next layer
			fmt.Println("<-", name)
		})
	}
}

// Chain puts the first middleware on the outside.
func Chain(h http.Handler, ms ...Middleware) http.Handler {
	for i := len(ms) - 1; i >= 0; i-- {
		h = ms[i](h)
	}
	return h
}

func main() {
	hello := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { fmt.Println("   handler") })
	h := Chain(hello, say("log"), say("login"))
	h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest("GET", "/", nil))
}
```

```text
-> log
-> login
   handler
<- login
<- log
```

It is like an onion. The request goes in through all layers, and the answer comes out in the reverse order. So the logging layer on the outside sees the total time, including the login check.

## Four useful layers

```go
// file: api/middleware.go
package main

import (
	"context"
	"crypto/rand"
	"log/slog"
	"net/http"
	"time"
)

type Middleware func(http.Handler) http.Handler

func Chain(h http.Handler, ms ...Middleware) http.Handler {
	for i := len(ms) - 1; i >= 0; i-- {
		h = ms[i](h)
	}
	return h
}

type ctxKey struct{} // an own type, so no other package can use the same key by accident

// RequestID gives every request a name that appears in all log lines and in the answer.
func RequestID(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		id := rand.Text()[:12]
		w.Header().Set("X-Request-ID", id)
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), ctxKey{}, id)))
	})
}

func requestID(ctx context.Context) string {
	id, _ := ctx.Value(ctxKey{}).(string)
	return id
}

// statusRecorder remembers the status, because ResponseWriter does not let us read it.
type statusRecorder struct {
	http.ResponseWriter
	status int
}

func (s *statusRecorder) WriteHeader(code int) {
	s.status = code
	s.ResponseWriter.WriteHeader(code)
}

func Logging(log *slog.Logger) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			start := time.Now()
			rec := &statusRecorder{w, http.StatusOK}
			next.ServeHTTP(rec, r)
			log.Info("request", "id", requestID(r.Context()), "method", r.Method, "path", r.URL.Path,
				"status", rec.status, "ms", time.Since(start).Milliseconds())
		})
	}
}

// Recover turns a panic into a normal 500, so one bug does not cut the connection without an answer.
func Recover(log *slog.Logger) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			defer func() {
				if p := recover(); p != nil {
					log.Error("panic", "id", requestID(r.Context()), "value", p)
					http.Error(w, `{"error":"internal error"}`, http.StatusInternalServerError)
				}
			}()
			next.ServeHTTP(w, r)
		})
	}
}

// LimitBody refuses bodies above n bytes.
func LimitBody(n int64) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			r.Body = http.MaxBytesReader(w, r.Body, n)
			next.ServeHTTP(w, r)
		})
	}
}
```

The **request id** is the most valuable of the four. A customer writes "I got an error". If the error page shows the id, you search for it in the logs and see every line that belongs to exactly this request.

The user sees only "internal error". The details of a panic, such as table names or paths, belong in your log and not on the screen of a stranger.

Let us walk through `Logging` slowly, because it contains the whole pattern. It receives a logger and returns a middleware. That middleware receives the next handler and returns a new handler. When a request arrives, the new handler notes the time, calls the next one, and writes the line when that call comes back. The three nested functions look confusing at first. Read them from the outside to the inside as three moments: *when the program starts*, *when the routes are built*, and *for each request*.

`statusRecorder` is a small trick that you will see everywhere in Go. It contains a `ResponseWriter` without a name (an **embedded** field), so it has all its methods. We replace only one of them, `WriteHeader`, to remember the number, and pass the call on.

### What belongs into middleware?

Things that are true for all or many routes and do not depend on what the request is about: ids, logs, limits, login, encryption of the connection. What does *not* belong there are rules of your business. "Only the owner may cancel this order" needs the order, so it belongs into the handler or the code behind it. If you hide such rules in a layer, the next reader of the handler does not see that they exist.

The context is a similar temptation. It can carry any value through all layers, but the compiler cannot check it. Use it for the request id and the user, and pass everything else as normal parameters.

## Validation: say everything at once

A form that complains about one field at a time drives people mad. Collect all problems and send them together:

```go
// file: api/validate.go
package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"unicode/utf8"
)

type NewOrder struct {
	Email  string `json:"email"`
	Item   string `json:"item"`
	Amount int    `json:"amount"`
}

// Problems maps a field to what is wrong with it.
type Problems map[string]string

func (o NewOrder) Check() Problems {
	p := Problems{}
	if at := strings.Index(o.Email, "@"); at < 1 || at == len(o.Email)-1 || len(o.Email) > 254 {
		p["email"] = "must be an email address"
	}
	if n := utf8.RuneCountInString(strings.TrimSpace(o.Item)); n < 1 || n > 100 {
		p["item"] = "must have 1 to 100 characters"
	}
	if o.Amount < 1 || o.Amount > 1000 {
		p["amount"] = "must be between 1 and 1000"
	}
	return p
}

// readJSON decodes exactly one JSON value and explains what is wrong.
func readJSON(r *http.Request, dst any) error {
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil {
		var tooBig *http.MaxBytesError
		var typeErr *json.UnmarshalTypeError
		switch {
		case errors.As(err, &tooBig):
			return fmt.Errorf("body is larger than %d bytes", tooBig.Limit)
		case errors.As(err, &typeErr):
			return fmt.Errorf("field %q must be of type %s", typeErr.Field, typeErr.Type)
		case errors.Is(err, io.EOF):
			return errors.New("body is empty")
		case strings.HasPrefix(err.Error(), "json: unknown field"):
			return errors.New(strings.TrimPrefix(err.Error(), "json: "))
		default:
			return errors.New("body is not valid JSON")
		}
	}
	if dec.Decode(&struct{}{}) != io.EOF {
		return errors.New("body must contain exactly one JSON value")
	}
	return nil
}
```

`DisallowUnknownFields` is a matter of taste for public APIs. It catches typing mistakes such as `"amonut"`, which otherwise would silently become an order with amount 0.

Notice `utf8.RuneCountInString`. `len("पुस्तक")` counts bytes and gives 18, although the word has far fewer characters. If you check the length of names with `len`, you treat people with other alphabets unfairly.

There are three kinds of checks, and they belong in different places:

1. **Form**: is this JSON, are the types right? `readJSON` answers with 400.
2. **Sense**: is the amount in a reasonable range? `Check` answers with 422. It needs no database, so it is a method that you can test in a microsecond.
3. **State**: does this item exist, is it in stock? Only the database knows, and only at the moment of writing. This check comes last, and you will build it in the data part.

Keep them apart, and each stays simple. Mixed together, they become the kind of function that nobody dares to change.

One word about "cleaning" input. Do not silently repair what people send, apart from spaces at the ends. If someone sends an amount of -3, do not make it 3. You would be guessing, and the person never learns that something went wrong. Refuse clearly instead. A strict API is a friendly API, because mistakes show up on the first day and not after a month in wrong data.

## Everything together

```go
// file: api/main.go
package main

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"os"
)

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

func createOrder(w http.ResponseWriter, r *http.Request) {
	var in NewOrder
	if err := readJSON(r, &in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	if p := in.Check(); len(p) > 0 {
		writeJSON(w, http.StatusUnprocessableEntity, map[string]any{"error": "invalid order", "fields": p})
		return
	}
	writeJSON(w, http.StatusCreated, in)
}

func routes(log *slog.Logger) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /orders", createOrder)
	mux.HandleFunc("GET /bug", func(w http.ResponseWriter, r *http.Request) {
		var m map[string]int
		m["x"] = 1 // a bug: the map was never created
	})
	return Chain(mux, RequestID, Logging(log), Recover(log), LimitBody(1<<20))
}

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	log.Info("listening", "addr", ":8080")
	http.ListenAndServe(":8080", routes(log))
}
```

```bash
curl -X POST localhost:8080/orders -d '{"email": "asha", "item": "", "amount": 0}'
curl -X POST localhost:8080/orders -d '{"amonut": 2}'
curl -X POST localhost:8080/orders -d '{"amount": "two"}'
curl localhost:8080/bug
curl -X POST localhost:8080/orders -d '{"email": "asha@example.com", "item": "book", "amount": 2}'
```

```text
{"error":"invalid order","fields":{"amount":"must be between 1 and 1000","email":"must be an email address","item":"must have 1 to 100 characters"}}
{"error":"unknown field \"amonut\""}
{"error":"field \"amount\" must be of type int"}
{"error":"internal error"}
{"email":"asha@example.com","item":"book","amount":2}
```

And the log of the server. The panic and the request share the same id:

```text
{"level":"ERROR","msg":"panic","id":"K7QX2MPLD4RA","value":"assignment to entry in nil map"}
{"level":"INFO","msg":"request","id":"K7QX2MPLD4RA","method":"GET","path":"/bug","status":500,"ms":0}
```

The order of the layers is no accident. `RequestID` is outside, so everyone else can use the id. `Logging` comes next, so that it also logs requests that ended with a panic. `Recover` is inside `Logging`, therefore the log line shows the status 500.

## Structured logs

`slog` writes one JSON object per line. That looks less friendly than a sentence, but machines can search it: *all requests with status 500 on /orders in the last hour*. Rules that pay off later:

- Constant message, changing values as fields: `log.Info("order created", "order_id", id)` and not `log.Info("order 42 created")`.
- Never log passwords, tokens or whole request bodies.
- `Error` means somebody should look at it. A wrong password of a user is no error of the server.

## Errors inside, errors outside

Inside your program, errors are Go values with details. Outside, they are a status and a short text. Translate them in *one* place:

```go
package main

import (
	"errors"
	"fmt"
)

var (
	ErrNotFound = errors.New("not found")
	ErrConflict = errors.New("already exists")
)

func toStatus(err error) (int, string) {
	switch {
	case err == nil:
		return 200, "ok"
	case errors.Is(err, ErrNotFound):
		return 404, "not found"
	case errors.Is(err, ErrConflict):
		return 409, "already exists"
	default:
		return 500, "internal error" // the details go to the log, not to the client
	}
}

func main() {
	fmt.Println(toStatus(fmt.Errorf("load order 7: %w", ErrNotFound)))
	fmt.Println(toStatus(errors.New("dial tcp 10.0.0.5:5432: connection refused")))
}
```

```text
404 not found
500 internal error
```

`%w` wraps an error and keeps the original inside, so `errors.Is` still finds it. The second line shows why the default case matters. The real text contains the address of your database, and the client never sees it.

## One shape for all errors

Decide once what an error looks like, and never deviate. Client programs then need only one piece of code for all errors. In our service, `error` is a short text for people and `fields` lists problems per field. If others build programs for your API, add a third part that machines can rely on, such as `"code": "amount_out_of_range"`. Texts get improved or translated, and a program that compares texts breaks each time. A code stays the same for ever.

There is also a standard for this, called *Problem Details* (RFC 9457), with fields such as `type`, `title` and `detail`. If your company has several teams and languages, using the standard saves a discussion. For a single service, your own simple shape is fine. What matters is that it is always the same.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Middleware forgets `next.ServeHTTP` | The handler never runs and the answer is empty |
| A string as context key | An own empty struct type |
| Whole error text sent to the client | Status and short text outside, details in the log |
| No limit for the body | `http.MaxBytesReader` |
| Validation only in the web page | The server must check again; anyone can use curl |

## Exercises

1. Write a middleware that refuses every request without the header `X-App-Version`.
2. In which order would you put login check, rate limit and logging, and why?
3. The email check here is very simple. Why is that a good decision?

<details><summary>Solution to exercise 1</summary>

```go
package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
)

func NeedVersion(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("X-App-Version") == "" {
			http.Error(w, "header X-App-Version is missing", http.StatusBadRequest)
			return // next is not called: the request ends here
		}
		next.ServeHTTP(w, r)
	})
}

func main() {
	h := NeedVersion(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { fmt.Fprint(w, "welcome") }))
	for _, v := range []string{"", "1.2"} {
		rec, req := httptest.NewRecorder(), httptest.NewRequest("GET", "/", nil)
		req.Header.Set("X-App-Version", v)
		h.ServeHTTP(rec, req)
		fmt.Println(rec.Code, rec.Body)
	}
}
```
</details>

<details><summary>Solution to exercise 2</summary>

Logging outside, so refused requests are visible too. Then a rate limit per address, because it is cheap and protects the expensive login check from someone who tries a million passwords. Then the login. A second limit per *user* can follow after the login.
</details>

<details><summary>Solution to exercise 3</summary>

The full rules for addresses are strange, and complicated patterns regularly refuse valid ones. The only real proof is a mail with a link that the person clicks. So check that it has roughly the right shape, and then send the mail.
</details>

```questions
[B] What is middleware?
A function that wraps a handler and does something before or after it, such as logging, login checks or limits.
[B] Why must the server validate input even if the web page already does?
Requests can come from any program. Checks in the browser are only for comfort.
[B] What is a request id good for?
It connects all log lines of one request and lets support find exactly the case that a user reports.
[I] Why does the order of middleware matter?
Outer layers see everything that happens inside. Logging must be outside of recovery and login to see their results, and cheap protection should come before expensive work.
[I] What does errors.Is do with wrapped errors?
It searches the whole chain created with %w for the given error, so callers can add context without breaking the check.
[I] What is structured logging?
Each line consists of named fields, usually as JSON, so that logs can be filtered and counted by machines.
[A] Recover catches panics in handlers. Which panics does it miss?
Panics in goroutines that the handler started. They end the whole program, so each such goroutine needs its own recovery or should not be started from a handler.
[A] How do you validate rules that need the database, such as a unique email?
Do not check first and insert later, because two requests can pass the check together. Put a unique constraint in the database, insert, and translate the violation into status 409.
```

```quiz
[
  {"q": "A middleware does not call next.ServeHTTP. What happens?", "options": ["The handler runs anyway", "The request ends in the middleware", "The program panics"], "answer": 1, "why": "That is how a login check refuses a request."},
  {"q": "What should a client see after a panic?", "options": ["The full error text", "A short message with status 500", "Nothing"], "answer": 1, "why": "Details help attackers, and you find them in the log."},
  {"q": "len(\"पुस्तक\") counts...", "options": ["characters", "bytes"], "answer": 1, "why": "Use utf8.RuneCountInString to count code points."}
]
```
