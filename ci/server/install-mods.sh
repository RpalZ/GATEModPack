#!/usr/bin/env sh
# Downloads the server's mods listed in mods.txt (url, hash type, hash, file name; tab separated) into mods/.
# Run by start.sh on the first start; safe to run again (skips files that are already correct).
cd "$(dirname "$0")" || exit 1
[ -f mods.txt ] || exit 0
mkdir -p mods
fail=0; n=0
while IFS="$(printf '\t')" read -r url algo hash file; do
  [ -z "$url" ] && continue
  n=$((n + 1))
  sum() { "${algo}sum" "mods/$file" 2>/dev/null | cut -d' ' -f1; }
  [ -f "mods/$file" ] && [ "$(sum)" = "$hash" ] && continue
  printf 'downloading %s\n' "$file"
  if ! curl -fsSL --retry 3 -A "Mozilla/5.0 (GATE server)" -o "mods/$file" "$url" || [ "$(sum)" != "$hash" ]; then
    echo "FAILED: $file ($url)"; rm -f "mods/$file"; fail=1
  fi
done < mods.txt
[ $fail = 0 ] && echo "mods ready ($n)" || { echo "Some mods failed to download; run the start script again."; exit 1; }
