A backend is a program that waits for questions from other programs and answers them. In Go, the standard library is enough to write a real one. In this lesson you start the project of this course: a small **order service**. It grows with every lesson, until it runs on Kubernetes, talks to other services through a pub/sub system, and is created by Terraform.

## The problem it solves

A mobile app wants to place an order. A web page wants to show it. A warehouse program wants to know what to pack. None of them should touch your database directly. They need one place with clear rules: how to ask, what comes back, and what happens if something is wrong. That place is an **HTTP API**.

**An analogy.** Think of the counter in a post office. You do not walk into the storage room. You fill in a form, hand it over, and get a receipt or a clear "this address is missing". The counter is the API, the form is the request, the receipt is the response.

## A request and its answer

| Part | Example | Meaning |
| --- | --- | --- |
| Method | `POST` | What to do: GET reads, POST creates, PUT and PATCH change, DELETE removes |
| Path | `/orders/42` | Which thing |
| Header | `Content-Type: application/json` | Information about the message |
| Body | `{"item": "book"}` | The data |
| Status | `201 Created` | The result as a number |

The first digit of the status is the message: **2** worked, **4** your request is wrong, **5** the server has a problem.

## The smallest server

```go
// file: hello/main.go
package main

import (
	"fmt"
	"log"
	"net/http"
)

func main() {
	http.HandleFunc("GET /hello", func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintln(w, "hello from Go")
	})
	log.Fatal(http.ListenAndServe(":8080", nil))
}
```

Start it with `go run ./hello` and open `http://localhost:8080/hello`. Three things to understand:

- A **handler** is a function with two parameters: `w`, where you write the answer, and `r`, the request.
- `"GET /hello"` is a pattern of method and path. A POST to the same path gets the status 405, without any work from you.
- `ListenAndServe` runs until the program ends. Go starts a **goroutine for every request**, so one slow request does not block the others.

The last point is a strength of Go, and it has a price. Many handlers run at the same time, so data that they share must be protected.

## The order service

We split it into three files. First, the thing itself and a place to keep orders. For now this is a map in memory:

```go
// file: api/store.go
package main

import (
	"errors"
	"sync"
	"time"
)

type Order struct {
	ID      int       `json:"id"`
	Item    string    `json:"item"`
	Amount  int       `json:"amount"`
	Created time.Time `json:"created"`
}

var ErrNotFound = errors.New("order not found")

// Store keeps orders in memory. The mutex makes it safe for many requests at once.
type Store struct {
	mu     sync.RWMutex
	orders map[int]Order
	nextID int
}

func NewStore() *Store {
	return &Store{orders: map[int]Order{}, nextID: 1}
}

func (s *Store) Add(item string, amount int) Order {
	s.mu.Lock()
	defer s.mu.Unlock()
	o := Order{ID: s.nextID, Item: item, Amount: amount, Created: time.Now().UTC().Truncate(time.Second)}
	s.orders[o.ID] = o
	s.nextID++
	return o
}

func (s *Store) Get(id int) (Order, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	o, ok := s.orders[id]
	if !ok {
		return Order{}, ErrNotFound
	}
	return o, nil
}
```

The text in backticks, `json:"id"`, is a **struct tag**. It tells the JSON package which name to use outside. Go needs capital letters for fields that other packages may see, while JSON users expect small ones.

Without the mutex, two requests at the same moment could get the same `nextID`, or the program could stop with "concurrent map writes".

Now the handlers:

```go
// file: api/server.go
package main

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
)

type Server struct{ store *Store }

func (s *Server) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /orders", s.create)
	mux.HandleFunc("GET /orders/{id}", s.read)
	return mux
}

func (s *Server) create(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Item   string `json:"item"`
		Amount int    `json:"amount"`
	}
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		writeError(w, http.StatusBadRequest, "body is not valid JSON")
		return
	}
	if in.Item == "" || in.Amount < 1 {
		writeError(w, http.StatusUnprocessableEntity, "item and a positive amount are needed")
		return
	}
	writeJSON(w, http.StatusCreated, s.store.Add(in.Item, in.Amount))
}

func (s *Server) read(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.Atoi(r.PathValue("id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "id must be a number")
		return
	}
	o, err := s.store.Get(id)
	if errors.Is(err, ErrNotFound) {
		writeError(w, http.StatusNotFound, "no such order")
		return
	}
	writeJSON(w, http.StatusOK, o)
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}
```

