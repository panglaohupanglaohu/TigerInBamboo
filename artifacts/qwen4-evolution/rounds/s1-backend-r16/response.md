PLAN
1. 覆盖层文件返回失败根因：resolveEvoPath 返回的 overlay 路径带 `/tmp/...` 前缀，而 ROOT 已解析为 `/private/tmp/...`，静态服务端的 ROOT 沙箱校验会判越界。
2. 修复：模块加载时用 realpathSync 归一化 ROOT；resolveEvoPath 命中覆盖层时返回 realpathSync(overlay)。
3. nodeCheck（--input-type=module + stdin）与 runDiff（--label a/ b/）在磁盘版本中已符合规格，本轮不重复改动。
4. 只输出 evolution-api.mjs 的两组 PATCH，static-server.mjs 无需再改。

<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
const ROOT=normalize(join(new URL('.',import.meta.url).pathname,'..'));
<<<REPLACE>>>
// macOS 上 /tmp 是 /private/tmp 的符号链接：ROOT 与 EVO_DIR 必须用 realpath 归一化，
// 否则字符串级的路径比较（沙箱校验、within 判定）会因前缀不一致而误判。
const ROOT=(()=>{
  const p=normalize(join(new URL('.',import.meta.url).pathname,'..'));
  try{return realpathSync(p);}catch{return p;}
})();
<<<END>>>
<<<SEARCH>>>
  if(!overlayUsable){
    return {genId,rel,file:join(ROOT,rel)};
  }
  return {genId,rel,file:overlay};
<<<REPLACE>>>
  if(!overlayUsable){
    return {genId,rel,file:join(ROOT,rel)};
  }
  // 返回 realpath 归一化后的覆盖层路径：调用方（静态服务）会用 ROOT 做沙箱校验，
  // 若这里返回未归一化的 /tmp/... 路径会被判为越界而回落原文件。
  try{return {genId,rel,file:realpathSync(overlay)};}catch{return {genId,rel,file:overlay};}
<<<END>>>
<<<END>>>

DONE