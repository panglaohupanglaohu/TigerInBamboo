/**
 * p4b.js — 能力缺口计划 P4 第 b 批：R 里早已有重构模块、但还没进能力树的 9 条视频，包装成可在系统工坊执行的显示层。
 * 导出 CAPS：[{ meta, match }]；纯数据 + 选址纯函数，不 import three（三维实现见 p4b-layers.js）。
 *   build.prop-anim          propanim      院子木箱 / 码头系缆桩出现 1.372 过冲、消失 1 帧塌陷（PropAnimLayer）
 *   build.town-growth        towngrowth    当前小镇逐格整块长出（interleaveGrowth + replayTownGrowth）
 *   ui.game-hud              gamehud       倾斜按钮菜单 + 图标工具条 + 拓扑直线光标（game-ui-c06 实测几何）
 *   ui.slot-portrait         slotportrait  槽位头像剪影立牌（part-random + slot-portrait）
 *   tools.save-string        savestring    存档串编码 / 解码往返逐格对账（save.js）
 *   tools.qa-monkey          qamonkey      种子化猴子 QA 编辑流（qa-monkey.js，在副本上改，不动真世界）
 *   tools.coroutine-budget   coroutine     嵌套协程按帧预算摊格（coroutine.js Scheduler）
 *   combat.island-snapshot   islandsnap    战役图 64² 岛快照 + 锐化 + 黑菱形底板（island-snapshot.js CPU 孪生）
 *   combat.dust-puffs        dustpuffs     行走扬尘 + 尘粒 AO（battle-c04.js dense 档）
 *   ui.unit-confirm-ring     unitconfirm   选中小队后下令的确认弹窗：目标格白色六环 + Move / Select·Move·Swap（battle-c03.js confirm）
 * 所有层都只加显示几何，不改体素。
 */
import { World, MAX_LEVEL } from '../core/world.js';
import { classifyCourtyards } from '../core/courtyards.js';
import { traceStraightReport } from '../core/grid.js';
import { encodeWorld, decodeWorld } from '../world/save.js';
import { monkeyRegion } from '../core/qa-monkey.js';
import { Scheduler, frame } from '../core/coroutine.js';
import { buildCellIndex } from '../core/spatial.js';
import { BattleNavigation } from '../world/battle-navigation.js';

const row = (id, cells, focus, score, reason) => ({ id, cells, focus, score, reason });
const cap = (meta, match) => ({ meta: { layer: 'world', kind2: 'layer', ...meta }, match });
const rea = (...f) => f.map((x) => `townscaper-web/REACode/${x}`);

/** 能力层收到的可能是 R World，也可能只是 {grid, solid, rock, color} 数据：统一成 World（只读用，不回写）。 */
export function asWorld(w) {
  if (w && typeof w.top === 'function' && typeof w.isBuilt === 'function') return w;
  const out = new World(w.grid);
  out.solid.set(w.solid); out.rock.set(w.rock);
  if (w.color) out.color.set(w.color);
  if (w.river) out.river.set(w.river);
  out.palette = w.palette ?? null;
  return out;
}
const hasBuilt = (w, c) => (w.solid[c.id] & ~w.rock[c.id]) !== 0;

/** 已建格质心附近、离质心最近的已建格（光标 / 生长起点 / 头像排序共用）。 */
export function builtAnchor(world) {
  const w = asWorld(world), built = w.cells.filter((c) => hasBuilt(w, c));
  if (!built.length) return null;
  const cx = built.reduce((s, c) => s + c.cx, 0) / built.length, cz = built.reduce((s, c) => s + c.cz, 0) / built.length;
  return built.reduce((b, c) => (Math.hypot(c.cx - cx, c.cz - cz) < Math.hypot(b.cx - cx, b.cz - cz) ? c : b));
}

