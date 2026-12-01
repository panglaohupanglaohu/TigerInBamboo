/**
 * patch-seam-stitch.mjs — 1459169210752507904「And another」第 258 轮：
 * 补丁缝的**独立过渡顶点表**（`grid.js#stitchPatchSeams`）对老路径（`unshearPatches`）的对拍。
 *
 * 老路径把"补丁内正方"压在共享顶点表上：跨补丁共角按大补丁先占，另一块补丁第一圈被剪歪
 * → 1573 格里 35 格反向，且 r244 把整条收缩曲线跑到 0.545（内缩 45%）仍有 3 格反向。
 * 新路径给每块补丁造私有顶点（整数格点，正交基 + 整数吸附），缝上按边补三角带。
 *
 * 跑：node tests/patch-seam-stitch.mjs
 */
import { buildMixedGrid, stitchPatchSeams, unshearPatches, signedArea } from '../src/core/grid.js';
import { patchLayout } from '../src/core/grid-wireframe.js';

let pass = 0;
let fail = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { pass++; console.log(`  ✓ ${name}${extra ? ' · ' + extra : ''}`); }
  else { fail++; console.log(`  ✗ ${name}${extra ? ' · ' + extra : ''}`); }
};
const f2 = (x) => (Math.round(x * 100) / 100).toFixed(2);
const OPTS = { rigid: 20, mergeRate: 0.95 };

/** 面绕序 / 面积 / 流形（每条边最多 2 个面）。 */
function audit(grid) {
  let bad = 0, tiny = 0, minArea = Infinity;
  const edgeUse = new Map();
  const key = (a, b) => (a.id < b.id ? `${a.id}_${b.id}` : `${b.id}_${a.id}`);
  for (const c of grid.cells) {
    const a = signedArea(c.pts.map((p) => ({ x: p.x, z: p.z })));
    if (a > 1e-9) bad++;                      // cells.pts 已反绕序 → 正常为负
    minArea = Math.min(minArea, Math.abs(a));
    if (Math.abs(a) < 1e-6) tiny++;
    for (let i = 0; i < c.n; i++) {
      const k = key(c.pts[i], c.pts[(i + 1) % c.n]);
      edgeUse.set(k, (edgeUse.get(k) || 0) + 1);
    }
  }
  let over = 0;
  for (const n of edgeUse.values()) if (n > 2) over++;
  const ids = grid.verts.map((v) => v.id);
  return {
    bad, tiny, minArea, over,
    idOk: ids.every((id, i) => id === i) && new Set(ids).size === ids.length,
    cells: grid.cellCount,
    tris: grid.cells.filter((c) => c.n === 3).length,
    quads: grid.cells.filter((c) => c.n === 4).length,
  };
}

console.log('① 老路径（共享顶点 + 等比收缩）—— r244 的账，作为对照');
const legacy = buildMixedGrid({ ...OPTS, square: 1, stitch: 0 });
const la = audit(legacy);
ok('老路径翻面 35 格（r244 基线，不粉饰）', legacy.square.flips === 35 && la.bad === 35, `flips=${legacy.square.flips} bad=${la.bad}`);
ok('老路径缩到 0.886 仍翻了 35 格', Math.abs(legacy.square.scale - 0.886) < 0.01, `scale=${legacy.square.scale}`);

console.log('\n② 新路径（私有顶点 + 缝带）—— 翻面应当归零');
const fresh = buildMixedGrid({ ...OPTS, square: 1 });
const fa = audit(fresh);
ok('翻面 0 格（35 → 0）', fresh.square.flips === 0 && fa.bad === 0, `flips=${fresh.square.flips} bad=${fa.bad}`);
ok('不再需要"缩一缩"（scale 项已退场，stitched=1）', fresh.square.stitched === 1, `stitched=${fresh.square.stitched}`);
ok('没有零面积/退化三角（slivers=0 且实测 minArea > 0）', fresh.square.slivers === 0 && fa.tiny === 0 && fa.minArea > 0, `minArea=${fa.minArea.toFixed(6)} slivers=${fresh.square.slivers}`);
/* 第 259 轮：缝带三角会共用一条边（r258 实测 7 条边被 3–4 个面共用）。现在补三角前先查
 * 边的已用面数，满了就丢（记 bandDrop）—— 非流形必须为 0，不靠"少于 0.5%"糊过去。 */
