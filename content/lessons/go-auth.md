Your service can take orders. Now it has to know *who* is ordering, and make sure that nobody reads the orders of someone else. Security sounds like a topic for specialists. The basics are a handful of rules, and most break-ins happen because one of them was forgotten.

## The problem it solves

`GET /orders/42` returns order 42 to everyone who asks. Changing the number to 43 shows the order of a stranger, with the address. This fault has a name, *broken object level authorization*, and it has been at the top of the lists of real API weaknesses for years. No clever hacking is needed. Counting is enough.

**An analogy.** A hotel checks two things. At the desk, you show your passport: *who are you?* That is **authentication**. Your key card then opens room 214 and not 215: *what may you do?* That is **authorization**. A hotel that only checks passports and leaves all rooms open has the first and not the second. Many APIs are like that.

## Storing passwords

Never store a password, not even encrypted. Store a **hash**: a value that is easy to calculate from the password and practically impossible to turn back. If your database is stolen, the thief has no passwords.

A normal hash such as SHA-256 is wrong here, because it is too *fast*. A graphics card tries billions per second. Use a hash that is slow on purpose:

```go
// env: local
package main

import (
	"fmt"
	"time"

	"golang.org/x/crypto/bcrypt"
)

func main() {
	hash, err := bcrypt.GenerateFromPassword([]byte("correct horse"), 12) // 12: the cost, each step doubles the time
	if err != nil {
		panic(err)
	}
	fmt.Println(string(hash[:7]), "... length", len(hash))

	start := time.Now()
	fmt.Println("right:", bcrypt.CompareHashAndPassword(hash, []byte("correct horse")) == nil)
	fmt.Println("wrong:", bcrypt.CompareHashAndPassword(hash, []byte("password123")) == nil)
	fmt.Println("slow on purpose:", time.Since(start) > 100*time.Millisecond)

	again, _ := bcrypt.GenerateFromPassword([]byte("correct horse"), 12)
	fmt.Println("same password, same hash:", string(hash) == string(again))
}
```

```text
$2a$12$ ... length 60
right: true
wrong: false
slow on purpose: true
same password, same hash: false
```

The last line is important. bcrypt mixes a random **salt** into each hash and stores it inside. So two people with the same password have different hashes, and a thief cannot prepare a table of hashes in advance. bcrypt reads only the first 72 bytes of a password and Go refuses longer ones. The newer *argon2id* has no such limit. Both are good choices.

If you can avoid passwords completely, do it. "Sign in with Google" means that somebody else stores them, with a large security team.

## How does the server remember you?

HTTP forgets everything between two requests. After the login, the client therefore needs something to show each time. There are two common ways:

| | Session | Signed token (JWT) |
| --- | --- | --- |
| The client gets | A random number | A readable text with a signature |
| The server stores | Who belongs to this number | Nothing |
| Logout | Delete the entry: works at once | The token stays valid until it expires |
| Good for | Websites, one backend | Many services that must check without asking |

For a normal web application, take sessions. They are simpler and can be ended at once. Tokens are useful when ten services need to know the user and should not all ask the same database.

## A signed token, built by hand

You will use a library in real life. But build one once, and the magic disappears. A token has two parts: the data and a signature that only the owner of the secret can calculate.

```go
// file: auth/token.go
package auth

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"strings"
	"time"
)

type Claims struct {
	User    string `json:"sub"`
	Role    string `json:"role"`
	Expires int64  `json:"exp"`
}

var ErrToken = errors.New("invalid token")
var b64 = base64.RawURLEncoding

type Signer struct {
	secret []byte
	now    func() time.Time // a field, so that tests can move the clock
}

func NewSigner(secret string) (*Signer, error) {
	if len(secret) < 32 {
		return nil, errors.New("secret must have at least 32 characters")
	}
	return &Signer{[]byte(secret), time.Now}, nil
}

func (s *Signer) sign(data string) []byte {
	m := hmac.New(sha256.New, s.secret)
	m.Write([]byte(data))
	return m.Sum(nil)
}

func (s *Signer) Issue(user, role string, ttl time.Duration) string {
	raw, _ := json.Marshal(Claims{user, role, s.now().Add(ttl).Unix()})
	data := b64.EncodeToString(raw)
	return data + "." + b64.EncodeToString(s.sign(data))
}

func (s *Signer) Verify(token string) (Claims, error) {
	data, sig, ok := strings.Cut(token, ".")
	given, err := b64.DecodeString(sig)
	if !ok || err != nil || !hmac.Equal(given, s.sign(data)) { // check the signature before reading anything
		return Claims{}, ErrToken
	}
	raw, err := b64.DecodeString(data)
	if err != nil {
		return Claims{}, ErrToken
	}
	var c Claims
	if json.Unmarshal(raw, &c) != nil || s.now().Unix() >= c.Expires {
		return Claims{}, ErrToken
	}
	return c, nil
}
```

Four decisions in this small file are typical for all security code:

- **`hmac.Equal` instead of `==`.** A normal comparison stops at the first different byte. By measuring the time very exactly, an attacker could guess a signature byte by byte. `hmac.Equal` always takes the same time.
- **Signature first.** Data from an unknown person is not even parsed.
- **One error for everything.** The client learns "invalid" and not *why*.
- **An expiry.** A stolen token must stop working. 15 minutes is a common value, together with a second, longer lasting token that the server can revoke.

The content of a token is **readable by everyone**; it is only protected against changes. Never put secrets into it.

## From the token to the right order

Now the middleware that finds out who is asking, and a handler that checks what they may see:

```go
// file: main.go
package main

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"

	"example.com/orders/auth"
)

type userKey struct{}

func Login(s *auth.Signer, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		token, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
		c, err := s.Verify(token)
		if !ok || err != nil {
			w.Header().Set("WWW-Authenticate", "Bearer")
			http.Error(w, `{"error":"please log in"}`, http.StatusUnauthorized)
			return
		}
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), userKey{}, c)))
	})
}

type Order struct {
	ID    string `json:"id"`
	Owner string `json:"-"` // never leaves the server
	Item  string `json:"item"`
}

var orders = map[string]Order{"42": {"42", "asha", "book"}, "43": {"43", "ravi", "phone"}}

func readOrder(w http.ResponseWriter, r *http.Request) {
	me := r.Context().Value(userKey{}).(auth.Claims)
	o, ok := orders[r.PathValue("id")]
	if !ok || (o.Owner != me.User && me.Role != "support") {
		http.Error(w, `{"error":"no such order"}`, http.StatusNotFound)
		return
	}
	json.NewEncoder(w).Encode(o)
}

func Routes(s *auth.Signer) http.Handler {
	mux := http.NewServeMux()
	mux.Handle("GET /orders/{id}", Login(s, http.HandlerFunc(readOrder)))
	return mux
}

func main() {}
```

The handler gives the same answer for "does not exist" and "belongs to someone else". If it said 403 for the second case, a stranger could find out which order numbers exist.

And the user comes *only* from the token. If the handler took a user id from the body or the address, anybody could write any name there.

## Test the attacks

For security, tests of the good case are worth little. Write down what must *not* work:

```go
// file: main_test.go
package main

import (
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"example.com/orders/auth"
)

func TestAccess(t *testing.T) {
	good, _ := auth.NewSigner(strings.Repeat("k", 32))
	other, _ := auth.NewSigner(strings.Repeat("x", 32))
	asha := good.Issue("asha", "customer", time.Minute)
	forged := strings.Split(good.Issue("ravi", "support", time.Minute), ".")[0] + "." + strings.Split(asha, ".")[1]

	tests := []struct {
		name, path, header string
		want               int
	}{
		{"own order", "/orders/42", "Bearer " + asha, 200},
		{"other person's order", "/orders/43", "Bearer " + asha, 404},
		{"support may read", "/orders/43", "Bearer " + good.Issue("mina", "support", time.Minute), 200},
		{"no token", "/orders/42", "", 401},
		{"token without Bearer", "/orders/42", asha, 401},
		{"expired", "/orders/42", "Bearer " + good.Issue("asha", "customer", -time.Second), 401},
		{"signed with another secret", "/orders/42", "Bearer " + other.Issue("asha", "customer", time.Minute), 401},
		{"data exchanged, old signature", "/orders/43", "Bearer " + forged, 401},
		{"signature removed", "/orders/42", "Bearer " + strings.Split(asha, ".")[0] + ".", 401},
	}
	h := Routes(good)
	for _, tc := range tests {
		r := httptest.NewRequest("GET", tc.path, nil)
		r.Header.Set("Authorization", tc.header)
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, r)
		result := "ok  "
		if rec.Code != tc.want {
			result = "FAIL"
			t.Errorf("%s: got %d, want %d", tc.name, rec.Code, tc.want)
		}
		t.Log(result, rec.Code, tc.name)
	}
}
```

```bash
go test -v . | grep -E "ok  |FAIL" | sed 's/.*go:[0-9]*: //'
```

```text
ok   200 own order
ok   404 other person's order
ok   200 support may read
ok   401 no token
ok   401 token without Bearer
ok   401 expired
ok   401 signed with another secret
ok   401 data exchanged, old signature
ok   401 signature removed
ok  	example.com/orders	0.004s
```

## Cookies and CSRF

For websites, the session number usually travels in a **cookie**. The browser sends it by itself with every request to your address, even if the request was started by *another* website. So a bad page could contain a hidden form that orders something in the name of a logged-in visitor. This is **CSRF**, cross-site request forgery.

Three settings on the cookie stop most of it:

```go
// env: docs
http.SetCookie(w, &http.Cookie{
	Name: "session", Value: id, Path: "/",
	HttpOnly: true,                 // JavaScript cannot read it
	Secure:   true,                 // only over HTTPS
	SameSite: http.SameSiteLaxMode, // not sent with POST requests from other websites
	MaxAge:   8 * 3600,
})
```

Since Go 1.25, the standard library also has `http.CrossOriginProtection`. It refuses state-changing requests that a browser marks as coming from another website. Wrap your router with it: `http.NewCrossOriginProtection().Handler(mux)`.

