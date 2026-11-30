/**
 * r58-c1.js — 第 58 批能力登记（c1 组：原版 REACode engine/ 十四个"只按职责合并"模块的实跑验证）。
 * 导出 CAPS：[{ meta, match, run? }]，口径见 README.md；纯数据，不 import three。
 *
 * 显示层（不改体素，三维实现见 r58-c1-layers.js 同名工厂）：
 *   effects.backlit-rim      逆光反向外壳描边（engine/backlit.js，1751945034851570056）
 *   life.birds-orbit         原版海鸥：屋顶停栖实心体 + 绕岛弯缎带（engine/birds.js，1244892370392489989）
 *   life.butterflies-orbit   原版蝴蝶：松绕落点 + 换点漂移 + 世界噪声（engine/butterflies.js，1273520600221433857）
 *   water.waterfall-ribbons  原版瀑布缎带：河格掉 ≥2 级处竖白缎带 + 泡沫圈（engine/waterfall.js，1007587812462530561）
 *   effects.splash-rings     原版落水涟漪：3 圈错相独立环 + 泡沫冠（engine/splash.js，1258421104756097029）
 * 不登记：engine/mesa.js / terrain.js 是整岛基底生成器（原模块无帖子 ID，管线已有 terrain/generate.js 作基底），
 *   原版移植 terrain/mesa-classic.js / terrace-classic.js 在 classic-world.html / terrace-classic.html 演示；
 *   noise / normalsmooth / meshcheck / relax / props / roofs / islands 是纯函数或已有能力的底层，不单列显示层。
 */
import { top, topIsBuilt } from './ops.js';

const cellsOf = (w) => w.grid.cells;
const T = (w, id) => (id >= 0 ? top(w, id) : 0);
const row = (id, cells, reason, score = cells.length) => ({ id, cells, focus: cells[0] ?? 0, score, reason });
/** 河格（world.river）里向低邻格掉 ≥ minDrop 级、且落进 ≤ intoLow 级低处的棱，和 waterfall-ribbons.js 的判据一致。 */
function fallEdges(w, minDrop = 2, intoLow = 1) {
  const out = [];
  for (const c of cellsOf(w)) {
    if (!w.river?.[c.id]) continue;
    const h = T(w, c.id);
    if (c.edgeNeighbors.some((nid) => nid >= 0 && h - T(w, nid) >= minDrop && (intoLow === null || T(w, nid) <= intoLow))) out.push(c.id);
  }
  return out;
}

