// probe-cliff-walls-r354.cjs — 1447488323845509121 的残余缺口逐边对账（r353 留的两条靶子）。
// r353 的结论是「quad 侧另有来源」但没量出是谁。本探针不推理，直接 dump：
//   ① 同一 World 的 tops=0 / tops=1 两档，逐 (cell,edge) 数墙体块数，找出**换了档**的边；
//   ② 对每条换档边，报出 g / og、四个角高（Yt/Yb）、以及按 terrainmesh.js:143 `span()` 原式逐 lv 复算的
//      [y0,y1]（高度 ≤1e-9 的块会被 continue 掉 ⇒ 块数下降）；
//   ③ 报 stats.soft（stepEdges / melted / seamless / stretched / 按格型配对）以便看焊死率的分母分子。
// 用法：node tools/probe-cliff-walls-r354.cjs  → artifacts/coverage/probe-cliff-walls-r354.json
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

  const grab = async (q, tops) => {
    await p.goto(BASE + '/terrain-r55.html?' + q + '&tops=' + tops + '&clean=1&cam=soft&dist=24&pitch=0.55&yaw=0.8', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => !!window.__r55, null, { polling: 100, timeout: 90000 });
    await p.waitForTimeout(300);
    const fr = p.frames().find((f) => f.url().includes('scene=terrain'));
    return fr.evaluate(async () => {
      const r = window.rea, w = r.world, L = r.view.levelHeight;
      const surf = w.terrainSurface;
      const per = new Map();
      for (const wq of surf.walls) { const k = wq.cell + ':' + wq.edge; per.set(k, (per.get(k) || 0) + 1); }
      // 每条「格边」的几何账（两边各看一次，取 c.id<o.id 的那侧）
      const edges = [];
      for (const c of w.cells) {
        const g = w.ground(c); if (!g) continue;
        for (let i = 0; i < c.n; i++) {
          const o = w.neighbor(c, i); if (!o || o.id < c.id) continue;
          const og = w.ground(o); if (!og) continue;
          const a = c.pts[i].id, bb = c.pts[(i + 1) % c.n].id;
          edges.push({
            k: c.id + ':' + i, g, og, n: [c.n, o.n],
            blocks: per.get(c.id + ':' + i) || 0,
            fill: surf.walls.filter((x) => x.fill && x.cell === c.id && x.edge === i).length,
          });
        }
      }
      const ST = window.parent.__r55 || {};
      return { L, walls: surf.walls.length, hist: ST.walls, soft: ST.soft, edges, per: [...per.entries()] };
    });
  };

  // tops=1 档再把四个角高与 span 复算出来（softCorners 只在软顶档存在）
  const cornerDump = async (q) => {
    await p.goto(BASE + '/terrain-r55.html?' + q + '&clean=1&cam=soft&dist=24&pitch=0.55&yaw=0.8', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => !!window.__r55, null, { polling: 100, timeout: 90000 });
    await p.waitForTimeout(300);
    const fr = p.frames().find((f) => f.url().includes('scene=terrain'));
    return fr.evaluate(async () => {
      const r = window.rea, w = r.world, L = r.view.levelHeight;
      const mod = await import('./src/terrain/soft-tops.js');
      const sc = mod.softCorners(w, { L });
      const out = {};
      for (const c of w.cells) {
        const g = w.ground(c); if (!g) continue;
        for (let i = 0; i < c.n; i++) {
          const o = w.neighbor(c, i); if (!o || o.id < c.id) continue;
          const og = w.ground(o); if (!og) continue;
          const a = c.pts[i].id, bb = c.pts[(i + 1) % c.n].id;
          const Yt = [a, bb].map((v) => sc.y(c.id, v.id) ?? g * L);
          const Yb = [a, bb].map((v) => sc.y(o.id, v.id) ?? og * L);
          // terrainmesh.js:143 原式复算：每层块 [y0,y1]，两端都零高就整块被 continue
          const spans = [];
          if (og < g) {
            for (let lv = og + 1; lv <= g; lv++) {
              const sp = (k) => { const lo = Math.min(Yb[k], og * L), hi = Yt[k]; let y0 = lv === og + 1 ? lo : (lv - 1) * L, y1 = lv === g ? hi : lv * L; y0 = Math.max(lo, Math.min(y0, hi)); y1 = Math.max(y0, Math.min(y1, hi)); return [y0, y1]; };
              const s0 = sp(0), s1 = sp(1);
              spans.push({ lv, a: s0.map((x) => +x.toFixed(5)), b: s1.map((x) => +x.toFixed(5)), empty: (s0[1] - s0[0] < 1e-9 && s1[1] - s1[0] < 1e-9) });
            }
          }
          out[c.id + ':' + i] = { g, og, Yt: Yt.map((x) => +x.toFixed(5)), Yb: Yb.map((x) => +x.toFixed(5)), spans };
        }
      }
      return out;
    });
  };

  const out = {};
  for (const grid of ['mixed', 'quad']) {
    const q = `grid=${grid}&seed=7&soft=1&softrelax=1&edges=1`;
    const off = await grab(q, 0);
    const on = await grab(q, 1);
    const cor = await cornerDump(q);
    const offM = new Map(off.edges.map((e) => [e.k, e]));
    const changed = [];
    for (const e of on.edges) {
      const o = offM.get(e.k);
      if (!o) { changed.push({ k: e.k, why: 'new', on: e.blocks, off: null, g: e.g, og: e.og }); continue; }
      if (o.blocks !== e.blocks) changed.push({ k: e.k, on: e.blocks, off: o.blocks, g: e.g, og: e.og, fill: e.fill, spans: cor[e.k]?.spans ?? [], Yt: cor[e.k]?.Yt, Yb: cor[e.k]?.Yb });
    }
    for (const e of off.edges) if (!on.edges.find((x) => x.k === e.k)) changed.push({ k: e.k, why: 'gone', off: e.blocks, g: e.g, og: e.og });
    const tally = {};
    for (const c of changed) { const t = (c.off ?? 0) + '→' + c.on; tally[t] = (tally[t] || 0) + 1; }
    out[grid] = {
      off: { walls: off.walls, hist: off.hist, edges: off.edges.length, per: off.per },
      on: { walls: on.walls, hist: on.hist, edges: on.edges.length, soft: on.soft, per: on.per },
      tally, changed: changed.slice(0, 40), changedTotal: changed.length,
    };
  }
  out.errs = errs;
  fs.writeFileSync('artifacts/coverage/probe-cliff-walls-r354.json', JSON.stringify(out, null, 1));
  const slim = (x) => ({ off: x.off, on: { walls: x.on.walls, hist: x.on.hist, edges: x.on.edges, soft: x.on.soft && { stepEdges: x.on.soft.stepEdges, melted: x.on.soft.melted, seamless: x.on.soft.seamless, stretched: x.on.soft.stretched, share: x.on.soft.meltedShare } }, tally: x.tally, changedTotal: x.changedTotal, sample: x.changed.slice(0, 6) });
  console.log(JSON.stringify({ mixed: slim(out.mixed), quad: slim(out.quad), errs }, null, 1));
  await b.close();
})();
