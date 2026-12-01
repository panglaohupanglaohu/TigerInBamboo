/**
 * r61.js — 第 61 批能力登记：REACode 234fee3ab（第 44–51 轮学习）新增 22 个模块 + rooftileband/roofband3d 的管线入口。
 * 导出 CAPS：[{ meta, match }]，口径见 README.md；纯数据 + 选址纯函数，不 import three（三维实现见 r61-layers.js）。
 *
 * 默认已在共享渲染路径（不需要能力开关，登记是为了扫描 / Router / 学习工坊能找到）：
 *   build.roof-tile-bands      坡顶瓦带 + 墨线（build/roof-band.js → buildings.buildRoofs，?roofband=0 关）
 *   terrain.plaza-block-tone   铺地按整块同色 + 块缝（terrain/plaza-patch.js → buildings 铺装路径，world.plazaBlock=false 关）
 *   water.shore-contact-shade  贴岸暗色接触带（water/shore.js contact 档，?shoreContact=0 退回淡青 halo）
 *   combat.blood-decal         三层血迹贴图（badnorth/blood-decal.js + melee-blood.js → battle.js，?bloodTex=1 开；原作仅 combatlab 用）
 * 显示层（layer3d，r61-layers.js）：butterflyflock / towercrown / terraceslabs / fieldstripes / groundpatches / lighthousetower
 * 画布 / 编辑器能力（lab 页 + 纯函数，测试 tests/r61-new-modules.mjs）：其余各条。
 */
import { top, topIsBuilt } from './ops.js';

const cellsOf = (w) => w.grid.cells;
const T = (w, id) => (id >= 0 ? top(w, id) : 0);
const row = (id, cells, reason, score = cells.length) => ({ id, cells, focus: cells[0] ?? 0, score, reason });
const isShore = (w, c) => T(w, c.id) > 0 && c.edgeNeighbors.some((n) => T(w, n) === 0);

/** 塔冠落点：建筑格、top ≥ minTop、且高于所有邻格（局部最高柱 = 塔）。 */
export function towerTops(w, minTop = 4) {
  return cellsOf(w).filter((c) => {
    const h = T(w, c.id);
    return h >= minTop && topIsBuilt(w, c.id) && c.edgeNeighbors.every((n) => T(w, n) < h);
  }).map((c) => c.id);
}

/** 台地挡土墙脚的深色散石板：未建陆地格里，至少一个邻格低 ≥1 级（墙脚在它下面那格；石板铺在上面台面靠边处）。 */
export function terraceEdges(w) {
  return cellsOf(w).filter((c) => {
    const h = T(w, c.id);
    return h >= 2 && !topIsBuilt(w, c.id) && c.edgeNeighbors.some((n) => n >= 0 && T(w, n) > 0 && T(w, n) < h);
  }).map((c) => c.id);
}

/** 田地人字纹：未建、非岸、四邻同高且都未建的平地格（田块内部）。 */
export function fieldCells(w) {
  return cellsOf(w).filter((c) => {
    const h = T(w, c.id);
    return h > 0 && !topIsBuilt(w, c.id) && !isShore(w, c) && c.edgeNeighbors.every((n) => n >= 0 && T(w, n) === h && !topIsBuilt(w, n))
      && !c.edgeNeighbors.some((n) => cellsOf(w)[n].edgeNeighbors.some((m) => m >= 0 && topIsBuilt(w, m)));
  }).map((c) => c.id);
}

/** 色斑地面：紧挨建筑的未建平地格（院子 / 街边空地，1671840905957978113「零厚度薄片」）。 */
export function yardCells(w) {
  return cellsOf(w).filter((c) => {
    const h = T(w, c.id);
    return h > 0 && !topIsBuilt(w, c.id) && c.edgeNeighbors.some((n) => n >= 0 && topIsBuilt(w, n));
  }).map((c) => c.id);
}

/**
 * 灯塔选址（REACode STUDY-INDEX 第 51 轮 / 1371191380773629956「塔立在岛的最外缘，塔基那一列紧贴水线」）：
 * 岸线格（邻格里有水）∧ top ≥ minTop 里 top 最大者；同分取离陆地质心最远（最外缘）。没有候选返回 -1。
 */
