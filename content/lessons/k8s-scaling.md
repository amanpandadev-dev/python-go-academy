On a normal day, two workers are enough. On the day of the big sale, forty would be needed, and at night none. Nobody wants to sit there and turn the number up and down. Kubernetes can do it for you, if you choose the right signal. For workers behind a queue, the usual signal is the wrong one, and this lesson shows you why, and what to do instead.

## The problem it solves

At 20:00, the sale begins. In ten minutes, 30,000 orders arrive. Two workers manage 20 messages per second together. The last customer gets the confirmation after 25 minutes, calls the hotline, and orders a second time to be sure. If you ran forty workers all the time instead, you would pay for them for a whole month because of ten minutes.

**An analogy.** A supermarket watches the queues at the checkouts. More than four people in a line: "Please open checkout five". Nobody looks at how much the cashiers sweat. They look at **the queue**. For our workers, we want exactly that.

## The arithmetic behind it

Before you use any tool, understand the calculation. It is always the same formula, whatever the signal:

> wanted copies = current copies × current value ÷ target value, rounded up

```go
package main

import (
	"fmt"
	"math"
)

// wanted is the formula of the HorizontalPodAutoscaler, with its tolerance of 10 %.
func wanted(copies int, value, target float64, low, high int) int {
	ratio := value / target
	if math.Abs(ratio-1) <= 0.1 {
		return copies // close enough: do not flutter
	}
	return min(high, max(low, int(math.Ceil(float64(copies)*ratio))))
}

func main() {
	for _, cpu := range []float64{35, 72, 140, 900} {
		fmt.Printf("4 copies at %3.0f %% CPU, target 70 %%: %2d copies\n", cpu, wanted(4, cpu, 70, 2, 20))
	}
}
```

```text
4 copies at  35 % CPU, target 70 %:  2 copies
4 copies at  72 % CPU, target 70 %:  4 copies
4 copies at 140 % CPU, target 70 %:  8 copies
4 copies at 900 % CPU, target 70 %: 20 copies
```

Look at the second line: 72 % is nearly 70 %, so nothing happens. Without this tolerance, the number would jump up and down all the time. The last line shows the upper limit. It protects your wallet and your database.

## The API: by processor load

For programs that calculate while they work, the load of the processor is a good signal. The object is called **HorizontalPodAutoscaler**, HPA:

```yaml
# file: k8s/api-hpa.yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: api
  namespace: orders
spec:
  scaleTargetRef: {apiVersion: apps/v1, kind: Deployment, name: api}
  minReplicas: 3
  maxReplicas: 20
  metrics:
    - type: Resource
      resource:
        name: cpu
        target: {type: Utilization, averageUtilization: 70}
  behavior:
    scaleUp:
      stabilizationWindowSeconds: 0          # up: at once
      policies:
        - {type: Percent, value: 100, periodSeconds: 30}     # at most double every 30 seconds
    scaleDown:
      stabilizationWindowSeconds: 300        # down: only after 5 quiet minutes
      policies:
        - {type: Pods, value: 2, periodSeconds: 60}          # and gently
```

"70 %" refers to the *request* from the last lesson, and not to the machine. With a request of `100m`, 70 % are 70 milli-CPUs. **Without a request, this HPA cannot work at all.** This is the most frequent reason when it shows `<unknown>`.

The `behavior` part contains an important piece of wisdom: *up quickly, down slowly*. Too many copies for five minutes cost a few cents. Too few copies cost customers.

And remove the line `replicas:` from the Deployment. Otherwise each `kubectl apply` sets the number back to three, in the middle of the sale.

## Why CPU is the wrong signal for workers

A worker that sends mails spends most of its time waiting for the mail server. Its processor load is 3 %, even if 30,000 messages are waiting. An HPA with a CPU target would look at it and say: "3 %? That is far too many workers", and *remove* some. In the middle of the storm.

The right signal is outside of the pods: the queue. **KEDA** (*Kubernetes Event-driven Autoscaling*) is an addition for Kubernetes that knows more than 70 such sources: Pub/Sub, Kafka, SQS, RabbitMQ, PostgreSQL, a time table. It has one more talent that the HPA lacks: it can go down to **zero**.

