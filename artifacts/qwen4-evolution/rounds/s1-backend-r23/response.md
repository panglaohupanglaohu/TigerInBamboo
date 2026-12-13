PLAN:
1. 重写 parsePatches：单遍扫描，PATCH 头开块，块内循环切多组 SEARCH/REPLACE，END 之后的 SEARCH 仍归属上一个 PATCH 头，直到下一个 PATCH 头。
2. 新增 stripEndTok 去掉每组尾部 END 标记。
3. 防静默丢弃：统计原文 SEARCH 标记数与解析组数，不一致则 parseError，且丢弃无路径/无组的块。
4. 流水线记录 parse_error 到 attempt，并在回喂消息里带上解析失败原因与「组间不写 END」提示。
5. 其余逻辑（nodeCheck stdin、diff --label、realpath 沙箱）保持不变。

<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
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
<<<REPLACE>>>
// 去掉段尾的 END 标记（可能重复、可能带空白）。
function stripEndTok(s){
  const endTok=MK('END');
  let t=String(s);
  for(;;){
    const trimmed=t.replace(/\s+$/,'');
    if(trimmed.endsWith(endTok))t=trimmed.slice(0,-endTok.length);
    else return trimmed;
  }
}
// 单遍扫描解析：PATCH 头开一个块；块内按 SEARCH/REPLACE 循环切多组；
// END 之后、下一个 PATCH 头之前出现的 SEARCH 仍归属上一个 PATCH 头的文件。
// 防静默丢弃：统计原文 SEARCH 标记数与解析出的组数，不一致即视为解析失败。
function parsePatches(text){
  const src=String(text||'');
  const openTok=OPEN('PATCH');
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
      const head=(nl<0)?src.slice(iOpen+openTok.length):src.slice(iOpen+openTok.length,nl);
      let path=cleanPath(head);
      let restStart=(nl<0)?src.length:nl+1;
      if(!path){
        // 容忍路径写在下一行
        const nl2=src.indexOf('\n',restStart);
        const cand=cleanPath(nl2<0?src.slice(restStart):src.slice(restStart,nl2));
        if(cand&&!cand.includes(sTok)){
          path=cand;
          restStart=nl2<0?src.length:nl2+1;
        }
      }
      cur={path:path||'',groups:[]};
      pos=restStart;
      continue;
    }
    if(!cur){
      // 出现在任何 PATCH 头之前的 SEARCH：无法归属，跳过（计数校验会报失败）
      pos=iSearch+sTok.length;
      continue;
    }
    const after=iSearch+sTok.length;
    const nextSearch=src.indexOf(sTok,after);
    const nextOpen=src.indexOf(openTok,after);
    let segEnd=src.length;
    if(nextOpen>=0)segEnd=nextOpen;
    if(nextSearch>=0&&nextSearch<segEnd)segEnd=nextSearch;
    const seg=src.slice(after,segEnd);
    const b=seg.indexOf(rTok);
    let search,replace;
    if(b<0){
      search=seg;
      replace='';
    }else{
      search=seg.slice(0,b);
      replace=stripEndTok(seg.slice(b+rTok.length));
    }
    cur.groups.push({search:stripFence(trimOneNewline(search)),replace:stripFence(trimOneNewline(replace))});
    pos=segEnd;
  }
  if(cur)blocks.push(cur);
  let totalSearch=0,idx=0;
  for(;;){
    const j=src.indexOf(sTok,idx);
    if(j<0)break;
    totalSearch++;
    idx=j+sTok.length;
  }
  const groupsTotal=blocks.reduce((s,b)=>s+(b.groups?b.groups.length:0),0);
  // 丢弃无路径或无组的块，但若因此丢组则报解析失败，绝不静默
  const kept=blocks.filter((b)=>b.path&&b.groups.length);
  const keptTotal=kept.reduce((s,b)=>s+b.groups.length,0);
  let parseError=null;
  if(totalSearch!==keptTotal){
    parseError='parsed '+keptTotal+' SEARCH/REPLACE group(s) but found '+totalSearch+' '+MK('SEARCH')+' marker(s) in output';
  }
  return {blocks:kept,summary,parseError,totalSearch,groupsTotal:keptTotal};
}
<<<END>>>
<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
    assistantText=resp.content;
    const {blocks,summary}=parsePatches(assistantText);
<<<REPLACE>>>
    assistantText=resp.content;
    const {blocks,summary,parseError}=parsePatches(assistantText);
<<<END>>>
<<<SEARCH>>>
    const att={n:round,latency_ms:Math.max(0,Number(Date.now()-t0)||0),finish_reason:resp.finish_reason,usage:resp.usage,applied,check:{ok:false,output:''},blocks:blocks.length,groups:blocks.reduce((s,b)=>s+(b.groups?b.groups.length:0),0),reasoning_chars:resp.reasoning_chars||0,raw:String(assistantText||'').slice(0,60000)};
<<<REPLACE>>>
    const att={n:round,latency_ms:Math.max(0,Number(Date.now()-t0)||0),finish_reason:resp.finish_reason,usage:resp.usage,applied,check:{ok:false,output:''},blocks:blocks.length,groups:blocks.reduce((s,b)=>s+(b.groups?b.groups.length:0),0),parse_error:parseError||null,reasoning_chars:resp.reasoning_chars||0,raw:String(assistantText||'').slice(0,60000)};
<<<END>>>
<<<SEARCH>>>
    if(!blocks.length){
      setStage(meta,'selfhealing',0.55,'no patch block parsed (round '+round+')');
      const example=[
        '你没有输出任何可解析的 '+MK('PATCH')+' 块。',
<<<REPLACE>>>
    if(!blocks.length){
      setStage(meta,'selfhealing',0.55,(parseError||'no patch block parsed')+' (round '+round+')');
      const example=[
        parseError?('补丁解析失败：'+parseError+'。'):('你没有输出任何可解析的 '+MK('PATCH')+' 块。'),
<<<END>>>
<<<SEARCH>>>
        '注意：一个 '+MK('PATCH')+' 块里可以有多组 '+MK('SEARCH')+'/'+MK('REPLACE')+'；',
        '标记必须独占一行、逐字如上（三个小于号 + 单词 + 两个大于号）；路径相对仓库根。',
<<<REPLACE>>>
        '注意：一个 '+MK('PATCH')+' 块里可以有多组 '+MK('SEARCH')+'/'+MK('REPLACE')+'；',
        '各组之间不要写 '+MK('END')+'；只在最后一组之后写一个 '+MK('END')+'。',
        '标记必须独占一行、逐字如上（三个小于号 + 单词 + 两个大于号）；路径相对仓库根。',
<<<END>>>
<<<END>>>

DONE