/**
 * r57-lines.js — 第 57 批（REACode 新增模块重构）能力登记：lines 组。
 * 导出 CAPS：[{ meta, match, run? }]，口径见 README.md；纯数据，不 import three。
 *
 * 七个都是显示层（kind2:'layer'，不改体素）：深色轮廓、白色 rim、草描边、草地块、色斑贴图、四档视图、逐环上色。
 * match 只读 World（ops.js 的位运算口径），三维实现见 r57-lines-layers.js 的同名工厂。
 */
import { top, topIsBuilt } from './ops.js';
import { buildHalfEdge } from '../core/looptint.js';

const cellsOf = (w) => w.grid.cells;
const T = (w, id) => (id >= 0 ? top(w, id) : 0);
/** 有落差边（邻格更低 / 界外 / 水）的陆地格 = lip 所在格。 */
const lipCells = (w) => cellsOf(w).filter((c) => { const t = T(w, c.id); return t > 0 && c.edgeNeighbors.some((id) => T(w, id) < t); });
const row = (id, cells, reason, score = cells.length) => ({ id, cells, focus: cells[0], score, reason });

export const CAPS = [
  {
    meta: { id: 'lines.dark-contour', layer: 'world', kind: '世界', name: '深色 1px 轮廓 + 背光折缝', kind2: 'layer', layer3d: 'darkcontour',
      summary: '1707497006640365880 逐像素量到的 (132,117,84) 深褐暗线：剪影外缘 1px + 崖顶折缝（夹角>18° 且背光才画），屏幕定宽、深度测试；第 58 批起剪影 = 封闭地形网格上正 / 背面交界的真剪影边，随相机重算；不改体素。',
      sources: ['1707497006640365880'], targets: '所有陆地的剪影与台地折缝',
      ideas: ['townscaper-web/REACode/src/darkcontour.js'], modules: ['src/core/darkcontour.js'],
      keywords: ['轮廓', '描边', '暗线', '折缝', '线稿', 'contour', 'outline', 'crease'], params: {} },
    match(w) {
      const cells = lipCells(w).filter((c) => !topIsBuilt(w, c.id)).map((c) => c.id);
      return cells.length ? [row('darkcontour:all', cells, `${cells.length} 格有崖顶折缝/剪影边，可描深色 1px 轮廓`)] : [];
    },
  },
  {
    meta: { id: 'lines.rim', layer: 'world', kind: '世界', name: '岛顶外缘 2px 白描线', kind2: 'layer', layer3d: 'rimline',
      summary: 'Bad North 的岛顶白边：顶面邻格更低的边串成环、Chaikin 两轮磨角、屏幕定宽 2px 纯白、断口硬断；线几何内收到顶面一侧（0.6px≈0.02 格，第 58 批）；不改体素。',
      sources: ['837027901853810688', '877995885250138119', '984703192465330176', '995034777756536833', '1022855252574437376', '1410697531424714752'],
      targets: '每块台面的外缘（lip）', ideas: ['townscaper-web/REACode/src/rimline.js'], modules: ['src/core/rimline.js'],
      keywords: ['白边', '描线', '外缘', '台面', '可读性', 'rim', 'lip', 'bad north'], params: {} },
    match(w) {
      const byTop = new Map();
      for (const c of lipCells(w)) { const t = T(w, c.id); if (!byTop.has(t)) byTop.set(t, []); byTop.get(t).push(c.id); }
      return [...byTop].sort((a, b) => b[0] - a[0]).slice(0, 8)
        .map(([t, cells]) => row('rim:' + t, cells, `第 ${t} 层台面外缘 ${cells.length} 格，可描白色 rim`));
    },
  },
  {
    meta: { id: 'lines.grass-edge', layer: 'world', kind: '世界', name: '草描边（对比度两次采样之差）', kind2: 'layer', layer3d: 'grassedge',
      summary: '1590674061092212738「outline strength is determined by the difference between these two samples」：沿崖边撒草卡（第 58 批起为原页完整撒法：沿边高草 + 灌木 + 面内矮草），脚下与背后各采一次对比度场，差值即描边强度（顶边描边条 + 强时侧边两笔，按真实相机朝向 / 俯角），转相机不抖；不改体素。',
      sources: ['1590674061092212738'], targets: '崖边/临空边上的草', ideas: ['townscaper-web/REACode/src/grassedge.js'], modules: ['src/core/grassedge.js'],
      keywords: ['草', '描边', '对比度', '剪影', '崖边', 'grass', 'outline', 'contrast'], params: {} },
    match(w) {
      const cells = lipCells(w).filter((c) => !topIsBuilt(w, c.id)).map((c) => c.id);
      return cells.length ? [row('grassedge:all', cells, `${cells.length} 格崖边可撒草卡并按对比度差描边`)] : [];
    },
  },
  {
    meta: { id: 'lines.grass-plot', layer: 'world', kind: '世界', name: '草地地块（路缘环带 + 深描线）', kind2: 'layer', layer3d: 'grassplot',
      summary: '1178731576982724611：同高未建格连通块并集 → 无向串环 → Chaikin 磨角 → 内缩 5/22 格出路缘环带，外圈 1px 深描线、内圈 1px 暗缝，草面填充；不改体素。',
      sources: ['1178731576982724611'], targets: '≥3 格的同高空地块', ideas: ['townscaper-web/REACode/src/grassplot.js'], modules: ['src/build/grassplot.js', 'src/core/rimline.js'],
      keywords: ['草地', '花坛', '地块', '路缘', '绿地', 'grass', 'plot', 'curb', 'lawn'], params: {} },
    match(w) {
      const cells = cellsOf(w), seen = new Uint8Array(cells.length), out = [];
      const ok = (id) => T(w, id) > 0 && !topIsBuilt(w, id);
      for (const s of cells) {
        if (seen[s.id] || !ok(s.id)) continue;
        const t = T(w, s.id), comp = [s.id]; seen[s.id] = 1;
        for (let q = 0; q < comp.length; q++) for (const id of cells[comp[q]].edgeNeighbors) {
          if (id < 0 || seen[id] || !ok(id) || T(w, id) !== t) continue; seen[id] = 1; comp.push(id);
        }
        if (comp.length >= 3) out.push(row('grassplot:' + s.id, comp, `第 ${t} 层 ${comp.length} 格空地块，可铺草地+路缘`, comp.length));
      }
      return out.sort((a, b) => b.score - a.score).slice(0, 12);
    },
  },
  {
    meta: { id: 'lines.paint-blotch', layer: 'terrain', kind: '地形', name: '低模大色斑贴图（干笔/湿笔两预设）', kind2: 'layer', layer3d: 'paintblotch',
      summary: '1707490932017279035「100% texture, painted onto a fairly low poly mesh」+ 1480635131614355459「big paint blotches… hide the polys well」：岛域 UV 烘色斑场（陆地覆盖 61.7%），叠在陆地顶面；不改体素。',
      sources: ['1707490932017279035', '1480635131614355459'], targets: '全部陆地顶面', ideas: ['townscaper-web/REACode/src/paintblotch.js'], modules: ['src/terrain/paintblotch.js'],
      keywords: ['色斑', '笔触', '贴图', '纹理', '苔藓', '低模', 'blotch', 'paint', 'texture'], params: { preset: 'clay' } },
    match(w) {
      const cells = cellsOf(w).filter((c) => T(w, c.id) > 0 && !topIsBuilt(w, c.id)).map((c) => c.id);
      return cells.length ? [row('paintblotch:all', cells, `${cells.length} 格陆地顶面可铺色斑贴图`)] : [];
    },
  },
  {
    meta: { id: 'lines.view-modes', layer: 'world', kind: '世界', name: '四档视图（贴图/光照/仅光/AO 网格）', kind2: 'layer', layer3d: 'viewmodes',
      summary: '1298689301488775169：同一几何四种上色——albedo 面内零梯度、shaded = 光×顶点AO、light 灰度、aomesh AO 灰度 + 1px 网格；setMode 切档；不改体素。',
      sources: ['1298689301488775169'], targets: '全部外露体素面', ideas: ['townscaper-web/REACode/src/viewmodes.js'], modules: ['src/core/viewmodes.js'],
      keywords: ['视图', '调试', 'AO', '光照', '贴图', '网格', 'view mode', 'debug', 'albedo'], params: { mode: 'aomesh' } },
    match(w) {
      const cells = cellsOf(w).filter((c) => T(w, c.id) > 0).map((c) => c.id);
      const built = cells.filter((id) => topIsBuilt(w, id)).length;
      return cells.length ? [row('viewmodes:all', cells, `${cells.length} 格实心（其中建造 ${built}），可切四档视图`)] : [];
    },
  },
  {
    meta: { id: 'lines.loop-tint', layer: 'world', kind: '世界', name: '半边边界环逐环上色', kind2: 'layer', layer3d: 'looptint',
      summary: '1459169210752507904（说明帖 1458921394855718917「exploring the Half Edge data structure」）：陆地格建半边，边界环按顶点集哈希定色相（≥60° 打散），内部边 #b06040，两类同为 1px；环数 = 洞数 + 1。不改体素。',
      sources: ['1459169210752507904', '1458921394855718917'], targets: '陆地连通块的每条边界环', ideas: ['townscaper-web/REACode/src/looptint.js'], modules: ['src/core/looptint.js', 'src/core/halfedge.js'],
      keywords: ['半边', '边界环', '拓扑', '调试', '洞', 'half edge', 'loop', 'boundary'], params: {} },
    match(w) {
      const land = cellsOf(w).filter((c) => T(w, c.id) > 0);
      if (!land.length) return [];
      const he = buildHalfEdge(land);
      const byLoop = he.loopHalfEdges.map((l) => [...new Set(l.map((h) => he.hes[h].face))]);
      return byLoop.sort((a, b) => b.length - a.length).slice(0, 10)
        .map((cells, i) => row('looptint:' + i, cells, `边界环 ${i + 1}/${he.boundaryLoops}（${cells.length} 格），χ=${he.verts - he.interiorEdges - he.boundaryEdges + he.cells}`));
    },
  },
];
