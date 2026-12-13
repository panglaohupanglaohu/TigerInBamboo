PLAN:
1. 删除只支持单组 SEARCH/REPLACE 的 RE_BLOCK/RE_ANY_BLOCK 正则。
2. 新增 stripFence/trimOne/parsePairs，parsePatches 改为两段式：先切 PATCH…END 块（容忍无 CLOSE、无 END），再在块内循环切多组 SEARCH/REPLACE。
3. callQwen 返回 reasoning_chars；attempt 记录 raw（截断 60000）与 reasoning_chars，latency_ms 强制数字。
4. 0 块时的回喂消息附协议示例，并禁止代码围栏与 unified diff。

<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
const RE_BLOCK=new RegExp(
  escRe(OPEN('PATCH'))+'[ \\t]*([^\\r\\n]+?)'+escRe(CLOSE)+'\\r?\\n'+
  escRe(MK('SEARCH'))+'\\r?\\n([\\s\\S]*?)\\r?\\n'+
  escRe(MK('REPLACE'))+'\\r?\\n([\\s\\S]*?)\\r?\\n'+
  escRe(MK('END')),'g');
const RE_ANY_BLOCK=new RegExp(escRe(OPEN('PATCH')),'g');
<<<REPLACE>>>
// 两段式解析：先切 PATCH 块，再在块内切多组 SEARCH/REPLACE（协议允许一个块多组）。
<<<END>>>
<<<SEARCH>>>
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
<<<REPLACE>>>
// 去掉内容首尾各一个换行，并容忍被 ``` 围栏包裹
function trimOne(s){
  let t=String(s===undefined||s===null?'':s);
  if(t.startsWith('\r\n'))t=t.slice(2);
  else if(t.startsWith('\n'))t=t.slice(1);
  if(t.endsWith('\r\n'))t=t.slice(0,-2);
  else if(t.endsWith('\n'))t=t.slice(0,-1);
  return t;
}
function stripFence(s){
  const lines=trimOne(s).split('\n');
  while(lines.length&&!lines[0].trim())lines.shift();
  while(lines.length&&!lines[lines.length-1].trim())lines.pop();
  if(lines.length&&/^[ \t]*```/.test(lines[0]))lines.shift();
  if(lines.length&&/^[ \t]*```[ \t]*$/.test(lines[lines.length-1]))lines.pop();
  return lines.join('\n');
}
// 在一个 PATCH 块体内切出多组 SEARCH/REPLACE
function parsePairs(body){
  const pairs=[];
  const sMark=MK('SEARCH');
  const rMark=MK('REPLACE');
  const sRe=new RegExp(escRe(sMark),'g');
  const starts=[];
  let m;
  while((m=sRe.exec(body))!==null)starts.push(m.index+m[0].length);
  for(let i=0;i<starts.length;i++){
    const from=starts[i];
    let to=body.length;
    if(i+1<starts.length){
      const k=body.lastIndexOf(sMark,starts[i+1]-1);
      to=k>=0?k:starts[i+1];
    }
    const seg=body.slice(from,to);
    const rIdx=seg.indexOf(rMark);
    let search,replace;
    if(rIdx<0){search=seg;replace='';}
    else{search=seg.slice(0,rIdx);replace=seg.slice(rIdx+rMark.length);}
    pairs.push({search:stripFence(search),replace:stripFence(replace)});
  }
  return pairs;
}
function parsePatches(text){
  const raw=String(text===undefined||text===null?'':text);
  const blocks=[];
  const openRe=new RegExp(escRe(OPEN('PATCH')),'g');
  const endMark=MK('END');
  let m;
  while((m=openRe.exec(raw))!==null){
    const headStart=m.index+m[0].length;
    let nl=raw.indexOf('\n',headStart);
    if(nl<0)nl=raw.length;
    let pathLine=raw.slice(headStart,nl);
    let path=pathLine.trim();
    if(path.endsWith(CLOSE))path=path.slice(0,path.length-CLOSE.length).trim();
    let bodyStart=nl<raw.length?nl+1:raw.length;
    if(!path){
      // 路径可能单独占下一行
      const rest=raw.slice(bodyStart);
      const rnl=rest.indexOf('\n');
      const cand=(rnl<0?rest:rest.slice(0,rnl)).trim();
      if(cand&&!cand.startsWith(MK('SEARCH'))&&!cand.startsWith(OPEN('PATCH'))){
        path=cand.endsWith(CLOSE)?cand.slice(0,cand.length-CLOSE.length).trim():cand;
        bodyStart=bodyStart+(rnl<0?rest.length:rnl+1);
      }
    }
    let endIdx=raw.indexOf(endMark,bodyStart);
    let body;
    if(endIdx<0){body=raw.slice(bodyStart);}
    else{body=raw.slice(bodyStart,endIdx);}
    const pairs=parsePairs(body);
    for(const p of pairs)blocks.push({path,search:p.search,replace:p.replace});
    openRe.lastIndex=endIdx<0?raw.length:endIdx+endMark.length;
  }
  const first=raw.search(new RegExp(escRe(OPEN('PATCH'))));
  const summary=(first>=0?raw.slice(0,first):raw).trim();
  return {blocks,summary};
}
<<<END>>>
<<<SEARCH>>>
    return {content,finish_reason:choice.finish_reason||null,usage:data.usage||null,latency_ms:null};
