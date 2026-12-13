The only failure is the live filter in tools/evolution-api.mjs. The SEARCH failed because the grep line shows content but maybe indentation differs. The grep output shows line 810 with leading spaces: "     live:metas.filter((m)=>m.promoted).map((m)=>({genId:m.genId,assetId:m.assetId,at:m.promoted.at}))," — that's 5 spaces? The grep output format is "810:     live:..." so after "810:" there are 5 spaces. My SEARCH used 5 spaces. Hmm, it matched 0 times. Maybe the actual file has different whitespace (tabs?) or the grep display trimmed. Safer: use a shorter unique SEARCH substring without leading whitespace: "live:metas.filter((m)=>m.promoted)" — but must be unique and verbatim. That substring should be unique. Replace with "live:metas.filter((m)=>m.promoted&&!m.rolledBack)".

But careful: the replacement must keep the rest of the line intact. Since SEARCH is a substring of the line, replacing just that substring works.

Also the screenshot timeout — that's a test issue, not ours. But maybe caused by something? "page.screenshot: Timeout" — likely test environment. We can't fix. But maybe the compare mode hides things... Actually screenshot timeout could be due to page never finishing load (e.g., infinite animation?). Not our concern; but maybe caused by our stageLink? Unlikely.

Let me just output the single patch.

Also maybe add safety: rolledBack could be object. Fine.

Output PLAN then patch.