ok('超用边 0 条（r258 的 7 条在 r259 消掉）', fa.over === 0, `${fa.over} 条 / 丢 ${fresh.square.bandDrop} 片三角`);
ok('顶点 id 压实为 0..n-1（数组下标即 id）', fa.idOk, `${fa.cells} 格 / ${fresh.verts.length} 顶点`);
ok('四边格数不变（1331 格），只补三角', fa.quads === la.quads, `${la.quads} → ${fa.quads}`);
ok('三角格增量 = 缝带格数', fa.tris === la.tris + fresh.square.bandCells, `${la.tris} ＋ ${fresh.square.bandCells} = ${fa.tris}`);
/* 第 267 轮**契约改写**：加了「贴合级裂口焊死」之后，bandEdges 不再是裂口总数 ——
 * 一部分裂口（两侧落点相差 ≤ 0.5 格）被合成同一条缝，不再补带。所以断言改成**不变式**：
 * 焊死的缝 + 补带的缝 = 不焊时的裂口总数（一条都不许悄悄丢）。 */
const noWeld = buildMixedGrid({ ...OPTS, square: 1, weld: 0 });
ok('焊死 + 补带 = 不焊时的裂口数（528，一条不丢）',
  fresh.square.bandEdges + fresh.square.weldEdges === noWeld.square.bandEdges,
  `${fresh.square.bandEdges} 补带 ＋ ${fresh.square.weldEdges} 焊死 = ${noWeld.square.bandEdges}，不焊时 ${noWeld.square.bandEdges} 条`);
ok('补丁内仍是精确正方（角偏差靠 grid-patch-square.mjs 的 0.00° 那条）', fresh.square.patches === 6, `${fresh.square.patches} 块`);
ok('裂口宽度如实记（maxMove 世界单位）', fresh.square.maxMove > 0, `${f2(fresh.square.maxMove)}`);

console.log('\n②b 缝带宽度（第 259 轮新口径：按格计，片内 frame-0200 的绿带只有 1 格）');
const bw = fresh.square.bandWidth;
ok('每条裂口都记了宽度（条数 = bandEdges）', !!bw && bw.cells === fresh.square.bandEdges, `${bw && bw.cells} / ${fresh.square.bandEdges}`);
ok('宽度按格计（cellSize 与正交点阵的单格边长同量级）', fresh.square.cellSize > 0.5 && fresh.square.cellSize < 0.65, `格距 ${fresh.square.cellSize}`);
ok('读数如实：带比片内宽（p50 > 1 格，不粉饰）', bw.p50 > 1, `p50 ${bw.p50} / p90 ${bw.p90} / max ${bw.max} 格`);
ok('带内的针状度也记（p90 越大越"凌乱"）', !!fresh.square.bandAspect && fresh.square.bandAspect.p90 > 1, `p50 ${fresh.square.bandAspect.p50} / p90 ${fresh.square.bandAspect.p90}`);

console.log('\n②c 贴合级裂口焊死（第 267 轮）：差 ≤ 0.5 格的两侧落点合成同一条缝');
/* r267 把缝带三角拆开量过（默认口径 radius22）：中位三角最长边 1.26 格、**厚度只有 0.30 格**，
 * 2210 片里 387 片面积 < 0.05 格² —— 所谓「一片凌乱细针」不是带宽造成的，是位移沿缝差分
 * （一端 0、一端 1 格）被填成薄楔子。片内 frame-0200 的绿带是格级三角，没有这种针。
 * 处置：同一原始顶点上各侧落点相差 ≤ weld 格就合成一个顶点（位置取均值），不补带。
 * weld=0 关掉即回到 r259 行为（对照档保留）。 */
