The main task: fix parsePatches to two-stage parsing, save raw + reasoning_chars, fix latency_ms numeric, and add protocol example in the "no patch block" feedback.

Let me write the patches.

1. Replace RE_BLOCK/RE_ANY_BLOCK definitions with new parsing helpers.
2. Replace parsePatches function.
3. In callQwen, return reasoning_chars and latency computed by caller. Actually latency_ms is set by caller as Date.now()-t0 which is a number already. But requirement says "修正 latency_ms 一定要是数字" — ensure Number(). Let's add raw and reasoning_chars to attempt.

callQwen needs to return reasoning_content length. Modify callQwen to include reasoning_chars.

Let me write parsePatches:

```js
function stripFence(s){
  let t=String(s||'');
  const lines=t.split('\n');
  while(lines.length&&!lines[0].trim())lines.shift();
  while(lines.length&&!lines[lines.length-1].trim())lines.pop();
  if(lines.length&&/^```/.test(lines[0].trim()))lines.shift();
  if(lines.length&&/^```/.test(lines[lines.length-1].trim()))lines.pop();
  return lines.join('\n');
}
function trimOne(s){
  let t=String(s||'');
  if(t.startsWith('\r\n'))t=t.slice(2);else if(t.startsWith('\n'))t=t.slice(1);
  if(t.endsWith('\r\n'))t=t.slice(0,-2);else if(t.endsWith('\n'))t=t.slice(0,-1);
  return t;
}
function parsePatches(text){
  const raw=String(text||'');
  const blocks=[];
  const openRe=new RegExp(escRe(OPEN('PATCH'))+'[^\\r\\n]*','g');
  const endRe=new RegExp(escRe(MK('END')),'g');
  let idx=0,m;
  while((m=openRe.exec(raw))!==null){
    const header=raw.slice(m.index+m[0].length,raw.indexOf('\n',m.index)>=0?raw.indexOf('\n',m.index):raw.length);
    ...
  }
}
```

Simpler: find open marker index; then find the newline after it; path = rest of line trimmed, strip trailing CLOSE. Then find MK('END') after that position; body = between. If no END, body = rest of text.

Then within body, split by MK('SEARCH') occurrences.

```js
function parsePairs(body){
  const pairs=[];
  const sRe=new RegExp(escRe(MK('SEARCH')),'g');
  const positions=[];
  let m;
  while((m=sRe.exec(body))!==null)positions.push(m.index+m[0].length);
  for(let i=0;i<positions.length;i++){
    const start=positions[i];
    const end=i+1<positions.length? (()=>{ // find MK('SEARCH') occurrence before next position
        const next=positions[i+1];
        // search backwards for marker start
        const k=body.lastIndexOf(MK('SEARCH'),next-1);
        return k>=0?k:next;
      })():body.length;
    let seg=body.slice(start,end);
    const rIdx=seg.indexOf(MK('REPLACE'));
    let search,replace;
    if(rIdx<0){search=seg;replace='';}
    else{search=seg.slice(0,rIdx);replace=seg.slice(rIdx+MK('REPLACE').length);}
    search=stripFence(trimOne(search));
    replace=stripFence(trimOne(replace));
    pairs.push({search,replace});
  }
  return pairs;
}
```

Careful: `body.lastIndexOf(MK('SEARCH'), next-1)` — next is index after marker end; lastIndexOf with fromIndex searches backwards starting at that index. Fine.

Also strip trailing CLOSE from path line: path may be `<<<PATCH frontend/js/tiger.js>>>`. So header line = rest of line; strip trailing CLOSE and whitespace.

Also handle case where the open marker line has no path (path on next line)? Tolerate: if header empty, take next non-empty line as path.

Summary: text before first PATCH open marker.

Now attempt: add raw and reasoning_chars.

In callQwen return: `reasoning_chars: typeof msg.reasoning_content==='string'?msg.reasoning_content.length:0`.

In the loop:
```js
const att={n:round,latency_ms:Math.max(0,Number(Date.now()-t0)||0),finish_reason:...,usage:...,applied,check:{...},blocks:blocks.length,raw:String(assistantText||'').slice(0,60000),reasoning_chars:resp.reasoning_chars||0};
```

Also error attempt: add raw:'' and reasoning_chars:0.

Feedback message when 0 blocks: include protocol example.

Let me write the patches now. Need exact search text from the file.

Patch 1: replace RE_BLOCK/RE_ANY_BLOCK block.

SEARCH:
```
const RE_BLOCK=new RegExp(
  escRe(OPEN('PATCH'))+'[ \\t]*([^\\r\\n]+?)'+escRe(CLOSE)+'\\r?\\n'+
  escRe(MK('SEARCH'))+'\\r?\\n([\\s\\S]*?)\\r?\\n'+
  escRe(MK('REPLACE'))+'\\r?\\n([\\s\\S]*?)\\r?\\n'+
  escRe(MK('END')),'g');
const RE_ANY_BLOCK=new RegExp(escRe(OPEN('PATCH')),'g');
```
REPLACE: nothing needed (or a comment). I'll replace with a comment line.

Patch 2: parsePatches function replacement.

Patch 3: callQwen return line.

SEARCH: `    return {content,finish_reason:choice.finish_reason||null,usage:data.usage||null,latency_ms:null};`
REPLACE with reasoning_chars.

Patch 4: attempt in error branch — add raw/reasoning.

SEARCH:
```
      const att={n:round,latency_ms:Date.now()-t0,finish_reason:'error',usage:null,applied:[],check:{ok:false,output:String((e&&e.message)||e)},error:String((e&&e.message)||e)};
```
REPLACE with numeric latency + raw.

Patch 5: attempt normal.

SEARCH:
```
    const att={n:round,latency_ms:Date.now()-t0,finish_reason:resp.finish_reason,usage:resp.usage,applied,check:{ok:false,output:''},blocks:blocks.length};
```

Patch 6: no-block feedback message.

SEARCH:
```
      messages.push({role:'user',content:'你没有输出任何 '+MK('PATCH')+' 块。请只输出补丁块，路径相对仓库根，SEARCH 必须逐字唯一。'});
```
REPLACE with protocol example.

Write it.

Note: in the file, the string `'你没有输出任何 '+MK('PATCH')+' 块。...'` — exact.

Also need to make sure `escRe` is defined before use in new functions — it's defined at top. Fine.

Let me produce the code.

For the protocol example message, build with MK.

Now write PLAN ≤8 lines then blocks.