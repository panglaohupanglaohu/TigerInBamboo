/**
 * island-falls.js — 北境岛的「落崖河」变体（默认关；URL `?waterfall=1|2` 或 generateBadNorth(world, seed, { falls: n })）。
 *
 * 补的是 1007587812462530561 "Proper games have waterfalls"（682 帧）的**入口缺口**：
 *   瀑布模块（src/water/waterfall.js）本身能画，但默认 `index.html?scene=badnorth` 里
 *   `view.waterfalls.count` 恒 0 —— 这个世界的岛被一圈沙滩围住（1/2 层），高台（4/6 层）
 *   没有任何一条「河格 → 更低」的边，`refresh()` 的 `og > 0 && !river` 把所有台阶都挡掉，
 *   于是默认档一帧瀑布都看不到（r306 实测三个种子都是 0）。
 *
 * 做法（只标 `world.river`，**不改任何体素高度**，所以网格 / 碰撞 / 导航 / 存档全走原管线）：
 *   1. 崖唇 = 高台格（ground ≥ 4、顶就是地表、没盖房）且有一个更低的邻格；
 *   2. 从崖唇做「不许爬高」的 BFS（邻格顶高 ≤ 当前格才能走），最短路径到海（顶高 0）；
 *   3. 沿途每格 `river = 1`。于是每一级台阶都成为「河格 → 更低河格 / 海」的边，
 *      `Waterfalls.refresh()` 自然在那里挂一道水帘 + 一圈白沫；路径长度上限 7 格，免得河横穿整片沙滩。
 *
 * 已知差距（如实记，别当已做到）：
 *   - 河道**水面本身不画** —— 北境水体只有海平面那一层，台地上的河段只体现为「水帘起点」，
 *     片子里的台地细流是美术层；这里只保证水帘/白沫可见。
 *   - 河段不参与水流方向（`world.riverFlow` 仍是 null），导航/单位仍按地面高度走。
 */
import { makeRng } from '../core/noise.js';

const MAX_PATH = 7;

/** URL 开关（浏览器里 `?waterfall=1|2`），node 里返回 0。 */
export function fallsFromUrl() {
  const v = new URLSearchParams(globalThis.location?.search ?? '').get('waterfall');
  if (v == null) return 0;
  if (v === '' || v === '1' || v === 'true') return 2;     // ?waterfall / ?waterfall=1 → 两条
  return Math.max(0, Math.min(4, parseInt(v, 10) || 0));
}

const nbOf = (world) => (c) => c.edgeNeighbors.filter((id) => id >= 0).map((id) => world.cells[id]);

/**
 * 从一格往下找一条到海的路（不许爬高，最短跳数）。
 * 返回 [起点 … 海格]；找不到或超过 MAX_PATH 返回 null。
 */
export function descendToSea(world, lip, maxLen = MAX_PATH) {
  const nb = nbOf(world);
  const prev = new Map([[lip.id, -1]]);
  const queue = [lip];
  let hit = null;
  while (queue.length) {
    const c = queue.shift();
    const t = world.top(c);
    if (t === 0) { if (c.id !== lip.id) { hit = c; break; } continue; }
    for (const o of nb(c)) {
      if (prev.has(o.id) || world.top(o) > t) continue;   // 只能平走或下坡
      prev.set(o.id, c.id);
      queue.push(o);
    }
  }
  if (!hit) return null;
  const path = [];
  for (let id = hit.id; id !== -1; id = prev.get(id)) path.push(world.cells[id]);
  path.reverse();
  return path.length <= maxLen ? path : null;
}

/**
 * 拉 count 条落崖河。返回回执（进 world.bnFalls，页面与测试都读这一份）：
 *   channels: [{ lip, cells: [id…], levels: [顶高…] }]
 *   curtains: [{ from, to, g, og, h }]  —— 与 Waterfalls.refresh() 同一判据，h 是帘高（世界单位）
 */
export function carveBadNorthFalls(world, seed = 7, { count = 2 } = {}) {
  const rng = makeRng(seed * 131 + 17);
  const nb = nbOf(world);
  const lips = [];
  for (const c of world.cells) {
    const g = world.ground(c);
    if (g < 4 || world.top(c) !== g || world.topIsBuilt(c) || world.river[c.id]) continue;
    if (!nb(c).some((o) => world.top(o) < g)) continue;   // 崖唇：脚下就是台阶
    lips.push(c);
  }
  // 高的先来（落差大、看得见），同高的打乱，免得每个种子都长在同一个方位
  lips.sort((a, b) => (world.ground(b) - world.ground(a)) || (rng() - 0.5));
  const channels = [];
  for (const lip of lips) {
    if (channels.length >= count) break;
    if (channels.some((ch) => Math.hypot(ch.lip.cx - lip.cx, ch.lip.cz - lip.cz) < 3.2)) continue;
    const path = descendToSea(world, lip, MAX_PATH);
    if (!path || path.length < 3) continue;
    for (const c of path) world.river[c.id] = 1;
    channels.push({ lip, cells: path.map((c) => c.id), levels: path.map((c) => world.top(c)) });
  }
  if (channels.length) world.touch();
  const report = { channels, curtains: countCurtains(world) };
  world.bnFalls = report;
  return report;
}

/** 与 src/water/waterfall.js 的 refresh() 同一判据，供测试/面板读数（不依赖渲染）。 */
export function countCurtains(world, levelHeight = 0.5) {
  const out = [];
  for (const c of world.cells) {
    if (!world.river[c.id]) continue;
    const g = world.ground(c);
    for (let i = 0; i < c.n; i++) {
      const o = world.neighbor(c, i);
      if (!o) continue;
      const og = world.top(o);
      if (og >= g) continue;
      if (og > 0 && !world.river[o.id]) continue;         // 只落进下一段河或海里
      const yTop = g * levelHeight - 0.06, yBot = og > 0 ? og * levelHeight - 0.06 : 0;
      out.push({ from: c.id, to: o.id, g, og, h: yTop - yBot });
    }
  }
  return out;
}
