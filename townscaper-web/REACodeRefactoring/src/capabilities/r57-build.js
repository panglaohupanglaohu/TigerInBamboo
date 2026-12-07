/**
 * r57-build.js — 第 57 批（REACode 新增模块重构）能力登记：build 组。
 * 导出 CAPS：[{ meta, match, run? }]，口径见 README.md；纯数据，不 import three。
 *
 * 8 个原模块（REACode/src/*.js）→ R：
 *   buildanim → build/build-anim.js（build.buildanim，显示层 build-anim）
 *   candleprops → life/candle-props.js（build.candles，显示层 candles）
 *   courtyard → build/backyard.js（build.backyard，几何：补墙围院 + 小屋 + 显示层 backyard）
 *   italianwires → life/italian-wires.js（build.italian-wires，显示层 italian-wires）
 *   lightcap → build/light-cap.js（build.lightcap，显示层 light-cap）
 *   stilts → build/stilts.js（build.stilts，几何：临水楼外挑 + 显示层 stilt-legs）
 *   timberframe → build/timber-frame.js（build.timberframe，几何：陆上楼外挑 + 显示层 timber-frame）
 *   lsystem → build/lsystem-dragon.js（build.lsystem-dragon，几何：龙曲线小镇）
 */
import { top, isRock, setVoxel, editable } from './ops.js';
import { buildCellIndex } from '../core/spatial.js';
import { worldBuildModules, planBuild, PASSES } from '../build/build-anim.js';
import { candleSpotsFromWorld, MEASURED as CANDLE } from '../life/candle-props.js';
import { findWorldYards, worldBackyard, cellPitch, enclosableYards } from '../build/backyard.js';
import { worldWireSpans } from '../life/italian-wires.js';
import { worldCaps } from '../build/light-cap.js';
import { worldStilts, stiltOverhangs } from '../build/stilts.js';
import { worldFrames, frameOverhangs } from '../build/timber-frame.js';
import { planDragonOnWorld } from '../build/lsystem-dragon.js';

const L = 0.5;
const idxCache = new WeakMap();
const indexOf = (grid) => { let i = idxCache.get(grid); if (!i) { i = buildCellIndex(grid); idxCache.set(grid, i); } return i; };
const pitchCache = new WeakMap();
const pitchOf = (w) => { let p = pitchCache.get(w.grid); if (p === undefined) { p = cellPitch(w); pitchCache.set(w.grid, p); } return p; };
const allowedAll = (ctx, ids) => ids.every((id) => editable(ctx, id));

/* ------------------------------------------------------------------ 建造动画（818857408848130048 / 802496920790777856 / 806856212260278272） */
const buildanim = {
  meta: {
    id: 'build.buildanim', layer: 'building', kind: '建筑', name: '分趟建造动画（敞口黑盒 + 白岸线）', kind2: 'layer',
    summary: '把整岛拆成底板 / 墙 / 盖板 / 线脚 / 岸线泡沫五趟：前两趟逐块弹出，后三趟到点整批提交（818 实测三级台阶），盖板前建筑是 #232222 的敞口黑盒，最后 0.1s 才出白岸线；也可切成 806 的拖拽匀速模式。',
    sources: ['818857408848130048', '802496920790777856', '806856212260278272'],
    modules: ['src/build/build-anim.js'], ideas: ['townscaper-web/REACode/src/buildanim.js'],
    targets: '整岛（有陆地即可）',
    keywords: ['建造', '动画', '生长', '一块块', '重建', '岸线', '泡沫', 'build', 'grow', 'rebuild', 'animation'],
    params: { duration: { label: '时长（秒）', type: 'float', min: 1, max: 10, default: 3 }, mode: { label: '模式', type: 'choice', options: ['rebuild', 'drag'], default: 'rebuild' } },
    layer3d: 'build-anim',
  },
  match(w) {
    const { modules } = worldBuildModules(w);
    if (!modules.length) return [];
    const plan = planBuild(modules), cells = [...new Set(modules.filter((m) => m.kind === 'wall').map((m) => m.cell))];
    const focus = cells[0] ?? modules[0].cell;
    return [{ id: 'buildanim:island', cells, focus, score: plan.order.length, counts: plan.counts,
      reason: `整岛 ${plan.order.length} 块模块按 ${PASSES.length} 趟回放（${PASSES.map((p, i) => p.label + ' ' + plan.counts[i]).join('、')}）` }];
  },
};

