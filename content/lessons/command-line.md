Until now you ran programs in the browser. At work, you start programs, tests, servers and containers by typing short commands. Many of the later lessons begin with "open a terminal". This lesson makes sure that this sentence never stops you.

## The problem it solves

A window with buttons can do what its maker thought of. Nobody made a button for "find all errors of this morning in 40 files and count them". And a server in the cloud usually has no window at all. There is only a line where you can type.

**An analogy.** With a menu card with pictures, you point at a dish. This works in any country, but you only get what is in the pictures. If you speak the language, you can say "the soup, but without onions, and two of them to take away". The command line is the language. It takes some days to learn the first thirty words, and then you can ask for things that have no picture.

The program that reads your commands is called a **shell**. The most common ones are `bash` and `zsh`, and what you learn here works in both. The window in which it runs is the **terminal**.

## Open a terminal

- **Windows:** install *Git for Windows* from git-scm.com and open **Git Bash** from the start menu. You need Git in the next lesson anyway, and Git Bash understands the same commands as a server.
- **macOS:** press Command + Space, type `terminal`, press Enter.
- **Linux:** press Ctrl + Alt + T, or search for "Terminal".

You see a line that ends with `$` or `%`. This is the **prompt**: the shell is waiting. In books and on the internet, a `$` at the start of a line only means "type this in a terminal". You do not type the `$`.

All outputs on this page come from a real run in bash on Linux. Names, dates and sizes will be different on your computer.

## Where am I?

A shell is always *in* one folder. Three commands are enough to find your way:

```bash
pwd
mkdir shop
cd shop
pwd
```

```text
/home/asha
/home/asha/shop
```

- **`pwd`** (*print working directory*) shows the folder in which you are.
- **`mkdir`** (*make directory*) makes a new folder.
- **`cd`** (*change directory*) goes into a folder.

`mkdir` and `cd` printed nothing. In the shell, **silence means success**. You get a message only when something went wrong.

Now let us make some files and look at them:

```bash
mkdir data tests
echo "print('hello')" > main.py
echo "tea,12" > data/prices.csv
ls
ls -l data
```

```text
data
main.py
tests
total 4
-rw-r--r-- 1 asha asha 7 Dec 24 06:35 prices.csv
```

`echo` prints a text, and `>` sends this text into a file instead of the screen. `ls` (*list*) shows what is in a folder. With `-l` you get the long form: who may read the file, its owner, its size in bytes and its date.

## Paths

The address of a file is called a **path**. This is the most important idea of the lesson, because "file not found" nearly always means "you are in another folder than you think".

```tree
/home/asha/
  shop/              you are here
    main.py          main.py   or   ./main.py
    data/
      prices.csv     data/prices.csv
    tests/
  notes.txt          ../notes.txt   or   ~/notes.txt
```

- An **absolute path** starts with `/` and works from everywhere: `/home/asha/shop/main.py`.
- A **relative path** starts where you are: `data/prices.csv`.
- `.` is this folder, `..` is the folder above, and `~` is your home folder.

```bash
echo "buy milk" > ../notes.txt
cat ../notes.txt
cat ~/notes.txt
cd data
cat prices.csv
cat main.py
```

```text
buy milk
buy milk
tea,12
cat: main.py: No such file or directory
```

The last command failed because we moved into `data`, and `main.py` is one folder higher. `cat ../main.py` would work. When a program cannot find a file, type `pwd` and `ls` first. This solves most cases.

On Windows, paths look like `C:\Users\Asha\shop`. In Git Bash, you write the same folder as `/c/Users/Asha/shop`.

## How a command is built

```bash
cd ~/shop
ls -l -a data
```

```text
total 12
drwxr-xr-x 2 asha asha 4096 Dec 24 06:35 .
drwxr-xr-x 4 asha asha 4096 Dec 24 06:35 ..
-rw-r--r-- 1 asha asha    7 Dec 24 06:35 prices.csv
```

A command has three kinds of parts:

| Part | Here | Meaning |
| --- | --- | --- |
| **Command** | `ls` | Which program |
| **Options** | `-l -a` | How. One dash and a letter, or two dashes and a word (`--all`) |
| **Arguments** | `data` | With what |

The spaces separate the parts. So a file called `my notes.txt` needs quotes: `cat "my notes.txt"`. You save yourself trouble if you never use spaces in file names.

`-a` shows also the *hidden* files, whose names begin with a dot, such as `.env` or `.gitignore`. Nobody knows all options by heart. `ls --help` lists them, and on macOS and Linux `man ls` opens the manual (press `q` to leave it).

