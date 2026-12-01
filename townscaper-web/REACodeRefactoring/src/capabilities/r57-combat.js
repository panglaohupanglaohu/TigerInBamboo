/**
 * r57-combat.js — 第 57 批（REACode 新增模块重构）能力登记：combat 组。
 * 导出 CAPS：[{ meta, match, run? }]，口径见 README.md；纯数据，不 import three。
 *
 * 六项都是显示层（kind2:'layer'，不改体素），3D 实现在 r57-combat-layers.js：
 *   combat.ballistic-lut   816332161036984320   阻力弹道查找表扇面（src/core/ballistic-lut.js）
 *   ui.bind-chain          1724449858369568780  bool → 四节点脏传播链 → 定速滑块（src/core/bind-chain.js）
 *   debug.job-clock        1670064751181791233  共享时钟驱动的增量细分线框（src/core/job-clock.js）
 *   ui.order-badge         827561690896162816   屏幕定尺小队命令旗 + 竖向避让（src/badnorth/order-badge.js）
 *   effects.blood-field    912691357440978945   逐像素累加血迹密度场（src/badnorth/blood-field.js）
 *   effects.decal-boil     1427721874490933250  逐格持续叠贴花的 boil 与出血接缝（src/core/decal-field.js）
 * 目标挑选函数（ballisticShots / bindChainHost / badgeAnchors / decalCells）同时导出，显示层复用同一口径。
 */
import { top, topIsBuilt, pickSpread } from './ops.js';
import { worldBloodField } from '../badnorth/blood-field.js';

const land = (w) => w.grid.cells.filter((c) => top(w, c.id) > 0);
const coastOf = (w) => land(w).filter((c) => c.edgeNeighbors.some((id) => id < 0 || top(w, id) === 0));
const dist = (a, b) => Math.hypot(a.cx - b.cx, a.cz - b.cz);

/** 弹道发射点：≥2 层的建筑顶（没有就取最高陆地格），每个发射点瞄最近的、至少隔 2 格的岸格。 */
export function ballisticShots(w, n = 3) {
  const cells = w.grid.cells;
  let launch = land(w).filter((c) => topIsBuilt(w, c.id) && top(w, c.id) >= 2);
  if (!launch.length) {
    const L = land(w); if (!L.length) return [];
    const hi = Math.max(...L.map((c) => top(w, c.id)));
    launch = L.filter((c) => top(w, c.id) === hi);
  }
  const coast = coastOf(w);
  if (!coast.length) return [];
  const cands = launch.map((c) => ({ focus: c.id, score: top(w, c.id) }));
  return pickSpread(cands, cells, n, 4).map(({ focus }) => {
    const from = cells[focus];
    let best = null, bd = Infinity;
    for (const c of coast) { const d = dist(from, c); if (d >= 2 && d < bd) { bd = d; best = c; } }
    if (!best) return null;
    return { from: from.id, to: best.id, h0: top(w, from.id), h1: top(w, best.id), dist: bd };
  }).filter(Boolean);
}

/** 滑块宿主：最高的建筑顶（没有就最高陆地格）。 */
export function bindChainHost(w) {
  const L = land(w);
  if (!L.length) return null;
  const built = L.filter((c) => topIsBuilt(w, c.id));
  const pool = built.length ? built : L;
  return pool.reduce((a, b) => (top(w, b.id) > top(w, a.id) ? b : a));
}

/** 命令旗锚点：岸边陆地格中拉开距离挑 n 个（"小队刚登岸、等你下令"）。 */
export function badgeAnchors(w, n = 6) {
  const cells = w.grid.cells;
  const cands = coastOf(w).map((c) => ({ focus: c.id, score: top(w, c.id) + (c.id % 7) * 0.01 }));
  return pickSpread(cands, cells, n, 4).map((c) => c.focus);
}

/** 贴花格：裸露地面顶（建筑顶不贴）。 */
export function decalCells(w) {
  return land(w).filter((c) => !topIsBuilt(w, c.id)).map((c) => c.id);
}

