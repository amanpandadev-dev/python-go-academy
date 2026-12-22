The system runs, configures itself and scales. Now it must become *hard to break*: by attackers, by broken machines, by colleagues in a hurry, and by yourself on a Friday evening. In this lesson, you add the safety belts, and you put all files in order so that test and production cannot drift apart.

## The problem it solves

Four true stories, each in one sentence. An attacker came through a hole in a picture library and could read the whole cluster, because the pod had administrator rights. The cloud updated a machine at noon, and both copies of a service were on it. A test program without limits ate the memory of the whole cluster. Somebody applied the test configuration to production, because the two files looked the same.

**An analogy.** A ship is divided into rooms with watertight doors. A hole in one room does not sink the ship. You cannot prevent every hole. But you can decide how far the water gets.

## Belt 1: a pod with as few rights as possible

```yaml
# file: base/worker.yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: worker                              # its own identity, not the one called "default"
automountServiceAccountToken: false         # it never talks to Kubernetes, so it gets no key for it
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: worker
spec:
  selector:
    matchLabels: {app: worker}
  template:
    metadata:
      labels: {app: worker}
    spec:
      serviceAccountName: worker
      terminationGracePeriodSeconds: 60
      securityContext:
        runAsNonRoot: true
        seccompProfile: {type: RuntimeDefault}        # blocks rarely needed calls to the system
      topologySpreadConstraints:                      # spread over machines
        - maxSkew: 1
          topologyKey: kubernetes.io/hostname
          whenUnsatisfiable: ScheduleAnyway
          labelSelector: {matchLabels: {app: worker}}
      containers:
        - name: worker
          image: orders-worker
          envFrom: [{configMapRef: {name: orders-config}}]
          resources:
            requests: {cpu: 100m, memory: 128Mi}
            limits: {memory: 256Mi}
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true              # nobody can store a program here
            capabilities: {drop: [ALL]}
```

Our Go image fits perfectly. It runs as an ordinary user, needs no shell, and writes nothing to the disk. If a program needs a place for temporary files, give it an `emptyDir` volume for `/tmp`.

Will everybody remember these lines? No. So let the *namespace* enforce them. One label is enough:

```yaml
# file: base/namespace.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: orders
  labels:
    pod-security.kubernetes.io/enforce: restricted
```

```bash
kubectl apply -f base/namespace.yaml
kubectl -n orders run sloppy --image=nginx:1.29       # a pod without any precautions
kubectl -n orders apply -f base/worker.yaml           # our worker
```

```text
Error from server (Forbidden): pods "sloppy" is forbidden: violates PodSecurity "restricted:latest": allowPrivilegeEscalation != false (container "sloppy" must set securityContext.allowPrivilegeEscalation=false)
  unrestricted capabilities (container "sloppy" must set securityContext.capabilities.drop=["ALL"])
  runAsNonRoot != true (pod or container "sloppy" must set securityContext.runAsNonRoot=true)
  seccompProfile (pod or container "sloppy" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")
serviceaccount/worker created
deployment.apps/worker created
```

The careless pod was refused, and the message says exactly what is missing. Ours was accepted.

Does this make our worker unbreakable? No. If somebody finds a hole in it, they can still do what the worker itself may do: read messages, write to the database. But they cannot become administrator of the machine, cannot install tools, and cannot reach the Kubernetes API. Security rarely consists of one thick wall. It consists of many thin ones, and each costs the attacker time and makes noise that you can hear.

## Belt 2: who may do what

People and programs get rights through **RBAC**: a **Role** lists actions, and a **RoleBinding** gives them to somebody. For example, the release robot may change Deployments in this namespace, and nothing else:

```yaml
# file: base/deployer.yaml
apiVersion: v1
kind: ServiceAccount
metadata: {name: deployer, namespace: orders}
---
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata: {name: deployer, namespace: orders}
rules:
  - apiGroups: [apps]
    resources: [deployments]
    verbs: [get, list, watch, patch, update]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata: {name: deployer, namespace: orders}
subjects: [{kind: ServiceAccount, name: deployer, namespace: orders}]
roleRef: {kind: Role, name: deployer, apiGroup: rbac.authorization.k8s.io}
```

You can ask the cluster whether that is right:

```bash
kubectl auth can-i update deployments.apps --as=system:serviceaccount:orders:deployer -n orders
kubectl auth can-i get secrets             --as=system:serviceaccount:orders:deployer -n orders
kubectl auth can-i delete namespace/orders --as=system:serviceaccount:orders:deployer -n orders
```

