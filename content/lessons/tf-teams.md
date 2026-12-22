Alone on your laptop, Terraform is simple. With five people, two environments and a system that must not stop, new questions appear. Where is the state? Who may apply? What if something already exists? How do I rename something without destroying it? This lesson answers them. After it, you can work with Terraform in a real team.

## The problem it solves

Asha changes the subscriptions on her laptop and applies. At the same moment, Ravi applies his change, with an older state. Terraform on his computer knows nothing of Asha's new subscription and removes it. Both did nothing wrong. The way of working was wrong.

**An analogy.** Two people write in the same paper notebook at the same time, each on a photocopy. In the end, one copy replaces the other. What they need is *one* notebook in one place, and a rule: whoever is writing holds the pen, and the others wait.

## The shared state

The notebook is called a **remote backend**. On Google Cloud, it is a storage bucket:

```hcl
# file: backend-example.tf.txt
terraform {
  backend "gcs" {
    bucket = "shop-terraform-state"
    prefix = "orders/prod/messaging" # one path per environment and layer
  }
}
```

The bucket gives you four things: everyone sees the same state, a **lock** (the pen) while somebody applies, encryption, and older **versions** of the state if you switch on versioning for the bucket. Do that on the first day. It is your way back when the state gets damaged. On AWS, an S3 bucket does the same.

The bucket itself is a chicken-and-egg problem: who creates the place for the state, if not Terraform? Create it once by hand, or with a tiny configuration of its own.

If a computer crashes in the middle of an `apply`, the lock may stay. Then Terraform shows the id of the lock, and who has it. Ask this person first. Only if it is certain that nothing is running any more, use `terraform force-unlock <id>`.

## One folder per environment

```tree
infra/
  modules/events/            the building block
  live/
    test/messaging/main.tf   source = "../../../modules/events", small numbers
    prod/messaging/main.tf   source = "../../../modules/events", large numbers
```

Terraform also has **workspaces**: one folder, several states, switched with a command. For production, most teams advise against them, because you cannot *see* where you are. A `destroy` in the wrong workspace looks exactly like one in the right one. Two folders are two places, and the pull request shows which one is changed.

## Changes only through the pipeline

Once several people work on it, nobody applies from a laptop any more. The pull request shows the plan. After the merge, the pipeline applies it:

```yaml
# file: .github/workflows/terraform.yml
name: terraform
on:
  pull_request:
    paths: ["infra/**"]
  push:
    branches: [main]
    paths: ["infra/**"]

permissions:
  contents: read
  id-token: write              # GitHub proves its identity to Google. No stored key!

concurrency:
  group: terraform-prod        # never two at the same time
  cancel-in-progress: false

jobs:
  plan:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: infra/live/prod/messaging
    steps:
      - uses: actions/checkout@v5
      - uses: hashicorp/setup-terraform@v3
        with:
          terraform_version: 1.17.3
      - uses: google-github-actions/auth@v3
        with:
          workload_identity_provider: ${{ vars.WIF_PROVIDER }}
          service_account: ${{ github.event_name == 'push' && vars.APPLY_ACCOUNT || vars.PLAN_ACCOUNT }}
      - run: terraform fmt -check -recursive
      - run: terraform init -input=false -lockfile=readonly
      - run: terraform validate
      - run: terraform plan -input=false -out=tfplan
      - run: terraform show -no-color tfplan >> "$GITHUB_STEP_SUMMARY"
      - if: github.event_name == 'push'
        run: terraform apply -input=false tfplan
```

Three things in it are important:

- **`-out=tfplan` and then `apply tfplan`.** Exactly this plan is carried out. If reality has changed in between, Terraform refuses.
- **No key.** GitHub shows Google a signed proof: "I am the pipeline of this repository". You know the idea from the last lesson, there with pods.
- **Two accounts.** The account for the plan may only *read*. The one for applying may change things, and Google accepts it only for the branch `main`. A stranger who opens a pull request can therefore do no harm.

Add an *environment* with approval in GitHub for production. Then a second person must press a button after reading the plan.