/** 道具落点：与 world/prop-anim-layer.js collectWorldProps 同口径（院子 = classifyCourtyards 掩码里 top=1 的建成地；码头 = top=1 建成地挨着非陆地边）。 */
export function propSites(world) {
  const w = asWorld(world), { mask } = classifyCourtyards(w), yard = [], quay = [];
  for (const c of w.cells) {
    if (w.top(c) !== 1 || !w.isBuilt(c, 1)) continue;
    if (mask[c.id]) yard.push(c.id);
    else if (c.edgeNeighbors.some((n) => n < 0 || !w.isSolid(w.cells[n], 1))) quay.push(c.id);
  }
  return { yard, quay };
}

/**
 * 把当前世界的建筑体素写成 town-growth 的步骤表格式（{op:'solid', id, lv, on} / {op:'color', id, slot}）：
 * 从 builtAnchor 出发沿共边 BFS（不连通的块按离锚点距离接上），格内层从下往上、最后上色。
 * 原版 recordTownGrowth 会 reset 世界并在原点重新 generateTown，这里不能覆盖用户的岛，所以顺序由现有体素推出。
 */
export function growthSteps(world) {
  const w = asWorld(world), cells = w.cells, anchor = builtAnchor(w);
  if (!anchor) return { steps: [], order: [] };
  const isB = (id) => id >= 0 && hasBuilt(w, cells[id]);
  const seen = new Uint8Array(cells.length), order = [];
  const rest = cells.filter((c) => hasBuilt(w, c)).sort((a, b) => Math.hypot(a.cx - anchor.cx, a.cz - anchor.cz) - Math.hypot(b.cx - anchor.cx, b.cz - anchor.cz) || a.id - b.id);
  for (const start of [anchor, ...rest]) {
    if (seen[start.id]) continue;
    seen[start.id] = 1; const q = [start.id];
    for (let h = 0; h < q.length; h++) {
      order.push(q[h]);
      for (const n of cells[q[h]].edgeNeighbors) if (isB(n) && !seen[n]) { seen[n] = 1; q.push(n); }
    }
  }
  const steps = [];
  for (const id of order) {
    for (let lv = 1; lv <= MAX_LEVEL; lv++) if (w.isBuilt(cells[id], lv)) steps.push({ op: 'solid', id, lv, on: true });
    if (w.color[id] >= 0) steps.push({ op: 'color', id, slot: w.color[id] });
  }
  return { steps, order };
}

/** 拓扑直线光标：锚点格沿 +x 最近的边向两侧走 traceStraightReport（game-ui-c06 straightLineThrough 的内核），只留连着光标的陆地段。 */
export function hudLine(world) {
  const w = asWorld(world), cell = builtAnchor(w);
  if (!cell) return null;
  let edge = 0, bv = -Infinity;
  for (let e = 0; e < cell.n; e++) { const a = cell.pts[e], b = cell.pts[(e + 1) % cell.n], mx = (a.x + b.x) / 2 - cell.cx, mz = (a.z + b.z) / 2 - cell.cz, v = mx / (Math.hypot(mx, mz) || 1); if (v > bv) { bv = v; edge = e; } }
  const land = (c) => w.isLand(c), side = (e) => { const out = []; for (const c of traceStraightReport(w.grid, cell, e, 120).cells) { if (!land(c)) break; out.push(c.id); } return out; };
  const fwd = side(edge), back = cell.n === 4 ? side((edge + 2) % 4) : [];
  return { cell: cell.id, edge, cells: [...back.reverse(), cell.id, ...fwd] };
}

/** 头像立牌落点：顶上是建筑且 ≥2 层的格，先高后低、彼此相距 ≥ minGap。 */
export function portraitSites(world, n = 12, minGap = 2.5) {
  const w = asWorld(world), out = [];
  const cand = w.cells.filter((c) => w.topIsBuilt(c) && w.top(c) >= 2).sort((a, b) => w.top(b) - w.top(a) || a.id - b.id);
  for (const c of cand) {
    if (out.length >= n) break;
    if (out.every((o) => Math.hypot(o.cx - c.cx, o.cz - c.cz) >= minGap)) out.push(c);
  }
  return out.map((c) => c.id);
}

