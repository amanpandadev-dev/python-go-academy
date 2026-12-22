"""Tries to break the database rules through the public API, the way an attacker would.

Needs a LOCAL Supabase stack (never point it at your live project):
    API=http://localhost:54321 ANON=<anon key> SECRET=<jwt secret> SERVICE=<service key> python attack_test.py
"""
import base64, hashlib, hmac, json, os, time, urllib.error, urllib.request, uuid
from concurrent.futures import ThreadPoolExecutor

API, ANON, SECRET, SERVICE = (os.environ[k] for k in ("API", "ANON", "SECRET", "SERVICE"))
b64 = lambda raw: base64.urlsafe_b64encode(raw).rstrip(b"=")

def token(sub, role="authenticated", secret=SECRET, alg="HS256", exp=3600):
    head = b64(json.dumps({"alg": alg, "typ": "JWT"}).encode())
    body = b64(json.dumps({"sub": sub, "role": role, "aud": "authenticated", "exp": int(time.time()) + exp}).encode())
    sig = b"" if alg == "none" else b64(hmac.new(secret.encode(), head + b"." + body, hashlib.sha256).digest())
    return b".".join([head, body, sig]).decode()

def call(method, path, body=None, tok=None, prefer="return=representation"):
    req = urllib.request.Request(API + path, None if body is None else json.dumps(body).encode(), method=method)
    for k, v in {"apikey": ANON, "Authorization": "Bearer " + (tok or ANON), "Content-Type": "application/json", "Prefer": prefer}.items():
        req.add_header(k, v)
    try:
        with urllib.request.urlopen(req) as r:
            raw = r.read(); return r.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        raw = e.read()
        try: return e.code, json.loads(raw)
        except ValueError: return e.code, raw.decode()

passed = failed = 0
def check(name, ok, got=None):
    global passed, failed
    passed, failed = passed + bool(ok), failed + (not ok)
    print(("ok    " if ok else "FAIL  ") + name + ("" if ok else f"   got: {got}"))

def new_user():
    code, u = call("POST", "/auth/v1/admin/users", {"email": f"{uuid.uuid4().hex}@example.com", "email_confirm": True}, SERVICE)
    assert code == 200, u
    return u["id"]

a, b = new_user(), new_user()
A, B = token(a), token(b)
R = "/rest/v1/"
row = {"kind": "lesson", "track": "python", "item_id": "variables"}
q = {"question_id": "00ff00ff", "rating": "good", "marked": True}

print("-- normal use")
r = call("POST", R + "progress", row, A);                       check("save progress", r[0] == 201 and r[1][0]["user_id"] == a, r)
r = call("POST", R + "progress?on_conflict=user_id,kind,track,item_id", row, A, "resolution=ignore-duplicates"); check("saving it twice is harmless", r[0] in (200, 201), r)
r = call("POST", R + "question_state?on_conflict=user_id,question_id", q, A, "resolution=merge-duplicates"); check("rate a question", r[0] in (200, 201), r)
r = call("POST", R + "question_state?on_conflict=user_id,question_id", {**q, "rating": "miss"}, A, "resolution=merge-duplicates,return=representation"); check("change the rating", r[1][0]["rating"] == "miss", r)
r = call("POST", R + "rpc/save_queue", {"items": [{"kind": "lesson", "track": "go", "id": "maps"}, {"kind": "problem", "track": "python", "id": "two-sum"}]}, A); check("save a queue", r == (200, 2), r)
r = call("POST", R + "rpc/save_queue", {"items": [{"kind": "problem", "track": "python", "id": "two-sum"}, {"kind": "lesson", "track": "go", "id": "maps"}]}, A); check("reorder the queue", r == (200, 2), r)
r = call("GET", R + "queue_items?select=item_id&order=position", tok=A); check("queue keeps the new order", [x["item_id"] for x in r[1]] == ["two-sum", "maps"], r)

print("-- another student")
for t in ("progress", "question_state", "queue_items"):
    r = call("GET", R + t, tok=B);                              check(f"cannot read {t}", r == (200, []), r)
    r = call("GET", R + f"{t}?user_id=eq.{a}", tok=B);          check(f"cannot read {t} by user id", r == (200, []), r)
    r = call("DELETE", R + f"{t}?user_id=eq.{a}", tok=B);       check(f"cannot delete {t}", r[0] in (200, 204) and not r[1], r)
r = call("PATCH", R + f"question_state?user_id=eq.{a}", {"rating": "good"}, B); check("cannot change ratings", not r[1] or r[0] >= 400, r)
r = call("POST", R + "progress", {**row, "user_id": a, "item_id": "forged"}, B); check("cannot write a row as someone else", r[0] in (401, 403), r)
r = call("PATCH", R + "progress?item_id=eq.variables", {"user_id": b}, A); check("cannot give a row to someone else", r[0] in (401, 403), r)
r = call("POST", R + "rpc/save_queue", {"items": []}, B)
r = call("GET", R + "queue_items", tok=A);                      check("saving a queue leaves other queues alone", len(r[1]) == 2, r)
r = call("GET", R + "progress", tok=A);                         check("the owner's rows are all still there", len(r[1]) == 1, r)