<<<REPLACE>>>
    const rc=typeof msg.reasoning_content==='string'?msg.reasoning_content.length:0;
    return {content,finish_reason:choice.finish_reason||null,usage:data.usage||null,reasoning_chars:rc,latency_ms:null};
<<<END>>>
<<<SEARCH>>>
      const att={n:round,latency_ms:Date.now()-t0,finish_reason:'error',usage:null,applied:[],check:{ok:false,output:String((e&&e.message)||e)},error:String((e&&e.message)||e)};
<<<REPLACE>>>
      const att={n:round,latency_ms:Math.max(0,Number(Date.now()-t0)||0),finish_reason:'error',usage:null,applied:[],check:{ok:false,output:String((e&&e.message)||e)},error:String((e&&e.message)||e),raw:'',reasoning_chars:0};
<<<END>>>
<<<SEARCH>>>
    const att={n:round,latency_ms:Date.now()-t0,finish_reason:resp.finish_reason,usage:resp.usage,applied,check:{ok:false,output:''},blocks:blocks.length};
<<<REPLACE>>>
    const att={
      n:round,
      latency_ms:Math.max(0,Number(Date.now()-t0)||0),
      finish_reason:resp.finish_reason,
      usage:resp.usage,
      applied,
      check:{ok:false,output:''},
      blocks:blocks.length,
      raw:String(assistantText||'').slice(0,60000),
      reasoning_chars:Number(resp.reasoning_chars||0)||0,
    };
<<<END>>>
<<<SEARCH>>>
      messages.push({role:'user',content:'你没有输出任何 '+MK('PATCH')+' 块。请只输出补丁块，路径相对仓库根，SEARCH 必须逐字唯一。'});
<<<REPLACE>>>
      messages.push({role:'user',content:[
        '你没有输出任何可解析的 '+MK('PATCH')+' 块。',
        '不要使用 markdown 代码围栏，不要输出 unified diff（--- / +++ / @@ 形式），只输出下面的块协议。',
        '一个 '+MK('PATCH')+' 块里可以有多组 SEARCH/REPLACE，路径相对仓库根，SEARCH 必须与原文逐字一致且只出现一次。',
        '期望格式示例：',
        MK('PATCH')+' frontend/js/tiger.js',
        MK('SEARCH'),
        'const SPEED = 1;',
        MK('REPLACE'),
        'const SPEED = 2;',
        MK('SEARCH'),
        'oldLineTwo',
        MK('REPLACE'),
        'newLineTwo',
        MK('END'),
      ].join('\n')});
<<<END>>>
<<<END>>>

DONE