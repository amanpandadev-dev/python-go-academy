Both halves now come together. Terraform creates the cluster, the identities and the ground on which your programs stand. Kubernetes runs the programs. The most interesting part is the connection between them: how a pod may read from Pub/Sub **without any password or key**. And you will learn where to draw the border between the two tools.

## The problem it solves

Your worker on Kubernetes must read from Pub/Sub. The old way: download a key file of a service account, put it into a Secret, mount it into the pod. This key never expires. It is copied, it lands in a chat, in a backup, on a laptop. Stolen key files are one of the most frequent reasons for break-ins in the cloud. Whoever has the file *is* your worker, from any place in the world.

**An analogy.** A key can be copied and lost. In a company with a doorman, you need no key. He knows your face, and he checks you every morning. If you leave the company, he does not let you in any more, and nobody has to change a lock. **Workload Identity** is the doorman.

## Layers

Do not put everything into one Terraform folder. Things that change rarely and things that change often belong apart:

```tree
infra/
  1-platform/     network, cluster                     changes every few months, few people
  2-messaging/    topics, subscriptions, accounts      changes every few weeks
  3-cluster/      namespaces, identities, limits       changes now and then
k8s/              your programs (Kustomize)            changes several times a day
```

Each layer has its own state. The advantage is safety. Whoever adds a subscription cannot destroy the cluster by accident, because the cluster does not appear in that plan at all. A plan with ten lines is read. A plan with four hundred lines is only scrolled through.

How do the layers know each other? Through names and `data` blocks. Layer 3 asks Google for the cluster called `orders` and gets its address. There is also the block `terraform_remote_state`, which reads the outputs of another layer directly. It is convenient, but whoever may read an output may read the *whole* state, secrets included. So prefer to ask the cloud itself.

## Layer 1: the cluster

**GKE Autopilot** is the version of Kubernetes on Google Cloud in which you never see a machine. You pay for the `requests` of your pods, and Google takes care of the rest:

```hcl
# file: 1-platform/main.tf
terraform {
  required_providers {
    google = { source = "hashicorp/google", version = "~> 8.0" }
  }
}

variable "project" { type = string }

provider "google" {
  project = var.project
  region  = "asia-south1"
}

resource "google_project_service" "needed" {
  for_each           = toset(["container.googleapis.com", "pubsub.googleapis.com", "artifactregistry.googleapis.com"])
  service            = each.key
  disable_on_destroy = false
}

resource "google_compute_network" "main" {
  name                    = "orders"
  auto_create_subnetworks = false
}

resource "google_compute_subnetwork" "main" {
  name                     = "orders"
  network                  = google_compute_network.main.id
  ip_cidr_range            = "10.10.0.0/20"
  private_ip_google_access = true
}

resource "google_container_cluster" "main" {
  name                = "orders"
  location            = "asia-south1"
  enable_autopilot    = true
  network             = google_compute_network.main.id
  subnetwork          = google_compute_subnetwork.main.id
  deletion_protection = true # terraform destroy refuses, until someone changes this line on purpose

  release_channel {
    channel = "REGULAR"
  }

  depends_on = [google_project_service.needed]
}

resource "google_artifact_registry_repository" "images" {
  repository_id = "orders"
  format        = "DOCKER"
  location      = "asia-south1"
}

output "cluster" {
  value = google_container_cluster.main.name
}
```

`depends_on` is needed here, because there is no visible reference between "the Kubernetes service is switched on" and "create a cluster". Such hidden dependencies are the *only* reason for `depends_on`. If you write it everywhere, you slow Terraform down, and you hide the real connections.

```bash
cd 1-platform
terraform init && terraform validate
terraform plan -var project=shop-test
```

```text
Success! The configuration is valid.
  # google_artifact_registry_repository.images will be created
  # google_compute_network.main will be created
  # google_compute_subnetwork.main will be created
  # google_container_cluster.main will be created
  # google_project_service.needed["artifactregistry.googleapis.com"] will be created
  # google_project_service.needed["container.googleapis.com"] will be created
  # google_project_service.needed["pubsub.googleapis.com"] will be created
Plan: 7 to add, 0 to change, 0 to destroy.
```

To practise, you do not need any of this. Your `kind` cluster from the earlier lesson does the job for layer 3. A real cluster costs money every hour, even when nobody uses it.

## Layer 3: the ground in the cluster

Terraform also has a provider for Kubernetes. With it, we prepare the *ground*, but not the programs: the namespace with its safety rules, a limit for the whole team, and the identities.