## Copy, move, delete

```bash
cp main.py old.py
mv old.py tests/first.py
ls tests
rm tests/first.py
ls tests
```

```text
first.py
```

`cp` copies. `mv` moves, and it is also the way to rename. `rm` deletes, and here you must be careful: **there is no recycle bin.** What `rm` deletes is gone at once.

Two habits protect you. Before `rm *.csv`, type `ls *.csv` and look at what the star really means. And use `rm -r folder` (delete with everything inside) only with a name that you can see in front of you, never with a path that a program has put together.

## Four keys that save hours

- **Tab** completes names. Type `cd da` and press Tab. It also proves that the name exists.
- **Arrow up** brings back the last command. **Ctrl + R** searches in old commands.
- **Ctrl + C** stops a program that is running. This is how you stop a server.
- **Ctrl + D** or `exit` closes the shell.

## Small commands, joined together

Now comes the part that no window can do. Let us create a small log file of a shop service. Copy the whole block:

```bash
cat > app.log << 'EOF'
09:00:01 INFO  /orders  200
09:00:02 ERROR /pay     500
09:00:02 INFO  /orders  200
09:00:05 ERROR /pay     500
09:00:07 INFO  /health  200
09:00:09 ERROR /search  504
09:00:11 INFO  /pay     200
09:00:12 ERROR /pay     500
EOF
wc -l app.log
grep ERROR app.log
```

```text
8 app.log
09:00:02 ERROR /pay     500
09:00:05 ERROR /pay     500
09:00:09 ERROR /search  504
09:00:12 ERROR /pay     500
```

`wc -l` counts lines, and `grep` shows only the lines that contain a text. Eight lines you could read yourself. With eight million, you need the next step.

The sign `|` is a **pipe**. It sends the output of one command into the next one, like water:

```bash
grep ERROR app.log | awk '{print $3}' | sort | uniq -c | sort -rn
```

```text
      3 /pay
      1 /search
```

Read it from left to right, one command at a time:

1. `grep ERROR app.log` keeps the lines with errors.
2. `awk '{print $3}'` keeps only the third word of each line, which is the address.
3. `sort` puts equal lines next to each other.
4. `uniq -c` joins equal neighbours and counts them. It only compares neighbours, so it needs the `sort` before it.
5. `sort -rn` sorts by number (`n`), the largest first (`r`).

Now you know that the payment is the problem. Nobody wrote a program "count errors by address". You put it together from five small ones in one line. If you do not understand such a line, run only the first part, then the first two, and so on.

Where the output goes, you decide:

| Sign | What it does |
| --- | --- |
| `>` | Into a file. **An old file is replaced** |
| `>>` | At the end of a file |
| `2>` | Only the error messages into a file |
| `\|` | Into the next command |

## Did it work? Exit codes

Every program leaves a number when it ends: **0 means success**, everything else means failure. You see it in `$?`:

```bash
grep -q ERROR app.log
echo "found: $?"
grep -q PANIC app.log
echo "not found: $?"
ls data && echo "the folder exists"
ls dta 2> /dev/null || echo "no such folder"
```

```text
found: 0
not found: 1
prices.csv
the folder exists
no such folder
```

`&&` runs the second command only if the first one worked. `||` runs it only if the first one failed. This looks like a detail, but all automatic checks stand on it: a test run ends with 0 or not, and this number decides if a release goes out.

## Environment variables and PATH

The shell can hold values and hand them to every program that you start:

```bash
export SHOP_MODE=test
python3 -c "import os; print('mode is', os.environ['SHOP_MODE'])"
echo "$HOME"
```

```text
mode is test
/home/asha
```

These are **environment variables**. Services read their settings from them, such as the address of the database. Passwords and API keys come this way too, because then they do not stand in the code. A variable lives until you close the terminal.

One of them is special. **`PATH`** is the list of folders in which the shell looks for programs:

```bash
which python3
pythn main.py
```

```text
/usr/local/bin/python3
bash: pythn: command not found
```

"Command not found" has two possible reasons: a typing mistake, or the program is in a folder that is not in `PATH`. After you install something, close the terminal and open a new one, because `PATH` is read at the start.

::: python
## Your own Python project

Each project needs its own libraries in its own versions. A **virtual environment** is a folder with a private copy of Python for one project:

```bash
python3 -m venv .venv
source .venv/bin/activate
which python
python main.py
deactivate
```

```text
/home/asha/shop/.venv/bin/python
hello
```

