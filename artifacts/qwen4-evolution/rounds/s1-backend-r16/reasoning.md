The remaining failure: overlay file not returned. resolveEvoPath uses GEN_ROOT which is join(EVO_DIR,'generations'). EVO_DIR=/tmp/tib-evo-test/evolution-lab. GEN_ROOT realpath = /private/tmp/... overlay realpath also /private/tmp/... so within should work. But wait — the test says overlay file exists at EVO_DIR/generations/<genId>/files/frontend/js/tiger.js. Hmm, but the check `within(realGenRoot, realOverlay)` — realOverlay is realpath of overlay file. That should be fine.

Wait, but maybe the issue: the test's ROOT is /private/tmp/tib-evo-test and EVO_DIR is /tmp/tib-evo-test/evolution-lab. GEN_ROOT = /tmp/tib-evo-test/evolution-lab/generations. realpathSync(GEN_ROOT) works. overlay = /tmp/.../files/frontend/js/tiger.js, realpath works. within → true. So should pass...

Unless the previous round's code wasn't actually the code on disk? The supervisor says "上一轮你只改了 import 行" — meaning the file on disk still has old nodeCheck/runDiff/resolveEvoPath. But the provided FILE content shows the new code... Hmm, the provided content is what's on disk now (re-read from disk). It shows nodeCheck with --input-type=module, runDiff with --label, and resolveEvoPath with realpath. So those are already fixed?

But the acceptance still fails on overlay. Hmm. Maybe the issue is different: the test requests /frontend/evo/<genId>/js/tiger.js. resolveEvoPath regex `^\/frontend\/evo\/([A-Za-z0-9_-]+)\/(.*)$` — genId is `tiger-habit-g1-xxx` which matches. rel = 'js/tiger.js' → 'frontend/js/tiger.js'. overlay exists.

Hmm, but maybe the problem is in static-server: `const evo=resolveEvoPath(pathname); if(evo)p=evo.file;` — but maybe the static server checks something else, or the order: maybe there's a check that p must be within ROOT before serving. Let me think: line 167-169. Possibly the server later does `if(!within(ROOT,p))` → 403. We don't have the full static-server. But the test "候选代未改文件回落原文件" passes, and "overlay base 回落原文件" passes — those return ROOT files. The candidate overlay file is outside ROOT (in /tmp/.../evolution-lab which IS under ROOT actually: ROOT=/private/tmp/tib-evo-test, EVO_DIR=/tmp/tib-evo-test/evolution-lab → same tree). So within(ROOT, overlay) with string compare: ROOT normalized = /private/tmp/tib-evo-test (from import.meta.url pathname which is already resolved? Actually import.meta.url for a file at /private/tmp/... gives /private/tmp path). overlay = /tmp/tib-evo-test/evolution-lab/... → relative(ROOT, overlay) starts with '../..' → within false → 403.

So likely static-server has a guard. But we can only patch static-server minimally... Actually we're allowed to patch static-server. But we don't have its full content. Hmm.

Alternative: make resolveEvoPath return a realpath-normalized overlay path: file = realpathSync(overlay) → /private/tmp/tib-evo-test/evolution-lab/generations/.../tiger.js. Then within(ROOT, that) is true. That's a safe fix within our file.

Also ROOT should be realpath-normalized too. Let's do: const ROOT=normalize(realpathSync(...)) — but realpathSync on the dir. Use a helper.

So patch: in resolveEvoPath, when overlayUsable, return the realpath of overlay. And normalize ROOT via realpath at module load (with try/catch).

Also the supervisor asked for three fixes: nodeCheck, runDiff --label, resolveEvoPath. The disk content already has nodeCheck and runDiff fixed... but supervisor says they're not. Maybe the disk content shown is stale? The instruction says "当前相关代码（每轮从磁盘重新读取）". I'll trust it but to be safe, I could re-emit those functions? Risky with PATCH uniqueness. The shown code already contains them correctly. I'll just patch resolveEvoPath + ROOT realpath.

Let me write patches.

Patch 1: ROOT line.
SEARCH: `const ROOT=normalize(join(new URL('.',import.meta.url).pathname,'..'));`
REPLACE: with realpath normalization.

Patch 2: resolveEvoPath return overlay → realpath.

Also EVO_DIR should be based on real ROOT. Since EVO_DIR uses ROOT, fine.

Let me write:

const ROOT=(()=>{const p=normalize(join(new URL('.',import.meta.url).pathname,'..'));try{return realpathSync(p);}catch{return p;}})();

And in resolveEvoPath:
SEARCH:
```
  if(!overlayUsable){
    return {genId,rel,file:join(ROOT,rel)};
  }
  return {genId,rel,file:overlay};
```
REPLACE:
```
  if(!overlayUsable){
    return {genId,rel,file:join(ROOT,rel)};
  }
  // 返回 realpath 归一化后的覆盖层路径，避免 /tmp 与 /private/tmp 前缀不一致
  // 导致静态服务端的 ROOT 沙箱校验把覆盖层文件判为越界。
  try{return {genId,rel,file:realpathSync(overlay)};}catch{return {genId,rel,file:overlay};}
```

Also GEN_ROOT realpath used already. Good.

Also maybe static-server guard uses ROOT string; with realpath ROOT it's consistent.

Output PLAN + patches.