```text
update deployments:  yes
read secrets:        no
delete the namespace: no
```

Never give a program the role `cluster-admin`, "only for a moment". No moment lasts longer.

## Belt 3: who may talk to whom

By default, every pod may talk to every other pod, across all namespaces. A **NetworkPolicy** closes the doors. Begin with "nobody", and then open what is needed:

```yaml
# file: base/network.yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: nobody-in}
spec:
  podSelector: {}                       # all pods in the namespace
  policyTypes: [Ingress]                # no rule for incoming traffic: nothing gets in
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: visitors-to-api}
spec:
  podSelector: {matchLabels: {app: api}}
  policyTypes: [Ingress]
  ingress:
    - from:
        - namespaceSelector: {matchLabels: {kubernetes.io/metadata.name: gateway}}
      ports: [{port: 8080}]
```

The worker needs no rule for incoming traffic at all, since it only fetches. Check that your cluster supports these rules. Some simple networks accept the file without a word and *ignore* it. Test it: open a connection that must be refused.

Do not forget the way *out*. A program that was taken over usually calls home to load more tools. A rule for `Egress` that allows only the database, the DNS service and Google stops that. It takes a little work to find all the places a program really talks to. Do it for the most sensitive services first, such as the payment.

## Belt 4: planned interruptions

Machines are replaced regularly, for updates of the operating system or to save money. Kubernetes empties a node politely before that, which is called *drain*. A **PodDisruptionBudget** says how many of your pods must stay:

```yaml
# file: base/pdb.yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata: {name: api}
spec:
  minAvailable: 2
  selector: {matchLabels: {app: api}}
```

```bash
kubectl drain node-1 --ignore-daemonsets      # with 2 copies of the API
kubectl scale deployment/api --replicas=3
kubectl drain node-1 --ignore-daemonsets      # with 3 copies
```

```text
2 copies, 2 must stay: Cannot evict pod as it would violate the pod's disruption budget
3 copies, 2 must stay: node/node-1 drained
```

This shows a classic trap. With two copies and `minAvailable: 2`, *no* pod may ever go, so the machine can never be updated. The administrators will not thank you. Always allow at least one to be missing.

## One base, several environments

Test and production should be the same, apart from a few well-known differences. Copying the files is the surest way to drift apart. **Kustomize** is built into `kubectl`. You keep one *base* and describe only the differences:

```yaml
# file: base/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources: [worker.yaml, network.yaml, pdb.yaml]
configMapGenerator:
  - name: orders-config
    literals: [SUBSCRIPTION=mail, WORKERS=5]
```

```yaml
# file: overlays/prod/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: orders
resources: [../../base]
images:
  - {name: orders-worker, newName: registry.example.com/orders-worker, newTag: 1.4.2}
replicas:
  - {name: worker, count: 4}
configMapGenerator:
  - name: orders-config
    behavior: merge
    literals: [PROJECT_ID=shop-prod, WORKERS=20]
```

```bash
kubectl kustomize overlays/prod | grep -E "PROJECT_ID|SUBSCRIPTION|WORKERS|orders-config|replicas|image:"
kubectl diff -k overlays/prod        # what would change?
kubectl apply -k overlays/prod
```

```text
PROJECT_ID: shop-prod
SUBSCRIPTION: mail
WORKERS: "20"
image: registry.example.com/orders-worker:1.4.2
name: orders-config-mm6792fd8d
replicas: 4
accepted by the cluster
```

Look at the name of the ConfigMap. The ending is a **fingerprint of the content**. If a value changes, the name changes, so the Deployment changes, and new pods start with the new value. The problem from the lesson on configuration has solved itself.

And **Helm**? It is a package manager that fills templates with values. For installing the software of *others*, such as KEDA or Prometheus, it is the standard. For your own few services, Kustomize is easier to read, because there are no brackets inside of YAML.

How large may an overlay become? A good rule: if a colleague cannot read the whole overlay on one screen, too much is different. Every difference between test and production is a place where a fault can hide until the last moment. The ideal is dull: other names, other numbers, everything else the same.

## The release, from the merge to the customer

1. The pipeline tests the code, builds the image *once*, and gives it the Git commit as a tag.
2. It writes the new tag into `overlays/test`. Argo CD notices the change and applies it.
3. Automatic checks run against the test environment.
4. The *same* image goes to `overlays/prod` through a pull request.
5. `kubectl rollout status` or Argo CD watches. If the pods do not get ready, or the error rate rises, it goes back.

