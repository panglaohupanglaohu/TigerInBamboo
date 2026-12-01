#!/bin/zsh
# r351 gate subset: r350 touched src/build/splice-polygon-c09.js, src/core/palette.js,
# src/terrain/terrainmesh.js (+ r351 tests/terrace-edges-browser.cjs). Serial, no concurrency.
cd /Users/panglaohu/Downloads/TigerInBamboo/townscaper-web/REACodeRefactoring || exit 1
export NODE_PATH=/tmp/pw-shim:/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules
LOG=artifacts/coverage/_sweep-r351-subset.log
: > "$LOG"
OUT=artifacts/coverage/_sweep-r351-subset.json
echo "[" > "$OUT"
first=1
run() {
  local t=$1
  local s=$(date +%s)
  node "tests/$t" >> "$LOG" 2>&1
  local rc=$?
  local e=$(date +%s)
  local d=$((e - s))
  echo "  {\"test\":\"$t\",\"exit\":$rc,\"sec\":$d}" >> "$OUT"
  echo "RESULT $t exit=$rc ${d}s"
}
TESTS=(
  palette-store.mjs
  palette-graph.mjs
  palette-transition.mjs
  terrace-final-bevel-r55.mjs
  terrace-edges.mjs
  splice-house.mjs
  splice-polygon-c09-flat.mjs
  palette-editor-browser.cjs
  palette-slots-browser.cjs
  terrain-burial-skirt-browser.cjs
  grid-kinds-browser.cjs
  terrace-edges-browser.cjs
)
for t in $TESTS; do run "$t"; done
echo "]" >> "$OUT"
echo "DONE"
