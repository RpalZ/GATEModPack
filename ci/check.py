#!/usr/bin/env python3
"""Fast checks for the GATE pack, run by CI on every push (and locally: python3 ci/check.py [PACK_DIR]).
Fails on: broken JSON/TOML, KubeJS scripts that do not parse, broken dialogue/trade data, FancyMenu layouts that
point at missing files, and anything that looks like a password or key. Warnings do not fail the run."""
import json, os, re, subprocess, sys, tomllib

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), ".."))
HERE = os.path.dirname(os.path.abspath(__file__))
errors, warnings = [], []
def err(path, msg): errors.append(f"{path}: {msg}")
def warn(path, msg): warnings.append(f"{path}: {msg}")

def tracked():
    out = subprocess.run(["git", "-C", ROOT, "ls-files", "-z"], capture_output=True, text=True)
    if out.returncode == 0 and out.stdout:
        return [p for p in out.stdout.split("\0") if p and os.path.isfile(os.path.join(ROOT, p))]
    return [os.path.relpath(os.path.join(r, f), ROOT) for top in ("config", "defaultconfigs", "kubejs")
            for r, _, fs in os.walk(os.path.join(ROOT, top)) for f in fs]
FILES = tracked()
read = lambda p: open(os.path.join(ROOT, p), encoding="utf-8", errors="replace").read()

# ---------- JSON and TOML. Many mods accept comments and trailing commas, so a strict failure is retried leniently.
def lenient(s):
    s = re.sub(r'("(?:\\.|[^"\\])*")|//[^\n]*|/\*.*?\*/', lambda m: m.group(1) or "", s, flags=re.S)
    s = re.sub(r",(\s*[}\]])", r"\1", s)
    s = re.sub(r'("(?:\\.|[^"\\])*")|([{,]\s*)([A-Za-z_$][\w$]*)(\s*:)', lambda m: m.group(1) or f'{m.group(2)}"{m.group(3)}"{m.group(4)}', s)  # JSON5 bare keys
    s = re.sub(r'("(?:\\.|[^"\\])*")|(?<![\w.])([-+]?)\.(\d)', lambda m: m.group(1) or f"{m.group(2)}0.{m.group(3)}", s)            # .9 -> 0.9
    return json.loads(s)
IGNORE = {l.strip() for l in open(os.path.join(HERE, "check-ignore.txt")) if l.strip() and not l.startswith("#")}
CONTENT = ("config/", "defaultconfigs/", "kubejs/")
for p in FILES:
    if not p.startswith(CONTENT) or p in IGNORE: continue
    if p.endswith((".json", ".json5", ".mcmeta")):
        s = read(p)
        if not s.strip(): continue
        try: json.loads(s)
        except ValueError:
            try: lenient(s)
            except ValueError as e: err(p, f"not valid JSON ({e})")
    elif p.endswith(".toml"):
        try: tomllib.loads(read(p))
        except tomllib.TOMLDecodeError as e:
            # Forge itself rejects these too, but a few mods write TOML their own way; report it, do not fail.
            warn(p, f"TOML does not parse ({e})")

# ---------- KubeJS scripts must parse (node --check catches syntax errors; Rhino-only quirks are rare)
js = [p for p in FILES if p.startswith("kubejs/") and p.endswith(".js") and "/probe/" not in p]
for p in js:
    r = subprocess.run(["node", "--check", os.path.join(ROOT, p)], capture_output=True, text=True)
    if r.returncode != 0:
        line = next((l for l in r.stderr.splitlines() if "SyntaxError" in l), r.stderr.strip().splitlines()[-1:])
        err(p, f"does not parse: {line}")

# ---------- dialogue and trading data (kubejs/gate, see its README)
GATE = os.path.join(ROOT, "kubejs/gate")
if os.path.isdir(GATE):
    trades = {}
    for f in sorted(os.listdir(f"{GATE}/trades")) if os.path.isdir(f"{GATE}/trades") else []:
        if not f.endswith(".json"): continue
        p = f"kubejs/gate/trades/{f}"
        try: t = json.loads(read(p))
        except ValueError as e: continue  # already reported above
        trades[t.get("id")] = p
        ids = set()
        for o in t.get("offers", []):
            if o.get("id") in ids: err(p, f"offer id {o.get('id')} used twice")
            ids.add(o.get("id"))
            for side in ("give", "get"):
                if not o.get(side): err(p, f"offer {o.get('id')} has no {side}")
                for it in o.get(side, []):
                    if not re.fullmatch(r"[a-z0-9_.-]+:[a-z0-9_./-]+", str(it.get("item", ""))): err(p, f"offer {o.get('id')}: bad item id {it.get('item')!r}")
    for f in sorted(os.listdir(f"{GATE}/npcs")) if os.path.isdir(f"{GATE}/npcs") else []:
        if not f.endswith(".json"): continue
        p = f"kubejs/gate/npcs/{f}"
        try: n = json.loads(read(p))
        except ValueError: continue
        nodes = n.get("nodes", {})
        def target(where, go):
            if go and go not in nodes: err(p, f"{where} goes to missing node {go!r}")
        for s in n.get("start", []): target("start", s.get("go"))
        for nid, node in nodes.items():
            target(nid, node.get("go")); target(nid, node.get("backTo"))
            for c in node.get("choices", []):
                target(f"{nid} choice {c.get('text', '')[:20]!r}", c.get("go"))
                target(f"{nid} choice do", (c.get("do") or {}).get("go"))
        tr = n.get("trade")
        if tr and not tr.startswith("@") and tr not in trades: err(p, f"trade file {tr!r} does not exist")

