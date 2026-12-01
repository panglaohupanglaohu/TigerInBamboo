// progress-r332b.cjs — 收尾修正：shrub 那条已在本轮修好，next 里那条改成「已收口」
const fs = require('fs');
const p = '/Users/panglaohu/Downloads/TigerInBamboo/townscaper-web/REACodeRefactoring/learn/coverage-progress.json';
const j = JSON.parse(fs.readFileSync(p, 'utf8'));

for (const it of j.next) {
  if (typeof it.title === 'string' && it.title.indexOf('r332 新立') === 0) {
    it.title = '**已收口（第 332 轮，不要再排轮次）**：`tests/shrub-band-scale-browser.cjs` 的 90s 卡死是**旧世界常数** —— ' +
      '第三道等待 `aBand > 45000`，而现地形页实测 `aBand = position.count = 40113`（2516 格、render.calls 37、零 pageerror）。' +
      '改判「aBand 存在 && 与 position 同数 && > 30000」后 **ALL PASS 3/3**：apothem **129.81px**（目标 130，r105 记 130.09）、' +
      '活网格 aBand **13371 三角 / 2325 档 / 0.701–1.360** ⇒ `SHRUB_BAND.max 1.36` 维持不改，`1707490932017279035` 的 r105 标定读数**复核通过**。';
    it.done = true;
    it.remaining = '已收口。以后写等待条件别用网格规模绝对值（体素/烘焙一变就假死）。`1707497006640365880` 若还要复核，用同一支测试即可。';
  }
}
j.latest.summary = j.latest.summary.replace(
  '④ `1707490932017279035`(257f 边缘灌木) 片内确认岛缘带连续，但 `shrub-band-scale-browser` 90s 未等到页面就绪 ⇒ 标定读数**本轮未复核**（入 next）。',
  '④ `1707490932017279035`(257f 边缘灌木) 片内确认岛缘带连续；运行时先卡 90s，探针实测地形页 `aBand=position.count=40113` ⇒ 原判据 `aBand>45000` 是**旧世界常数**（第 2 处测试腐化），改判后 ALL PASS 3/3（apothem 129.81px、aBand 13371 三角 / 2325 档 / 0.701–1.360）⇒ r105 标定复核通过。');
j.updatedAt = '2026-11-29T09:30+08:00';
fs.writeFileSync(p, JSON.stringify(j, null, 2) + '\n');
console.log('ok', j.next.length, JSON.parse(fs.readFileSync(p, 'utf8')).latest.round);
