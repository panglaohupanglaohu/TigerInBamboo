/* r351: shared terrace edge passes — judge rewritten for the r55 final-bevel semantics.
 *
 * Old judge (pre-r351) expected every raw `result[mode]` segment drawn at `shape.at(p, level)`.
 * Since r55 `TerraceEdgeOverlay.refresh()` draws `finalSegments(...)`: endpoints snapped to the
 * cage sampler at slice = softCornerHeight / L, and one-level steps that soft tops turned into a
 * seamless slope are dropped (`seamless`) because the mesh has no edge there.
 * Measured on this page (r351 probe): steps raw 627 = drawn 314 + seamless 313, max y offset
 * from level*L = 0.7 (L = 0.5).
 *
 * New judge re-derives the expectation in the page from the raw list + two primitives only
 * (`softCorners`, `shape.at`) — it never reads `overlay.final` — and adds geometry invariants:
 *   I1 drawn xz == cage slice at the height actually drawn,
 *   I2 drawn y stays inside the vertex-fan envelope: |y - level*L| <= (maxFanLevel - minFanLevel)*L
 *      (a corner height is the mean of the linked group of that vertex fan, so it cannot leave the
 *      fan's own level range — a plain "±1 level" bound is false: one 6-cell fan spans 2..4),
 *   I3 with soft tops on, real soft heights are in play (else the soft branch is vacuous),
 *   I4 raw count == drawn + seamless.
 */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('fs');

const EXE = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

