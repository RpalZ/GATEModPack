#!/usr/bin/env bash
# Boots a dedicated Forge server with the pack and fails if it does not finish starting, or if KubeJS logs errors.
# usage: ci/server_boot.sh PACK_DIR WORK_DIR [--link]
#   --link symlinks the mod jars instead of copying them (local runs; saves disk).
# Needs Java 17 as $JAVA or on PATH. Running it accepts the Minecraft EULA for this test server
# (https://aka.ms/MinecraftEULA); it is a throwaway server that only starts and stops.
set -euo pipefail
PACK=$(cd "$1" && pwd); WORK=$2; LINK=${3:-}
HERE=$(cd "$(dirname "$0")" && pwd)
JAVA=${JAVA:-java}
MC=$(python3 -c "import json; print(json.load(open('$HERE/pack.json'))['minecraft'])")
FORGE=$(python3 -c "import json; print(json.load(open('$HERE/pack.json'))['forge'])")
F=$MC-$FORGE
TIMEOUT=${BOOT_TIMEOUT:-1500}
mkdir -p "$WORK"; WORK=$(cd "$WORK" && pwd); S=$WORK/server
mkdir -p "$S"

# Forge (cached between runs by CI)
if [ ! -f "$S/libraries/net/minecraftforge/forge/$F/unix_args.txt" ]; then
  curl -fsSL -o "$WORK/forge-installer.jar" "https://maven.minecraftforge.net/net/minecraftforge/forge/$F/forge-$F-installer.jar"
  (cd "$S" && "$JAVA" -jar "$WORK/forge-installer.jar" --installServer > "$WORK/forge-install.log" 2>&1) || { tail -30 "$WORK/forge-install.log"; exit 1; }
fi

# The pack: fresh copy of everything except the cached Forge libraries
rm -rf "$S/mods" "$S/config" "$S/defaultconfigs" "$S/kubejs" "$S/tacz" "$S/world" "$S/logs" "$S/crash-reports"
mkdir -p "$S/mods"
skip=$(grep -v '^#' "$HERE/client-only.txt" | sed '/^$/d' || true)
n=0
for j in "$PACK"/mods/*.jar; do
  b=$(basename "$j")
  grep -qxF "$b" <<<"$skip" && continue
  if [ "$(head -c 7 "$j" | tr -d '\0')" = "version" ]; then echo "ERROR: $b is a Git LFS pointer, not a jar (run git lfs pull)"; exit 1; fi
  if [ "$LINK" = "--link" ]; then ln -s "$j" "$S/mods/$b"; else cp "$j" "$S/mods/"; fi
  n=$((n + 1))
done
for d in config defaultconfigs kubejs tacz; do [ -d "$PACK/$d" ] && cp -r "$PACK/$d" "$S/$d"; done
rm -rf "$S/kubejs/client_scripts" "$S/kubejs/probe"
echo "eula=true" > "$S/eula.txt"
cat > "$S/server.properties" <<EOF
online-mode=false
server-port=${BOOT_PORT:-25599}
level-seed=gate-ci
view-distance=4
simulation-distance=4
max-tick-time=-1
spawn-protection=0
sync-chunk-writes=false
EOF
echo "-Xms2G" > "$S/user_jvm_args.txt"; echo "-Xmx${BOOT_RAM:-8G}" >> "$S/user_jvm_args.txt"
echo "Starting Forge $F server with $n mods"

# Start, wait for "Done (", then stop cleanly
rm -f "$WORK/in"; mkfifo "$WORK/in"
(cd "$S" && exec "$JAVA" @user_jvm_args.txt @"libraries/net/minecraftforge/forge/$F/unix_args.txt" nogui < "$WORK/in" > "$WORK/console.log" 2>&1) &
PID=$!
exec 3>"$WORK/in"
start=$(date +%s); result=timeout
while kill -0 $PID 2>/dev/null; do
  if grep -q 'Done ([0-9.]*s)! For help' "$WORK/console.log"; then result=done; break; fi
  [ $(( $(date +%s) - start )) -gt "$TIMEOUT" ] && break
  sleep 5
done
secs=$(( $(date +%s) - start ))
if [ "$result" = done ]; then
  echo "stop" >&3
  for _ in $(seq 1 60); do kill -0 $PID 2>/dev/null || break; sleep 2; done
fi
kill $PID 2>/dev/null || true; wait $PID 2>/dev/null || true; exec 3>&-
kill -0 $PID 2>/dev/null && kill -9 $PID || true

# Report
fail=0
summary=${GITHUB_STEP_SUMMARY:-/dev/null}
echo "### Server boot" >> "$summary"
if [ "$result" = done ]; then echo "Server started in ${secs}s with $n mods." | tee -a "$summary"
else
  [ "$result" = timeout ] && echo "ERROR: server did not finish starting within ${TIMEOUT}s" | tee -a "$summary" || echo "ERROR: server stopped before it finished starting" | tee -a "$summary"
  grep -E 'Exception|Error|FATAL|Caused by' "$WORK/console.log" | grep -v 'DEBUG' | head -40
  ls "$S/crash-reports" 2>/dev/null && head -60 "$S"/crash-reports/*.txt
  fail=1
fi
for f in "$S"/logs/kubejs/server.log "$S"/logs/kubejs/startup.log; do
  [ -f "$f" ] || continue
  if grep -q '\] \[ERROR\]' "$f"; then
    echo "ERROR: KubeJS errors in $(basename "$f"):" | tee -a "$summary"
    grep -A2 '\] \[ERROR\]' "$f" | head -60 | tee -a "$summary"
    fail=1
  fi
done
grep -h 'GATE dialogue' "$S/logs/latest.log" 2>/dev/null | sed 's/^.*\]: //' | head -10 | tee -a "$summary" || true
exit $fail