## Rename without destroying

You know from the first lesson that a new name means "destroy and create". The block `moved` tells Terraform that it is the same thing:

```hcl
# file: main.tf
terraform {
  required_providers {
    random = { source = "hashicorp/random", version = "~> 3.9" }
    local  = { source = "hashicorp/local", version = "~> 2.9" }
  }
}

resource "random_id" "db" {
  byte_length = 4
}

output "database_id" {
  value = "orders-${random_id.db.hex}"
}
```

```bash
terraform apply
sed -i 's/random_id" "db"/random_id" "orders_database"/; s/random_id.db.hex/random_id.orders_database.hex/' main.tf
terraform plan            # only renamed
```

The block goes into any `.tf` file:

```hcl
moved {
  from = random_id.db
  to   = random_id.orders_database
}
```

And here are both plans, without and with it:

```text
--- only renamed
Plan: 1 to add, 0 to change, 1 to destroy.
--- with the moved block
  # random_id.db has moved to random_id.orders_database
Plan: 0 to add, 0 to change, 0 to destroy.
Apply complete! Resources: 0 added, 0 changed, 0 destroyed.
```

One line of difference decides between "database destroyed" and "nothing happens". `moved` also works when you put a resource into a module. Leave the block in the code for a while, so that all environments go through the move.

## Adopting what already exists

Somebody clicked something together two years ago, and now it should be managed by Terraform. You do not have to delete it. An `import` block connects it with your drawing:

```hcl
# file: adopt/main.tf
terraform {
  required_providers {
    kubernetes = { source = "hashicorp/kubernetes", version = "~> 3.0" }
  }
}

variable "kubeconfig" { type = string }

provider "kubernetes" {
  config_path = var.kubeconfig
}

import {
  to = kubernetes_namespace_v1.legacy
  id = "legacy"
}

resource "kubernetes_namespace_v1" "legacy" {
  metadata {
    name   = "legacy"
    labels = { team = "orders" }
  }
}
```

```bash
kubectl create namespace legacy        # it existed before Terraform
cd adopt && terraform init
terraform plan
terraform apply
terraform plan
```

```text
namespace/legacy created
  # kubernetes_namespace_v1.legacy will be updated in-place
              + "team" = "orders"
Plan: 1 to import, 0 to add, 1 to change, 0 to destroy.
Apply complete! Resources: 1 imported, 0 added, 1 changed, 0 destroyed.
No changes. Your infrastructure matches the configuration.
```

The namespace was taken over, and only the missing label was added. Adopting an old environment goes like this: import, compare the plan, adapt your *files* until the plan shows no change, and only then begin to improve. `terraform plan -generate-config-out=found.tf` even writes a first draft of the files for you.

The opposite exists as well. A `removed` block with `lifecycle { destroy = false }` makes Terraform forget a thing without deleting it.

How large can such an adoption be? Teams have taken over hundreds of resources in this way. The secret is patience. Do it group by group, first the harmless things such as topics, and the database last. After each group, the plan must say "No changes" before you go on. If you import fifty things at once and the plan shows two hundred differences, nobody can judge whether they are dangerous.

## Finding drift every night

A pipeline that runs `terraform plan -detailed-exitcode` each night tells you by its exit code whether reality still fits the drawing: 0 means no change, 2 means differences.

```bash
terraform plan -detailed-exitcode > /dev/null; echo "exit code $?"
# ... something differs ...
terraform plan -detailed-exitcode > /dev/null; echo "exit code $?"
```

```text
exit code 0
exit code 2
```

If drift appears often, do not be angry with people. Ask why they had to change something by hand. Usually the official way was too slow at night. Then make the official way faster, and agree on a rule for emergencies: change by hand, and correct the files on the next morning.

One more use of the nightly run: it tells you about changes that *nobody* made. Clouds add new properties, and providers change their defaults. It is better to learn about that on a quiet morning than in the middle of an urgent release, when the plan suddenly shows seven changes that you did not expect.

## Safety nets

