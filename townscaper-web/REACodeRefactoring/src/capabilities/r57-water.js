/**
 * r57-water.js — 第 57 批（REACode 新增模块重构）能力登记：water 组。
 * 导出 CAPS：[{ meta, match, run? }]，口径见 README.md；纯数据，不 import three。
 *
 * 七个都是显示层（kind2:'layer'，不改体素），三维实现见 r57-water-layers.js 的同名工厂：
 *   cascades     白石灰岩崖上的小瀑布：槽口 → 上青下白的落水带 → 基部白扇（1007587828992266240）
 *   icefringe    玄武岩崖脚一排长短不一的圆头冰帘（1007587825024425984）
 *   tideflat     低岸脚一圈瓣状沙裙 + 7px 提亮湿边 + 断续泡沫（1007587817021636609 / 1007587821220229120）
 *   waterline    无浅水带的硬水线：陆侧暗缝 + 外扩 2px 白沫 + 碎沫 + 平涂岛影（1666429884208381953）
 *   distcontour  到岸距离场的等距发光等值线，调试可视化（902103473365417984）
 *   planetatmo   天上一颗带查表边光与两层云壳的星球（768886648625061889）
 *   skyfilm      实测阴云：单片云、4.45px/s 慢漂、±4% 极低对比度的天穹（1243228419162341379）
 */
import { cascadeSites } from '../water/cascades.js';
import { cliffEdges, shoreRings } from '../water/coast-edges.js';
import { top } from './ops.js';

const cellsOf = (w) => w.grid.cells;
const uniq = (a) => [...new Set(a)];
const row = (id, cells, reason, score = cells.length) => ({ id, cells, focus: cells[0], score, reason });
/** 离岛中心最近的陆格（全局层没有具体物件时拿它当镜头焦点） */
const centerCell = (w) => {
  let best = cellsOf(w)[0], bd = Infinity;
  for (const c of cellsOf(w)) { const d = Math.hypot(c.cx, c.cz) - (top(w, c.id) > 0 ? 1e3 : 0); if (d < bd) { bd = d; best = c; } }
  return best.id;
};
const ringsSafe = (w) => { try { return shoreRings(w); } catch { return []; } };