(async () => {
  const b = await chromium.launch({
    executablePath: EXE,
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const reports = [];
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  try {
    await p.goto('http://localhost:8769/terraces.html');
    for (const grid of ['quad', 'mixed']) {
      if (grid === 'mixed') await p.click('#mixed');
      await p.waitForFunction((g) => window.terraceReview?.rea.gridKind === g, grid, { timeout: 60000 });
      await p.waitForFunction(
        () => terraceReview.rea.view.worldMesh.builtVersion === terraceReview.rea.world.version
      );
      const snapshot = await p.evaluate(() => JSON.stringify(terraceReview.rea.world.snapshot()));
      const modes = [];
      for (const mode of ['steps', 'wire', 'shore']) {
        await p.selectOption('#edgepass', mode);
        const stat = await p.evaluate(async (mode) => {
          const { world: w, view: v } = terraceReview.rea;
          const town = v.town;
          const o = v.terraceEdges;
          o.refresh();
          const L = v.levelHeight;
          const shape = v.worldMesh.shape;
          const soft = !!town.softTops;
          const { softCorners } = await import('/src/terrain/soft-tops.js');
          const sc = soft ? softCorners(town, { L }) : null;
          const yOf = (cid, pnt, level) => sc?.y(cid, pnt.id) ?? level * L;

          // independent re-derivation of the drawn rim (never touches overlay.final)
          const expected = [];
          let seamless = 0;
          for (const s of o.result[mode]) {
            const ya = yOf(s.cell, s.a, s.level);
            const yb = yOf(s.cell, s.b, s.level);
            const nb = w.cells[s.cell].edgeNeighbors[s.edge];
            if (soft && nb >= 0 && s.level > s.otherLevel) {
              const oa = yOf(nb, s.a, s.otherLevel);
              const ob = yOf(nb, s.b, s.otherLevel);
              if (Math.abs(oa - ya) < 1e-9 && Math.abs(ob - yb) < 1e-9) {
                seamless++;
                continue;
              }
            }
            const [ax, az] = shape.at(s.a, ya / L);
            const [bx, bz] = shape.at(s.b, yb / L);
            expected.push({ a: [ax, ya + 0.025, az], b: [bx, yb + 0.025, bz], sa: s.a, sb: s.b, level: s.level, ya });
          }

          const arr = Array.from(o.lines.geometry.attributes.position.array);
          const got = [];
          for (let i = 0; i + 5 < arr.length; i += 6) got.push(arr.slice(i, i + 6));

          if (got.length !== expected.length) {
            throw Error(`drawn segment count ${got.length} != expected ${expected.length}`);
          }
          let maxErr = 0;
          let maxSlice = 0;
          let dyMax = 0;
          let dyMaxRatio = 0;
          let softVerts = 0;
          const fanSpan = new Map();
          const spanOf = (vid) => {
            if (fanSpan.has(vid)) return fanSpan.get(vid);
            const ids = w.grid.vertexCells.get(vid) || [];
            let lo = Infinity;
            let hi = -Infinity;
            for (const id of ids) {
              const g = w.ground(w.cells[id]);
              if (g < lo) lo = g;
              if (g > hi) hi = g;
            }
            const span = hi >= lo ? hi - lo : 0;
            fanSpan.set(vid, span);
            return span;
          };
          for (let i = 0; i < got.length; i++) {
            const g = got[i];
            const e = expected[i];
            for (let k = 0; k < 3; k++) {
              maxErr = Math.max(maxErr, Math.abs(g[k] - e.a[k]), Math.abs(g[k + 3] - e.b[k]));
            }
            // I1: the drawn xz at its own height must be the cage slice there
            const [sx, sz] = shape.at(e.sa, (g[1] - 0.025) / L);
            maxSlice = Math.max(maxSlice, Math.abs(g[0] - sx), Math.abs(g[2] - sz));
            // I2: corner height stays inside its own vertex fan's level range
            const dyA = Math.abs(g[1] - 0.025 - e.level * L);
            const dyB = Math.abs(g[4] - 0.025 - e.level * L);
            const boundA = spanOf(e.sa.id) * L;
            const boundB = spanOf(e.sb.id) * L;
            if (dyA > boundA + 1e-6 || dyB > boundB + 1e-6) {
              throw Error(`corner height off fan envelope ${dyA}/${boundA} ${dyB}/${boundB}`);
            }
            if (boundA > 0) dyMaxRatio = Math.max(dyMaxRatio, dyA / boundA);
            if (boundB > 0) dyMaxRatio = Math.max(dyMaxRatio, dyB / boundB);
            dyMax = Math.max(dyMax, dyA, dyB);
            if (dyA > 1e-6) softVerts++;
          }
          if (maxErr > 1e-5) throw Error(`cage projection mismatch maxErr=${maxErr}`);
          if (maxSlice > 1e-5) throw Error(`slice mismatch ${maxSlice}`);
          // I3: with soft tops on, every mode that carries soft heights must really draw them,
          // and the shore pass must carry none (soft tops never touch coastline vertices).
          const softExpected = expected.filter((e) => Math.abs(e.ya - e.level * L) > 1e-6).length;
          if (soft && softExpected > 0 && softVerts === 0) throw Error('soft corners not in play');
          if (mode === 'shore' && softExpected > 0) throw Error('soft heights leaked into the shore pass');

          return {
            mode,
            softTops: soft,
            levelHeight: L,
            rawSegments: o.result[mode].length,
            drawnSegments: got.length,
            seamless,
            countIdentity: got.length + seamless === o.result[mode].length,
            maxErr: +maxErr.toFixed(9),
            maxSliceErr: +maxSlice.toFixed(6),
            cornerDyMax: +dyMax.toFixed(6),
            cornerDyRatio: +dyMaxRatio.toFixed(3),
            softVerts,
            softExpected,
            softVertPct: +(100 * (softVerts / Math.max(1, got.length * 2))).toFixed(1),
            softGroups: sc ? sc.groups : 0,
            levels: [
              Math.min(...o.result[mode].map((s) => s.level)),
              Math.max(...o.result[mode].map((s) => s.level)),
            ],
            version: o.version,
          };
        }, mode);
        assert.equal(stat.countIdentity, true, `${grid}/${mode} count identity`);
        assert.equal(await p.evaluate(() => JSON.stringify(terraceReview.rea.world.snapshot())), snapshot);
        modes.push(stat);
      }
      await p.selectOption('#edgepass', 'steps');
      await p.evaluate(() => {
        const v = terraceReview.rea.view;
        v.setDebug('clouds', false);
        document.querySelector('#scene').contentDocument.querySelector('#environment-panel').open = false;
      });
      await p.waitForTimeout(900);
      await p.screenshot({ path: `artifacts/coverage/terrace-edges-${grid}.png` });
      const cache = await p.evaluate(async () => {
        const { world: w, view: v } = terraceReview.rea;
        const o = v.terraceEdges;
        const before = o.version;
        const snap = w.snapshot();
        const c = w.cells.find((c) => w.ground(c) > 0 && w.ground(c) < 10);
        w.setSolid(c, w.ground(c) + 1, true, { rock: true });
        o.refresh();
        if (o.version === before) throw Error('stale edges');
        w.restore(snap);
        o.refresh();
        return { invalidated: true };
      });
      await p.selectOption('#edgepass', 'off');
      assert.equal(await p.evaluate(() => terraceReview.rea.view.terraceEdges.lines.visible), false);
      reports.push({ grid, modes, cache, worldUnchanged: true });
    }
    assert.deepEqual(errors, []);
    fs.writeFileSync('artifacts/coverage/terrace-edges-browser.json', JSON.stringify({ reports, errors }, null, 2));
    console.log('PASS shared terrace edge passes and cage projection', JSON.stringify(reports, null, 2));
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
