One container on one server is easy. Then the server breaks at night, or a campaign brings ten times as many users, or you want a new version without a pause. **Kubernetes** (short: K8s) watches your containers and does the things that a tired human would do at 3 a.m. This lesson gives you the core of it, always with the model service from the Docker lesson.

## The problem it solves

You run your service on three servers. By hand, you must decide which container runs where, start a new one when one dies, spread the requests, change all three for an update, and do it all again when a server is replaced. That is boring, and people make mistakes with boring work.

**An analogy.** An orchestra has a conductor with a score. The score says: three violins. If a violinist falls ill, the conductor sends in a replacement. You do not call the replacement yourself. You only write the score. In Kubernetes, you write *what you want* into a file, and the system keeps comparing the wish with reality and repairs every difference. This is called **desired state**, and it is the one idea you need to understand.

## The words

| Word | Meaning |
| --- | --- |
| **Cluster** | All machines together |
| **Node** | One machine |
| **Pod** | The smallest unit: usually one running container |
| **Deployment** | "I want 3 pods of this image", including updates |
| **Service** | One stable address in front of changing pods |
| **ConfigMap, Secret** | Settings and passwords from outside |
| **Namespace** | A folder for the things of one team or project |

## Your own cluster on a laptop

You do not need a cloud account. **kind** runs a small cluster inside Docker:

```bash
kind create cluster --name learn
kind load docker-image churn:1 --name learn      # gives the cluster your local image
kubectl get nodes
```

`kubectl` is the command that talks to the cluster. When you are done, `kind delete cluster --name learn` removes everything.

## The deployment

```yaml
# file: deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: churn
spec:
  replicas: 3                          # the wish: three copies
  selector:
    matchLabels: {app: churn}          # which pods belong to me
  template:                            # how one pod looks
    metadata:
      labels: {app: churn}
    spec:
      containers:
        - name: api
          image: churn:1
          ports:
            - containerPort: 8000
          resources:
            requests: {cpu: 250m, memory: 400Mi}     # reserved for this pod
            limits: {memory: 600Mi}                  # more than this, and it is stopped
          startupProbe:                              # loading the model may take up to 2 minutes
            httpGet: {path: /health, port: 8000}
            periodSeconds: 5
            failureThreshold: 24
          readinessProbe:                            # may it get requests?
            httpGet: {path: /health, port: 8000}
            periodSeconds: 5
          livenessProbe:                             # is it stuck? then restart it
            httpGet: {path: /health, port: 8000}
            periodSeconds: 15
```

```bash
kubectl apply -f deployment.yaml
kubectl get pods
kubectl delete pod <one of the names>        # try it: a new one appears at once
```

The last command is the best way to understand Kubernetes. You delete a pod, and seconds later there are three again. The wish says three.

**The three checks** are important for models. A normal web service starts in a second. A model may need a minute to load. Without a startup check, Kubernetes thinks that the pod hangs, restarts it, it loads again, is restarted again, and never gets ready. If you see `CrashLoopBackOff` with a model service, look here first.

**Resources.** `250m` means a quarter of a processor core. The *request* is used to find a node with enough room. If your process uses more memory than the *limit*, it is stopped with the reason `OOMKilled`. Measure how much your model needs after loading and under load, and set the limit above that.

## A stable address

Pods come and go, and each new one gets another address. A **Service** gives them one name and spreads the requests over all pods that are ready:

```yaml
# file: service.yaml
apiVersion: v1
kind: Service
metadata:
  name: churn
spec:
  selector: {app: churn}               # sends to every ready pod with this label
  ports:
    - port: 80
      targetPort: 8000
```

Inside the cluster, everybody reaches the model at `http://churn`. To try it from your computer:

```bash
kubectl port-forward service/churn 8000:80
curl localhost:8000/health
```

## Settings and secrets

```yaml
# file: config.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: churn-config
data:
  MODEL_PATH: /models/churn-7.joblib
  LOG_LEVEL: info
---
apiVersion: v1
kind: Secret
metadata:
  name: churn-secret
stringData:
  DB_PASSWORD: change-me               # never commit a real one; use a secret manager
```

