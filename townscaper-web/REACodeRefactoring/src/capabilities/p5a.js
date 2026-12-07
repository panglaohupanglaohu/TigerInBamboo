/**
 * p5a.js — P5「能力线加厚」批 a：R 里已重构、有演示页但还没有可执行能力的十个重构单元，包成系统工坊显示层能力。
 * 导出 CAPS：[{ meta, match }]，meta.line = 所属能力线；选址纯函数（不 import three，三维实现见 p5a-layers.js）。
 * 选址函数（shadowWalks / steelSites / cageSites / rockformSites / featureSites / frontierCells）与显示层共用。
 */
import { top, topIsBuilt } from './ops.js';
import { rimCells, flatSpots, wfcRegion } from './p4a.js';
import { caveSupply } from '../badnorth/island-caves.js';

const row = (id, cells, focus, score, reason) => ({ id, cells, focus, score, reason });
// sources = 视频 id + REACode 原文件路径（ideas 同列一份，供溯源）
const cap = (meta, match) => ({ meta: { kind: '网格', layer: 'world', kind2: 'layer', params: {}, ...meta, sources: [...meta.sources, ...meta.ideas] }, match });

const land = (w) => w.cells.filter((c) => top(w, c.id) > 0);
const hash = (i) => { let x = (i * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d) >>> 0; return (x ^ (x >>> 12)) >>> 0; };
const builtNear = (w, x, z, r) => w.cells.some((c) => Math.hypot(c.cx - x, c.cz - z) <= r && topIsBuilt(w, c.id));

/** 陆格格心（≤ cap 个，按到陆格重心的距离取内圈；确定性）。 */
export function landCenters(w, cap = 900) {
  const L = land(w); if (!L.length) return [];
  const mx = L.reduce((s, c) => s + c.cx, 0) / L.length, mz = L.reduce((s, c) => s + c.cz, 0) / L.length;
  return L.sort((a, b) => Math.hypot(a.cx - mx, a.cz - mz) - Math.hypot(b.cx - mx, b.cz - mz) || a.id - b.id).slice(0, cap);
}

/** 软影探针单位的往返路线：同高、顶不是建筑的连续陆格（凸格），≤6 条、起点互距 ≥3。 */
export function shadowWalks(w, { n = 6, len = 6 } = {}) {
  const ok = (c) => c && c.convex !== false && top(w, c.id) > 0 && !topIsBuilt(w, c.id);
  const starts = land(w).filter((c) => ok(c) && c.edgeNeighbors.filter((id) => id >= 0 && ok(w.cells[id]) && top(w, id) === top(w, c.id)).length >= 2)
    .sort((a, b) => hash(a.id) - hash(b.id) || a.id - b.id);
  const out = [];
  for (const s of starts) {
    if (out.some((p) => Math.hypot(w.cells[p.cells[0]].cx - s.cx, w.cells[p.cells[0]].cz - s.cz) < 3)) continue;
    const h = top(w, s.id), path = [s.id]; let cur = s, edge = -1;
    for (let k = 1; k < len; k++) {
      const order = cur.n === 4 && edge >= 0 ? [(edge + 2) % 4, 0, 1, 2, 3] : [...cur.edgeNeighbors.keys()];
      let next = null;
      for (const e of order) { const id = cur.edgeNeighbors[e]; if (id >= 0 && !path.includes(id) && ok(w.cells[id]) && top(w, id) === h) { next = [id, e]; break; } }
      if (!next) break;
      edge = cur.edgeTwins?.[next[1]] ?? -1;   // 新格里指回来的边：方格直走 = 它的对边
      cur = w.cells[next[0]]; path.push(cur.id);
    }
    if (path.length >= 3) out.push({ cells: path, top: h });
    if (out.length >= n) break;
  }
  return out;
}

