In the last lesson, everything was in one file with fixed values. Now you need a test and a production environment, five topics instead of one, and a colleague who wants to use your work without reading all of it. For that, Terraform has variables, loops and modules. It is a small language, and you will know the important part of it after this lesson.

## The problem it solves

Copying the folder `test` to `prod` and changing twelve values works on the first day. On the second day, somebody repairs a mistake in `test` and forgets `prod`. After half a year, the two are cousins at best. You know this from Kubernetes, where the answer was *one base, small differences*. Here it is the same.

**An analogy.** A baker does not have one recipe for each cake size. He has one recipe with a line "for ___ people". The recipe is the **module**, the number of people is the **variable**, and the finished cake is the **output**.

## Variables: what may differ

```hcl
# file: variables.tf
variable "environment" {
  description = "Short name of the environment"
  type        = string
  validation {
    condition     = contains(["test", "prod"], var.environment)
    error_message = "Use test or prod."
  }
}

variable "workers" {
  description = "Settings per worker"
  type = map(object({
    parallel      = optional(number, 10)
    retry_minutes = optional(number, 10)
  }))
  default = {}
}
```

- `type` is a promise. `workers = "many"` is refused at once.
- `optional(number, 10)` gives a default for a single field, so callers write only what is special.
- `validation` checks the sense and gives a message for people. An error in `plan` is always cheaper than one in the middle of `apply`.

The values come from a file per environment:

```hcl
# file: prod.tfvars
environment = "prod"
workers = {
  mail      = { parallel = 20 }
  warehouse = {}
  billing   = { parallel = 5, retry_minutes = 60 }
}
```

How many variables should you have? As few as possible. Each one is a question that somebody must answer, and a combination that nobody has tested. Begin with a fixed value in the code. Make a variable of it on the day when two environments really need different values. The other way round, you get files with sixty settings, of which fifty-five are the same everywhere, and nobody dares to remove one.

There are other ways to pass values: `-var name=value` on the command line, or environment variables with the prefix `TF_VAR_`. The files with `.tfvars` are the best normal way, because they are in Git and can be read and compared.

## Locals: things that you calculate

```hcl
# file: main.tf
terraform {
  required_providers {
    local = { source = "hashicorp/local", version = "~> 2.9" }
  }
}

locals {
  prefix = "orders-${var.environment}"

  labels = {
    app         = "orders"
    environment = var.environment
    managed_by  = "terraform"
  }

  # Production keeps messages longer.
  keep_days = var.environment == "prod" ? 7 : 1
}

resource "local_file" "worker" {
  for_each = var.workers # one file per entry of the map

  filename = "${path.module}/out/${local.prefix}-${each.key}.json"
  content = jsonencode({
    subscription = "${local.prefix}-${each.key}"
    parallel     = each.value.parallel
    retry        = "${each.value.retry_minutes * 60}s"
    keep_days    = local.keep_days
    labels       = local.labels
  })
}
```

A **variable** comes from outside, a **local** is calculated inside. Use locals for names that appear in several places. The day will come when the prefix changes, and then it changes in one line.

If a local gets long and clever, stop. An expression with three nested loops works today and is a riddle in three months. Two locals with good names are better than one that only you understand.

Always label your resources. In a year, somebody will look at the bill of the cloud and ask: "What is this, and who does it belong to?"

## for_each: many instead of one

`for_each` creates one resource per entry of a map. `each.key` is the name, `each.value` the content. The outputs show the result:

```hcl
# file: outputs.tf
output "subscriptions" {
  description = "Name of the subscription per worker"
  value       = { for name, file in local_file.worker : name => jsondecode(file.content).subscription }
}

output "slow_ones" {
  value = [for name, w in var.workers : name if w.retry_minutes > 30]
}
```

```bash
terraform apply -var-file=prod.tfvars
cat out/orders-prod-billing.json
sed -i '/warehouse/d' prod.tfvars              # one worker less
terraform plan -var-file=prod.tfvars
terraform plan -var environment=production     # a wrong name
```

