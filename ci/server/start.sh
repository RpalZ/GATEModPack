#!/usr/bin/env sh
# Starts the GATE server (needs Java 17). Installs Forge on the first run.
cd "$(dirname "$0")" || exit 1
sh ./install-mods.sh || exit 1
JAVA="${JAVA:-java}"
F=1.20.1-47.4.10
ARGS="libraries/net/minecraftforge/forge/$F/unix_args.txt"
if [ ! -f "$ARGS" ] || [ ! -f "libraries/net/minecraftforge/forge/$F/forge-$F-server.jar" ]; then
  "$JAVA" -jar "forge-$F-installer.jar" --installServer || exit 1
fi
exec "$JAVA" @user_jvm_args.txt @"$ARGS" nogui "$@"
