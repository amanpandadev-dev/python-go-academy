The start page of a shop shows the same twenty products to everybody. Asking the database for them ten thousand times per minute is a waste. **Redis** keeps such things in memory and answers in a fraction of a millisecond. A cache is easy to add and surprisingly hard to get right. This lesson shows both sides.

## The problem it solves

Your database answers in 5 milliseconds. That is fast, until 3,000 people come at once and the same question is asked 3,000 times. The processor of the database is busy with calculating the same answer again and again, and the important work, placing orders, has to wait.

**An analogy.** You work in a library, and everybody asks where the toilets are. After the tenth question you put up a sign. The sign is the cache. It saves you a lot of time. But if the toilets move and nobody changes the sign, everybody walks in the wrong direction, very quickly. That is the price of every cache: **it can be wrong**.

So before you add one, ask: how old may this answer be? For a list of popular products, a minute is fine. For the balance of an account, one second is too much, so do not cache it.

## Redis in one minute

Redis is a program that keeps keys and values in memory. Start it with `docker run -d -p 6379:6379 redis:8`. The commands are simple:

```go
// env: local
package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"time"

	"github.com/redis/go-redis/v9"
)

func main() {
	ctx := context.Background()
	rdb := redis.NewClient(&redis.Options{Addr: os.Getenv("REDIS_ADDR")})
	defer rdb.Close()
	rdb.FlushDB(ctx) // only for this example: empties everything

	rdb.Set(ctx, "greeting", "hello", 10*time.Second) // disappears by itself after 10 seconds
	fmt.Println(rdb.Get(ctx, "greeting").Val(), rdb.TTL(ctx, "greeting").Val())

	_, err := rdb.Get(ctx, "unknown").Result()
	fmt.Println("missing key:", errors.Is(err, redis.Nil))

	for range 3 {
		rdb.Incr(ctx, "visits") // counts safely, even from many servers at once
	}
	fmt.Println("visits:", rdb.Get(ctx, "visits").Val())

	rdb.ZAdd(ctx, "sold", redis.Z{Score: 12, Member: "book"}, redis.Z{Score: 40, Member: "pen"}, redis.Z{Score: 7, Member: "lamp"})
	fmt.Println("best sellers:", rdb.ZRevRange(ctx, "sold", 0, 1).Val())
}
```

```text
hello 10s
missing key: true
visits: 3
best sellers: [pen book]
```

`redis.Nil` means "there is no such key". It is not a failure, so treat it separately from real errors.

Besides plain values, Redis knows counters, lists, sets and sorted sets. They are why it is used for more than caching: rankings, rate limits, sessions, and short locks.

## Cache-aside: the usual pattern

Look in the cache. If the answer is there, use it. If not, ask the database and store the answer for next time:

```go
// file: cache/cache.go
package cache

import (
	"context"
	"encoding/json"
	"math/rand/v2"
	"time"

	"github.com/redis/go-redis/v9"
	"golang.org/x/sync/singleflight"
)

type Cache struct {
	rdb   *redis.Client
	group singleflight.Group
}

func New(rdb *redis.Client) *Cache { return &Cache{rdb: rdb} }

// Get returns the cached value for key, or loads and stores it.
func Get[T any](ctx context.Context, c *Cache, key string, ttl time.Duration, load func(context.Context) (T, error)) (T, error) {
	var v T
	if raw, err := c.rdb.Get(ctx, key).Bytes(); err == nil && json.Unmarshal(raw, &v) == nil {
		return v, nil // found
	}
	// Not found, or Redis has a problem: ask the source. Only one of many simultaneous callers does the work.
	res, err, _ := c.group.Do(key, func() (any, error) {
		v, err := load(ctx)
		if err != nil {
			return v, err // errors are not stored
		}
		if raw, err := json.Marshal(v); err == nil {
			jitter := time.Duration(rand.Int64N(int64(ttl)/10 + 1))
			c.rdb.Set(ctx, key, raw, ttl+jitter)
		}
		return v, nil
	})
	if err != nil {
		return v, err
	}
	return res.(T), nil
}

func (c *Cache) Forget(ctx context.Context, key string) error { return c.rdb.Del(ctx, key).Err() }
```

Four decisions are hidden in these few lines, and each one prevents a known disaster:

1. **If Redis is down, we ask the database.** A cache is an extra. The service gets slower, but it works.
2. **`singleflight`.** Imagine a popular key that expires. In the same millisecond, 500 requests find nothing, and all 500 ask the database. This is a **cache stampede**. `singleflight` lets the first one ask, and the other 499 wait for its answer.
3. **Jitter.** After a restart, you fill a thousand keys at the same time. With exactly equal lifetimes, they all expire together an hour later. A small random addition spreads them.
4. **Errors are not stored.** Otherwise a hiccup of one second would be served for a whole minute.

Let us count how often the database is really asked:

```go
// file: main.go
package main

import (
	"context"
	"fmt"
	"os"
	"sync"
	"sync/atomic"
	"time"

	"example.com/orders/cache"
	"github.com/redis/go-redis/v9"
)

func main() {
	ctx := context.Background()
	rdb := redis.NewClient(&redis.Options{Addr: os.Getenv("REDIS_ADDR")})
	c := cache.New(rdb)
	c.Forget(ctx, "popular")

	var asked atomic.Int64
	slowQuery := func(context.Context) ([]string, error) {
		asked.Add(1)
		time.Sleep(50 * time.Millisecond) // stands in for the database
		return []string{"pen", "book"}, nil
	}

	var wg sync.WaitGroup
	for range 500 {
		wg.Go(func() { cache.Get(ctx, c, "popular", time.Minute, slowQuery) })
	}
	wg.Wait()
	fmt.Println("500 requests at once, database asked", asked.Load(), "time")

	v, _ := cache.Get(ctx, c, "popular", time.Minute, slowQuery)
	fmt.Println(v, "still", asked.Load())

	c.Forget(ctx, "popular") // the list changed
	cache.Get(ctx, c, "popular", time.Minute, slowQuery)
	fmt.Println("after a change:", asked.Load())

	broken := cache.New(redis.NewClient(&redis.Options{Addr: "localhost:1", MaxRetries: -1, DialTimeout: 50 * time.Millisecond}))
	v, err := cache.Get(ctx, broken, "popular", time.Minute, slowQuery)
	fmt.Println("Redis is down:", v, err)
}
```

```bash
go run . 2>/dev/null
```

```text
500 requests at once, database asked 1 time
[pen book] still 1
after a change: 2
Redis is down: [pen book] <nil>
```

`singleflight` works inside one copy of your service. With ten copies, the database gets at most ten questions instead of 500, which is good enough.

Read the function `Get` once more with the eyes of someone who has never seen a cache. The caller says *what* it wants (`key`), *how old* it may be (`ttl`) and *how to get it* (`load`). The rest is hidden. That is a good sign for a design: the handler stays one line long, and all difficult decisions are in one place, where you can test them. The `[T any]` makes the function work for every type, from a single product to a list.

## When the data changes

There is a well-known joke that naming things and cache invalidation are the two hard problems in our field. Your options, from simple to difficult:

| Way | What it means | Good for |
| --- | --- | --- |
| **Only a lifetime** | Wrong for at most 60 seconds | Lists, texts, statistics |
| **Delete after a change** | After the commit, delete the key | Single things, such as one product |
| **Version in the key** | `product:42:v7`; a change uses a new key | Things that are read very often |

Two rules for deleting. First, delete the key and do not write the new value into it. With two changes at the same time, the older value could be written last and stay. Second, delete *after* the commit. If you delete before, another request reads the old value from the database and stores it again.

Keep a lifetime even if you delete. It is your insurance for the day when a delete is lost because the network failed.

## A rate limit for all servers together

In the security lesson, each server counted for itself. With Redis, they share one counter:

```go
// env: local
package main

import (
	"context"
	"fmt"
	"os"
	"time"

	"github.com/redis/go-redis/v9"
)

// One script runs as a single step, so no other request can come in between.
var limit = redis.NewScript(`
local n = redis.call("INCR", KEYS[1])
if n == 1 then redis.call("PEXPIRE", KEYS[1], ARGV[1]) end
return n`)

func allowed(ctx context.Context, rdb *redis.Client, who string, max int64, window time.Duration) (bool, error) {
	n, err := limit.Run(ctx, rdb, []string{"rate:" + who}, window.Milliseconds()).Int64()
	return n <= max, err
}

func main() {
	ctx := context.Background()
	rdb := redis.NewClient(&redis.Options{Addr: os.Getenv("REDIS_ADDR")})
	rdb.Del(ctx, "rate:asha")
	for range 5 {
		ok, err := allowed(ctx, rdb, "asha", 3, time.Minute)
		fmt.Print(ok, " ", err, "  ")
	}
	fmt.Println()
}
```

```text
true <nil>  true <nil>  true <nil>  false <nil>  false <nil>
```