/** 存档往返：encodeWorld → decodeWorld 进同网格的新 World → 逐格比 solid / rock / color。 */
export function saveRoundTrip(world, scene = 'town') {
  const w = asWorld(world), str = encodeWorld(w, scene), back = new World(w.grid);
  decodeWorld(str, back);
  const cells = [];
  for (const c of w.cells) {
    if (!w.solid[c.id] && !back.solid[c.id]) continue;
    const ok = w.solid[c.id] === back.solid[c.id] && w.rock[c.id] === back.rock[c.id] && (w.color[c.id] === back.color[c.id] || !w.solid[c.id]);
    cells.push({ id: c.id, ok });
  }
  return { str, cells, bad: cells.filter((c) => !c.ok).length, back };
}

/**
 * 跨帧协程：外层协程逐块陆地 yield 一个子协程（真嵌套，Scheduler 显式栈），子协程 BFS 每格记下当前帧号再 yield frame(1)。
 * 用真 Scheduler 跑完，返回每格被处理时的帧号（-1 = 非陆地）。
 */
export function coroutineFrames(world, { opsPerFrame = 8 } = {}) {
  const w = asWorld(world), cells = w.cells, frameOf = new Int32Array(cells.length).fill(-1), sched = new Scheduler({ opsPerFrame, maxTransitions: 4096 });
  const regions = [];
  function* flood(start) {
    const q = [start.id]; frameOf[start.id] = -2; let n = 0;
    for (let h = 0; h < q.length; h++) {
      frameOf[q[h]] = sched.frames; n++;
      for (const nb of cells[q[h]].edgeNeighbors) if (nb >= 0 && frameOf[nb] === -1 && w.isLand(cells[nb])) { frameOf[nb] = -2; q.push(nb); }
      yield frame(1);
    }
    return n;
  }
  function* all() {
    let total = 0;
    for (const c of cells) if (frameOf[c.id] === -1 && w.isLand(c)) { const n = yield flood(c); regions.push({ start: c.id, cells: n }); total += n; }
    return total;
  }
  const total = sched.add(all()).run();
  return { frameOf, total, regions, stats: sched.stats() };
}

/** 岛快照取景：陆地格与包围盒（worldSilhouette 的 center / half）。 */
export function islandFrame(world) {
  const w = asWorld(world), land = w.cells.filter((c) => w.isLand(c));
  if (!land.length) return null;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const c of land) for (const p of c.pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  return { cells: land.map((c) => c.id), center: [(x0 + x1) / 2, (z0 + z1) / 2], half: Math.max(x1 - x0, z1 - z0) / 2 + 1 };
}

/** 扬尘行走路线：top=1 的建成地里贴着 ≥2 层墙的格，沿共边贪心串成最长一条（≤ max 格）。 */
export function dustRoute(world, max = 24) {
  const w = asWorld(world), cells = w.cells;
  const walk = (c) => w.top(c) === 1 && w.isBuilt(c, 1);
  const wallSide = (c) => c.edgeNeighbors.some((n) => n >= 0 && w.top(cells[n]) >= 2);
  let pool = cells.filter((c) => walk(c) && wallSide(c));
  if (pool.length < 3) pool = cells.filter(walk);
  const inPool = new Set(pool.map((c) => c.id));
  let best = [];
  for (const start of pool.slice(0, 40)) {
    const path = [start.id], used = new Set(path);
    while (path.length < max) {
      const cur = cells[path.at(-1)];
      const next = cur.edgeNeighbors.filter((n) => n >= 0 && inPool.has(n) && !used.has(n))
        .sort((a, b) => cells[b].edgeNeighbors.filter((m) => inPool.has(m) && !used.has(m)).length - cells[a].edgeNeighbors.filter((m) => inPool.has(m) && !used.has(m)).length || a - b)[0];
      if (next === undefined) break;
      path.push(next); used.add(next);
    }
    if (path.length > best.length) best = path;
    if (best.length >= max) break;
  }
  return best;
}

