PLAN：
1. 新增 cloneWork/cloneWorkFrom 辅助。
2. 循环外维护 baseWork（上一轮补丁成功后的文本基准）。
3. 每轮：baseWork 存在则先在增量文本上应用，失败再回退父代原文；否则从父代原文应用。
4. 语法失败且全部应用成功 → 保存 baseWork 供下轮增量。
5. 应用失败 → 清空 baseWork，回喂消息写明当前基准。
6. attempt 记录 base 模式。

<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
// ---- pipeline ----
function log(meta,msg){
<<<REPLACE>>>
// ---- pipeline ----
function cloneWork(readFiles){
  const w={};
  for(const f of readFiles)w[f.path]=f.text;
  return w;
}
function cloneWorkFrom(w){
  const o={};
  for(const k of Object.keys(w||{}))o[k]=w[k];
  return o;
}
function log(meta,msg){
<<<END>>>

<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
  let assistantText='';
  let work={};
  for(const f of readFiles)work[f.path]=f.text;
  let applied=[];
  let checks=[];
<<<REPLACE>>>
  let assistantText='';
  let work=cloneWork(readFiles);
  // baseWork：上一轮「补丁全部应用成功、仅语法闸门失败」后的文本基准。
  // 存在时下一轮优先在其上做增量修复；不存在则从父代原文重来。
  let baseWork=null;
  let applied=[];
  let checks=[];
<<<END>>>

<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
    assistantText=resp.content;
    const {blocks,summary,parseError}=parsePatches(assistantText);
    if(summary)meta.summary=summary;
    // reset working copy each round so SEARCH matches the pristine text
    work={};
    for(const f of readFiles)work[f.path]=f.text;
    applied=applyBlocks(blocks,work,allowed);
    const att={n:round,latency_ms:Math.max(0,Number(Date.now()-t0)||0),finish_reason:resp.finish_reason,usage:resp.usage,applied,check:{ok:false,output:''},blocks:blocks.length,groups:blocks.reduce((s,b)=>s+(b.groups?b.groups.length:0),0),reasoning_chars:resp.reasoning_chars||0,raw:String(assistantText||'').slice(0,60000)};
<<<REPLACE>>>
    assistantText=resp.content;
    const {blocks,summary,parseError}=parsePatches(assistantText);
    if(summary)meta.summary=summary;
    // 文本基准选择：
    // - 上一轮补丁全部应用成功（只是语法闸门失败）→ 在「上一轮补丁后的文本」上增量应用；
    //   若增量文本上 SEARCH 匹配失败，再回退到父代原文重试（兼容模型重新输出完整补丁）。
    // - 上一轮补丁应用失败 → 从父代原文重来。
    let mode='fresh';
    let candidate=null;
    if(baseWork){
      const wInc=cloneWorkFrom(baseWork);
      const apInc=applyBlocks(blocks,wInc,allowed);
      if(apInc.every((a)=>a.ok)){
        candidate={work:wInc,applied:apInc,mode:'incremental'};
      }else{
        const wFresh=cloneWork(readFiles);
        const apFresh=applyBlocks(blocks,wFresh,allowed);
        candidate=apFresh.every((a)=>a.ok)
          ?{work:wFresh,applied:apFresh,mode:'fresh-fallback'}
          :{work:wFresh,applied:apFresh,mode:'fresh'};
      }
    }else{
      const wFresh=cloneWork(readFiles);
      const apFresh=applyBlocks(blocks,wFresh,allowed);
      candidate={work:wFresh,applied:apFresh,mode:'fresh'};
    }
    work=candidate.work;
    applied=candidate.applied;
    mode=candidate.mode;
    const baseDesc=mode==='incremental'
      ?'上一轮补丁后的文本（增量修复）'
      :(mode==='fresh-fallback'?'父代原文（增量文本匹配失败，已回退）':'父代原文');
    const att={n:round,latency_ms:Math.max(0,Number(Date.now()-t0)||0),finish_reason:resp.finish_reason,usage:resp.usage,applied,check:{ok:false,output:''},blocks:blocks.length,groups:blocks.reduce((s,b)=>s+(b.groups?b.groups.length:0),0),reasoning_chars:resp.reasoning_chars||0,base:mode,raw:String(assistantText||'').slice(0,60000)};
<<<END>>>

<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
    const badApply=applied.filter((a)=>!a.ok);
    if(badApply.length){
      setStage(meta,'selfhealing',0.6,'patch apply failed: '+badApply.map((b)=>b.path+' '+b.err).join('; '));
      messages.push({role:'assistant',content:assistantText});
      messages.push({role:'user',content:'补丁应用失败：\n'+badApply.map((b)=>'- '+b.path+': '+b.err).join('\n')+'\n请修正后重新输出完整补丁块（SEARCH 必须与原文逐字一致且只出现一次）。'});
      continue;
    }
<<<REPLACE>>>
    const badApply=applied.filter((a)=>!a.ok);
    if(badApply.length){
      // 应用失败：放弃增量基准，下一轮从父代原文重来
      baseWork=null;
      setStage(meta,'selfhealing',0.6,'patch apply failed ('+baseDesc+'): '+badApply.map((b)=>b.path+' '+b.err).join('; '));
      messages.push({role:'assistant',content:assistantText});
      messages.push({role:'user',content:'补丁应用失败（本轮文本基准：'+baseDesc+'）：\n'+badApply.map((b)=>'- '+b.path+': '+b.err).join('\n')+'\n下一轮将以「父代原文」为文本基准。请重新输出完整补丁块，SEARCH 必须与文件原文逐字一致且在文件中只出现一次；不要基于你上一轮的输出做增量修改。'});
      continue;
    }
<<<END>>>

<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
    if(!syntaxOk){
      setStage(meta,'selfhealing',0.8,'syntax gate failed (round '+round+')');
      messages.push({role:'assistant',content:assistantText});
      messages.push({role:'user',content:'node --check 失败：\n'+checks.filter((c)=>!c.ok).map((c)=>'- '+c.path+':\n'+c.output).join('\n')+'\n请修复语法后重新输出完整补丁块。'});
      continue;
    }
<<<REPLACE>>>
    if(!syntaxOk){
      // 补丁已全部应用成功，只是语法有问题：保留当前文本作为下一轮的增量基准
      baseWork=cloneWorkFrom(work);
      setStage(meta,'selfhealing',0.8,'syntax gate failed (round '+round+', base='+mode+')');
      messages.push({role:'assistant',content:assistantText});
      messages.push({role:'user',content:'node --check 失败：\n'+checks.filter((c)=>!c.ok).map((c)=>'- '+c.path+':\n'+c.output).join('\n')+'\n你的补丁已全部应用成功，只是语法有误。下一轮的文本基准是「'+baseDesc+'」，即已包含你上一轮全部改动的文本。请只输出修复语法所需的 '+MK('SEARCH')+'/'+MK('REPLACE')+' 组（SEARCH 必须与'+baseDesc+'逐字一致且只出现一次），不要重复输出已经改好的部分。'});
      continue;
    }
<<<END>>>
DONE