After `activate`, `python` and `pip install` use the private copy, and the prompt shows `(.venv)`. In Git Bash on Windows the line is `source .venv/Scripts/activate`, and you may have to write `python` instead of `python3`. Do this once per project, and activate it each time you open a terminal for this project. If a library "is not installed" although you installed it, the environment is not active.
:::

::: go
## Your first Go project on your own computer

Install Go from go.dev, open a **new** terminal, and check it with `go version`. Then:

```bash
mkdir ~/hello && cd ~/hello
go mod init example.com/hello
cat > main.go << 'EOF'
package main

import "fmt"

func main() { fmt.Println("hello from my own computer") }
EOF
go run .
go build -o hello .
./hello
```

```text
go: creating new go.mod: module example.com/hello
hello from my own computer
hello from my own computer
```

`go run .` compiles and starts the program in this folder (the dot). `go build` leaves a finished program, which you start with its path. Why `./hello` and not just `hello`? Because the current folder is not in `PATH`. This is on purpose: otherwise a file named `ls` in a downloaded folder could run instead of the real `ls`.
:::

## A script: commands in a file

If you type the same three commands every morning, put them into a file:

```bash
cd ~/shop
cat > report.sh << 'EOF'
#!/usr/bin/env bash
set -euo pipefail
file="$1"
echo "Errors in $file: $(grep -c ERROR "$file")"
grep ERROR "$file" | awk '{print $3}' | sort | uniq -c | sort -rn | head -3
EOF
chmod +x report.sh
./report.sh app.log
```

```text
Errors in app.log: 4
      3 /pay
      1 /search
```

- The first line says which program reads the file.
- `set -euo pipefail` stops the script at the first mistake. Without it, a script happily goes on after an error, and this is how data gets deleted.
- `$1` is the first argument, here `app.log`. The quotes protect names with spaces.
- `$( … )` runs a command and puts its output into the text.
- `chmod +x` gives the file the right to be started.

If a script grows beyond thirty lines or needs lists, write it in a real programming language.

## A program that does not end

Sooner or later you see the message *address already in use*. It means that an old server is still running on this port. We start one on purpose, find it and stop it:

```bash
python3 -m http.server 8123 > server.log 2>&1 &
sleep 1
curl -s -o /dev/null -w "answer: %{http_code}\n" http://localhost:8123/
kill $!
```

```text
answer: 200
```

The `&` at the end starts the program in the background, so that you can go on typing. `curl` calls a web address, and `-w` prints the status code. `kill` asks a program to end, and `$!` is the number of the last program in the background. If you do not know the number, ask who uses the port:

```bash
# env: docs
lsof -i :8123                      # macOS and Linux: shows the number (PID)
netstat -ano | findstr 8123        # Windows: the last column is the number
```

## If you work in PowerShell

Windows also has PowerShell. `cd`, `ls`, `pwd`, `cat`, `cp`, `mv` and `rm` work there too, but other things have other names:

| Here (bash) | PowerShell |
| --- | --- |
| `grep ERROR app.log` | `Select-String ERROR app.log` |
| `export SHOP_MODE=test` | `$env:SHOP_MODE = "test"` |
| `source .venv/bin/activate` | `.venv\Scripts\Activate.ps1` |
| `echo $?` (a number) | `$LASTEXITCODE` |

This table was written from the documentation and was not tested. Servers, containers and CI machines normally run Linux, so learn bash first.

## A real use: nine o'clock, the shop is slow

A message arrives: "Payments fail for some people." You connect to the server with `ssh asha@server`. From then on, your terminal is a terminal *there*, and the same commands work. You go to the log folder with `cd`, look at the last lines with `tail -n 50 app.log`, and watch new lines with `tail -f app.log`. The line with the four pipes shows that all errors come from `/pay` and began at 08:52. `ls -lt` shows the newest files first, and one settings file was changed at 08:51. You have found the reason in five minutes, without installing anything. (The story is made up. The commands are the ones you would use.)

## Common mistakes

| Mistake | Fix |
| --- | --- |
| "No such file or directory" | `pwd` and `ls`. You are in another folder |
| "Permission denied" when you start a script | `chmod +x script.sh` |
| Putting `sudo` in front when something fails | Read the message first. `sudo` means administrator, and it can break your system |
| Copying a command from a web page without reading it | Look up each part. Never run a command that you could not explain |
| `>` where you meant `>>` | The old content is lost. Look twice |
| Spaces around `=` in `NAME = value` | In bash, write `NAME=value` |

## Exercises

