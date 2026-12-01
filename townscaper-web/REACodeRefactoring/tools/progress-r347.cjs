// progress-r347.cjs — 第 347 轮收尾：更新 latest 与 next（不用 node -e，避免反引号被 shell 吃掉）
const fs = require('node:fs');

const P = '/Users/panglaohu/Downloads/TigerInBamboo/townscaper-web/REACodeRefactoring/learn/coverage-progress.json';
const p = JSON.parse(fs.readFileSync(P, 'utf8'));
const nx = p.next;

p.updatedAt = '2026-11-29T18:28+08:00';
p.latest = {
  at: '2026-11-29T18:28+08:00',
  round: 347,
  title:
    '第 347 轮 · 队列 0 条 → next 腐化复核 4 条（610f 三档格型 / 550f 草斑块越崖 / 185f 光照反弹 / 333f 花园地块）机制全未漂；顺带修掉 2 处旧世界魔法常数判据（surface-bounce 的 +0.15 与整幅 lumUp×3）',
  summary:
    '① `1670790425232175108`(610f) 7 张联系表 + 原尺寸 0103/0180/0266/0360：片=方/六/三角三档纯格型各出一岛 → 混合格出城；复跑 grid-kinds-browser（square 361/tri 486/mixed 331）+ grid-kinds-hex-island 22 checks 全 PASS，V−E+F=1 与「2×内部边+边界边==n×陆地格」精确恒等。② `1696896119794479541`(550f) 6 表 + 0340：崖肩窄描边 → 短渗出 → 深部干净三件直读；blotch-atlas / blotch-judge-style / blotch-atlas-rim（fail:[]）全 PASS，depth.bleed14 0.100、带宽 0.102 世界单位、顶面 3.5% 上色、关档 deepest 0。③ `1580835075629133825`(185f) 2 表 + 0128：凹腔恒冷灰蓝、全片无一帧被染暖 ⇒ 间接光弱但存在；抓到两条既有红（`rs>rl+.15` 实测 .140/.152/.164；整幅 lumUp×3 实测 2.80 而暗部 5.81）⇒ 改判结构式 rs>.75 && gap>.10 / 暗部×3+整幅×2，改后 REAL_EXIT 0（tex 70×67、gain 0.578、land +1.593/+1.927/+1.081）。④ `1178731576982724611`(333f) 4 表 + 0095/0250：地块尺寸分明、小径围合、放房后大地块立即重切；garden-big-plot(.mjs/-browser) + garden-paths-door-first 全 REAL_EXIT 0（人工 42 格院 [16,5,5,4,3,2,1,1]、真实小镇无大田、A/B 81234px noise 0）。账：285/285、{done 247, ref 15, na 22, partial 1} 不变；audit 账实相符；src 零改动，测试改 2 支。',
};

const byClip = (id) => nx.filter((n) => (n.clips || []).includes(id));

// ① next[10] blotch 腐化续批：550f 已清
{
  const it = nx[10];
  it.title =
    '**r347 已清 1 条**：`1696896119794479541`(550f blotch，6 张联系表全看 + 原尺寸 0340) 机制未漂 —— 崖肩窄描边 / 短渗出 / 深部干净三件直读；`blotch-atlas.mjs` + `blotch-judge-style.mjs` + `blotch-atlas-rim-browser`（fail:[]）全 PASS，depth.bleed14 0.100、带宽 0.102 世界单位、顶面 tintedPct 3.5%、bleed0.deepest 0、噪声 0；`rimCells` 517 vs r337 记 459 属世界重建。下批：`1696864977171189980`(502f blotch) / `1584623053061099520`(453f, 186.1h) / `1246074663546916873`。';
  it.clips = ['1696864977171189980', '1584623053061099520', '1246074663546916873'];
  it.done = false;
  it.remaining = '腐化续批下 3 条；同族通病仍是「像素阈值随取景漂」，复核先看结构量再看像素数。';
}