Both become environment variables with two lines in the container: `envFrom: [{configMapRef: {name: churn-config}}, {secretRef: {name: churn-secret}}]`. Know that a Secret is *not encrypted* for people with access to the cluster. It is only kept apart, so that rights can be given separately.

## A new version without a pause

Change `image: churn:1` to `churn:2` and apply the file again. Kubernetes starts one new pod, waits until its readiness check is fine, removes one old pod, and goes on until all are new. If the new version never gets ready, the change stops and the old pods keep working.

```bash
kubectl rollout status deployment/churn
kubectl rollout undo deployment/churn        # back to the version before
```

For models, a passing health check is not enough. A model can start perfectly and predict nonsense. Let the health check run one known example at the start, and refuse to become ready if the answer is wrong.

## More copies when it gets busy

```yaml
# file: autoscale.yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: churn
spec:
  scaleTargetRef: {apiVersion: apps/v1, kind: Deployment, name: churn}
  minReplicas: 2
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target: {type: Utilization, averageUtilization: 70}
```

The rule behind it is simple arithmetic, and you should be able to do it on paper:

```python
import math

def wanted(copies, usage, target, low=2, high=10):
    return min(high, max(low, math.ceil(copies * usage / target)))

for usage in (35, 70, 140, 700):
    print(f"3 pods at {usage:>3} % with target 70 % -> {wanted(3, usage, 70)} pods")
```

```text
3 pods at  35 % with target 70 % -> 2 pods
3 pods at  70 % with target 70 % -> 3 pods
3 pods at 140 % with target 70 % -> 6 pods
3 pods at 700 % with target 70 % -> 10 pods
```

If your pods wait for a language model API, their processor is idle although users wait. Then CPU is the wrong signal. Scale by the number of open requests or by the length of a queue instead. Tools such as **KEDA** bring these signals to Kubernetes.

## Work that ends: training as a Job

A Deployment restarts what stops. Training should stop when it is done. That is a **Job**, and with a time table, a **CronJob**:

```yaml
# file: training.yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: train-churn
spec:
  schedule: "0 3 * * 1"                # Mondays at 03:00
  concurrencyPolicy: Forbid            # never two trainings at once
  jobTemplate:
    spec:
      backoffLimit: 2                  # two more attempts, then give up
      activeDeadlineSeconds: 7200      # two hours at most
      template:
        spec:
          restartPolicy: Never
          containers:
            - name: train
              image: churn-train:1
              command: ["python", "train.py"]
              resources:
                requests: {cpu: "2", memory: 4Gi}
```

## Graphics cards

A pod asks for a card with one line, and the cluster needs the device plugin of the card's maker:

```yaml
# file: gpu.yaml
apiVersion: v1
kind: Pod
metadata:
  name: llm
spec:
  containers:
    - name: vllm
      image: vllm/vllm-openai:v0.11.0
      args: ["--model", "Qwen/Qwen3-0.6B"]
      resources:
        limits: {nvidia.com/gpu: 1}    # whole cards only, no halves
  tolerations:
    - {key: nvidia.com/gpu, operator: Exists, effect: NoSchedule}
```

Expensive nodes usually carry a **taint**, a sign that says "keep out". The *toleration* is the permission to ignore it. So no ordinary web service lands on your most expensive machine by accident.

## When something does not work

Always go through the same four commands. They solve most problems:

```bash
kubectl get pods                         # what is the state?
kubectl describe pod <name>              # read the events at the end
kubectl logs <name> --previous           # the last words before the crash
kubectl get events --sort-by=.lastTimestamp
```

| State | Usual reason |
| --- | --- |
| `Pending` | No node has enough free memory, processor or cards |
| `ImagePullBackOff` | Wrong image name, or no right to download it |
| `CrashLoopBackOff` | The program stops after the start; read the logs |
| `OOMKilled` | Memory limit too low, or a leak |
| Running but not ready | The readiness check fails |

