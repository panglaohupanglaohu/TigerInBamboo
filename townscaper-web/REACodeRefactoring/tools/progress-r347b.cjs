// progress-r347b.cjs — 修正 next[16]（已收口项）里过期的检查数：grid-kinds-hex-island 21 → 22 checks
const fs = require('node:fs');
const P = '/Users/panglaohu/Downloads/TigerInBamboo/townscaper-web/REACodeRefactoring/learn/coverage-progress.json';
const p = JSON.parse(fs.readFileSync(P, 'utf8'));
const it = p.next[16];
if (!it || !(it.clips || []).includes('1670790425232175108')) {
  console.error('next[16] 不是预期条目，未改');
  process.exit(2);
}
it.remaining =
  '已收口。三角/四边/六边三档同时成立（`tri-base-graph-browser` 22 checks、`grid-kinds-hex-island-browser` **22 checks** 全 PASS —— r347 复核时数清：每档 ①–⑤ 共 7 条 + 末尾「换网格后场景不丢」1 条，三档 21 + 1 = 22，r339 记的 21 少算了末尾那条）。';
fs.writeFileSync(P, JSON.stringify(p, null, 2) + '\n');
console.log('next[16] 检查数已更正为 22');