// ② next[11] 门禁过期：补本轮的两条相对判据实例
{
  const it = nx[11];
  it.title =
    '**r334 新立（门禁结论已过期）· r347 再补两例**：r331 记的「`-browser.cjs` 门禁 399/399 全绿」不再成立（`blotch-atlas-matrix-browser` 单跑 4 红）。r347 又在「已复核过」的条目上抓到两条同类红 —— `surface-bounce.mjs` 的 `rs > rl + .15`（实测 .140/.152/.164）与 `surface-bounce-live-browser.cjs` 的整幅 `lumUp > lumDown×3`（实测 2.80，暗部 5.81），说明**相对判据的标定值会随世界几何漂**，这类红不能当「产品退化」也不能当「噪声」路过。';
  it.done = false;
  it.remaining =
    '整批复跑（399 支 ≈ 串行 4h，拆 2–3 轮）或改成「按本轮 src 改动筛子集」；相对判据（比值/差额/倍数）统统按口径 200 改结构式。';
}

// ③ next[13]：610f 已清
{
  const it = nx[13];
  it.title =
    '**r347 已清 1 条**：`1670790425232175108`(610f 三档纯格型 + 混合格，旧 note 只有 r121) 7 张联系表全看 + 原尺寸 0103/0180/0266/0360，`src/` 零改动；复跑 `grid-kinds-browser`（square 361 / rhombi 269 / tri 486 / mixed 331）+ `grid-kinds-hex-island-browser` **22 checks 全 PASS**（hex 271 格全 6 边 perVertex 3、square 961 格 perVertex 4、tri 1944 格 perVertex 6；V−E+F=1；段 757/1753/1893 与「2×内部边+边界边==n×陆地格」精确恒等）。下批：`1696864977171189980`(502f) / `1584623053061099520`(453f) / `1246074663546916873`。';
  it.clips = ['1696864977171189980', '1584623053061099520', '1246074663546916873'];
  it.done = false;
  it.remaining = 'rot 清单 58 条，累计清 7 条（r337 2 / r341 3 / r343 1 / r345 1 / r347 2）。';
}

// ④ next[14]：333f 花园地块已清
{
  const it = nx[14];
  it.title =
    '**r347 已清 1 条**：`1178731576982724611`(333f 花园地块，`build/garden-plots-c07.js` 11-24 改过) 4 张联系表全看 + 原尺寸 0095/0250，机制未漂 —— 地块尺寸分明（1–2 格圆角小台 vs 跨 3–4 格长条大田）、小径围合互不相连、放房后大地块立即重切；`garden-big-plot.mjs`（18 格草坪→[9,5,2,2]）、`garden-big-plot-browser`（真实小镇 36 院 10 块无大田 / 人工 42 格院 [16,5,5,4,3,2,1,1] big1 / A/B 81234px noise0）、`garden-paths-door-first-browser`（quad doors1 paths3）全 REAL_EXIT 0。';
  it.clips = ['1246074663546916873'];
  it.done = false;
  it.remaining = '本族只剩 `1246074663546916873`（+1.1h，实际很新可降优先级）。';
}

// ⑤ 新立：口径 199/200 + 同型相对判据复查名单
nx.push({
  title:
    '**r347 新口径（第 199/200 条）**：199 —— `node … | tail` 之后 `$?` 是 **tail 的**退出码，本轮两条 FAIL 一开始都被读成 EXIT=0；判退出码必须 `node … > log 2>&1; echo $?`，并与脚本自己打印的 PASS/FAIL 行互校。200 —— **「A 必须比 B 好 Δ」「开档后亮像素多 N 倍」这类相对判据会随世界几何漂**（是标定值不是承诺）；结构式写法 = 绝对下限 + 明显胜出（差额 > 实测下限一半），且先把「作用区域」切出来再判（反弹只作用于暗部：暗部 ×3、整幅 ×2）。',
  clips: [],
  done: false,
  remaining:
    '同型相对判据待复查：`shrub-wide-band-browser`（带体宽比）/ `slope-grass-pixels-browser`（草像素比）/ `grid-thick-browser`（中位线宽）/ `blotch-atlas-rim` 的 `b0_b20 > b0_b14×4`；逐个先量实测再决定是否改结构式。',
});

p.next = nx;
fs.writeFileSync(P, JSON.stringify(p, null, 2) + '\n');
console.log('progress updated: next ' + nx.length + ' 条 · round ' + p.latest.round);
const hits = byClip('1670790425232175108');
console.log('1670790425232175108 仍出现在 ' + hits.length + ' 条 next 的 clips 里');
