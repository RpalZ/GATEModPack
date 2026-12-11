#!/usr/bin/env python3
"""Release notes for a version: release-notes/<version>.md if it exists (the player-facing patch notes),
then the commits since the previous release tag.
usage: ci/changelog.py VERSION > notes.md"""
import os, subprocess, sys
ver = sys.argv[1].removeprefix("v")
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
def git(*a): return subprocess.run(["git", "-C", root, *a], capture_output=True, text=True)
notes = os.path.join(root, "release-notes", f"{ver}.md")
if os.path.exists(notes): print(open(notes).read().strip() + "\n")
tags = [t for t in git("tag", "--list", "v*", "--sort=-v:refname").stdout.split() if t != f"v{ver}"]
prev = next((t for t in tags if git("merge-base", "--is-ancestor", t, "HEAD").returncode == 0), None)
log = git("log", "--no-merges", "--format=- %s", f"{prev}..HEAD" if prev else "-50").stdout.strip()
print(f"### Changes{' since ' + prev if prev else ''}\n\n{log or '- (no commits)'}")
