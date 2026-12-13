PLAN（≤8 行）
1. nodeCheck 改为 spawn(process.execPath,['--input-type=module','--check'])，文件内容走 stdin，按退出码判定（.js/.mjs 同处理），修掉 node v22 对 ESM 的 --check 假通过。
2. runDiff 加 `--label a/<rel> --label b/<rel>`；新增文件的合成 diff 头也改成 a/<rel> / b/<rel>。
3. resolveEvoPath 不再用 within(ROOT,...) 判定覆盖层；改用 realpathSync 归一化后比较 GEN_ROOT 与覆盖层文件，/tmp→/private/tmp 符号链接不再影响。
4. genId 的 gen 改为数字：roadmap.gen 优先，否则该资产已有世代数 +1。
5. 其余逻辑不动；static-server.mjs 的两处改动已在位，无需再改。

<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
import {readFileSync,writeFileSync,existsSync,mkdirSync,readdirSync,rmSync,copyFileSync,statSync} from 'fs';
<<<REPLACE>>>
import {readFileSync,writeFileSync,existsSync,mkdirSync,readdirSync,rmSync,copyFileSync,statSync,realpathSync} from 'fs';
<<<END>>>
<<<SEARCH>>>
import {execFile} from 'child_process';
<<<REPLACE>>>
import {execFile,spawn} from 'child_process';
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
// node v22 的 `node --check file.js` 对含 ESM 语法的 .js 有 bug（语法错误也退出 0）。
// 统一改用 `node --input-type=module --check`，把文件内容经 stdin 喂进去，按退出码判定。
function nodeCheck(file){
  return new Promise((resolve)=>{
    let text='';
    try{text=readFileSync(file,'utf8');}
    catch(e){return resolve({ok:false,output:String((e&&e.message)||e)});}
    let child;
    try{
      child=spawn(process.execPath,['--input-type=module','--check'],{stdio:['pipe','pipe','pipe']});
    }catch(e){
      return resolve({ok:false,output:String((e&&e.message)||e)});
    }
    let out='';
    let settled=false;
    const done=(r)=>{if(settled)return;settled=true;clearTimeout(timer);resolve(r);};
    const timer=setTimeout(()=>{
      try{child.kill('SIGKILL');}catch{}
      done({ok:false,output:(out||'')+'\nnode --check timed out'});
    },60000);
    child.stdout.on('data',(d)=>{out+=String(d);});
    child.stderr.on('data',(d)=>{out+=String(d);});
    child.on('error',(e)=>{done({ok:false,output:String((e&&e.message)||e)});});
    child.on('close',(code)=>{
      if(code===0)done({ok:true,output:''});
      else done({ok:false,output:out||('node --check exited with code '+code)});
    });
    child.stdin.on('error',()=>{});
    child.stdin.end(text);
  });
}
<<<END>>>
<<<SEARCH>>>
    execFile('diff',['-u',origFile,newFile],(err,so,se)=>{
<<<REPLACE>>>
    execFile('diff',['-u','--label','a/'+rel,'--label','b/'+rel,origFile,newFile],(err,so,se)=>{
<<<END>>>
<<<SEARCH>>>
      d={diff:['--- /dev/null','+++ b/'+rel,'@@ -0,0 +1,'+lines.length+' @@'].concat(lines.map((l)=>'+'+l)).join('\n'),added:lines.length,removed:0};
<<<REPLACE>>>
      d={diff:['--- a/'+rel,'+++ b/'+rel,'@@ -0,0 +1,'+lines.length+' @@'].concat(lines.map((l)=>'+'+l)).join('\n'),added:lines.length,removed:0};
<<<END>>>
<<<SEARCH>>>
      const genId=assetId+'-g'+(issue.gen||(issue.id||'x'))+'-'+Date.now().toString(36);
      const meta={
        genId,
        assetId,
        issueId:issue.id,
        gen:issue.gen||((asset.roadmap||[]).find((r)=>r&&r.issue===issue.id)||{}).gen||1,
<<<REPLACE>>>
      const prior=allMetas().filter((m)=>m.assetId===assetId);
      const roadmapGen=(asset.roadmap||[]).find((r)=>r&&r.issue===issue.id)||{};
      const roadmapNum=Number(roadmapGen.gen);
      const gen=(Number.isFinite(roadmapNum)&&roadmapNum>0)?roadmapNum:(prior.length+1);
      const genId=assetId+'-g'+gen+'-'+Date.now().toString(36);
      const meta={
        genId,
        assetId,
        issueId:issue.id,
        gen,
<<<END>>>
<<<SEARCH>>>
export function resolveEvoPath(pathname){
  if(typeof pathname!=='string')return null;
  const m=/^\/frontend\/evo\/([A-Za-z0-9_-]+)\/(.*)$/.exec(pathname);
  if(!m)return null;
  const genId=m[1];
  let rel=m[2]||'';
  rel=(!rel||rel==='/')?'tiger.html':String(rel).replace(/^\/+/,'');
  rel='frontend/'+rel;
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
// macOS 上 /tmp 是 /private/tmp 的符号链接：词法路径比较会误判，
// 所以 containment 一律在 realpath 归一化之后做。
function realPath(p){
  try{return realpathSync(p);}catch{return normalize(String(p));}
}
const ROOT_REAL=realPath(ROOT);
const GEN_REAL=realPath(GEN_ROOT);
function underReal(parent,target){
  const r=relative(parent,target);
  return !!r&&r!==''&&!r.startsWith('..')&&!/^([A-Za-z]:)?[/\\]$/.test(r);
}

export function resolveEvoPath(pathname){
  if(typeof pathname!=='string')return null;
  const m=/^\/frontend\/evo\/([A-Za-z0-9_-]+)\/(.*)$/.exec(pathname);
  if(!m)return null;
  const genId=m[1];
  let rel=m[2]||'';
  rel=(!rel||rel==='/')?'tiger.html':String(rel).replace(/^\/+/,'');
  rel='frontend/'+rel;
  rel=safeRel(rel);
  if(!rel)return null;
  const repoFile=join(ROOT_REAL,rel);
  const overlay=normalize(join(GEN_REAL,genId,'files',rel));
  // 词法防穿越（相对 generations 根）
  const lexical=relative(normalize(GEN_ROOT),normalize(join(GEN_ROOT,genId,'files',rel)));
  if(!lexical||lexical.startsWith('..')||lexical==='')return null;
  if(genId!=='base'){
    try{
      if(existsSync(overlay)&&underReal(GEN_REAL,realPath(overlay))){
        return {genId,rel,file:overlay};
      }
    }catch(e){/* fall through to repo file */}
  }
  return {genId,rel,file:repoFile};
}
<<<END>>>
<<<END>>>

DONE