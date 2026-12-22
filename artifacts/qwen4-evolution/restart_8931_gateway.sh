#!/bin/zsh
# Restart 8931 static/evolution server so evolution-api.mjs reloads
# (default QWEN now gateway 8082). Gateway 8082 process is untouched.
cd /Users/panglaohu/Downloads/TigerInBamboo || exit 1
pid=$(lsof -ti tcp:8931 -sTCP:LISTEN)
echo "old_8931_pid=$pid"
if [ -n "$pid" ]; then kill $pid; sleep 1; fi
ELECTRON_RUN_AS_NODE=1 nohup /Applications/Devin.app/Contents/MacOS/Devin tools/static-server.mjs 8931 > artifacts/qwen4-evolution/static-8931.log 2>&1 &
echo "new_8931_pid=$!"
sleep 2
curl -s http://localhost:8931/api/llm/status; echo
curl -s http://127.0.0.1:8082/health; echo
cat artifacts/qwen4-evolution/static-8931.log