```yaml
# file: k8s/worker-keda.yaml
apiVersion: keda.sh/v1alpha1
kind: TriggerAuthentication
metadata:
  name: google
  namespace: orders
spec:
  podIdentity: {provider: gcp}               # log in with the identity of the pod, without a key
---
apiVersion: keda.sh/v1alpha1
kind: ScaledObject
metadata:
  name: worker
  namespace: orders
spec:
  scaleTargetRef: {name: worker}             # our Deployment
  minReplicaCount: 0                         # nothing to do: nothing runs, nothing costs
  maxReplicaCount: 40
  pollingInterval: 15                        # look every 15 seconds
  cooldownPeriod: 300                        # to zero only after 5 minutes without work
  triggers:
    - type: gcp-pubsub
      authenticationRef: {name: google}
      metadata:
        subscriptionName: mail
        mode: SubscriptionSize
        value: "200"                         # one worker per 200 waiting messages
        activationValue: "0"                 # wake up from zero at the first message
```

KEDA is installed with Helm: `helm install keda kedacore/keda -n keda --create-namespace`. Behind the scenes, it creates an HPA and feeds it with the length of the queue. Only the step between zero and one is done by KEDA itself.

A small warning. The number of waiting messages comes from the monitoring of Google and is one to two minutes old. So KEDA reacts within minutes and not within seconds. For mails that is fine. If somebody waits for the result on the screen, keep a few workers running all the time with `minReplicaCount: 2`.

## How many messages per worker?

`value: "200"` is not a magic number. It follows from a question for the business: *how long may a message wait?* Let us simulate the evening of the sale and compare:

```go
package main

import (
	"fmt"
	"math"
)

// simulate returns the longest and the average waiting time and the total running time of all workers.
func simulate(perWorker int, target float64, low, high int) (longest, average, workerMinutes int) {
	sum, orders := 0.0, 0.0
	queue, workers := 0.0, low
	for t := 0; t < 3600; t++ {
		arriving := 1.0
		if t < 600 {
			arriving = 50 // the sale: 50 orders per second for 10 minutes
		}
		queue += arriving
		done := math.Min(queue, float64(workers*perWorker))
		queue -= done
		if workers > 0 {
			wait := queue / float64(workers*perWorker)
			longest = max(longest, int(wait))
			sum += wait * arriving
			orders += arriving
		}
		if t%30 == 0 { // the autoscaler looks every 30 seconds and at most doubles
			want := min(high, max(low, int(math.Ceil(queue/target))))
			if want > workers {
				workers = min(want, max(1, workers)*2)
			} else {
				workers = max(want, workers-2) // down gently
			}
		}
		workerMinutes += workers
	}
	return longest, int(sum / orders), workerMinutes / 60
}

func main() {
	fmt.Println("each worker does 5 messages per second")
	for _, c := range []struct {
		name      string
		target    float64
		low, high int
	}{
		{"always 2 workers", 1e9, 2, 2},
		{"always 40 workers", 1e9, 40, 40},
		{"0 to 40, 1 per 200", 200, 0, 40},
		{"2 to 40, 1 per 200", 200, 2, 40},
		{"2 to 40, 1 per 1000", 1000, 2, 40},
	} {
		l, a, cost := simulate(5, c.target, c.low, c.high)
		fmt.Printf("%-20s longest wait %4d s, average %4d s, worker minutes %4d\n", c.name, l, a, cost)
	}
}
```

```text
each worker does 5 messages per second
always 2 workers     longest wait 2400 s, average 1189 s, worker minutes  120
always 40 workers    longest wait    0 s, average    0 s, worker minutes 2400
0 to 40, 1 per 200   longest wait  280 s, average   55 s, worker minutes  132
2 to 40, 1 per 200   longest wait  124 s, average   37 s, worker minutes  202
2 to 40, 1 per 1000  longest wait  244 s, average  169 s, worker minutes  185
```

Now you can talk with numbers. Two workers are cheap and make people wait for the better part of an hour. Forty all the time are fast and expensive. The automatic versions give a short waiting time for less than a tenth of the price of forty.

Compare the last three lines closely. Going down to zero saves the most, but the first customers of the sale pay for it, because everything has to wake up first. Two workers that always run cut the longest wait by more than half. And a higher target of 1,000 saves little and makes the average customer wait four times as long. Which line is right for you is no technical question. Show the table to the people who own the shop.

## The pipe behind the workers

Forty workers with ten messages each are 400 at the same time. Can your database take that? Can the mail provider? If not, the autoscaler makes everything worse. The database gets slower, so the queue grows, so KEDA starts even more workers. This is a vicious circle, and it has ruined many a sale.

So work out `maxReplicaCount` **from the other end**. The mail provider allows 100 mails per second, and a worker sends 5 per second. Then more than 20 workers make no sense. The limit is not a formality. It is the most important number in the file.

## When the machines are full

