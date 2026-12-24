Every company that writes software uses a tool that remembers each version of each file. Nearly everywhere, this tool is **Git**. You will use it many times a day, and an employer may look at your GitHub page before the interview. This lesson takes you from the first save to a solved conflict.

## The problem it solves

You know these folders: `project`, `project_new`, `project_final`, `project_final2`. Which one works? What is different? And how do three people change the same file on the same day without destroying each other's work?

**An analogy.** In a long computer game, you save before the big monster. If the fight goes wrong, you load the save and lose nothing. So you become brave and try things. Git gives you save points for a whole project. Each one has a date, an author and a sentence that says what was done. And there is something no game has: two players can start from the same save, play separately, and put both results together at the end.

**Git** is the program on your computer. **GitHub** (like GitLab or Azure DevOps) is a website that keeps a copy of the project, so that others can get it. Git works without GitHub.

## Set it up once

Install Git from git-scm.com, open a terminal, and introduce yourself. Your name will stand on every save:

```bash
git config --global user.name "Asha Rao"
git config --global user.email "asha@mail.example"
git config --global init.defaultBranch main
```

All outputs on this page come from a real run with Git 2.43 on Linux. A newer version may word some lines differently.

## The first commit

A project with Git is called a **repository**, or *repo*. `git init` turns a normal folder into one:

```bash
mkdir shop && cd shop
git init
echo "tea = 12" > prices.txt
git status
```

```text
Initialized empty Git repository in /home/asha/shop/.git/
On branch main

No commits yet

Untracked files:
  (use "git add <file>..." to include in what will be committed)
	prices.txt

nothing added to commit but untracked files present (use "git add" to track)
```

`git status` is the most useful command of all. It tells you where you are and what you can do next. Here Git has seen a new file, but it does not follow it yet ("untracked").

Saving takes two steps:

```bash
git add prices.txt
git commit -m "Add the price of tea"
git log --oneline
```

```text
[main (root-commit) a6c3fc9] Add the price of tea
 1 file changed, 1 insertion(+)
 create mode 100644 prices.txt
a6c3fc9 Add the price of tea
```

A save point is called a **commit**. The seven characters at the start of the line are its **id**. It is calculated from the content, so your ids will be different from these.

Why two steps? Because there are three places:

```tree
your folder        what you are editing right now
   |  git add
   v
staging area       what will be in the next commit
   |  git commit
   v
repository         all your save points
```

Think of packing a parcel. You put things into the box (`add`), look once more, and then close it with a label (`commit`). If you changed five files but only two belong together, put only these two into the box. The others go into the next one.

## Look before you save

We change the price of tea and add coffee. `printf` writes the whole file again (`\n` means a new line). You can also use your editor.

```bash
printf "tea = 13\ncoffee = 20\n" > prices.txt
git diff
```

```text
diff --git a/prices.txt b/prices.txt
index da10725..9f75666 100644
--- a/prices.txt
+++ b/prices.txt
@@ -1 +1,2 @@
-tea = 12
+tea = 13
+coffee = 20
```

Lines with `-` are gone and lines with `+` are new. `git diff` shows what you have **not** added yet. After `git add`, use `git diff --staged` to see what will go into the commit. Read it every time. This one minute finds forgotten test prints, half sentences and, above all, passwords.

```bash
git add prices.txt
git commit -m "Raise the tea price and add coffee"
```

```text
[main 3585de0] Raise the tea price and add coffee
 1 file changed, 2 insertions(+), 1 deletion(-)
```

## What must never go in

Some files do not belong into a repository: private environments, build results, large data, and **secrets**. The file `.gitignore` lists what Git should not see:

```bash
echo "API_KEY=not-a-real-key" > .env
printf ".env\n.venv/\n__pycache__/\n*.log\n" > .gitignore
git status --short
```

```text
?? .gitignore
```

`.env` does not appear, so nobody can add it by accident. Do this **before** the first commit of a project, because `.gitignore` has no effect on files that Git already follows.

If a key did get into a commit that you have pushed, deleting the file does not help. The old commit still contains it, and programs search public repositories for keys all the time. **First make the key invalid** at the company that gave it to you, and create a new one. Then clean up.

```bash
git add .gitignore
git commit -m "Ignore secrets and build files"
```

```text
[main f93716d] Ignore secrets and build files
 1 file changed, 4 insertions(+)
 create mode 100644 .gitignore
```

## Branches

You want to add a search, and it will take two days. Meanwhile, the shop must stay correct. So you work on a **branch**.

