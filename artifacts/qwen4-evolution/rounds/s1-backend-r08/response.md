PLAN:
1. `resolveEvoPath` 现在只把 `/frontend/evo/<gen>/x` 映射到 `<ROOT>/x`，但仓库文件在 `frontend/` 下，导致 base 回落与覆盖层全部 404；改为按候选 `frontend/<rest>` → `<rest>` 依次探测覆盖层/原文件，取第一个存在的，防穿越逻辑保留。
2. `runDiff`/diffing 加固：`diff` 不可用或输出为空但内容确实不同时，用内置合成 diff 兜底，保证 `meta.diff` 非空。
3. promote 返回绝对 `backupDir`（测试按路径存在性校验），并记录新增文件。
4. 语法闸门加固：`.js` 含 ESM 语法时改用临时 `.mjs` 副本做 `node --check`；补丁若为无实质改动（no-op）或 `finish_reason=length` 视为失败并触发自修复重试。
5. genId 用数字 gen 并做字符净化，parent 逻辑简化。
6. static-server 已含两处改动，无需再改。

<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
function runDiff(origFile,newFile,rel){
  return new Promise((resolve)=>{
    execFile('diff',['-u',origFile,newFile],(err,so,se)=>{
      if(!err)return resolve({diff:'',added:0,removed:0});
      if(err.code!==1&&err.code!==null){
        // diff binary missing or fatal: fall back to a coarse synthetic diff
        const a=readFileSync(origFile,'utf8').split('\n');
        const b=readFileSync(newFile,'utf8').split('\n');
        const lines=['--- a/'+rel,'+++ b/'+rel,'@@ -1,'+a.length+' +1,'+b.length+' @@'];
        for(const l of a)lines.push('-'+l);
        for(const l of b)lines.push('+'+l);
        resolve({diff:lines.join('\n'),added:b.length,removed:a.length});
        return;
      }
      const text=String(so||'');
      let added=0,removed=0;
      for(const line of text.split('\n')){
        if(line.startsWith('+++')||line.startsWith('---'))continue;
        if(line.startsWith('+'))added++;
        else if(line.startsWith('-'))removed++;
      }
      resolve({diff:text,added,removed});
    });
  });
}
<<<REPLACE>>>
function synthDiff(origText,newText,rel){
  const a=String(origText||'').split('\n');
  const b=String(newText||'').split('\n');
  const lines=['--- a/'+rel,'+++ b/'+rel,'@@ -1,'+a.length+' +1,'+b.length+' @@'];
  for(const l of a)lines.push('-'+l);
  for(const l of b)lines.push('+'+l);
  return {diff:lines.join('\n'),added:b.length,removed:a.length};
}
function runDiff(origFile,newFile,rel,origText,newText){
  return new Promise((resolve)=>{
    const fallback=()=>{
      let a=origText,b=newText;
      try{if(a===undefined||a===null)a=readFileSync(origFile,'utf8');}catch{a='';}
      try{if(b===undefined||b===null)b=readFileSync(newFile,'utf8');}catch{b='';}
      resolve(synthDiff(a,b,rel));
    };
    execFile('diff',['-u',origFile,newFile],(err,so,se)=>{
      if(!err){
        // diff says identical; trust content comparison instead
        if(String(origText||'')===String(newText||''))resolve({diff:'',added:0,removed:0});
        else fallback();
        return;
      }
      const text=String(so||'');
      if(err.code===1&&text.trim()){
        let added=0,removed=0;
        for(const line of text.split('\n')){
          if(line.startsWith('+++')||line.startsWith('---'))continue;
          if(line.startsWith('+'))added++;
          else if(line.startsWith('-'))removed++;
        }
        resolve({diff:text,added,removed});
        return;
      }
      fallback();
    });
  });
}
<<<END>>>
<<<SEARCH>>>
function nodeCheck(file){
  return new Promise((resolve)=>{
    execFile(process.execPath,['--check',file],(err,so,se)=>{
      if(!err)return resolve({ok:true,output:''});
      resolve({ok:false,output:String((se||'')+(so||'')||err.message||err)});
    });
  });
}
<<<REPLACE>>>
function nodeCheck(file){
  return new Promise((resolve)=>{
    execFile(process.execPath,['--check',file],(err,so,se)=>{
      if(!err)return resolve({ok:true,output:''});
      resolve({ok:false,output:String((se||'')+(so||'')||err.message||err)});
    });
  });
}
// .js files that use ESM syntax must be checked as modules, otherwise node --check
// parses them as CommonJS and reports false syntax errors.
async function nodeCheckSmart(file,text){
  const lower=String(file).toLowerCase();
  if(lower.endsWith('.mjs'))return nodeCheck(file);
  const esm=/^[ \t]*(import|export)[\s{*('"]/m.test(String(text||''));
  if(!esm||!lower.endsWith('.js'))return nodeCheck(file);
  const tmp=join(tmpdir(),'evo-check-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8)+'.mjs');
  try{
    writeFileSync(tmp,String(text||''));
    const res=await nodeCheck(tmp);
    return res;
  }catch(e){
    return nodeCheck(file);
  }finally{
    try{rmSync(tmp,{force:true});}catch{}
  }
}
<<<END>>>
<<<SEARCH>>>
import {execFile} from 'child_process';
<<<REPLACE>>>
import {execFile} from 'child_process';
import {tmpdir} from 'os';
<<<END>>>
<<<SEARCH>>>
    const changed=Array.from(new Set(applied.filter((a)=>a.ok).map((a)=>a.path)));
    checks=[];
    let syntaxOk=true;
    for(const rel of changed){
      if(!/\.(js|mjs)$/i.test(rel))continue;
      const dst=join(outDir,rel);
      mkdirSync(dirname(dst),{recursive:true});
      writeFileSync(dst,work[rel]);
      const res=await nodeCheck(dst);
      checks.push({path:rel,ok:res.ok,output:res.output});
      if(!res.ok)syntaxOk=false;
    }
<<<REPLACE>>>
    const changed=Array.from(new Set(applied.filter((a)=>a.ok).map((a)=>a.path)));
    checks=[];
    let syntaxOk=true;
    for(const rel of changed){
      if(!/\.(js|mjs)$/i.test(rel))continue;
      const dst=join(outDir,rel);
      mkdirSync(dirname(dst),{recursive:true});
      writeFileSync(dst,work[rel]);
      const res=await nodeCheckSmart(dst,work[rel]);
      checks.push({path:rel,ok:res.ok,output:res.output});
      if(!res.ok)syntaxOk=false;
    }
<<<END>>>
<<<SEARCH>>>
    if(!blocks.length){
      setStage(meta,'selfhealing',0.55,'no patch block parsed (round '+round+')');
<<<REPLACE>>>
    const noOp=blocks.length>0&&applied.length>0&&applied.every((a)=>a.ok)&&
      changedNothing(work,readFiles);
    if(resp.finish_reason==='length'){
      setStage(meta,'selfhealing',0.6,'response truncated (finish_reason=length)');
      messages.push({role:'assistant',content:assistantText});
      messages.push({role:'user',content:'上一次输出被 max_tokens 截断。请输出更短的 PLAN，并只输出必要的补丁块。'});
      continue;
    }
    if(noOp){
      setStage(meta,'selfhealing',0.6,'patch produced no effective change');
      messages.push({role:'assistant',content:assistantText});
      messages.push({role:'user',content:'你的补丁没有产生任何实质改动（替换后内容与原文相同）。请给出真正修复缺陷的补丁块。'});
      continue;
    }
    if(!blocks.length){
      setStage(meta,'selfhealing',0.55,'no patch block parsed (round '+round+')');
<<<END>>>
<<<SEARCH>>>
function applyBlocks(blocks,work,allowed){
<<<REPLACE>>>
function changedNothing(work,readFiles){
  for(const f of readFiles){
    if(work[f.path]!==f.text)return false;
  }
  return true;
}

function applyBlocks(blocks,work,allowed){
<<<END>>>
<<<SEARCH>>>
      d=await runDiff(orig,overlay,rel);
<<<REPLACE>>>
      d=await runDiff(orig,overlay,rel,origText,newText);
<<<END>>>
<<<SEARCH>>>
    diffs.push(d.diff);
    fileStats.push({path:rel,added:d.added,removed:d.removed,newFile:added});
<<<REPLACE>>>
    let text=d.diff;
    if(!text||!text.trim()){
      text=synthDiff(origText,newText,rel).diff;
      d.added=synthDiff(origText,newText,rel).added;
      d.removed=synthDiff(origText,newText,rel).removed;
    }
    diffs.push(text);
    fileStats.push({path:rel,added:d.added,removed:d.removed,newFile:added});
<<<END>>>
<<<SEARCH>>>
      const {asset,issue}=picked;
      const parent=body.parent&&String(body.parent)!=='base'?String(body.parent):(body.parent==='base'?'base':'base');
      if(parent!=='base'&&!loadMeta(parent)){sendJson(res,404,{error:'parent generation not found: '+parent});return true;}
      const genId=assetId+'-g'+(issue.gen||(issue.id||'x'))+'-'+Date.now().toString(36);
      const meta={
        genId,
        assetId,
        issueId:issue.id,
        gen:issue.gen||((asset.roadmap||[]).find((r)=>r&&r.issue===issue.id)||{}).gen||1,
<<<REPLACE>>>
      const {asset,issue}=picked;
      const parent=body.parent?String(body.parent):'base';
      if(parent!=='base'&&!loadMeta(parent)){sendJson(res,404,{error:'parent generation not found: '+parent});return true;}
      const genNum=Number(issue.gen)||Number(((asset.roadmap||[]).find((r)=>r&&r.issue===issue.id)||{}).gen)||1;
      const clean=(s)=>String(s==null?'':s).replace(/[^A-Za-z0-9_-]+/g,'_').replace(/^_+|_+$/g,'')||'x';
      const genId=clean(assetId)+'-g'+genNum+'-'+Date.now().toString(36);
      const meta={
        genId,
        assetId,
        issueId:issue.id,
        gen:genNum,
<<<END>>>
<<<SEARCH>>>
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
      saveMeta(m);
      audit('promote',{genId:id,backupDir,promoted});
      sendJson(res,200,{ok:true,promoted,backupDir:relative(EVO_DIR,backupDir)});
      return true;
<<<REPLACE>>>
      const ts=Date.now().toString(36);
      const backupDir=normalize(join(BACKUP_ROOT,ts));
      mkdirSync(backupDir,{recursive:true});
      const promoted=[];
      const newFiles=[];
      for(const rel of files){
        const r=safeRel(rel);
        if(!r){sendJson(res,400,{error:'illegal path: '+rel});return true;}
        const src=normalize(join(genDir(id),'files',r));
        const dst=normalize(join(ROOT,r));
        if(!within(ROOT,dst)||!within(EVO_DIR,src)){sendJson(res,400,{error:'path outside sandbox: '+rel});return true;}
        if(!existsSync(src)){sendJson(res,409,{error:'overlay file missing: '+rel});return true;}
        const bak=normalize(join(backupDir,r));
        mkdirSync(dirname(bak),{recursive:true});
        if(existsSync(dst)){
          copyFileSync(dst,bak);
        }else{
          newFiles.push(r);
          writeFileSync(bak+'.absent','');
        }
        mkdirSync(dirname(dst),{recursive:true});
        copyFileSync(src,dst);
        promoted.push(r);
      }
      m.promoted={at:nowIso(),backupDir,newFiles};
      saveMeta(m);
      audit('promote',{genId:id,backupDir,promoted});
      sendJson(res,200,{ok:true,promoted,backupDir,backupDirRel:relative(EVO_DIR,backupDir),newFiles});
      return true;
<<<END>>>
<<<SEARCH>>>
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
<<<REPLACE>>>
      const restored=[];
      const removed=[];
      const bd=m.promoted&&m.promoted.backupDir;
      if(bd&&existsSync(bd)){
        for(const rel of (m.files||[])){
          const r=safeRel(rel);
          if(!r)continue;
          const src=normalize(join(bd,r));
          const dst=normalize(join(ROOT,r));
          if(!within(ROOT,dst)||!within(bd,src))continue;
          if(existsSync(src)){
            mkdirSync(dirname(dst),{recursive:true});
            copyFileSync(src,dst);
            restored.push(r);
          }else if(existsSync(src+'.absent')){
            try{rmSync(dst,{force:true});removed.push(r);}catch{}
          }
        }
      }
<<<END>>>
<<<SEARCH>>>
      audit('rollback',{genId:id,restored,promoted:!!bd});
      sendJson(res,200,{ok:true,restored});
<<<REPLACE>>>
      audit('rollback',{genId:id,restored,removed,promoted:!!bd});
      sendJson(res,200,{ok:true,restored,removed});
<<<END>>>
<<<SEARCH>>>
export function resolveEvoPath(pathname){
  if(typeof pathname!=='string')return null;
  const m=/^\/frontend\/evo\/([A-Za-z0-9_-]+)\/(.*)$/.exec(pathname);
  if(!m)return null;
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
}
<<<REPLACE>>>
export function resolveEvoPath(pathname){
  if(typeof pathname!=='string')return null;
  const m=/^\/frontend\/evo\/([A-Za-z0-9_-]+)\/(.