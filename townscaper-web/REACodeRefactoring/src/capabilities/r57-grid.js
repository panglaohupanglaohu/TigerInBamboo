/**
 * r57-grid.js — 第 57 批（REACode 新增模块重构）能力登记：grid 组。
 * 导出 CAPS：[{ meta, match, run? }]，口径见 README.md；纯数据，不 import three。
 * 8 个都是显示层（kind2:'layer'，只读 World，不改体素）；three 实现见 r57-grid-layers.js。
 */
import { top, topIsBuilt, hasBuilt } from './ops.js';

const built = (w) => w.grid.cells.filter((c) => hasBuilt(w, c.id));
const land = (w) => w.grid.cells.filter((c) => top(w, c.id) > 0);
const row = (id, cells, reason, score = cells.length) => (cells.length ? [{ id, cells: cells.map((c) => c.id), focus: cells[0].id, score, reason }] : []);

export const CAPS = [
  {
    meta: { id: 'build.mesh-merge', layer: 'building', kind: '建筑', name: '自写网格合并（批处理）', kind2: 'layer', layer3d: 'meshmerge',
      summary: '「I wrote a mesh merger to do my own batching... tripling the rendering speed」：把建筑体素按一格一层一个小网格拆开，再按位置 / 法线 / UV 三元组焊成一张，draw call 从 N 降到 1，白色线框显示焊接后的三角形。三角顺序照抄输入，合并前后零像素差。不改体素。',
      sources: ['1401145625572425728', '1430224300003545091'], targets: '所有建筑体素',
      ideas: ['townscaper-web/REACode/src/meshmerge.js', 'townscaper-web/REACode/meshmergelab.html'],
      modules: ['src/core/meshmerge.js', 'src/tools/merge-bench-c06.js', 'src/core/meshwriter.js', 'src/tools/objexport.js'],
      keywords: ['合并', '网格合并', '批处理', 'draw call', '焊接', '性能', 'merge', 'batching'], params: {} },
    match(w) { const r = built(w); return row('meshmerge:all', r, `${r.length} 格有建筑体素，可合并成一张网格`); },
  },
  {
    meta: { id: 'build.module-census', layer: 'building', kind: '建筑', name: '模块情况普查（D4 掩码类）', kind2: 'layer', layer3d: 'modulecensus',
      summary: '「378 modules to cover all possible cases」：每个建筑体素按同层 4 邻掩码归到 D4 等价类（8 邻 256 种 → 51 类），独格 / 尽头 / 拐角 / 直通 / T 字 / 四通分色标在顶上，统计这座城用了几类、最稀有哪类。不改体素。',
      sources: ['1189109278361165825', '1279107097108635649'], targets: '所有建筑体素',
      ideas: ['townscaper-web/REACode/src/modulecensus.js', 'townscaper-web/REACode/modulecensuslab.html'],
      modules: ['src/build/module-census.js', 'src/build/module-catalog-r56.js'],
      keywords: ['模块', '普查', '情况', '掩码', '对称', '378', '545', 'census', 'module'], params: {} },
    match(w) { const r = built(w); return row('modulecensus:all', r, `${r.length} 格建筑，可按邻居掩码类普查`); },
  },
  {
    meta: { id: 'world.occupancy-mask', layer: 'world', kind: '世界', name: '占据位集与可放位（两级粗格）', kind2: 'layer', layer3d: 'occmask',
      summary: '794993371261665280 录屏：白色细线框大盒 = 被占的粗格（每 2×2×2 叶子一格，先问大格再问小格），黄色小方片 = 紧贴占用之上的可放空位。占据表是 Uint32 位集，不用 Set<string>。不改体素。',
      sources: ['794993371261665280'], targets: '整座岛的实心体素',
      ideas: ['townscaper-web/REACode/src/occmask.js', 'townscaper-web/REACode/occmasklab.html'],
      modules: ['src/core/occmask.js', 'src/world/voxel-ghost.js', 'src/build/wfc-bitset.js'],
      keywords: ['占据', '位集', '可放', '合法', '粗格', '调试', 'occupancy', 'bitset'], params: {} },
    match(w) { const r = land(w); return row('occmask:all', r, `${r.length} 格有实心体素，可显示占据粗格与可放位`); },
  },
  {
    meta: { id: 'terrain.quad-surface-nets', layer: 'terrain', kind: '地形', name: '四边形格 surface nets 重建', kind2: 'layer', layer3d: 'quadmc',
      summary: '「marching cubes over a squircle grid」：在体素场上跑 surface nets（一格一顶点在格心、按变号棱出四边形），红色平面着色量化 4 档，叠在岛上看"跟着格子的多边形"而不是台阶。第 58 批起三维层走格角对偶网：三角格（3 价格角）出三角面、鞍点按 3D 连通拆分，输出封闭流形、绕向一致。不改体素。',
      sources: ['1163836000688365571'], targets: '整座岛的实心体素',
      ideas: ['townscaper-web/REACode/src/quadmc.js', 'townscaper-web/REACode/quadmclab.html'],
      modules: ['src/core/quadmc.js', 'src/core/marching-cubes.js'],
      keywords: ['marching cubes', '等值面', '重建', '表面', 'surface nets', '不规则网格', 'mc'], params: {} },
    match(w) { const r = land(w); return row('quadmc:all', r, `${r.length} 格实心，可做 surface nets 表面`); },
  },
  {
    meta: { id: 'world.cube-sphere', layer: 'world', kind: '世界', name: '岛贴到立方球（cube-sphere）', kind2: 'layer', layer3d: 'quadsphere',
      summary: '「I\'ve gone and put this on a sphere」：6 面 × 12² 的 tan 变形立方球（边长比 1.41、面积比 1.32），把共享岛按等距方位投影贴到北半球，高度 = 层数映到 +20% R，海 / 湖用球面切片。悬在岛旁的小行星预览。不改体素。',
      sources: ['1768627849529893109'], targets: '整座岛',
      ideas: ['townscaper-web/REACode/src/quadsphere.js', 'townscaper-web/REACode/quadspherelab.html'],
      modules: ['src/sphere/quadsphere.js', 'src/sphere/planet-relax-c08.js', 'src/sphere/planet-smooth-c08.js'],
      keywords: ['球', '星球', '立方球', '行星', 'sphere', 'planet', 'cube-sphere'], params: {} },
    match(w) { const r = land(w); return row('quadsphere:all', r, `${r.length} 格陆地，可贴到立方球上预览`); },
  },
  {
    meta: { id: 'build.texture-slots', layer: 'building', kind: '建筑', name: '图集槽位换贴图（moddable）', kind2: 'layer', layer3d: 'textureslots',
      summary: '「you can change the in-game textures now」：一张 256² 图集 6 个 32px 槽（石 / 灰泥 / 屋瓦 / 玻璃 / 木 / 草），按槽位给体素面取 UV；换图集只换像素，几何只建一次（geometryBuilds 恒为 1），mod 版只改墙槽。不改体素。',
      sources: ['1430227487376781317'], targets: '所有实心体素的外露面',
      // P4 嫁接：图集矩形装箱（atlas.js）三条 + town-skin 贴图跳格 / 近景两条，重构落点都是本能力 modules 里的 atlas.js / town-skin.js
      learn: ['1765115069837221962', '1765041830461055127', '1764958522398146667', '1241096929490149376', '978211952504852480'],
      learnBasis: { '1765115069837221962': 'where=src/core/atlas.js 图集装箱', '1765041830461055127': 'where=src/core/atlas.js 图集装箱', '1764958522398146667': 'where=src/core/atlas.js 图集装箱', '1241096929490149376': 'where=src/core/town-skin.js 贴图跳格', '978211952504852480': 'where=src/core/town-skin.js 近景贴图（较弱：只对上皮肤模块）' },
      ideas: ['townscaper-web/REACode/src/textureslots.js', 'townscaper-web/REACode/textureslotlab.html'],
      modules: ['src/core/texture-slots.js', 'src/core/atlas.js', 'src/core/town-skin.js'],
      keywords: ['贴图', '图集', '换皮', '模组', '纹理', 'texture', 'atlas', 'mod'], params: {} },
    match(w) { const r = land(w); return row('textureslots:all', r, `${r.length} 格实心，可按槽位贴图集`); },
  },
  {
    meta: { id: 'effects.vox-debug', layer: 'effects', kind: '调试', name: '体素调试线框（暗格 + 亮面）', kind2: 'layer', layer3d: 'voxdebug',
      summary: '1151152046055272449「Having a look around」：两层线——每格最外一层空格壳用 alpha 0.19 暗线（由 +32 级 / 底 88 反推），实心暴露面用 #f2f2f2 亮线；两层各按棱去重，避免叠画成白球。不改体素。',
      sources: ['1151152046055272449'], targets: '整座岛',
      ideas: ['townscaper-web/REACode/src/voxdebug.js', 'townscaper-web/REACode/engine/voxdebug.html'],
      modules: ['src/render/voxdebug.js'],
      keywords: ['调试', '线框', '体素', '暗格', 'debug', 'wireframe', 'voxel'], params: {} },
    match(w) { const r = land(w); return row('voxdebug:all', r, `${r.length} 格实心，可叠调试线框`); },
  },
  {
    meta: { id: 'build.palette-author', layer: 'building', kind: '建筑', name: '调色板体积（四角色标 + 抖动色带）', kind2: 'layer', layer3d: 'paletteauthor',
      summary: '「define the whole color possibility space for each feature」：四角色标双线性 + 三角面每顶点标量抖动（幅度 = 3σ 片中残差）组成颜色体积；建筑顶按位置（横向）与高度（越高越"人造"）从体积取色，叠一层色片。不改体素。',
      sources: ['1712088611934371876', '1710031224838771027', '1714613599035863191'], targets: '建筑顶层',
      ideas: ['townscaper-web/REACode/src/paletteauthor.js', 'townscaper-web/REACode/paletteauthorlab.html'],
      modules: ['src/core/palette-author.js', 'src/core/color-volume.js', 'src/core/palette-graph.js', 'src/core/okhsl.js'],
      keywords: ['调色板', '颜色', '体积', '配色', '色带', 'palette', 'color'], params: {} },
    match(w) { const r = w.grid.cells.filter((c) => topIsBuilt(w, c.id)); return row('paletteauthor:all', r, `${r.length} 格建筑顶，可从颜色体积取色`); },
  },
];