For a careful release, **Argo Rollouts** or **Flagger** send only 5 % of the visitors to the new version at first, compare the metrics by themselves, and continue or go back. This is the canary, now without anybody sitting next to it.

## When it burns: a short plan

1. **What changed?** Look at the releases of the last hour. Go back first, and understand later: `kubectl rollout undo`.
2. **Who is affected?** All, or one route, one region, one customer? Your dashboard knows.
3. `kubectl get pods`, then `describe`, then `logs --previous`.
4. `kubectl get events --sort-by=.lastTimestamp` shows full machines and failed starts.
5. Write down what you do and when. You need it tomorrow for the report. The report asks "how could the system allow this?" and never "who was it?".

Practise this plan while nothing burns. Once a quarter, take an hour, break something in the test environment on purpose, and let a colleague find it who does not know what you did. You will learn which dashboard is missing, which right is not there, and which command nobody can remember. An hour of play in daylight saves you three hours at night.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| All programs use the account `default` | One ServiceAccount each |
| PodDisruptionBudget that forbids everything | One more copy than `minAvailable` |
| NetworkPolicy never tested | Open a forbidden connection on purpose |
| Copies of files for test and production | One base, small overlays |
| A new image is built for production | The same image that was tested |

## Exercises

1. Write an overlay for the test environment with one worker, the project `shop-test`, and the tag `main`.
2. Your program must read ConfigMaps in its namespace. Which three objects do you need, and which `verbs`?
3. The API has `minReplicas: 3`. Which `minAvailable` do you choose, and why not 3?

<details><summary>Solution to exercise 1</summary>

```yaml
# file: overlays/test/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: orders
resources: [../../base]
images:
  - {name: orders-worker, newName: registry.example.com/orders-worker, newTag: main}
replicas:
  - {name: worker, count: 1}
configMapGenerator:
  - name: orders-config
    behavior: merge
    literals: [PROJECT_ID=shop-test]
```

`WORKERS=5` comes from the base, because nothing was said about it.
</details>

<details><summary>Solution to exercise 2</summary>

A ServiceAccount for the program, a Role with `resources: [configmaps]` and `verbs: [get, list, watch]`, and a RoleBinding that connects the two. Do not take `verbs: ["*"]`. Reading is enough, and an attacker who takes over the program could otherwise change your settings.
</details>

<details><summary>Solution to exercise 3</summary>

2. With 3, no pod could be moved as long as exactly three are running, and every update of a machine would be blocked. With 2, one at a time can move. If you cannot live with only two for a minute, run four.
</details>

```questions
[B] What is RBAC?
Role-based access control: roles list allowed actions, and bindings give them to users or service accounts.
[B] What does a NetworkPolicy do?
It defines which pods may talk to each other. Without one, everything may talk to everything.
[B] What is Kustomize for?
It creates variants of the same files for different environments from one base and small descriptions of the differences.
[I] What does a PodDisruptionBudget protect against?
Against too many pods being removed at the same time by planned actions such as draining a node. It does not help against crashes.
[I] What do runAsNonRoot and readOnlyRootFilesystem achieve?
After a break-in, the attacker has no administrator rights and cannot store or change programs in the container.
[I] Why does Kustomize add a hash to the names of ConfigMaps?
A changed value gives a new name, which changes the Deployment and starts new pods, so they really use the new settings.
[A] How do you separate several teams in one cluster?
A namespace per team with RBAC, quotas and default limits, enforced pod security, network policies that deny by default, and separate nodes for sensitive work. If the teams do not trust each other, use separate clusters.
[A] What does a safe release process on Kubernetes look like?
One image per commit, identified by digest, promoted unchanged through the environments by pull requests, applied by a GitOps controller, released to a growing share of traffic, judged by error rate and latency, and rolled back automatically.
```

```quiz
[
  {"q": "2 copies, minAvailable: 2. What happens when a node must be updated?", "options": ["One pod moves", "The update is blocked", "Both are deleted"], "answer": 1, "why": "No pod may be missing, so none can move."},
  {"q": "How often do you build the image on its way to production?", "options": ["Once", "Once per environment", "Every night"], "answer": 0, "why": "Only then is production what you have tested."},
  {"q": "What do you do first when a release goes wrong?", "options": ["Look for the cause", "Go back", "Write the report"], "answer": 1, "why": "First help the customers, then understand."}
]
```
