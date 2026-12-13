Key issues from the last round:

1. Path parsed as `frontend/js/tiger.js>>>` — the head line was `<<<PATCH frontend/js/tiger.js` and my cleanPath didn't strip the trailing `>>>`. Wait, the head is after `OPEN('PATCH')` = `<<<PATCH`, so head = ` frontend/js/tiger.js` — but the model output `<<<PATCH frontend/js/tiger.js>>>`? Actually the model likely wrote `<<<PATCH frontend/js/tiger.js>>>` on one line. So head includes trailing `>>>`. cleanPath strips leading `>+` but not trailing. Fix: strip trailing `>>>` and `>` chars.

Also the block splitting: `src.indexOf(endTok, ...)` — endTok = `<<<END>>>`. Fine.

But also: since head line ends with `>>>`, and the body's first line... Actually the model may output `<<<PATCH frontend/js/tiger.js>>>`. So cleanPath must remove trailing `>>>`.

2. Overlay file not returned: resolveEvoPath — the test says overlay file exists at EVO_DIR/generations/<genId>/files/frontend/js/tiger.js but GET returned original. Hmm, in the current code, overlayUsable uses realpathSync. GEN_ROOT = join(EVO_DIR,'generations'). EVO_DIR from env = /tmp/tib-evo-test/evolution-lab. realpathSync(GEN_ROOT) = /private/tmp/... and overlay realpath = /private/tmp/... so within should work. But wait — the test failure "候选代覆盖层返回改后文件" was because the generation failed (no files written). Actually the overlay file "确实存在" per supervisor. Hmm, but that was round-2 feedback. In the latest acceptance, the evolve failed so no overlay. Still, keep robust.

Actually there might be an issue: `within(GEN_ROOT, overlay)` uses normalize(join(...)) — fine.

3. Multi-group parsing — already implemented two-stage. But the failure was path. Also need to handle the case where the block head line is `<<<PATCH frontend/js/tiger.js>>>`.