1. You are in `/home/asha/shop/tests`. Write the relative path to `/home/asha/shop/data/prices.csv`, and one command that shows this file.
2. Write one line that prints how many **different** addresses had an error in `app.log`.
3. Write a script `backup.sh` that copies a file and puts the date into the name: `app.log` becomes `app.log.2026-12-24`. If no file name is given, it prints a message and ends with exit code 1. (`date +%F` prints the date.)

<details><summary>Solution to exercise 1</summary>

The path is `../data/prices.csv`: one folder up, then into `data`.

```bash
cd ~/shop/tests
cat ../data/prices.csv
```

```text
tea,12
```
</details>

<details><summary>Solution to exercise 2</summary>

```bash
cd ~/shop
grep ERROR app.log | awk '{print $3}' | sort -u | wc -l
```

```text
2
```

`sort -u` sorts and keeps every line only once. `sort | uniq | wc -l` is also correct.
</details>

<details><summary>Solution to exercise 3</summary>

```bash
cat > backup.sh << 'EOF'
#!/usr/bin/env bash
set -euo pipefail
if [ $# -eq 0 ]; then
  echo "usage: ./backup.sh FILE" >&2
  exit 1
fi
cp "$1" "$1.$(date +%F)"
EOF
chmod +x backup.sh
./backup.sh || echo "exit code $?"
./backup.sh app.log
ls app.log*
```

```text
usage: ./backup.sh FILE
exit code 1
app.log
app.log.2026-12-24
```

`$#` is the number of arguments. `>&2` sends the message to the error output, so that it does not mix with real results in a pipe.
</details>

```questions
[B] What is the difference between a terminal and a shell?
The terminal is the window that shows text and takes your typing. The shell, such as bash or zsh, is the program inside it that reads your commands and starts other programs.
[B] What is the difference between an absolute and a relative path?
An absolute path starts at the root, with `/`, and means the same file from everywhere. A relative path starts at the current folder, so its meaning changes when you change the folder.
[B] What does a pipe do?
`a | b` sends the normal output of `a` into the input of `b`. Both run at the same time, so it also works for very large data that would not fit into memory. Error messages do not go through the pipe unless you add `2>&1`.
[B] What is an exit code?
A number that a program leaves when it ends. 0 means success, everything else means failure. Scripts, `&&` and CI systems use it to decide whether to go on.
[I] A program says "command not found", but you have just installed it. What do you check?
Whether its folder is in `PATH` (`echo $PATH`), whether the terminal was opened before the installation, and whether the program belongs to a virtual environment that is not active. `which name` shows where the shell finds it.
[I] What does set -euo pipefail do in a script?
`-e` stops at the first command that fails, `-u` treats an unknown variable as an error, and `pipefail` makes a pipe fail if any part of it fails, not only the last one. Without it, a script can go on after a mistake.
[I] How do you find out what is using port 8000?
On Linux and macOS with `lsof -i :8000`, on Linux also with `ss -ltnp`. Then end the program with `kill PID`. `kill` first asks politely (SIGTERM). `kill -9` gives the program no chance to clean up, so it is the last choice.
[I] Why do services read settings from environment variables?
The same package can then run in test and in production with different settings, and secrets do not stand in the code. The risk is that variables can appear in logs and error reports, so larger systems get secrets from a secret store.
[A] A log file has 40 GB. How do you find the ten addresses with the most errors, without filling the memory?
A pipe works line by line: `grep ERROR app.log | awk '{print $3}' | sort | uniq -c | sort -rn | head`. `sort` uses temporary files on the disk when the data is large. With few different addresses it is faster to count in awk: `awk '/ERROR/ {n[$3]++} END {for (a in n) print n[a], a}'`, which holds only one number per address.
[A] Why is rm -rf "$DIR/" dangerous in a script?
If `DIR` is empty or was never set, the command becomes `rm -rf /`. Use `set -u`, check the value first (`"${DIR:?not set}"` stops the script), and delete only inside a folder that the script has created itself.
```

```quiz
[
  {"q": "You are in /home/asha/shop/data. Which path leads to /home/asha/shop/main.py?", "options": ["main.py", "../main.py", "/main.py"], "answer": 1, "why": "Two dots mean the folder above."},
  {"q": "mkdir reports prints nothing. What does it mean?", "options": ["It worked", "It failed", "The folder existed already"], "answer": 0, "why": "Silence means success. If the folder existed, you would see a message."},
  {"q": "Which sign adds a line to the end of a file without deleting the rest?", "options": [">", ">>", "|"], "answer": 1, "why": "One arrow replaces the file, two arrows add to it."}
]
```
