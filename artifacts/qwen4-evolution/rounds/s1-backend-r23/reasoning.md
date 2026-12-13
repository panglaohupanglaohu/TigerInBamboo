The current file already has most fixes. Need to address 监工补充 4: parsePatches must handle multiple groups after END within same PATCH block, and count-check SEARCH occurrences.

Current parsePatches: for each PATCH open, finds next END, body between. Groups parsed from rest. But if the model outputs SEARCH/REPLACE/END/SEARCH/REPLACE/END..., the body stops at first END, so only first group captured. Fix: after END, continue scanning for more SEARCH until next PATCH open.

Also count check: count occurrences of MK('SEARCH') in src vs parsed groups; mismatch → parse failure.

Let me rewrite parsePatches:

```js
function parsePatches(text){
  const src=String(text||'');
  const openTok=OPEN('PATCH');
  const endTok=MK('END');
  const sTok=MK('SEARCH');
  const rTok=MK('REPLACE');
  const firstOpen=src.indexOf(openTok);
  const summary=(firstOpen>=0?src.slice(0,firstOpen):src).trim();
  const blocks=[];
  let pos=0;
  let cur=null;
  for(;;){
    const iOpen=src.indexOf(openTok,pos);
    const iSearch=src.indexOf(sTok,pos);
    if(iOpen<0&&iSearch<0)break;
    if(iOpen>=0&&(iSearch<0||iOpen<iSearch)){
      // new PATCH block: flush cur
      if(cur)blocks.push(cur);
      const j=src.indexOf(endTok,iOpen+openTok.length);
      let headEnd;
      // head is up to first newline
      const nl=src.indexOf('\n',iOpen+openTok.length);
      let head=(nl<0)?src.slice(iOpen+openTok.length):src.slice(iOpen+openTok.length,nl);
      let path=cleanPath(head);
      let restStart=(nl<0)?src.length:nl+1;
      if(!path){
        const nl2=src.indexOf('\n',restStart);
        const cand=cleanPath(nl2<0?src.slice(restStart):src.slice(restStart,nl2));
        if(cand&&!cand.includes(sTok)){path=cand;restStart=nl2<0?src.length:nl2+1;}
      }
      cur={path:path||'',groups:[],start:iOpen};
      pos=restStart;
      continue;
    }
    // SEARCH group
    if(!cur){
      // SEARCH before any PATCH header: skip (can't attribute)
      pos=iSearch+sTok.length;
      continue;
    }
    const nextSearch=src.indexOf(sTok,iSearch+sTok.length);
    const nextOpen=src.indexOf(openTok,iSearch+sTok.length);
    let segEnd=src.length;
    if(nextOpen>=0)segEnd=nextOpen;
    else if(nextSearch>=0)segEnd=nextSearch;
    const seg=src.slice(iSearch+sTok.length,segEnd);
    // strip trailing END marker(s)
    let body=seg;
    // remove endTok occurrences at end
    ...
```

Simpler: within seg, find rTok. search = before rTok, replace = after rTok, then strip trailing endTok (possibly with whitespace) from replace. Also strip fence.

Then count check: count SEARCH occurrences in src that are inside... hmm, spec says count MK('SEARCH') occurrences in original text vs parsed groups. But SEARCH before any PATCH header would be skipped. Let's count all occurrences and compare with total groups; if mismatch, mark parse failure. Actually if model writes SEARCH before any PATCH header, that's a parse failure anyway — good to flag.

Let me implement: totalSearch = count of sTok in src. groupsTotal = sum of blocks groups. If totalSearch !== groupsTotal → return {blocks:[], summary, parseError: 'expected N SEARCH groups, parsed M'}.

Then in pipeline, if parseError, treat like no blocks but with specific message. Let's add handling: if(!blocks.length) branch already exists; add parseError info into the message.

Also strip trailing END: replace may end with "\n<<<END>>>\n" or "<<<END>>>". Use regex or loop: trim trailing whitespace, if ends with endTok remove, repeat.

Also strip fence after removing END.

Let me write the new parsePatches and the pipeline change.

Pipeline change: after parsePatches, if parseError and no blocks → selfhealing with message including parseError. Current code: `if(!blocks.length){ ... }` — I'll modify to include parseError in the message and log.

Let me write PATCH blocks.

SEARCH 1: replace whole parsePatches function. Need exact text. I'll copy from provided file.

Also need to handle: after last group, trailing END. Fine.

Edge: segEnd when nextSearch exists but there's an END between — handled by stripping.

Also the case where a group's REPLACE contains the literal endTok? Unlikely.

Now write code:

```js
function stripEndTok(s){
  let t=String(s);
  for(;;){
    const trimmed=t.replace(/\s+$/,'');
    if(trimmed.endsWith(MK('END')))t=trimmed.slice(0,-MK('END').length);
    else {t=trimmed;break;}
  }
  return t;
}
```

Careful: MK('END') computed each time; fine.

parsePatches new:

```js
function parsePatches(text){
  const src=String(text||'');
  const openTok=OPEN('PATCH');
  const endTok=MK('END');
  const sTok=MK('SEARCH');
  const rTok=MK('REPLACE');
  const firstOpen=src.indexOf(openTok);
  const summary=(firstOpen>=0?src.slice(0,firstOpen):src).trim();
  const blocks=[];
  let cur=null;
  let pos=0;
  for(;;){
    const iOpen=src.indexOf(openTok,pos);
    const iSearch=src.indexOf(sTok,pos);
    if(iOpen<0&&iSearch<0)break;
    if(iOpen>=0&&(iSearch<0||iOpen<iSearch)){
      if(cur)blocks.push(cur);
      const nl=src.indexOf('\n',iOpen+openTok.length);
      let head=(nl<0)?src.slice(iOpen+openTok.length):src.slice(iOpen+openTok.length,nl);
      let path=cleanPath(head);
      let restStart=(nl<0)?src.length:nl+1;
      if(!path){
        const nl2=src.indexOf('\n',restStart);
        const cand=cleanPath(nl2<0?src.slice(restStart):src.slice(restStart,nl2));
        if(cand&&!cand.includes(sTok)){path=cand;restStart=nl2<0?src.length:nl2+1;}
      }
      cur={path:path||'',groups:[]};
      pos=restStart;
      continue;
    }
    if(!cur){pos=iSearch+sTok.length;continue;}
    const after=iSearch+sTok.length;
    const nextSearch=src.indexOf(sTok,after);
    const nextOpen=src.indexOf(openTok,after);
    let segEnd=src.length;
    if(nextOpen>=0)segEnd=nextOpen;
    if(nextSearch>=0&&nextSearch<segEnd)segEnd=nextSearch;
    const seg=src.slice(after,segEnd);
    const b=seg.indexOf(rTok);
    let search,replace;
    if(b<0){search=seg;replace='';}
    else{search=seg.slice(0,b);replace=stripEndTok(seg.slice(b+rTok.length));}
    cur.groups.push({search:stripFence(trimOneNewline(search)),replace:stripFence(trimOneNewline(replace))});
    pos=segEnd;
  }
  if(cur)blocks.push(cur);
  let totalSearch=0,idx=0;
  for(;;){const j=src.indexOf(sTok,idx);if(j<0)break;totalSearch++;idx=j+sTok.length;}
  const groupsTotal=blocks.reduce((s,b)=>s+b.groups.length,0);
  const kept=blocks.filter((b)=>b.path&&b.groups.length);
  let parseError=null;
  if(totalSearch!==groupsTotal){
    parseError='parsed '+groupsTotal+' SEARCH/REPLACE group(s) but found '+totalSearch+' '+MK('SEARCH')+' marker(s) in output';
  }
  return {blocks:kept,summary,parseError,totalSearch,groupsTotal};
}
```

Wait: kept filters out blocks with no path — but groupsTotal counted before filtering; if a block has no path, its groups are dropped → mismatch flagged. Good (prevents silent drop).

Pipeline: modify the `if(!blocks.length)` branch to include parseError. Also destructure parseError.

Current line: `const {blocks,summary}=parsePatches(assistantText);` → `const {blocks,summary,parseError}=parsePatches(assistantText);`

And in the no-blocks branch, add parseError to message and log. Also att should record parseError. Let's add to att: `parse_error:parseError||null`. The att is created before the branch; I can set att.parse_error after. Simpler: modify the att creation line to include parseError.

Let me do PATCH:

SEARCH: `const {blocks,summary}=parsePatches(assistantText);`
REPLACE: `const {blocks,summary,parseError}=parsePatches(assistantText);\n    if(parseError)att.parse_error=parseError;` — but att defined after. Order in file: assistantText=resp.content; const {blocks,summary}=...; if(summary)meta.summary=summary; ... applied=...; const att={...}; meta.attempts.push(att). So att defined after. I'll instead add parseError into the att object literal. Modify the att literal line:

`const att={n:round,latency_ms:...,reasoning_chars:resp.reasoning_chars||0,raw:String(assistantText||'').slice(0,60000)};`

Add `parse_error:parseError||null,`.

And in no-blocks branch message, prepend parseError.

Also the example message: fine.

Let me produce the patches with exact original text.

Original parsePatches block text (copy exactly from provided file):

```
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
```

I'll replace that whole thing.

Also need stripEndTok helper — include in replacement.

Pipeline patches:

1) `const {blocks,summary}=parsePatches(assistantText);` → add parseError.
2) att literal: add parse_error.
3) no-blocks branch: include parseError in message.

For (3), original:
```
    if(!blocks.length){
      setStage(meta,'selfhealing',0.55,'no patch block parsed (round '+round+')');
      const example=[
        '你没有输出任何可解析的 '+MK('PATCH')+' 块。',
```
Replace with:
```
    if(!blocks.length){
      setStage(meta,'selfhealing',0.55,(parseError||'no patch block parsed')+' (round '+round+')');
      const example=[
        parseError?('解析失败：'+parseError+'。'):('你没有输出任何可解析的 '+MK('PATCH')+' 块。'),
```

Also the example text mentions groups; fine. Maybe add note that every group must be inside one PATCH block and END only at the end. Add a line. I'll append to example array: after '注意：...' line add another. Let's modify that line:

```
        '注意：一个 '+MK('PATCH')+' 块里可以有多组 '+MK('SEARCH')+'/'+MK('REPLACE')+'；',
        '标记必须独占一行、逐字如上（三个小于号 + 单词 + 两个大于号）；路径相对仓库根。',
```
→ add: `'每组之间不要写 '+MK('END')+'；只在最后一组之后写一个 '+MK('END')+'。',`

Good.

Also static-server patch? Not needed this round — only evolution-api.mjs patches requested.

Write PLAN ≤8 lines then blocks then DONE.