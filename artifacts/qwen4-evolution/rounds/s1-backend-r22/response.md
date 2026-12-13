PLAN:
1. 失败根因：模型写成 `<<<PATCH frontend/js/tiger.js>>>`，cleanPath 只去掉行首 `>`，行尾 CLOSE 标记 `>>>` 被留在路径里 → "path not in whitelist"。
2. 修 cleanPath：循环剥离行尾 CLOSE 标记与尾部 `>`/引号/空白，再取第一个空白分隔 token。
3. applyBlocks 里对 b.path 再做一次尾部脏字符清理，双保险。
4. 其余逻辑不动。

<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
function cleanPath(head){
  let p=String(head||'').replace(/^\s*>+/,'').trim();
  p=p.replace(/^["'`]+/,'').replace(/["'`]+$/,'').trim();
  p=p.split(/\s+/)[0]||'';
  return p;
}
<<<REPLACE>>>
function cleanPath(head){
  let p=String(head||'').replace(/^\s*>+/,'').trim();
  // 模型常把闭合标记写在同一行：<<<PATCH path>>>，必须剥掉行尾的 CLOSE 标记
  const closeTok=CLOSE;
  for(;;){
    const t=p.trim();
    if(t.endsWith(closeTok))p=t.slice(0,-closeTok.length);
    else break;
  }
  p=p.replace(/[>\s]+$/,'').trim();
  p=p.replace(/^["'`]+/,'').replace(/["'`]+$/,'').trim();
  p=p.split(/\s+/)[0]||'';
  p=p.replace(/[`"'<>]+$/,'').trim();
  return p;
}
<<<END>>>
<<<SEARCH>>>
    const rel=safeRel(b.path);
<<<REPLACE>>>
    const rel=safeRel(String(b.path||'').replace(/[`"'<>]+$/,'').trim());
<<<END>>>
<<<END>>>

DONE