Read `create` as a story: read the input, stop if it is broken, stop if it makes no sense, do the work, answer. Nearly every handler has this shape. Look at the **`return` after each error**. Without it, the function would continue and write a second answer. This is the most common beginner mistake in Go handlers.

`{id}` in the pattern is a wildcard, and `r.PathValue("id")` reads it. The order in `writeJSON` matters as well: headers first, then the status, then the body. After the first byte of the body, headers can no longer be changed.

The input has its own small struct. If we decoded directly into `Order`, a caller could send `"id": 999` and choose the number themselves.

Finally, the start:

```go
// file: api/main.go
package main

import (
	"log"
	"net/http"
	"time"
)

func main() {
	api := &Server{store: NewStore()}
	srv := &http.Server{
		Addr:              ":8080",
		Handler:           api.Routes(),
		ReadHeaderTimeout: 5 * time.Second, // a client that sends nothing cannot hold a connection for ever
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      10 * time.Second,
		IdleTimeout:       60 * time.Second,
	}
	log.Println("listening on", srv.Addr)
	log.Fatal(srv.ListenAndServe())
}
```

`http.ListenAndServe` from the first example has *no* time limits. That is fine for a test and dangerous on the internet: a few thousand clients that send one byte per minute could use up all connections. So create your own `http.Server` with limits.

## Try it

Start the service in one terminal:

```bash
go run ./api
```

And ask it from another one:

```bash
curl -X POST localhost:8080/orders -d '{"item": "book", "amount": 2}'
curl localhost:8080/orders/1
curl -w "status %{http_code}\n" localhost:8080/orders/99
curl -w "status %{http_code}\n" -X POST localhost:8080/orders -d '{"item": ""}'
curl -o /dev/null -w "status %{http_code}\n" -X DELETE localhost:8080/orders/1
```

```text
{"id":1,"item":"book","amount":2,"created":"2026-12-23T10:00:00Z"}
{"id":1,"item":"book","amount":2,"created":"2026-12-23T10:00:00Z"}
{"error":"no such order"}
status 404
{"error":"item and a positive amount are needed"}
status 422
status 405
```

The last line shows 405, *method not allowed*. We never wrote code for DELETE, and the router answered correctly by itself.

## Testing without a network

You do not need a running server for tests. The package `httptest` calls the handler directly:

```go
// file: api/server_test.go
package main

import (
	"net/http/httptest"
	"strings"
	"testing"
)

func TestOrders(t *testing.T) {
	h := (&Server{store: NewStore()}).Routes()
	tests := []struct {
		name, method, path, body string
		status                   int
		contains                 string
	}{
		{"create", "POST", "/orders", `{"item":"pen","amount":3}`, 201, `"id":1`},
		{"read", "GET", "/orders/1", "", 200, `"item":"pen"`},
		{"unknown", "GET", "/orders/7", "", 404, "no such order"},
		{"not a number", "GET", "/orders/abc", "", 400, "number"},
		{"broken json", "POST", "/orders", `{"item":`, 400, "JSON"},
		{"zero amount", "POST", "/orders", `{"item":"pen","amount":0}`, 422, "positive"},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			h.ServeHTTP(rec, httptest.NewRequest(tc.method, tc.path, strings.NewReader(tc.body)))
			if rec.Code != tc.status || !strings.Contains(rec.Body.String(), tc.contains) {
				t.Errorf("got %d %s", rec.Code, rec.Body)
			}
		})
	}
}
```

```bash
go test ./api -run TestOrders -v | grep -c -- "--- PASS"
```

```text
7
```

Seven lines: the six cases and the test around them. This is a **table test**, the usual style in Go. A new case is one new line, so you will really write them.

## What happens between the click and your handler

It helps to know the path once, because errors can happen at each station. The client looks up the address of your server (DNS) and opens a connection (TCP). Usually it then agrees on encryption (TLS), which a load balancer or proxy in front of your service often does for you. Then it sends the text of the request. Go reads the header, looks for a matching pattern in the router, and calls your handler in a new goroutine. When the handler returns, the answer is complete, and the connection stays open for a while for the next request.

This explains some typical messages. *Connection refused* means nobody listens on this port, so your program is not running or uses another one. A *timeout* means that something does not answer at all, often a firewall. *502 Bad Gateway* comes from the proxy and tells you that your service behind it did not answer properly. In all three cases, your handler was never reached, so searching for the fault there is a waste of time.

## Naming things in an API

A few customs make your API easy to guess:

- Use **nouns in the plural**: `/orders`, `/orders/42`, `/orders/42/items`. The method is the verb, so not `/createOrder`.
- Lists always have a limit: `/orders?limit=50&after=1200`.
- Times in UTC and in the format `2026-12-23T10:00:00Z`.
- Money as a whole number of the smallest unit, `"price_paise": 4999`. Floating point numbers cannot store 0.1 exactly.
- Errors always look the same, for example `{"error": "..."}`.

Once others use your API, you can add fields, but removing or renaming one breaks their programs. So start small. It is easy to give more later and hard to take something back.

## Do I need a framework?

For a long time, people used packages such as chi or Gin for routing. Since Go 1.22, the standard router understands methods and wildcards, and that is enough for most services. Learn the standard library first. All the popular routers build on the same `http.Handler`, so nothing you learn here is lost.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| No `return` after `writeError` | The handler goes on and writes twice |
| Map without a mutex | Protect it, or use a database |
| Status 200 with an error text | Use the status; programs read the number, not the text |
| Server without time limits | Own `http.Server` with timeouts |
| Decoding straight into the database struct | Own input struct with only the allowed fields |

## Exercises

1. Add `GET /orders` which returns all orders, sorted by id, at most 50.
2. Why does `Store.Get` use `RLock` and `Add` use `Lock`?
3. Add `DELETE /orders/{id}`. Which status do you send, and what should a second delete of the same order return?

<details><summary>Solution to exercise 1</summary>

```go
package main

import (
	"cmp"
	"fmt"
	"slices"
)

type Order struct{ ID int }

func list(orders map[int]Order, limit int) []Order {
	out := make([]Order, 0, len(orders)) // not nil, so JSON shows [] instead of null
	for _, o := range orders {
		out = append(out, o)
	}
	slices.SortFunc(out, func(a, b Order) int { return cmp.Compare(a.ID, b.ID) })
	return out[:min(limit, len(out))]
}

func main() {
	fmt.Println(list(map[int]Order{3: {3}, 1: {1}, 2: {2}}, 2))
}
```

A map has no order in Go, so you must sort. In the service, hold the read lock while you copy the values.
</details>

<details><summary>Solution to exercise 2</summary>

Many readers may read at the same time without disturbing each other, and `RLock` allows that. `Add` changes the map, so it must be alone. If reading is much more frequent than writing, this makes the service faster.
</details>

<details><summary>Solution to exercise 3</summary>

Send `204 No Content` with an empty body. For the second delete, both 204 and 404 are defended by good people. With 204, repeating the request is harmless: the wish "this order should not exist" is fulfilled. That helps clients which repeat a request after a lost connection. Choose one way and use it everywhere.
</details>

```questions
[B] What does a handler in net/http get and do?
It gets a ResponseWriter and a Request, reads the input, does its work and writes status, headers and body.
[B] What is the difference between the status codes 400, 404 and 500?
400 means the request is malformed, 404 that the thing does not exist, 500 that the server itself failed.
[B] What are struct tags like json:"id" for?
They tell the JSON package which name a field has outside of Go, and can hide or skip fields.
[I] How does Go handle many requests at the same time?
Each connection is served in its own goroutine. Handlers run concurrently, so shared data needs a mutex, a channel or a database.
[I] Why should you set timeouts on http.Server?
The default has none. Slow or hostile clients could hold connections open for ever until the server has no resources left.
[I] Why test handlers with httptest?
It calls the handler directly without a network, so tests are fast, need no free port and can check status and body exactly.
[A] How do you change a public API without breaking clients?
Add optional fields only, never change meanings. For breaking changes, offer a new version next to the old one, measure who still uses the old one, announce a date, then remove it.
[A] A handler starts a goroutine and uses r.Context() in it. What goes wrong?
The context is cancelled as soon as the handler returns, so the work stops half done. Give background work its own context, or better, hand it to a queue.
```

```quiz
[
  {"q": "What is missing after writeError(w, 400, ...)?", "options": ["panic", "return", "w.Close()"], "answer": 1, "why": "Otherwise the handler continues."},
  {"q": "Which status fits a created order?", "options": ["200", "201", "302"], "answer": 1, "why": "201 means Created."},
  {"q": "Two requests change the same map without a lock. What can happen?", "options": ["Nothing", "The program can crash", "Go adds a lock"], "answer": 1, "why": "Go detects it and stops with: concurrent map writes."}
]
```
