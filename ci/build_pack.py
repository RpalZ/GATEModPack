#!/usr/bin/env python3
"""Build the GATE release files from the repository.
usage: ci/build_pack.py VERSION OUT_DIR [PACK_DIR]
Writes OUT_DIR/GATEBeta<VERSION>.zip (CurseForge modpack: manifest.json + overrides) and
OUT_DIR/GATEServer<VERSION>.zip (dedicated server: Forge installer, start scripts, and mods.txt, the download list of
every server mod; start.sh/start.bat download them on the first start. CurseForge's upload API refuses files over
about 500 MB, so the jars are not inside; a jar with no download source is shipped in mods/).
Mods come from mods/.index (packwiz files, made by Prism); Modrinth-only ones use the CurseForge ids in ci/cf-ids/.
A jar with no CurseForge id, or whose hash differs from its index file, is shipped inside the zip.
Pack content (config, defaultconfigs, kubejs, resourcepacks, shaderpacks, tacz) is what git tracks, minus ci/packignore."""
import hashlib, html, json, os, subprocess, sys, tomllib, urllib.parse, urllib.request, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ver, out = sys.argv[1].removeprefix("v"), os.path.abspath(sys.argv[2])
ROOT = os.path.abspath(sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, ".."))
P = json.load(open(f"{HERE}/pack.json"))
os.makedirs(out, exist_ok=True)
lines = lambda f: [l.strip() for l in open(f) if l.strip() and not l.startswith("#")]
ign = lines(f"{HERE}/packignore") + ["kubejs/tests", "kubejs/probe", "config/defaultoptions/servers.dat"]  # servers.dat: Raya's own old servers
ignored = lambda p: any(p == g or p.startswith(g + "/") for g in ign)
load = lambda p: tomllib.load(open(p, "rb"))

# ---------- mods
cf = {t["filename"]: t for t in (load(f"{HERE}/cf-ids/{f}") for f in os.listdir(f"{HERE}/cf-ids"))}
bysha = {t["download"]["hash"]: t for t in cf.values() if "hash" in t["download"]}
idx = {t["filename"]: t for t in (load(f"{ROOT}/mods/.index/{f}") for f in os.listdir(f"{ROOT}/mods/.index") if f.endswith(".toml"))}
def digest(path, algo): return hashlib.new(algo, open(path, "rb").read()).hexdigest()
def bad(t, p):
    d = t["download"]
    return d.get("hash") and d["hash-format"] in hashlib.algorithms_available and digest(p, d["hash-format"]) != d["hash"]
files, jars, names = [], [], []
def add(t, req=True):
    u = t["update"]["curseforge"]; files.append({"projectID": u["project-id"], "fileID": u["file-id"], "required": req}); names.append(t["name"])
alljars = sorted(j for j in os.listdir(f"{ROOT}/mods") if j.endswith((".jar", ".jar.disabled")))
for j in alljars:
    p = f"{ROOT}/mods/{j}"
    if open(p, "rb").read(7) == b"version": sys.exit(f"{j} is a Git LFS pointer, not a jar: run git lfs pull")
    n = j.removesuffix(".disabled")
    if ignored("mods/" + n): continue
    t = idx.get(n, {})
    t = t if "curseforge" in t.get("update", {}) else cf.get(n) or bysha.get(digest(p, "sha1"))
    if t and bad(t, p): print("hash differs from the index, shipping the jar:", j); t = None
    if t: add(t, n == j)
    else: jars.append(j); names.append(n)
shaders = set()
for f in sorted(os.listdir(f"{ROOT}/shaderpacks")) if os.path.isdir(f"{ROOT}/shaderpacks") else []:
    if f.endswith(".pw.toml"):
        t = load(f"{ROOT}/shaderpacks/{f}")
        if os.path.exists(f"{ROOT}/shaderpacks/{t['filename']}") and bad(t, f"{ROOT}/shaderpacks/{t['filename']}"): print("shader hash differs:", f)
        else: add(t); shaders |= {f, t["filename"]}
dupes = {f["projectID"] for f in files if sum(g["projectID"] == f["projectID"] for g in files) > 1}
if dupes: sys.exit(f"two files of the same CurseForge project: {sorted(dupes)}")

