Your programs run on Kubernetes. But the settings are written into the deployment, there is no password management, and Kubernetes cannot tell whether your service is really healthy. In this lesson the deployment becomes ready for production: settings, secrets, health checks, resources, and a clean stop.

## The problem it solves

You release a new version. It starts, but it needs eight seconds until the database connection is ready. Kubernetes sees "the process is running" and sends customers at once. Eight seconds of errors, at each release. A week later, a pod uses more and more memory, until the whole machine stands still and takes ten other services with it. Kubernetes could have prevented both. It just did not know enough about your program.

**An analogy.** A new cook starts in a restaurant. A good manager asks: *Are you ready? Then I will send orders. Are you all right? If not, take a break. How much space do you need in the kitchen?* Kubernetes asks the same three questions, but only if you tell it how.

## Settings: ConfigMap

The image is the same everywhere, and the settings come from outside. A **ConfigMap** is a list of names and values:

```yaml
# file: k8s/config.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: orders-config
  namespace: orders
data:
  PROJECT_ID: demo
  TOPIC: orders
  SUBSCRIPTION: mail
  WORKERS: "10"                  # always text, so numbers need quotes
  GRACE_SECONDS: "20"
```

A running pod does not notice when a ConfigMap changes, because environment variables are read only at the start. So people change a value, apply it, and wonder why nothing happens. `kubectl rollout restart deployment/api` helps. A better way comes with Kustomize in the last lesson of this part: the name of the ConfigMap then contains a fingerprint of its content, so every change automatically starts new pods.

## Secrets

A **Secret** looks almost the same and is meant for passwords:

```yaml
# file: k8s/secret-example.yaml
apiVersion: v1
kind: Secret
metadata:
  name: orders-db
  namespace: orders
type: Opaque
stringData:
  DATABASE_URL: postgres://app:change-me@db:5432/orders     # an example. Real values never go into Git
```

Let us look at how well a Secret is protected:

```bash
kubectl apply -f k8s/secret-example.yaml
kubectl -n orders get secret orders-db -o jsonpath='{.data.DATABASE_URL}'
kubectl -n orders get secret orders-db -o jsonpath='{.data.DATABASE_URL}' | base64 -d
```

```text
secret/orders-db configured
cG9zdGdyZXM6Ly9hcHA6Y2hhbmdlLW1lQGRiOjU0MzIvb3JkZXJz
postgres://app:change-me@db:5432/orders
```

The strange text is **not encrypted**. It is only written in another way, and everybody can turn it back. The benefit of a Secret is that you can give rights for it separately. So for real passwords, you need one of these:

- a **secret manager** of the cloud, and the *External Secrets Operator*, which copies values from there into the cluster,
- **Sealed Secrets** or **SOPS**, which encrypt the file so that it may be stored in Git,
- best of all, **no password at all**: with *Workload Identity*, a pod logs in to cloud services with its own identity. We will do this for Pub/Sub with Terraform.

How do you decide what goes where? Ask what would happen if the value appeared in a public chat. The name of a topic: nothing, so ConfigMap. An address with a password inside: a disaster, so Secret. If you are not sure, treat it as a secret. And keep the two lists short. Every setting is one more thing that can be wrong at three in the morning. If a value never differs between your environments, it is no setting. Leave it as a constant in the code, where it is tested together with everything else.

## The complete Deployment

```yaml
# file: k8s/api.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
  namespace: orders
spec:
  replicas: 3
  selector:
    matchLabels: {app: api}
  strategy:
    rollingUpdate:
      maxUnavailable: 0            # never fewer than 3 during an update
      maxSurge: 1                  # one more for a moment is allowed
  template:
    metadata:
      labels: {app: api}
    spec:
      terminationGracePeriodSeconds: 40
      containers:
        - name: api
          image: orders-api:1.0.0
          ports:
            - {name: http, containerPort: 8080}
          envFrom:
            - configMapRef: {name: orders-config}
            - secretRef: {name: orders-db}
          env:
            - name: GOMEMLIMIT
              value: 230MiB
          resources:
            requests: {cpu: 100m, memory: 128Mi}
            limits: {memory: 256Mi}
          startupProbe:
            httpGet: {path: /livez, port: http}
            periodSeconds: 2
            failureThreshold: 30   # up to 60 seconds to start
          readinessProbe:
            httpGet: {path: /readyz, port: http}
            periodSeconds: 5
            failureThreshold: 2
          livenessProbe:
            httpGet: {path: /livez, port: http}
            periodSeconds: 10
            failureThreshold: 3
          lifecycle:
            preStop:
              sleep: {seconds: 5}
```