export const CAPS = [
  {
    meta: { id: 'effects.backlit-rim', layer: 'world', kind: '世界', name: '逆光反向外壳描边', kind2: 'layer', layer3d: 'backlitrim',
      summary: '1751945034851570056「adding another inverted mesh outline layer that shows up when looking into the sun」：复用世界网格几何，沿法线外扩 0.035、只画背面 + 加色；迎着太阳 × 背光面 × 掠射角三项相乘出暖色边；不改体素。',
      sources: ['1751945034851570056'], targets: '整岛剪影（看向太阳时）',
      ideas: ['townscaper-web/REACode/engine/backlit.js'], modules: ['src/core/backlit-rim.js', 'src/world/outline.js'],
      keywords: ['逆光', '背光', '轮廓光', '外壳', '描边', 'backlit', 'rim light', 'inverted hull'], params: { width: 0.035, strength: 2.1 } },
    match(w) {
      const cells = cellsOf(w).filter((c) => T(w, c.id) > 0).map((c) => c.id);
      return cells.length ? [row('backlit:all', cells, `${cells.length} 格陆地，看向太阳时出逆光暖边`)] : [];
    },
  },
  {
    meta: { id: 'life.birds-orbit', layer: 'world', kind: '世界', name: '原版海鸥（停栖实心体 + 绕岛弯缎带）', kind2: 'layer', layer3d: 'birdsorbit',
      summary: '1244892370392489989「Better Birdies: More bird shaped / Only has outlines when sitting / Flowier flight」：屋顶（建筑格）优先停栖、否则 ≥4 层高台；飞行是单侧翼高的弯缎带，绕岛半径 10–16、高 4.4–7、倾侧入弯；不改体素。',
      sources: ['1244892370392489989'], targets: '屋顶 / 高台上空',
      ideas: ['townscaper-web/REACode/engine/birds.js'], modules: ['src/life/birds-orbit.js', 'src/core/normal-smooth.js'],
      keywords: ['鸟', '海鸥', '飞鸟', '停栖', 'birds', 'gull', 'seagull'], params: { count: 16 } },
    match(w) {
      const roofs = cellsOf(w).filter((c) => topIsBuilt(w, c.id)).map((c) => c.id);
      const cells = roofs.length ? roofs : cellsOf(w).filter((c) => T(w, c.id) >= 4).map((c) => c.id);
      return cells.length ? [row('birds:perches', cells, `${cells.length} 个${roofs.length ? '屋顶' : '高台'}可停海鸥`)] : [];
    },
  },
  {
    meta: { id: 'life.butterflies-orbit', layer: 'world', kind: '世界', name: '原版蝴蝶（松绕落点 + 世界噪声漂移）', kind2: 'layer', layer3d: 'butterflyorbit',
      summary: '1273520600221433857「loosely orbit a potential landing spot, and drift by randomly switching that spot. Additional world space noise adds variability but also coherence (without boiding)」：落点只取屋外绿地，飞高 0.12–0.52；不改体素。',
      sources: ['1273520600221433857'], targets: '未建陆地格上方',
      ideas: ['townscaper-web/REACode/engine/butterflies.js'], modules: ['src/life/butterflies-orbit.js'],
      keywords: ['蝴蝶', '飞虫', '花坛', '草地', 'butterfly', 'butterflies'], params: { count: 14 } },
    match(w) {
      const cells = cellsOf(w).filter((c) => T(w, c.id) > 0 && !topIsBuilt(w, c.id)).map((c) => c.id);
      return cells.length ? [row('butterflies:ground', cells, `${cells.length} 格屋外陆地可作蝴蝶落点`)] : [];
    },
  },
  {
    meta: { id: 'water.waterfall-ribbons', layer: 'world', kind: '世界', name: '原版瀑布缎带 + 落水泡沫圈', kind2: 'layer', layer3d: 'waterfallribbons',
      summary: '1007587812462530561「Proper games have waterfalls」：河格向低邻格掉 ≥ minDrop 级、落进 ≤1 级低处（水面/滩）的棱上挂竖白缎带（下端张开 55%、aT 滚动条纹），落水处半透明泡沫盘；不改体素。',
      sources: ['1007587812462530561'], targets: '河道掉级处', ideas: ['townscaper-web/REACode/engine/waterfall.js'], modules: ['src/water/waterfall-ribbons.js'],
      keywords: ['瀑布', '跌水', '河', '缎带', '泡沫', 'waterfall', 'river', 'foam'], params: { minDrop: 2 } },
    match(w, ctx, params = {}) {
      const cells = fallEdges(w, params.minDrop ?? 2);
      return cells.length ? [row('waterfall:rivers', cells, `${cells.length} 个河格有 ≥${params.minDrop ?? 2} 级落差，可挂瀑布缎带`)] : [];
    },
  },
  {
    meta: { id: 'effects.splash-rings', layer: 'world', kind: '世界', name: '原版落水涟漪（错相独立环 + 泡沫冠）', kind2: 'layer', layer3d: 'splashrings',
      summary: '1258421104756097029「We were long overdue for some splashier splashes」：一次落水 3 圈错开 0.11 s、寿命 0.85–1.15 s、最大半径 1.55 的独立环 + 0.32 s 白泡沫冠；落点取河口/瀑布脚与海岸水格；不改体素。',
      sources: ['1258421104756097029'], targets: '贴岸水面', ideas: ['townscaper-web/REACode/engine/splash.js'], modules: ['src/life/splash-rings.js'],
      keywords: ['水花', '涟漪', '落水', '溅', 'splash', 'ripple', 'rings'], params: {} },
    match(w) {
      const cells = cellsOf(w).filter((c) => T(w, c.id) === 0 && c.edgeNeighbors.some((nid) => T(w, nid) > 0)).map((c) => c.id);
      return cells.length ? [row('splash:coast', cells, `${cells.length} 格贴岸水面可落水起涟漪`)] : [];
    },
  },
];