Why the script? If the program did `INCR` and then `EXPIRE` as two commands and crashed in between, the counter would never expire. This customer would be locked out for ever. Small scripts in Redis run without interruption, so they are the right tool when several commands belong together.

## Is Redis a database?

It *can* write its data to disk. But by default, a crash may lose the last second, and everything must fit into memory. So keep a simple rule: **Redis may only contain what you can calculate again or afford to lose.** Orders belong in PostgreSQL.

Set `maxmemory` and the policy `allkeys-lru`. When the memory is full, Redis then removes what was not used for the longest time. Without this setting, it refuses to write, or the operating system ends it.

Never open the port of Redis to the internet. Old installations without a password were found and taken over within hours.

## Do you need a cache at all?

Often the honest answer is "not yet". Look at the slow query first. In the last lesson, an index made it much more than twenty times faster, without any risk of old data. Add a cache when three things are true: the query is already good, the same question comes very often, and a slightly old answer does no harm.

And measure the **hit rate**, the share of requests that the cache could answer. With 95 %, it does great work. With 20 %, it costs more than it gives, and you should remove it.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Keys without a lifetime | Always set one |
| The service fails when Redis is down | Ask the source; use short time limits for Redis |
| The user is missing in the key | `orders:list:asha`, not `orders:list` |
| Caching the balance or the stock for buying | Ask the database when money or goods move |
| `KEYS *` in production | It blocks everybody; use `SCAN` |

The third one is the worst of all. If the key does not contain the user, Ravi sees Asha's orders. Before you store something, ask who may see it, and put everything that changes the answer into the key.

## Exercises

1. A product page is cached for 10 minutes. The price changes. How do you make sure that nobody pays the old price?
2. Your hit rate is 30 %. Name two possible reasons.
3. Someone asks for the products 900001, 900002 and so on, which do not exist. Each request goes through to the database. What can you do?

<details><summary>Solution to exercise 1</summary>

Delete the key when the price is changed, so the page is right within moments. But the decisive place is the order itself: when the customer pays, read the price from the *database* inside the transaction. If it differs from the price on the page, tell the customer. A cache may be wrong on a page, never on a bill.
</details>

<details><summary>Solution to exercise 2</summary>

The lifetime is too short compared with how often a key is asked for. Or the keys are too special, for example because they contain the exact time or a random number, so almost no two requests share one. A third reason is too little memory: Redis throws keys out before they are used again. `INFO stats` shows `evicted_keys`.
</details>

<details><summary>Solution to exercise 3</summary>

Store the answer "does not exist" as well, with a short lifetime such as 30 seconds. Combine it with the rate limit, since ordinary people do not ask for a thousand unknown products per minute. Check the form of the id first, so that obvious nonsense never reaches the database.
</details>

```questions
[B] What is a cache?
A fast store for answers that were calculated before, so that the slow source is asked less often. Its answers can be out of date.
[B] What is a TTL?
Time to live: how long an entry stays before it disappears by itself.
[B] What is the cache-aside pattern?
The application looks into the cache first. If nothing is found, it asks the source and stores the answer in the cache.
[I] What is a cache stampede and how do you prevent it?
Many requests miss the same expired key at once and all hit the database. Let one request load the value while the others wait, and add random variation to lifetimes.
[I] Why delete a key after a change instead of writing the new value?
With parallel changes, an older value could be written last and stay. After a delete, the next reader loads the current state.
[I] What should happen when Redis is not reachable?
The service continues with the database, with short time limits for Redis and an alarm, because the cache is only an addition.
[A] How can cache and database still disagree although you delete after the commit?
A reader loaded the old value before the commit and stores it after the delete, or the delete is lost. A lifetime limits the damage. Delayed second deletes, versions in the key, or deletes driven by change events reduce it further.
[A] Is a lock in Redis safe enough for payments?
Not alone. The holder can pause longer than the lifetime of the lock, and then two hold it. Protect the write itself with a unique key, a condition or a growing token in the database.
```

```quiz
[
  {"q": "Redis stops working. What should your service do?", "options": ["Stop too", "Ask the database", "Return empty lists"], "answer": 1, "why": "A cache is an addition and not the truth."},
  {"q": "What must be in the key for \"my orders\"?", "options": ["The user", "The time", "Nothing special"], "answer": 0, "why": "Otherwise people see the data of others."},
  {"q": "The query is slow. What do you try first?", "options": ["A cache", "An index", "More servers"], "answer": 1, "why": "It is faster and never out of date."}
]
```