/**
 * 确认弹窗选址：在真导航图（world/battle-navigation.js，与 Battle 同一套 pick / plan）里取露天陆地节点的最大连通块（优先最低一层），
 * A = 靠近中心的一队阵地，B = 离 A ≈2.2 单位的另一队阵地，C = 离两队都 ≥1.6 的空地目标；A→B、A→C、B→C 都要 plan 得通。
 */
export function confirmSites(world, { L = .5 } = {}) {
  const w = asWorld(world), nav = new BattleNavigation(w, buildCellIndex(w.grid), { levelHeight: L });
  nav.refresh();
  const g = nav.graph, comp = g.stats().componentOf, open = g.nodes.filter((n) => n.floor === w.top(n.cell) && w.isLand(n.cell));
  if (open.length < 3) return null;
  const size = new Map();
  for (const n of open) size.set(comp(n.id), (size.get(comp(n.id)) || 0) + 1);
  const big = [...size].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0], all = open.filter((n) => comp(n.id) === big);
  if (all.length < 3) return null;
  // 小队站地面：先只取连通块里最低一层的节点（屋顶也在导航图里，但不是 Bad North 的阵地），不够 12 个再放开
  const lowest = Math.min(...all.map((n) => n.floor)), low = all.filter((n) => n.floor === lowest);
  const pool = low.length >= 12 ? low : all;
  const mx = pool.reduce((s, n) => s + n.cell.cx, 0) / pool.length, mz = pool.reduce((s, n) => s + n.cell.cz, 0) / pool.length;
  const d = (a, b) => Math.hypot(a.cell.cx - b.cell.cx, a.cell.cz - b.cell.cz);
  const lead = (n) => ({ x: n.cell.cx, z: n.cell.cz, y: n.floor * L, navFloor: n.floor, radius: nav.radius });
  const reach = (a, b) => !!nav.plan(lead(a), b.cell, b.floor);
  const byCenter = [...pool].sort((a, b) => Math.hypot(a.cell.cx - mx, a.cell.cz - mz) - Math.hypot(b.cell.cx - mx, b.cell.cz - mz) || a.id - b.id);
  for (const A of byCenter.slice(0, 12)) {
    const ring = pool.filter((n) => n !== A && d(n, A) >= 1.4 && d(n, A) <= 3.2).sort((a, b) => Math.abs(d(a, A) - 2.2) - Math.abs(d(b, A) - 2.2) || a.id - b.id);
    for (const B of ring.slice(0, 8)) {
      if (!reach(A, B)) continue;
      const C = ring.find((n) => n !== B && d(n, B) >= 1.6 && reach(A, n) && reach(B, n));
      if (C) return { nav, A, B, C };
    }
  }
  return null;
}

