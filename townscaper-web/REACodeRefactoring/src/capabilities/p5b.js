/**
 * p5b.js — 能力线加厚 P5 第 b 批：已重构、有演示页 / 模块但还没有可执行能力的重构单元，包装成系统工坊显示层。
 * 导出 CAPS：[{ meta, match }]；纯数据 + 选址纯函数，不 import three（三维实现见 p5b-layers.js）。
 *   palette.contrast-field      p5b-contrastfield  color-lab.html：岛格扇形三角反差场逐轮迭代长色（contrast-field.js）
 *   palette.color-volume-panel  p5b-colorvolume    color-volume-lab.html：五特征 HSL 范围 × 逐轴格数面板给真岛取色（color-volume.js）
 *   lines.patch-blend           p5b-patchblend     patch-blend.html：岸带手工 UV patch + 投影草 / 水按高度混合（terrain/patch-blend.js）
 *   lines.uv-radial-atlas       p5b-uvradial       uv-radial.html：岛心切片的径向 UV 图集逐片排布 + 三角反差纹理（uv-radial-atlas.js）
 *   atlas.tree-arm              p5b-atlastree      atlas-tree-c09.html：建筑立面槽位底-左装箱，青色手臂 + 3D 树层展开（atlas-c09.js）
 *   atlas.rectbin-churn         p5b-rectbin        rectbin-c08.js：建筑槽位持续增删的碎片化（RectBin / churn / treeNodes）
 *   atlas.allocator             p5b-atlasalloc     atlas.js：Atlas 首适配 guillotine 分配 / 拆除不挪 / 满了 grow，对照 shelfPack 货架基线
 *   light.megatexture-gi        p5b-megagi         megatexture-gi.js：体素面 mega texture ↔ 六向光体积往返反弹慢放
 *   light.surface-bounce        p5b-surfacebounce  surface-bounce.js：2.5D 表面形因子 gather 的直射 → 一跳 → 两跳
 *   ui.ornament-panel           p5b-ornament       ui/ornament.js：镜像 UV 纹饰 / 波动距离场纹饰立牌（GPU 场 + reveal 长出）
 * 所有层都只加显示几何，不改体素。world/app.js 是应用外壳（URL 参数接线 + 面板装配），不是能力，未建。
 */
import { World } from '../core/world.js';
import { asWorld } from './p4b.js';

const row = (id, cells, focus, score, reason) => ({ id, cells, focus, score, reason });
const cap = (meta, match) => ({ meta: { layer: 'world', kind2: 'layer', ...meta }, match });
const rea = (...f) => f.map((x) => `townscaper-web/REACode/${x}`);

const landOf = (w) => w.cells.filter((c) => w.top(c) > 0);

/** 建筑 = 顶层是建筑体素的格按边相邻连成的块。每块：格、最高层、建筑层数（顶 − 岩层）、锚格（最高、id 最小）。 */
export function buildingGroups(world, { maxCells = 24 } = {}) {
  const w = asWorld(world), seen = new Uint8Array(w.cells.length), out = [];
  for (const c0 of w.cells) {
    if (seen[c0.id] || !w.topIsBuilt(c0)) continue;
    const cells = [c0]; seen[c0.id] = 1;
    for (let q = 0; q < cells.length; q++) for (const nid of cells[q].edgeNeighbors) {
      if (nid < 0 || seen[nid]) continue; const nb = w.cells[nid];
      if (cells.length < maxCells && w.topIsBuilt(nb) && w.top(nb) === w.top(c0)) { seen[nid] = 1; cells.push(nb); }
    }
    let anchor = cells[0], levels = 1, sx = 0, sz = 0;
    for (const c of cells) {
      const t = w.top(c); let g = 0; for (let lv = t; lv >= 1; lv--) if (w.isRock(c, lv)) { g = lv; break; }
      levels = Math.max(levels, t - g); sx += c.cx; sz += c.cz;
      if (t > w.top(anchor) || (t === w.top(anchor) && c.id < anchor.id)) anchor = c;
    }
    out.push({ id: out.length, cells, anchor, top: w.top(anchor), levels, cx: sx / cells.length, cz: sz / cells.length });
  }
  return out;
}

/** 每栋建筑要一块立面贴图槽：宽 ∝ √占地格数，高 ∝ 建筑层数（各截到 1..maxUnits 格）。 */
export function slotRequests(world, { unit = 8, maxUnits = 6 } = {}) {
  const clamp = (v) => Math.max(1, Math.min(maxUnits, v));
  return buildingGroups(world).map((b) => ({ building: b, w: unit * clamp(Math.ceil(Math.sqrt(b.cells.length))), h: unit * clamp(b.levels) }));
}