# ---------- pack content: tracked files (tacz from disk if git does not track it, as in a local Prism instance)
DIRS = ("config", "defaultconfigs", "kubejs", "resourcepacks", "shaderpacks", "tacz")
tracked = subprocess.run(["git", "-C", ROOT, "ls-files", "-z", "--", *DIRS], capture_output=True, text=True, check=True).stdout.split("\0")
content = [p for p in tracked if p and os.path.isfile(f"{ROOT}/{p}")]
if not any(p.startswith("tacz/") for p in content) and os.path.isdir(f"{ROOT}/tacz"):
    content += [os.path.relpath(os.path.join(r, f), ROOT) for r, _, fs in os.walk(f"{ROOT}/tacz") for f in fs]
content = sorted(p for p in content if not ignored(p) and os.path.basename(p) not in shaders)

# ---------- client pack
name = f"{P['exportName']}{ver}"
man = {"minecraft": {"version": P["minecraft"], "modLoaders": [{"id": f"forge-{P['forge']}", "primary": True}], "recommendedRam": P["recommendedRam"]},
       "manifestType": "minecraftModpack", "manifestVersion": 1, "name": name, "version": ver, "author": P["author"], "files": files, "overrides": "overrides"}
client = f"{out}/{name}.zip"
with zipfile.ZipFile(client + ".part", "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
    z.writestr("manifest.json", json.dumps(man, indent=1))
    z.writestr("modlist.html", "<ul>\n" + "".join(f"<li>{html.escape(x)}</li>\n" for x in sorted(names, key=str.lower)) + "</ul>")
    for p in content: z.write(f"{ROOT}/{p}", "overrides/" + p)
    for j in jars: z.write(f"{ROOT}/mods/{j}", "overrides/mods/" + j)
os.replace(client + ".part", client)
print(f"{client}: {len(files)} mods from CurseForge ({sum(not f['required'] for f in files)} optional), jars inside: {jars}, {len(content)} files, {os.path.getsize(client) >> 20} MB")

# ---------- server pack (SKIP_SERVER=1 skips it, for a quick local check)
if os.environ.get("SKIP_SERVER"): sys.exit(0)
skip = set(lines(f"{HERE}/client-only.txt"))
F = f"{P['minecraft']}-{P['forge']}"
inst = f"{out}/forge-{F}-installer.jar"
if not os.path.exists(inst):
    req = urllib.request.Request(f"https://maven.minecraftforge.net/net/minecraftforge/forge/{F}/forge-{F}-installer.jar",
                                 headers={"User-Agent": "Mozilla/5.0 (pack build)"})  # Forge's maven refuses Python's default agent
    with urllib.request.urlopen(req, timeout=120) as r, open(inst, "wb") as f: f.write(r.read())
def source(j):
    """(url, hash type, hash) to download this exact jar, or None."""
    t = idx.get(j) or cf.get(j)
    p = f"{ROOT}/mods/{j}"
    if t and not bad(t, p):
        d = t["download"]
        if d.get("url"): return d["url"], d["hash-format"], d["hash"]
        if "curseforge" in t.get("update", {}):
            fid = t["update"]["curseforge"]["file-id"]
            return f"https://mediafilez.forgecdn.net/files/{fid // 1000}/{fid % 1000}/{urllib.parse.quote(j)}", "sha1", digest(p, "sha1")
    return None
server = f"{out}/GATEServer{ver}.zip"
n = 0; listed = []; bundled = []
with zipfile.ZipFile(server + ".part", "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
    for j in alljars:
        if not j.endswith(".jar") or j in skip or ignored("mods/" + j): continue
        src = source(j); n += 1
        if src: listed.append("\t".join((*src, j)))
        else: z.write(f"{ROOT}/mods/{j}", "mods/" + j); bundled.append(j)
    z.writestr("mods.txt", "\n".join(listed) + "\n")
    for p in content:
        if p.startswith(("kubejs/client_scripts/", "resourcepacks/", "shaderpacks/")): continue
        z.write(f"{ROOT}/{p}", p)
    for f in ("start.sh", "start.bat", "install-mods.sh", "install-mods.ps1", "README-SERVER.txt", "user_jvm_args.txt"):
        info = zipfile.ZipInfo.from_file(f"{HERE}/server/{f}", f)
        info.external_attr = (0o100755 if f.endswith(".sh") else 0o100644) << 16
        z.writestr(info, open(f"{HERE}/server/{f}", "rb").read(), zipfile.ZIP_DEFLATED)
    z.write(inst, os.path.basename(inst))
os.replace(server + ".part", server); os.remove(inst)
print(f"{server}: {n} mods ({len(listed)} downloaded on first start, bundled: {bundled}), {os.path.getsize(server) >> 20} MB")