/** 钢架显露候选：顶 ≥3 的建筑格连通块（按块大小、最小 id 排序）。 */
export function steelSites(w, { max = 8 } = {}) {
  const built = new Set(land(w).filter((c) => topIsBuilt(w, c.id) && top(w, c.id) >= 3).map((c) => c.id)), seen = new Set(), comps = [];
  for (const id of [...built].sort((a, b) => a - b)) {
    if (seen.has(id)) continue;
    const comp = [id]; seen.add(id);
    for (let i = 0; i < comp.length; i++) for (const n of w.cells[comp[i]].edgeNeighbors) if (n >= 0 && built.has(n) && !seen.has(n)) { seen.add(n); comp.push(n); }
    comps.push(comp.sort((a, b) => a - b));
  }
  return comps.sort((a, b) => b.length - a.length || a[0] - b[0]).slice(0, max);
}

/** 笼形变演示格：顶不是建筑、比某邻格高 ≥2 层的崖肩格（按落差、互距 ≥2.5 取 6 个）。 */
export function cageSites(w, { n = 6 } = {}) {
  const drop = (c) => Math.max(...c.edgeNeighbors.map((id) => top(w, c.id) - (id >= 0 ? top(w, id) : 0)));
  const cand = rimCells(w).filter((c) => !topIsBuilt(w, c.id) && top(w, c.id) >= 3 && drop(c) >= 2)
    .sort((a, b) => drop(b) - drop(a) || top(w, b.id) - top(w, a.id) || a.id - b.id);
  const out = [];
  for (const c of cand) { if (out.every((o) => Math.hypot(o.cx - c.cx, o.cz - c.cz) >= 2.5)) out.push(c); if (out.length >= n) break; }
  return out.map((c) => c.id);
}

/** 岩形落点：未建高岩格 H、离 H 最近且整条胶囊都远离建筑的水格 W（斜脊 W→H），W 附近水上 2–3 根岩柱 + 石桌盖。 */
export function rockformSites(w) {
  const rock = land(w).filter((c) => !topIsBuilt(w, c.id) && !builtNear(w, c.cx, c.cz, 2.5)).sort((a, b) => top(w, b.id) - top(w, a.id) || a.id - b.id);
  const sea = w.cells.filter((c) => top(w, c.id) === 0 && c.edgeNeighbors.every((id) => id >= 0)), Ls = land(w);
  const coastD = (c) => Ls.reduce((m, o) => Math.min(m, Math.hypot(o.cx - c.cx, o.cz - c.cz)), Infinity);
  for (const H of rock.slice(0, 12)) {
    const ws = sea.filter((c) => { const d = Math.hypot(c.cx - H.cx, c.cz - H.cz); return d >= 3 && d <= 9; })
      .sort((a, b) => Math.hypot(a.cx - H.cx, a.cz - H.cz) - Math.hypot(b.cx - H.cx, b.cz - H.cz) || a.id - b.id);
    for (const W of ws.slice(0, 40)) {
      const a = [W.cx, W.cz], b = [H.cx, H.cz], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
      const clear = w.cells.every((c) => { const t = Math.max(0, Math.min(1, ((c.cx - a[0]) * dx + (c.cz - a[1]) * dz) / L2)); return Math.hypot(c.cx - a[0] - dx * t, c.cz - a[1] - dz * t) > 1.6 || !topIsBuilt(w, c.id); });
      if (!clear) continue;
      const pool = sea.filter((c) => { const d = Math.hypot(c.cx - W.cx, c.cz - W.cz); return d >= 2.4 && d <= 7 && !builtNear(w, c.cx, c.cz, 4); })
        .filter((c) => { const d = coastD(c); return d >= 2 && d <= 4.5; })
        .sort((p, q) => Math.hypot(p.cx - W.cx, p.cz - W.cz) - Math.hypot(q.cx - W.cx, q.cz - W.cz) || p.id - q.id);
      const pillars = [];
      for (const c of pool) {
        if (pillars.every((p) => Math.hypot(p.x - c.cx, p.z - c.cz) >= 2.6 && Math.hypot(p.x - c.cx, p.z - c.cz) <= 4)) pillars.push({ cell: c.id, x: c.cx, z: c.cz, r: [1.1, 0.9, 1.2][pillars.length], h: [5, 4, 6][pillars.length] });
        if (pillars.length >= 3) break;
      }
      const [p, q] = pillars, capSlab = p && q && Math.hypot(p.x - q.x, p.z - q.z) <= 3.6
        ? { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, r: Math.min(1.9, Math.hypot(p.x - q.x, p.z - q.z) / 2 + 0.8), top: Math.min(p.h, q.h) + 2, thick: 2 } : null;
      return { high: H.id, shore: W.id, ridge: { a, b, width: 0.95, h0: 2, h1: Math.min(11, top(w, H.id) + 1) }, pillars, cap: capSlab };
    }
  }
  return null;
}