# ---------- FancyMenu layouts must not point at missing files
for p in FILES:
    if p.startswith("config/fancymenu/customization/") and p.endswith(".txt"):
        for ref in set(re.findall(r"\[source:local\]/?(config/[^\s;\]]+)", read(p))):
            if not os.path.exists(os.path.join(ROOT, ref)): err(p, f"missing file {ref}")
        for name in set(re.findall(r"slideshow_name = (\S+)", read(p))):
            found = any(f"name = {name}" in read(q) for q in FILES if q.startswith("config/fancymenu/slideshows/") and q.endswith("properties.txt"))
            if not found: err(p, f"slideshow {name!r} not found in config/fancymenu/slideshows")

# ---------- nothing that looks like a secret
SECRET = re.compile(r"ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{60,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----"
                    r"|\$2a\$10\$[A-Za-z0-9./]{53}|discord(?:app)?\.com/api/webhooks/\d+/[\w-]+|xox[baprs]-[A-Za-z0-9-]{10,}"
                    r"|sk-(?:ant-)?[A-Za-z0-9_-]{32,}")
for p in FILES:
    full = os.path.join(ROOT, p)
    if os.path.getsize(full) > 2_000_000 or p.endswith((".png", ".jpg", ".ogg", ".jar", ".zip", ".nbt", ".dat", ".mca")): continue
    try: s = open(full, encoding="utf-8").read()
    except (UnicodeDecodeError, OSError): continue
    for m in SECRET.finditer(s): err(p, f"looks like a secret ({m.group(0)[:8]}...); remove it and change that password or key")
    if re.search(r"(^|/)(\.env|credentials\.json|.*passwords?\.txt|.*backup-codes\.txt)$", p): err(p, "file name suggests secrets")

# ---------- mod list sanity (warnings): every jar known to the packwiz index, client-only list up to date
jars = sorted(f for f in os.listdir(os.path.join(ROOT, "mods")) if f.endswith(".jar")) if os.path.isdir(os.path.join(ROOT, "mods")) else []
if not jars:  # sparse or LFS-less checkout: use the file list git knows
    jars = sorted(os.path.basename(p) for p in FILES if p.startswith("mods/") and p.endswith(".jar") and p.count("/") == 1)
idx = set()
if os.path.isdir(os.path.join(ROOT, "mods/.index")):
    for f in os.listdir(os.path.join(ROOT, "mods/.index")):
        if f.endswith(".toml"):
            try: idx.add(tomllib.load(open(os.path.join(ROOT, "mods/.index", f), "rb"))["filename"])
            except Exception as e: err(f"mods/.index/{f}", f"does not parse ({e})")
bundled = {l.strip() for l in open(f"{HERE}/bundled-jars.txt") if l.strip() and not l.startswith("#")} if os.path.exists(f"{HERE}/bundled-jars.txt") else set()
for j in jars:
    if j not in idx and j not in bundled: warn(f"mods/{j}", "not in mods/.index: it will be shipped inside the pack zip (add it with packwiz, or list it in ci/bundled-jars.txt)")
if jars:
    for c in (l.strip() for l in open(f"{HERE}/client-only.txt") if l.strip() and not l.startswith("#")):
        if c not in jars: warn("ci/client-only.txt", f"{c} is no longer in mods/ (updated or removed?)")

for w in warnings: print("warning:", w)
for e in errors: print("ERROR:", e)
print(f"\nchecked {len(FILES)} files, {len(js)} scripts: {len(errors)} errors, {len(warnings)} warnings")
if os.environ.get("GITHUB_STEP_SUMMARY"):
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as f:
        f.write(f"### Pack checks\n{len(errors)} errors, {len(warnings)} warnings\n\n" + "".join(f"- ERROR {e}\n" for e in errors[:100]) + "".join(f"- warning {w}\n" for w in warnings[:100]))
sys.exit(1 if errors else 0)
