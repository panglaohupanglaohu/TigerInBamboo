PLAN:
1. 根因一：补丁头正则以 `MK('PATCH')`（即 `<<<PATCH>>>`）匹配，但真实块头是 `<<<PATCH 路径>>>`，故永远解析不到块 → 新增 `OPEN()/CLOSE()`，路径用惰性组 + `>>>` 收尾。
2. 根因二：`resolveEvoPath` 漏了 `frontend/` 前缀，导致 base 回落指向 `<ROOT>/js/tiger.js` 而 404 → rel 改为 `'frontend/'+rest`。
3. 顺带：system prompt 与自愈提示里的块头示例同样用 OPEN/CLOSE 拼；genId/meta.gen 改用 roadmap 的 gen；`node --check` 改写到 `.check` 目录避免污染覆盖层。
4. static-server.mjs 已正确接入且相关用例全过，本轮不动。

<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
const MK=(s)=>'<'+'<<'+s+'>>'+'>';
const escRe=(s)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const RE_BLOCK=new RegExp(
  escRe(MK('PATCH'))+'[ \\t]*([^\\r\\n]+)\\r?\\n'+
  escRe(MK('SEARCH'))+'\\r?\\n([\\s\\S]*?)\\r?\\n'+
  escRe(MK('REPLACE'))+'\\r?\\n([\\s\\S]*?)\\r?\\n'+
  escRe(MK('END')),'g');
const RE_ANY_BLOCK=new RegExp(escRe(MK('PATCH')),'g');
<<<REPLACE>>>
const MK=(s)=>'<'+'<<'+s+'>>'+'>';
const OPEN=(s)=>'<'+'<<'+s;
const CLOSE='>>'+'>';
const escRe=(s)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const RE_BLOCK=new RegExp(
  escRe(OPEN('PATCH'))+'[ \\t]*([^\\r\\n]+?)'+escRe(CLOSE)+'\\r?\\n'+
  escRe(MK('SEARCH'))+'\\r?\\n([\\s\\S]*?)\\r?\\n'+
  escRe(MK('REPLACE'))+'\\r?\\n([\\s\\S]*?)\\r?\\n'+
  escRe(MK('END')),'g');
const RE_ANY_BLOCK=new RegExp(escRe(OPEN('PATCH')),'g');
<<<END>>>
<<<SEARCH>>>
    '2) 修改已有文件使用如下块（一个块里可以有多组 SEARCH/REPLACE）：',
    MK('PATCH')+' 路径',
    MK('SEARCH'),
    '原文（必须与提供的文件内容逐字一致且唯一）',
    MK('REPLACE'),
    '新内容',
    MK('END'),
    '3) 新建文件使用：',
    MK('FILE')+' 路径',
    '完整文件内容',
    MK('END'),
<<<REPLACE>>>
    '2) 修改已有文件使用如下块（一个块里可以有多组 SEARCH/REPLACE）：',
    OPEN('PATCH')+' 路径'+CLOSE,
    MK('SEARCH'),
    '原文（必须与提供的文件内容逐字一致且唯一）',
    MK('REPLACE'),
    '新内容',
    MK('END'),
    '3) 新建文件使用：',
    OPEN('FILE')+' 路径'+CLOSE,
    '完整文件内容',
    MK('END'),
<<<END>>>
<<<SEARCH>>>
      messages.push({role:'user',content:'你没有输出任何 '+MK('PATCH')+' 块。请只输出补丁块，路径相对仓库根，SEARCH 必须逐字唯一。'});
<<<REPLACE>>>
      messages.push({role:'user',content:'你没有输出任何 '+OPEN('PATCH')+' 路径'+CLOSE+' 块。请只输出补丁块，路径相对仓库根，SEARCH 必须逐字唯一。'});
<<<END>>>
<<<SEARCH>>>
    for(const rel of changed){
      if(!/\.(js|mjs)$/i.test(rel))continue;
      const dst=join(outDir,rel);
      mkdirSync(dirname(dst),{recursive:true});
      writeFileSync(dst,work[rel]);
      const res=await nodeCheck(dst);
<<<REPLACE>>>
    const checkDir=join(genDir(meta.genId),'.check');
    for(const rel of changed){
      if(!/\.(js|mjs)$/i.test(rel))continue;
      const dst=join(checkDir,rel);
      mkdirSync(dirname(dst),{recursive:true});
      writeFileSync(dst,work[rel]);
      const res=await nodeCheck(dst);
<<<END>>>
<<<SEARCH>>>
      const genId=assetId+'-g'+(issue.gen||(issue.id||'x'))+'-'+Date.now().toString(36);
      const meta={
        genId,
        assetId,
        issueId:issue.id,
        gen:issue.gen||((asset.roadmap||[]).find((r)=>r&&r.issue===issue.id)||{}).gen||1,
<<<REPLACE>>>
      const rm=(asset.roadmap||[]).find((r)=>r&&r.issue===issue.id)||{};
      const genNo=rm.gen||issue.gen||1;
      const genId=assetId+'-g'+genNo+'-'+Date.now().toString(36);
      const meta={
        genId,
        assetId,
        issueId:issue.id,
        gen:genNo,
<<<END>>>
<<<SEARCH>>>
  const genId=m[1];
  let rel=m[2]||'';
  if(!rel||rel==='/')rel='tiger.html';
  rel=safeRel(rel);
  if(!rel)return null;
  const overlay=normalize(join(GEN_ROOT,genId,'files',rel));
  if(!within(GEN_ROOT,overlay))return null;
  if(genId==='base'||!existsSync(overlay)||!within(ROOT,join(ROOT,rel))){
    return {genId,rel,file:join(ROOT,rel)};
  }
  return {genId,rel,file:overlay};
<<<REPLACE>>>
  const genId=m[1];
  let rest=m[2]||'';
  if(!rest||rest==='/')rest='tiger.html';
  const rel=safeRel('frontend/'+rest);
  if(!rel)return null;
  const overlay=normalize(join(GEN_ROOT,genId,'files',rel));
  const repo=normalize(join(ROOT,rel));
  if(!within(GEN_ROOT,overlay)||!within(ROOT,repo))return null;
  if(genId==='base'||!existsSync(overlay)){
    return {genId,rel,file:repo};
  }
  return {genId,rel,file:overlay};
<<<END>>>
<<<END>>>

DONE