- **`prevent_destroy = true`** for everything with data. In addition, the cloud's own protection, such as `deletion_protection`.
- **Rules as code.** Tools such as `trivy config`, `checkov` or OPA read your files and refuse, for example, a public bucket. They run in the pipeline before the plan.
- **Cost estimate.** `infracost` writes into the pull request what the change costs per month. A colleague notices "+400 per month" sooner than a line with the type of a machine.
- **Small steps.** A pull request with three changed things is read. One with sixty is waved through.

## When an apply stops half way

It will happen. The cloud refuses something in the middle, and half of the things exist. Stay calm. Terraform has written everything that it finished into the state. Read the error, correct the file, and run `plan` again. It shows only the rest. There is **no rollback** in Terraform. The way is always forward: bring the old files back with `git revert`, and apply again.

This is a real difference to a database transaction, and one more reason for small steps.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| `apply` from laptops | Pipeline with a saved plan |
| Bucket for the state without versions | Switch them on, on the first day |
| `force-unlock` out of impatience | First ask who holds the lock |
| Renamed without `moved` | Read the plan: "1 to destroy" is a warning |
| Provider updated by accident | Lock file in Git, `-lockfile=readonly` in the pipeline |

## Exercises

1. Your plan in the pull request was fine. After the merge, `apply tfplan` fails with "saved plan is stale". What happened?
2. Move the resource `google_pubsub_topic.orders` into the module `events`, where it is called `main`. Write the block.
3. A colleague says: "I deleted the resource from the state with `terraform state rm`, now it is gone." What is really the case?

<details><summary>Solution to exercise 1</summary>

Between plan and apply, somebody else changed the state. The saved plan no longer fits, and Terraform protects you from carrying out something that nobody has read. Start the pipeline again and look at the new plan.
</details>

<details><summary>Solution to exercise 2</summary>

```hcl
moved {
  from = google_pubsub_topic.orders
  to   = module.events.google_pubsub_topic.main
}
```

Then the plan must say "has moved to", with 0 to destroy.
</details>

<details><summary>Solution to exercise 3</summary>

The resource still exists in the cloud and still costs money. Only Terraform has forgotten it. At the next `apply`, Terraform would want to create it once more, and would get the error "already exists". If it should really go, delete it from the files and apply. If it should be managed again, use an `import` block.
</details>

```questions
[B] What is a remote backend?
A shared place for the state, for example a storage bucket, with locking, encryption and versions.
[B] Why does Terraform lock the state?
So that two people or pipelines cannot change the same infrastructure at the same time and overwrite each other.
[B] What does an import block do?
It takes an existing resource into the state, so that Terraform manages it from now on without creating it again.
[I] What is a moved block for?
It tells Terraform that a resource only got a new address, so that it is not destroyed and created again.
[I] Why do you apply a saved plan in the pipeline?
Exactly what was reviewed is carried out. If something changed in the meantime, the plan is refused.
[I] How does a pipeline get access to the cloud without a stored key?
Through OIDC: the pipeline service issues a signed, short-lived proof of identity, and the cloud exchanges it for access, limited to certain repositories and branches.
[A] An apply failed in the middle. How do you go on?
Read the error, check with plan what remains, correct the files and apply again. There is no automatic rollback. If necessary, revert the commit and apply the former description.
[A] How do you divide a grown state with 600 resources?
Choose borders by rhythm of change and responsibility, move parts step by step with removed and import blocks or state commands on a backup, check after each step that both plans show no changes, and connect the parts through outputs or data sources.
```

```quiz
[
  {"q": "The plan after a rename says: 1 to add, 1 to destroy. What is missing?", "options": ["A moved block", "A provider", "A login"], "answer": 0, "why": "Terraform believes that it is something new."},
  {"q": "Which account does the pipeline use for pull requests?", "options": ["One that may only read", "The administrator", "The account of the author"], "answer": 0, "why": "A plan needs no right to change anything."},
  {"q": "How do you undo a bad apply?", "options": ["terraform undo", "Bring back the old files and apply again", "Delete the state"], "answer": 1, "why": "Terraform only goes forward."}
]
```
