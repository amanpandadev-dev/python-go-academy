Now you build the real thing: the complete messaging of the order system on Google Cloud, with everything that you learned in the pub/sub part. Topic, subscriptions, growing pauses, dead letter queue, and rights without a single key. You also learn how to **test** Terraform, so that you can do all of this lesson without a cloud account.

## The problem it solves

In your Go code, `Setup` created topics and subscriptions. That was fine for practice. In production, it is wrong for three reasons. The program would need the right to *create* infrastructure, so a break-in would be much worse. Nobody reviews the settings. And nothing guarantees that the subscription exists before the first message, and messages from before are lost.

**An analogy.** A tenant may use the kitchen, but not move the water pipes. The pipes are laid before anybody moves in, from a drawing, by somebody who is responsible for them. Your Go program is the tenant. Terraform lays the pipes.

## What we want

```tree
                 +-> subscription orders-mail      -> worker mail
topic orders ----+                    | 5 failures
                 |                    v
                 |            topic orders-mail-dead -> subscription orders-mail-dead -> a person
                 +-> subscription orders-billing   -> worker billing  (and so on)
```

Each worker gets its own subscription *and* its own dead letter queue. With a shared one, you would not know whose message failed.

## The module

First the inputs. They describe what differs per worker, and give good defaults for the rest:

```hcl
# file: modules/events/variables.tf
variable "topic" {
  type = string
  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{2,60}$", var.topic))
    error_message = "Small letters, digits and hyphens, please."
  }
}

variable "publishers" {
  description = "Members that may publish, for example serviceAccount:api@..."
  type        = map(string)
}

variable "workers" {
  description = "One subscription with a dead letter queue per worker"
  type = map(object({
    member       = string
    filter       = optional(string)
    ack_seconds  = optional(number, 60)
    max_attempts = optional(number, 5)
  }))
  validation {
    condition     = alltrue([for w in var.workers : w.max_attempts >= 5 && w.max_attempts <= 100])
    error_message = "Pub/Sub allows 5 to 100 attempts."
  }
}

variable "keep_days" {
  type    = number
  default = 7
}
```

The second check repeats a rule of Google. Without it, you would only learn about it in the middle of the `apply`, when half of the things exist already.

Now the topic and the subscriptions:

```hcl
# file: modules/events/main.tf
terraform {
  required_version = ">= 1.9"
  required_providers {
    google = { source = "hashicorp/google", version = "~> 8.0" }
  }
}

resource "google_pubsub_topic" "main" {
  name                       = var.topic
  message_retention_duration = "${var.keep_days * 86400}s" # go back and read again within this time
}

resource "google_pubsub_topic" "dead" {
  for_each = var.workers
  name     = "${var.topic}-${each.key}-dead"
}

resource "google_pubsub_subscription" "worker" {
  for_each = var.workers

  name                       = "${var.topic}-${each.key}"
  topic                      = google_pubsub_topic.main.id
  filter                     = each.value.filter
  ack_deadline_seconds       = each.value.ack_seconds
  message_retention_duration = "${var.keep_days * 86400}s"

  retry_policy {
    minimum_backoff = "10s" # growing pauses: 10 s, 20 s, 40 s ...
    maximum_backoff = "600s"
  }

  dead_letter_policy {
    dead_letter_topic     = google_pubsub_topic.dead[each.key].id
    max_delivery_attempts = each.value.max_attempts
  }

  expiration_policy {
    ttl = "" # never delete the subscription, even if nobody reads for a month
  }
}

# Without a subscription, messages in a dead letter topic would vanish.
resource "google_pubsub_subscription" "dead" {
  for_each = var.workers

  name                       = "${var.topic}-${each.key}-dead"
  topic                      = google_pubsub_topic.dead[each.key].id
  message_retention_duration = "1209600s" # 14 days to look at them

  expiration_policy {
    ttl = ""
  }
}
```

`expiration_policy` deserves your attention. By default, Google deletes a subscription that nobody has used for 31 days. Imagine a worker for yearly statistics. In January its subscription is gone, silently. An empty `ttl` means "never".

