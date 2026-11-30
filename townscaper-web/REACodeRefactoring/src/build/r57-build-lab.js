// R57 build 组实验页公用：与 tools/test-capabilities.mjs 同口径的测试岛、几个手搭场景（围合院 / 水上悬挑 / 陆上悬挑 / 临水孤柱），
// 以及一张俯视图——原版 lab 都是纯 2D 的单帧复刻，这里补「接进共享 World 之后落在哪几格」。
import { buildQuadGrid } from '../core/grid.js';
import { decorateCells } from '../core/spatial.js';
import { World } from '../core/world.js';
import { generateTerrain } from '../terrain/generate.js';

export function islandWorld({ radius = 28, seed = 3 } = {}) {
  const grid = decorateCells(buildQuadGrid({ radius, hexSize: 1 }));
  const w = new World(grid);
  generateTerrain(w, { seed });
  let b = 0;
  for (const c of grid.cells) { const t = w.top(c); if (t >= 1 && t <= 2 && c.id % 37 === 0 && b < 25) { w.setSolid(c, t + 1, true); w.setSolid(c, t + 2, true); w.color[c.id] = c.id % 6; b++; } }
  return w;
}

export function blankWorld(radius = 8) {
  return new World(decorateCells(buildQuadGrid({ radius, hexSize: 1 })));
}

export function cellNear(w, x, z) {
  let best = null, bd = Infinity;
  for (const c of w.cells) { const d = Math.hypot(c.cx - x, c.cz - z); if (d < bd) { bd = d; best = c; } }
  return best;
}

/** 手搭场景：yard = 一圈 2–3 层楼围出裸地；stilts = 楼向水面悬挑；frame = 楼向陆地悬挑；caps = 临水 3 层 / 2 层孤柱。 */
export function scenarioWorld(kind) {
  const w = blankWorld(10);
  const c0 = cellNear(w, 0, 0);
  if (kind === 'yard') {
    const R = 1.6, inside = new Set(w.cells.filter((c) => Math.hypot(c.cx - c0.cx, c.cz - c0.cz) < R).map((c) => c.id));
    for (const c of w.cells) if (Math.hypot(c.cx - c0.cx, c.cz - c0.cz) < R + 1.6) w.setSolid(c, 1, true, { rock: true });
    for (const id of inside) for (const nb of w.cells[id].edgeNeighbors) if (nb >= 0 && !inside.has(nb)) { w.setSolid(w.cells[nb], 2, true); w.setSolid(w.cells[nb], 3, true); w.color[nb] = nb % 6; }
  } else if (kind === 'stilts') {
    // 一段 3 层楼沿岸排开，每栋向水面伸出一格悬挑。
    for (let k = -2; k <= 2; k++) {
      const a = cellNear(w, k * 0.9, 0), b = w.neighbor(a, 0);
      for (let lv = 1; lv <= 3; lv++) w.setSolid(a, lv, true);
      if (b && w.top(b) === 0) { w.setSolid(b, 2, true); w.setSolid(b, 3, true); }
    }
  } else if (kind === 'frame') {
    for (const c of w.cells) if (Math.hypot(c.cx, c.cz) < 2.4) w.setSolid(c, 1, true, { rock: true });
    for (let k = -1; k <= 1; k++) {
      const a = cellNear(w, k * 1.2, 0), b = w.neighbor(a, 0);
      for (let lv = 2; lv <= 4; lv++) w.setSolid(a, lv, true);
      if (b && w.top(b) === 1) w.setSolid(b, 4, true);
    }
  } else if (kind === 'caps') {
    const a = cellNear(w, 0, 0), b = cellNear(w, 2.5, 0), c = cellNear(w, -2.5, 1);
    for (let lv = 1; lv <= 3; lv++) w.setSolid(a, lv, true);
    for (let lv = 1; lv <= 2; lv++) w.setSolid(b, lv, true);
    for (let lv = 1; lv <= 4; lv++) w.setSolid(c, lv, true);
  }
  return w;
}

const WATER = '#6a9ec0', ROCK = ['#6a9ec0', '#a9bf8f', '#97ad7d', '#86996d', '#76885f'];
const WALLS = ['#e7c07a', '#d98a74', '#9fc6c0', '#c9b6dc', '#e8e2cf', '#9fb7d8'];

/**
 * 俯视图。marks: [{cell|x,z, color, r, ring}]；lines: [{pts:[[x,z]...], color, width}]；hi: Set(cellId) 描边高亮。
 * 返回 {toWorld(px,py), toPx(x,z)} 方便页面做点击拾取。
 */