```hcl
# file: 3-cluster/main.tf
terraform {
  required_providers {
    kubernetes = { source = "hashicorp/kubernetes", version = "~> 3.0" }
  }
}

variable "project" { type = string }

variable "kubeconfig" {
  type    = string
  default = "~/.kube/config"
}

provider "kubernetes" {
  config_path = var.kubeconfig # for GKE: host and a short-lived token instead
}

resource "kubernetes_namespace_v1" "orders" {
  metadata {
    name = "orders-tf"
    labels = {
      "pod-security.kubernetes.io/enforce" = "restricted"
    }
  }
}

resource "kubernetes_resource_quota_v1" "team" {
  metadata {
    name      = "team"
    namespace = kubernetes_namespace_v1.orders.metadata[0].name
  }
  spec {
    hard = {
      "requests.cpu"    = "10"
      "requests.memory" = "20Gi"
      "pods"            = "60"
    }
  }
}

resource "kubernetes_service_account_v1" "app" {
  for_each = toset(["api", "mail", "billing"])
  metadata {
    name      = each.key
    namespace = kubernetes_namespace_v1.orders.metadata[0].name
    annotations = {
      "iam.gke.io/gcp-service-account" = "orders-${each.key}@${var.project}.iam.gserviceaccount.com"
    }
  }
  automount_service_account_token = false
}

resource "kubernetes_config_map_v1" "messaging" {
  metadata {
    name      = "messaging"
    namespace = kubernetes_namespace_v1.orders.metadata[0].name
  }
  data = {
    PROJECT_ID = var.project
    TOPIC      = "orders"
  }
}
```

This time we really apply it, on the cluster:

```bash
cd 3-cluster
terraform init
terraform apply -var project=shop-test
kubectl -n orders-tf get serviceaccounts
kubectl -n orders-tf delete resourcequota team        # somebody deletes the limit by hand
terraform plan -var project=shop-test
```

```text
Apply complete! Resources: 6 added, 0 changed, 0 destroyed.
kubernetes_config_map_v1.messaging: Creation complete [id=orders-tf/messaging]
kubernetes_namespace_v1.orders: Creation complete [id=orders-tf]
kubernetes_resource_quota_v1.team: Creation complete [id=orders-tf/team]
kubernetes_service_account_v1.app["api"]: Creation complete [id=orders-tf/api]
kubernetes_service_account_v1.app["billing"]: Creation complete [id=orders-tf/billing]
kubernetes_service_account_v1.app["mail"]: Creation complete [id=orders-tf/mail]
api billing mail 
--- somebody deletes the limit by hand
resourcequota "team" deleted from orders-tf namespace
  # kubernetes_resource_quota_v1.team will be created
Plan: 1 to add, 0 to change, 0 to destroy.
```

The plan noticed the missing limit at once. In a pipeline that runs every night, you would find a message about it the next morning.

A **ResourceQuota** limits everything in the namespace together. A program that suddenly wants a hundred copies can then only eat the budget of its own team and not the whole cluster.

## The doorman: Workload Identity

Now the connection. We have two identities with the same purpose: the *Kubernetes* account `mail` in the namespace, and the *Google* account `orders-mail`, which may read the subscription. We say to Google: "whoever is `mail` in this cluster may act as `orders-mail`":

```hcl
# file: 2-messaging/identity.tf
terraform {
  required_providers {
    google = { source = "hashicorp/google", version = "~> 8.0" }
  }
}

variable "project" { type = string }

variable "namespace" {
  type    = string
  default = "orders-tf"
}

provider "google" {
  project = var.project
}

resource "google_service_account" "app" {
  for_each   = toset(["api", "mail", "billing"])
  account_id = "orders-${each.key}"
}

resource "google_service_account_iam_member" "pod_may_act_as" {
  for_each           = google_service_account.app
  service_account_id = each.value.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "serviceAccount:${var.project}.svc.id.goog[${var.namespace}/${each.key}]"
}
```

```bash
cd 2-messaging && terraform init && terraform plan -var project=shop-test
```

```text
Success! The configuration is valid.
  + member          = "serviceAccount:orders-mail@shop-test.iam.gserviceaccount.com"
  + member             = "serviceAccount:shop-test.svc.id.goog[orders-tf/mail]"
  Plan: 6 to add, 0 to change, 0 to destroy.
```

What happens at runtime?

1. The pod runs with `serviceAccountName: mail`. The cluster gives it a token that says: "I am `mail` in the namespace `orders-tf`". It is signed and valid for about an hour.
2. The Google library in your Go program finds this token by itself.
3. It exchanges the token at Google for access as `orders-mail`. Google checks the signature and the rule above.
4. Pub/Sub checks whether `orders-mail` may read this subscription. It may, since you gave it this right in the last lesson.

In your Go code, there is **not a single line** about it: `pubsub.NewClient(ctx, project)`, as always. There is no file that could be stolen. And if you remove the rule, the access ends within an hour at the latest.

Newer versions allow it even without the detour over a Google account: you can give rights *directly* to the Kubernetes account, with a member of the form `principal://iam.googleapis.com/projects/.../subject/ns/orders-tf/sa/mail`. That saves one step. You will meet both forms in real projects. AWS and Azure have the same idea under the names *EKS Pod Identity* and *Workload Identity*.