If your client sends a token in the `Authorization` header, as in our example, CSRF is not possible in this form, because browsers never add this header by themselves.

## A limit for attempts

Without a limit, a program can try a thousand passwords per second. The package `golang.org/x/time/rate` implements a *token bucket*: a bucket with a few tokens that fills up slowly. Each attempt takes one.

```go
// env: local
package main

import (
	"fmt"
	"sync"
	"time"

	"golang.org/x/time/rate"
)

type Limits struct {
	mu   sync.Mutex
	seen map[string]*rate.Limiter
}

func (l *Limits) Allow(key string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.seen[key] == nil {
		l.seen[key] = rate.NewLimiter(rate.Every(10*time.Second), 5) // 5 at once, then one every 10 seconds
	}
	return l.seen[key].Allow()
}

func main() {
	l := &Limits{seen: map[string]*rate.Limiter{}}
	for i := 1; i <= 7; i++ {
		fmt.Print(l.Allow("asha"), " ")
	}
	fmt.Println("| someone else:", l.Allow("ravi"))
}
```

```text
true true true true true false false | someone else: true
```

Limit by account *and* by address. By account alone, somebody could lock out other people on purpose. This map also grows for ever; a real version removes old entries, or keeps the counters in Redis, which works for several servers together.

When a login fails, always give the same answer, "email or password is wrong", and take the same time for it. If the answer says "unknown email", a stranger can find out which of a million addresses have an account with you. For a dating site or a clinic, that alone is a scandal.

## A short list before you go live

- HTTPS everywhere. Without it, everything above is useless.
- Every handler with an id checks the owner. Search your code for `PathValue("id")` and look at each place.
- Secrets come from the environment or a secret manager, never from Git.
- Only parameters in SQL, never glued text. That is the topic of the next lesson.
- `govulncheck ./...` in your pipeline tells you about known holes in your libraries.
- Log failed logins, without the password.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Password stored with SHA-256 | bcrypt or argon2id |
| Login checked, owner not checked | Compare the owner in every handler |
| Secret written into the code | Environment, and replace the old secret: Git remembers it |
| Token valid for a year | Minutes, plus a refresh that can be revoked |
| Own invention instead of a library | Learn by building, use a proven library in production |

## Exercises

1. Why can a user with a valid token not become a "support" person by changing the text of the token?
2. A user changes the password after a theft. What must happen with sessions and tokens?
3. Write a function that creates a random session id. Why is `math/rand` wrong here?

<details><summary>Solution to exercise 1</summary>

The text can be changed, because it is only encoded. But then the signature no longer fits, and nobody can calculate a new one without the secret. The test "data exchanged, old signature" proves exactly this.
</details>

<details><summary>Solution to exercise 2</summary>

Delete all sessions of this user, so every device must log in again. Signed tokens cannot be deleted. Keep their life short, and store a "valid from" time per user that is compared for important actions.
</details>

<details><summary>Solution to exercise 3</summary>

```go
package main

import (
	"crypto/rand"
	"fmt"
)

func main() {
	id := rand.Text() // from crypto/rand: at least 128 bits of randomness
	fmt.Println(len(id), id != rand.Text())
}
```

`math/rand` is made for games and simulations. Its next numbers can be calculated from earlier ones. For everything secret, use `crypto/rand`.
</details>

```questions
[B] What is the difference between authentication and authorization?
Authentication finds out who somebody is. Authorization decides what this person may do.
[B] How are passwords stored?
As a slow, salted hash such as bcrypt or argon2id, never as text and never with a fast hash like SHA-256.
[B] What do the status codes 401 and 403 mean?
401: we do not know who you are, please log in. 403: we know you, but you may not do this.
[I] What does a signature on a token protect, and what not?
It protects against changes. The content can still be read by everybody who has the token.
[I] What is CSRF and how do you prevent it?
Another website makes the browser of a logged-in user send a request. SameSite cookies, checks of the origin, or tokens in a header prevent it.
[I] Why return 404 for an order of another person?
A 403 would confirm that the order exists. The same answer for both cases gives nothing away.
[A] Sessions or JWT for a system with ten services?
Often both: a session or revocable refresh token at the edge, and short-lived signed tokens between the services, so they can check locally while a logout still works within minutes.
[A] How do you replace a signing secret without logging everyone out?
Give each key an id and write it into the token. Sign with the new key, accept both for as long as old tokens live, then remove the old one.
```

```quiz
[
  {"q": "Why is SHA-256 wrong for passwords?", "options": ["It is broken", "It is too fast", "It is too long"], "answer": 1, "why": "Attackers can try billions per second."},
  {"q": "Where does the handler get the user from?", "options": ["From the verified token", "From the request body", "From the address"], "answer": 0, "why": "Everything else can be invented by the caller."},
  {"q": "A token is stolen. What limits the damage?", "options": ["Its length", "Its expiry", "The method"], "answer": 1, "why": "That is why it should live for minutes."}
]
```
