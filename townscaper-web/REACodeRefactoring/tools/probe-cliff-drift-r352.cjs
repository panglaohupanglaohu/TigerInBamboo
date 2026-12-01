// probe-cliff-drift-r352.cjs — 1447488323845509121 腐化复核用。
// 目的：判定 soft-slope-cliff-browser 的两条 FAIL 是产品退化还是判据腐化。
// 做法：同一 URL 只切 tops=0/1，逐边说清「哪些 ≥2 层崖边在 tops=1 下两角被焊成同高（cliffHorizontal）」，
// 并给出该边在 off/on 两档的墙记录条数 —— 墙条数掉 = 产品退化（崖被吃掉一层）；条数不变 = 判据过严（梯形拉伸）。
const { chromium } = require('playwright');
const BASE = 'http://localhost:8769';
const fs = require('fs');

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 900, height: 700 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));

  const frameOf = () => p.frames().find((f) => f.url().includes('scene=terrain'));

  const grab = async (topStat) => {
    const fr = frameOf();
    return fr.evaluate(async (withSoft) => {
      const r = window.rea;
      const w = r.world, L = r.view.levelHeight;
      const surf = w.terrainSurface;
      const wallCount = new Map();
      for (const wq of surf.walls) {
        const k = wq.cell + ':' + wq.edge;
        wallCount.set(k, (wallCount.get(k) || 0) + 1);
      }
      const out = { walls: surf.walls.length, edges: wallCount.size, wallCount: [...wallCount] };
      out.cliffHorizontal = withSoft ? window.__r55?.soft?.cliffHorizontal ?? null : null;
      out.cliffEdges = withSoft ? window.__r55?.soft?.cliffEdges ?? null : null;
      if (!withSoft) return out;
      const mod = await import('./src/terrain/soft-tops.js');
      const sc = mod.softCorners(w, { L });
      const rows = [];
      for (const c of w.cells) {
        const g = w.ground(c);
        if (!g) continue;
        for (let i = 0; i < c.n; i++) {
          const o = w.neighbor(c, i);
          if (!o || o.id < c.id) continue;
          const og = w.ground(o);
          if (!og) continue;
          const a = c.pts[i], bb = c.pts[(i + 1) % c.n], d = Math.abs(g - og);
          if (d < 2) continue;
          const ys = [a.id, bb.id].map((v) => [sc.y(c.id, v), sc.y(o.id, v)]);
          const same = ys.every(([ya, yb]) => ya !== undefined && yb !== undefined && Math.abs(ya - yb) < 1e-9);
          if (!same) continue;
          rows.push({ key: c.id + ':' + i, d, levels: [g, og], ys, alt: [a.id, bb.id].map((v) => sc.has(c.id, v) || sc.has(o.id, v)) });
        }
      }
      out.rows = rows;
      out.sc = { vertices: sc.vertices, groups: sc.groups };
      return out;
    }, topStat);
  };

  const load = async (grid, seed, tops) => {
    const url = `${BASE}/terrain-r55.html?grid=${grid}&seed=${seed}&soft=1&softrelax=1&lakes=1&erosion=1&tops=${tops}&clean=1`;
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => !!window.__r55, null, { polling: 100, timeout: 90000 });
    await p.waitForTimeout(200);
  };

  const report = {};
  for (const [grid, seed] of [['mixed', 7], ['quad', 7]]) {
    await load(grid, seed, '0');
    const off = await grab(false);
    await load(grid, seed, '1');
    const on = await grab(true);
    const offMap = new Map(off.wallCount);
    const onMap = new Map(on.wallCount);
    // 全量：崖边（d>=2）的墙条数在两档之间的变化
    const changed = [];
    for (const [k, n] of offMap) if ((onMap.get(k) || 0) !== n) changed.push({ k, off: n, on: onMap.get(k) || 0 });
    const rows = (on.rows || []).map((r) => ({ ...r, wallOff: offMap.get(r.key) || 0, wallOn: onMap.get(r.key) || 0 }));
    report[`${grid}/${seed}`] = {
      off: { walls: off.walls, edges: off.edges },
      on: { walls: on.walls, edges: on.edges, cliffEdges: on.cliffEdges, cliffHorizontal: on.cliffHorizontal },
      wallCountChanged: changed.length,
      changedSample: changed.slice(0, 12),
      rows,
    };
    console.log(`\n=== ${grid}/${seed}  off ${off.walls} 墙/${off.edges} 边 → on ${on.walls} 墙/${on.edges} 边 · cliffEdges ${on.cliffEdges} · cliffHorizontal ${on.cliffHorizontal}`);
    console.log(`墙条数有变化的格边 ${changed.length} 条（样本 ${JSON.stringify(changed.slice(0, 8))}）`);
    console.log(`两角被焊成同高的 ≥2 层崖边 ${rows.length} 条：`);
    for (const r of rows) {
      console.log(`  ${r.key} d=${r.d} lv=${r.levels.join('/')} ys=${JSON.stringify(r.ys.map(([x, y]) => [x && +(+x).toFixed(3), y && +(+y).toFixed(3)]))} alt=${JSON.stringify(r.alt)} 墙 on/off=${r.wallOn}/${r.wallOff}`);
    }
  }
  fs.writeFileSync('artifacts/coverage/probe-cliff-drift-r352.json', JSON.stringify(report, null, 1));
  console.log('\npageerrors', errs.length ? errs : 0);
  console.log('written artifacts/coverage/probe-cliff-drift-r352.json');
  await b.close();
})();
