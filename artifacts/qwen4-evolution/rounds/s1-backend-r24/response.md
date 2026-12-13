PLAN：失败根因是最后一组 REPLACE 的内容里残留了字面 END 标记（模型在每组后都写 END，而段尾切分只认下一个 SEARCH/PATCH 头，且 stripEndTok 只处理「段尾正好是 END」的情况，END 后若有 DONE 等文字就失效）。修复：在组内定位 REPLACE 后，把内容截断到第一个 END 标记处；无 REPLACE 时 SEARCH 内容同样截断。其余逻辑（多组解析、计数防丢弃、raw 审计）保持不变。

<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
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
<<<REPLACE>>>
    const after=iSearch+sTok.length;
    const endTok=MK('END');
    const nextSearch=src.indexOf(sTok,after);
    const nextOpen=src.indexOf(openTok,after);
    let segEnd=src.length;
    if(nextOpen>=0)segEnd=nextOpen;
    if(nextSearch>=0&&nextSearch<segEnd)segEnd=nextSearch;
    const seg=src.slice(after,segEnd);
    const b=seg.indexOf(rTok);
    let search,replace;
    if(b<0){
      // 没有 REPLACE：SEARCH 内容截断到第一个 END 标记，避免把结束标记写进原文
      const e=seg.indexOf(endTok);
      search=(e>=0)?seg.slice(0,e):seg;
      replace='';
    }else{
      search=seg.slice(0,b);
      // 关键修复：每组 REPLACE 的内容必须截断到本组自己的 END 标记处，
      // 否则模型在每组后写的结束标记（以及其后的 DONE 等文字）会被当成代码写入文件，
      // 导致 node --check 报 "Unexpected token '<<'"。
      let rep=seg.slice(b+rTok.length);
      const e=rep.indexOf(endTok);
      if(e>=0)rep=rep.slice(0,e);
      replace=stripEndTok(rep);
    }
    cur.groups.push({search:stripFence(trimOneNewline(search)),replace:stripFence(trimOneNewline(replace))});
    pos=segEnd;
<<<END>>>

DONE