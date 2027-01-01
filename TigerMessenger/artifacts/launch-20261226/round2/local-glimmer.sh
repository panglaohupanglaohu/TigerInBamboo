#!/bin/bash
set -eu
# Run in foreground when the local model is not already serving on this port.
exec "$HOME/models/llama.cpp/llama-b13526/llama-server" -m "$HOME/models/muse-glimmer-1.5-30b/Muse-Glimmer-1.5-30B-Q8_0.gguf" --alias Glimmer-1.5 --host 127.0.0.1 --port 18081 -c 16384 -ngl 999 -np 1 --jinja --reasoning-effort low
