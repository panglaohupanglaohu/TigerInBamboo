/**
 * soft-ground.js — 北境缓坡地面的“画高”采样（只修正画面高度，不改战斗逻辑格层）。
 *
 * world.softTops 时 terrainmesh 用 softCorners 把 1 级台阶连成连续坡面：每格顶面是以角高均值为心的扇形。
 * 战斗逻辑仍按整数层（top·L）走，单位就会在坡上悬空 / 埋脚。这里按同一份 softCorners、同一种扇形
 * 三角化求 (x,z) 处的坡面高，返回「坡面 − 层高」给 battle 的 view.visualOffset（已有 opt-in 钩子）。
 */
import { softCorners } from '../terrain/soft-tops.js';

export function makeSoftGround(world, L, cellAt) {
  let soft = null, ver = -1;
  const sync = () => {
    if (!world.softTops) { soft = null; return; }
    if (soft && ver === world.version) return;
    soft = softCorners(world, { L }); ver = world.version;
  };
  return (x, z) => {
    sync();
    if (!soft) return 0;
    const c = cellAt(x, z);
    if (!c) return 0;
    const g = world.ground(c);
    if (!g || world.top(c) !== g || !c.pts.some((p) => soft.has(c.id, p.id))) return 0;
    const base = g * L;
    const ys = c.pts.map((p) => soft.y(c.id, p.id) ?? base);
    let cx = 0, cz = 0, cy = 0;
    for (let i = 0; i < c.n; i++) { cx += c.pts[i].x; cz += c.pts[i].z; cy += ys[i]; }
    cx /= c.n; cz /= c.n; cy /= c.n;
    for (let i = 0; i < c.n; i++) {
      const j = (i + 1) % c.n, a = c.pts[i], b = c.pts[j];
      const d = (a.z - b.z) * (cx - b.x) + (b.x - a.x) * (cz - b.z);
      if (Math.abs(d) < 1e-12) continue;
      const wa = ((a.z - b.z) * (x - b.x) + (b.x - a.x) * (z - b.z)) / d;
      const wb = ((b.z - cz) * (x - b.x) + (cx - b.x) * (z - b.z)) / d;
      const wc = 1 - wa - wb;
      // 重心坐标：wa 对应格心、wb 对应 a、wc 对应 b
      if (wa >= -1e-6 && wb >= -1e-6 && wc >= -1e-6) return wa * cy + wb * ys[i] + wc * ys[j] - base;
    }
    return cy - base;
  };
}
