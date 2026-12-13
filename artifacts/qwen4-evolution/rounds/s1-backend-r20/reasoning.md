PLAN: 修复 parsePatches（两段式解析，多组 SEARCH/REPLACE），保存 raw/reasoning_chars/latency_ms 数字，0 块时回喂协议示例。RE_BLOCK 未定义是根因——需定义正则或改为手写切分。

我用手写切分实现，避免正则。

parsePatches(text):
- 找 OPEN('PATCH') 出现位置，从每个位置开始，取到下一个 MK('END') 之后（或文本尾）作为块体。
- 块体首行：去掉开头的 '>' 或 '>>' 或空白 → 路径。
- 块体内按 MK('SEARCH') 切分。

实现：

```js
function stripFence(s){
  let t=String(s);
  const lines=t.split('\n');
  if(lines.length&&/^```/.test(lines[0].trim()))lines.shift();
  if(lines.length&&/^```/.test(lines[lines.length-1].trim()))lines.pop();
  return lines.join('\n');
}
function trimOne(s){
  let t=String(s);
  if(t.startsWith('\n'))t=t.slice(1);
  if(t.endsWith('\n'))t=t.slice(0,-1);
  return t;
}
function parsePatches(text){
  const src=String(text||'');
  const blocks=[];
  const openTok=OPEN('PATCH');
  let pos=0;
  while(true){
    const i=src.indexOf(openTok,pos);
    if(i<0)break;
    let j=src.indexOf(MK('END'),i);
    let body;
    if(j<0){body=src.slice(i+openTok.length);}
    else{body=src.slice(i+openTok.length,j);}
    pos=(j<0)?src.length:j+MK('END').length;
    // first line = path
    let nl=body.indexOf('\n');
    const head=(nl<0)?body:body.slice(0,nl);
    const rest=(nl<0)?'':body.slice(nl+1);
    let path=head.replace(/^\s*>+/,'').replace(/\s+$/,'').trim();
    // strip quotes/backticks
    path=path.replace(/^["'`]+/,'').replace(/["'`]+$/,'').trim();
    const groups=[];
    const sTok=MK('SEARCH'), rTok=MK('REPLACE');
    let k=0;
    while(true){
      const a=rest.indexOf(sTok,k);
      if(a<0)break;
      let b=rest.indexOf(rTok,a+sTok.length);
      let search,replace;
      if(b<0){search=rest.slice(a+sTok.length);replace='';}
      else{search=rest.slice(a+sTok.length,b);
        let c=rest.indexOf(sTok,b+rTok.length);
        replace=(c<0)?rest.slice(b+rTok.length):rest.slice(b+rTok.length,c);
      }
      groups.push({search:stripFence(trimOne(search)),replace:stripFence(trimOne(replace))});
      k=(rest.indexOf(sTok,b+rTok.length)>=0)?rest.indexOf(sTok,b+rTok.length):rest.length;
    }
    if(path&&groups.length)blocks.push({path,groups});
  }
  ...
}
```

Careful: k loop. Let me restructure: find all SEARCH positions first.

```js
const sIdx=[];
for(let a=rest.indexOf(sTok);a>=0;a=rest.indexOf(sTok,a+1))sIdx.push(a);
for(let n=0;n<sIdx.length;n++){
  const a=sIdx[n];
  const b=rest.indexOf(rTok,a+sTok.length);
  const next=(n+1<sIdx.length)?sIdx[n+1]:rest.length;
  let search,replace;
  if(b<0||b>next){search=rest.slice(a+sTok.length,next);replace='';}
  else{search=rest.slice(a+sTok.length,b);replace=rest.slice(b+rTok.length,next);}
  ...
}
```
Hmm if b<0 then search should go to next. Fine.

Also blocks with path but no groups: still record? For "0 blocks parsed" detection, we want blocks with groups. But if path present and no groups, treat as no block. Keep as is.

summary: text before first OPEN('PATCH').

Also applyBlocks needs updating for groups. And pipeline: blocks now have groups; count total groups.

Also need raw/reasoning_chars in attempts, latency_ms number. callQwen should return reasoning_chars and latency measured outside.

Also 0-block feedback message with protocol example.

Let me write patches.

Patch 1: replace parsePatches function block (including the comment line above? The comment "// 两段式解析..." is near markers). I'll replace the parsePatches function.

Patch 2: applyBlocks to iterate groups.

Patch 3: callQwen return reasoning_chars.

Patch 4: pipeline attempt recording + 0-block message.

Let me write exact SEARCH texts from the file.

callQwen return line:
```
    return {content,finish_reason:choice.finish_reason||null,usage:data.usage||null,latency_ms:null};