export function lighthouseSite(w, minTop = 3) {
  const land = cellsOf(w).filter((c) => T(w, c.id) > 0);
  if (!land.length) return -1;
  let mx = 0, mz = 0;
  for (const c of land) { mx += c.cx; mz += c.cz; }
  mx /= land.length; mz /= land.length;
  let best = -1, bh = -1, bd = -1;
  for (const c of land) {
    const h = T(w, c.id);
    if (h < minTop || !isShore(w, c)) continue;
    const d = Math.hypot(c.cx - mx, c.cz - mz);
    if (h > bh || (h === bh && d > bd)) { best = c.id; bh = h; bd = d; }
  }
  return best;
}

const builtCells = (w) => cellsOf(w).filter((c) => topIsBuilt(w, c.id)).map((c) => c.id);
const landCells = (w) => cellsOf(w).filter((c) => T(w, c.id) > 0).map((c) => c.id);
const shoreCells = (w) => cellsOf(w).filter((c) => isShore(w, c)).map((c) => c.id);
const cliffCells = (w, drop = 2) => cellsOf(w).filter((c) => { const h = T(w, c.id); return h > 0 && c.edgeNeighbors.some((n) => h - T(w, n) >= drop); }).map((c) => c.id);
const cap = (meta, match) => ({ meta: { kind: '世界', layer: 'world', ...meta }, match });
const ideas = (...f) => f.map((x) => `townscaper-web/REACode/${x}`);