ok('weld=0 一条也不焊（r259 行为可复现）', noWeld.square.weldVerts === 0 && noWeld.square.weldEdges === 0 && noWeld.square.bandEdges === 528,
  `${noWeld.square.bandEdges} 条裂口 / 焊 0`);
/* 第 270 轮：焊接判据从「全体两两最大间距 ≤ tol」改成「按距离聚类」——贴在一起的先焊、
 * 离群的各自留缝（旧口径只要有一侧离得远就整组不焊，另外两侧明明贴在一起也留着）。
 * 读数随之变：22 条 / 42 顶点 → **37 条 / 57 顶点**。*/ 
ok('默认档（weld=0.5）焊掉 37 条缝、57 个顶点（r270 聚类口径）', fresh.square.weldEdges === 37 && fresh.square.weldVerts === 57,
  `${fresh.square.weldEdges} 条 / ${fresh.square.weldVerts} 顶点`);
const oldWeld = buildMixedGrid({ ...OPTS, square: 1, weldCluster: 0 }).square;
ok('weldCluster=0 逐项复现 r267 焊接旧口径（22 条 / 42 顶点 / 带 958）',
  oldWeld.weldEdges === 22 && oldWeld.weldVerts === 42 && oldWeld.bandCells === 958,
  `${oldWeld.weldEdges} 条 / ${oldWeld.weldVerts} 顶点 / 带 ${oldWeld.bandCells} → 聚类 ${fresh.square.weldEdges} / ${fresh.square.weldVerts} / ${fresh.square.bandCells}`);
ok('焊死不改四边格数（1331 格一块不少）', fa.quads === la.quads, `${la.quads} → ${fa.quads}`);
ok('焊死仍流形、不翻面', fa.over === 0 && fresh.square.flips === 0, `超用边 ${fa.over} / 翻面 ${fresh.square.flips}`);
const dflt0 = buildMixedGrid({ radius: 22, square: 1, rigid: 20, weld: 0 }).square;
const dflt1 = buildMixedGrid({ radius: 22, square: 1, rigid: 20 }).square;
/* 第 270 轮：聚类焊接多焊掉 50 片 → 1608 变 1558（同样不焊是 2210） */
ok('默认口径下缝带三角少 29.5%（2210 → 1558）', dflt0.bandCells === 2210 && dflt1.bandCells === 1558,
  `${dflt0.bandCells} → ${dflt1.bandCells}`);
/* 第 276 轮改口径：这一条原来断言「聚类焊接把 p50 从 4.59 压到 3.36」。缝带内部翻转上来
 * 之后两档 p50 都掉到 2.1 上下（翻转吃掉了焊接那点针状收益），**差值不再有判别力**，
 * 留着会变成"守着一个已经不存在的现象"。改断言仍成立的那半边：
 *   · 带格数 −29.5%（纯拓扑，翻转不改）—— 见上一条；
 *   · 两档 p50 都落在 2.2 以内、差 ≤0.3（即焊接对针状度已无显著影响，别再拿它说事）。*/
ok('翻转之后焊接对 p50 已无判别力（两档都 ≤2.3、差 ≤0.3）',
  Math.abs(dflt1.bandAspect.p50 - dflt0.bandAspect.p50) <= 0.3 && dflt1.bandAspect.p50 < 2.3,
  `p50 ${dflt0.bandAspect.p50} → ${dflt1.bandAspect.p50}；p90 ${dflt0.bandAspect.p90} → ${dflt1.bandAspect.p90}`);