`envFrom` turns *all* entries of the ConfigMap and the Secret into environment variables. Your `config.Load` from the lesson on shutdown reads them without knowing anything about Kubernetes.

## The three questions

- **`startupProbe`**: *Have you started?* Until this succeeds, the other two are silent.
- **`readinessProbe`**: *May I send you customers?* If not, the pod is taken out of the Service. It is not restarted.
- **`livenessProbe`**: *Are you stuck?* If yes, the container is restarted.

You already know from the lesson on shutdown why `/livez` must never ask the database. A wrong liveness probe is more dangerous than none. It can turn a small problem into a failure of everything, because all pods are restarted at once. If you are not sure, leave it out. A Go program that crashes is restarted anyway.

What if a release is broken, and the new pods never become ready? Let us try. We name an image whose pods never get ready:

```bash
kubectl -n orders set image deployment/api api=orders-api:broken
kubectl -n orders rollout status deployment/api
kubectl -n orders get pods -l app=api
```

```text
error: deployment "api" exceeded its progress deadline
3 orders-api:1.0.0 Running
1 orders-api:broken Pending
```

The update got stuck, and the three old pods kept working. No customer noticed anything. That is what `maxUnavailable: 0` and an honest readiness probe do for you. In your pipeline, `kubectl rollout status` ends with an error in this case, so the pipeline turns red and can call `rollout undo`.

## Requests and limits

| | Meaning | If you exceed it |
| --- | --- | --- |
| `requests` | Reserved for you. The scheduler plans with it | Nothing |
| `limits.memory` | The wall | The container is ended: `OOMKilled` |
| `limits.cpu` | A brake | It gets slower |

`100m` means 100 *milli*-CPUs, a tenth of a core. `Mi` are mebibytes.

How do you find good numbers? Measure for a week with `kubectl top pods` or in your dashboard. Set the memory request near the normal use and the limit clearly above the highest value. For the processor, set a request and usually *no* limit: a limit slows your program down, although the machine might be idle at that moment.

Without requests, the scheduler is blind. It puts twenty pods on one machine, because each one claims to need nothing. This is the most common cause of the sentence "Kubernetes is so unreliable".

Think of a hotel to remember the difference. The *request* is the room that you booked: it is yours, whether you sleep in it or not, and the hotel is full when all rooms are booked. The *limit* is the rule that at most four people may be in your room. A hotel that takes guests without any booking will be chaos on the first busy evening.

## The clean stop

When a pod has to go, two things happen **at the same time**: it gets SIGTERM, and it is removed from the Service. The removal needs a moment to reach all machines. So requests still arrive while your program is already closing its door. The cure is a short pause *before* SIGTERM: `preStop: sleep`. The whole time table:

```tree
0 s    pod is marked for removal -> Service stops sending (takes 1 to 3 s to arrive everywhere)
0-5 s  preStop: the program continues to work normally
5 s    SIGTERM -> not ready, Shutdown, finish running requests (at most GRACE_SECONDS = 20)
25 s   normally long finished
40 s   SIGKILL, if it is still running (terminationGracePeriodSeconds)
```

Do the sum once for your service: pause plus grace time must be *less* than `terminationGracePeriodSeconds`. Here 5 + 20 = 25, below 40. If your worker needs up to two minutes per message, set 150 there.

For the **worker**, the pause is not necessary, since nobody sends it requests. Its `Receive` stops on SIGTERM, finishes the running messages, and the rest stays safely with Pub/Sub. And if it is killed anyway? Then the acks are missing, and the messages come again. You prepared for this with the inbox. See how the parts of this course fit together?

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Liveness checks the database | Only the program itself |
| No `requests` | Measure, then set |
| Real passwords in Git | Secret manager, or no password at all |
| Changed ConfigMap, old behaviour | Pods must be restarted |
| Grace period shorter than the longest work | Do the sum |

