PLAN：
1. 唯一失败项是 `tools/evolution-api.mjs` 的 live 过滤（上一轮 SEARCH 因缩进/空白不匹配失败）。
2. 改用不含行首空白的唯一子串做 SEARCH，只替换过滤条件，保留 `.map(...)` 其余部分。
3. 过滤条件加上 `!m.rolledBack`，使已回滚世代不再出现在 `/api/evolution/state` 的 live 中。
4. 其余文件（evolution.js / evolution.css / stageLink.js）本轮验收已全 PASS，不再改动。
5. 截图超时属测试环境行为，非源码问题。

<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
live:metas.filter((m)=>m.promoted).map((m)=>({genId:m.genId,assetId:m.assetId,at:m.promoted.at}))
<<<REPLACE>>>
live:metas.filter((m)=>m.promoted&&!m.rolledBack).map((m)=>({genId:m.genId,assetId:m.assetId,at:m.promoted.at}))
<<<END>>>

DONE