More pods need more room. If no node has enough free, new pods stay `Pending`. A **cluster autoscaler**, or **Karpenter**, sees this and orders a new machine from the cloud. That takes one to three minutes. Managed offers such as GKE Autopilot do it without any work from you.

If minutes are too long, keep a reserve: some pods with a very low priority that do nothing. When real pods need the room, the empty ones are thrown out at once, and a new machine is ordered for *them* in the background.

Look at the whole chain from the message to the finished work, because each link takes time: KEDA notices the queue (up to 2 minutes), a machine is ordered (up to 3 minutes), the image is loaded (1 second with our 25 MB, a minute with 2 GB), and the program starts (well below a second in Go). Now you see why we made the image so small.

## Vertical, horizontal, or by the clock?

- **Horizontal**: more copies. The normal way for services without a memory of their own.
- **Vertical**: larger copies. The *VerticalPodAutoscaler* watches the real use and suggests requests. Very useful as an adviser, even if you never let it act.
- **By the clock**: if you *know* that the sale begins at 20:00, do not wait for the autoscaler. KEDA has a trigger `cron` that starts thirty workers at 19:50. Planned beats clever.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| HPA without CPU requests | Set requests; the percentage refers to them |
| CPU as a signal for waiting programs | Length of the queue, or age of the oldest message |
| Fixed `replicas` in the file next to an autoscaler | Remove the line |
| Maximum without thinking | Calculate it from the weakest partner |
| Scaling down cuts off running work | Grace period longer than the longest message |

## Exercises

1. 6 copies run at 50 %, the target is 75 %. How many does the HPA want?
2. Your worker does 4 messages per second. 80 arrive per second at the peak. Nobody should wait longer than 60 seconds. How many workers do you need at least, and what would you choose as the maximum?
3. Why should the API not go down to zero, while the worker may?

<details><summary>Solution to exercise 1</summary>

6 × 50 / 75 = 4. Because of `scaleDown`, it gets there in two steps after five quiet minutes.
</details>

<details><summary>Solution to exercise 2</summary>

80 / 4 = 20 workers just keep up. If a queue has already built up, 20 would never reduce it. So you need more, for example a maximum of 30. That leaves 40 messages per second to reduce the queue. If 2,400 messages are waiting, they are gone after a minute. Then check whether the database and the mail provider can take 120 messages per second.
</details>

<details><summary>Solution to exercise 3</summary>

Somebody is waiting for the API. If nothing runs, the first customer waits until a pod has started, or gets an error. The messages for the worker are safe in the queue, and half a minute more hurts nobody. This is once again the advantage of pub/sub: the queue separates the speed of the arrivals from the speed of the work.
</details>

```questions
[B] What does a HorizontalPodAutoscaler do?
It changes the number of pods so that a measured value, such as CPU load, stays near its target.
[B] What does the percentage of a CPU target refer to?
To the CPU request of the pods, not to the size of the node.
[B] What does KEDA add?
It scales by external signals such as the length of a queue, and can go down to zero copies.
[I] Why is CPU a bad signal for queue workers?
They often wait for the network. Their CPU stays low although thousands of messages are waiting, so a CPU based autoscaler would not react or even remove workers.
[I] Why scale up quickly and down slowly?
Missing capacity harms customers at once, while extra copies for some minutes cost little. Slow reduction also avoids constant changes.
[I] What happens if new pods find no room on any node?
They stay Pending until capacity is free or a cluster autoscaler adds a node, which takes minutes.
[A] How can autoscaling make an overload worse?
More workers put more load on a shared bottleneck such as the database. It gets slower, the queue grows, and even more workers start. The maximum must follow from the capacity of the bottleneck, together with limits per worker and backpressure.
[A] Queue length or age of the oldest message as a signal?
Length reacts proportionally and is simple, but its meaning depends on the processing speed. Age matches the promise to the customer but reacts late and does not say how many workers are missing. Many scale by length and raise alarms by age.
```

```quiz
[
  {"q": "3 copies, value 150, target 50. How many copies?", "options": ["3", "9", "6"], "answer": 1, "why": "3 × 150 / 50 = 9."},
  {"q": "From what do you calculate the maximum number of workers?", "options": ["From the weakest partner behind them", "From the number of customers", "It should be as high as possible"], "answer": 0, "why": "More workers cannot make the database faster."},
  {"q": "The HPA shows <unknown> for CPU. What is often missing?", "options": ["A Service", "The CPU request", "A label"], "answer": 1, "why": "A percentage needs a base value."}
]
```