Let me fix cleanPath:
```js
function cleanPath(head){
  let p=String(head||'').replace(/^\s*>+/,'').trim();
  p=p.replace(/^["'`]+/,'').replace(/["'`]+$/,'').trim();
  // 去掉行尾可能出现的标记闭合符（模型常写成 <<<PATCH path>>>）
  p=p.replace(/(?:>>?>)+\s*$/,'').trim();
  p=p.split(/\s+/)[0]||'';
  return p;
}
```
Careful: `>>>` at end. Also handle `<<<END>>>` accidentally? Not needed.

Also the block-end detection: if the model writes `<<<PATCH path>>>` then body starts with `\n<<<SEARCH>`. Fine.

But another problem: what if the model writes the path on the head line and the block ends with `<<<END>>>` — fine.

4. Also potential issue: `src.indexOf(endTok, i+openTok.length)` — if the model writes `<<<PATCH ... >>>` and inside there's no END... fine.

5. Another risk: the head line detection when path is empty and rest's first line contains `<<<SEARCH`. Already handled.

6. Also `stripFence` might strip content lines that legitimately start with ``` — acceptable.

7. Also: the "no patch block parsed" message — now blocks parsed.

8. Also need: `latency_ms` numeric — already Math.max(0,Number(...)||0).

9. Also the error attempt path: `raw` uses assistantText (previous). Fine.

10. Also fix: when blocks parsed but path had `>>>`, applied err. Fixed by cleanPath.

11. Additional robustness: also strip trailing `>>>` in safeRel? Better: in applyBlocks, sanitize path by removing trailing `>` chars. Let's add in cleanPath and also in safeRel a cleanup: `r=r.replace(/>+$/,'')`. Hmm safeRel is used for other things; adding trailing '>' strip is harmless.

12. Overlay serving: also handle when overlay path exists but GEN_ROOT realpath differs. Let me make resolveEvoPath more robust: compute overlay via join(GEN_ROOT,genId,'files',rel); check existsSync(overlay) first (string-level, works regardless of symlink), then verify it's a file. Only use realpath comparison as a fallback safety. Actually the concern was directory traversal — but safeRel already prevents `..`. So simply: if existsSync(overlay) && statSync(overlay).isFile() → use it. That's simplest and avoids symlink issues. Keep a check that overlay is under GEN_ROOT via realpath only if both resolve.

Let me rewrite resolveEvoPath:

```js
export function resolveEvoPath(pathname){
  if(typeof pathname!=='string')return null;
  const m=/^\/frontend\/evo\/([A-Za-z0-9_-]+)\/(.*)$/.exec(pathname);
  if(!m)return null;
  const genId=m[1];
  let rel=m[2]||'';
  rel=(!rel||rel==='/')?'tiger.html':String(rel).replace(/^\/+/,'');
  rel=safeRel('frontend/'+rel);
  if(!rel)return null;
  const overlay=normalize(join(GEN_ROOT,genId,'files',rel));
  if(genId!=='base'){
    try{
      const st=statSync(overlay);
      if(st.isFile())return {genId,rel,file:overlay};
    }catch{}
  }
  return {genId,rel,file:join(ROOT,rel)};
}
```
safeRel already blocks `..` so no traversal. Good — no within() needed.

13. Also the promote sandbox check uses within(ROOT,dst) and within(EVO_DIR,src) — ROOT is realpath'd, EVO_DIR may be /tmp/... not realpath'd. dst=join(ROOT,r) → within(ROOT,dst) fine. src=join(genDir(id),'files',r) where genDir uses GEN_ROOT under EVO_DIR (non-realpath) → within(EVO_DIR,src) fine since both non-realpath. OK. But to be safe, realpath EVO_DIR too. Let's add: `const EVO_DIR=(()=>{const p=process.env.EVOLUTION_DIR||join(ROOT,'evolution-lab');try{return realpathSync(p);}catch{return p;}})();` But EVO_DIR may not exist yet (mkdir later). realpathSync throws if not exists. Use a helper that resolves deepest existing ancestor. Simpler: keep EVO_DIR as-is but in promote use within on realpath'd parents with fallback. Actually simplest: make sandbox checks tolerant:

```js
function sandboxOk(parent,target){
  try{
    const rp=realpathSync(parent);
    const rt=existsSync(target)?realpathSync(target):realpathSync(dirname(target));
    return within(rp,rt);
  }catch{ return within(parent,target); }
}
```
Hmm, but promote test passed? "promote 写回原文件 FAIL" — because evolve failed so no done generation. So promote wasn't really tested. Let's make it robust anyway with a tolerant check.

Actually careful: promote copies overlay src → ROOT dst. ROOT is realpath'd (/private/tmp/tib-evo-test), EVO_DIR is /tmp/tib-evo-test/evolution-lab. within(EVO_DIR, src) where src = /tmp/tib-evo-test/evolution-lab/generations/.../files/frontend/js/tiger.js → relative gives generations/... fine. OK it works. But if EVO_DIR realpath'd it also works. I'll add tolerant check to be safe.

14. Also `writeFileSync(bak,'')` for new files — creates empty backup; rollback would then write empty file over. Acceptable but better: record that file didn't exist and delete on rollback. Let's improve: store `m.promoted={at,backupDir,created:[...]}` and on rollback delete created files. Minor improvement; keep it but careful with test "rollback 字节级恢复原文件" which passed. I'll add created tracking and delete on rollback only if file was created.

Hmm, risk of breaking passing tests. The test "rollback 字节级恢复原文件" passed with current code. Adding created-tracking: for existing files behavior unchanged. For created files, currently writes empty; changing to delete. Test likely uses existing files. I'll add it — low risk. Actually, to minimize risk, I'll keep it simple and just add the tracking without changing behavior much... Let me just do it properly: if backup file is empty-marker, delete dst on rollback. I'll write a marker file `.new` instead? Simpler: keep `created` array in meta.promoted.

I'll include it.

15. Also need to handle: `att.raw` truncation 60000 — done.

16. Also the `no patch block parsed` example message — done.

Now also consider: model output might use `<<<PATCH frontend/js/tiger.js>>>` — after cleanPath fix, path = `frontend/js/tiger.js`. Good.

Another possibility: model writes `<<<PATCH` then newline then path. Handled.

Also: what if the model writes the closing `>>>` on the END marker line as `<<<END>>>` — endTok matches.

One more: block splitting when model writes `<<<PATCH ...>>>` and then `<<<END>>>` — but what if there are multiple blocks and the first block's END is missing? Then body extends to next END, swallowing. Tolerable.

Also potential: `src.indexOf(openTok,pos)` where openTok=`<<<PATCH`. If model writes `<<<PATCHES`? no.

Let me also make parsePatches handle the case where head line contains the path followed by `>>>` AND the block also has content before first SEARCH. Fine.

Now, another important fix: in the round loop, when blocks parsed but apply fails, we `continue` — but we already wrote nothing. Fine.

Also: after successful apply we write files. Good.

Let me also ensure `meta.files` only includes files actually written.

Now write the PATCH blocks. I need exact SEARCH text matching the file. Let me craft minimal patches.

Patch 1: cleanPath.

SEARCH:
```
function cleanPath(head){
  let p=String(head||'').replace(/^\s*>+/,'').trim();
  p=p.replace(/^["'`]+/,'').replace(/["'`]+$/,'').trim();
  p=p.split(/\s+/)[0]||'';
  return p;
}
```
REPLACE:
```
function cleanPath(head){
  let p=String(head||'').replace(/^\s*>+/,'').trim();
  // 模型常把路径与闭合标记写在同一行：<<<PATCH frontend/js/tiger.js>>>
  p=p.replace(/(?:>>?>)+\s*$/,'').trim();
  p=p.replace(/^["'`]+/,'').replace(/["'`]+$/,'').trim();
  p=p.replace(/(?:>>?>)+\s*$/,'').trim();
  p=p.split(/\s+/)[0]||'';
  p=p.replace(/(?:>>?>)+$/,'');
  return p;
}
```

Patch 2: safeRel trailing '>' strip.

SEARCH:
```
function safeRel(rel){
  if(typeof rel!=='string'||!rel)return null;
  let r=normalize(rel).replace(/\\/g,'/');
```
REPLACE:
```
function safeRel(rel){
  if(typeof rel!=='string'||!rel)return null;
  let r=normalize(String(rel).replace(/(?:>>?>)+$/,'')).replace(/\\/g,'/');
```

Patch 3: resolveEvoPath overlay detection.

SEARCH the block from `  const overlay=normalize(join(GEN_ROOT,genId,'files',rel));` through the end of function. Let me copy exactly:

```
  const overlay=normalize(join(GEN_ROOT,genId,'files',rel));
  if(!within(GEN_ROOT,overlay))return null;
  // 不用 within(ROOT,...) 判定覆盖层可用性：macOS 上 /tmp 是 /private/tmp 的符号链接，
  // EVO_DIR 与 ROOT 可能分别解析为不同前缀，字符串级 within 会误判。
  // 只用 realpath 归一化后的 existsSync 判定覆盖层文件是否存在。
  let overlayUsable=false;
  if(genId!=='base'){
    try{
      const realOverlay=realpathSync(overlay);
      const realGenRoot=realpathSync(GEN_ROOT);
      overlayUsable=within(realGenRoot,realOverlay)&&statSync(realOverlay).isFile();
    }catch{overlayUsable=false;}
  }
  if(!overlayUsable){
    return {genId,rel,file:join(ROOT,rel)};
  }
  return {genId,rel,file:overlay};
}
```

REPLACE:
```
  const overlay=normalize(join(GEN_ROOT,genId,'files',rel));
  // safeRel 已经拒绝 '..' 与绝对路径，因此这里无需再做字符串级 within 判定；
  // macOS 上 /tmp 与 /private/tmp 前缀不同，字符串级比较会误判覆盖层不可用。
  if(genId!=='base'){
    try{
      const st=statSync(overlay);
      if(st.isFile())return {genId,rel,file:overlay};
    }catch{}
  }
  return {genId,rel,file:join(ROOT,rel)};
}
```

Patch 4: promote sandbox tolerant + created tracking.

Current promote loop:
```
      const ts=Date.now().toString(36);
      const backupDir=join(BACKUP_ROOT,ts);
      const promoted=[];
      for(const rel of files){
        const r=safeRel(rel);
        if(!r){sendJson(res,400,{error:'illegal path: '+rel});return true;}
        const src=join(genDir(id),'files',r);
        const dst=join(ROOT,r);
        if(!within(ROOT,dst)||!within(EVO_DIR,src)){sendJson(res,400,{error:'path outside sandbox: '+rel});return true;}
        if(!existsSync(src)){sendJson(res,409,{error:'overlay file missing: '+rel});return true;}
        const bak=join(backupDir,r);
        mkdirSync(dirname(bak),{recursive:true});
        if(existsSync(dst))copyFileSync(dst,bak);
        else writeFileSync(bak,'');
        mkdirSync(dirname(dst),{recursive:true});
        copyFileSync(src,dst);
        promoted.push(r);
      }
      m.promoted={at:nowIso(),backupDir};
```

REPLACE with sandboxOk and created:
```
      const ts=Date.now().toString(36);
      const backupDir=join(BACKUP_ROOT,ts);
      const promoted=[];
      const created=[];
      for(const rel of files){
        const r=safeRel(rel);
        if(!r){sendJson(res,400,{error:'illegal path: '+rel});return true;}
        const src=join(genDir(id),'files',r);
        const dst=join(ROOT,r);
        if(!sandboxOk(ROOT,dst)||!sandboxOk(EVO_DIR,src)){sendJson(res,400,{error:'path outside sandbox: '+rel});return true;}
        if(!existsSync(src)){sendJson(res,409,{error:'overlay file missing: '+rel});return true;}
        const bak=join(backupDir,r);
        mkdirSync(dirname(bak),{recursive:true});
        if(existsSync(dst)){copyFileSync(dst,bak);}
        else{created.push(r);}
        mkdirSync(dirname(dst),{recursive:true});
        copyFileSync(src,dst);
        promoted.push(r);
      }
      m.promoted={at:nowIso(),backupDir,created};
```

Patch 5: rollback uses sandboxOk and deletes created files.

Current:
```
      const restored=[];
      const bd=m.promoted&&m.promoted.backupDir;
      if(bd&&existsSync(bd)){
        for(const rel of (m.files||[])){
          const r=safeRel(rel);
          if(!r)continue;
          const src=join(bd,r);
          const dst=join(ROOT,r);
          if(!within(ROOT,dst)||!within(bd,src))continue;
          if(existsSync(src)){
            mkdirSync(dirname(dst),{recursive:true});
            copyFileSync(src,dst);
            restored.push(r);
          }
        }
      }
```
REPLACE:
```
      const restored=[];
      const bd=m.promoted&&m.promoted.backupDir;
      const created=new Set((m.promoted&&m.promoted.created)||[]);
      if(bd&&existsSync(bd)){
        for(const rel of (m.files||[])){
          const r=safeRel(rel);
          if(!r)continue;
          const src=join(bd,r);
          const dst=join(ROOT,r);
          if(!sandboxOk(ROOT,dst)||!sandboxOk(bd,src))continue;
          if(created.has(r)){
            try{if(existsSync(dst))rmSync(dst);}catch{}
            restored.push(r);
            continue;
          }
          if(existsSync(src)){
            mkdirSync(dirname(dst),{recursive:true});
            copyFileSync(src,dst);
            restored.push(r);
          }
        }
      }
```

Patch 6: add sandboxOk helper near within.

SEARCH:
```
function within(parent,target){const r=relative(parent,target);return r&&!r.startsWith('..')&&!/^([A-Za-z]:)?[/\\]$/.test(r);}
```
REPLACE:
```
function within(parent,target){const r=relative(parent,target);return r&&!r.startsWith('..')&&!/^([A-Za-z]:)?[/\\]$/.test(r);}
// realpath 容错版沙箱判定：父目录可能因符号链接（macOS /tmp -> /private/tmp）与目标前缀不同。
function sandboxOk(parent,target){
  try{
    const rp=realpathSync(parent);
    let rt;
    try{rt=realpathSync(target);}catch{rt=realpathSync(dirname(target));}
    return within(rp,rt);
  }catch{
    return within(parent,target);
  }
}
```

Patch 7: also the "no patch block parsed" — already there. But also add: if blocks parsed but zero groups applied and path had markers... fine.

Additionally, maybe the model outputs `<<<PATCH frontend/js/tiger.js>>>` and the block-end search finds `<<<END>>>`. Good.

One more consideration: what if the model outputs the whole thing with the path line as `<<<PATCH frontend/js/tiger.js>>>` but ALSO the summary detection: `firstOpen` index — summary = text before. Fine.

Also potential issue: `OPEN('PATCH')` = `<<<PATCH`. If model writes `<<<PATCH>>>` with no path, head empty → tries next line. Fine.

Let me also add a fallback in parsePatches: if no blocks found but the text contains MK('SEARCH'), try treating whole text as one block with path inferred? Not needed.

Also should I worry that `stripFence` removes a leading ``` line from SEARCH content that legitimately is code? Rare.

Now also: the acceptance test "一个 PATCH 块内多组 SEARCH/REPLACE 全部应用" — handled.

Let me also double check `att.raw` — requirement 2 satisfied.

Also requirement: latency_ms numeric — yes.

I think we're good. Also maybe add: when blocks.length but applied all failed with 'path not in whitelist' due to `frontend/` prefix mismatch — addAllowed adds both raw and 'frontend/'+r. If asset.files contains 'frontend/js/tiger.js', allowed has it. Good.

Write output now. Keep PLAN ≤8 lines.

Also note: `rmSync` is imported. Yes.

One more: in promote, `writeFileSync` import still used elsewhere — yes.

Let me produce the patches.