console.log('\n②d 边界折中旋钮（第 268 轮 `edge`）：带宽 ↔ 补丁内正方，分两个补丁尺度口径量');
/* r267 把「带宽 2.598 格 vs 片内 1 格」挂成唯一的带宽缺口。本轮给边界顶点加折中旋钮
 * （edge=1 → 边界一格不挪），想用"少挪边界"换窄缝。结论**分口径**，不能一句话下：
 *   · 默认口径（mergeRate .55，补丁小）：带宽 p50 1.198 → 1.02（edge .2）→ 0.788（edge .5），
 *     缝带三角 1608 → 1084（−33%），**翻面恒 0** —— 片内 1 格在这一档已经够得着。
 *   · 大补丁口径（mergeRate .95，对应片内 6 块 10×12 补丁）：2.598 → 2.204（edge .2）→ 1.451（.5），
 *     但边界格开始翻面（0 → 5 → 54）—— 位移是"整块补丁按正交基重排"的累积（单点最多 4.53
 *     世界单位 ≈ 8 格），按住边界就是把这份差全砸在第一圈格子上。→ **大补丁下带宽与
 *     "补丁内精确正方"互斥**，不是参数没调好；要真到 1 格只能"补丁更小/本来就方"（改生成期）。
 * 旋钮保留为对照档，别再拿它当"带宽还能调"的证据。第 270 轮换成聚类焊接后，默认档读数整体前移
 * 一格（带格 1608 → 1558、weld 203 → 246、p50 1.198 → 1.255），**趋势不变**（仍单调收窄、翻面恒 0）。 */
const e0 = buildMixedGrid({ radius: 22, rigid: 20, square: 1 }).square;
const e2 = buildMixedGrid({ radius: 22, rigid: 20, square: 1, edge: 0.2 }).square;
const e5 = buildMixedGrid({ radius: 22, rigid: 20, square: 1, edge: 0.5 }).square;
const e9 = buildMixedGrid({ radius: 22, rigid: 20, square: 1, edge: 1 }).square;
ok('edge=0 逐项复现 r270 默认档（聚类焊接：1558 / 246 / 1.255）', e0.bandCells === 1558 && e0.weldEdges === 246 && e0.bandWidth.p50 === 1.255,
  `bandCells ${e0.bandCells} / weld ${e0.weldEdges} / p50 ${e0.bandWidth.p50}`);
ok('默认口径：折中把带宽压到 1 格以下且**不翻面**（1.198 → 1.02 → 0.788）',
  e0.bandWidth.p50 > e2.bandWidth.p50 && e2.bandWidth.p50 > e5.bandWidth.p50 && e5.bandWidth.p50 < 1
    && e0.flips === 0 && e2.flips === 0 && e5.flips === 0,
  `p50 ${e0.bandWidth.p50} → ${e2.bandWidth.p50} → ${e5.bandWidth.p50}；带格 ${e0.bandCells} → ${e5.bandCells}（−${Math.round((1 - e5.bandCells / e0.bandCells) * 100)}%）；flips ${e0.flips}/${e2.flips}/${e5.flips}`);
const big0 = buildMixedGrid({ radius: 22, rigid: 20, mergeRate: 0.95, square: 1 }).square;
const big2 = buildMixedGrid({ radius: 22, rigid: 20, mergeRate: 0.95, square: 1, edge: 0.2 }).square;
const big5 = buildMixedGrid({ radius: 22, rigid: 20, mergeRate: 0.95, square: 1, edge: 0.5 }).square;
ok('大补丁口径：带宽收窄的代价是边界格翻面（2.598 → 1.451，flips 0 → 54）—— 互斥如实记',
  big0.bandWidth.p50 > big5.bandWidth.p50 && big0.flips === 0 && big2.flips > 0 && big5.flips > 40,
  `p50 ${big0.bandWidth.p50} → ${big5.bandWidth.p50}；flips ${big0.flips}/${big2.flips}/${big5.flips}`);
ok('edge=1 时缝带消失但补丁废了（翻面 >0）', e9.bandCells === 0 && e9.bandEdges === 0 && e9.flips > 0,
  `${e9.edgeVerts} 个边界顶点钉住 / flips ${e9.flips}`);

