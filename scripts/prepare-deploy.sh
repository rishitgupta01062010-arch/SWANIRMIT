#!/bin/bash
# Build the web export and stage a clean deploy/public directory.
# Usage: bash scripts/prepare-deploy.sh (from any working directory)
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PUBLIC_DIR="$PROJECT_DIR/deploy/public"
DIST="$PROJECT_DIR/dist"

cd "$PROJECT_DIR"

echo "1/4 Exporting the web build…"
npx expo export --platform web

echo "2/4 Cleaning the staged public directory…"
rm -rf "$PUBLIC_DIR"
mkdir -p "$PUBLIC_DIR"

echo "3/4 Copying the export…"
cp -r "$DIST/." "$PUBLIC_DIR"/
# The export writes into ./dist; nested copies are not needed.
rm -rf "$PUBLIC_DIR/dist"

if [ -d "$PUBLIC_DIR/assets/node_modules" ]; then
  cp -r "$PUBLIC_DIR/assets/node_modules" "$PUBLIC_DIR/assets/vendor"
  find "$PUBLIC_DIR" -type f \( -name "*.js" -o -name "*.html" \) -print0 \
    | xargs -0 sed -i "s|node_modules/|vendor/|g"
  rm -rf "$PUBLIC_DIR/assets/node_modules"
fi

rm -f "$PUBLIC_DIR/_expo/.routes.json"

echo "4/4 Writing version.json from src/constants/build.ts…"
node "$PROJECT_DIR/scripts/write-version-json.mjs"

echo "--- staged build ---"
ls -1 "$PUBLIC_DIR" | head -30
