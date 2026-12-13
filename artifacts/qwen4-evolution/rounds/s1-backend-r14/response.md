PLAN
1) nodeCheck 改为 spawn(process.execPath,['--input-type=module','--check'])，文件内容写 stdin，用退出码判定（修 ESM 检查 bug）。
2) runDiff 加 `--label a/<rel> --label b/<rel>`，diff 头符合规格。
3) within() 用 realpathSync 归一化父/子路径，避免 macOS /tmp vs /private/tmp 误判；resolveEvoPath 不再用 within(ROOT,...) 判定覆盖层可用性。
4) genId 的 gen 改为该资产已有世代数+1（数字）。

<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
import {execFile} from 'child_process';
<<<REPLACE>>>
import {execFile,spawn} from 'child_process';
<<<END>>>
<<<SEARCH>>>
function within(parent,target){const r=relative(parent,target);return r&&!r.startsWith('..')&&!/^([A-Za-z]:)?[/\\]$/.test(r);}
<<<REPLACE>>>
function realOf(p){try{return realpathSync(p);}catch{return normalize(p);}}
function within(parent,target){
  const r=relative(realOf(parent),realOf(target));
  return r&&!r.startsWith('..')&&!/^([A-Za-z]:)?[/\\]$/.test(r);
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
// NOTE: `node --check file.js` mis-reports success for ESM syntax on some node builds,
// so we always feed the source through stdin with --input-type=module and trust the exit code.
function nodeCheck(file){
  return new Promise((resolve)=>{
    let src='';
    try{src=readFileSync(file,'utf8');}catch(e){resolve({ok:false,output:'cannot read file: '+String((e&&e.message)||e)});return;}
    let child;
    try{
      child=spawn(process.execPath,['--input-type=module','--check'],{stdio:['pipe','pipe','pipe']});
    }catch(e){resolve({ok:false,output:'spawn failed: '+String((e&&e.message)||e)});return;}
    let out='';
    let done=false;
    const finish=(ok)=>{
      if(done)return;
      done=true;
      resolve({ok:!!ok,output:out});
    };
    child.stdout&&child.stdout.on('data',(c)=>{out+=String(c);});
    child.stderr&&child.stderr.on('data',(c)=>{out+=String(c);});
    child.on('error',(e)=>{out+=String((e&&e.message)||e);finish(false);});
    child.on('close',(code)=>{finish(code===0);});
    try{
      child.stdin.on('error',()=>{});
      child.stdin.end(src);
    }catch(e){
      out+=String((e&&e.message)||e);
      finish(false);
    }
  });
}
<<<END>>>
<<<SEARCH>>>
    execFile('diff',['-u',origFile,newFile],(err,so,se)=>{
<<<REPLACE>>>
    execFile('diff',['-u','--label','a/'+rel,'--label','b/'+rel,origFile,newFile],(err,so,se)=>{
<<<END>>>
<<<SEARCH>>>
      const genId=assetId+'-g'+(issue.gen||(issue.id||'x'))+'-'+Date.now().toString(36);
<<<REPLACE>>>
      const genNum=allMetas().filter((m)=>m&&m.assetId===assetId).length+1;
      const genId=assetId+'-g'+genNum+'-'+Date.now().toString(36);
<<<END>>>
<<<SEARCH>>>
        gen:issue.gen||((asset.roadmap||[]).find((r)=>r&&r.issue===issue.id)||{}).gen||1,
<<<REPLACE>>>
        gen:genNum,
<<<END>>>
<<<SEARCH>>>
  const overlay=normalize(join(GEN_ROOT,genId,'files',rel));
  if(!within(GEN_ROOT,overlay))return null;
  if(genId==='base'||!existsSync(overlay)||!within(ROOT,join(ROOT,rel))){
    return {genId,rel,file:join(ROOT,rel)};
  }
  return {genId,rel,file:overlay};
<<<REPLACE>>>
  const overlay=normalize(join(GEN_ROOT,genId,'files',rel));
  if(!within(GEN_ROOT,overlay))return null;
  // Do not gate overlay availability on within(ROOT,...): on macOS /tmp is a symlink to
  // /private/tmp, so lexical containment checks against ROOT can fail spuriously.
  if(genId==='base'||!existsSync(overlay)){
    return {genId,rel,file:join(ROOT,rel)};
  }
  return {genId,rel,file:overlay};
<<<END>>>
<<<END>>>

<<<PATCH tools/static-server.mjs>>>
<<<SEARCH>>>
  const evo=resolveEvoPath(pathname);
<<<REPLACE>>>
  const evo=resolveEvoPath(pathname);
<<<END>>>
<<<END>>>

（static-server.mjs 的两处接线已存在且正确，无需改动。）

DONE