One more habit saves hours: change only one thing between two attempts, and read the events before you search the internet. In nine of ten cases, the message at the end of `kubectl describe` already names the reason in plain words.

## Do you need it at all?

Kubernetes solves problems that you may not have. For one or two services, a managed container platform such as Google Cloud Run or Azure Container Apps does the same with a fraction of the effort. Choose Kubernetes when you have many services, need special hardware, or your company already runs it.

## In the interview: how it sounds

**Interviewer:** "After an update, some users get errors for a minute. Why?"

**You:** "Probably requests reach pods that are not ready, or pods that are just shutting down. I check that the readiness probe is true only after the model is loaded. Then I make sure that the service finishes running requests when it receives the stop signal, with a grace period longer than our slowest request. And I test it: a rollout under constant load must show zero errors."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Labels of the selector and the pod differ | They must be equal, otherwise the Service finds nothing |
| No startup probe for slow models | Add one with enough attempts |
| Tag `latest` | A fixed tag per version, otherwise you cannot go back |
| No memory limit | One leak can take down the whole node |
| Changes made by hand with `kubectl edit` | Change the file in Git and apply it |

## Exercises

1. You run 4 pods at 90 % load, the target is 60 %. How many pods does the autoscaler want?
2. A pod stays in `Pending`. The event says "Insufficient memory". Name two different solutions.
3. Why should training not run as a Deployment?

<details><summary>Solution to exercise 1</summary>

4 × 90 / 60 = 6. The load per pod then falls to about 60 %, if the requests spread evenly.
</details>

<details><summary>Solution to exercise 2</summary>

Lower the request, if you measured that the pod needs less than it reserves. Or add a node or a larger one; in the cloud, a cluster autoscaler does this by itself. Setting the request to almost nothing "so that it fits" is not a solution: the node then gets too full, and pods are stopped at random.
</details>

<details><summary>Solution to exercise 3</summary>

A Deployment wants its pods to run for ever. When the training ends successfully, it would start it again, and again, day and night. A Job counts success as done.
</details>

```questions
[B] What does Kubernetes do?
It runs containers on many machines, keeps the wanted number of copies alive, spreads requests, and handles updates and scaling.
[B] What is a pod?
The smallest unit in Kubernetes: one or a few containers that share a network address and are started together on one node.
[B] What is a Service for?
It gives a group of changing pods one stable name and address and sends requests to those that are ready.
[I] What is the difference between liveness, readiness and startup probes?
Liveness restarts a stuck container. Readiness decides if it gets requests. Startup gives slow starters time before the other two begin.
[I] What are requests and limits?
Requests are reserved and used for choosing a node. Limits are the maximum. Exceeding the memory limit stops the container, exceeding the CPU limit only slows it down.
[I] Deployment, Job, CronJob: when do you use which?
Deployment for services that run for ever, Job for work that ends, CronJob for work on a time table.
[A] How do you autoscale a service that mostly waits for an LLM API?
Not by CPU, because it is idle while waiting. Use open requests per pod or queue length as the signal, for example with KEDA, set a maximum that respects the rate limit of the provider, and scale down slowly.
[A] How do you release a new model on Kubernetes with little risk?
A readiness check that includes a known prediction, a rolling update or a canary with a small share of traffic, automatic comparison of error rate, latency and prediction distribution, and rollback by returning to the old image or model alias.
```

```quiz
[
  {"q": "You delete one pod of a Deployment with 3 replicas. What happens?", "options": ["Two remain", "A new one is started", "All restart"], "answer": 1, "why": "The wished state is three."},
  {"q": "A model needs 90 seconds to load and the pod restarts again and again. What is missing?", "options": ["A startup probe", "A Service", "A namespace"], "answer": 0, "why": "Kubernetes loses patience too early."},
  {"q": "What does OOMKilled mean?", "options": ["Too many requests", "The memory limit was exceeded", "The node is off"], "answer": 1, "why": "Out Of Memory."}
]
```
