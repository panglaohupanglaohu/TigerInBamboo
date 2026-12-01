// probe-cliff-groups-r353.cjs — 1447488323845509121 「≥2 层崖被熔」到底哪一类（r352 留的两条候选根因，二选一）。
// 做法：在真实页面（terrain-r55.html，mixed/7 + 侵蚀）上复算 softCorners 的并查集分组，对每条「两角被焊成同高」的
// ≥2 层崖边，报出两格在该顶点是否**同一组**：
//   同一组 → 是「4→3→2 传递链」把 2 层差并进一个组（组内均值把崖抹平），修法只能动分组或组内取值；
//   不同组 → 是「不同组均值恰好相等」，修法是把「同高」判定改成按组身份 + 组间强制分离。
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = 'http://localhost:8769';

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 900, height: 700 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));

  const grab = async (q) => {
    await p.goto(BASE + '/terrain-r55.html?' + q + '&clean=1&cam=soft&dist=24&pitch=0.55&yaw=0.8', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => !!window.__r55, null, { polling: 100, timeout: 90000 });
    await p.waitForTimeout(300);
    const fr = p.frames().find((f) => f.url().includes('scene=terrain'));
    return fr.evaluate(async () => {
      const r = window.rea, w = r.world, L = r.view.levelHeight;
      const mod = await import('./src/terrain/soft-tops.js');
      const sc = mod.softCorners(w, { L });
      const surf = w.terrainSurface;
      const wallCount = new Map();
      for (const wq of surf.walls) { const k = wq.cell + ':' + wq.edge; wallCount.set(k, (wallCount.get(k) || 0) + 1); }

      // 复算某个顶点上的并查集分组（与 soft-tops.js 第 39–59 行同构，只为读出「谁和谁一组」）
      const groupsAt = (vid) => {
        const ids = w.grid.vertexCells.get(vid) || [];
        const vcells = ids.filter((id) => sc.plain[id]).map((id) => w.cells[id]);
        const par = new Map(vcells.map((c) => [c.id, c.id]));
        const find = (x) => { while (par.get(x) !== x) { par.set(x, par.get(par.get(x))); x = par.get(x); } return x; };
        for (const c of vcells) for (let i = 0; i < c.n; i++) {
          const o = c.edgeNeighbors[i];
          if (o < 0 || !par.has(o)) continue;
          const a = c.pts[i].id, bb = c.pts[(i + 1) % c.n].id;
          if (a !== vid && bb !== vid) continue;
          if (sc.linked(c, w.cells[o])) par.set(find(c.id), find(o));
        }
        const byRoot = new Map();
        for (const id of par.keys()) { const rr = find(id); if (!byRoot.has(rr)) byRoot.set(rr, []); byRoot.get(rr).push(id); }
        return { all: ids.slice(), plain: vcells.map((c) => c.id), groups: [...byRoot.values()].map((m) => ({ ids: m, lv: m.map((id) => w.ground(w.cells[id])), mean: +(L * m.map((id) => w.ground(w.cells[id])).reduce((s, v) => s + v, 0) / m.length).toFixed(4) })) };
      };

      const rows = [];
      for (const c of w.cells) {
        const g = w.ground(c); if (!g) continue;
        for (let i = 0; i < c.n; i++) {
          const o = w.neighbor(c, i); if (!o || o.id < c.id) continue;
          const og = w.ground(o); if (!og) continue;
          if (Math.abs(g - og) < 2) continue;
          const a = c.pts[i], bb = c.pts[(i + 1) % c.n];
          const ys = [a.id, bb.id].map((v) => [sc.y(c.id, v), sc.y(o.id, v)]);
          const welded = ys.every(([ya, yb]) => ya !== undefined && yb !== undefined && Math.abs(ya - yb) < 1e-9);
          if (!welded) continue;
          const perV = [a.id, bb.id].map((v) => {
            const G = groupsAt(v);
            const ga = G.groups.find((x) => x.ids.includes(c.id));
            const gb = G.groups.find((x) => x.ids.includes(o.id));
            return { vid: v, sameGroup: !!ga && !!gb && ga === gb, ga: ga && { ids: ga.ids, lv: ga.lv, mean: ga.mean }, gb: gb && { ids: gb.ids, lv: gb.lv, mean: gb.mean } };
          });
          rows.push({ key: c.id + ':' + i, levels: [g, og], ys, wall: [wallCount.get(c.id + ':' + i) || 0, wallCount.get(o.id + ':' + (((i - 0) === 0) ? 0 : 0)) || 0], perV });
        }
      }
      const ST = window.parent.__r55 || {};   // __r55 挂在顶层页面，iframe 里要取 parent
      return { walls: surf.walls.length, edges: wallCount.size, hist: ST.walls, soft: ST.soft, rows };
    });
  };

  const out = {};
  out.mixed = await grab('grid=mixed&seed=7&soft=1&softrelax=1&edges=1');
  out.quad = await grab('grid=quad&seed=7&soft=1&softrelax=1&edges=1');
  out.mixedErode = await grab('grid=mixed&seed=7&soft=1&softrelax=1&erosion=1');
  out.quadErode = await grab('grid=quad&seed=7&soft=1&softrelax=1&erosion=1');
  const slim = (x) => ({ walls: x.walls, edges: x.edges, hist: x.hist, soft: x.soft, welded: x.rows.length, rows: x.rows.slice(0, 8) });
  out.mixed.rows = out.mixed.rows.slice(0, 8);
  out.quad.rows = out.quad.rows.slice(0, 8);
  fs.writeFileSync('artifacts/coverage/probe-cliff-groups-r353.json', JSON.stringify(out, null, 1));
  console.log(JSON.stringify({ mixed: slim(out.mixed), quad: slim(out.quad), mixedErode: slim(out.mixedErode), quadErode: slim(out.quadErode), errs }, null, 1));
  await b.close();
})();
