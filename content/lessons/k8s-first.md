You have two images. Now they should run on several machines, be started again when they crash, and be updated without a pause. **Kubernetes** does this for you. It has a reputation for being complicated. The core is small, and in this lesson you learn it by running your API and your worker.

## The problem it solves

With `docker run`, *you* are the one who watches. The worker crashes at night: it stays dead until somebody looks. The machine breaks: everything on it is gone. You need three copies on three machines: you type the same command three times and write down the addresses. A new version: all of it again, in the right order.

**An analogy.** The heating in your flat has a thermostat. You do not switch the heating on and off. You say "21 degrees", and the thermostat measures and acts, day and night. Kubernetes is a thermostat for programs. You write "three copies of the API", and it compares, all the time: *what should be? what is?* If there is a difference, it does something about it. This loop is the whole secret.

## The players

| Name | What it is |
| --- | --- |
| **Cluster** | A group of machines with one brain |
| **Node** | One of these machines |
| **Control plane** | The brain: stores the wishes and compares |
| **Pod** | One running copy of your container, the smallest unit |
| **Deployment** | "N copies of this pod, and update them gently" |
| **Service** | A fixed name for changing pods |
| **Namespace** | A drawer, to keep projects apart |

## A cluster on your laptop

**kind** (*Kubernetes in Docker*) builds a complete cluster out of containers. Install `kind` and `kubectl`, and then:

```bash
kind create cluster --name learn
kind load docker-image orders-api:1.0.0 orders-worker:1.0.0 --name learn    # hand over your local images
kubectl get nodes
```

`kubectl` is your remote control. It sends wishes to the control plane and shows the state. When you are finished, `kind delete cluster --name learn` removes everything without a trace.

## The first wish: a Deployment

Kubernetes objects are written as YAML files. They all have the same four parts: `apiVersion` and `kind` (what is it?), `metadata` (what is it called?), and `spec` (what do you want?).

```yaml
# file: k8s/namespace.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: orders
```

```yaml
# file: k8s/api.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  replicas: 3                    # the wish
  selector:
    matchLabels: {app: api}      # these pods are mine
  template:                      # the pattern for each pod
    metadata:
      labels: {app: api}         # must fit the selector above
    spec:
      containers:
        - name: api
          image: orders-api:1.0.0
          ports:
            - containerPort: 8080
          env:
            - {name: PROJECT_ID, value: demo}
            - {name: TOPIC, value: orders}
```

A **label** is a small sticker, `app: api`. Nearly everything in Kubernetes finds each other through stickers. The Deployment looks for pods with this sticker. In a moment, the Service will do the same. If the stickers do not fit, nothing works, and there is often no error message. So check them first when something is strange.

```bash
kubectl apply -f k8s/namespace.yaml
kubectl config set-context --current --namespace=orders      # from now on, look into this drawer
kubectl apply -f k8s/api.yaml
kubectl rollout status deployment/api
kubectl get deployment api
kubectl get pods -o custom-columns=NAME:.metadata.name,STATUS:.status.phase,NODE:.spec.nodeName
```

```text
namespace/orders created
deployment.apps/api created
deployment "api" successfully rolled out
NAME   READY   UP-TO-DATE   AVAILABLE   AGE
api    3/3     3            3           20s
NAME                   STATUS    NODE
api-5f7c9d8b6-bnbn9   Running   node-3
api-5f7c9d8b6-n8jx9   Running   node-2
api-5f7c9d8b6-t5kvf   Running   node-1
```

The three pods are on three different machines. Nobody told Kubernetes to do that. The **scheduler** spreads copies, so that a broken machine takes only one of them.

## Watch the thermostat

Now delete a pod by force and look again:

```bash
kubectl delete pod api-5f7c9d8b6-x2k4q       # use one of your names
kubectl get pods
```

```text
pod "api-5f7c9d8b6-x2k4q" deleted from orders namespace
deployment "api" successfully rolled out
3 pods are running, the deleted one is gone
```

The deleted pod did not come back to life. A *new* one with a new name and a new address was created. Remember this: **pods are cattle and not pets.** They have no memory and no fixed address. So never store anything important inside of one.

## A fixed address: the Service

If pods and their addresses change all the time, how does anybody find the API? With a **Service**. It has a name that stays, and it passes requests on to one of the pods with the right sticker:

```yaml
# file: k8s/api-service.yaml
apiVersion: v1
kind: Service
metadata:
  name: api
spec:
  selector: {app: api}           # all ready pods with this sticker
  ports:
    - port: 80                   # the port of the service
      targetPort: 8080           # the port of your program
```

```bash
kubectl apply -f k8s/api-service.yaml
kubectl get endpointslices -l kubernetes.io/service-name=api      # which pods are behind it?
kubectl scale deployment/api --replicas=5
kubectl get endpointslices -l kubernetes.io/service-name=api
```

```text
service/api created
pods behind the service: 3
deployment.apps/api scaled
deployment "api" successfully rolled out
pods behind the service: 5
```

The Service noticed the two new pods by itself. Inside the cluster, every program now reaches the API at `http://api`, or from another namespace at `http://api.orders`.

From your laptop, open a tunnel to try it: `kubectl port-forward service/api 8080:80`, and then `curl localhost:8080/readyz`. For real visitors from the internet, there is an **Ingress** or its successor, the **Gateway**. They bring HTTPS and rules such as "requests for shop.example.com go to the service `api`".

A word on speed, since people often ask: is there an extra program in the middle that every request has to pass? In most clusters there is not. The Service is only a set of rules in the network of each machine, which send a new connection directly to one of the pods. It costs practically nothing.

## The worker needs no Service