/** 陆地包围盒与最高层（布置浮空面板用）。 */
export function landFrame(world) {
  const w = asWorld(world); let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, maxTop = 0, n = 0;
  for (const c of w.cells) { const t = w.top(c); if (!t) continue; n++; minX = Math.min(minX, c.cx); maxX = Math.max(maxX, c.cx); minZ = Math.min(minZ, c.cz); maxZ = Math.max(maxZ, c.cz); maxTop = Math.max(maxTop, t); }
  return n ? { minX, maxX, minZ, maxZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, maxTop, land: n } : null;
}

/** 反差场只解陆格 + 贴岸一圈水格（岸线对比边要有对面）：返回 contrast-field 认的最小 World 外观。 */
export function contrastRegion(world) {
  const w = asWorld(world), keep = new Uint8Array(w.cells.length);
  for (const c of w.cells) if (w.top(c)) { keep[c.id] = 1; for (const nid of c.edgeNeighbors) if (nid >= 0) keep[nid] = 1; }
  const cells = w.cells.filter((c) => keep[c.id]);
  if (!cells.some((c) => w.top(c))) return null;
  return { cells, top: (c) => w.top(c), isBuilt: (c, t) => w.isBuilt(c, t), river: w.river, version: w.version, src: w };
}

/** 径向 UV 图集的取材：岛心（离陆地形心最近的陆格）半径 R 内的真实体素拷进一个新 World —— 片子里那座小岛的尺度。 */
export function clipWindow(world, { radius = 2.6 } = {}) {
  const w = asWorld(world), land = landOf(w); if (!land.length) return null;
  let sx = 0, sz = 0; for (const c of land) { sx += c.cx; sz += c.cz; } sx /= land.length; sz /= land.length;
  let centre = land[0], best = Infinity;
  for (const c of land) { const d = Math.hypot(c.cx - sx, c.cz - sz); if (d < best - 1e-9) { best = d; centre = c; } }
  const sub = new World(w.grid), cells = [];
  for (const c of w.cells) if (w.solid[c.id] && Math.hypot(c.cx - centre.cx, c.cz - centre.cz) < radius) {
    sub.solid[c.id] = w.solid[c.id]; sub.rock[c.id] = w.rock[c.id]; sub.color[c.id] = w.color[c.id]; cells.push(c.id);
  }
  sub.palette = w.palette ?? null;
  return { centre, radius, cells, world: sub };
}