## Exercises

1. A pod shows `OOMKilled` every few hours. What are the two possible reasons, and how do you tell them apart?
2. Write the `resources` and the `terminationGracePeriodSeconds` for a worker that uses 200 MB normally, 350 MB at most, and needs up to 60 seconds per message.
3. Your service needs a file `rules.json` instead of variables. How do you bring it into the pod?

<details><summary>Solution to exercise 1</summary>

Either the limit is too low for normal work, or the program has a leak. Look at the curve of the memory. If it rises to a level and stays there, just below the limit, raise the limit. If it climbs in a straight line until the end and starts again, it is a leak. Then take a heap profile with pprof.
</details>

<details><summary>Solution to exercise 2</summary>

```yaml
apiVersion: apps/v1
kind: Deployment
metadata: {name: slow-worker, namespace: orders}
spec:
  selector: {matchLabels: {app: slow-worker}}
  template:
    metadata: {labels: {app: slow-worker}}
    spec:
      terminationGracePeriodSeconds: 75      # 60 seconds of work and a reserve
      containers:
        - name: worker
          image: orders-worker:1.0.0
          resources:
            requests: {cpu: 100m, memory: 220Mi}
            limits: {memory: 450Mi}
```
</details>

<details><summary>Solution to exercise 3</summary>

Put the content into a ConfigMap and mount it as a file:

```yaml
apiVersion: v1
kind: ConfigMap
metadata: {name: rules, namespace: orders}
data:
  rules.json: |
    {"max_amount": 1000}
---
apiVersion: v1
kind: Pod
metadata: {name: with-file, namespace: orders}
spec:
  containers:
    - name: api
      image: orders-api:1.0.0
      volumeMounts:
        - {name: rules, mountPath: /etc/orders, readOnly: true}
  volumes:
    - name: rules
      configMap: {name: rules}
```

The program then reads `/etc/orders/rules.json`. Mounted files, unlike variables, are updated about a minute after a change, but your program must read them again.
</details>

```questions
[B] What is a ConfigMap for?
It holds settings outside of the image and passes them to pods as environment variables or files.
[B] Are Kubernetes Secrets encrypted?
By default they are only encoded in base64. Protection comes from access rights, encryption of the storage and external secret managers.
[B] What does a readiness probe do?
It decides whether a pod gets requests from the Service. A failing pod is taken out but not restarted.
[I] What is the difference between requests and limits?
Requests are reserved and used for scheduling. Limits are the maximum: exceeding the memory limit ends the container, exceeding the CPU limit slows it down.
[I] Why does a preStop pause prevent errors during updates?
The pod gets SIGTERM while other nodes still send requests for a moment. The pause keeps it working until the removal has reached everyone.
[I] What do maxUnavailable and maxSurge control?
How many pods may be missing and how many may exist additionally during a rolling update.
[A] Why do many teams set no CPU limit?
The limit throttles even if the node is idle, which causes hard-to-explain latency. Requests already guarantee a fair share when it gets tight. Exceptions are shared clusters that need strict separation or accounting.
[A] How do pods access cloud services without stored keys?
With workload identity: the pod gets a short-lived token for its service account, the cloud trusts the cluster as an issuer and exchanges it for temporary access with exactly defined rights.
```

```quiz
[
  {"q": "The new version never becomes ready. What do customers see with maxUnavailable: 0?", "options": ["Errors", "The old version, as before", "An empty page"], "answer": 1, "why": "Old pods stay until new ones are ready."},
  {"q": "What does base64 do with a password?", "options": ["Encrypts it", "Writes it in another form that everybody can read back", "Shortens it"], "answer": 1, "why": "It is an encoding and not protection."},
  {"q": "A container exceeds its memory limit. What happens?", "options": ["It gets slower", "It is ended", "It gets more"], "answer": 1, "why": "The state is then OOMKilled."}
]
```