/** addFeatures 三类特征的「条件满足处」（只读，与 features.js 同判据）：崖檐、岩柱对、离岸石柱位。 */
export function featureSites(w) {
  const g = (c) => w.ground(c), lips = [], seen = new Set();
  for (const c of w.cells) {
    const h = g(c); if (h < 4 || w.top(c) !== h || w.river[c.id]) continue;
    for (const id of c.edgeNeighbors) { const o = id >= 0 ? w.cells[id] : null; if (o && g(o) <= h - 3 && w.top(o) === g(o) && !w.river[o.id] && !seen.has(o.id)) { seen.add(o.id); lips.push(o.id); } }
  }
  const tall = w.cells.filter((c) => g(c) >= 5 && w.top(c) === g(c)).map((c) => c.id);
  const isLand = (id) => id >= 0 && top(w, id) > 0;
  const ring = (c, d) => { let f = [c.id]; const s = new Set(f); for (let k = 0; k < d; k++) { const nx = []; for (const id of f) for (const n of w.cells[id].edgeNeighbors) if (n >= 0 && !s.has(n)) { s.add(n); nx.push(n); } f = nx; } return s; };
  const stacks = w.cells.filter((c) => top(w, c.id) === 0 && c.edgeNeighbors.every((id) => id >= 0) && !c.edgeNeighbors.some(isLand)
    && [...ring(c, 3)].some(isLand)).map((c) => c.id);
  return { lips, tall, stacks };
}

/** 导航锋面子网：陆格最大连通块（只保留块内邻接，块外邻居记 -1，edgeTwins 原样保留）。 */
export function frontierCells(w) {
  const L = new Set(land(w).map((c) => c.id)), seen = new Set(); let best = [];
  for (const id of [...L].sort((a, b) => a - b)) {
    if (seen.has(id)) continue; const comp = [id]; seen.add(id);
    for (let i = 0; i < comp.length; i++) for (const n of w.cells[comp[i]].edgeNeighbors) if (n >= 0 && L.has(n) && !seen.has(n)) { seen.add(n); comp.push(n); }
    if (comp.length > best.length) best = comp;
  }
  return best.sort((a, b) => a - b);
}

/** 墙片模块：建筑区里顶是建筑、且至少一侧邻格更矮（露出墙面）的格（≤ n 个，离建筑区心最近）。 */
export function wallModuleCells(w, n = 24) {
  const ids = wfcRegion(w).filter((id) => topIsBuilt(w, id) && w.cells[id].edgeNeighbors.some((o) => o < 0 || top(w, o) < top(w, id)));
  return ids.slice(0, n);
}

