#!/bin/bash
# Builds swanirmit-source-handoff.zip: the full source project without
# node_modules, build output, caches, credentials or screenshots.
#
# Usage: bash scripts/make-handoff-zip.sh
set -euo pipefail

ROOT="C:/Users/Rishit/KitchenCare"
STAGE="$ROOT/.handoff-stage"
OUT="$ROOT/swanirmit-source-handoff.zip"

cd "$ROOT"
rm -rf "$STAGE" && mkdir -p "$STAGE"

cp -r src assets scripts docs deploy package.json package-lock.json app.json \
  tsconfig.json eslint.config.js expo-env.d.ts README.md COMPETITION.md \
  PROGRESS.md LICENSE .gitignore "$STAGE"/

# The generated web build is never shipped; it is rebuilt from source.
rm -rf "$STAGE/deploy/public"

# Screenshots are presentation material from older builds; keep the ZIP to text source.
rm -rf "$STAGE/docs/screenshots"

# Include the rendered deck as a competition material.
cp swanirmit-deck-preview.html "$STAGE/docs/06-presentation-12-slides-preview.html"

rm -f "$OUT"
# bsdtar writes portable zip entries (forward slashes), unlike Compress-Archive.
(cd "$STAGE" && /c/Windows/System32/tar.exe -a -cf "$OUT" .)
rm -rf "$STAGE"

echo "wrote $OUT"
unzip -l "$OUT" | tail -3
