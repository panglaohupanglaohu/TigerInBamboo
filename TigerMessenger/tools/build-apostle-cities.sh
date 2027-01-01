#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node_modules/.bin/esbuild ../townscaper-web/REACodeRefactoring/src/build/archipelago.js --bundle --format=esm --external:three --outfile=src/vendor/apostle-cities.js
