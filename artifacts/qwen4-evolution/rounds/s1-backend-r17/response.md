PLAN（3 行）：
1. evolution-api.mjs 三处（nodeCheck 用 `--input-type=module --check` + stdin、runDiff 加 `--label a/ b/`、resolveEvoPath 用 realpath 且不用 within(ROOT) 判定覆盖层）在当前文件中已修好，本轮不动。
2. 剩余 403 来自 static-server 的 `if(!p.startsWith(ROOT))` 守卫；用最小、与空格风格无关的子串替换：把 `p.startsWith(ROOT)` 改成 `(evo||p.startsWith(ROOT))`，等价于「仅当 evo 为 null 且越界时才 403」。
3. 只输出一个 PATCH 块。

<<<PATCH tools/static-server.mjs>>>
<<<SEARCH>>>
p.startsWith(ROOT)
<<<REPLACE>>>
(evo||p.startsWith(ROOT))
<<<END>>>

DONE