/* ------------------------------------------------------------------ 蜡烛（1022855252574437376） */
const candles = {
  meta: {
    id: 'build.candles', layer: 'building', kind: '道具', name: '屋顶蜡烛', kind2: 'layer',
    summary: '在屋顶摆 11 根细蜡烛：叠加混合的红辉光、两层径向焰（焰心偏白、焰边偏红）、灯芯与下段渐隐的烛杆，每根独立闪烁相位与 ±6° 倾角。',
    sources: ['1022855252574437376'],
    modules: ['src/life/candle-props.js'], ideas: ['townscaper-web/REACode/src/candleprops.js'],
    targets: '顶层是建筑的格（屋顶）',
    keywords: ['蜡烛', '烛光', '火焰', '夜', '节日', 'candle', 'flame', 'light'],
    params: { count: { label: '根数', type: 'int', min: 1, max: 40, default: CANDLE.count } },
    layer3d: 'candles',
  },
  match(w, ctx = {}, params = {}) {
    return candleSpotsFromWorld(w, { count: params.count ?? CANDLE.count, levelHeight: L }).filter((s) => editable(ctx, s.cell))
      .map((s) => ({ id: 'candle:' + s.cell, cells: [s.cell], focus: s.cell, score: s.y, reason: `屋顶格 ${s.cell}（高 ${s.y.toFixed(1)}）立一根蜡烛` }));
  },
};

/* ------------------------------------------------------------------ 后院（1238474550511308800） */
const backyard = {
  meta: {
    id: 'build.backyard', layer: 'building', kind: '建筑', name: '封闭后院（草地 / 小路 / 树 / 小屋）', kind2: 'geometry',
    summary: '被建筑围死的院子自动长草，按最远点 Voronoi 胞边界生成小路，离路 ≥1 格、离墙 ≥2 格种树，路边偶尔放长椅；离墙最远处落一座 2×3 小屋（写入 World 为院内 1 层建筑体素）。漏一条边的院子不填；没有现成封闭院时，先在贴楼的裸地上补墙把院子围死（原文 "build an enclosed area"），再填。',
    sources: ['1238474550511308800'],
    modules: ['src/build/backyard.js', 'src/core/courtyards.js'], ideas: ['townscaper-web/REACode/src/courtyard.js'],
    targets: '四周被更高建筑围合的裸地块或封闭铺地院；或贴着楼、补几段墙就能围死的裸地块',
    keywords: ['后院', '院子', '庭院', '小路', '小屋', '草地', '树', 'backyard', 'courtyard', 'yard', 'shed', 'garden'],
    params: { count: { label: '几个院子', type: 'int', min: 1, max: 6, default: 1 }, treeDensity: { label: '树密度', type: 'float', min: 0, max: 1, default: 0.55 }, seed: { label: '种子', type: 'int', min: 1, max: 999, default: 7 } },
    layer3d: 'backyard',
  },
  match(w, ctx = {}, params = {}) {
    const out = [], index = indexOf(w.grid);
    for (const y of findWorldYards(w)) {
      if (!allowedAll(ctx, y.cells)) continue;
      const by = worldBackyard(w, y.cells, { index, seed: params.seed ?? 7, treeDensity: params.treeDensity ?? 0.55 });
      if (!by.shed || by.shed.cell < 0) continue;
      out.push({ id: 'backyard:' + y.cells[0], cells: y.cells, focus: by.shed.cell, shed: by.shed.cell, score: 100 + y.cells.length,
        reason: `${y.kind === 'paved' ? '封闭铺地院' : '围合裸地院'} ${y.cells.length} 格：路 ${by.points.path.length} 点、树 ${by.points.tree.length} 棵、长椅 ${by.points.bench.length}，小屋落格 ${by.shed.cell}` });
    }
    // R58：可围合院（补墙后才满足原判据）；分数低于现成封闭院，现成的优先
    for (const y of enclosableYards(w, { size: 6 }).slice(0, 40)) {
      if (!allowedAll(ctx, y.cells) || !y.walls.every((x) => editable(ctx, x.cell))) continue;
      const by = worldBackyard(w, y.cells, { index, seed: params.seed ?? 7, treeDensity: params.treeDensity ?? 0.55 });
      if (!by.shed || by.shed.cell < 0) continue;
      out.push({ id: 'backyard-enclose:' + y.cells[0], cells: [...y.cells, ...y.walls.map((x) => x.cell)], focus: by.shed.cell, shed: by.shed.cell, walls: y.walls,
        score: y.existing / y.ring,
        reason: `贴楼裸地 ${y.cells.length} 格：外圈 ${y.ring} 格里 ${y.existing} 格已是楼，补 ${y.walls.length} 段墙围死，再铺草、走路 ${by.points.path.length} 点、树 ${by.points.tree.length} 棵，小屋落格 ${by.shed.cell}` });
    }
    return out;
  },
  run(w, { targets, ctx = {} }) {
    const applied = [];
    for (const t of targets) {
      const id = t.shed, c = w.grid.cells[id];
      if (id == null || !editable(ctx, id)) continue;
      const lv = top(w, id) + 1;
      if (lv > 11 || w.river?.[id]) continue;
      if (t.walls && !t.walls.every((x) => editable(ctx, x.cell))) continue;
      for (const x of t.walls || []) {
        for (let k = x.from; k <= x.to; k++) setVoxel(w, x.cell, k, true);
        w.color[x.cell] = 7;
      }
      setVoxel(w, id, lv, true);
      w.color[c.id] = 7;
      applied.push(t.id);
    }
    return { applied };
  },
};

