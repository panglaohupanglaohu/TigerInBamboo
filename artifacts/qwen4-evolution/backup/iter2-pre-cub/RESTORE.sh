#!/bin/bash
set -e
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
BK="$(cd "$(dirname "$0")" && pwd)"
for f in frontend/js/config.js frontend/js/tiger.js frontend/js/main.js frontend/js/ui.js frontend/tiger.html frontend/js/interactive/InteractiveEngine.js frontend/js/interactive/hud.js; do
  cp "$BK/$f" "$ROOT/$f"
  echo "restored $f"
done
echo "Done. Also set tigerFamily.enabled=false in config if cub code remains unwanted."
