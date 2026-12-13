#!/bin/bash
set -e
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"; BK="$(cd "$(dirname "$0")" && pwd)"
for f in frontend/js/main.js frontend/js/tiger.js frontend/js/ui.js frontend/js/config.js frontend/assets/swampTiger/tigerSkinV3.js tools/evolution-api.mjs; do
  [ -f "$BK/$f" ] && cp "$BK/$f" "$ROOT/$f" && echo restored $f
done