Test the doorman before you rely on him. Start a pod with the account `mail` and try to publish a message to `orders`. It must be refused, because `mail` may only read. A rule that you have never seen say "no" is only a hope. Put such a test into the pipeline of the test environment, next to the forbidden network connection from the lesson on production.

## Why not the Deployments too?

The Kubernetes provider could also create Deployments. Why do we not do that? Three reasons from practice:

- **Rhythm.** Programs change ten times a day. For that, you do not want to touch the state of the infrastructure each time.
- **Two bosses.** The autoscaler changes the number of copies, and Terraform would set it back at the next `apply`. Two systems that correct each other never find rest.
- **Watching.** Argo CD compares all the time and repairs. Terraform only does so when it is called.

So the border is: **Terraform prepares the ground, GitOps plants on it.** One thing, one boss. If you ever wonder who is responsible for an object, and the answer is "both", you have found a future incident.

## Cluster and provider in the same folder?

It is tempting to create the cluster and the namespaces in one step. It works the first time and fails later. Terraform must configure the `kubernetes` provider *before* it knows whether the cluster exists. If the cluster is then replaced, the provider has no valid address, and the plan ends with a strange message such as "connection refused to localhost". Separate layers solve that. Layer 3 looks up the finished cluster with a `data` block.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Key files of service accounts | Workload Identity |
| Everything in one state | Layers, by how often they change |
| Deployments in Terraform *and* in Argo CD | One boss per object |
| `depends_on` everywhere | Only for hidden dependencies |
| Practice cluster runs over the weekend | `terraform destroy`, or kind |

## Exercises

1. The worker gets "permission denied" from Pub/Sub. Name the four places at which you look, in order.
2. Which layer do these belong to: a new subscription, a second worker version, a larger network, a namespace for a new team?
3. Give the namespace a `LimitRange`, so that containers without their own numbers get 100m CPU and 128Mi memory.

<details><summary>Solution to exercise 1</summary>

First: does the pod run with the right `serviceAccountName`? Second: does the annotation of the Kubernetes account name the right Google account? Third: does the `workloadIdentityUser` rule contain the right namespace and name? A typing mistake here is the most common reason. Fourth: does the Google account have the right to read this subscription? So you walk along the chain, from the pod to the message.
</details>

<details><summary>Solution to exercise 2</summary>

New subscription: `2-messaging`. New version of the worker: no Terraform at all, but Kustomize. Larger network: `1-platform`. New namespace: `3-cluster`.
</details>

<details><summary>Solution to exercise 3</summary>

```hcl
resource "kubernetes_limit_range_v1" "defaults" {
  metadata {
    name      = "defaults"
    namespace = kubernetes_namespace_v1.orders.metadata[0].name
  }
  spec {
    limit {
      type            = "Container"
      default_request = { cpu = "100m", memory = "128Mi" }
      default         = { memory = "256Mi" }
    }
  }
}
```

With a quota for `requests.cpu`, every pod *must* name a request, otherwise it is refused. The LimitRange fills it in and saves your colleagues this surprise.
</details>

```questions
[B] What is Workload Identity?
A way for pods to use cloud services with a short-lived identity instead of a stored key.
[B] Why are key files of service accounts dangerous?
They do not expire by themselves, can be copied, and give access from everywhere to anyone who has them.
[B] What does deletion_protection do?
It prevents the resource from being deleted until someone switches it off in a separate, visible step.
[I] Why is the infrastructure divided into several states?
Smaller plans are read more carefully, mistakes have a limited reach, rights can differ, and frequent changes do not touch the rare ones.
[I] Why not manage Deployments with Terraform?
They change often, autoscalers change them at runtime, and a GitOps controller watches and repairs them all the time. Two managers for one object conflict.
[I] When do you need depends_on?
Only if there is a dependency that is not visible through a reference, for example an API that must be activated first.
[A] Describe the way of a request from a pod to Pub/Sub without a key.
The pod gets a signed token for its Kubernetes service account. The library exchanges it at the token service of the cloud, which trusts the issuer of the cluster, for short-lived access. IAM then checks the right to the subscription.
[A] How do you upgrade a cluster without risk?
Use release channels, upgrade the test cluster first, look for removed API versions, make sure that disruption budgets and several copies exist, upgrade the control plane before the nodes, and watch error rates. For large jumps, build a second cluster and move over.
```

```quiz
[
  {"q": "Who should manage the Deployment of your API?", "options": ["Terraform and Argo CD together", "One tool, usually Argo CD or kubectl with Kustomize", "Nobody"], "answer": 1, "why": "Two bosses undo each other's work."},
  {"q": "What must be in the Go code for Workload Identity?", "options": ["The path of the key", "Nothing", "The password"], "answer": 1, "why": "The library finds the identity by itself."},
  {"q": "Why does each layer have its own state?", "options": ["It looks better", "A mistake reaches less far", "Terraform demands it"], "answer": 1, "why": "Who changes a topic cannot delete the cluster."}
]
```