/* ------------------------------------------------------------------ 意式晾衣线（1259838941299183619） */
const italianWires = {
  meta: {
    id: 'build.italian-wires', layer: 'building', kind: '装饰', name: '意式楼间电线（双股垂线）', kind2: 'layer',
    summary: '在相邻高楼（≥3 层）之间拉双股电线：抛物线下垂 4.9% 跨距，两股间距由近端 2px 张到远端 4px，近墙一端有托架，远端 1/5 处挂小牌；走线沿用 R 的墙到墙射线裁剪与体素避让。',
    sources: ['1259838941299183619'],
    // P4 嫁接：1212732478458343424 学习记录与重构落点同为 src/core/wire-route.js（楼间多股绳索走线），同一机制，记入 learn 不另开能力
    learn: ['1212732478458343424'], learnBasis: { '1212732478458343424': 'where 含 src/core/wire-route.js（本能力 modules 同一走线模块）' },
    modules: ['src/life/italian-wires.js', 'src/core/wire-route.js'], ideas: ['townscaper-web/REACode/src/italianwires.js'],
    targets: '两栋 ≥3 层、隔街相对的建筑',
    keywords: ['电线', '晾衣绳', '意大利', '线', '街巷', 'wire', 'cable', 'italian', 'laundry'],
    params: {},
    layer3d: 'italian-wires',
  },
  match(w, ctx = {}) {
    return worldWireSpans(w, { levelHeight: L }).filter((s) => editable(ctx, s.route.source) && editable(ctx, s.route.target))
      .map((s) => ({ id: 'wire:' + s.route.source + '-' + s.route.target, cells: [s.route.source, s.route.target], focus: s.route.source, score: s.span,
        reason: `楼 ${s.route.source} → 楼 ${s.route.target} 拉一跨 ${s.span.toFixed(2)}，下垂 ${s.sag.toFixed(3)}` }));
  },
};

/* ------------------------------------------------------------------ 塔顶冠（1331905048801144836） */
const lightcap = {
  meta: {
    id: 'build.lightcap', layer: 'building', kind: '建筑', name: '孤柱顶冠（灯笼 / 炮塔）', kind2: 'layer',
    summary: '临水孤柱按柱高换顶：≥3 层长灯笼顶（红瞭望台 + 黑栏杆 + 白鼓 + 玻璃带 + 檐口 + 橙锥顶 + 尖球），2 层长炮塔锥顶；每层柱脚一圈红箍环（每 3 层第 3 层为红）。整柱重解、编辑只重解本柱与邻柱。',
    sources: ['1331905048801144836'],
    modules: ['src/build/light-cap.js', 'src/build/lighthouse.js'], ideas: ['townscaper-web/REACode/src/lightcap.js'],
    targets: '临水、四邻都比它矮的单格建筑柱（≥2 层）',
    keywords: ['灯笼', '塔顶', '炮塔', '顶冠', '柱', '灯塔', 'lantern', 'turret', 'cap', 'tower'],
    params: { requireWater: { label: '必须临水', type: 'bool', default: true } },
    layer3d: 'light-cap',
  },
  match(w, ctx = {}, params = {}) {
    return worldCaps(w, { requireWater: params.requireWater ?? true }).filter((c) => editable(ctx, c.cell))
      .map((c) => ({ id: 'lightcap:' + c.cell, cells: [c.cell], focus: c.cell, score: c.stories + (c.kind === 'lantern' ? 5 : 0),
        reason: `孤柱 ${c.cell}（${c.stories} 层）→ ${c.kind === 'lantern' ? '灯笼顶' : '炮塔锥顶'}` }));
  },
};

