"""Switch accounts on: write the Supabase address and public key into the site.

    python3 tools/configure.py https://abcdefgh.supabase.co sb_publishable_...
    python3 tools/configure.py --off

It refuses secret keys, because everything in this repository can be read by anyone.
"""
import base64
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent


def check_key(key):
    if key.startswith("sb_publishable_") and re.fullmatch(r"[\w-]{20,200}", key):
        return
    if re.fullmatch(r"eyJ[\w-]+\.[\w-]+\.[\w-]+", key):                       # the older style of key says its role inside
        try:
            part = key.split(".")[1]
            role = json.loads(base64.urlsafe_b64decode(part + "=" * (-len(part) % 4))).get("role")
        except ValueError:
            role = None
        if role == "anon":
            return
        sys.exit(f"Stopped: this key has the role {role!r}. Use the publishable (or anon) key. Never put this one in the site.")
    if key.startswith("sb_secret_"):
        sys.exit("Stopped: this is a secret key. It gives full access to the database. Use the publishable key.")
    sys.exit("Stopped: this does not look like a Supabase publishable or anon key.")


def main(args):
    if args == ["--off"]:
        url = key = ""
    elif len(args) == 2:
        url, key = args[0].strip().rstrip("/"), args[1].strip()
        if not re.fullmatch(r"https://[a-z0-9]+\.supabase\.co", url) and not re.fullmatch(r"http://localhost:\d+", url):
            sys.exit("Stopped: the address should look like https://abcdefgh.supabase.co")
        check_key(key)
    else:
        sys.exit(__doc__)
    config = ROOT / "assets/config.js"
    text = re.sub(r"window\.PGA_CONFIG = .*", lambda m: f"window.PGA_CONFIG = {{ url: {json.dumps(url)}, key: {json.dumps(key)} }};", config.read_text())
    page = ROOT / "index.html"
    html, n = re.subn(r"connect-src [^;\"]*", ("connect-src 'self' https://play.golang.org " + url).strip(), page.read_text())
    if n != 1:
        sys.exit("Stopped: the Content-Security-Policy line in index.html was not found.")
    config.write_text(text)
    page.write_text(html)
    print("Accounts are on. Commit assets/config.js and index.html." if url else "Accounts are off.")


if __name__ == "__main__":
    main(sys.argv[1:])
