PLAN：
1. nodeCheck 改为 spawn(process.execPath,['--input-type=module','--check'])，文件内容经 stdin 传入，按退出码判定（修复 ESM 语法闸门失效）。
2. runDiff 的 diff 命令加 `--label a/<rel> --label b/<rel>`，保证 meta.diff 文件头符合规格。
3. resolveEvoPath 不再用 within(ROOT,...) 判定覆盖层，改用 realpathSync 归一化后的 existsSync 判定，规避 macOS /tmp 与 /private/tmp 符号链接差异。
4. 顺带修 genId：gen 取该资产已有世代数+1 的数字。

<<<PATCH tools/evolution-api.mjs>>>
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
  // node v22 的 `node --check foo.js` 对含 ESM 语法的 .js 有 bug（语法错误也返回 0），
  // 必须用 --input-type=module --check 并把文件内容经 stdin 传入，按退出码判定。
  return new Promise((resolve)=>{
    let text;
    try{
      text=readFileSync(file);
    }catch(e){
      resolve({ok:false,output:'cannot read file for check: '+String((e&&e.message)||e)});
      return;
    }
    const child=spawn(process.execPath,['--input-type=module','--check']);
    let out='';
    child.stdout.on('data',(c)=>{out+=String(c);});
    child.stderr.on('data',(c)=>{out+=String(c);});
    child.on('error',(e)=>{resolve({ok:false,output:String((e&&e.message)||e)});});
    child.on('close',(code)=>{
      if(code===0)resolve({ok:true,output:''});
      else resolve({ok:false,output:(out||('node --check exited with code '+code))});
    });
    child.stdin.on('error',()=>{});
    child.stdin.end(text);
  });
}
<<<END>>>
<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
    execFile('diff',['-u',origFile,newFile],(err,so,se)=>{
<<<REPLACE>>>
    execFile('diff',['-u','--label','a/'+rel,'--label','b/'+rel,origFile,newFile],(err,so,se)=>{
<<<END>>>
<<<PATCH tools/evolution-api.mjs>>>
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
<<<END>>>
<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
      const genId=assetId+'-g'+(issue.gen||(issue.id||'x'))+'-'+Date.now().toString(36);
      const meta={
        genId,
        assetId,
        issueId:issue.id,
        gen:issue.gen||((asset.roadmap||[]).find((r)=>r&&r.issue===issue.id)||{}).gen||1,
<<<REPLACE>>>
      const genNum=allMetas().filter((m)=>m.assetId===assetId).length+1;
      const genId=assetId+'-g'+genNum+'-'+Date.now().toString(36);
      const meta={
        genId,
        assetId,
        issueId:issue.id,
        gen:genNum,
<<<END>>>

DONE