/* ------------------------------------------------------------------ 水上高脚柱（1209519206233968641） */
const stilts = {
  meta: {
    id: 'build.stilts', layer: 'building', kind: '建筑', name: '水上高脚柱', kind2: 'geometry',
    summary: '悬在水面上的楼底长出细长深蓝支柱（柱色由上 #182e4e 渐到下 #091f3f，不按水色等比推），入水处 6 档倒影渐变到水色；每格按脚印宽给 1 或 2 根。场景里没有悬水楼时，把临水多层楼的上部向水面外挑一格（第 1 层留空），外挑格再按原判据长柱。',
    sources: ['1209519206233968641'],
    modules: ['src/build/stilts.js'], ideas: ['townscaper-web/REACode/src/stilts.js'],
    targets: '下方一直空到水面的建筑格；或旁边有空水格的 ≥2 层临水楼',
    keywords: ['高脚', '支柱', '吊脚楼', '水上', '柱子', 'stilt', 'pile', 'post', 'water'],
    params: {},
    layer3d: 'stilt-legs',
  },
  match(w, ctx = {}) {
    const out = worldStilts(w, { levelHeight: L, pitch: pitchOf(w) }).filter((s) => editable(ctx, s.cell))
      .map((s) => ({ id: 'stilt:' + s.cell, cells: [s.cell], focus: s.cell, score: 10 + s.floorY - s.waterY, reason: `楼 ${s.cell} 悬在水上 ${(s.floorY - s.waterY).toFixed(1)}，立 ${s.posts.length} 根高脚柱` }));
    for (const o of stiltOverhangs(w)) {
      if (!editable(ctx, o.target)) continue;
      out.push({ id: 'stilt-overhang:' + o.cell + '-' + o.target, cells: [o.cell, o.target], focus: o.target, overhang: o, score: o.stories * 0.5,
        reason: `临水 ${o.stories} 层楼 ${o.cell} 把第 ${o.from}–${o.to} 层外挑到水格 ${o.target}，底下空到水面 ${((o.from - 1) * L).toFixed(1)} → 长高脚柱` });
    }
    return out;
  },
  run(w, { targets, ctx = {} }) {
    return { applied: overhangRun(w, targets, ctx) };
  },
};

/** 外挑：把 o.from…o.to 层写到 o.target（颜色随本楼）；已有悬空的行（无 overhang）原判据已成立，显示层直接出件。 */
function overhangRun(w, targets, ctx) {
  const applied = [];
  for (const t of targets) {
    const o = t.overhang;
    if (!o) { if (t.cells.every((id) => editable(ctx, id))) applied.push(t.id); continue; }
    if (!editable(ctx, o.target) || o.to > 11) continue;
    for (let k = o.from; k <= o.to; k++) setVoxel(w, o.target, k, true);
    w.color[o.target] = w.color[o.cell];
    applied.push(t.id);
  }
  return applied;
}