export const CAPS = [
  {
    meta: { id: 'water.cascades', layer: 'water', kind: '水', name: '崖上小瀑布（槽口 + 上青下白 + 白扇）', kind2: 'layer', layer3d: 'cascades',
      summary: '1007587828992266240 屏录逐像素：槽口 17px、落水带 5→7→10px（变宽在最后 20%，t^1.8）、色标 t^0.45 只有上三成是青、基部 30×8px 无描边白扇；按崖高 = 落差 60px 把同一比例搬到 R 的岩石崖边上。',
      sources: ['1007587828992266240'], targets: '≥2 层、顶为岩石、朝水的崖边（彼此隔开）',
      ideas: ['townscaper-web/REACode/src/cascades.js'], modules: ['src/water/cascades.js', 'src/water/coast-edges.js'],
      keywords: ['瀑布', '小瀑布', '落水', '崖', '水帘', '白扇', 'waterfall', 'cascade', 'cliff'], params: {} },
    match(w) {
      return cascadeSites(w).map((s, i) => row(`cascade:${s.cell}:${s.edge}`, [s.cell], `第 ${s.top} 层岩崖朝水边可挂第 ${i + 1} 挂小瀑布（${s.mode === 'slot' ? '壁缝涌出' : '平台缺口翻下'}）`, s.top));
    },
  },
  {
    meta: { id: 'water.icefringe', layer: 'water', kind: '水', name: '崖脚冰帘（圆头、长短不一）', kind2: 'layer', layer3d: 'icefringe',
      summary: '1007587825024425984 屏录逐像素：条宽 11–13px、缝 3–20px 不等距、约 1/3 落地其余 10–45px 收尾、圆头半径 = 半宽、色标 t^0.5 从天青到白；崖面 68px ↔ 崖高，沿每条岩崖朝水边排一排。',
      sources: ['1007587825024425984'], targets: '所有 ≥2 层岩石崖的朝水面',
      ideas: ['townscaper-web/REACode/src/icefringe.js'], modules: ['src/water/icefringe.js', 'src/water/coast-edges.js'],
      keywords: ['冰帘', '冰', '冰柱', '水帘', '崖脚', '玄武岩', 'icicle', 'ice', 'fringe'], params: {} },
    match(w) {
      const cells = uniq(cliffEdges(w).map((e) => e.cell));
      return cells.length ? [row('icefringe:all', cells, `${cells.length} 格岩崖有朝水面，可沿崖顶垂一排冰帘`)] : [];
    },
  },
  {
    meta: { id: 'water.tideflat', layer: 'water', kind: '水', name: '岛脚沙裙 + 湿边 + 断续泡沫', kind2: 'layer', layer3d: 'tideflat',
      summary: '1007587817021636609：沙裙沿岸外扩 16–35px 的瓣（余弦插值）、贴水 7px 湿边是提亮不是压暗、泡沫中位 5px 且只有 53% 的行有（不能 stroke）；R 里沿岸线环铺，≥3 层的崖脚不铺沙。',
      sources: ['1007587817021636609', '1007587821220229120'], targets: '低岸（<3 层）的岸线环',
      ideas: ['townscaper-web/REACode/src/tideflat.js'], modules: ['src/water/tideflat.js', 'src/water/coast-edges.js', 'src/core/shore-loops.js'],
      keywords: ['沙滩', '沙裙', '湿沙', '泡沫', '退潮', '岸', 'beach', 'sand', 'foam', 'tide'], params: {} },
    match(w) {
      return ringsSafe(w).map((r, i) => ({ r, i, cells: uniq(r.cells.filter((c, k) => c >= 0 && r.tops[k] < 3)) }))
        .filter((o) => o.cells.length)
        .map((o) => row(`tideflat:${o.i}`, o.cells, `第 ${o.i + 1} 条岸线环有 ${o.cells.length} 格低岸，可铺沙裙与泡沫边`));
    },
  },
  {
    meta: { id: 'water.waterline', layer: 'water', kind: '水', name: '硬水线（暗缝 + 2px 白沫，无浅水带）', kind2: 'layer', layer3d: 'waterline',
      summary: '1666429884208381953「refined version of what I did for Bad North and Townscaper」：浅水带实测 0px；陆侧暗缝 (95,111,116) 1–3px → 外扩 2px 的 (239,255,246) 白沫 → 平色水；碎沫每 1000px² 一条、岛影平涂硬边。',
      sources: ['1666429884208381953'], targets: '每条岸线环', ideas: ['townscaper-web/REACode/src/waterline.js'],
      modules: ['src/water/waterline.js', 'src/water/coast-edges.js', 'src/core/shore-loops.js'],
      keywords: ['水线', '岸线', '白沫', '暗缝', '岛影', '碎沫', 'shoreline', 'waterline', 'foam'], params: {} },
    match(w) {
      return ringsSafe(w).map((r, i) => {
        const cells = uniq(r.cells.filter((c) => c >= 0));
        return row(`waterline:${i}`, cells, `第 ${i + 1} 条岸线环 ${r.pts.length} 段，可描暗缝 + 白沫水线`);
      }).filter((o) => o.cells.length);
    },
  },
  {
    meta: { id: 'grid.distcontour', layer: 'world', kind: '世界', name: '距离场等值线（发光调试圈）', kind2: 'layer', layer3d: 'distcontour',
      summary: '902103473365417984「Distances this time」：chamfer 两趟扫（对角 √2）求到岸距离、marching squares 16 例含鞍点、世界空间定间隔 1 格、先叠加晕再画 (234,255,250) 芯；不改体素。',
      sources: ['902103473365417984'], targets: '全部陆地（以水为源的距离场）', ideas: ['townscaper-web/REACode/src/distcontour.js'],
      modules: ['src/core/distcontour.js', 'src/core/distance-isolines.js', 'src/core/spatial.js'],
      keywords: ['距离场', '等值线', '距离', '调试', '可视化', 'distance', 'contour', 'isoline', 'debug'], params: {} },
    match(w) {
      const cells = cellsOf(w).filter((c) => top(w, c.id) > 0).map((c) => c.id);
      return cells.length ? [row('distcontour:land', cells, `${cells.length} 格陆地可画到岸距离的等值线`)] : [];
    },
  },
  {
    meta: { id: 'effects.planetatmo', layer: 'effects', kind: '特效', name: '星球边光 + 两层云壳', kind2: 'layer', layer3d: 'planetatmo',
      summary: '768886648625061889：轮廓外亮度按竖扫量到的 11 点表衰减（半宽 6.4% R、20.4% R 回到背景），颜色恒定只动 alpha；云三层值噪声互相穿过 + smoothstep 阈值；海陆两阈值硬边。天上挂一颗，贴图逐帧推经度。',
      sources: ['768886648625061889'], targets: '天空（全局，不依赖格子）', ideas: ['townscaper-web/REACode/src/planetatmo.js'],
      modules: ['src/sphere/planet-atmo.js'],
      keywords: ['星球', '大气', '边光', '晕', '云壳', '行星', 'planet', 'atmosphere', 'halo', 'rim'], params: {} },
    match(w) {
      return cellsOf(w).length ? [row('planetatmo:sky', [centerCell(w)], '天空可挂一颗带边光与云壳的星球')] : [];
    },
  },
  {
    meta: { id: 'effects.skyfilm', layer: 'effects', kind: '特效', name: '实测阴云天穹（单片慢漂）', kind2: 'layer', layer3d: 'skyfilm',
      summary: '1243228419162341379「Some moody clouds」逐像素推翻三层视差：单一平移解释 86% 相关、漂移 4.45px/s、云 std 4.91（±4% 亮度）、顶 229 → 地平线 211 竖直渐变；3D 值噪声沿时间轴演化，贴到倒扣半球。',
      sources: ['1243228419162341379'], targets: '天空（全局，不依赖格子）', ideas: ['townscaper-web/REACode/src/skyfilm.js'],
      modules: ['src/core/skyfilm.js'],
      keywords: ['天空', '阴云', '云', '天穹', '阴天', 'sky', 'cloud', 'overcast', 'moody'], params: {} },
    match(w) {
      return cellsOf(w).length ? [row('skyfilm:sky', [centerCell(w)], '天空可换成实测阴云天穹（单片慢漂）')] : [];
    },
  },
];