export const CAPS = [
  cap({ id: 'build.roof-tile-bands', layer: 'building', kind: '建筑', name: '坡顶瓦带 + 墨线（默认开）', kind2: 'layer',
    summary: '1210969316071477248 红顶瓦带：坡面按距檐口 d/cap 切成横带（带宽 12px / 墨线 3.64% 画幅），带间 ink 墨线、带内平涂中点色；接在 buildings.buildRoofs 坡顶三角（emitBandedTri），默认开，?roofband=0 / world.roofBands=false 关。',
    sources: ['1210969316071477248'], targets: '坡顶建筑', ideas: ideas('src/rooftileband.js', 'src/roofband3d.js'), modules: ['src/build/roof-band.js', 'src/build/buildings.js'],
    keywords: ['瓦片', '瓦带', '屋顶', '墨线', 'roof tiles', 'roof band'], params: {} },
  (w) => { const c = builtCells(w); return c.length ? [row('roofband:built', c, `${c.length} 格建筑坡顶走瓦带三角`)] : []; }),
  cap({ id: 'terrain.plaza-block-tone', layer: 'terrain', kind: '地形', name: '铺地按块同色 + 块缝（默认开）', kind2: 'layer',
    summary: '1671840905957978113「地面整块一色、块间一道缝」：铺装格按 3×3 块取色（blockTone）+ 块缝压暗（plazaShade），代替逐格掷硬币的雪花感；接在 buildings 铺装路径，默认开。',
    sources: ['1671840905957978113'], targets: '码头 / 广场铺装', ideas: ideas('src/plazapatch.js'), modules: ['src/terrain/plaza-patch.js', 'src/build/buildings.js'],
    keywords: ['铺地', '广场', '铺装', '石板', 'plaza', 'paving'], params: {} },
  (w) => { const c = cellsOf(w).filter((x) => T(w, x.id) === 1 && !topIsBuilt(w, x.id)).map((x) => x.id); return c.length ? [row('plaza:quay', c, `${c.length} 格一级平地按块铺色`)] : []; }),
  cap({ id: 'water.shore-contact-shade', layer: 'water', kind: '水', name: '贴岸暗色接触带（默认开）', kind2: 'layer',
    summary: '1991099314714902634 f008：白线 2px → 紧贴 1px 暗边 L0.21 → 水 L0.233，靠岸水比外海暗 19%；REACode 第 51 轮把淡青 halo（0.42×1.35d）改成压暗接触带（水色×0.45、−0.20、0.45d）。R water/shore.js contact 档默认开，?shoreContact=0 退回。',
    sources: ['1991099314714902634'], targets: '岸线', ideas: ideas('src/shore.js'), modules: ['src/water/shore.js', 'src/world/view.js'],
    keywords: ['岸线', '接触影', '暗边', '水边', 'shore', 'contact shade'], params: {} },
  (w) => { const c = shoreCells(w); return c.length ? [row('shore:contact', c, `${c.length} 格岸线下压暗接触带`)] : []; }),
  cap({ id: 'combat.blood-decal', layer: 'effects', kind: '战斗', name: '三层血迹贴花（默认开）', kind2: 'layer',
    summary: '1022573208590057472：近战血是一次性静态贴花，核心团→外沿碎团→卫星点、沿喷溅方向拉长 1.6×；meleeblood 量结构、blooddecal 烘贴图（16 档方向缓存），?bloodTex=1 时 battle.js 血迹实例改贴图平面（原作主战斗仍是圆片，仅 combatlab 用贴图），默认圆片不变。',
    sources: ['1022573208590057472'], targets: '战斗落血处', ideas: ideas('src/meleeblood.js', 'src/blooddecal.js', 'combatlab.html'), modules: ['src/badnorth/melee-blood.js', 'src/badnorth/blood-decal.js', 'src/badnorth/battle.js'],
    keywords: ['血', '血迹', '贴花', '近战', 'blood', 'decal', 'melee'], params: {} },
  (w) => { const c = landCells(w); return c.length ? [row('blood:land', c, `${c.length} 格陆地可落血迹贴花`)] : []; }),
  cap({ id: 'combat.hit-flash', layer: 'effects', kind: '战斗', name: '整队受击闪红 + 命中白尘团', kind2: 'layer',
    summary: '1092709665199345664 k-pow：整队一起闪红（flashAmount 0.05s 满→指数衰减）+ 870558914345041921 两团错开的白尘（dustDiameter）；hit-fx.js 纯函数 + engine/hitfxlab 对应 hit-fx.html。第 62 批接入主战斗：battle-hitfx.js 在 battle.js 掉血时整队闪红 + 命中点两团白尘（默认开，?hitFx=0 关）。',
    sources: ['1092709665199345664', '870558914345041921'], targets: '受击小队', ideas: ideas('src/hitfx.js', 'engine/hitfxlab.html'), modules: ['src/badnorth/hit-fx.js', 'src/badnorth/battle-hitfx.js'],
    keywords: ['受击', '闪红', '尘', '命中', 'hit flash', 'dust'], params: {} },
  (w) => { const c = landCells(w); return c.length ? [row('hitfx:land', c, `${c.length} 格陆地可站队受击`)] : []; }),
  cap({ id: 'life.butterfly-flock', layer: 'world', kind: '世界', name: '蝴蝶群（贴屋顶悬停、无 boids）', kind2: 'layer', layer3d: 'butterflyflock',
    summary: '1270725616430530566 / 1273520600221433857「loosely orbit a potential landing spot … without boiding」：落点 = 有房格心，悬停高度取 3×3 邻域最高顶 +0.35；REACode scene.js 版（View 里 ?butterflyFlock=1 / setDebug(\'butterflyflock\')）。',
    sources: ['1270725616430530566', '1273520600221433857'], targets: '屋顶上空', ideas: ideas('src/butterflyflock.js', 'src/butterflyorbit.js', 'src/scene.js'), modules: ['src/life/butterfly-flock.js', 'src/life/butterfly-orbit.js'],
    keywords: ['蝴蝶', '飞虫', 'butterfly', 'flock'], params: { count: 14 } },
  (w) => { const c = landCells(w); return c.length ? [row('bfly:land', c, `${c.length} 格陆地上空可绕飞`)] : []; }),
  cap({ id: 'build.tower-crown', layer: 'building', kind: '建筑', name: '塔冠（外挑→收→再挑 + 垛口）', kind2: 'layer', layer3d: 'towercrown',
    summary: '1174406613031170049 灰模塔冠：塔身顶外挑 0.20W → 挑檐块 0.45W → 收进 → 小顶 0.20W → 顶面一圈垛口（间距 12/85W），不是直锥；落点 = 局部最高的建筑柱（top≥4 且高于全部邻格）。',
    sources: ['1174406613031170049'], targets: '塔楼顶', ideas: ideas('src/towercrown.js', 'towercrownlab.html'), modules: ['src/build/tower-crown.js'],
    keywords: ['塔冠', '垛口', '塔楼', '挑檐', 'tower crown', 'merlon'], params: { minTop: 4 } },
  (w, ctx, p = {}) => { const c = towerTops(w, p.minTop ?? 4); return c.length ? [row('crown:towers', c, `${c.length} 根局部最高建筑柱可加塔冠`)] : []; }),
  cap({ id: 'terrain.terrace-slabs', layer: 'terrain', kind: '台地', name: '台地挡土墙 + 深色散石板', kind2: 'layer', layer3d: 'terraceslabs',
    summary: '1489193847422865410：石板（L79）比挡土墙（L125）还暗——贴地深色平片（长宽比 3.5、偏航 ±35°），不是灰白石料；落点 = 比邻格高 ≥1 级的未建台面靠边处。',
    sources: ['1489193847422865410'], targets: '台地边', ideas: ideas('src/terracewall.js', 'terracewalllab.html'), modules: ['src/build/terrace-wall.js'],
    keywords: ['挡土墙', '石板', '台地', 'terrace wall', 'slab'], params: {} },
  (w) => { const c = terraceEdges(w); return c.length ? [row('slabs:terrace', c, `${c.length} 格台面靠边可撒深色石板`)] : []; }),
  cap({ id: 'terrain.field-stripes', layer: 'terrain', kind: '贴图', name: '田地人字纹', kind2: 'layer', layer3d: 'fieldstripes',
    summary: '1798310423554658732 手绘地图：田块内部画人字形深色短笔（w9 / l27 / 行距 23 / 腿偏 19.1px），只在田块内部（四邻同高未建、不贴建筑）开。',
    sources: ['1798310423554658732'], targets: '田地', ideas: ideas('src/fieldstripes.js', 'fieldstripeslab.html'), modules: ['src/terrain/field-stripes.js'],
    keywords: ['田地', '人字纹', '耕地', '条纹', 'field', 'stripes'], params: {} },
  (w) => { const c = fieldCells(w); return c.length ? [row('field:interior', c, `${c.length} 格田块内部可画人字纹`)] : []; }),
  cap({ id: 'terrain.ground-patches', layer: 'terrain', kind: '贴花', name: '色斑地面 + 细缝', kind2: 'layer', layer3d: 'groundpatches',
    summary: '1671840905957978113：地面是 Voronoi 色斑薄片 + 细缝（零厚度，不是悬垂），落在挨着建筑的未建平地（院子 / 街边）。',
    sources: ['1671840905957978113'], targets: '院子 / 街边空地', ideas: ideas('src/groundpatches.js', 'groundpatcheslab.html'), modules: ['src/terrain/ground-patches.js'],
    keywords: ['色斑', '地面', '院子', '薄片', 'ground patches'], params: {} },
  (w) => { const c = yardCells(w); return c.length ? [row('patch:yard', c, `${c.length} 格院子 / 街边可铺色斑`)] : []; }),
  cap({ id: 'build.lighthouse-site', layer: 'building', kind: '建筑', name: '灯塔选址 + 四节塔身', kind2: 'layer', layer3d: 'lighthousetower',
    summary: '1371191380773629956：塔立在岛最外缘、塔基紧贴水线、高出邻列；选址 = 岸线格 ∧ top≥3 里 top 最大、同分取离质心最远（STUDY-INDEX 第 51 轮 landmark 规则）。塔身 h/w 8.86、4 节红白、灯室 1.57×、橙锥顶（lighthouse.js 量测）。',
    sources: ['1371191380773629956'], targets: '岛最外缘高岸列', ideas: ideas('src/lighthouse.js', 'STUDY-INDEX.md'), modules: ['src/build/lighthouse-tower.js', 'src/capabilities/r61.js'],
    keywords: ['灯塔', '地标', '选址', 'lighthouse', 'landmark'], params: { minTop: 3 } },
  (w, ctx, p = {}) => { const s = lighthouseSite(w, p.minTop ?? 3); return s >= 0 ? [row('lighthouse:site', [s], `最外缘高岸列（top ${T(w, s)}）可立灯塔`)] : []; }),
  cap({ id: 'build.church-porch', layer: 'building', kind: '建筑', name: '教堂门廊进深（尖拱龛 + 扇窗）', kind2: 'layer',
    summary: '1275089608758484992 / 1205422438437273601：门廊是有进深的尖拱龛（recess、石缝 course、拱心扇窗、龛内 soffit 压暗），church-porch.js 量测 + church-porch.html。第 62 批接入 buildings：教堂龛 drawNiche 按量测出 3 级台阶、2 柱栏杆 + 扶手、后墙错缝石缝、门宽 0.469×龛宽、龛内左亮右暗（world.churchPorch，churchDoors 开时默认开）。',
    sources: ['1275089608758484992', '1205422438437273601'], targets: '高建筑正面', ideas: ideas('src/churchporch.js', 'churchporchlab.html'), modules: ['src/build/church-porch.js', 'src/build/church-niche-r56.js'],
    keywords: ['教堂', '门廊', '尖拱', '扇窗', 'church', 'porch'], params: {} },
  (w) => { const c = builtCells(w).filter((id) => T(w, id) >= 3); return c.length ? [row('porch:tall', c, `${c.length} 栋 ≥3 层建筑可开门廊`)] : []; }),
  cap({ id: 'terrain.cliff-rock', layer: 'terrain', kind: '地形', name: 'Bad North 白崖台地分层', kind2: 'layer',
    summary: '1239901715266244609：白崖按台地逐层收进（buildTerraces 半径/高度阶梯 + 层间暗缝），cliff-rock.js + cliff-rock.html。第 62 批接入共享地形：Bad North 主题 chalk（白崖，颜色取 CLIFF 实测；环境面板可选，存档主题字段扩到 4 位、旧存档逐位不变）。',
    sources: ['1239901715266244609'], targets: '崖边', ideas: ideas('src/cliffrock.js', 'cliffrocklab.html'), modules: ['src/terrain/cliff-rock.js', 'src/badnorth/theme.js', 'src/world/save.js'],
    keywords: ['白崖', '崖', '台地', 'cliff', 'rock'], params: {} },
  (w) => { const c = cliffCells(w); return c.length ? [row('cliff:drop', c, `${c.length} 格落差 ≥2 的崖边`)] : []; }),
  cap({ id: 'terrain.cliff-tex-shade', layer: 'terrain', kind: '贴图', name: '低模崖靠纹理 + 小影子读体积', kind2: 'layer',
    summary: '1708815475801505819 / 1707490932017279035：低模崖面靠竖条纹理 + 顶缘下小块投影读体积（makeCliff/cliffStats），cliff-tex-shade.js。',
    sources: ['1708815475801505819', '1707490932017279035'], targets: '崖面', ideas: ideas('src/clifftexshade.js'), modules: ['src/terrain/cliff-tex-shade.js'],
    keywords: ['崖面', '纹理', '影子', 'cliff texture'], params: {} },
  (w) => { const c = cliffCells(w); return c.length ? [row('clifftex:drop', c, `${c.length} 格崖面`)] : []; }),
  cap({ id: 'water.shore-foam', layer: 'water', kind: '水', name: '岸浪两层（白沫 + 投影）', kind2: 'layer',
    summary: '1991099314714902634 2025 新岸浪：拆成贴岸白沫带 + 向海一侧的投影两层（buildFoam rim/blobs/band/shadowPx），shore-foam.js + shore-foam.html。',
    sources: ['1991099314714902634'], targets: '岸线', ideas: ideas('src/shorefoam.js', 'shorefoamlab.html'), modules: ['src/terrain/shore-foam.js'],
    keywords: ['岸浪', '白沫', '泡沫', 'shore foam'], params: {} },
  (w) => { const c = shoreCells(w); return c.length ? [row('foam:shore', c, `${c.length} 格岸线`)] : []; }),
  cap({ id: 'build.pipe-frame', layer: 'building', kind: '结构', name: '攀爬架比例', kind2: 'layer',
    summary: '1995813566344011807：攀爬架立柱/横档/梁/挂钩/斜撑比例（buildFrame），pipe-frame.js + pipe-frame.html。',
    sources: ['1995813566344011807'], targets: '空地', ideas: ideas('src/pipeframe.js', 'pipeframelab.html'), modules: ['src/build/pipe-frame.js'],
    keywords: ['攀爬架', '管架', '脚手架', 'pipe frame', 'scaffold'], params: {} },
  (w) => { const c = yardCells(w); return c.length ? [row('frame:yard', c, `${c.length} 格空地可放攀爬架`)] : []; }),
  cap({ id: 'build.multitile-ao', layer: 'building', kind: '建筑', name: '多格 tile + 顶点体素 AO', kind2: 'layer',
    summary: '793545297376972801 multi tiles：一个模块占多格（wall3 = 3×1×2），挖一格看连通分片、删一格整块级联；顶点 AO 四档（multitile-ao.js verify）。',
    sources: ['793545297376972801'], targets: '建筑', ideas: ideas('src/multitile.js', 'engine/multitilelab.html'), modules: ['src/build/multitile-ao.js'],
    keywords: ['多格', 'multi tile', 'AO', '体素'], params: {} },
  (w) => { const c = builtCells(w); return c.length ? [row('multitile:built', c, `${c.length} 格建筑`)] : []; }),
  cap({ id: 'ui.palette15', layer: 'world', kind: '界面', name: 'web demo 15 色表', kind2: 'layer',
    summary: '1466059785703460870 / 1237293295887319040：15 色（暖 5 / 绿 4 / 冷 3 / 中性 3）色条 + 最近色映射（nearest），palette15.js + palette15.html。',
    sources: ['1466059785703460870', '1237293295887319040'], targets: '建筑配色', ideas: ideas('src/palette15.js', 'palette15lab.html'), modules: ['src/core/palette15.js'],
    keywords: ['调色板', '15 色', '配色', 'palette'], params: {} },
  (w) => { const c = builtCells(w); return c.length ? [row('pal:built', c, `${c.length} 格建筑可取 15 色`)] : []; }),
  cap({ id: 'ui.lang-switch', layer: 'world', kind: '界面', name: '语言选择器（定宽药丸 + 缺词回退）', kind2: 'layer',
    summary: '1277554535297236994：8 种语言循环切换（cycle），药丸定宽、长词缩字（fitText）、缺词回退英文，lang-switch.js + lang-switch.html。',
    sources: ['1277554535297236994'], targets: '界面', ideas: ideas('src/langswitch.js', 'engine/langswitchlab.html'), modules: ['src/ui/lang-switch.js'],
    keywords: ['语言', '多语言', '本地化', 'language'], params: {} },
  () => []),
  cap({ id: 'ui.portrait-card', layer: 'world', kind: '界面', name: '头像牌（圆角 24px + 三层描边）', kind2: 'layer',
    summary: '1010979395719319552：头像牌 178×174、白边 7px / 3.9%W、圆角 24px / 13.5%W、外 1 / 白 7 / 内 2 三层描边（selfTest 对账），portrait-card.js。',
    sources: ['1010979395719319552'], targets: '单位头像', ideas: ideas('src/portraitcard.js', 'engine/portraitlab.html'), modules: ['src/ui/portrait-card.js'],
    keywords: ['头像', '头像牌', 'portrait'], params: {} },
  () => []),
  cap({ id: 'ui.undo-stack', layer: 'world', kind: '界面', name: 'undo/redo 栈 + 关键帧跳转', kind2: 'layer',
    summary: '1260586697538113537：命令栈每 KEY_EVERY 步存关键帧，任意 seek 从最近关键帧重放（平均 14 步 vs 无关键帧 57 步），undo-stack.js verify。',
    sources: ['1260586697538113537'], targets: '编辑历史', ideas: ideas('src/undostack.js', 'engine/undostacklab.html'), modules: ['src/ui/undo-stack.js'],
    keywords: ['撤销', '重做', '回放', 'undo', 'redo'], params: {} },
  () => []),
  cap({ id: 'tools.obj-town-export', layer: 'world', kind: '世界', name: '导出 OBJ（只出外露面）', kind2: 'layer',
    summary: '1370772056279805953：格子 → 只出外露面的网格 → OBJ/MTL 文本，parseObj 往返哈希一致，obj-town-export.js + obj-town-export.html。',
    sources: ['1370772056279805953'], targets: '整岛', ideas: ideas('src/objexport.js', 'objexportlab.html'), modules: ['src/tools/obj-town-export.js'],
    keywords: ['导出', 'OBJ', '模型', 'export'], params: {} },
  (w) => { const c = landCells(w); return c.length ? [row('obj:land', c, `${c.length} 格陆地可导出`)] : []; }),
].map((c) => ({ meta: c.meta, match: c.match }));