```text
Apply complete! Resources: 3 added, 0 changed, 0 destroyed.
Outputs:
slow_ones = [
  "billing",
]
subscriptions = {
  "billing" = "orders-prod-billing"
  "mail" = "orders-prod-mail"
  "warehouse" = "orders-prod-warehouse"
}
--- billing
{"keep_days":7,"labels":{"app":"orders","environment":"prod","managed_by":"terraform"},"parallel":5,"retry":"3600s","subscription":"orders-prod-billing"}
--- one worker less
  # local_file.worker["warehouse"] will be destroyed
Plan: 0 to add, 0 to change, 1 to destroy.
--- a wrong name
Use test or prod.
```

Removing the `warehouse` touches only the warehouse. This is why you should prefer `for_each` to the older `count`. With `count`, the resources are *numbered*. If you remove the first of three, the second becomes the first, the third becomes the second, and Terraform changes or destroys all of them. Use `count` only for "yes or no": `count = var.with_backup ? 1 : 0`.

The part in the braces, `{ for name, file in ... : name => ... }`, is a **for expression**. If you know list and dictionary comprehensions from Python, you know this already.

## Modules: your own building blocks

A module is simply a folder with `.tf` files. Whoever uses it sees only its variables and outputs. Let us build one for a topic with its subscriptions, this time with real resources of Google:

```hcl
# file: modules/topic/main.tf
terraform {
  required_providers {
    google = { source = "hashicorp/google", version = "~> 8.0" }
  }
}

variable "name" {
  type = string
}

variable "subscribers" {
  description = "One subscription is created for each of these names"
  type        = set(string)
}

variable "labels" {
  type    = map(string)
  default = {}
}

resource "google_pubsub_topic" "this" {
  name   = var.name
  labels = var.labels
}

resource "google_pubsub_subscription" "this" {
  for_each = var.subscribers

  name                 = "${var.name}-${each.key}"
  topic                = google_pubsub_topic.this.id
  ack_deadline_seconds = 20
  labels               = var.labels
}

output "topic" {
  value = google_pubsub_topic.this.name
}

output "subscriptions" {
  value = { for k, s in google_pubsub_subscription.this : k => s.name }
}
```

And here it is used, twice:

```hcl
# file: shop/main.tf
terraform {
  required_providers {
    google = { source = "hashicorp/google", version = "~> 8.0" }
  }
}

provider "google" {
  project = "shop-test"
  region  = "asia-south1"
}

module "orders" {
  source      = "../modules/topic"
  name        = "orders"
  subscribers = ["mail", "warehouse", "billing"]
}

module "payments" {
  source      = "../modules/topic"
  name        = "payments"
  subscribers = ["billing"]
}

output "billing_reads" {
  value = [module.orders.subscriptions["billing"], module.payments.subscriptions["billing"]]
}
```

```bash
cd shop && terraform init && terraform plan
```

```text
  # module.orders.google_pubsub_subscription.this["billing"] will be created
  # module.orders.google_pubsub_subscription.this["mail"] will be created
  # module.orders.google_pubsub_subscription.this["warehouse"] will be created
  # module.orders.google_pubsub_topic.this will be created
  # module.payments.google_pubsub_subscription.this["billing"] will be created
  # module.payments.google_pubsub_topic.this will be created
Plan: 6 to add, 0 to change, 0 to destroy.
  + billing_reads = [
      + "orders-billing",
      + "payments-billing",
```

Twelve lines per topic have become three. The plan shows the full address of each thing: `module.orders.google_pubsub_subscription.this["mail"]`.

You may have noticed that the plan worked without a cloud account. Terraform compares with its own state, which is empty, so it does not need to ask Google anything yet. Only `apply` needs a login.

Let us follow one value on its way. `"mail"` is written in `shop/main.tf`. It enters the module as part of `subscribers`. There, `for_each` makes a subscription with the name `orders-mail` out of it. The output collects all names in a map, and `shop` could pass this map on to the next module, such as one that creates the workers. So modules are connected in the same way as resources: the output of one is the input of the other. Terraform follows these connections through all modules and again finds the right order by itself.

If you have written functions in Go, you know all this already. A variable is a parameter, an output is a return value, a local is a local variable, and the folder is the package. And the same advice applies: a good name, few parameters, one clear task.

## When is a module worth it?

- **Yes**: if you need the same group of things several times, or if you want to hide a decision that everybody should follow, such as "every topic has a dead letter queue".
- **No**: for a single resource. A module that only passes on ten variables adds a layer and no value.