export const CAPS = [
  {
    meta: { id: 'combat.ballistic-lut', layer: 'effects', kind: '战斗', name: '阻力弹道查找表扇面', kind2: 'layer', layer3d: 'ballisticlut',
      summary: '「把弹道作业做成查找表」：起速 6.7、线性阻力 0.83，从高处按 90°→0° 每 5° 积分一排弧线并按弧长等距重采样成表；扇面立在"发射点 → 最近岸格"的竖直面里，命中目标那条加亮，一颗弹丸沿它循环飞。不改体素。',
      sources: ['816332161036984320'], targets: '≥2 层的建筑顶（无则最高陆地）→ 最近岸格',
      ideas: ['townscaper-web/REACode/src/ballisticlut.js'],
      modules: ['src/core/ballistic-lut.js', 'src/core/trajectory-fan.js'],
      keywords: ['弹道', '抛射', '射程', '弓箭', '投石', '阻力', '查找表', 'ballistic', 'trajectory', 'projectile'], params: {} },
    match(w) {
      return ballisticShots(w).map((s) => ({ id: 'ballistic:' + s.from, cells: [s.from, s.to], focus: s.from, score: s.h0,
        reason: `格 ${s.from}（${s.h0} 层）向岸格 ${s.to} 抛射，水平距离 ${s.dist.toFixed(1)}` }));
    },
  },
  {
    meta: { id: 'ui.bind-chain', layer: 'world', kind: '界面', name: 'bool → 节点链 → 定速滑块', kind2: 'layer', layer3d: 'bindchain',
      summary: '「button toggles a ScriptableObject bool → FloatSelectNode → … moving a piece of UI」：一根竖杆上的标牌由 Select→LerpTowards(speed 20)→Compose→Event 四节点脏传播链驱动，定速 13.035s 走完 260.7 行程，到位后停一会再翻 bool。不改体素。',
      sources: ['1724449858369568780'], targets: '最高的建筑顶（无则最高陆地）',
      ideas: ['townscaper-web/REACode/src/bindchain.js'],
      modules: ['src/core/bind-chain.js', 'src/core/node-graph-runtime.js'],
      keywords: ['节点', '绑定', '脏传播', '开关', '滑块', '界面', 'bind', 'node chain', 'toggle'], params: {} },
    match(w) {
      const c = bindChainHost(w);
      return c ? [{ id: 'bindchain:' + c.id, cells: [c.id], focus: c.id, score: top(w, c.id), reason: `格 ${c.id}（${top(w, c.id)} 层）立杆挂标牌，bool 翻转后定速滑动` }] : [];
    },
  },
  {
    meta: { id: 'debug.job-clock', layer: 'world', kind: '调试', name: '共享时钟驱动的增量细分线框', kind2: 'layer', layer3d: 'jobclock',
      summary: '「static unsafe NativeArray 当时钟，job 按 deadline 消费」：主线程每帧把时间写进一格共享内存，后台按"秒数 × 2.2 步/秒 + 小数结转"决定本帧拆几个三角形——与帧率解耦。显示为岛凸包上一张逐步加密的 1px 线框。不改体素。',
      sources: ['1670064751181791233'], targets: '整岛陆地格心的凸包',
      ideas: ['townscaper-web/REACode/src/jobclock.js'],
      modules: ['src/core/job-clock.js', 'src/terrain/pipeline-job-c08.js'],
      keywords: ['时钟', '调度', '后台任务', '帧率', '细分', '线框', 'job', 'clock', 'wireframe'], params: {} },
    match(w) {
      const L = land(w);
      return L.length >= 3 ? [{ id: 'jobclock:all', cells: L.map((c) => c.id), focus: L[0].id, score: L.length, reason: `${L.length} 格陆地收成凸包，按时钟步进细分` }] : [];
    },
  },
  {
    meta: { id: 'ui.order-badge', layer: 'effects', kind: '战斗', name: '小队命令旗（屏幕定尺 + 竖向避让）', kind2: 'layer', layer3d: 'orderbadge',
      summary: '小队头顶的盾形命令旗：永远 26×34 屏幕像素（不随距离缩放）、白描边 + 深色横杆 + 「!」待令；同列重叠时按屏幕 y 往上顶开。纯软件光栅成贴图，sizeAttenuation:false 的 Sprite。不改体素。',
      sources: ['827561690896162816'], targets: '岸边陆地格（登岸小队）',
      ideas: ['townscaper-web/REACode/src/orderbadge.js'],
      modules: ['src/badnorth/order-badge.js'],
      keywords: ['命令', '旗', '小队', '图标', '待令', '徽章', 'badge', 'squad', 'order'], params: {} },
    match(w) {
      const a = badgeAnchors(w);
      return a.map((id, i) => ({ id: 'badge:' + id, cells: [id], focus: id, score: a.length - i, reason: `岸格 ${id} 上方挂小队命令旗` }));
    },
  },
  {
    meta: { id: 'effects.blood-field', layer: 'effects', kind: '战斗', name: '地面血迹密度场', kind2: 'layer', layer3d: 'bloodfield',
      summary: '「Long time no combat gifs」：血是一张逐像素累加的密度场，重叠处 min(1,d1+d2) 趋近核色、从不淡出；逐通道 1−(1−full)·d^γ 还原中间档 (128,80,112) 与核心档 (59,18,72)。沿"岸 → 岛心"的路高斯聚集，乘到裸露地面上。不改体素。',
      sources: ['912691357440978945'], targets: '岸边到岛心路径上的裸露地面',
      ideas: ['townscaper-web/REACode/src/bloodfield.js'],
      modules: ['src/badnorth/blood-field.js'],
      keywords: ['血', '血迹', '战场', '污渍', 'blood', 'combat', 'stain'], params: {} },
    match(w) {
      const r = worldBloodField(w);
      const cells = [];
      for (let i = 0; i < r.cellDensity.length; i++) if (r.cellDensity[i] > 0.08) cells.push(i);
      return cells.length ? [{ id: 'blood:all', cells, focus: cells[0], score: cells.length, reason: `${r.fights.length} 场仗，${cells.length} 格地面染血` }] : [];
    },
  },
  {
    meta: { id: 'effects.decal-boil', layer: 'terrain', kind: '贴花', name: '逐格持续叠贴花（boil）', kind2: 'layer', layer3d: 'decalboil',
      summary: '「continuously adding decals, so it looks a bit like claymation or line boil … you\'d need some padding for the seams」：每 1 世界单位一格，每帧往格上加 3 张随机相位的灰紫方片并微抖旧的，静止镜头下画面"呼吸"；渲染带出血 pad 消掉格界阶跃。纯软件光栅贴图，铺在裸露地面上。不改体素。',
      sources: ['1427721874490933250'], targets: '裸露地面顶（建筑顶不贴）',
      ideas: ['townscaper-web/REACode/src/decalfield.js'],
      modules: ['src/core/decal-field.js'],
      keywords: ['贴花', '黏土', '抖动', '手绘', '定格', 'decal', 'boil', 'claymation'], params: {} },
    match(w) {
      const ids = decalCells(w);
      return ids.length ? [{ id: 'decal:all', cells: ids, focus: ids[0], score: ids.length, reason: `${ids.length} 格裸露地面可持续叠贴花` }] : [];
    },
  },
];