### Where do the numbers come from?

Do not copy the numbers from a tutorial, not even from this one. Each has a reason that you can work out:

- **`ack_deadline_seconds`**: a little longer than the normal work on one message. The Go library extends the deadline by itself while your function runs. The value therefore mostly decides how long it takes until a message comes back after a *crash*.
- **`max_delivery_attempts` and the pauses** belong together. With 10 seconds at the beginning, doubling each time, five attempts take about two and a half minutes. If your mail provider has a fault for ten minutes, all messages of this time land in the dead letter queue, although nothing is wrong with them. With ten attempts, and pauses of at most ten minutes, you survive about 40 minutes. So ask: *how long may the usual fault last that we want to sit out?*
- **`message_retention_duration`**: longer than your longest weekend. If a worker breaks on Friday evening and is repaired on Tuesday, no message may have disappeared.

Write such reasons as a comment next to the number. The number alone says *what*. Only the comment says *why*, and only with the why can somebody change it later without fear.

### The journey of a failed message

Let us follow one message through the drawing. The event arrives at the topic `orders` and is copied to `orders-mail`. The worker fetches it, fails, and sends a Nack. After 10 seconds it comes back, then after 20, and so on. After the fifth failure, *Google's own service* takes it, publishes it to `orders-mail-dead`, and removes it from the original subscription. For these two actions it needs two rights: to write into the one, and to read from the other. The dead message now waits in the subscription `orders-mail-dead` for up to 14 days. An alarm on "more than zero messages in it" calls a person. After the repair, a small tool reads it from there and publishes it to `orders` once more. Thanks to your inbox, it does no harm if billing sees it a second time.

If you can tell this journey without looking at the text, you have understood the whole pub/sub part.

## Rights: as few as possible

```hcl
# file: modules/events/iam.tf
data "google_project" "this" {}

locals {
  # Pub/Sub itself moves the dead letters, so Google's own service needs the right to do it.
  pubsub_agent = "serviceAccount:service-${data.google_project.this.number}@gcp-sa-pubsub.iam.gserviceaccount.com"
}

resource "google_pubsub_topic_iam_member" "publisher" {
  for_each = var.publishers
  topic    = google_pubsub_topic.main.name
  role     = "roles/pubsub.publisher"
  member   = each.value
}

resource "google_pubsub_subscription_iam_member" "worker" {
  for_each     = var.workers
  subscription = google_pubsub_subscription.worker[each.key].name
  role         = "roles/pubsub.subscriber"
  member       = each.value.member
}

resource "google_pubsub_topic_iam_member" "dead_letter_in" {
  for_each = var.workers
  topic    = google_pubsub_topic.dead[each.key].name
  role     = "roles/pubsub.publisher"
  member   = local.pubsub_agent
}

resource "google_pubsub_subscription_iam_member" "dead_letter_out" {
  for_each     = var.workers
  subscription = google_pubsub_subscription.worker[each.key].name
  role         = "roles/pubsub.subscriber"
  member       = local.pubsub_agent
}
```

The API may only *publish*, and only to this one topic. Each worker may only *read*, and only its own subscription. If somebody takes over the mail worker, they cannot send a fake payment.

The last two resources are the most frequently forgotten lines in the world of Pub/Sub. Without them, the dead letter policy is accepted, looks fine, and *does nothing*. Failed messages are then delivered for ever.

`data` is new: it does not create anything, it **asks** for something that already exists, here the number of the project.

```hcl
# file: modules/events/outputs.tf
output "topic" {
  value = google_pubsub_topic.main.name
}

output "subscriptions" {
  value = { for k, s in google_pubsub_subscription.worker : k => s.name }
}

output "dead_letter_subscriptions" {
  value = { for k, s in google_pubsub_subscription.dead : k => s.name }
}
```

## Using it

