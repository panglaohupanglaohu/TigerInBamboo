/**
 * r57-partial.js — 第 57 批（REACode 新增模块重构）能力登记：partial 组——「部分覆盖」模块的真实缺口收口。
 * 导出 CAPS：[{ meta, match }]，口径见 README.md；纯数据，不 import three。全是显示层（kind2:'layer'，不改体素），
 * 3D 实现在 r57-partial-layers.js：
 *   render.stroke-lines   1482011744843223042 / 1481661852887265288  笔触法线图 / 反差图作描线源（engine/outline.js 缺口，src/render/stroke-line-source.js）
 *   asset.uv-tight-pack   1593215065423245313 / 1478114309263839244  更紧的 UV 图块排布（engine/spritepack.js 填充率缺口，src/core/chart-tight-pack.js）
 *   terrain.final-rings   1669315384619540487                        完整环追踪 + 最终倒角一致性（src/islandpasses.js 缺口，src/core/terrace-final-rings.js）
 *   world.ladder-climb    781957658597269506                         手脚交替的攀爬动作（src/terraceladder.js 缺口，src/core/ladder-climb-pose.js）
 * 目标挑选函数（strokeLandCells / stepCells / climbChannels）同时导出，显示层复用同一口径。
 */
import { top, ground } from './ops.js';
import { buildNav } from '../world/navgraph.js';
import { ladderChannels } from '../world/climb-route.js';

const cellsOf = (w) => w.grid?.cells ?? w.cells;

/** 描线 / 烘焙格：有顶面的陆地格（地面或屋顶）。 */
export const strokeLandCells = (w) => cellsOf(w).filter((c) => top(w, c.id) > 0).map((c) => c.id);

/** 台阶格：岩石地面比某个邻格（或界外）高——该格至少贡献一条环边。 */
export function stepCells(w) {
  return cellsOf(w).filter((c) => { const g = ground(w, c.id); return g > 0 && c.edgeNeighbors.some((o) => o < 0 || ground(w, o) < g); }).map((c) => c.id);
}

/** 可用的跨层梯（端点接触全部通过）。需要库里的 World（top/ground/isSolid 方法），否则返回空。 */
export function climbChannels(w, { at, L = 0.5 } = {}) {
  if (typeof w.top !== 'function' || typeof w.ground !== 'function' || !w.cells) return [];
  try { return ladderChannels(w, buildNav(w), { at, L }).filter((ch) => ch.usable); } catch { return []; }
}