export const CAPS = [
  cap({ id: 'build.prop-anim', kind: '建筑', layer: 'building', name: '道具出现 / 消失动画（槽位复用）', layer3d: 'propanim', phase: 'motion',
    summary: '1246074663546916873「The props now animate when they appear and disappear」：学习记录逐帧标定出现 0260→0261 一帧冲到稳定值 1.372×、'
      + '再 4 帧 0.121s 回落；消失 0223→0224 一帧塌掉、残影 3 帧（slot 保留 0.091s）；院子道具两套交替、位置槽位复用。'
      + '显示层直接用 world/prop-anim-layer.js 的 PropAnimLayer（core/prop-anim.js PropLifecycle 片内曲线 + aPropSlot 记录贴图）与 collectWorldProps'
      + '（院子木箱 + 码头系缆桩）；重构模板只有一套木箱+灌木，所以按 2.4s 周期让院子整套消失（1.6s）再长回，系缆桩常驻，演示同 key 回长 / 换槽。不改体素。',
    sources: ['1246074663546916873', ...rea('src/propanim.js', 'alivelab.html')], targets: '院子 / 码头道具', ideas: rea('src/propanim.js', 'alivelab.html'),
    modules: ['src/core/prop-anim.js', 'src/world/prop-anim-layer.js', 'src/core/courtyards.js'],
    keywords: ['道具', '出现', '消失', '动画', '过冲', '院子', 'prop', 'appear', 'vanish'], params: {} },
  (w) => { const { yard, quay } = propSites(w); return [yard.length && row('yard', yard, yard[0], yard.length, `院子 ${yard.length} 格木箱整套消失 / 长回`), quay.length && row('quay', quay, quay[0], quay.length, `码头 ${quay.length} 格系缆桩常驻`)].filter(Boolean); }),

  cap({ id: 'build.town-growth', kind: '建筑', layer: 'building', name: '小镇逐格整块长出（生长回放）', layer3d: 'towngrowth', phase: 'motion',
    summary: '1215642481162887168「put this whole project on water」：片内小镇在水上一块块整块（带屋顶带颜色）长出，学习记录 town-growth.mjs 6/6 PASS'
      + '（quad/seed7 422 步 245 格，回放终态 = 一次生成逐体素相同）。world/town-growth.js 的 interleaveGrowth 把写入按格归组、replayTownGrowth 落到副本 World；'
      + '原版 recordTownGrowth 会 reset 并在原点 generateTown，不能覆盖用户的岛，所以步骤表由当前世界的建筑体素按共边 BFS（离已建质心最近格起）推出，'
      + '按 startGrowth 的 120ms/格节奏整格长出、长满停 2s 循环。显示的是悬在岛上方的 0.35 倍缩微副本（水面 + 岩石地基），不改体素。',
    sources: ['1215642481162887168', ...rea('src/demo.js', 'src/townmesh.js')], targets: '整座小镇的建筑体素', ideas: rea('src/demo.js', 'src/townmesh.js'),
    modules: ['src/world/town-growth.js', 'src/core/world.js'],
    keywords: ['生长', '回放', '逐步', '长出', '小镇', 'growth', 'replay', 'town'], params: {} },
  (w) => { const { steps, order } = growthSteps(w); return order.length ? [row('growth', order, order[0], steps.length, `${order.length} 格 ${steps.length} 步：从格 ${order[0]} 沿共边逐格长出`)] : []; }),

  cap({ id: 'ui.game-hud', kind: '界面', layer: 'world', name: '游戏 UI：倾斜按钮菜单 + 图标工具条 + 拓扑直线光标', layer3d: 'gamehud', phase: 'still',
    summary: '1242824460325052417「make a boring list of buttons playful by just tilting them slightly」：片内实测面板宽 167（视口 32.6%）、'
      + '主行动高 60 / 次级 36 / Undo·Redo 双联 74×65 / Grid 45，倾角由 playfulJitter(seed 31, maxRot 2.3°) 给；1201179450668441600「Icons!」：'
      + '三个工具格各自底色（#b3708a / #5f8f92 / #8b8b4c）+ 轻微倾斜、选中格白三角，下方撤销 / 重做 / 退出灰底白描边。'
      + '显示层按 ui/game-ui-c06.js 的菜单表与工具条表在岛旁立一块面板（1px≈0.02 单位），灰格图标用 icon-ink DEFAULT_ICONS 折线 + inkBalance 线宽；'
      + '岛上用 game-ui-c06 straightLineThrough 画光标格的拓扑直线（1384958097542819845 拓扑直线连刷）。有 document 时按钮另贴文字贴图。不改体素。',
    sources: ['1242824460325052417', '1201179450668441600', ...rea('src/uikit.js', 'src/uidecor.js', 'uidecorlab.html')], targets: '主场景 HUD', ideas: rea('src/uikit.js', 'src/uidecor.js', 'uidecorlab.html'),
    modules: ['src/ui/game-ui-c06.js', 'src/core/playful-layout.js', 'src/ui/icon-ink.js', 'src/core/grid.js'],
    keywords: ['界面', '菜单', '按钮', '倾斜', '图标', '工具条', 'UI', 'HUD', 'menu', 'icons'], params: {} },
  (w) => { const h = hudLine(w); return h ? [row('cursor', [h.cell], h.cell, 2, `光标格 ${h.cell}（菜单面板立在岛旁）`), row('topoline', h.cells, h.cell, h.cells.length, `拓扑直线穿过 ${h.cells.length} 格陆地`)] : []; }),

  cap({ id: 'ui.slot-portrait', kind: '界面', layer: 'world', name: '槽位随机头像（剪影立牌）', layer3d: 'slotportrait', phase: 'still',
    summary: '958371606350454784「The beginnings of a portrait generator … content agnostic」：同构图蓝底单人像逐帧换脸形 / 发型 / 眉 / 眼 / 鼻 / 嘴 / 雀斑，'
      + '学习记录 24 张剪影多样性 0.269；1010979395719319552「many handsome faces」：每 0.26–0.31s 一张卡、头饰与底色独立随机。'
      + '显示层对每个立牌格用 core/part-random.js partSeed(格 id) → sampleSlots → portraitSilhouette(32²) 拼出头 / 耳 / 发剪影像素块，'
      + 'ui/slot-portrait.js slotGeometry 定头框，立在 ≥2 层建筑顶上；有 document 时用 drawSlotPortrait 画整张脸贴在立牌上。读数含 silhouetteDiversity。不改体素。',
    sources: ['958371606350454784', '1010979395719319552', ...rea('src/portrait.js', 'src/portraitcard.js', 'engine/portraitlab.html')], targets: '单位头像', ideas: rea('src/portrait.js', 'src/portraitcard.js', 'engine/portraitlab.html'),
    modules: ['src/core/part-random.js', 'src/ui/slot-portrait.js'],
    keywords: ['头像', '肖像', '随机', '拼装', '槽位', 'portrait', 'face', 'random'], params: {} },
  (w) => { const s = portraitSites(w); return s.length ? [row('portraits', s, s[0], s.length, `${s.length} 块头像立牌（种子 = partSeed(格 id)）`)] : []; }),

  cap({ id: 'tools.save-string', kind: '工具', layer: 'world', name: '存档串往返（编码覆盖格 + 逐格对账）', layer3d: 'savestring', phase: 'still',
    summary: '1198957499027795969「That bit of text up top is the save data for the current construction … packed the data about as tight as I can」：'
      + '片内左上角存档串 62 列、浅蓝 (129,167,216)。显示层用 world/save.js encodeWorld 把当前世界编码、decodeWorld 解进同网格新 World，'
      + '逐格比 solid / rock / color：对上的格铺绿、对不上铺红；岛上方按 62 列把存档串每个字符（6 位）画成浅蓝高度条；有 document 时另贴存档串文字贴图。不改体素。',
    sources: ['1198957499027795969', ...rea('src/savestring.js')], targets: '整座岛的存档', ideas: rea('src/savestring.js'),
    modules: ['src/world/save.js', 'src/core/world.js'],
    keywords: ['存档', '保存', '编码', '分享串', 'save', 'string', 'encode'], params: {} },
  (w) => { const r = saveRoundTrip(w), ids = r.cells.map((c) => c.id); return ids.length ? [row('roundtrip', ids, ids[0], ids.length - r.bad, `${r.str.length} 字符覆盖 ${ids.length} 格，往返不一致 ${r.bad} 格`)] : []; }),

  cap({ id: 'tools.qa-monkey', kind: '工具', layer: 'world', name: '猴子 QA（种子化随机编辑流）', layer3d: 'qamonkey', phase: 'motion',
    summary: '1344290848180203523「A rare look at Townscapers sophisticated QA process」：学习记录 814 帧逐件对页，种子化连续增删换色（stack / float / carve / drop / paint 五类）。'
      + '显示层在世界副本上用 core/qa-monkey.js monkeyRegion(28 格) + mulberry32(种子) + monkeyStep 每 0.15s 走一步，画出副本里区内体素、'
      + '每步按操作着色的标记与访问轨迹，80 步后从原样重来；真世界一格不动。',
    sources: ['1344290848180203523', ...rea('src/palette.js')], targets: '建筑最密的 28 格', ideas: rea('src/palette.js'),
    modules: ['src/core/qa-monkey.js', 'src/core/palette.js', 'src/core/world.js'],
    keywords: ['QA', '猴子', '压力测试', '随机', '种子', 'monkey', 'fuzz'], params: {} },
  (w) => { const r = monkeyRegion(asWorld(w), 28).map((c) => c.id); return r.length ? [row('region', r, r[0], r.length, `猴子在 ${r.length} 格里种子化乱改（副本）`)] : []; }),

  cap({ id: 'tools.coroutine-budget', kind: '工具', layer: 'world', name: '嵌套协程按帧预算摊格', layer3d: 'coroutine', phase: 'motion',
    summary: '863019585162932224「TIL how to do nested/recursive coroutines. Makes writing multi-frame algorithms simpler」：片内只能证明跨多帧反复重建；'
      + '学习记录 scheduler.html 8 ops/帧 204 格 26 帧。显示层用 core/coroutine.js Scheduler（显式栈、每帧 8 ops）跑外层协程 → 每块陆地一个子协程 BFS，'
      + '记下每格在第几帧被处理，再按 30 帧/秒回放：已处理的格按帧段交替着色，当前帧那批高亮，跑完停 1.5s 循环。不改体素。',
    sources: ['863019585162932224', ...rea('src/coroutine.js')], targets: '全部陆地格', ideas: rea('src/coroutine.js'),
    modules: ['src/core/coroutine.js'],
    keywords: ['协程', '分帧', '预算', '调度', 'coroutine', 'scheduler', 'budget'], params: {} },
  (w) => { const r = coroutineFrames(w), ids = []; r.frameOf.forEach((f, i) => { if (f >= 0) ids.push(i); }); return ids.length ? [row('flood', ids, ids[0], r.stats.frames, `${r.total} 格 / ${r.regions.length} 块陆地，8 ops/帧摊成 ${r.stats.frames} 帧（最深 ${r.stats.maxDepth} 层）`)] : []; }),

  cap({ id: 'combat.island-snapshot', kind: '战斗', layer: 'world', name: '战役图岛快照（64² + 锐化）', layer3d: 'islandsnap', phase: 'still',
    summary: '911913981731885056「Saving island snapshots to 64² textures and then crisping them back up with some shader magic」：学习记录 f0006 原帧实测黑菱形底板'
      + '（贴片外黑边 16/141 = .113）。显示层走 world/island-snapshot.js 的 CPU 孪生：worldSilhouette 256² 真值 → downsampleMask 64² → crispSnapshotCPU 锐化回 256²，'
      + 'snapshotTexture + snapshotMaterial（crisp）贴在 createSnapshotPlate 黑菱形上，悬在岛上方；读数含 snapshotMetrics IoU / RMSE。不改体素。',
    sources: ['911913981731885056', ...rea('src/snapshot64.js')], targets: '整座岛的轮廓', ideas: rea('src/snapshot64.js'),
    modules: ['src/world/island-snapshot.js', 'src/core/spatial.js'],
    keywords: ['快照', '战役图', '64', '锐化', '岛', 'snapshot', 'campaign', 'crisp'], params: {} },
  (w) => { const f = islandFrame(w); return f ? [row('island', f.cells, f.cells[0], f.cells.length, `陆地 ${f.cells.length} 格，取景半宽 ${f.half.toFixed(1)}`)] : []; }),

  cap({ id: 'combat.dust-puffs', kind: '战斗', layer: 'world', name: '行走扬尘（尘团 AO）', layer3d: 'dustpuffs', phase: 'motion',
    summary: '823848950553780226「O yes, I do have AO on my dust particles」：学习记录按片重定发射为按行走距离每 0.7 世界单位一颗、尺寸 .30→1.10、alpha .5，'
      + '门洞 / 贴墙处更暗。显示层用 badnorth/battle-c04.js BattleC04 dense 档（setDust + update(dt, {units})，particleAO 按 World 体素查遮挡），'
      + '让 6 名行人沿贴墙的一层建成地往返走（1.2 单位/秒），尘团真按距离落颗、真按体素算 AO；refresh 时先预跑 2.5s 让 dt=0 画面确定。不改体素。',
    sources: ['823848950553780226', ...rea('src/navribbon.js', 'engine/snow.js')], targets: '贴墙的一层建成地', ideas: rea('src/navribbon.js', 'engine/snow.js'),
    modules: ['src/badnorth/battle-c04.js', 'src/core/spatial.js'],
    keywords: ['扬尘', '尘土', '粒子', 'AO', '行走', 'dust', 'particles', 'ambient occlusion'], params: {} },
  (w) => { const r = dustRoute(w); return r.length >= 2 ? [row('route', r, r[0], r.length, `贴墙路线 ${r.length} 格，行人往返扬尘`)] : []; }),
  cap({ id: 'ui.unit-confirm-ring', kind: '界面', layer: 'world', name: '下令确认弹窗（白色六环 + Move / Select·Move·Swap）', layer3d: 'unitconfirm', phase: 'motion',
    summary: '1016680972610359298「This is what the confirm popup looks like」：学习记录 370 帧全核验——选中小队后点空地只弹单个 Move 确认，'
      + '点到别队阵地弹 Select / Move / Swap 横排三项，目标格钉白色六环；Move 重放原点击走 navigation.pick / plan → goal / goalFloor，Swap 两队目标互换。'
      + '显示层直接实例化 badnorth/battle-c03.js BattleC03（confirm 开），宿主是一层薄 Battle 外壳：真 BattleNavigation、两支 4 人小队站在真导航节点上，'
      + 'onPointer 与 battle.js 同序（先给 c03，再点选 / pick + plan 下令）。循环：点空地 → c03 开单 Move（六环 = c03 自己的 marker）→ 1.4s 后 confirmAction(move) → '
      + '小队沿导航图 search 路径走过去 → 点另一队 → 三项弹窗 → confirmAction(swap) → 两队互换阵地。按钮按 c03 弹窗的配色 / 52px 方钮 / 图标路径在目标格上方画成面朝相机的平面'
      + '（浏览器里 c03 自建的 fixed DOM 弹窗被收掉，改由场景内按钮显示；有 document 时按钮另贴文字）。不改体素。',
    sources: ['1016680972610359298', ...rea('src/uikit.js')], targets: '露天可走的地面', ideas: rea('src/uikit.js'),
    modules: ['src/badnorth/battle-c03.js', 'src/world/battle-navigation.js', 'src/core/spatial.js'],
    keywords: ['确认', '弹窗', '下令', '六环', '移动', '交换', '选择', 'confirm', 'popup', 'move', 'swap', 'select'], params: {} },
  (w) => { const s = confirmSites(w); return s ? [row('confirm', [s.A.cell.id, s.B.cell.id, s.C.cell.id], s.C.cell.id, 3, `两队阵地 ${s.A.cell.id} / ${s.B.cell.id}，空地目标 ${s.C.cell.id}`)] : []; }),
];