```
Replace with including reasoning_chars:
```
    const reasoning=typeof msg.reasoning_content==='string'?msg.reasoning_content:'';
    return {content,finish_reason:choice.finish_reason||null,usage:data.usage||null,latency_ms:null,reasoning_chars:reasoning.length};
```

Pipeline attempt:
```
    const att={n:round,latency_ms:Date.now()-t0,finish_reason:resp.finish_reason,usage:resp.usage,applied,check:{ok:false,output:''},blocks:blocks.length};
```
Replace with:
```
    const att={n:round,latency_ms:Math.max(0,Number(Date.now()-t0)||0),finish_reason:resp.finish_reason,usage:resp.usage,applied,check:{ok:false,output:''},blocks:blocks.length,groups:blocks.reduce((s,b)=>s+b.groups.length,0),reasoning_chars:resp.reasoning_chars||0,raw:String(assistantText||'').slice(0,60000)};
```

Also error attempt: add raw/reasoning_chars/latency number.

0-block message:
```
    if(!blocks.length){
      setStage(meta,'selfhealing',0.55,'no patch block parsed (round '+round+')');
      messages.push({role:'assistant',content:assistantText});
      messages.push({role:'user',content:'你没有输出任何 '+MK('PATCH')+' 块。请只输出补丁块，路径相对仓库根，SEARCH 必须逐字唯一。'});
      continue;
    }
```
Replace with protocol example message.

Also `const {blocks,summary}=parsePatches(assistantText);` fine.

Also the error-attempt push:
```
      const att={n:round,latency_ms:Date.now()-t0,finish_reason:'error',usage:null,applied:[],check:{ok:false,output:String((e&&e.message)||e)},error:String((e&&e.message)||e)};
```
Add raw.

Now applyBlocks new version:

```js
function applyBlocks(blocks,work,allowed){
  const applied=[];
  for(const b of blocks){
    const rel=safeRel(b.path);
    if(!rel){for(const g of (b.groups||[]))applied.push({path:b.path,ok:false,err:'illegal path'});continue;}
    if(!allowed.has(rel)){for(const g of (b.groups||[]))applied.push({path:rel,ok:false,err:'path not in whitelist'});continue;}
    if(!(rel in work)){for(const g of (b.groups||[]))applied.push({path:rel,ok:false,err:'file not read'});continue;}
    for(const g of (b.groups||[])){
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
      work[rel]=cur.replace(needle,String(g.replace||''));
      applied.push({path:rel,ok:true});
    }
  }
  return applied;
}
```

Note: `cur.replace(needle, ...)` — needle is a string, replace with string replacement; `$&` patterns in replacement string could be an issue. Use function replacement: `cur.replace(needle,()=>String(g.replace||''))`. Good improvement.

Now write the patches. Also need to ensure no literal markers in output — I use MK().

Careful: in the 0-block feedback message I include a protocol example built with MK.

Let me write it.

Also `RE_ANY_BLOCK` removed — it was only used in parsePatches. Good.

Now the summary computation: text before first OPEN('PATCH').

Write final patch blocks.

One more: the file has `const escRe=...` unused; fine.

Also need to double-check: `OPEN('PATCH')` = '<<<PATCH'. indexOf works.

Edge: block head may be `<<<PATCH tools/x.mjs` — head after removing openTok is ' tools/x.mjs'. Good.

Also handle case where model writes `<<<PATCH` then newline then path? Tolerate: if head has no path (empty after strip) and rest's first line looks like a path... skip, keep simple but add: if path empty, check first line of rest.

I'll add small tolerance.

Now output.