A branch sounds like a copy of the project. It is something much smaller: **a label that points to a commit**. When you commit, the label of your branch moves to the new commit. The other labels stay where they are. **HEAD** is the sign "you are here".

Try it out. The buttons 1 to 4 give you small tasks:

```visual
git
```

The same in the terminal:

```bash
git switch -c search
echo "search box" > search.txt
git add search.txt
git commit -m "Add a search box"
git switch main
ls
```

```text
Switched to a new branch 'search'
[search d9c560c] Add a search box
 1 file changed, 1 insertion(+)
 create mode 100644 search.txt
Switched to branch 'main'
prices.txt
```

`git switch -c` makes a branch and goes to it. After `git switch main`, the file `search.txt` has disappeared from the folder. It is not lost: it lives on the other branch. Older texts use `git checkout -b` and `git checkout` for the same two things.

Bring the work into `main`:

```bash
git merge search
git log --oneline
```

```text
Updating f93716d..d9c560c
Fast-forward
 search.txt | 1 +
 1 file changed, 1 insertion(+)
 create mode 100644 search.txt
d9c560c Add a search box
f93716d Ignore secrets and build files
3585de0 Raise the tea price and add coffee
a6c3fc9 Add the price of tea
```

*Fast-forward* means that `main` had no new commits of its own. So Git only had to move the label.

## A conflict, and how to solve it

If two people change different places, Git puts both together by itself. If they change **the same line**, Git cannot know who is right. It stops and asks you. This is a **merge conflict**. It is not an error, and nothing is broken. We make one on purpose:

```bash
git switch -c sale
printf "tea = 9\ncoffee = 20\n" > prices.txt
git commit -am "Tea is cheaper this week"
git switch main
printf "tea = 14\ncoffee = 20\n" > prices.txt
git commit -am "Raise the tea price again"
git merge sale
```

```text
Switched to a new branch 'sale'
[sale b6a7755] Tea is cheaper this week
 1 file changed, 1 insertion(+), 1 deletion(-)
Switched to branch 'main'
[main 1da8653] Raise the tea price again
 1 file changed, 1 insertion(+), 1 deletion(-)
Auto-merging prices.txt
CONFLICT (content): Merge conflict in prices.txt
Automatic merge failed; fix conflicts and then commit the result.
```

Now look into the file:

```bash
cat prices.txt
```

```text
<<<<<<< HEAD
tea = 14
=======
tea = 9
>>>>>>> sale
coffee = 20
```

Between `<<<<<<<` and `=======` stands your version, and between `=======` and `>>>>>>>` the other one. Solving means three things:

1. **Decide.** Which price is right? Sometimes it is one of them, sometimes a mixture. If you do not know, ask the person who wrote the other line.
2. **Edit** the file so that it looks as it should, without the three marks.
3. **Add and commit.**

```bash
printf "tea = 9\ncoffee = 20\n" > prices.txt
git add prices.txt
git commit -m "Merge the sale, the low price wins"
git log --oneline --graph
```

```text
[main 978a46d] Merge the sale, the low price wins
*   978a46d Merge the sale, the low price wins
|\  
| * b6a7755 Tea is cheaper this week
* | 1da8653 Raise the tea price again
|/  
* d9c560c Add a search box
* f93716d Ignore secrets and build files
* 3585de0 Raise the tea price and add coffee
* a6c3fc9 Add the price of tea
```

The two lines in the graph show where the work went apart and where it came together. If you want to stop in the middle of a conflict, `git merge --abort` brings you back to the state before.

Conflicts become rare when branches live for one or two days and not for a month.

## GitHub and the pull request

Make an empty repository on github.com and connect it:

```bash
git remote add origin https://github.com/asha/shop.git
git push -q -u origin main
git status
```

```text
On branch main
Your branch is up to date with 'origin/main'.

nothing to commit, working tree clean
```

`origin` is the usual name for the copy on the server. `git push` sends your commits, and `git pull` gets the new commits of the others. A colleague begins with `git clone https://github.com/asha/shop.git`. Before the first push, you have to log in. Your GitHub *password* does not work in the terminal. On Windows, a login window opens by itself. On macOS and Linux, install the GitHub CLI and run `gh auth login` once.

In a team, nobody pushes to `main` directly. The daily way looks like this:

```bash
git switch main
git pull -q
git switch -q -c fix-coffee-price
printf "tea = 9\ncoffee = 22\n" > prices.txt
git commit -q -am "Correct the coffee price"
git push -q -u origin fix-coffee-price
```

```text
Already on 'main'
Your branch is up to date with 'origin/main'.
```

