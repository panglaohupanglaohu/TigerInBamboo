/**
 * r58-c2.js — 第 58 批能力登记（c2 组）。导出 CAPS：[{ meta, match, run? }]，口径见 README.md；纯数据，不 import three。
 *
 * C 节「只按职责合并、未验证」模块实跑后，场景级可见的三项登记成能力：
 *   birds      → life/birds.js（effects.birds，显示层 birds）
 *   grasscards → core/grass-cards.js（life.grass-cards，显示层 grass-cards）
 *   looptown   → build/loop-support.js（build.loop-support，几何：悬空非环块落腿 + 显示层 loop-support）
 */
import { top, topIsBuilt, isSolid, setVoxel, editable } from './ops.js';
import { placeCards } from '../core/grass-cards.js';
import { analyse } from '../build/loop-support.js';

/** 只读 World 位掩码的 Town 视图（能力代码要能在 World 副本 / Worker 里跑） */
const bottomOf = (w, id) => { const m = w.solid[id]; return m === 0 ? 0 : 32 - Math.clz32(m & -m); };
export const townView = (w) => ({
  grid: w.grid,
  top: (c) => top(w, c.id),
  bottom: (c) => bottomOf(w, c.id),
  isSolid: (c, lv) => isSolid(w, c.id, lv),
});

/* ------------------------------------------------------------------ 海鸥（1244892370392489989） */
const birds = {
  meta: {
    id: 'effects.birds', layer: 'life', kind: '生命', name: '屋脊海鸥（停栖 / 起飞 / 绕镇飞 / 倒影）', kind2: 'layer',
    summary: '从屋顶几何找每个屋顶格的屋脊 / 山墙尖，沿屋脊每 0.13 放一个栖位，鸟数 = min(96, 0.75·栖位+8)；sit→takeoff→fly→land 状态机，停着有轮廓线、会小跳转身，飞行扇翅滑翔绕镇中心大圈，实例沿水面镜像做倒影。岩石台地顶不当屋顶。',
    sources: ['1244892370392489989'],
    modules: ['src/life/birds.js'], ideas: ['townscaper-web/REACode/src/birds.js'],
    targets: '有 ≥2 层建筑屋顶的岛',
    keywords: ['海鸥', '鸟', '鸟群', '屋脊', '倒影', '飞', 'bird', 'birds', 'gull', 'seagull', 'flock'],
    params: { max: { label: '最多只数', type: 'int', min: 8, max: 96, default: 96 } },
    layer3d: 'birds',
  },
  match(w) {
    const cells = w.grid.cells.filter((c) => top(w, c.id) >= 2 && topIsBuilt(w, c.id)).map((c) => c.id);
    if (!cells.length) return [];
    return [{ id: 'birds:island', cells, focus: cells[0], score: cells.length, reason: `${cells.length} 个 ≥2 层屋顶格可停海鸥` }];
  },
};

/* ------------------------------------------------------------------ 草 / 灌木卡片（1590669875869286400 "grass billboards ... a completely new kind
 * of shape and detail frequency"；1707490274425884929 "shrubbery at the edges of things"；1205420678859632640 视角 alpha） */
const grassCards = {
  meta: {
    id: 'life.grass-cards', layer: 'life', kind: '植被', name: '沿边草卡（切线朝向 + 视角淡出 + 风摆）', kind2: 'layer',
    summary: '台地每条有落差 / 临空的边撒 4 张双面卡（概率 0.85，往格内缩 8%~22%，朝向 = 边线切线 ±0.3），离边 ≥1 格的面内再以 0.35 概率撒 2 张矮草；侧对相机按 |n·v|·1.6 淡出但留 0.22 地板（不闪），每张卡按自己相位风摆。只长在裸地 / 岩石台地顶，不长在房顶。',
    sources: ['1590669875869286400', '1707490274425884929', '1205420678859632640'],
    modules: ['src/core/grass-cards.js'], ideas: ['townscaper-web/REACode/src/grasscards.js'],
    targets: '有台地 / 岩石顶的岛',
    keywords: ['草', '草卡', '灌木', '野草', '边缘', '风', 'grass', 'cards', 'shrub', 'billboard', 'sway'],
    params: { perEdge: { label: '每边张数', type: 'int', min: 1, max: 8, default: 4 }, perInner: { label: '面内张数', type: 'int', min: 0, max: 6, default: 2 } },
    layer3d: 'grass-cards',
  },
  match(w, ctx, params = {}) {
    const { cards } = placeCards(townView(w), w.grid, { levelHeight: 0.5, perEdge: params.perEdge ?? 4, perInner: params.perInner ?? 2 });
    const kept = cards.filter((c) => !topIsBuilt(w, c.cell));
    if (!kept.length) return [];
    const cells = [...new Set(kept.map((c) => c.cell))];
    const edge = kept.filter((c) => c.kind === 'shrub').length;
    return [{ id: 'grass-cards:island', cells, focus: cells[0], score: kept.length, reason: `${kept.length} 张卡（灌木 ${edge}）落在 ${cells.length} 格裸地 / 台地上` }];
  },
};

/* ------------------------------------------------------------------ 环可悬空、断环要腿（1313837640366596096 "You can now build flying towns
 * (if you find any of the perfect loops I've scattered across the grid)"） */
const loopSupport = {
  meta: {
    id: 'build.loop-support', layer: 'building', kind: '结构', name: '悬空块支撑：空心环免腿 / 其余落腿', kind2: 'geometry',
    summary: '把建筑柱按边相邻分连通块：挨地的有靠；不挨地的若在某层围出一块空洞（且空洞四周实心全属于它）就是「完美环」，可以悬空；其余悬空块在最低一批柱子下补腿到地面。整圈环 0 腿，同一圈切开一个缺口就要落腿。',
    sources: ['1313837640366596096'],
    modules: ['src/build/loop-support.js'], ideas: ['townscaper-web/REACode/src/looptown.js'],
    targets: '不挨地且不成环的悬空建筑块',
    keywords: ['悬空', '飞行城', '环', '闭环', '支撑', '柱子', '腿', 'loop', 'floating', 'support', 'legs', 'flying'],
    params: {},
    layer3d: 'loop-support',
  },
  match(w) {
    const res = analyse(townView(w), w.grid, { loopRule: true, maxLevel: 11, withMembers: true });
    const rows = [];
    res.floating.forEach((f, i) => {
      if (f.cyclic) return;
      rows.push({ id: 'loop-legs:' + i, cells: f.members, focus: f.feet[0], score: f.feet.length, legs: f.feet.map((cell) => ({ cell, length: f.lowest - 1 })),
        reason: `悬空 ${f.cells} 柱不成环（空洞 ${f.hollow}），最低层 ${f.lowest} 下要补 ${f.feet.length} 条腿` });
    });
    return rows;
  },
  run(w, { targets, ctx = {} }) {
    const applied = [];
    for (const t of targets) {
      let n = 0;
      for (const { cell, length } of t.legs || []) {
        if (!editable(ctx, cell) || w.river?.[cell]) continue;
        for (let lv = 1; lv <= length; lv++) setVoxel(w, cell, lv, true);
        n++;
      }
      if (n) applied.push(t.id);
    }
    return { applied };
  },
};

export const CAPS = [birds, grassCards, loopSupport];
