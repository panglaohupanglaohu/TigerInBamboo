// progress-r332.cjs — 只改 coverage-progress.json 的 latest / updatedAt / next（不碰别的字段）
const fs = require('fs');
const p = '/Users/panglaohu/Downloads/TigerInBamboo/townscaper-web/REACodeRefactoring/learn/coverage-progress.json';
const j = JSON.parse(fs.readFileSync(p, 'utf8'));
const AT = '2026-11-29T09:25+08:00';

j.latest = {
  at: AT,
  round: 332,
  summary:
    '队列表内 0 条（285/285、audit 账实相符、gifs 285 = data.js 285）→ next 37 条里 done:false 只剩拍板类/口径类，' +
    '按「近期改过 src 的模块 × 证据未重写」自建 4 条：① `1007587812462530561`(682f 瀑布) 片内 6× 裁切读出「凹口在唇线下方 0.18 落差 / 圆顶 1/7 / 内壁比墙亮 1.11×（实测 92.4 vs 83.3）/ 中线近黑窄槽」' +
    '→ 用**贴片**补上（体素零改动，r307 取舍仍成立）：`waterfall.js` 加 `NOTCH_W 0.70 / NOTCH_UP 0.12` + 第三个 mesh，' +
    '新测 `waterfall-notch-browser` 7/7 PASS（内壁 1.10×、窄槽 711px、关开差 13938px、噪声 0），帘形制 10/10 与北境入口 10/10 回归 PASS；' +
    '② `903647529203634176`(654f 矛刺) 片内判定：箭水平直线跨墙跨层 → 「弓手遮挡/楼层判据」**无片内依据不建议加**，`u.brace` 全片无可读镜头 → 继续等语义拍板；' +
    '③ `1480635131614355459`(428f 柔斑) 片内仍是台阶地貌、`blotch-level-seam-browser` 18/18 复跑 → r316 读数未漂；' +
    '④ `1707490932017279035`(257f 边缘灌木) 片内确认岛缘带连续，但 `shrub-band-scale-browser` 90s 未等到页面就绪 ⇒ 标定读数**本轮未复核**（入 next）。' +
    '新口径 184：shader 颜色按线性写 —— 首版 0.40 被 colorspace_fragment 抬成 2.7× 白门框，改 0.058 后 1.10×。账 285/285 不变。',
  files: [
    'artifacts/coverage/1007587812462530561-review.md',
    'artifacts/coverage/903647529203634176-review.md',
    'artifacts/coverage/blotch-level-seam-r316.md',
    'artifacts/coverage/1707490932017279035-review-r105.md',
    'artifacts/coverage/waterfall-notch-r332.png',
    'artifacts/coverage/waterfall-notch-only-r332.png',
    'artifacts/coverage/waterfall-notch-r332.json',
    'tests/waterfall-notch-browser.cjs',
    'tools/evidence-rot-r332.mjs',
  ],
};
j.updatedAt = AT;

// next[31]（瀑布凹口几何）已被本轮贴片路线补掉一块，改成「剩下的是帘顶高度取舍」
j.next = j.next || [];
const n31 = j.next.find((x) => x && typeof x.title === 'string' && x.title.indexOf('r309 新立') === 0);
if (n31) {
  n31.title =
    '**r332 已补一半（贴片路线，未动体素）**：凹口内壁（圆顶 + 内壁亮 1.10× + 沿边压暗 + 中线窄槽）已由 `src/water/waterfall.js` 的 `this.notch` 贴片实现，' +
    '`tests/waterfall-notch-browser.cjs` 7/7 PASS。**仍缺**：① 片内拱顶在草地唇线下方约 0.18 落差（水不从唇口翻下去），本仓帘顶仍贴 `yTop`，' +
    '贴片顶只比帘顶高 0.12·L ⇒ 拱顶露出的一圈偏窄；把帘顶压下去会动 r309 的圆头/上部白像素基线（`waterfall-curtain-browser` ⑥ 的 上部 2416px），' +
    '属**形制取舍、需拍板**；② 窄槽是贴片画的平槽、没有深度；③ 跨级长帘（片内一泻到底 vs 本仓逐级短帘）未做。';
  n31.clips = ['1007587812462530561'];
  n31.done = false;
  n31.remaining = '只剩「帘顶压到唇线下方」这一条要拍板（会动 r309 基线）；窄槽深度与跨级长帘属美术/几何新立项。';
}

// 新增两条：shrub-band-scale 等待条件 + 口径 184
j.next.push({
  title:
    '**r332 新立**：`tests/shrub-band-scale-browser.cjs` 在本机 **90s 内没等到页面就绪**（`page.waitForFunction: Timeout 90000ms exceeded`，一次即止）' +
    '⇒ `1707490932017279035`(257f 边缘灌木) 的标定读数（P90 20px / apothem 130.09px = 0.154 vs 片内 0.138）**本轮未复核**、维持原状。' +
    '下轮先看它 `goto` 的 URL 与 `waitForFunction` 条件（是否指到已改名的场景/入口），别先加超时；修好后连 `1707497006640365880`(600f 同源标定) 一起复跑。',
  clips: ['1707490932017279035', '1707497006640365880'],
  done: false,
  remaining: '测试等待条件未定性；两条灌木带标定读数待复核。',
});

const k = j.next.find((x) => x && typeof x.title === 'string' && x.title.indexOf('记账口径七条') === 0);
if (k) {
  k.title =
    k.title +
    '；(q) **r332 第 184 条**：写 shader 颜色要按**线性**写 —— `colorspace_fragment` 会把线性值再转一次 sRGB，' +
    '按 sRGB 直觉写 `vec3(0.40,0.41,0.47)` 实测亮度 154.8 vs 墙面 57.6（**2.7×**），截图上就是一块发亮白门框；' +
    '改 `0.058/0.054/0.075` 后 63.6 vs 57.7 = 1.10×（片内实测 1.11×）。判据同时改成「1.05×–1.6×」区间，挡住「画过头」这一侧' +
    '（只写「比墙亮」会让白门框也过）。';
  k.done = false;
}

fs.writeFileSync(p, JSON.stringify(j, null, 2) + '\n');
console.log('next', j.next.length, 'latest.round', j.latest.round, 'jsonOk', !!JSON.parse(fs.readFileSync(p, 'utf8')).latest);