export const CAPS = [
  {
    meta: { id: 'render.stroke-lines', layer: 'effects', kind: '描边', name: '笔触法线 / 反差图描线', kind2: 'layer', layer3d: 'strokelines',
      summary: '「I\'m creating pixel thin lines from contrasts in my procedural normal map」：描线源不只是几何边——把大块笔触法线图（paint-normal）铺到顶面，相邻笔触块法线夹角超过阈值处出一笔细线；同一套像素算法也接受反差（亮度）图与深度差图作线源，可组合，单侧比较保证一像素宽。台阶外沿另画一组。不改体素。',
      sources: ['1482011744843223042', '1481661852887265288'], targets: '所有有顶面的陆地格',
      ideas: ['townscaper-web/REACode/engine/outline.js'],
      modules: ['src/render/stroke-line-source.js', 'src/core/paint-normal.js'],
      keywords: ['描边', '描线', '线稿', '笔触', '法线图', '反差', '轮廓线', 'outline', 'stroke', 'normal map', 'contrast'], params: {} },
    match(w) {
      const ids = strokeLandCells(w);
      return ids.length ? [{ id: 'strokelines:all', cells: ids, focus: ids[0], score: ids.length, reason: `${ids.length} 格顶面铺笔触法线图，块界夹角处描线` }] : [];
    },
  },
  {
    meta: { id: 'asset.uv-tight-pack', layer: 'terrain', kind: '贴图', name: 'UV 图块紧排 + 烘焙', kind2: 'layer', layer3d: 'uvtightbake',
      summary: '「sorting UV-charts by size, then placing them radially」的填充率缺口：每片先转到最小外接矩形方向，再按位图 bottom-left 紧排（多档页宽取最好）；典型混合网格页填充率 ≥ 0.5（旧径向 ≈ 0.28），烘成一张棋盘 × 预烘光照贴图贴回地形。不改体素。',
      sources: ['1593215065423245313', '1478114309263839244'], targets: '整岛地形网格',
      ideas: ['townscaper-web/REACode/engine/spritepack.js'],
      modules: ['src/core/chart-tight-pack.js', 'src/core/uv-charts.js', 'src/core/uv-bake.js'],
      keywords: ['UV', '图块', '排布', '打包', '紧排', '烘焙', '贴图页', '填充率', 'pack', 'atlas', 'bake', 'chart'], params: {} },
    match(w) {
      const ids = strokeLandCells(w);
      return ids.length ? [{ id: 'uvtight:all', cells: ids, focus: ids[0], score: ids.length, reason: `${ids.length} 格陆地的地形网格分片紧排成一页 UV 并烘焙` }] : [];
    },
  },
  {
    meta: { id: 'terrain.final-rings', layer: 'terrain', kind: '台地', name: '台地闭合环 / 线框 / 岸界三 pass', kind2: 'layer', layer3d: 'terracepasses',
      summary: '「contour / wire / final render 是同一套格边」：每层台地边界串成闭合环，整条环逐顶点放到最终网格（与崖壁四边形上沿共用同一 3D 顶点、首尾相接，逐边核对是网格里真画出的边）；另画顶面线框与格边岸界。soft tops 改过角高的边在环上断开而不假装闭合。不改体素。',
      sources: ['1669315384619540487'], targets: '比邻格高的岩石地面格',
      ideas: ['townscaper-web/REACode/src/islandpasses.js'],
      modules: ['src/core/terrace-final-rings.js', 'src/core/terrace-edges.js', 'src/terrain/terrainmesh.js'],
      keywords: ['等高线', '台地', '闭合环', '线框', '岸线', '倒角', 'contour', 'ring', 'terrace', 'wireframe', 'shore'], params: {} },
    match(w) {
      const ids = stepCells(w);
      return ids.length ? [{ id: 'rings:all', cells: ids, focus: ids[0], score: ids.length, reason: `${ids.length} 格台阶边串成每层闭合环` }] : [];
    },
  },
  {
    meta: { id: 'world.ladder-climb', layer: 'world', kind: '攀爬', name: '木梯手脚交替攀爬', kind2: 'layer', layer3d: 'ladderclimb',
      summary: '「梯脚踩下层台面、梯顶搭上层台沿」的跨层木梯上，小人按右手→左脚→左手→右脚四拍爬：每次只挪一肢（三点接触），落点都是真实横档，脚从下层台面起步、最后踩上台沿。梯子来自导航图里端点接触通过的落差边。不改体素。',
      sources: ['781957658597269506'], targets: '导航图里端点接触通过的跨层梯',
      ideas: ['townscaper-web/REACode/src/terraceladder.js'],
      modules: ['src/core/ladder-climb-pose.js', 'src/core/ladder-profile.js', 'src/world/climb-route.js'],
      keywords: ['梯子', '木梯', '攀爬', '爬梯', '横档', '手脚', 'ladder', 'climb', 'rung'], params: {} },
    match(w) {
      return climbChannels(w).slice(0, 8).map((ch, i) => ({ id: `climb:${ch.stair.low.id}-${ch.stair.high.id}`, cells: [ch.stair.low.id, ch.stair.high.id], focus: ch.stair.low.id, score: 8 - i,
        reason: `格 ${ch.stair.low.id}（${ch.h} 层）→ 格 ${ch.stair.high.id} 架梯，${ch.profile.rungs.length} 根横档${ch.contact.thinPlatform ? '（薄悬平台）' : ''}` }));
    },
  },
];
