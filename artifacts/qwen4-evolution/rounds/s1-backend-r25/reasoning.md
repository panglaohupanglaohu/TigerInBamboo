PLAN: 修改 runJob 循环，维护 baseText（父代原文）与 lastGoodWork（上一轮补丁后文本）。当上一轮全部应用成功且仅语法失败时，下一轮先在 lastGoodWork 上应用；若失败则回退到 baseText 重试。回喂消息说明基准。

实现：在循环外维护 `let baseWork=null;`（上一轮成功应用后的 work 快照）。每轮：
- 若 baseWork 存在（增量模式），work = clone(baseWork)，mode='incremental'；否则 work=clone(readFiles 原文)，mode='fresh'。
- 应用后 applied 全 ok：
  - 若语法失败：baseWork = clone(work)（保存增量基准），continue。
  - 若应用失败（SEARCH 不匹配）：baseWork=null，回喂说明。
- 增量模式下若应用失败：先尝试在 fresh 原文上应用；若成功则用 fresh 结果；若也失败则报失败并 baseWork=null。

需要重构 applyBlocks 调用部分。写 PATCH。

具体代码段替换：

原：
```
  let assistantText='';
  let work={};
  for(const f of readFiles)work[f.path]=f.text;
  let applied=[];
```
改为增加 baseWork 与 cloneWork 辅助。

原循环内：
```
    assistantText=resp.content;
    const {blocks,summary,parseError}=parsePatches(assistantText);
    if(summary)meta.summary=summary;
    // reset working copy each round so SEARCH matches the pristine text
    work={};
    for(const f of readFiles)work[f.path]=f.text;
    applied=applyBlocks(blocks,work,allowed);
```
改为：
```
    assistantText=resp.content;
    const {blocks,summary,parseError}=parsePatches(assistantText);
    if(summary)meta.summary=summary;
    // 文本基准选择：上一轮补丁全部应用成功（仅语法闸门失败）时，
    // 在「上一轮补丁后的文本」上继续应用（增量修复）；否则从父代原文重来。
    const freshWork=cloneWork(readFiles);
    let mode='fresh';
    let candidate=null;
    if(baseWork){
      mode='incremental';
      const w=cloneWorkFrom(baseWork);
      const ap=applyBlocks(blocks,w,allowed);
      if(ap.every((a)=>a.ok)){candidate={work:w,applied:ap,mode:'incremental'};}
      else{
        const w2=cloneWork(readFiles);
        const ap2=applyBlocks(blocks,w2,allowed);
        if(ap2.every((a)=>a.ok))candidate={work:w2,applied:ap2,mode:'fresh-fallback'};
        else candidate={work:w2,applied:ap2,mode:'fresh'};
      }
    }else{
      const w=freshWork;
      const ap=applyBlocks(blocks,w,allowed);
      candidate={work:w,applied:ap,mode:'fresh'};
    }
    work=candidate.work;
    applied=candidate.applied;
    mode=candidate.mode;
```
注意 parseError 未使用（原本也未用）。保留。

然后 att 增加 base:mode。

badApply 分支：baseWork=null; 回喂消息说明基准。

语法失败分支：baseWork=cloneWorkFrom(work)（仅当 mode 为 incremental 或 fresh 且全部应用成功——此处已保证全 ok）。

成功 break 后 baseWork 无所谓。

还需 cloneWork 函数定义。加在 parsePatches 之前或 pipeline 前。

写 PATCH 块。

注意 cloneWork(readFiles) 定义：
```
function cloneWork(readFiles){const w={};for(const f of readFiles)w[f.path]=f.text;return w;}
function cloneWorkFrom(w){const o={};for(const k of Object.keys(w))o[k]=w[k];return o;}
```

badApply 消息里加基准说明：mode==='incremental' ? '当前文本基准是上一轮补丁后的文本' : '当前文本基准是父代原文'。

现在写 PATCH，SEARCH 必须逐字唯一。

第一处 SEARCH：
```
  let assistantText='';
  let work={};
  for(const f of readFiles)work[f.path]=f.text;
  let applied=[];
  let checks=[];
```
REPLACE 加 baseWork。

第二处：解析/应用段。

第三处：badApply 分支消息。

第四处：语法失败分支设置 baseWork。

第五处：加 cloneWork 函数（放在 // ---- pipeline ---- 前）。

注意 att 定义在 applied 之后，可加 base 字段——在第二处 REPLACE 里包含 att 行？att 行在 saveMeta 前。我把 att 行也纳入第二处替换范围。

原文：
```
    const att={n:round,latency_ms:Math.max(0,Number(Date.now()-t0)||0),finish_reason:resp.finish_reason,usage:resp.usage,applied,check:{ok:false,output:''},blocks:blocks.length,groups:blocks.reduce((s,b)=>s+(b.groups?b.groups.length:0),0),reasoning_chars:resp.reasoning_chars||0,raw:String(assistantText||'').slice(0,60000)};
```
加 base:mode。

好，输出。