Then you open a **pull request** on GitHub. It says: "Please take my branch into `main`." Colleagues read the changes and write comments, and the automatic tests run. If you push more commits to the branch, they appear in the same pull request. When everybody is happy, somebody presses *Merge*. Then you go back to `main`, pull, and delete the branch.

## How do I undo this?

Everybody searches for this again and again, so keep the table:

| What happened | Command |
| --- | --- |
| I changed a file and want the last saved state back | `git restore prices.txt` (the change is lost) |
| I added a file to the box by mistake | `git restore --staged prices.txt` |
| The last commit has a spelling mistake or a file is missing | `git commit --amend` (only if not pushed) |
| The last commit was too early, I want to keep the changes | `git reset --soft HEAD~1` (only if not pushed) |
| A commit that others already have is wrong | `git revert <id>`: a new commit with the opposite change |
| I must quickly go to another branch, but my work is half done | `git stash`, and later `git stash pop` |
| I think I have lost a commit | `git reflog` lists where HEAD was. Then `git switch -c rescue <id>` |

The rule behind the table: **commits that others already have, you do not change.** You add a new one. For your own commits that you have not pushed, everything is allowed.

Here is the last line of the table in real life. We "lose" a commit and get it back:

```bash
git switch -q main
echo "honey = 90" >> prices.txt
git commit -q -am "Add honey"
git reset -q --hard HEAD~1
git log --oneline -1
git reflog -2
git branch rescue HEAD@{1}
git log --oneline -1 rescue
```

```text
978a46d Merge the sale, the low price wins
978a46d HEAD@{0}: reset: moving to HEAD~1
456ee5e HEAD@{1}: commit: Add honey
456ee5e Add honey
```

A commit is hard to lose: Git normally keeps it for at least 30 days, even if no branch leads to it. A change that you never committed is easy to lose. So commit early and often.

## Merge or rebase?

There are two ways to combine branches that have grown apart. **Merge** makes a commit with two parents and keeps history as it was. **Rebase** takes your commits and makes them again on top of the other branch. The history becomes a straight line, but your commits get new ids. That is why you rebase only branches that nobody else uses. Task 3 in the picture above shows the difference better than words. Your team will have a habit. Follow it.

## Commits that help others

- **One thing per commit.** "Fix the login" and "change the colour" are two.
- **A message that completes the sentence** "If applied, this commit will …": *Add a search box*. The messages "update", "fix" and "asdf" help nobody.
- **Say why** if it is not obvious. The change itself can be seen, the reason cannot.

An employer who looks at your project sees twenty small commits with clear messages, or one commit named "final". Both tell a story about you.

## A real use: Friday, 16:40

After a release, the shop shows wrong prices. The developer does not search for the mistake in a hurry. She looks at `git log --oneline -5`, sees the commit "Read prices from the new table", runs `git revert` with its id, and opens a pull request. The tests are green, and ten minutes later the shop is correct again. On Monday, she looks for the mistake in peace. This only worked because the commit contained *one* change. If it had been 40 files called "work of this week", she could not have taken it back. (The story is made up.)

## Common mistakes

| Mistake | Fix |
| --- | --- |
| `git add .` without looking | `git status` before, `git diff --staged` after |
| `.gitignore` written too late | `git rm --cached .env`, commit, and change the key |
| Working on `main` | `git switch -c name` before the first change. It also works after it |
| `git push --force` on a shared branch | It deletes the work of others. If you must, on your own branch: `--force-with-lease` |
| Large data files or models in Git | Git keeps every version for ever. Use Git LFS, DVC or cloud storage |
| Deleting the folder and cloning again when something is strange | Read `git status`. It nearly always says what to do |

## Exercises

1. You have committed a file `notes.txt` and see that it should not be in the repository, but it should stay on your disk. Which commands do you need?
2. In an empty folder, make a repository with two branches that change the same line, so that a conflict appears. Solve it in favour of both lines.
3. You have made three commits on `main` that should have been on a branch `login`. Nothing is pushed. Move them.

<details><summary>Solution to exercise 1</summary>

```bash
git rm --cached notes.txt
echo "notes.txt" >> .gitignore
git add .gitignore
git commit -m "Stop tracking notes.txt"
ls
```

```text
rm 'notes.txt'
[main 9caac7d] Stop tracking notes.txt
 2 files changed, 1 insertion(+), 1 deletion(-)
 create mode 100644 .gitignore
 delete mode 100644 notes.txt
notes.txt
```

`--cached` removes the file from the repository only. Old commits still contain it.
</details>

