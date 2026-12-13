PLAN:
1. cleanPath 去掉行尾闭合标记（模型常写 `<<<PATCH path>>>`），这是 path 变成 `tiger.js>>>` 的根因。
2. safeRel 同样剥离尾部 `>`，双保险。
3. resolveEvoPath 不再用字符串级 within 判定覆盖层，直接 statSync（safeRel 已防穿越），解决 /tmp vs /private/tmp。
4. 新增 sandboxOk（realpath 容错），promote/rollback 改用它。
5. promote 记录 created（新增文件），rollback 对新增文件做删除而非写空文件。
6. 多组 SEARCH/REPLACE 解析与 raw/reasoning_chars 上一轮已实现，保留。

<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
function within(parent,target){const r=relative(parent,target);return r&&!r.startsWith('..')&&!/^([A-Za-z]:)?[/\\]$/.test(r);}
<<<REPLACE>>>
function within(parent,target){const r=relative(parent,target);return r&&!r.startsWith('..')&&!/^([A-Za-z]:)?[/\\]$/.test(r);}
// realpath 容错版沙箱判定：macOS 上 /tmp 是 /private/tmp 的符号链接，
// 父目录与目标可能分别解析为不同前缀，字符串级比较会误判。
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
<<<END>>>
<<<SEARCH>>>
function safeRel(rel){
  if(typeof rel!=='string'||!rel)return null;
  let r=normalize(rel).replace(/\\/g,'/');
<<<REPLACE>>>
function safeRel(rel){
  if(typeof rel!=='string'||!rel)return null;
  // 容忍模型把闭合标记粘在路径尾部：frontend/js/tiger.js>>>
  let r=normalize(String(rel).replace(/(?:>>?>)+$/,'')).replace(/\\/g,'/');
<<<END>>>
<<<SEARCH>>>
function cleanPath(head){
  let p=String(head||'').replace(/^\s*>+/,'').trim();
  p=p.replace(/^["'`]+/,'').replace(/["'`]+$/,'').trim();
  p=p.split(/\s+/)[0]||'';
  return p;
}
<<<REPLACE>>>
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
<<<REPLACE>>>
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
<<<END>>>
<<<SEARCH>>>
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
<<<REPLACE>>>
  const overlay=normalize(join(GEN_ROOT,genId,'files',rel));
  // safeRel 已拒绝 '..'、绝对路径与盘符，因此这里不需要再做字符串级 within 判定；
  // macOS 上 EVO_DIR(/tmp/...) 与 ROOT(/private/tmp/...) 前缀不同，字符串级比较会误判覆盖层不可用。
  if(genId!=='base'){
    try{
      const st=statSync(overlay);
      if(st.isFile())return {genId,rel,file:overlay};
    }catch{}
  }
  return {genId,rel,file:join(ROOT,rel)};
}
<<<END>>>
<<<END>>>

DONE