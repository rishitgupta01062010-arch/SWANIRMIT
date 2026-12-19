#!/bin/bash
# Builds swanirmit-source-handoff.zip: the full source project without
# node_modules, build output, caches, credentials or screenshots.
#
# Usage: bash scripts/make-handoff-zip.sh (from any working directory)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
STAGE="$(mktemp -d)"
OUT="$ROOT/swanirmit-source-handoff.zip"

cd "$ROOT"

cp -r src assets scripts docs deploy package.json package-lock.json app.json \
  tsconfig.json eslint.config.js expo-env.d.ts README.md COMPETITION.md \
  MIGRATION_REPORT.md SETUP.md PROGRESS.md LICENSE .gitignore .env.example "$STAGE"/

# Never ship the generated web build, local wrangler state, backups or secrets.
rm -rf "$STAGE/deploy/public" "$STAGE/deploy/.wrangler" "$STAGE/backups"
rm -rf "$STAGE/docs/screenshots"
rm -f "$STAGE"/.env "$STAGE"/.env.local "$STAGE"/.dev.vars

# Include the rendered deck as a competition material.
cp swanirmit-deck-preview.html "$STAGE/docs/06-presentation-12-slides-preview.html"

rm -f "$OUT"
# bsdtar (Windows) or zip (macOS/Linux) writes portable zip entries.
if [ -x /c/Windows/System32/tar.exe ]; then
  (cd "$STAGE" && /c/Windows/System32/tar.exe --format zip -cf "$OUT" .)
else
  (cd "$STAGE" && zip -qr "$OUT" .)
fi
rm -rf "$STAGE"

echo "wrote $OUT"
unzip -l "$OUT" | tail -3