console.log('\n③ 刚体对齐开关（align=1）：只换"转多少"，不换拓扑');
const al = buildMixedGrid({ ...OPTS, square: 1, align: 1 });
const aa = audit(al);
ok('align=1 也不翻面', al.square.flips === 0 && aa.bad === 0, `bad=${aa.bad}`);
ok('align=1 把最大位移压小（4.53 → 3.10）', al.square.maxMove < fresh.square.maxMove - 0.5, `${f2(fresh.square.maxMove)} → ${f2(al.square.maxMove)}`);
ok('align=1 记下转了多少度（14.11°）', Math.abs(al.square.alignDeg - 14.11) < 0.5, `${f2(al.square.alignDeg)}°`);
/* 第 267 轮：这条原来是「格数/顶点数完全相同，只动位置」——焊接上线后不成立：
 * 焊不焊取决于两侧落点差，而 align 会改落点，所以带格数会跟着变（2330 → 2349 这一档）。
 * 真正该守的是**四边格一块都没少**（换基只改形状，不改哪些格是四边格）。 */
ok('align=1 不动四边格（只改形状与焊点判断）', aa.quads === fa.quads, `四边格 ${fa.quads} / ${aa.quads}；带格 ${fa.tris - la.tris} → ${aa.tris - la.tris}`);

console.log('\n④ 工具函数直接调用：入参不被改写');
const base = buildMixedGrid(OPTS);
const snapshot = base.verts.map((v) => `${v.id}:${v.x.toFixed(6)},${v.z.toFixed(6)}`).join('|');
/* finishGrid 把 pts 反了绕序、familyDeg 落在 cell.family 上 → 造入参时还原成 polys 形态 */
const asPolys = () => base.cells.map((c) => { const p = c.pts.slice().reverse(); p.family = c.family; p.familyDeg = c.family; return p; });
const st = stitchPatchSeams(asPolys(), base.verts, { pull: 1 });
ok('返回新顶点表（长度 ≠ 入参）', st.verts.length !== base.verts.length, `${base.verts.length} → ${st.verts.length}`);
ok('入参顶点逐字未改', snapshot === base.verts.map((v) => `${v.id}:${v.x.toFixed(6)},${v.z.toFixed(6)}`).join('|'));
ok('pull=0 时原样返回（不裂不缝）', stitchPatchSeams(asPolys(), base.verts, { pull: 0 }).info.bandCells === 0);

console.log('\n⑤ 关档 / 确定性');
const off = buildMixedGrid({ ...OPTS, square: 0 });
ok('square=0 不缝（不留 square 档、格数回到 1573）', !off.square && off.cellCount === 1573, `${off.cellCount} 格`);
const again = buildMixedGrid({ ...OPTS, square: 1 });
ok('同参两次逐项相同', JSON.stringify(again.square) === JSON.stringify(fresh.square));
const pl = patchLayout(fresh);
ok('patchLayout 在缝后仍能给读数（不炸）', pl.patchCount > 0 && pl.edgeKinds.seam > 0, `${pl.patchCount} 组 · seam ${pl.edgeKinds.seam}`);
/* 第 259 轮：缝带切断了四边↔四边邻接，靠共边连通会把一块读成两块 → 生成期块号写进
 * cell.patchBlock，patchLayout 优先用它。剩下的 12 组里成块的只有 6 块（另 6 组是 10 个
 * 散落四边格，patchLatticeBlocks 要求 ≥4 格才成块，与换基无关）。 */
ok('补丁块号写进了格（读侧可用）', fresh.cells.filter((c) => c.patchBlock != null).length > 1000, `${fresh.cells.filter((c) => c.patchBlock != null).length} 格带块号`);
ok('成块补丁 6 块（r258 的 6→12 是读数失真，已分开记）', pl.majorPatchCount === 6 && pl.patchCount > pl.majorPatchCount, `成块 ${pl.majorPatchCount} / 全部 ${pl.patchCount}`);
const plOld = patchLayout(buildMixedGrid({ ...OPTS, square: 1, stitch: 0 }));
ok('老路径没有块号（口径不串档）', plOld.majorPatchCount === 3, `老路径成块 ${plOld.majorPatchCount} / 全部 ${plOld.patchCount}`);

