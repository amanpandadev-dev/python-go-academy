Your system needs more than Kubernetes files: a cluster, a database, topics, subscriptions, accounts, rights. You could click all of that together in the web page of a cloud. Once. Then somebody asks for a second environment, and you cannot remember the 80 clicks. **Terraform** describes your infrastructure in files. In this lesson you learn the complete way of working, without a cloud account and without spending a cent.

## The problem it solves

Clicking has three weaknesses. It leaves no trace: nobody knows who switched on the public access in March, and why. It cannot be repeated: test and production are never the same. And it cannot be checked: there is no pull request for a click.

**An analogy.** You can tell a carpenter: "First go there, then saw this, then screw that together." Or you give him a drawing of the finished table, and he works out the steps himself. If the table exists already and only one leg is wrong, he exchanges one leg. Terraform works from a drawing. You describe the *result*, it compares it with what exists, and does only what is missing.

Does this sound familiar? Kubernetes works in the same way, with a wish and a comparison. The difference: Kubernetes compares *all the time*, Terraform only when you call it.

| Term | Meaning |
| --- | --- |
| **Provider** | A plugin that can talk to one system: Google, AWS, Kubernetes, GitHub |
| **Resource** | One thing: a topic, a database, a file |
| **State** | Terraform's memory: which things belong to this drawing |
| **Plan** | The list of what would be done |
| **Apply** | Doing it |

## The first drawing

Install `terraform` from HashiCorp. (**OpenTofu** is a free sister project with nearly the same language. The examples of this lesson work there as well.) To practise, we use two providers that need no cloud: `random` invents names, and `local` writes files on your computer.

```hcl
# file: main.tf
terraform {
  required_version = ">= 1.9"
  required_providers {
    random = {
      source  = "hashicorp/random"
      version = "~> 3.9"
    }
    local = {
      source  = "hashicorp/local"
      version = "~> 2.9"
    }
  }
}

resource "random_integer" "port" {
  min  = 8000
  max  = 8999
  seed = "learn"
}

resource "local_file" "settings" {
  filename = "${path.module}/settings.env"
  content  = <<-EOT
    PORT=${random_integer.port.result}
    TOPIC=orders
  EOT
}

output "port" {
  value = random_integer.port.result
}
```

Each block has the form `resource "type" "name"`. The *type* says which provider and what kind of thing. The *name* is only for you, inside of Terraform. `~> 3.9` means "3.9 or newer, but not 4".

Look at `random_integer.port.result` inside the second resource. This **reference** does two things. It inserts the value. And it tells Terraform that the number must exist *before* the file. You never write down an order. Terraform finds it from the references, and creates everything that is independent at the same time.

## init, plan, apply

```bash
terraform init
```

```text
- Installing hashicorp/random v3.9.1...
- Installed hashicorp/random v3.9.1
- Installing hashicorp/local v2.9.1...
- Installed hashicorp/local v2.9.1
Terraform has been successfully initialized!
```

`init` loads the providers and writes the file `.terraform.lock.hcl` with their exact versions. This file belongs into Git, just like your `go.sum`.

```bash
terraform plan
```

```text
  + create
  # local_file.settings will be created
  + resource "local_file" "settings" {
      + content              = (known after apply)
      + filename             = "./settings.env"
    }
  # random_integer.port will be created
  + resource "random_integer" "port" {
      + max    = 8999
      + min    = 8000
      + result = (known after apply)
      + seed   = "learn"
    }
Plan: 2 to add, 0 to change, 0 to destroy.
Changes to Outputs:
  + port = (known after apply)
```

Read a plan like a bill, before you sign it. The signs at the beginning of the lines are everything:

| Sign | Meaning | Your reaction |
| --- | --- | --- |
| `+` | Will be created | Fine |
| `~` | Will be changed in place | Look at what changes |
| `-` | Will be destroyed | Stop and think |
| `-/+` | Will be destroyed and created new | **Stop. Is there data in it?** |

`(known after apply)` means that the value exists only afterwards, here because the number has not been drawn yet.

```bash
terraform apply
cat settings.env
terraform apply
```

```text
random_integer.port: Creation complete [id=8476]
local_file.settings: Creation complete [id=5f1c...]
Apply complete! Resources: 2 added, 0 changed, 0 destroyed.
port = 8476
--- settings.env
PORT=8476
TOPIC=orders
--- a second apply
No changes. Your infrastructure matches the configuration.
Apply complete! Resources: 0 added, 0 changed, 0 destroyed.
```

The second `apply` did nothing, since the drawing and reality are the same. This is **idempotent**, a word that you know from the pub/sub part. You may run Terraform as often as you like. That is why it can run in a pipeline.

## Change something

Somebody changes the file by hand. This happens in the cloud all the time ("I only quickly..."). Terraform notices it, and calls it **drift**:

```bash
echo "TOPIC=hacked" > settings.env
terraform plan
terraform apply
cat settings.env
```

```text
  # local_file.settings will be created
Plan: 1 to add, 0 to change, 0 to destroy.
Apply complete! Resources: 1 added, 0 changed, 0 destroyed.
PORT=8476
TOPIC=orders
```

Why does the plan say *created* and not *changed*? The provider for local files compares the content. A file with another content is not "its" file any more, so it writes a new one. With resources in a cloud, you usually see `~` and the exact property that somebody has changed.

Either way, the drawing wins. If the change by hand was a good idea, it belongs into the drawing.

Now change the drawing itself. We want another range for the port:

```bash
sed -i 's/min  = 8000/min  = 8500/' main.tf
terraform plan
```

```text
  # local_file.settings must be replaced
  EOT -> (known after apply) # forces replacement
  # random_integer.port must be replaced
  ~ min    = 8000 -> 8500 # forces replacement
Plan: 2 to add, 0 to change, 2 to destroy.
```

**must be replaced**, and `forces replacement` names the guilty line. A random number cannot be changed, only drawn again. The file must follow, since it contains the number. You see how one small change can travel along the references. For a port, this is harmless. For a database, the same words would mean: *all data is gone*. Some properties of cloud resources, such as the name or the region, can never be changed afterwards. So read every plan to the end, also the hundredth one.

## The state

After `apply`, there is a file `terraform.tfstate`. It connects your names with the real things: "`local_file.settings` is that file over there". Without the state, Terraform would not know that the file is its own, and would want to create everything again.

```bash
terraform state list
```

```text
local_file.settings
random_integer.port
```

Three rules about the state, which you should learn by heart:

1. **Never change it by hand.** There are commands for it.
2. **Never put it into Git.** It contains everything in plain text, *also passwords*. Put `*.tfstate*` and `.terraform/` into `.gitignore`.
3. **In a team, it lives in a shared place** with a lock, so that two people never change something at the same time. More about that in the last lesson of this part.

## Tidy up

```bash
terraform destroy
ls settings.env
```

```text
Destroy complete! Resources: 2 destroyed.
ls: settings.env: No such file or directory
```

For practice environments, this is a wonderful command: build in the morning, destroy in the evening, pay for eight hours. For production, protect important things. The setting `lifecycle { prevent_destroy = true }` makes Terraform refuse to delete a resource.

## How you work with it every day

1. Change the files.
2. `terraform fmt` puts them into order, `terraform validate` finds typing mistakes.
3. `terraform plan`, and **read it**.
4. Pull request. A colleague reads the plan as well.
5. `terraform apply`, later done by the pipeline and not by you.

Is it more work than clicking? For the first topic, yes. For the second environment, it is one minute against an afternoon. And when somebody asks in a year why the topic keeps its messages for three days, the answer is in Git, with a name and a date.

## Terraform or Kubernetes files?

Both describe wishes. A good border: **Terraform for what exists once and lives long** (cluster, network, database, topics, rights), and **Kubernetes files for your programs**, which change ten times a day. You will see that border in practice two lessons from now.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| `apply` without reading the plan | Read it. Always. Look for `-` |
| State in Git | `.gitignore`, and a shared storage |
| Clicking in between | Everything through the files; run `plan` regularly to find drift |
| No version for providers | `~>` and the lock file in Git |

## Exercises

1. Add a third resource: a file `README.txt` with the text "The service runs on port ...". Which reference do you need?
2. You rename `resource "local_file" "settings"` to `"config"`. What will the plan show, and why?
3. You delete the file `terraform.tfstate` and run `plan`. What happens?

<details><summary>Solution to exercise 1</summary>

```hcl
resource "local_file" "readme" {
  filename = "${path.module}/README.txt"
  content  = "The service runs on port ${random_integer.port.result}\n"
}
```

The reference to `random_integer.port.result`. Terraform then knows that the number comes first. It creates both files at the same time, because they do not depend on each other.
</details>

<details><summary>Solution to exercise 2</summary>

One destroyed and one created. For Terraform, the name in the state is the identity: `settings` is gone from the drawing, `config` is new. With a file, this does no harm. With a database, you must say that you only gave it a new name. There is the block `moved` for that, which you will meet in the last lesson of this part.
</details>

<details><summary>Solution to exercise 3</summary>

Terraform has lost its memory and wants to create everything again. In a cloud, the `apply` would then fail with "already exists", or you would have everything twice. So the state is as precious as your source code. Keep it in a storage that has versions.
</details>

```questions
[B] What does infrastructure as code mean?
Servers, networks and services are described in files that are versioned, reviewed and applied automatically, instead of being created by hand.
[B] What is the difference between plan and apply?
plan shows what would change without doing it. apply carries out the changes.
[B] What is a provider?
A plugin through which Terraform talks to a certain system, such as a cloud, Kubernetes or GitHub.
[I] What is the state for?
It maps the names in the files to real resources, so that Terraform knows what it manages and can calculate differences.
[I] What does "forces replacement" mean?
The changed property cannot be modified, so the resource is destroyed and created again. For things with data, that means loss.
[I] What is drift?
A difference between the described and the real state, usually caused by changes made by hand. plan shows it.
[A] How does Terraform decide on the order of its actions?
It builds a graph from the references between resources, creates independent ones in parallel, and destroys in the opposite order. depends_on adds dependencies that are not visible through references.
[A] Why is the state sensitive, and how do you protect it?
It contains all attributes in plain text, including generated passwords. Use a remote storage with encryption, versions, locking and strict access, and keep secrets out of it with ephemeral values or a secret manager.
```

```quiz
[
  {"q": "The plan shows -/+ for your database. What do you do?", "options": ["Apply", "Stop and find out why", "Delete the state"], "answer": 1, "why": "It would be destroyed and created empty."},
  {"q": "You run apply twice without a change. What does the second one do?", "options": ["Everything again", "Nothing", "It deletes everything"], "answer": 1, "why": "Reality already fits the drawing."},
  {"q": "Where does the state belong?", "options": ["Into Git", "Into a shared, protected storage", "On your desktop"], "answer": 1, "why": "It contains secrets and must not be changed by two people at once."}
]
```
