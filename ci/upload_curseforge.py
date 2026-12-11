#!/usr/bin/env python3
"""Upload a built pack to CurseForge as a release, then the server pack as its additional file.
usage: ci/upload_curseforge.py VERSION DIST_DIR
Needs CF_UPLOAD_TOKEN (an Upload API token from https://legacy.curseforge.com/account/api-tokens) and the
project id in ci/pack.json ("curseforgeProjectId") or CF_PROJECT_ID. Never logs the token."""
import json, os, sys, urllib.request, uuid

HERE = os.path.dirname(os.path.abspath(__file__))
ver, dist = sys.argv[1].removeprefix("v"), sys.argv[2]
P = json.load(open(f"{HERE}/pack.json"))
token = os.environ.get("CF_UPLOAD_TOKEN") or sys.exit("CF_UPLOAD_TOKEN is not set (GitHub: Settings > Environments > curseforge > secrets)")
project = os.environ.get("CF_PROJECT_ID") or P.get("curseforgeProjectId") or sys.exit("No CurseForge project id: set curseforgeProjectId in ci/pack.json")
API = "https://minecraft.curseforge.com/api"

def call(path, body=None, ctype=None):
    req = urllib.request.Request(API + path, data=body, headers={"X-Api-Token": token, **({"Content-Type": ctype} if ctype else {})})
    try:
        with urllib.request.urlopen(req, timeout=1800) as r: return json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"CurseForge said {e.code} on {path}: {e.read().decode(errors='replace')[:500]}")

def upload(path, meta):
    b = uuid.uuid4().hex
    head = (f"--{b}\r\nContent-Disposition: form-data; name=\"metadata\"\r\n\r\n{json.dumps(meta)}\r\n"
            f"--{b}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{os.path.basename(path)}\"\r\n"
            "Content-Type: application/zip\r\n\r\n").encode()
    body = head + open(path, "rb").read() + f"\r\n--{b}--\r\n".encode()
    return call(f"/projects/{project}/upload-file", body, f"multipart/form-data; boundary={b}")["id"]

versions = call("/game/versions")
mc = [v["id"] for v in versions if v["name"] == P["minecraft"]]
forge = [v["id"] for v in versions if v["name"] == "Forge"]
notes = open(f"{dist}/notes.md").read() if os.path.exists(f"{dist}/notes.md") else f"GATE Beta {ver}"
meta = {"changelog": notes, "changelogType": "markdown", "displayName": f"GATE Beta {ver}", "releaseType": "release",
        "gameVersions": mc[:1] + forge[:1]}
client = f"{dist}/{P['exportName']}{ver}.zip"
if os.environ.get("CF_PARENT_FILE_ID"):   # the pack is already up: only attach the server pack
    fid = int(os.environ["CF_PARENT_FILE_ID"])
else:
    fid = upload(client, meta)
    print(f"Uploaded {os.path.basename(client)}: CurseForge file {fid}")
server = f"{dist}/GATEServer{ver}.zip"
if os.path.exists(server):
    sid = upload(server, {"changelog": f"Server pack for GATE Beta {ver}", "changelogType": "markdown",
                          "displayName": f"GATE Server {ver}", "releaseType": "release", "parentFileID": fid})
    print(f"Uploaded {os.path.basename(server)}: CurseForge file {sid} (server pack of {fid})")
with open(os.environ.get("GITHUB_STEP_SUMMARY", os.devnull), "a") as f:
    f.write(f"### CurseForge\nUploaded GATE Beta {ver} as file {fid}. It shows after CurseForge's review.\n")
