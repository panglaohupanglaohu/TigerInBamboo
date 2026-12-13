The failure: the model output ends with `<<<END>>>` inside the file content, and the parser included the trailing `<<<END>>>` marker in the REPLACE content. The syntax error shows `[stdin]:122\n<<<END>>>` — meaning the written file contains a literal `<<<END>>>` line. So the last group's REPLACE content wasn't stripped of the trailing END marker.

Why? In parsePatches, for the last group in a block, segEnd = next PATCH open or src.length. The REPLACE content extends to segEnd, then stripEndTok removes trailing END. But if the model writes each group ending with END, and the last group's END is at the very end... stripEndTok should remove it. Unless there's trailing content after END, e.g. "DONE" text. stripEndTok only strips trailing whitespace then END at end. If text after END is e.g. "\n\nDONE", then trimmed doesn't end with END → not stripped.

Also the case: model writes `<<<END>>>` after each group. For group i, segEnd = next SEARCH index, so seg includes the END of group i plus possibly text between. stripEndTok handles trailing END only if it's at the end of seg. If there's text between END and next SEARCH (like "DONE"), it fails.

Better fix: within the REPLACE segment, cut at the first occurrence of END token (or next SEARCH / next PATCH open), whichever comes first. That's more robust.

Also the count check: totalSearch vs keptTotal. Fine.

Let me rewrite the group extraction: after finding SEARCH at iSearch, after = iSearch+len. Find boundaries: nextSearch, nextOpen, and first END token occurrence after `after`. segEnd = min of all. Then within seg, find rTok; search = seg before rTok; replace = seg after rTok (no END inside since we cut at END). Then stripFence/trimOneNewline.

But careful: END token could legitimately appear inside code? Unlikely. But the SEARCH content could contain END? Also unlikely. Accept.

Also need to handle: the END marker might be written as `<<<END>>>` possibly with trailing chars on same line. Cutting at indexOf(MK('END')) is fine.

Also stripEndTok still useful as fallback.

Additionally, the parseError check: if a group's content contains an END marker inside... fine.

Also there's another issue: the model's output may include the END marker inside the REPLACE content legitimately? No.

Let me also handle the case where the block's REPLACE contains the CLOSE marker on the same line.

Now also: the syntax error line 122 shows `<<<END>>>` at line 122 of the file — that's the last group. So fix as above.

Also potential: model writes `<<<END>>>` then more text then next PATCH. Handled.

Let me write the patch for parsePatches group extraction section.

Current code:

```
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
```

Replace with END-aware cut:

```
    const after=iSearch+sTok.length;
    const endTok=MK('END');
    const nextSearch=src.indexOf(sTok,after);
    const nextOpen=src.indexOf(openTok,after);
    const nextEnd=src.indexOf(endTok,after);
    let segEnd=src.length;
    if(nextOpen>=0)segEnd=nextOpen;
    if(nextSearch>=0&&nextSearch<segEnd)segEnd=nextSearch;
    if(nextEnd>=0&&nextEnd<segEnd)segEnd=nextEnd;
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
```

Wait: but if nextEnd < nextSearch, pos=nextEnd, then loop continues: indexOf(sTok, nextEnd) finds the next SEARCH — fine. But there's a subtlety: if END appears before the next SEARCH but the group had no REPLACE (b<0), we'd cut search at END — fine.

But danger: what if the SEARCH content itself contains an END marker? Then we'd truncate. Acceptable risk; but to be safer, only cut at END if the END occurs after the rTok position within seg... Actually better: compute segEnd as min(nextOpen, nextSearch, src.length) as before, then within seg, if rTok found, cut replace at first END after rTok. If no rTok, cut search at first END. That's more precise.

Let me do that:

```
    const seg=src.slice(after,segEnd);
    const b=seg.indexOf(rTok);
    let search,replace;
    if(b<0){
      const e=seg.indexOf(endTok);
      search=(e>=0)?seg.slice(0,e):seg;
      replace='';
    }else{
      search=seg.slice(0,b);
      let rep=seg.slice(b+rTok.length);
      const e=rep.indexOf(endTok);
      if(e>=0)rep=rep.slice(0,e);
      replace=stripEndTok(rep);
    }
```

This handles both. Good.

Also the count check: totalSearch counts all SEARCH markers in src including ones before any PATCH header. Fine.

Another concern: the test "一个 PATCH 块内多组 SEARCH/REPLACE 全部应用" — with 11 groups each ending with END. With the fix, each group's replace is cut at its END. Good.

Also potential issue: after cutting at END, pos=segEnd (which is nextSearch or nextOpen). Fine.

Also there might be an issue where the model puts END before REPLACE? No.

Now, also the syntax gate: even with correct parsing, if the model's REPLACE content legitimately contains `<<<END>>>`... no.

One more: the failing test also had "promote 写回原文件" fail — that's downstream of failed status.

Let me also double check stripEndTok is still defined and used — yes.

Output the PATCH.

Also should I worry that `pos=segEnd` when segEnd===after (e.g., SEARCH immediately followed by END)? Then next iteration indexOf from same pos — no infinite loop since pos advances by sTok.length at least... Actually if segEnd = nextEnd and nextEnd > after, pos advances. If nextEnd === after (SEARCH immediately followed by END), segEnd=after → pos unchanged → infinite loop! Guard: pos=Math.max(segEnd, after+1)? Better: pos = segEnd > after ? segEnd : after. Hmm after = iSearch+len > previous pos. Since iSearch >= pos, after > pos always (sTok.length>0). So pos=segEnd could be < after? segEnd is min of indices >= after, or src.length. So segEnd >= after > pos. Wait if nextEnd >= after, yes segEnd >= after. And after > pos since iSearch >= pos and sTok.length > 0. So pos strictly increases. Good, no infinite loop.

Write the patch.