console.log('\n⑥ 针状度的病根（第 270 轮）：针不在「楔子」而在**扭结薄四边**');
/* r267/r268 把「一片凌乱细针」记成「一端 0、一端 1 格的楔子」。本轮把每条裂口的两个端帽
 * 与鞋带面积都量出来：针状三角 461/1608 片来自**四边裂口**，而这些四边的端帽并不小
 * （capA 1.556 格、capB 0.446 格），缝长才 0.994 格 —— 两侧顶点沿缝方向**错开了一格多**，
 * 四边形是「长 1 格、厚 0.07 格」的扭结平行四边形。薄四边形**任何**三角剖分都必含细三角
 * （不插点就没有形心可绕），所以：
 *   · 绕形心扇 4 片 → 实测更差（p90 35.68 → 50.72、max 2747 → 38387），已回滚；
 *   · 真解只能是在两侧边上插投影点（Steiner）→ 必生 T 字接头 → 必须连修边一起做。
 * 本段把这三个读数钉住，下一轮不必重新论证。 */
const diagGrid = buildMixedGrid({ radius: 22, rigid: 20, square: 1 });
const diag = diagGrid.square;
const dag = audit(diagGrid);
const diagOld = buildMixedGrid({ radius: 22, rigid: 20, square: 1, weldCluster: 0 }).square;
/* 第 276 轮：**缝带内部 Lawson 边翻转**（`flipPasses`，默认 8）。r270 的结论是
 * 「薄四边形任何剖分都必含细三角、只能 Steiner 插点」——那条只对**单条裂口内部**成立；
 * 相邻两条裂口补出来的三角之间还隔着一条**自由的内部边**，翻它不增删顶点、不动补丁格、
 * 不生 T 字接头，于是「先各自填、再在缝带内部按最小角迭代翻边」可以把放射状长针吃掉。
 * 下面这组读数就是前后对照，不许再拿 p90 34.47 当现状。 */
const diagNoFlip = buildMixedGrid({ radius: 22, rigid: 20, square: 1, flipPasses: 0 }).square;
ok('针状三角几乎全部来自四边裂口（tri 裂口只占个位数）',
  (diag.needleByTag.quad || 0) > (diag.needleByTag.tri || 0) * 5,
  `quad ${diag.needleByTag.quad} / tri ${diag.needleByTag.tri || 0} / tri-x ${diag.needleByTag['tri-x'] || 0} / quad-x ${diag.needleByTag['quad-x'] || 0}`);
ok('聚类焊接把「两侧边互相穿过」的裂口从 123 条压到 99 条',
  diagOld.seamCross === 123 && diag.seamCross === 99, `${diagOld.seamCross} → ${diag.seamCross}`);
ok('关掉翻转时仍是 p90 34.47 那一档（旧账可复现，对照档不删）', diagNoFlip.bandAspect.p90 > 30,
  `p90 ${diagNoFlip.bandAspect.p90} / max ${diagNoFlip.bandAspect.max}`);
ok('缝带内部翻转把 p90 从 30+ 压到 10 以下', diag.bandAspect.p90 < 10,
  `p90 ${diagNoFlip.bandAspect.p90} → ${diag.bandAspect.p90}`);
ok('翻转把可见针压到 1/4 以下', diag.needleVisible * 4 <= diagNoFlip.needleVisible,
  `可见针 ${diagNoFlip.needleVisible} → ${diag.needleVisible}（隐形 ${diag.needleSlit} / 退化 ${diag.degenerate}）`);
ok('翻转只动缝带内部：带宽、带格数、四边格角偏差一格不变',
  diag.bandWidth.p50 === diagNoFlip.bandWidth.p50 && diag.bandCells === diagNoFlip.bandCells,
  `宽 ${diagNoFlip.bandWidth.p50} → ${diag.bandWidth.p50} / 带 ${diagNoFlip.bandCells} → ${diag.bandCells}`);
ok('翻转后仍流形、不翻面（新对角线不许与已有边撞）', diag.flips === 0 && dag.over === 0,
  `flips ${diag.flips} / 超用边 ${dag.over} / 翻转次数 ${diag.flipsBand}`);
ok('仍有残留细针（没有全消，不粉饰）', diag.needleVisible > 0, `${diag.needleVisible} 片`);

console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'} · ${pass} passed / ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
