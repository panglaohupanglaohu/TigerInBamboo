PLAN：
1. resolveEvoPath 的 rel 必须加 `frontend/` 前缀（规范：rel = `frontend/<剩余路径>`），这是 4 个 overlay 失败与 diff label 不匹配的根因。
2. 白名单兼容：asset.files 可能写 `js/x.js` 或 `frontend/js/x.js`，两种形式都接受并归一化到带前缀路径。
3. diff 兜底：runDiff 返回空但内容确实不同时用 synthDiff，保证 meta.diff 非空。
4. static-server 已正确接入，无需再改。

<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
  const allowed=new Set();
  for(const f of (asset.files||[])){const r=safeRel(f);if(r)allowed.add(r);}
  const targets=[];
  const pushTarget=(rel,fn)=>{
    const r=safeRel(rel);
    if(!r)throw new Error('illegal file path in diagnosis card: '+rel);
    if(!allowed.has(r))throw new Error('file not in asset whitelist: '+r);
    if(!targets.some((t)=>t.rel===r))targets.push({rel:r,fn:fn||null});
  };
<<<REPLACE>>>
  const allowed=new Set();
  const addAllowed=(r)=>{if(!r)return;allowed.add(r);if(!r.startsWith('frontend/'))allowed.add('frontend/'+r);};
  for(const f of (asset.files||[]))addAllowed(safeRel(f));
  const targets=[];
  const pushTarget=(rel,fn)=>{
    let r=safeRel(rel);
    if(!r)throw new Error('illegal file path in diagnosis card: '+rel);
    if(!allowed.has(r)&&allowed.has('frontend/'+r))r='frontend/'+r;
    if(!allowed.has(r))throw new Error('file not in asset whitelist: '+rel);
    if(!targets.some((t)=>t.rel===r))targets.push({rel:r,fn:fn||null});
  };
<<<END>>>
<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
      d=await runDiff(orig,overlay,rel);
<<<REPLACE>>>
      d=await runDiff(orig,overlay,rel);
      if(!d.diff&&String(origText)!==String(newText))d=synthDiff(origText,newText,rel);
<<<END>>>
<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
  let rel=m[2]||'';
  if(!rel||rel==='/')rel='tiger.html';
  rel=safeRel(rel);
  if(!rel)return null;
<<<REPLACE>>>
  let rel=m[2]||'';
  rel=(!rel||rel==='/')?'tiger.html':String(rel).replace(/^\/+/,'');
  rel='frontend/'+rel;
  rel=safeRel(rel);
  if(!rel)return null;
<<<END>>>
DONE