export function drawTopDown(canvas, world, { marks = [], lines = [], hi = null, fit = null } = {}) {
  const ctx = canvas.getContext('2d');
  const cells = fit ? world.cells.filter((c) => fit(c)) : world.cells;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const c of cells) for (const p of c.pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  const pad = 10, s = Math.min((canvas.width - 2 * pad) / (x1 - x0 || 1), (canvas.height - 2 * pad) / (z1 - z0 || 1));
  const toPx = (x, z) => [pad + (x - x0) * s, pad + (z - z0) * s];
  ctx.fillStyle = '#5b8db0'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const c of cells) {
    const t = world.top(c);
    ctx.beginPath();
    c.pts.forEach((p, i) => { const [px, py] = toPx(p.x, p.z); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.closePath();
    if (t === 0) ctx.fillStyle = WATER;
    else if (world.topIsBuilt(c)) { const k = Math.max(0, Math.min(1, 1 - (t - world.ground(c)) * 0.07)); ctx.fillStyle = WALLS[Math.abs(world.color[c.id] ?? 0) % WALLS.length]; ctx.globalAlpha = 0.65 + 0.35 * k; }
    else ctx.fillStyle = ROCK[Math.min(t, ROCK.length - 1)];
    ctx.fill(); ctx.globalAlpha = 1;
    if (world.topIsBuilt(c)) { ctx.strokeStyle = 'rgba(40,40,50,.35)'; ctx.lineWidth = 0.6; ctx.stroke(); }
    if (hi?.has(c.id)) { ctx.strokeStyle = '#ff3b6b'; ctx.lineWidth = 2; ctx.stroke(); }
  }
  for (const L of lines) {
    ctx.strokeStyle = L.color ?? '#fff'; ctx.lineWidth = L.width ?? 1; ctx.beginPath();
    L.pts.forEach(([x, z], i) => { const [px, py] = toPx(x, z); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.stroke();
  }
  for (const m of marks) {
    const c = m.cell != null ? world.cells[m.cell] : null;
    const [px, py] = toPx(c ? c.cx : m.x, c ? c.cz : m.z);
    ctx.beginPath(); ctx.arc(px, py, m.r ?? 3, 0, Math.PI * 2);
    if (m.ring) { ctx.strokeStyle = m.color; ctx.lineWidth = 2; ctx.stroke(); } else { ctx.fillStyle = m.color; ctx.fill(); }
  }
  return { toPx, toWorld: (px, py) => [x0 + (px - pad) / s, z0 + (py - pad) / s], scale: s };
}

/** 页面顶部的 R57 导航条 + 「接入 World」浮层的公共样式。原版 lab 多是 fixed 满屏布局，所以 World 卡片做成可开关的浮层，不动原布局。 */
export const LAB_CSS = `.r57nav{position:fixed;top:8px;right:12px;z-index:9;font:13px system-ui,"PingFang SC";background:#fff;color:#20323c;padding:4px 10px;border-radius:8px;box-shadow:0 1px 3px rgba(0,0,0,.2)}
.r57nav a{color:#276e86}.r57nav button{font:inherit;margin-left:6px;border:1px solid #9fb6c2;background:#eef3f6;border-radius:6px;cursor:pointer}
.r57world{display:none;position:fixed;inset:44px 16px 16px 16px;z-index:8;overflow:auto;background:#eef3f6;color:#20323c;font:14px/1.6 system-ui,"PingFang SC";padding:16px 20px;border-radius:12px;box-shadow:0 4px 24px rgba(0,0,0,.35)}
.r57world.on{display:block}.r57world h2{font-size:17px;margin:0 0 6px}.r57world p{max-width:1100px;margin:0 0 10px}
.r57world canvas{display:block;border-radius:8px;background:#5b8db0;width:auto!important;height:auto!important;max-width:100%;position:static!important}
.r57world .row{display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start}
.r57world .st{font-size:13px;color:#3c5760;font-variant-numeric:tabular-nums;white-space:pre-wrap}.r57world code{background:#dde6ec;padding:1px 5px;border-radius:4px}`;

/** 装样式 + 绑「接入 World」开关；地址带 #r57 时直接打开。 */
export function mountLab() {
  const st = document.createElement('style'); st.textContent = LAB_CSS; document.head.appendChild(st);
  const sec = document.getElementById('r57'), btn = document.getElementById('r57btn');
  const set = (on) => { sec.classList.toggle('on', on); btn.textContent = on ? '回原版复刻' : '接入 World'; };
  btn.addEventListener('click', () => set(!sec.classList.contains('on')));
  set(location.hash === '#r57');
}