/* ------------------------------------------------------------------ 木构架（1257213678056857600） */
const timberframe = {
  meta: {
    id: 'build.timberframe', layer: 'building', kind: '建筑', name: '木构架（墩 → 柱 → 梁撑 → 墙 → 顶）', kind2: 'geometry',
    summary: '悬空在陆地上方的楼底用木构架撑起：四角柱（宽 0.054 跨）、顶圈梁与平台板、梁上 ±1/6 处到柱 45% 高处的斜撑、平台栏杆与栏杆柱，按 STAGE 0→4 循环演出建造顺序。场景里没有陆上悬空楼时，把比邻格陆地高 ≥2 层的楼上部外挑一格（底下留空层），外挑格再按原判据出架。',
    sources: ['1257213678056857600'],
    modules: ['src/build/timber-frame.js', 'src/build/steel-r56.js'], ideas: ['townscaper-web/REACode/src/timberframe.js'],
    targets: '与地面之间有空层的悬空建筑格；或比相邻陆地（岩石 / 码头）高出 ≥2 层的楼',
    keywords: ['木构', '框架', '梁', '柱', '斜撑', '脚手架', 'timber', 'frame', 'brace', 'beam'],
    params: {},
    layer3d: 'timber-frame',
  },
  match(w, ctx = {}) {
    const out = worldFrames(w, { levelHeight: L, pitch: pitchOf(w) }).filter((f) => editable(ctx, f.cell))
      .map((f) => ({ id: 'timber:' + f.cell, cells: [f.cell], focus: f.cell, score: 10 + f.topY - f.baseY, reason: `楼 ${f.cell} 底下空 ${(f.topY - f.baseY).toFixed(1)}，搭一架木构（柱 ${f.frame.posts.length}、撑 ${f.frame.braces.length}）` }));
    for (const o of frameOverhangs(w)) {
      if (!editable(ctx, o.target)) continue;
      out.push({ id: 'timber-overhang:' + o.cell + '-' + o.target, cells: [o.cell, o.target], focus: o.target, overhang: o, score: o.gap + (o.to - o.from + 1) * 0.1,
        reason: `楼 ${o.cell} 把第 ${o.from}–${o.to} 层外挑到陆格 ${o.target} 上方，底下空 ${(o.gap * L).toFixed(1)} → 搭木构架` });
    }
    return out;
  },
  run(w, { targets, ctx = {} }) {
    return { applied: overhangRun(w, targets, ctx) };
  },
};

/* ------------------------------------------------------------------ L-system 龙曲线小镇（1195463004919357443） */
const anchorsOf = (w) => w.grid.cells.filter((c, i) => i % 41 === 0);
const lsystemDragon = {
  meta: {
    id: 'build.lsystem-dragon', layer: 'building', kind: '建筑', name: 'L-system 龙曲线小镇', kind2: 'geometry',
    summary: '用 Heighway 龙曲线（A→A+B+，B→−A−B）走出一条格架，沿曲线按切比雪夫距离 ≥2 摆一栋栋单层房（斜向也不贴），最后一栋换绿墙；落在空地上写入 World。',
    sources: ['1195463004919357443'],
    modules: ['src/build/lsystem-dragon.js'], ideas: ['townscaper-web/REACode/src/lsystem.js'],
    targets: '一片没盖过房的平整陆地',
    keywords: ['L-system', '龙曲线', '分形', '曲线', '规则生成', '小镇', 'lsystem', 'dragon', 'fractal', 'procedural'],
    params: { count: { label: '几条', type: 'int', min: 1, max: 3, default: 1 }, order: { label: '迭代阶数', type: 'int', min: 2, max: 6, default: 4 } },
  },
  match(w, ctx = {}, params = {}) {
    const index = indexOf(w.grid), pitch = pitchOf(w), order = params.order ?? 4, out = [];
    for (const a of anchorsOf(w)) {
      const t = top(w, a.id);
      if (t < 1 || !isRock(w, a.id, t) || !editable(ctx, a.id)) continue;
      const p = planDragonOnWorld(w, a, { order, pitch, cellAt: (x, z) => index.cellAt(x, z), ok: (id) => editable(ctx, id) });
      if (p.houses.length < Math.max(3, p.total * 0.6)) continue;
      out.push({ id: 'dragon:' + a.id, cells: p.houses.map((h) => h.cell), focus: a.id, houses: p.houses, score: p.houses.length / p.total,
        reason: `以格 ${a.id} 为心走 ${order} 阶龙曲线：${p.total} 栋里 ${p.houses.length} 栋落在空地上，末栋绿墙` });
    }
    return out;
  },
  run(w, { targets, ctx = {} }) {
    const applied = [];
    for (const t of targets) {
      let n = 0;
      for (const h of t.houses || []) {
        const id = h.cell, tp = top(w, id);
        if (!editable(ctx, id) || tp < 1 || !isRock(w, id, tp) || tp >= 11) continue;
        setVoxel(w, id, tp + 1, true);
        w.color[id] = h.terminal ? 2 : 7;   // 2 = 绿（末端绿墙），7 = 米黄
        n++;
      }
      if (n) applied.push(t.id);
    }
    return { applied };
  },
};

export const CAPS = [buildanim, candles, backyard, italianWires, lightcap, stilts, timberframe, lsystemDragon];
