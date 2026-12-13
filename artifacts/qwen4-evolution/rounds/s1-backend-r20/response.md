PLAN:
1. 重写 parsePatches 为两段式：先按 `<<<PATCH` … `<<<END>>>` 切块（容忍无 CLOSE），再在块体内按 SEARCH/REPLACE 循环切多组，去掉首尾换行与 ``` 围栏。
2. applyBlocks 改为遍历每组，用函数式 replace 避免 `$&` 展开。
3. callQwen 返回 reasoning_chars；每个 attempt 保存 raw（截断 60000）、reasoning_chars、数字 latency_ms。
4. 0 块时回喂含协议示例的提示，明确禁止代码围栏与 unified diff。

<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
// ---- patch parsing / applying ----
function parsePatches(text){
  const blocks=[];
  RE_BLOCK.lastIndex=0;
  let m;
  while((m=RE_BLOCK.exec(text))!==null){
    blocks.push({path:String(m[1]||'').trim(),search:m[2],replace:m[3]});
    if(m.index===RE_BLOCK.lastIndex)RE_BLOCK.lastIndex++;
  }
  RE_ANY_BLOCK.lastIndex=0;
  const first=RE_ANY_BLOCK.exec(text);
  const summary=(first?text.slice(0,first.index):text).trim();
  return {blocks,summary};
}

function applyBlocks(blocks,work,allowed){
  const applied=[];
  for(const b of blocks){
    const rel=safeRel(b.path);
    if(!rel){applied.push({path:b.path,ok:false,err:'illegal path'});continue;}
    if(!allowed.has(rel)){applied.push({path:rel,ok:false,err:'path not in whitelist'});continue;}
    if(!(rel in work)){applied.push({path:rel,ok:false,err:'file not read'});continue;}
    const cur=work[rel];
    const needle=String(b.search||'');
    if(!needle){applied.push({path:rel,ok:false,err:'empty SEARCH'});continue;}
    let count=0,idx=-1;
    for(;;){
      const j=cur.indexOf(needle,idx+0);
      if(j<0)break;
      count++;idx=j+needle.length;
      if(count>2)break;
    }
    if(count!==1){applied.push({path:rel,ok:false,err:'SEARCH matched '+count+' times (need exactly 1)'});continue;}
    work[rel]=cur.replace(needle,String(b.replace||''));
    applied.push({path:rel,ok:true});
  }
  return applied;
}
<<<REPLACE>>>
// ---- patch parsing / applying ----
// 容忍内容被 ``` 围栏包裹：去掉首尾围栏行。
function stripFence(s){
  const lines=String(s).split('\n');
  if(lines.length&&/^ {0,3}`{3,}/.test(lines[0]))lines.shift();
  if(lines.length&&/^ {0,3}`{3,}\s*$/.test(lines[lines.length-1]))lines.pop();
  return lines.join('\n');
}
// 去掉首尾各一个换行。
function trimOneNewline(s){
  let t=String(s);
  if(t.startsWith('\n'))t=t.slice(1);
  if(t.endsWith('\n'))t=t.slice(0,-1);
  return t;
}
function cleanPath(head){
  let p=String(head||'').replace(/^\s*>+/,'').trim();
  p=p.replace(/^["'`]+/,'').replace(/["'`]+$/,'').trim();
  p=p.split(/\s+/)[0]||'';
  return p;
}
// 两段式解析：先切 PATCH 块（容忍块尾无 END），再在块内切多组 SEARCH/REPLACE。
function parsePatches(text){
  const src=String(text||'');
  const blocks=[];
  const openTok=OPEN('PATCH');
  const endTok=MK('END');
  const sTok=MK('SEARCH');
  const rTok=MK('REPLACE');
  const firstOpen=src.indexOf(openTok);
  const summary=(firstOpen>=0?src.slice(0,firstOpen):src).trim();
  let pos=0;
  for(;;){
    const i=src.indexOf(openTok,pos);
    if(i<0)break;
    const j=src.indexOf(endTok,i+openTok.length);
    const body=(j<0)?src.slice(i+openTok.length):src.slice(i+openTok.length,j);
    pos=(j<0)?src.length:j+endTok.length;
    let nl=body.indexOf('\n');
    let head=(nl<0)?body:body.slice(0,nl);
    let rest=(nl<0)?'':body.slice(nl+1);
    let path=cleanPath(head);
    if(!path){
      // 容忍路径写在下一行
      const nl2=rest.indexOf('\n');
      const cand=cleanPath(nl2<0?rest:rest.slice(0,nl2));
      if(cand&&!cand.includes(sTok)){
        path=cand;
        rest=nl2<0?'':rest.slice(nl2+1);
      }
    }
    const groups=[];
    const sIdx=[];
    for(let a=rest.indexOf(sTok);a>=0;a=rest.indexOf(sTok,a+1))sIdx.push(a);
    for(let n=0;n<sIdx.length;n++){
      const a=sIdx[n];
      const next=(n+1<sIdx.length)?sIdx[n+1]:rest.length;
      const b=rest.indexOf(rTok,a+sTok.length);
      let search,replace;
      if(b<0||b>next){
        search=rest.slice(a+sTok.length,next);
        replace='';
      }else{
        search=rest.slice(a+sTok.length,b);
        replace=rest.slice(b+rTok.length,next);
      }
      groups.push({search:stripFence(trimOneNewline(search)),replace:stripFence(trimOneNewline(replace))});
    }
    if(path&&groups.length)blocks.push({path,groups});
  }
  return {blocks,summary};
}

function applyBlocks(blocks,work,allowed){
  const applied=[];
  for(const b of blocks){
    const groups=b.groups||[];
    const rel=safeRel(b.path);
    if(!rel){for(let i=0;i<groups.length;i++)applied.push({path:b.path,ok:false,err:'illegal path'});continue;}
    if(!allowed.has(rel)){for(let i=0;i<groups.length;i++)applied.push({path:rel,ok:false,err:'path not in whitelist'});continue;}
    if(!(rel in work)){for(let i=0;i<groups.length;i++)applied.push({path:rel,ok:false,err:'file not read'});continue;}
    for(const g of groups){
      const cur=work[rel];
      const needle=String(g.search||'');
      if(!needle){applied.push({path:rel,ok:false,err:'empty SEARCH'});continue;}
      let count=0,idx=0;
      for(;;){
        const j=cur.indexOf(needle,idx);
        if(j<0)break;
        count++;idx=j+needle.length;
        if(count>2)break;
      }
      if(count!==1){applied.push({path:rel,ok:false,err:'SEARCH matched '+count+' times (need exactly 1)'});continue;}
      const rep=String(g.replace||'');
      work[rel]=cur.replace(needle,()=>rep);
      applied.push({path:rel,ok:true});
    }
  }
  return applied;
}
<<<END>>>
<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
    return {content,finish_reason:choice.finish_reason||null,usage:data.usage||null,latency_ms:null};
<<<REPLACE>>>
    const reasoning=typeof msg.reasoning_content==='string'?msg.reasoning_content:'';
    return {content,finish_reason:choice.finish_reason||null,usage:data.usage||null,latency_ms:null,reasoning_chars:reasoning.length};
<<<END>>>
<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
      const att={n:round,latency_ms:Date.now()-t0,finish_reason:'error',usage:null,applied:[],check:{ok:false,output:String((e&&e.message)||e)},error:String((e&&e.message)||e)};
<<<REPLACE>>>
      const att={n:round,latency_ms:Math.max(0,Number(Date.now()-t0)||0),finish_reason:'error',usage:null,applied:[],check:{ok:false,output:String((e&&e.message)||e)},error:String((e&&e.message)||e),reasoning_chars:0,raw:String(assistantText||'').slice(0,60000)};
<<<END>>>
<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
    const att={n:round,latency_ms:Date.now()-t0,finish_reason:resp.finish_reason,usage:resp.usage,applied,check:{ok:false,output:''},blocks:blocks.length};
<<<REPLACE>>>
    const att={n:round,latency_ms:Math.max(0,Number(Date.now()-t0)||0),finish_reason:resp.finish_reason,usage:resp.usage,applied,check:{ok:false,output:''},blocks:blocks.length,groups:blocks.reduce((s,b)=>s+(b.groups?b.groups.length:0),0),reasoning_chars:resp.reasoning_chars||0,raw:String(assistantText||'').slice(0,60000)};
<<<END>>>
<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
    if(!blocks.length){
      setStage(meta,'selfhealing',0.55,'no patch block parsed (round '+round+')');
      messages.push({role:'assistant',content:assistantText});
      messages.push({role:'user',content:'你没有输出任何 '+MK('PATCH')+' 块。请只输出补丁块，路径相对仓库根，SEARCH 必须逐字唯一。'});
      continue;
    }
<<<REPLACE>>>
    if(!blocks.length){
      setStage(meta,'selfhealing',0.55,'no patch block parsed (round '+round+')');
      const example=[
        '你没有输出任何可解析的 '+MK('PATCH')+' 块。',
        '不要使用 markdown 代码围栏，不要输出 unified diff（@@ 行、--- / +++ 行），只输出下面的纯文本协议：',
        '',
        'PLAN: 一到八行中文说明',
        '',
        MK('PATCH')+' frontend/js/tiger.js',
        MK('SEARCH'),
        '原文片段（与文件逐字一致，且在文件中只出现一次）',
        MK('REPLACE'),
        '替换后的内容',
        MK('SEARCH'),
        '同一文件里的第二处原文',
        MK('REPLACE'),
        '第二处替换后的内容',
        MK('END'),
        '',
        '注意：一个 '+MK('PATCH')+' 块里可以有多组 '+MK('SEARCH')+'/'+MK('REPLACE')+'；',
        '标记必须独占一行、逐字如上（三个小于号 + 单词 + 两个大于号）；路径相对仓库根。',
      ].join('\n');
      messages.push({role:'assistant',content:assistantText});
      messages.push({role:'user',content:example});
      continue;
    }
<<<END>>>
<<<END>>>

DONE