export const CAPS = [
  cap({ id: 'sphere.stereo-insert', kind: '球面', line: 'sphere', name: '球极投影逐点 Delaunay 插入（陆格→球面）', layer3d: 'p5a-sphereinsert', phase: 'motion',
    summary: '1338829205157646336（+1338825080844021760）：球面点集先球极投影到平面，按到原点的半径逐点做 Delaunay 插入，画面里能看到超级三角和逐步长满的三角网，最后抬回球面并把凸包边连到极点闭合。'
      + '这里把小镇陆格格心按 planet-town 的 stereoUnproject 反投影成球面点（另加北极点作极点），交给 stereo-insert-c06 的 createInsertionReplay 按半径逐点插入：'
      + '三角网贴在各格顶面高度上逐步长出，刚插入点的空腔三角黄色高亮，连到超级三角的边画成短“帐篷绳”；同一批点经 liftToSphere 闭合成的球面三角网悬在岛上方。纯显示，不改体素。',
    sources: ['1338829205157646336', '1338825080844021760'], targets: '全岛陆格格心 + 岛上方小球',
    ideas: ['townscaper-web/REACode/engine/sphere.js', 'townscaper-web/REACode/engine/sphere.html'],
    modules: ['src/sphere/stereo-insert-c06.js', 'src/sphere/planet-town.js'],
    keywords: ['球极投影', '球面', 'delaunay', '逐点插入', 'stereographic', 'sphere', '超级三角', '三角剖分'] },
  (w) => { const ids = landCenters(w).map((c) => c.id); return ids.length >= 4 ? [row('stereo', ids, ids[0], ids.length, `陆格格心 ${ids.length} 个按球极投影半径逐点插入`)] : []; }),

  cap({ id: 'combat.unit-soft-shadow', kind: '战斗', line: 'combat', name: '单位软影（跨格裁剪 + 跳起淡出）', layer3d: 'p5a-unitshadow', phase: 'motion',
    summary: '820977247083528192：小人脚下的圆形软影，跨格时按格多边形裁剪仍连续，跳起时影子随离地高度变大、变淡、沿光向偏移。'
      + '这里在小镇同高的空地格上放 6 个探针单位沿确定路线往返跳跃，每帧调 core/unit-shadow.js 的 unitShadow（footprints = 当前格 + 同高邻格多边形，light = LIGHT_DIR），'
      + '画出裁剪后的影子三角（透明度 = result.alpha），单位用小立柱标出脚点。纯显示，不改体素。',
    sources: ['820977247083528192'], targets: '同高空地格上的 6 条往返路线',
    ideas: ['townscaper-web/REACode/src/blobshadow.js'],
    modules: ['src/core/unit-shadow.js'],
    keywords: ['单位影子', '软影', '圆影', 'blob shadow', 'unit shadow', '跳跃', '裁剪'] },
  (w) => shadowWalks(w).map((p, i) => row('walk:' + p.cells[0], p.cells, p.cells[0], 6 - i, `探针单位在 ${p.top} 层空地往返 ${p.cells.length} 格`))),

  cap({ id: 'build.steel-reveal', kind: '建筑', line: 'building', name: '抽掉楼层 → 钢架显露（预演）', layer3d: 'p5a-steelreveal', phase: 'motion',
    summary: '1189902695303458816：把房子中间的楼层移走后，上层悬空，底下自动长出钢柱、钢梁和斜撑托住。'
      + '这里在小镇 3 层以上的建筑连通块上，用 build/steel-frame-edit.js 的 planSteelReveal 预演“每格移除第 2 层起的中间层”（只在 stagedWorld 暂存列上，原 World 不动），'
      + '按显露杆件数取最好的 4 块轮播：红色半透明 = 被抽掉的楼层，钢柱 / 钢梁 / 斜撑按 planDiff 的新增键逐根长出，frameCollisions 查出的穿体素采样点标红，然后收回。纯显示，不改体素。',
    sources: ['1189902695303458816'], targets: '3 层以上的建筑连通块',
    ideas: ['townscaper-web/REACode/src/townmesh.js'],
    modules: ['src/build/steel-frame-edit.js'],
    keywords: ['钢架', '楼层', '移除', '悬空', 'steel frame', 'reveal', '支撑', '斜撑'] },
  (w) => steelSites(w).map((ids, i) => row('steel:' + ids[0], ids, ids[0], ids.length, `${ids.length} 格高楼连通块：抽层预演钢架显露`))),

  cap({ id: 'terrain.cage-deform', kind: '地形', line: 'terrain', name: '连续笼形变：崖壁切片 + 推出探针', layer3d: 'p5a-cage', phase: 'motion',
    summary: '1579478470098243584：地形格是一个随高度连续形变的“笼子”，任意高度都能切出形变后的截面，碰撞也按同一张弯墙算。'
      + '这里对小镇共享 World 的代理开 terrainCollide 重建地形，在 6 处高差 ≥2 层的崖肩岩格上用 terrain/cage-c09.js 的 cageSlice 每半层切一圈形变截面（白线），'
      + '橙点沿 cageWallPoint 在暴露墙面上连续滑动，cageCollider.pushOut 把贴墙内侧的探针推出到墙外（红→绿）。纯显示，不改体素。',
    sources: ['1579478470098243584'], targets: '崖肩岩格',
    ideas: ['townscaper-web/REACode/engine/cage.js', 'townscaper-web/REACode/engine/world.html'],
    modules: ['src/terrain/cage-c09.js', 'src/terrain/shape.js', 'src/terrain/terrainmesh.js'],
    keywords: ['笼形变', '形变', '崖壁', '截面', 'cage', 'deform', '碰撞', 'pushOut'] },
  (w) => { const ids = cageSites(w); return ids.map((id, i) => row('cage:' + id, [id], id, ids.length - i, `${top(w, id)} 层崖肩：形变切片 + 推出探针`)); }),

  cap({ id: 'terrain.rockforms', kind: '地形', line: 'terrain', name: '斜岩脊 + 离岸岩柱 + 石桌岩盖（预演）', layer3d: 'p5a-rockforms', phase: 'still',
    summary: '1708815475801505819 是一道从低处斜着升到高处的狭长岩脊和几根粗细不一的岩柱；1671808851895627776 是几根柱撑起的厚岩盖（下面是空的）。'
      + '这里在暂存 World 上调 terrain/rockforms-c09.js：leaningRidge 从离小镇最高未建岩格最近的水面斜升到它，pillar 在附近离岸水面立 2–3 根岩柱，capSlab 在两柱之上架两层厚岩盖，'
      + '新增体素按暴露面画成岩色棱柱、悬空底面橙色；core/rock-topology.js 的 rockTopology 与 capUndersideArea 统计挂在层上。原 World 不动。',
    sources: ['1708815475801505819', '1671808851895627776'], targets: '最高未建岩格及其附近水面',
    ideas: ['townscaper-web/REACode/src/clifftexshade.js', 'townscaper-web/REACode/r49lab.html', 'townscaper-web/REACode/src/overhangterrain.js'],
    modules: ['src/terrain/rockforms-c09.js', 'src/core/rock-topology.js', 'src/build/steel-frame-edit.js'],
    keywords: ['岩脊', '岩柱', '岩盖', '石桌', '悬空', 'overhang', 'ridge', 'pillar', 'dolmen'] },
  (w) => { const s = rockformSites(w); return s ? [row('rockforms', [s.high, s.shore, ...s.pillars.map((p) => p.cell)], s.high, 1 + s.pillars.length, `斜脊 ${s.shore}→${s.high}，岩柱 ${s.pillars.length} 根${s.cap ? ' + 岩盖' : ''}`)] : []; }),

  cap({ id: 'terrain.island-caves', kind: '地形', line: 'terrain', name: '穿山洞（洞底 + 洞顶两层可走面）', layer3d: 'p5a-caves', phase: 'motion',
    summary: '906416813810049025（+906425294533394432 “像在瑞士奶酪里导航”）：厚岩体被掏出拱洞，洞底与洞外低地平接、洞顶仍可站，同一格上下两层可走面。'
      + '这里先用 badnorth/island-caves.js 的 caveSupply 标出小镇上所有洞口起点（能穿山的绿、不能的灰），再在暂存 World 上 carveBadNorthCaves 挖 3 条洞：'
      + '被挖掉的两层画成暗色透明棱柱、补的洞顶岩层紫色，洞底按 light/cave-light.js 的 caveShadeAt 由洞口向内压暗，每条洞里一个点在洞底穿行、一个点在洞顶上走。原 World 不动。',
    sources: ['906416813810049025', '906425294533394432'], targets: '高台崖脚的洞口起点',
    ideas: ['townscaper-web/REACode/src/cavepath.js', 'townscaper-web/REACode/cavepathlab.html', 'townscaper-web/REACode/src/cheesenav.js', 'townscaper-web/REACode/engine/cheese.html'],
    modules: ['src/badnorth/island-caves.js', 'src/light/cave-light.js', 'src/build/steel-frame-edit.js'],
    keywords: ['洞穴', '拱洞', '穿山', '两层', 'cave', 'tunnel', 'swiss cheese', '洞顶'] },
  (w) => { const s = caveSupply(w); return s.length ? [row('caves', s.map((t) => t.cell.id), s[0].cell.id, s.filter((t) => t.through).length, `洞口起点 ${s.length} 处（可穿山 ${s.filter((t) => t.through).length}）`)] : []; }),

  cap({ id: 'wfc.prefab-force', kind: 'WFC', line: 'wfc', name: '强制模块：先拼网格补丁再放 3D prefab', layer3d: 'p5a-prefab', phase: 'motion',
    summary: '1751932427272909032：大模块靠运气几乎不会出现，所以先生成它需要的那一小块网格，再强制放进去。'
      + '这里在西岩台平顶取局部子网，跑演示页同一管线 forcePrefab：module-search 找不到 CLIP 足迹（4 方 3 三角）就用 module-patch 的 synthesizeModulePatch + spliceModulePatch 挖洞缝入，'
      + 'wfc 的 layerGrid / liftFootprint / solveWithPrefab 把 prefab 抬成 3 层格里的 2 层并补全四周堡垒块：淡灰 = 被挖掉的原格、青 = 补丁格、橙 = 接缝格，红褐 = 强制 prefab，其余块按 WFC 结果由近及远长出。纯显示，不改体素。',
    sources: ['1751932427272909032'], targets: '西岩台平顶',
    ideas: ['townscaper-web/REACode/src/tileforce.js', 'townscaper-web/REACode/decolab.html'],
    modules: ['tests/fixtures/g5-prefab.mjs', 'src/core/module-patch.js', 'src/core/module-search.js', 'src/core/wfc.js', 'src/build/tile-assembly.js', 'src/core/grid.js'],
    keywords: ['强制模块', 'prefab', '补丁', 'splice', 'WFC', '大模块', 'force module', '教堂'] },
  (w) => flatSpots(w, { r: 2.2, k: 1 }).map((s) => row('prefab:' + s.cell, s.cells, s.cell, 1, `${s.top} 层平顶：缝入 CLIP 补丁并强制 prefab`))),

  cap({ id: 'wfc.mesh-adjacency', kind: 'WFC', line: 'wfc', name: '从网格抽邻接：墙片边界边 → 哪些能拼', layer3d: 'p5a-adjacency', phase: 'motion',
    summary: '795010582239997952 “extract my adjacency data from the mesh … show which ones fit”：从模块网格抽出边界边，按长度与方向找能对上的边。'
      + '这里把小镇建筑区每根建筑柱高出邻格的外墙片当作一个模块网格，交给 core/adjacency.js 的 buildFitTable（meshEdges 焊点 + 边界边槽），'
      + '轮流选一条边界边（黄），whichFits 找到的等长平行边标绿并连线；selfCheck 对整张格网复核半边互逆，统计挂在层上。与 wfc.slot-trace（格网半边槽位）不同，这里抽的是三维墙片网格的边。纯显示，不改体素。',
    sources: ['795010582239997952'], targets: '建筑区外墙片',
    ideas: ['townscaper-web/REACode/src/adjacency.js', 'townscaper-web/REACode/engine/fitlab.html'],
    modules: ['src/core/adjacency.js'],
    keywords: ['邻接', '抽取', '网格', '边界边', 'adjacency', 'fit table', 'which fits', '拼接'] },
  (w) => { const ids = wallModuleCells(w); return ids.length ? [row('adjacency', ids, ids[0], ids.length, `${ids.length} 根建筑柱外墙片作模块抽邻接`)] : []; }),

  cap({ id: 'wfc.rare-feature', kind: 'WFC', line: 'wfc', name: '稀有地形特征“噗”地出现 + 强制教堂', layer3d: 'p5a-rarefeature', phase: 'motion',
    summary: '1670794261669769217：条件苛刻的特征（岩拱）平时不出现，然后突然“poof!”；1751932427272909032：大模块干脆强制放。'
      + '这里先把小镇上满足 terrain/features.js 判据的位置淡标出来（崖檐候选、≥5 层岩柱、离岸石柱位），再在暂存 World 上 addFeatures 生成悬垂 / 岩拱 / 海中石柱，'
      + '新增岩块按特征逐个“噗”地冒出（闪环），最后 forceChurch 压平台地并放中殿 + 钟楼的虚影作为“强制模块”对照，循环播放。原 World 不动。',
    sources: ['1670794261669769217', '1751932427272909032'], targets: '崖檐 / 岩柱 / 离岸水面 / 平台',
    ideas: ['townscaper-web/REACode/src/tileforce.js'],
    modules: ['src/terrain/features.js', 'src/build/steel-frame-edit.js'],
    keywords: ['稀有特征', '岩拱', '悬垂', '石柱', 'poof', 'rare feature', 'arch', '强制', '教堂'] },
  (w) => { const s = featureSites(w), out = [];
    if (s.lips.length) out.push(row('lips', s.lips, s.lips[0], s.lips.length, `崖檐候选 ${s.lips.length} 格`));
    if (s.tall.length) out.push(row('tall', s.tall, s.tall[0], s.tall.length, `≥5 层岩柱格 ${s.tall.length}（岩拱端点）`));
    if (s.stacks.length) out.push(row('stacks', s.stacks, s.stacks[0], s.stacks.length, `离岸石柱位 ${s.stacks.length}`));
    return land(w).length ? out : []; }),

  cap({ id: 'wfc.frontier-expand', kind: 'WFC', line: 'wfc', name: '坍缩边缘扩张 + 导航图互连（双锋面）', layer3d: 'p5a-frontier', phase: 'motion',
    summary: '1582293326815862786：只在坍缩边缘评估候选、逐格放置，同时长出简化导航图，两粒种子各自生长、最后连成一组。'
      + '这里在小镇最大陆格连通块上调 core/frontier-candidates.js 的 expandFrontier（twoFronts，演示页同一套 3/4 边 0/1 边码目录与 walkable / prefer），'
      + '回放放置顺序：导航边贴在格顶面高度上，种子 A 组黄、B 组绿、其他白，白框 = 当前坍缩边缘，红框 = 无候选的死格，两组接通处闪环。纯显示，不改体素。',
    sources: ['1582293326815862786'], targets: '最大陆格连通块',
    ideas: ['townscaper-web/REACode/src/frontier.js', 'townscaper-web/REACode/src/navgraph.js', 'townscaper-web/REACode/engine/frontier.html'],
    modules: ['src/core/frontier-candidates.js'],
    keywords: ['坍缩边缘', '候选', '扩张', '导航图', 'frontier', 'nav graph', 'WFC', '互连', '锋面'] },
  (w) => { const ids = frontierCells(w); return ids.length >= 2 ? [row('frontier', ids, ids[0], ids.length, `最大陆块 ${ids.length} 格：双种子坍缩边缘扩张`)] : []; }),
];
