// r362 收尾：只改 next / latest / validation / updatedAt（账由 record-review 重算，这里不碰计数）。
const fs = require('fs');
const P = 'learn/coverage-progress.json';
const p = JSON.parse(fs.readFileSync(P, 'utf8'));

p.updatedAt = '2026-11-30T03:02+08:00';
p.latest = {
  at: '2026-11-30T03:02+08:00',
  round: 362,
  title: '第 362 轮 · 瀑布凹口拱顶**压到崖唇下方 0.18**（`NOTCH_UP` 改有符号 +0.12→−0.18，本轮唯一 src 改动）+ battle.js 族腐化复核 3 条（引用测试全绿、机制未漂）+ 顺手收口口径 213 第 2 次复发的两支过期断言',
};

p.validation = {
  framesThisBatch: 2536,
  implementationAcceptedClipsThisBatch: 4,
  implementationPendingClipsThisBatch: 0,
  acceptanceScope:
    '本轮改 src 1 处（waterfall.js 凹口常量 + 2 行注释），改测试 3 支（waterfall-notch-browser ⑥ 判据、waterfall-curtain.mjs 顶点数、badnorth-falls-browser 顶点数）；复核 4 条：1007587812462530561(682) / 946660607008403456(440) / 1007587828992266240(300) / 1022573208590057472(1114)，合计 2536 帧；联系表 7（其中 1114 帧那条 12 张全看）+ 原尺寸 0460/0150/0430 + 3 张实景截图与 2 张裁切全 ViewImage 实看',
  logic:
    'waterfall-curtain.mjs 5/5 PASS(72 顶点/上沿 9/沫带 24) · badnorth-falls-scene.mjs 258 checks ALL PASS(5 seed，默认档 0 帘、?waterfall=2 ≥1 河 2 帘、体素零改动)',
  runtime:
    'waterfall-notch-browser 7/7 PASS(龛顶 1.350 低于帘顶 1.440 = 0.090wu = 0.18 落差，内壁 1.10×、窄槽 635px) · waterfall-curtain-browser 10/10 PASS(帘/崖 0.436、圆头 1→29px、沫带 87 vs 42) · badnorth-falls-browser 10/10 ALL PASS(sheet 576/foam 192=每帘 72/24，开/关差分 35929px) · battle-c01-shore-flowers-browser 18 项 PASS · battle-chalk-scorch-browser ALL PASS 20 项 · melee-feel-browser PASS；截图 waterfall-notch-r332、waterfall-scene-r362-close(-crop2) 全部 ViewImage 实看',
};

p.next[0] = {
  title:
    '**下一轮首选（r362）**：① **待拍板（最老）**：`1459169210752507904` 补丁缝定案 C（唯一出路是改 `patchLatticeBlocks` 分组前提）——本仓最后 1 条 partial；② **待拍板**：碰撞/面积账用的 `rec.walls.q` 比画出曲面内收 0.0252 wu（≈5% 层高）；③ 拍板四项：`1459` 生成期相位 / 灌木带宽 `w≈0.24` / `u.brace` 架矛朝向 / 瀑布帘宽比（见 ④）；④ **瀑布形态续做（不需拍板、不动体素）**：拱顶压唇已做（r362），剩两条二选一 —— ①「跨级长帘」② `CURTAIN_W` 0.44→0.36×? 要把帘/龛宽比从 0.63 提到片内 0.85，需改 `waterfall-curtain-browser` ⑦⑧⑨ 基线，先量再动；⑤ 腐化续批（r362 已结清 `946660607008403456` / `1007587828992266240` / `1022573208590057472`），下一批按 `tools/evidence-rot-r351.mjs --since=72` 取 `943230620242796544`（battle.js 89.9h）/ `1482011744843223042`（view-c11 87.4h）；⑥ **同型复查（口径 213/218）**：`=== 6` 已扫掉瀑布三支，仍剩 `terrainmesh` 的 `rq` 曲面行与 `cage` 的 wall 细分。',
  clips: [],
  done: false,
  remaining: [
    '1459 补丁缝（需拍板）',
    '碰撞面内收 0.0252 wu（需拍板）',
    '拍板：1459 相位 / 灌木 w / u.brace',
    '瀑布：跨级长帘 或 帘/龛宽比 0.63→0.85（改基线前先量）',
    '腐化续批下一批：943230620242796544（battle.js 89.9h）· 1482011744843223042（view-c11 87.4h）',
    '同型复查：terrainmesh rq / cage wall 细分处的顶点数断言',
  ],
};

// 瀑布凹口条（r309 新立）改写成「拱顶已压唇，剩三条」
const i10 = p.next.findIndex((n) => (n.title || '').includes('瀑布「凹口几何」'));
if (i10 >= 0) {
  p.next[i10].title =
    '**r362 部分收口 · 瀑布凹口几何**：① **拱顶压到崖唇下方 0.18 落差已做**（r362，`NOTCH_UP` +0.12→−0.18 有符号，龛顶 1.350 低于帘顶 1.440，唇口外暗晕消失，体素零改动）—— r332 记的「龛顶高于帘顶」方向是反的，片内 f0460 唇下 26/116px = 0.18–0.22 落差；② 仍缺：**水头仍起于崖唇**（片内水头在拱顶下 0.15 落差，龛顶与水头之间露一段偏蓝内壁）；③ 帘/龛宽 0.63 vs 片内 0.85；④ **无跨级长帘**（本仓逐级 6→4→2→1→0 短帘）；⑤ 窄槽无几何深度（仍贴片压暗）。';
  p.next[i10].done = false;
  p.next[i10].remaining =
    '水头应在拱顶下 0.15 落差（会动帘顶基线）；帘/龛宽比 0.63→0.85；跨级长帘；窄槽深度';
}

p.next.push({
  title:
    '**r362 新立 · 口径 218（口径 213 的第 2 次复发，已被同一轮抓住两支）**：改 `waterfall.js` 后照「动过 src 就按模块跑子集」把 5 支瀑布测试全跑了，抓到 `tests/waterfall-curtain.mjs`（判 `count===6`，实测 72 / 沫带 24）与 `tests/badnorth-falls-browser.cjs`（判 `count*6`，实测每帘 72/24）两支**既有红** —— 都是 r356 细分网格后没同步的顶点数断言。判据写法：`72 = 3×4×6`、上/下沿各 9 顶点（每 quad 输出 (A,B,C)+(A,C,D)，A 出现两次）、包络 + aH 全等；浏览器侧按 `count*72` / `count*24`。同型仍未扫：`terrainmesh` 的 `rq` 曲面行、`cage` 的 wall 细分。**教训：改一个几何模块时，必须把该模块的所有测试（含 `.mjs` 逻辑档）都跑一遍，不能只跑「本轮改到的那两支」**。',
  clips: ['1007587812462530561'],
  done: false,
  remaining: '同型剩余：terrainmesh rq / cage wall 细分处的顶点数断言',
});

fs.writeFileSync(P, JSON.stringify(p, null, 2) + '\n');
console.log('progress.json updated · next', p.next.length, '项');
