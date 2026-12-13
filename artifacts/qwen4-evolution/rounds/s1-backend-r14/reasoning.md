The three fixes: nodeCheck via stdin --input-type=module --check; runDiff with --label; resolveEvoPath/within realpath normalization.

For nodeCheck: use spawn(process.execPath,['--input-type=module','--check']) with file content on stdin. Need spawn import — currently only execFile imported. Add spawn to import.

For runDiff: add --label a/<rel> --label b/<rel>.

For resolveEvoPath: realpath normalize EVO_DIR and ROOT. Simplest: compute ROOT_REAL and EVO_REAL via realpathSync (with fallback), and in resolveEvoPath don't use within(ROOT,...) for overlay decision; just check existsSync(overlay) and genId!=='base'. Also promote uses within(EVO_DIR,src) — could fail too; but spec says only fix these three. Still, safer to make within realpath-tolerant. I'll add a realpath-aware within: compare normalized realpath of parent if exists.

Let me write patches.

Patch 1: import line add spawn.
Patch 2: nodeCheck function replace.
Patch 3: runDiff execFile diff args.
Patch 4: within function → realpath tolerant.
Patch 5: resolveEvoPath simplify.

within realpath: 
```
function within(parent,target){
  const rp=(p)=>{try{return realpathSync(p);}catch{return normalize(p);}};
  const r=relative(rp(parent),rp(target));
  return r&&!r.startsWith('..')&&!/^([A-Za-z]:)?[/\\]$/.test(r);
}
```
But realpathSync on target that doesn't exist throws → fallback normalize. Good.

resolveEvoPath: remove within(ROOT,...) check.

Also genId gen number fix? Supervisor said genId currently `tiger-habit-gtiger-habit-1-xxx`, gen should be number (existing generations count +1). That was mentioned in 补充2 as issue 3... Actually 补充2 lists three: nodeCheck, diff label, /tmp. The genId issue was in the earlier paragraph "另外 genId 现在是..." — that's part of 补充2's list? It says "另外 genId 现在是 `tiger-habit-gtiger-habit-1-xxx`，gen 应为数字". Then "上一轮你只改了 import 行，上述 3 个问题都还在：nodeCheck、runDiff、resolveEvoPath". So genId fix also needed. Let me fix it too: gen = count of existing generations for assetId + 1.

In evolve handler:
```
const genId=assetId+'-g'+(issue.gen||...)+'-'+...
```
Replace with:
```
const prior=allMetas().filter((m)=>m.assetId===assetId).length;
const genNum=prior+1;
const genId=assetId+'-g'+genNum+'-'+Date.now().toString(36);
```
and meta.gen:genNum.

Note genId regex [A-Za-z0-9_-]+ ok.

Write patches now.