```hcl
# file: main.tf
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

# Every program has its own identity.
resource "google_service_account" "app" {
  for_each     = toset(["api", "mail", "billing"])
  account_id   = "orders-${each.key}"
  display_name = "Orders: ${each.key}"
}

module "events" {
  source     = "./modules/events"
  topic      = "orders"
  publishers = { api = google_service_account.app["api"].member }
  workers = {
    mail = { member = google_service_account.app["mail"].member }
    billing = {
      member       = google_service_account.app["billing"].member
      filter       = "attributes.type = \"order.paid\""
      ack_seconds  = 120
      max_attempts = 10
    }
  }
}

output "subscriptions" {
  value = module.events.subscriptions
}
```

Billing only wants to know about *paid* orders. The filter does that in the broker, so the worker never sees the others. A filter cannot be changed afterwards. Changing it replaces the subscription, and waiting messages are lost. Now you know how to notice that in a plan.

## Test without a cloud

Terraform has had a test tool for some time. With `mock_provider`, it invents the answers of Google. So you can check your *logic* without an account and without costs, in a few seconds:

```hcl
# file: modules/events/tests/events.tftest.hcl
mock_provider "google" {
  mock_data "google_project" {
    defaults = { number = "123456789" }
  }
}

variables {
  topic      = "orders"
  publishers = { api = "serviceAccount:api@demo.iam.gserviceaccount.com" }
  workers = {
    mail    = { member = "serviceAccount:mail@demo.iam.gserviceaccount.com" }
    billing = { member = "serviceAccount:billing@demo.iam.gserviceaccount.com", max_attempts = 10 }
  }
}

run "every_worker_has_a_dead_letter_queue" {
  assert {
    condition     = length(google_pubsub_subscription.dead) == length(var.workers)
    error_message = "A worker without a dead letter queue loses messages."
  }
  assert {
    condition     = google_pubsub_subscription.worker["billing"].dead_letter_policy[0].max_delivery_attempts == 10
    error_message = "The number of attempts was not passed on."
  }
}

run "google_may_move_dead_letters" {
  assert {
    condition     = alltrue([for m in google_pubsub_topic_iam_member.dead_letter_in : strcontains(m.member, "service-123456789@gcp-sa-pubsub")])
    error_message = "Without this right, dead letters do nothing."
  }
}

run "subscriptions_never_expire" {
  assert {
    condition     = alltrue([for s in google_pubsub_subscription.worker : s.expiration_policy[0].ttl == ""])
    error_message = "Google would delete the subscription after 31 days without use."
  }
}

run "too_few_attempts_are_refused" {
  command = plan
  variables {
    workers = { mail = { member = "user:a@example.com", max_attempts = 2 } }
  }
  expect_failures = [var.workers]
}
```

```bash
cd modules/events
terraform init
terraform test
```

```text
tests/events.tftest.hcl... in progress
  run "every_worker_has_a_dead_letter_queue"... pass
  run "google_may_move_dead_letters"... pass
  run "subscriptions_never_expire"... pass
  run "too_few_attempts_are_refused"... pass
tests/events.tftest.hcl... tearing down
tests/events.tftest.hcl... pass

Success! 4 passed, 0 failed.
```

What do such tests protect? Not Google, but *your* decisions. If a colleague removes the "superfluous" `expiration_policy` in two years, a red test tells them why it is there. The error message is the most important part of each test. It keeps the knowledge.

A mock does not know the rules of Google. It would also accept a name with a thousand letters. So the last step before production remains an `apply` in a test project.

## The plan

```bash
cd ../..
terraform init && terraform validate
terraform plan -var project=shop-test       # needs a login, because it asks Google for the project number
```

```text
Success! The configuration is valid.
 4 x google_pubsub_subscription
 4 x google_pubsub_subscription_iam_member
 3 x google_pubsub_topic
 3 x google_pubsub_topic_iam_member
 3 x google_service_account
Plan: 17 to add, 0 to change, 0 to destroy.
```

Seventeen things from about thirty lines in the main file. Imagine clicking them, twice, without a mistake.

With a real account, `gcloud auth application-default login` gives Terraform your login, and `terraform apply` builds everything in less than a minute. Costs: nearly nothing, because topics and subscriptions without messages are free. Destroy it again after practising.

## An alarm belongs to the drawing