<details><summary>Solution to exercise 2</summary>

```bash
mkdir ~/ex2 && cd ~/ex2 && git init -q
echo "colour = red" > a.txt && git add . && git commit -q -m "Start"
git switch -q -c blue
echo "colour = blue" > a.txt && git commit -q -am "Blue"
git switch -q main
echo "colour = green" > a.txt && git commit -q -am "Green"
git merge blue || true
printf "colour = green\naccent = blue\n" > a.txt
git commit -q -am "Merge blue as the accent colour"
git status --short
cat a.txt
```

```text
Auto-merging a.txt
CONFLICT (content): Merge conflict in a.txt
Automatic merge failed; fix conflicts and then commit the result.
colour = green
accent = blue
```

`git status --short` prints nothing: everything is saved.
</details>

<details><summary>Solution to exercise 3</summary>

A branch is only a label. So put a new label where you are, and move the old one back:

```bash
git branch login
git reset -q --hard HEAD~3
git log --oneline
git log --oneline login
```

```text
1a53929 Commit 0
b331e96 Commit 3
7428f89 Commit 2
b3218e0 Commit 1
1a53929 Commit 0
```

Try the same in the picture: `git commit` three times, `git branch login`, `git reset --hard HEAD~3`.
</details>

```questions
[B] What is the difference between Git and GitHub?
Git is the program that records versions on your computer. GitHub is a website that stores repositories and adds pull requests, reviews and automatic checks. Git also works alone or with another server.
[B] What is the staging area?
The place between your folder and the repository. `git add` puts changes there, and `git commit` saves exactly what is there. So you can build one clean commit even if you changed many files.
[B] What is a branch?
A small, movable label that points to a commit. A new commit moves the label forward. Making a branch copies no files, so it takes no time and no space.
[B] What is the difference between git fetch and git pull?
`fetch` gets the new commits from the server but does not touch your branch. `pull` is a `fetch` followed by a merge or a rebase into your branch.
[I] What is a merge conflict and how do you solve it?
Two branches changed the same lines, and Git cannot decide. You open the file, choose or combine the versions, remove the marks, run the tests, then `git add` and `git commit`. If you are unsure, talk to the author of the other change.
[I] What is the difference between merge and rebase?
Merge joins two histories with a commit that has two parents, and changes nothing that exists. Rebase makes your commits again on top of the other branch, with new ids, so the history is straight. Do not rebase commits that other people already use.
[I] What is the difference between git revert and git reset?
`revert` adds a new commit that undoes an old one, so it is safe on shared branches. `reset` moves the branch label to another commit and so rewrites history. Use it for commits that you have not pushed.
[I] You pushed an API key by accident. What do you do?
Make the key invalid at the provider at once and create a new one. Then remove it from the code, add the file to `.gitignore`, check the logs for misuse, and if needed clean the history. Deleting the file in a new commit is not enough, because the old commit still contains it.
[A] A bug appeared some time during the last 200 commits. How do you find the commit?
`git bisect start`, mark the current commit as `bad` and an old one as `good`. Git jumps to the middle, you test and answer, and each answer halves the rest, so about eight tests are enough. With a test script, `git bisect run ./test.sh` does it alone. Small commits make the result useful.
[A] How does Git store data, and why are branches so cheap?
Git stores snapshots, not differences: files (blobs), folders (trees) and commits, each named by the hash of its content. Equal files are stored once. A commit points to a tree and to its parents. A branch is a file with the id of one commit, so making one means writing 41 bytes. Later, Git packs similar objects together to save space.
[A] A colleague did a force push and your commits are gone from main. How do you get them back?
Your own clone still has them. `git reflog` or `git log` in your repository shows the id. Make a branch there and push it, or merge it into the new `main`. To avoid it next time, protect `main` on the server, so that force pushes are refused.
```

```quiz
[
  {"q": "You edited a file. git commit -m \"x\" says that there is nothing to commit. Why?", "options": ["The file is too small", "You did not git add it", "You are on the wrong branch"], "answer": 1, "why": "Only what is in the staging area goes into a commit."},
  {"q": "A wrong commit is already on the shared main branch. What is the safe way to undo it?", "options": ["git reset --hard and git push --force", "git revert", "Delete the repository and make a new one"], "answer": 1, "why": "It adds a new commit and changes nothing that others already have."},
  {"q": "What happens in the folder when you create a branch?", "options": ["All files are copied", "Nothing. A new label points to the current commit", "main is locked"], "answer": 1, "why": "That is why branches cost nothing, and why you can make many of them."}
]
```