A good module has *few* variables. If yours has forty, it is only the original in a disguise. Decide something for the user. That is its purpose.

If other teams use it, give it a version: `source = "git::https://github.com/you/terraform-modules.git//topic?ref=v1.2.0"`. Then you can improve it without surprising anybody. There is also a public registry with modules by the clouds. They are fine for complicated things such as networks. Read them before you use them, because they run with *your* rights.

## Order in the files

Terraform reads all `.tf` files of a folder as if they were one. The names are only for people. A common custom:

```tree
shop/
  main.tf          resources and modules
  variables.tf     what comes in
  outputs.tf       what goes out
  providers.tf     versions and logins
  prod.tfvars      values, never secrets
modules/
  topic/
```

`terraform fmt -recursive` gives all files the same look. Let your pipeline refuse files that are not formatted. That sounds petty, and it ends a whole class of useless discussions in pull requests for ever.

## Secrets

Mark a secret variable with `sensitive = true`. Then `plan` shows `(sensitive value)`. But careful: it is still in the *state*, readable for everybody who may read the state. Better: let Terraform never see the secret. Create the empty container in the secret manager with Terraform, and put the value in separately. Newer versions of Terraform also know **ephemeral** values, which are used and never stored.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Folder copied per environment | One module, one small file of values each |
| `count` for lists | `for_each` with names |
| Module with 40 variables | Make decisions, set defaults |
| Password in `.tfvars` in Git | Secret manager |
| Everything in one giant file | Split by topic |

## Exercises

1. Write a variable `region` that only allows `asia-south1` and `europe-west1`, with the first as the default.
2. From `{mail = {parallel = 20}, billing = {parallel = 5}}`, calculate the sum of all `parallel`.
3. Your module creates a topic. A colleague needs its full id as an input for something else. What do you add?

<details><summary>Solution to exercise 1</summary>

```hcl
variable "region" {
  type    = string
  default = "asia-south1"
  validation {
    condition     = contains(["asia-south1", "europe-west1"], var.region)
    error_message = "We only have contracts for asia-south1 and europe-west1."
  }
}
```

A message that names the *reason* saves the next person a question.
</details>

<details><summary>Solution to exercise 2</summary>

```hcl
locals {
  example = { mail = { parallel = 20 }, billing = { parallel = 5 } }
  total   = sum([for w in local.example : w.parallel]) # 25
}
```

Try such expressions in `terraform console`. It is an interactive window in which you can type anything without changing something.
</details>

<details><summary>Solution to exercise 3</summary>

An output: `output "topic_id" { value = google_pubsub_topic.this.id }`. Nobody can look into a module from outside. What you do not offer as an output does not exist for the others. That is good, because you may change everything else without asking.
</details>

```questions
[B] What is the difference between a variable and a local?
A variable is set from outside. A local is a named value that is calculated inside the configuration.
[B] What is a module?
A folder with Terraform files that is used as a building block, with variables as inputs and outputs as results.
[B] What does for_each do?
It creates one instance of a resource or module for each entry of a map or set, addressed by its key.
[I] Why is for_each usually better than count?
Instances are identified by a name and not by a number, so removing one entry does not shift and change the others.
[I] What does sensitive = true do, and what not?
It hides the value in the output of commands. The value is still stored in plain text in the state.
[I] When is a module not worth it?
If it only wraps one resource and passes on its settings. It should combine several things or fix a decision.
[A] How do you version modules for several teams?
Keep them in a repository with releases by semantic versioning, refer to exact versions, test them automatically, describe changes, and let the teams update through pull requests at their own pace.
[A] A for_each fails with "keys known only after apply". What is the reason?
Terraform must know the keys while planning, but they come from a resource that does not exist yet. Use static names as keys and put only the values from resources, or split the work into two steps.
```

```quiz
[
  {"q": "Three resources with count, you remove the first. What happens to the others?", "options": ["Nothing", "They are renumbered and may be replaced", "They are locked"], "answer": 1, "why": "With count, the number is the identity."},
  {"q": "How does a caller see something from inside a module?", "options": ["Through an output", "Always", "Never"], "answer": 0, "why": "Outputs are the only way out."},
  {"q": "Where does a database password belong?", "options": ["prod.tfvars in Git", "A secret manager", "A local"], "answer": 1, "why": "Files in Git are read by many and kept for ever."}
]
```