print("-- not signed in, or a bad login token")
for t in ("progress", "question_state", "queue_items"):
    r = call("GET", R + t);                                     check(f"visitor cannot read {t}", r[0] in (401, 403), r)
r = call("POST", R + "progress", row);                          check("visitor cannot write", r[0] in (401, 403), r)
for f in ("save_queue", "delete_my_account"):
    r = call("POST", R + "rpc/" + f, {"items": []} if f == "save_queue" else {}); check(f"visitor cannot call {f}", r[0] in (401, 403, 404), r)
for name, bad in {"signed with another secret": token(a, secret="x" * 40), "no signature": token(a, alg="none"),
                  "expired": token(a, exp=-3600), "made-up role": token(a, role="postgres")}.items():
    r = call("GET", R + "progress", tok=bad);                   check(f"token rejected: {name}", r[0] in (401, 403), r)
h, p, s = A.split("."); claims = json.loads(base64.urlsafe_b64decode(p + "=="))
r = call("GET", R + "progress", tok=".".join([h, b64(json.dumps({**claims, "sub": b}).encode()).decode(), s])); check("token rejected: user id edited", r[0] == 401, r)

print("-- bad values")
for name, change in {"unknown kind": {"kind": "admin"}, "unknown track": {"track": "rust"}, "empty id": {"item_id": ""}, "html in id": {"item_id": "<img src=x onerror=alert(1)>"},
                     "sql in id": {"item_id": "x'; drop table progress;--"}, "id too long": {"item_id": "a" * 65}, "newline in id": {"item_id": "abc\n"},
                     "path in id": {"item_id": "../secrets"}, "null id": {"item_id": None}}.items():
    r = call("POST", R + "progress", {**row, **change}, A);     check(f"rejected: {name}", r[0] == 400, r)
r = call("POST", R + "progress", {**row, "item_id": "other", "done_at": "1999-01-01"}, A); check("cannot fake the date", r[0] in (401, 403), r)
for name, change in {"bad rating": {"rating": "perfect"}, "bad question id": {"question_id": "zzzzzzzz"}}.items():
    r = call("POST", R + "question_state", {**q, "question_id": "11111111", **change}, A); check(f"rejected: {name}", r[0] == 400, r)
ok = {"kind": "lesson", "track": "go", "id": "maps"}
for name, items in {"not a list": {"a": 1}, "null": None, "over 200 items": [{**ok, "id": f"i{n}"} for n in range(201)], "a bad item": [ok, {**ok, "id": "<b>"}],
                    "missing fields": [{}], "plain text item": ["maps"], "same item twice": [ok, ok]}.items():
    r = call("POST", R + "rpc/save_queue", {"items": items}, A); check(f"queue rejected: {name}", r[0] in (400, 409), r)
r = call("GET", R + "queue_items", tok=A);                      check("a rejected queue leaves the old one in place", len(r[1]) == 2, r)

print("-- filling the database")
c = new_user(); C = token(c)
for n in range(0, 1900, 950): call("POST", R + "progress", [{**row, "item_id": f"i{n + k}"} for k in range(950)], C, "return=minimal")
with ThreadPoolExecutor(12) as pool: list(pool.map(lambda n: call("POST", R + "progress", {**row, "item_id": f"p{n}"}, C), range(160)))
r = call("GET", R + "progress?select=item_id&limit=5000", tok=C); check("parallel writes stop at 2,000 rows", len(r[1]) == 2000, len(r[1]))

print("-- internal functions, other schemas, deleting an account")
for f in ("limit_rows", "touch"): r = call("POST", R + "rpc/" + f, {}, A); check(f"cannot call {f}", r[0] >= 400, r)
r = call("GET", R + "users", tok=A);                            check("cannot see the login table", r[0] >= 400, r)
r = call("GET", "/auth/v1/admin/users", tok=A);                 check("a student is not an admin", r[0] in (401, 403), r)
r = call("POST", R + "rpc/delete_my_account", {"id": b}, A);    check("cannot name another account to delete", r[0] == 404, r)
r = call("POST", R + "rpc/delete_my_account", {}, A);           check("delete my account", r[0] in (200, 204), r)
r = call("GET", f"/auth/v1/admin/users/{a}", tok=SERVICE);      check("the login is gone", r[0] == 404, r)
r = call("GET", f"/auth/v1/admin/users/{b}", tok=SERVICE);      check("the other login is still there", r[0] == 200, r)
r = call("GET", R + "progress", tok=A);                         check("the rows are gone", r == (200, []), r)
r = call("POST", R + "progress", row, A);                       check("a leftover token cannot write for a deleted account", r[0] >= 400, r)

print(f"\n{passed} passed, {failed} failed"); raise SystemExit(bool(failed))