export const CAPS = [
  cap({ id: 'palette.contrast-field', line: 'palette', kind: '配色', name: '反差场逐轮长色（对比边拉开、同类边抹平）', layer3d: 'p5b-contrastfield', phase: 'motion',
    summary: '1482346496460828674「an iterative simulation on the triangles that starts random and then tries to make contrasted edges different, and non-contrasted edges similar」：'
      + '陆格 + 贴岸一圈水格按格心扇形三角化（worldContrastMesh），特征 = 水 / 河 / 地面 / 建筑 × 层；跨格边特征不同即对比边。'
      + '从随机 OKLab 开始，每帧推进几轮 relaxContrastColors（前 35% 带衰减噪声，与 solveContrastColors 同一时间表），岛面三角按当前色逐轮长出渐变，对比边描深色线；220 轮后停 3s 重来。不改体素。',
    sources: ['1482346496460828674', ...rea('src/contrast.js', 'src/contrasttex.js')], targets: '陆格顶面（含岸线水格一圈）', ideas: rea('contrasttexlab.html'),
    modules: ['src/core/contrast-field.js', 'src/core/oklab.js'],
    keywords: ['反差', '对比', '对比边', '渐变', '迭代', '配色', 'contrast', 'gradient', 'oklab'], params: {} },
  (w) => { const r = contrastRegion(w); return r ? [row('contrast', r.cells.filter((c) => r.top(c)).map((c) => c.id), r.cells[0].id, r.cells.length, `${r.cells.length} 格进反差场`)] : []; }),
  cap({ id: 'palette.color-volume-panel', line: 'palette', kind: '配色', name: '色容体面板（五特征 HSL 范围 × 逐轴格数）', layer3d: 'p5b-colorvolume', phase: 'motion',
    summary: '1710031224838771027 面板形制：Grass / Roof / Cliff / Beach / Flowers 每行一段 H/S/L 范围 + 逐轴格数（片里 H 5 / S 3 / L 3），每行下面一条 12 格离散色带。'
      + '与 build.palette-author（四角色标体积给屋顶取色）不同，这里是 color-volume.js 的 HSL 面板：真岛每个陆格按 classifyWorldFeature 分到五特征之一（u 高度 / v 落差 / w 抖动），'
      + '用 makeColorVolume + sampleColorVolume(steps=[5,3,3]) 取色贴在格顶；岛旁立一块面板，五行 colorVolumeStrip 色带。循环演示面板操作：格数档 → 连续档 → 拖 Grass 色相，岛色与色带一起变。不改体素。',
    sources: ['1710031224838771027', ...rea('src/colorvolume.js', 'src/colorgamut.js')], targets: '全部陆格顶面', ideas: rea('colorvolumelab.html'),
    modules: ['src/core/color-volume.js'],
    keywords: ['色容体', '颜色范围', '色带', '面板', 'HSL', '格数', 'color volume', 'palette', 'swatch'], params: {} },
  (w) => { const W = asWorld(w), r = landOf(W).map((c) => c.id); return r.length ? [row('colorvolume', r, r[0], r.length, `${r.length} 个陆格按五特征取色`)] : []; }),
  cap({ id: 'lines.patch-blend', line: 'lines', kind: '线条', name: '无缝 patch 混合（岸带手工 UV + 高度混合）', layer3d: 'p5b-patchblend', phase: 'motion',
    summary: '1781405550061687016「Some of the patches are projected (like the grass and the water) and some are manually UV-mapped (like the shoreline)」：'
      + 'buildPatchField 沿真岸线环栅格化有符号距离 + 弧长 u；makePatches 三块 patch（水、草世界投影；岸带 u=弧长 / v=到岸距离手工 UV，白点 + 两道浪线）；'
      + 'renderPatches 按 hard / alpha / height 三种合成轮换（height = 前两名按高度差 smoothstep），结果贴在岸带两侧（陆侧贴地面高度、水侧贴海面）。seamStats / edgeJump 量接缝。不改体素。',
    sources: ['1781405550061687016', ...rea('src/patchblend.js', 'engine/surface.js')], targets: '岸线两侧带', ideas: rea('groundpatcheslab.html'),
    modules: ['src/terrain/patch-blend.js', 'src/core/shore-loops.js', 'src/core/spatial.js'],
    keywords: ['patch', '混合', '岸带', 'UV', '接缝', '高度混合', 'shoreline', 'blend', 'seamless'], params: {} },
  (w) => { const W = asWorld(w), r = W.cells.filter((c) => W.isLand(c) && c.edgeNeighbors.some((n) => n < 0 || !W.isLand(W.cells[n]))).map((c) => c.id); return r.length ? [row('shore', r, r[0], r.length, `${r.length} 个岸格`)] : []; }),
  cap({ id: 'lines.uv-radial-atlas', line: 'lines', kind: '线条', name: '径向 UV 图集 + 三角反差纹理', layer3d: 'p5b-uvradial', phase: 'motion',
    summary: '1478114309263839244「radial (instead of directional) size-sorting … that big coherent chunk in the middle」+ 1482346496460828674 反差纹理：'
      + '岛心半径 2.6 的真实地形拷成一座小岛（片子同尺度），terrainmesh 出网格 → topMergeCharts（朝上面整片合并、崖柱脚印成洞）→ radialChartPack 径向排布；'
      + '岛上方一块 UV 页按名次逐片出现，三角色 = meshContrastGraph + contrastSimulation 逐轮推进的反差色；同一组色同时盖在这块地形上。整岛图集一次要数秒，所以只取岛心切片。不改体素。',
    sources: ['1478114309263839244', '1482346496460828674', ...rea('engine/spritepack.js', 'src/contrasttex.js')], targets: '岛心半径 2.6 的地形', ideas: rea('contrasttexlab.html'),
    modules: ['src/core/uv-radial-atlas.js', 'src/core/uv-charts.js', 'src/core/contrast-field.js', 'src/terrain/terrainmesh.js'],
    keywords: ['UV', '图集', '径向', '分片', '反差纹理', '棋盘格', 'uv atlas', 'chart', 'radial'], params: {} },
  (w) => { const r = clipWindow(w); return r ? [row('clip', r.cells, r.centre.id, r.cells.length, `岛心 ${r.centre.id} 周围 ${r.cells.length} 格`)] : []; }),
  cap({ id: 'atlas.tree-arm', line: 'atlas', kind: '图集', name: '矩形树装箱：手臂与 3D 树层展开', layer3d: 'p5b-atlastree', phase: 'motion',
    summary: '1765115069837221962「visualizing the recursive tree parsing as it adds new rects … the arm tends to have more fingers」+ 1764958522398146667 3D 树：'
      + '小镇每栋建筑要一块立面贴图槽（宽按占地、高按层数），岛上方一块 128² 图集板，placeBottomLeft 逐块底-左放入；当前查询的 trace 经 armFromTrace 画成青色直角手臂（手指伸进黄色候选框），'
      + 'treeLayers 把整棵树按深度一层层叠在板上方、白色树枝连父子；新放的槽连线到它的建筑。放完停 2s 重来。不改体素。',
    sources: ['1765115069837221962', '1764958522398146667', ...rea('src/rectpack.js')], targets: '每栋建筑', ideas: rea('src/rectpack.js'),
    modules: ['src/core/atlas-c09.js', 'src/core/atlas.js'],
    keywords: ['图集', '装箱', '矩形树', '手臂', '手指', '树', 'atlas', 'rect pack', 'binary tree'], params: {} },
  (w) => { const b = buildingGroups(w); return b.length ? [row('buildings', b.map((x) => x.anchor.id), b[0].anchor.id, b.length, `${b.length} 栋建筑各要一块槽`)] : []; }),
  cap({ id: 'atlas.rectbin-churn', line: 'atlas', kind: '图集', name: '槽位增删碎片化（RectBin churn）', layer3d: 'p5b-rectbin', phase: 'motion',
    summary: '1765041830461055127「Now supports removing rects too! The bin space gets quite fragmented after a while … Still packs tight though!」：'
      + 'RectBin（共享 Atlas 上的 REACode rectpack 外观）按建筑键持续增删——种子随机地拆一栋的槽或给下一栋放槽，板上画 treeNodes 的叶子（占用 = 建筑色，空叶描边），'
      + '岛上持槽的建筑顶面亮同色；板边一列柱 = 最近 40 步的空叶数（碎片度），另有 churn() 600 步离线曲线做统计。不改体素。',
    sources: ['1765041830461055127', '1764958522398146667', ...rea('src/rectpack.js')], targets: '每栋建筑', ideas: rea('src/rectpack.js'),
    modules: ['src/core/rectbin-c08.js', 'src/core/atlas.js'],
    keywords: ['图集', '删除', '碎片', '增删', '装箱', 'rect bin', 'fragmentation', 'remove'], params: {} },
  (w) => { const b = buildingGroups(w); return b.length ? [row('buildings', b.map((x) => x.anchor.id), b[0].anchor.id, b.length, `${b.length} 栋建筑轮流占 / 让槽`)] : []; }),
  cap({ id: 'atlas.allocator', line: 'atlas', kind: '图集', name: '增量图集分配器（首适配 / 拆除不挪 / 满了 grow）对照货架装箱', layer3d: 'p5b-atlasalloc', phase: 'motion',
    summary: '共享 core/atlas.js 的 Atlas（1765115069837221962 / 1765041830461055127）：建筑立面槽按 id 顺序 allocate（首适配 guillotine 叶），每 5 步 free 一栋早先的槽（其余存活槽不动），'
      + '放不下就 grow()（repack 到 2 倍边长，板子跟着变大）；旁边一块同尺寸板放 shelfPack 货架基线跑同一串尺寸，两边放进去的块数对照。report() 的空叶 / 最大空块占比做统计。不改体素。',
    sources: ['1765115069837221962', '1765041830461055127', ...rea('src/rectpack.js')], targets: '每栋建筑', ideas: rea('src/rectpack.js'),
    modules: ['src/core/atlas.js'],
    keywords: ['图集', '分配', '释放', '扩容', '货架', 'atlas', 'allocate', 'grow', 'shelf pack'], params: {} },
  (w) => { const b = buildingGroups(w); return b.length ? [row('buildings', b.map((x) => x.anchor.id), b[0].anchor.id, b.length, `${b.length} 栋建筑依次分配`)] : []; }),
  cap({ id: 'light.megatexture-gi', line: 'light', kind: '光照', name: 'Mega texture ↔ 光体积往返反弹（慢放）', layer3d: 'p5b-megagi', phase: 'motion',
    summary: '1580846877855338497「the slowed down bounce sequence … After about the 3rd bounce, further bounces are not noticeable」+ 1580845127207387137 SDF(UV)/六向光体积：'
      + 'bakeMegaTextureGI 在真岛上体素化（0.25 格）→ 每个暴露体素面 = 1 纹素的 mega texture → SDF 里 RG 指回图集 → 六向光体积射线 gather → 照亮图集，往返 3 跳并留快照。'
      + '显示：每个纹素是贴在对应体素面上的一小片，按 reset → 直射 → 第 1/2/3 跳 循环慢放；岛上方同时挂 mega texture 图集本身（同一组纹素）。按世界版本缓存，同一世界再刷新不重烘。不改体素。',
    sources: ['1580846877855338497', '1580845127207387137', '1481661852887265288', ...rea('engine/lightvol.js', 'src/megatex.js', 'src/lighting.js')], targets: '全岛暴露体素面', ideas: rea('megatexlab.html'),
    modules: ['src/light/megatexture-gi.js', 'src/core/voxel-distance.js', 'src/core/spatial.js'],
    keywords: ['全局光照', '反弹', 'mega texture', '光体积', 'SDF', '间接光', 'gi', 'bounce', 'light volume'], params: {} },
  (w) => { const W = asWorld(w), r = landOf(W).map((c) => c.id); return r.length ? [row('island', r, r[0], r.length, `${r.length} 个陆格体素化烘焙`)] : []; }),
  cap({ id: 'light.surface-bounce', line: 'light', kind: '光照', name: '表面反弹光（2.5D 形因子 gather）', layer3d: 'p5b-surfacebounce', phase: 'motion',
    summary: '1580835075629133825「my first decent attempt to actually have the light *bounce*」：surfaceFieldFromWorld 把真岛采成 0.3 间距的高度场（反照率 = 草 / 岩 / 建筑色），'
      + 'directLight 算直射 + 天光，bounce 做 1 跳、2 跳表面形因子 gather（顶面片 + 崖面片 split 模型）。岛面上铺一层采样片，按 直射 → +1 跳 → +2 跳 循环，'
      + '同时把 gather 进来的反弹量用暖色热度标出（谷底、墙脚最亮）。按世界版本缓存。不改体素。',
    sources: ['1580835075629133825', ...rea('src/bouncegi.js')], targets: '全岛顶面', ideas: rea('bouncelab.html'),
    modules: ['src/light/surface-bounce.js', 'src/core/spatial.js'],
    keywords: ['反弹光', '全局光照', '形因子', '间接光', '谷底', 'bounce', 'gi', 'form factor'], params: {} },
  (w) => { const W = asWorld(w), r = landOf(W).map((c) => c.id); return r.length ? [row('island', r, r[0], r.length, `${r.length} 个陆格进表面场`)] : []; }),
  cap({ id: 'ui.ornament-panel', line: 'ui-decoration', kind: '界面', name: '纹饰立牌（镜像 UV 纹饰 / 波动距离场纹饰）', layer3d: 'p5b-ornament', phase: 'motion',
    summary: '1104771432440049664 / 1061221291137605633 镜像 UV 纹饰（一张 GPU 距离场、abs(UV) 四向折叠、边 / 心两档截断）+ 1105131621391495176「Squiggly distance fields, now with animation!」：'
      + '直接用 ui/ornament.js 的 createOrnament / createSquiggleOrnament（ShaderMaterial + 烘焙场 DataTexture），在最高的几栋建筑屋顶上方立牌，两种纹饰交替；'
      + '每块 reveal 依次从 0 长到 1，波动纹饰的 phase 持续推进、高光 sweep 扫过。与 fx.ornament（只写方案、只用 mirror-uv / ornament-field）不同，这里真跑 GPU 纹饰材质。不改体素。',
    sources: ['1105131621391495176', '1104771432440049664', '1061221291137605633', ...rea('engine/ornament.js', 'src/squigglefield.js', 'src/dfgrow.js', 'src/mirrordecor.js')], targets: '最高的几栋建筑屋顶上方',
    ideas: rea('engine/ornament.js'), modules: ['src/ui/ornament.js', 'src/core/ornament-field.js', 'src/core/mirror-uv.js'],
    keywords: ['纹饰', '装饰', '边框', '镜像', '距离场', '立牌', 'ornament', 'squiggle', 'mirror', 'decoration'], params: {} },
  (w) => { const b = buildingGroups(w); return b.length ? [row('roofs', b.map((x) => x.anchor.id), b[0].anchor.id, b.length, `${b.length} 栋建筑可立纹饰牌`)] : []; }),
];
