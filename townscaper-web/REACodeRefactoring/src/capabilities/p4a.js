/**
 * p4a.js — 能力缺口计划 P4 批 a：R 里已重构、但还没进能力树的视频模块，包成系统工坊可执行的显示层能力。
 * 导出 CAPS：[{ meta, match }]；纯数据 + 选址纯函数，不 import three（三维实现见 p4a-layers.js）。
 * 选址常数（P4A_SPOTS）与显示层共用：网格演示铺在小镇外的水面上，平台类演示落在西岩台平顶。
 */
import { top, ground, topIsBuilt } from './ops.js';

const row = (id, cells, focus, score, reason) => ({ id, cells, focus, score, reason });
// sources = 视频 id + REACode 原文件路径（ideas 同列一份，供溯源）
const cap = (meta, match) => ({ meta: { kind: '网格', layer: 'world', kind2: 'layer', params: {}, ...meta, sources: [...meta.sources, ...meta.ideas] }, match });

/** 水面演示位（世界 xz）：北排 infinite / 图分带 / 场面，南排三种纯格 / 混合透视卡片。 */
export const P4A_SPOTS = Object.freeze({
  infinite: [-14, 17], bands: [0, 17], field: [14, 17],
  kinds: [[-16, -17], [-5, -17], [6, -17]], persp: [17, -16],
});

const land = (w) => w.cells.filter((c) => top(w, c.id) > 0);
const near = (w, [x, z], r, pred = () => true) => w.cells.filter((c) => Math.hypot(c.cx - x, c.cz - z) <= r && pred(c))
  .sort((a, b) => Math.hypot(a.cx - x, a.cz - z) - Math.hypot(b.cx - x, b.cz - z) || a.id - b.id);
const water = (w, at, r = 3) => near(w, at, r, (c) => top(w, c.id) === 0).map((c) => c.id);
/** 崖肩格：有邻格更低（或在外圈）的陆格。 */
export function rimCells(w) {
  return land(w).filter((c) => c.edgeNeighbors.some((n) => n < 0 || top(w, n) < top(w, c.id)));
}
/** 平顶未建格：四邻同高、顶不是建筑（与 bary-gizmo / 平台类演示同口径）。 */
export function flatTops(w) {
  return land(w).filter((c) => !topIsBuilt(w, c.id) && c.edgeNeighbors.every((n) => n >= 0 && top(w, n) === top(w, c.id)));
}
/** 在成片最大的平顶层里找 k 个半径 r 内全同高的落点（确定性：候选按到该层平顶重心的距离排序）。 */
export function flatSpots(w, { r = 2.2, k = 1, gap = 1 } = {}) {
  const flat = flatTops(w); if (!flat.length) return [];
  const L = land(w), byLv = new Map(); for (const c of flat) byLv.set(top(w, c.id), (byLv.get(top(w, c.id)) || 0) + 1);
  const hi = [...byLv].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];   // 成片最大的平顶层
  const lvl = flat.filter((c) => top(w, c.id) === hi);
  const cx = lvl.reduce((s, c) => s + c.cx, 0) / lvl.length, cz = lvl.reduce((s, c) => s + c.cz, 0) / lvl.length;
  const ok = (c) => L.every((o) => Math.hypot(o.cx - c.cx, o.cz - c.cz) > r + .6 || top(w, o.id) === hi && !topIsBuilt(w, o.id));
  const cand = lvl.filter(ok).sort((a, b) => Math.hypot(a.cx - cx, a.cz - cz) - Math.hypot(b.cx - cx, b.cz - cz) || a.id - b.id);
  const out = [];
  for (const c of cand) { if (out.every((o) => Math.hypot(o.cx - c.cx, o.cz - c.cz) >= 2 * r + gap)) out.push(c); if (out.length >= k) break; }
  return out.map((c) => ({ cell: c.id, x: c.cx, z: c.cz, top: hi, cells: near(w, [c.cx, c.cz], r).map((o) => o.id) }));
}
/** 与 bary-gizmo.pickGizmoCell 同式（只扫陆格算净空：水格 top=0 不影响最大值）。 */
export function gizmoCell(w) {
  const L = land(w), flat = L.filter((c) => !topIsBuilt(w, c.id) && c.edgeNeighbors.every((n) => n >= 0 && top(w, n) === top(w, c.id)));
  if (!flat.length) return null;
  const clearance = (c) => { let m = 0; for (const o of L) { if (Math.hypot(o.cx - c.cx, o.cz - c.cz) <= 2.4 && top(w, o.id) > m) m = top(w, o.id); } return m - top(w, c.id); };
  return flat.reduce((a, b) => { const ca = clearance(a), cb = clearance(b); if (ca !== cb) return cb < ca ? b : a; return Math.hypot(b.cx, b.cz) < Math.hypot(a.cx, a.cz) ? b : a; });
}
/** 东区（建筑环带）WFC 槽位子网：建筑柱最多的一片，半径 4.5。 */
export function wfcRegion(w) {
  const built = land(w).filter((c) => topIsBuilt(w, c.id));
  if (!built.length) return land(w).slice(0, 60).map((c) => c.id);
  const cx = built.reduce((s, c) => s + c.cx, 0) / built.length, cz = built.reduce((s, c) => s + c.cz, 0) / built.length;
  return near(w, [cx, cz], 4.5, (c) => top(w, c.id) > 0).map((c) => c.id);
}
/** 插点顺序：陆格按 id 哈希洗牌后取前 n 个（确定性）。 */
export function insertOrder(w, n = 200) {
  const h = (i) => { let x = (i * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d) >>> 0; return (x ^ (x >>> 12)) >>> 0; };
  return land(w).map((c) => c.id).sort((a, b) => h(a) - h(b) || a - b).slice(0, n);
}
const tall = (w) => land(w).filter((c) => top(w, c.id) >= 6).sort((a, b) => top(w, b.id) - top(w, a.id) || a.id - b.id);
const take = (arr, n) => arr.slice(0, n);