```yaml
# file: k8s/worker.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: worker
spec:
  replicas: 2
  selector:
    matchLabels: {app: worker}
  template:
    metadata:
      labels: {app: worker}
    spec:
      containers:
        - name: worker
          image: orders-worker:1.0.0
          env:
            - {name: PROJECT_ID, value: demo}
            - {name: SUBSCRIPTION, value: mail}
```

Nobody calls the worker. It fetches its messages itself. So it has no port and needs no Service. This is one more nice consequence of pub/sub: what has no open door cannot be attacked through it.

## A new version without a pause

Change the image in the file to `1.1.0` and apply it again. Kubernetes starts new pods, waits until they are ready, removes old ones, and repeats this until all are new:

```bash
kubectl apply -f k8s/api.yaml                   # with image: orders-api:1.1.0
kubectl rollout status deployment/api
kubectl rollout undo deployment/api             # something is wrong: go back
kubectl rollout status deployment/api
```

```text
deployment.apps/api configured
deployment "api" successfully rolled out
image now: orders-api:1.1.0
deployment.apps/api rolled back
deployment "api" successfully rolled out
image now: orders-api:1.0.0
```

Behind the scenes, the Deployment creates a **ReplicaSet** for each version. During the update, one grows and the other shrinks. The old one stays with zero pods, and that is why `undo` is so quick.

After an `undo`, your file still says 1.1.0, while the cluster runs 1.0.0. So correct the file at once. Otherwise the next `apply` brings the bad version back.

What happens to a customer whose request is running while this pod is removed? The pod gets SIGTERM, and your `Shutdown` finishes the request first. So the work from the lesson on shutdown pays off here for the first time. Without it, each update would cut off some customers, and Kubernetes could do nothing about it. An orchestrator can only be as polite as the programs that it runs.

## Files, not commands

`kubectl scale` and `kubectl edit` are handy for learning. In a real project, there is one iron rule: **the truth is in Git.** You change the file, a colleague looks at it, and then it is applied. Whoever changes something by hand creates a difference that nobody can see, and that is overwritten at the next release. `kubectl diff -f k8s/` shows what an `apply` would change. Get into the habit of looking first.

The next step is **GitOps**. A program in the cluster, such as **Argo CD** or **Flux**, reads your repository all the time and applies it. Nobody needs access to the cluster for a release any more. A merge is enough.

## If something does not work

| What you see | What it usually means |
| --- | --- |
| `Pending` | No machine has enough free room |
| `ImagePullBackOff` | The name is wrong, or `kind load` was forgotten |
| `CrashLoopBackOff` | Your program ends right after the start. `kubectl logs <pod> --previous` |
| Running, but no answer | Stickers or ports do not fit |

And always read the end of `kubectl describe pod <pod>`. The events there usually name the reason in plain words.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Labels of selector and template differ | The same sticker in both places |
| `latest` as a tag | A fixed version, otherwise `undo` is useless |
| Data stored inside a pod | Database, object storage, or a volume |
| Changes by hand | Change the file, then apply |

## Exercises

1. You delete the *Deployment* `api` and not a pod. What happens with the pods?
2. Write a Service for a program with the label `app: shop` that listens on port 3000. It should be reachable at port 80.
3. Why did we give the worker no `containerPort`?

<details><summary>Solution to exercise 1</summary>

They disappear as well. The pods belong to the ReplicaSet, and this belongs to the Deployment. If the wish is gone, there is no reason for the pods any more. Delete a pod, and it is replaced. Delete the wish, and everything ends.
</details>

<details><summary>Solution to exercise 2</summary>

```yaml
apiVersion: v1
kind: Service
metadata:
  name: shop
spec:
  selector: {app: shop}
  ports:
    - {port: 80, targetPort: 3000}
```
</details>

<details><summary>Solution to exercise 3</summary>

It does not listen on any port. By the way, `containerPort` is only information for readers and tools. It opens nothing and closes nothing. The number that really counts is `targetPort` in the Service.
</details>

```questions
[B] What is the desired state in Kubernetes?
The description of what you want, such as three copies. Controllers compare it with reality all the time and correct differences.
[B] What is the difference between a Pod and a Deployment?
A pod is one running copy. A Deployment keeps the wanted number of pods alive and exchanges them during updates.
[B] Why do you need a Service?
Pods get new addresses whenever they are replaced. The Service gives them one stable name and spreads requests.
[I] How does a Service find its pods?
Through labels: it sends requests to all ready pods whose labels fit its selector.
[I] How does a rolling update work?
A new ReplicaSet grows step by step while the old one shrinks. New pods must be ready before old ones are removed, so there is always enough capacity.
[I] What does GitOps mean?
The wanted state is in Git, and a controller in the cluster applies it. Changes happen through pull requests and are recorded.
[A] What happens step by step after kubectl apply of a Deployment?
The API server checks and stores the object. The Deployment controller creates a ReplicaSet, which creates pods. The scheduler assigns nodes. The kubelet there pulls the image and starts the container, and once it is ready, it is added to the endpoints of the Service.
[A] When would you advise a team against Kubernetes?
With few services, a small team and no special needs. A managed container platform offers scaling, updates and HTTPS with much less work, and the containers can move to Kubernetes later.
```

```quiz
[
  {"q": "You delete one of three pods. How many run a few seconds later?", "options": ["2", "3", "0"], "answer": 1, "why": "The wish is still three."},
  {"q": "What does the Service use to find pods?", "options": ["Their names", "Labels", "The node"], "answer": 1, "why": "The selector looks for stickers."},
  {"q": "Where is the truth about your cluster?", "options": ["In Git", "In the head of a colleague", "In the shell history"], "answer": 0, "why": "Then it can be read, checked and repeated."}
]
```