The queue for dead letters is only useful if somebody notices it. So the alarm is part of the infrastructure and is created together with it. In Google Cloud, this is a `google_monitoring_alert_policy` with the metric `subscription/num_undelivered_messages` for the dead letter subscriptions, and a second one with `subscription/oldest_unacked_message_age` for the normal ones. Put both into the module. Then no team can create a queue and forget to watch it. This is the true value of a module: it makes the right way the easy way.

## From the drawing to the program

How do the Go programs learn the names? Through the outputs. `terraform output -json subscriptions` prints them, and the pipeline writes them into the ConfigMap. Or you use fixed names by convention, as we do: `orders` and `orders-mail`. Then the ConfigMap can contain them directly. The second way is simpler, and good enough for most teams.

And the function `Setup` in Go? It stays, but only for your laptop and for tests. In production, the program does not even have the right to call it.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Dead letter policy without rights for Google's service | The two `dead_letter` resources |
| Dead letter topic without a subscription | One subscription each |
| Subscription expires after 31 days | `ttl = ""` |
| One service account for everything | One per program, with rights for one thing |
| `google_pubsub_topic_iam_policy` instead of `_member` | It *replaces* all rights, also those of others |

## Exercises

1. Add a worker `statistics` that wants all events and 7 attempts.
2. Write a test which proves that the API has no right to read a subscription.
3. The topic receives the variable `keep_days = 45`. What will happen, and how can you prevent it earlier?

<details><summary>Solution to exercise 1</summary>

One entry in `workers`: `statistics = { member = google_service_account.app["statistics"].member, max_attempts = 7 }`, and the name in the `toset` of the service accounts. The plan then shows seven new things: the account, the topic for dead letters, two subscriptions and three rights. You wrote two lines.
</details>

<details><summary>Solution to exercise 2</summary>

```hcl
run "api_may_only_publish" {
  assert {
    condition     = !contains([for m in google_pubsub_subscription_iam_member.worker : m.member], var.publishers["api"])
    error_message = "The API must not read messages."
  }
}
```
</details>

<details><summary>Solution to exercise 3</summary>

Pub/Sub keeps messages for at most 31 days, so the `apply` fails with an error from Google. A `validation` with `var.keep_days >= 1 && var.keep_days <= 31` reports it already in the plan, with your own words.
</details>

```questions
[B] Why should an application not create its own topics in production?
It would need far-reaching rights, the settings would not be reviewed, and subscriptions must exist before the first message is sent.
[B] What does a data block do?
It reads information about something that already exists, without creating or changing it.
[B] What is a service account?
An identity for a program, to which rights are given, instead of using the account of a person.
[I] Which rights does a dead letter queue in Google Pub/Sub need?
The service agent of Pub/Sub must be allowed to publish to the dead letter topic and to read from the original subscription.
[I] What can terraform test with a mocked provider check, and what not?
It checks your own logic: numbers, names, rights, validations. It does not check whether the cloud accepts the values.
[I] What is the difference between iam_member, iam_binding and iam_policy?
member adds one right, binding sets all members of one role, and policy replaces all rights of the resource.
[A] How do you change a filter of a subscription without losing messages?
A filter cannot be changed, so the resource is replaced. Create a second subscription with the new filter, let the worker read both until the old one is empty, then remove the old one. Duplicates are caught by the idempotent consumer.
[A] How do you organise topics when many teams publish and subscribe?
The publishing team owns the topic and its schema, each consumer owns its subscriptions in its own configuration and project, and rights are granted across projects through reviewed changes.
```

```quiz
[
  {"q": "Dead letters never arrive although the policy is set. What is most likely missing?", "options": ["A faster worker", "Rights for Google's Pub/Sub service", "A label"], "answer": 1, "why": "Google's own service moves the messages."},
  {"q": "What does the API need?", "options": ["Only the right to publish to one topic", "Owner of the project", "The right to read everything"], "answer": 0, "why": "As little as possible."},
  {"q": "What does mock_provider do?", "options": ["Creates cheap resources", "Invents the answers of the cloud for tests", "Encrypts the state"], "answer": 1, "why": "So tests need no account."}
]
```