export const CAPS = [
  cap({ id: 'grid.trigraph-insert', name: 'trigraph 增量插点（新边高亮）', layer3d: 'p4a-triinsert', phase: 'motion',
    summary: '1677242779162877952（279 帧）是三角图增量插点的压力测试：200 步插入后 200 顶点 / 385 三角。这里把小镇陆格格心按确定性洗牌逐个 addTracked 进 TriGraph，'
      + '每步只把这次 Bowyer–Watson 空腔新长出的边染成黄色、其余边灰白，三角网贴在各格顶面高度上一步步长满全岛，插满 200 点后重来。纯显示叠线，不改体素。',
    sources: ['1677242779162877952'], targets: '全岛陆格格心', ideas: ['townscaper-web/REACode/src/triGraph.js', 'townscaper-web/REACode/engine/trigraph.html'],
    modules: ['src/core/trigraph.js', 'src/core/trigraph-edit-c08.js'],
    keywords: ['三角图', '增量', '插点', 'delaunay', 'trigraph', 'incremental', '三角剖分'] },
  (w) => { const ids = insertOrder(w); return ids.length ? [row('triinsert', ids, ids[0], ids.length, `陆格格心 ${ids.length} 个按序插入 TriGraph，新边高亮`)] : []; }),

  cap({ id: 'grid.kinds', name: '三种纯格对照（六边 / 方 / 三角）', layer3d: 'p4a-gridkinds', phase: 'still',
    summary: '1670790425232175108（610 帧）把纯六边形、纯方格、纯三角网格并排放在混合网格旁对照。这里用 grid-kinds-c08 的 PURE_GRIDS 真建三张网格（271 六边 / 961 方 / 1944 三角），'
      + '缩放后作线框铺在小镇南面水上，颜色按每格边数区分（gridKindSummary 统计），与岛上的四边形网格同屏对照。纯显示，不改体素。',
    sources: ['1670790425232175108'], targets: '南面水面三处', ideas: ['townscaper-web/REACode/src/gridmodes.js'],
    modules: ['src/core/grid-kinds-c08.js'],
    keywords: ['格类型', '六边形', '方格', '三角格', 'grid kinds', 'hex', 'square', 'triangle', '网格对照'] },
  (w) => P4A_SPOTS.kinds.map((at, i) => { const ids = water(w, at); return ids.length ? row('kinds:' + i, ids, ids[0], 3 - i, ['六边', '方', '三角'][i] + '格对照线框落在这片水面') : null; }).filter(Boolean)),

  cap({ id: 'grid.infinite-relax', name: '无限四边格流式松弛（焦点漫游）', layer3d: 'p4a-infinite', phase: 'motion',
    summary: '1332410042784641026 / 1302686201401442309 / 1151770831619534848 / 1151137783785771008：无限四边网格按块（patch）生成、三块一簇松弛并无缝插值，'
      + '焦点窗口内最终化、圈外只留未松弛的暗网，远处缓存被丢弃（片中缓存 30–37 块）。这里用 createInfiniteStream + streamWindow 让焦点在北面水上绕圈漫游，'
      + '白线 = 最终化松弛格、灰线 = 圈外未松弛拓扑、青线 = windowDual 黑网对偶。纯显示，不改体素。',
    sources: ['1332410042784641026', '1302686201401442309', '1151770831619534848', '1151137783785771008'], targets: '北面水面',
    ideas: ['townscaper-web/REACode/src/quadinf.js', 'townscaper-web/REACode/src/patchcluster.js', 'townscaper-web/REACode/src/quadgrid.js'],
    modules: ['src/core/infinite.js', 'src/core/infinite-c06.js'],
    keywords: ['无限网格', '流式', '松弛', '对偶', 'infinite grid', 'streaming', 'relax', 'patch', '分块'] },
  (w) => { const ids = water(w, P4A_SPOTS.infinite, 4); return ids.length ? [row('infinite', ids, ids[0], 1, '无限格流式窗口在此水面漫游')] : []; }),

  cap({ id: 'grid.radial-patch', name: '径向 / 庭院补丁嵌入（平顶上）', layer3d: 'p4a-radialpatch', phase: 'still',
    summary: '1301816247479345152 在规则网格里挖出圆域、换成径向环与带天井的庭院环补丁。这里在西岩台成片平顶找两处整片同高的落点，'
      + '用 radial-patch 的 fitTemplatePatch 真把 radial 与 courtyard 两种模板缝进共享网格的副本，补丁新格白线描在台面上、被替换的原格淡灰、边界环与天井孔金色。只在副本上算，不改体素。',
    sources: ['1301816247479345152'], targets: '西岩台平顶', ideas: ['townscaper-web/REACode/src/gridpatch.js'],
    modules: ['src/core/radial-patch.js'],
    keywords: ['径向补丁', '庭院', '环形', 'radial patch', 'courtyard', '网格补丁', '圆形广场'] },
  (w) => flatSpots(w, { r: 2.2, k: 2 }).map((s, i) => row('patch:' + s.cell, s.cells, s.cell, 2 - i, (i ? 'courtyard' : 'radial') + ` 补丁落在 ${s.top} 层平顶`))),

  cap({ id: 'grid.graph-bands', name: '图分带：BFS 外扩 + 桥（曼陀罗）', layer3d: 'p4a-graphbands', phase: 'motion',
    summary: '1490068909042642944：4 圈同心带、带间辐条正好是桥，BFS 一层层向外搜索，最后按带着色。这里用 graph-bands-c08 的 bandedGraph 建图，'
      + 'bfsLayers 从中心逐层点亮（前沿边白），findBridges 找出的桥标红、twoEdgeComponents 的分量按带上色，平铺在北面水上循环播放。纯显示，不改体素。',
    sources: ['1490068909042642944'], targets: '北面水面', ideas: ['townscaper-web/REACode/src/mandala.js'],
    modules: ['src/core/graph-bands-c08.js'],
    keywords: ['图', '分带', '桥', 'BFS', '连通分量', 'mandala', 'bridge', 'graph bands', '曼陀罗'] },
  (w) => { const ids = water(w, P4A_SPOTS.bands, 4); return ids.length ? [row('bands', ids, ids[0], 1, '曼陀罗图在此水面展开 BFS')] : []; }),

  cap({ id: 'terrain.rock-island-stages', kind: '地形', name: '岩岛五阶段管线（线框→着色→切角→实体）', layer3d: 'p4a-rockstages', phase: 'motion',
    summary: '1471817524148940807：岩岛按 blank → wire → shaded → cuts → solid 五个阶段循环展示（切角 V 形青黄两色、墙面竖缝、平台白块）。'
      + '这里对共享 World 调 rock-island-c08 的 rockIslandStage（cornerCutPlan 二分切角），按 wire → solid 四阶段（blank 空白阶段无可画内容，跳过）依次叠出格线、墙缝、着色台面、青黄切角标记和最高台地白块，略抬高罩在岩台上循环。纯显示，不改体素。',
    sources: ['1471817524148940807'], targets: '全部岩台', ideas: ['townscaper-web/REACode/src/squarehex.js'],
    modules: ['src/core/rock-island-c08.js'],
    keywords: ['岩岛', '管线', '阶段', '切角', '线框', 'rock island', 'pipeline', 'stages', 'corner cut'] },
  (w) => { const ids = land(w).filter((c) => ground(w, c.id) > 0).map((c) => c.id); return ids.length ? [row('rockstages', ids, ids[0], ids.length, `岩格 ${ids.length} 个参与五阶段管线`)] : []; }),

  cap({ id: 'terrain.field-surface', kind: '地形', name: '场面：surface-nets 崩散重组（黏土分身）', layer3d: 'p4a-fieldsurface', phase: 'motion',
    summary: '832633189277409280（192 帧）：体素场经模糊 + surface nets 成黏土般的圆润地形，分块崩散飞起、再拼成另一种形状。'
      + '这里把小镇每列的岩高 / 建筑高栅格化成盒子（rasterizeBoxes 口径），chunkPlan 分块、morphField 在「只有岩石」与「岩石 + 房屋」两种形状间往返，blurField + surfaceNets 每帧出网格，缩小作分身放在北面水上。纯显示，不改体素。',
    sources: ['832633189277409280'], targets: '全岛列高（分身在北面水上）', ideas: ['townscaper-web/REACode/learn/data.js'],
    modules: ['src/core/field-surface.js'],
    keywords: ['场', '等值面', 'surface nets', '黏土', '变形', 'field', 'morph', 'isosurface', '崩散'] },
  (w) => { const ids = land(w).map((c) => c.id); return ids.length ? [row('fieldsurface', ids, ids[0], ids.length, `全岛 ${ids.length} 列栅格化进场`)] : []; }),

  cap({ id: 'camera.mixed-perspective', kind: '相机', name: '混合透视对照卡（竖线平行 vs 汇聚）', layer3d: 'p4a-mixedpersp', phase: 'still',
    summary: '1310503825510367232：混合透视让竖直线保持平行、远处物体照样变小。这里对岛上最高的几根柱子用 mixed-perspective 的 compareProjection 求标准透视与混合矩阵，'
      + 'verticalEdge 投影出每根柱的竖边，画成立在南面水上的对照卡：左半标准透视（竖线汇聚、红），右半混合透视（竖线平行、绿），并从柱顶连细线到卡片。只画示意，不改相机、不改体素。',
    sources: ['1310503825510367232'], targets: '最高柱（塔 / 岩柱）', ideas: ['townscaper-web/REACode/engine/mixedpersp.html'],
    modules: ['src/core/mixed-perspective.js'],
    keywords: ['混合透视', '竖线平行', '投影', '相机', 'mixed perspective', 'projection', 'vertical'] },
  (w) => { const t = take(tall(w), 6).map((c) => c.id); return t.length ? [row('persp', t, t[0], t.length, `${t.length} 根最高柱参与透视对照`)] : []; }),

  cap({ id: 'shore.float-bands', kind: '岸线', name: '浮力色带：平流场在真实地形上流动', layer3d: 'p4a-floatbands', phase: 'motion',
    summary: '1664565063552847873：等离子色带贴在真实几何上流动，CPU 端有同口径孪生。这里用 float-bands 的 createFieldBands 克隆场景里的世界网格，'
      + '把 float-advect 的 advect 平流场（f32 存储）按世界 XZ 投到地形表面，每帧推进若干步，色带在岛面与崖壁上旋转流动。与只做精度矩阵的 field.floatprobe-devices 不同，这是可执行显示层；纯显示，不改体素。',
    sources: ['1664565063552847873'], targets: '世界地形网格', ideas: ['townscaper-web/REACode/src/floatprobe.js', 'townscaper-web/REACode/decolab.html'],
    modules: ['src/world/float-bands.js', 'src/core/float-advect.js'],
    keywords: ['浮力', '色带', '平流', '等离子', 'float bands', 'advect', 'plasma', '流场'] },
  (w) => { const ids = land(w).map((c) => c.id); return ids.length ? [row('floatbands', ids, ids[0], ids.length, '世界网格上铺平流色带')] : []; }),

  cap({ id: 'navigation.vertex-dual', kind: '导航', name: '顶点对偶网脉冲', layer3d: 'p4a-vertexdual', phase: 'motion',
    summary: '959752525867036672（31 帧）：陆面三角化后的顶点对偶网（每个顶点一圈三角形心）在顶面上呼吸脉冲，峰谷比 1.206、周期约 1.3 s。'
      + '这里直接挂 vertex-dual-overlay 的 VertexDualOverlay：refresh 用 vertex-dual 的 vertexDual 从共享 World 陆格出对偶多边形，update 按 dualPulse(t) 缩放。纯显示，不改体素。',
    sources: ['959752525867036672'], targets: '全部陆格顶面', ideas: ['townscaper-web/REACode/src/dual.js', 'townscaper-web/REACode/engine/world.html'],
    modules: ['src/core/vertex-dual.js', 'src/world/vertex-dual-overlay.js'],
    keywords: ['对偶', '顶点对偶', '脉冲', 'dual', 'vertex dual', 'pulse', '导航网'] },
  (w) => { const ids = land(w).map((c) => c.id); return ids.length ? [row('vertexdual', ids, ids[0], ids.length, `陆格 ${ids.length} 个的顶点对偶网脉冲`)] : []; }),

  cap({ id: 'navigation.bary-gizmo', kind: '导航', name: '重心坐标 gizmo（RGB 权重绕行）', layer3d: 'p4a-barygizmo', phase: 'motion',
    summary: '974579499802202113（478 帧）/ 974564862729838592（815 帧）：三角形内一点的重心坐标 gizmo，RGB 三色辐线与球按权重伸缩，baryPrep3 预计算后每次只需 1 次减法 + 1 次点积。'
      + '这里在最开阔的平顶格上挂 bary-gizmo 的 BaryGizmo，点按时间在三角形内绕行，每帧同时与 Cramer 解对账。纯显示，不改体素。',
    sources: ['974579499802202113', '974564862729838592'], targets: '最开阔平顶格', ideas: ['townscaper-web/REACode/src/barycentric.js', 'townscaper-web/REACode/engine/barycentric.html'],
    modules: ['src/world/bary-gizmo.js'],
    keywords: ['重心坐标', 'gizmo', 'barycentric', '三角形插值', '权重'] },
  (w) => { const c = gizmoCell(w); return c ? [row('gizmo:' + c.id, [c.id], c.id, 1, `平顶格 ${c.id}（${top(w, c.id)} 层）四周开阔`)] : []; }),

  cap({ id: 'wfc.slot-trace', kind: 'WFC', name: 'WFC 槽位求解回放 + 局部修复', layer3d: 'p4a-wfctrace', phase: 'motion',
    summary: '865200072685912064（908 帧，8×8 槽位 52 未定 → 0、46 次决策）/ 795010582239997952（151 帧，从网格抽邻接、510 半边对账 0 误差）/ 793806535898136576（局部修复）。'
      + '这里取东区建筑环带的格子，adjacency 的 gridEdgeSlots 判出每条半边是否可接（高差 ≤1），只允许接口 1 落在可接边上的二值管道 tile；solveWFC 带 trace 求解，'
      + '层上逐帧回放候选数柱（越高越未定）与已定格的管道笔画，放完后 repairWFC 改一格、局部重解的格子标红，再循环。纯显示，不改体素。',
    sources: ['865200072685912064', '795010582239997952', '793806535898136576'], targets: '东区建筑环带',
    ideas: ['townscaper-web/REACode/src/slotsolve.js', 'townscaper-web/REACode/src/adjacency.js'],
    modules: ['src/core/wfc.js', 'src/core/adjacency.js'],
    keywords: ['WFC', '波函数坍缩', '槽位', '邻接', '回放', 'trace', 'slot', 'adjacency', 'repair', '修复'] },
  (w) => { const ids = wfcRegion(w); return ids.length ? [row('wfctrace', ids, ids[0], ids.length, `东区 ${ids.length} 格作 WFC 槽位`)] : []; }),

  cap({ id: 'wfc.pipe-repair', kind: 'WFC', name: '管道 tileset 漏口修复（红框 → 接通）', layer3d: 'p4a-piperepair', phase: 'motion',
    summary: '793806535898136576（65 帧）：用很难用的 hard 管道 tileset 摆错之后，红框标出接不上的漏口，逐格贪心修复，片中 3 次清空重建。'
      + '这里在西岩台平顶上立一座小平台，pipe-repair 的 generate（normal 库按接口继承长出 25~32 格连通管，再按比例摆错；hard 库只有直管和两种弯头，生成器只能长 2~5 格，演示不出修复）长出白管，findLeaks 的漏口画红框，随后 repair 逐轮修好、largestComponent 统计连通，修完停留片刻后换种子重来（片中的清空重建）。纯显示，不改体素。',
    sources: ['793806535898136576'], targets: '西岩台平顶', ideas: ['townscaper-web/REACode/src/piperepair.js', 'townscaper-web/REACode/engine/piperepair.html'],
    modules: ['src/core/pipe-repair.js'],
    keywords: ['管道', '修复', '漏口', 'tileset', 'pipe', 'repair', 'leak', 'WFC'] },
  (w) => { const s = flatSpots(w, { r: 2.2, k: 3 })[2] ?? flatSpots(w, { r: 1.6, k: 1 })[0]; return s ? [row('pipe:' + s.cell, s.cells, s.cell, 1, `管道平台落在 ${s.top} 层平顶`)] : []; }),

  cap({ id: 'navigation.visibility', kind: '导航', name: '导航图可见性射线（穿门洞）', layer3d: 'p4a-visibility', phase: 'still',
    summary: '810878197134950401：在分层导航图上做可见性——射线只沿可走的格穿过门洞，被墙或高差挡住就停。这里挂 visibility 的 VisibilityOverlay：'
      + '从共享 World 建 buildLayeredNav，取离岛心最近的节点，nav-visibility 的 castNavVisibility 投 96 根射线（10 格内）画成扇形。纯显示，不改体素。',
    sources: ['810878197134950401'], targets: '岛心附近可走格', ideas: ['townscaper-web/REACode/engine/world.html'],
    modules: ['src/world/visibility.js', 'src/core/nav-visibility.js'],
    keywords: ['可见性', '视线', '导航', 'visibility', 'line of sight', 'portal', '射线'] },
  (w) => { const ids = near(w, [0, 0], 30, (c) => top(w, c.id) > 0).slice(0, 40).map((c) => c.id); return ids.length ? [row('visibility', ids, ids[0], 1, '离岛心最近的可走格作视点')] : []; }),

  cap({ id: 'terrain.soft-normals', kind: '地形', name: '软法线平滑（法线刺猬图）', layer3d: 'p4a-softnormals', phase: 'still',
    summary: '1062374549407350790（780 帧）：软法线让弯崖壁变圆、而 ~90° 的顶沿保持硬边；30° 折面两侧平均后点积 cos15°=0.9659。'
      + '这里在世界的代理副本上用 terrainmesh 的 buildTerrain 写进新的 MeshWriter，调 normals() 取软法线，对软法线偏离面法线的顶点画短刺（蓝 → 橙按偏角），'
      + '硬边处无刺，直观看出哪里被平滑。只读世界，不改体素。',
    sources: ['1062374549407350790'], targets: '全部崖壁', ideas: ['townscaper-web/REACode/engine/normalsmooth.js', 'townscaper-web/REACode/src/lighting.js'],
    modules: ['src/core/meshwriter.js', 'src/terrain/terrainmesh.js', 'src/terrain/shape.js'],
    keywords: ['法线', '平滑', '软法线', 'normal', 'smooth', 'soft normals', '硬边'] },
  (w) => { const ids = rimCells(w).map((c) => c.id); return ids.length ? [row('softnormals', ids, ids[0], ids.length, `崖肩 ${ids.length} 格的崖壁软法线`)] : []; }),

  cap({ id: 'terrain.bent-strata', kind: '地形', name: '地层贴岸弯曲（rq 地层线）', layer3d: 'p4a-strata', phase: 'still',
    summary: '1579474420749725696（454 帧）：崖壁上的水平地层线沿弯曲的岸线弯折（rq 行），弦线与弯线的差 0.026 → 0。'
      + '这里在世界代理副本上开 terrainCollide 用 terrainmesh 的 buildTerrain 产出 terrainSurface，再用 terrain-strokes-c09 的 surfaceSegments（只取地层、不取竖线与顶沿）画成深色线，贴着每面崖墙。只读世界，不改体素。',
    sources: ['1579474420749725696'], targets: '全部崖墙', ideas: ['townscaper-web/REACode/src/squarehex.js'],
    modules: ['src/terrain/terrainmesh.js', 'src/terrain/terrain-strokes-c09.js', 'src/terrain/shape.js', 'src/core/meshwriter.js'],
    keywords: ['地层', '岩层', '贴岸', '弯曲', 'strata', 'layers', 'cliff lines', '崖壁线'] },
  (w) => { const ids = rimCells(w).map((c) => c.id); return ids.length ? [row('strata', ids, ids[0], ids.length, `崖肩 ${ids.length} 格的墙面地层线`)] : []; }),

  cap({ id: 'lines.blotch-atlas', kind: '线条', name: '世界空间色斑图集 + 崖肩舌状渗出', layer3d: 'p4a-blotchatlas', phase: 'still',
    summary: '1704246032626762189 / 1703750394164199473 / 1696896119794479541 / 1696864977171189980（564/592/550/502 帧）：顶面上无缝的软边色斑，带漩涡、疏密变化，在崖边受控地渗下去成舌头。'
      + '这里用 blotch-atlas 的 createBlotchAtlasData 建周期 fbm 图集、buildBlotchRimField 从共享 World 建崖肩距离场，blotchRimTint 逐子面片算世界空间覆盖与色调，覆盖高处铺软边色块；'
      + '崖肩边用 blotch-tongue-c09 的 tongueAmount / tongueWallMask 求舌长，沿墙垂下舌状色条。与 UV 烘焙的 lines.paint-blotch 无关；纯显示，不改体素。',
    sources: ['1704246032626762189', '1703750394164199473', '1696896119794479541', '1696864977171189980'], targets: '全部陆格顶面 + 崖肩墙',
    ideas: ['townscaper-web/REACode/engine/blotch.js', 'townscaper-web/REACode/engine/world.html'],
    modules: ['src/terrain/blotch-atlas.js', 'src/terrain/blotch-tongue-c09.js'],
    keywords: ['色斑', '图集', '世界空间', '渗出', '舌头', 'blotch', 'atlas', 'bleed', 'tongue', '苔藓'] },
  (w) => { const ids = land(w).map((c) => c.id), rim = rimCells(w).map((c) => c.id); return ids.length ? [row('blotch', ids, ids[0], ids.length, `陆格 ${ids.length} 个铺色斑，崖肩 ${rim.length} 格垂舌`)] : []; }),
  cap({ id: 'terrain.island-stages-viz', kind: '地形', name: '岛生成器分阶段计时可视化（帐篷 → 点阵 → 线稿 → 线网 → 等高线 → 着色）', layer3d: 'p4a-islandviz', phase: 'motion',
    summary: '1448039167057879048（952 帧，"new island generator ... nice timing and visualization"）：每轮一座新岛，超级三角形"帐篷"放射线 → 扁平点阵 → 逐笔线稿 → 共享边线网 → 等高线 → 着色，4 轮自动计时推进；'
      + '学习记录 island-stages-talk 复核 4 轮种子 55447/60185/64923/69661、帐篷层 superEdges、线网 114 笔、自动推进。'
      + '这里把 island-stages-c09.html?mode=talk 的六层计时搬到小镇真实陆格上：每轮按 stroke-reveal-c09 的 roundSeed 从陆格格心抽约 170 个间距均匀的点、高度取格 top 层，'
      + 'island-viz-c09 的 delaunaySteps 逐点插入画帐篷（连向超级三角形远点的边截短成黄绳）、edgesOf 点阵线、triLevels/triAdjacency/cliffEdges 崖线经 chainSegments + createStrokeReveal3D 逐笔描出、'
      + '抬升后的共享边线网逐笔铺满、contourSegments 等高线逐档上升、faceAO/faceShadow 着色台面与崖壁；createLayerTimeline（1.6/2.4/5/3/2/3.5 s）自动推进、4 轮换点集（roundSeed(7, 0..3) = 55447/60185/64923/69661，与学习记录同；每轮实抽 165~169 点、帐篷层 superEdges 24~26）。'
      + '跨水长条三角（边长 > 3 倍点距）剔除，保留陆块间海峡。纯显示，不改体素。',
    sources: ['1448039167057879048'], targets: '全部陆格',
    ideas: ['townscaper-web/REACode/src/triisland.js', 'townscaper-web/REACode/engine/triisland.html'],
    modules: ['src/terrain/island-viz-c09.js', 'src/core/stroke-reveal-c09.js', 'src/core/stroke-reveal.js', 'src/terrain/pipeline-stages.js'],
    keywords: ['岛', '生成器', '分阶段', '计时', '帐篷', '超级三角形', 'Delaunay', '线稿', '线网', '等高线', 'island', 'stages', 'timing', 'visualization'] },
  (w) => { const ids = land(w).map((c) => c.id); return ids.length >= 3 ? [row('islandviz', ids, ids[0], ids.length, `陆格 ${ids.length} 个，每轮抽约 170 点走六层计时`)] : []; }),
];
