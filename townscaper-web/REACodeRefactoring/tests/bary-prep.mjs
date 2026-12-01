import assert from'node:assert/strict';import{baryPrep}from'../src/core/spatial.js';import{buildInfinite,verify}from'../src/core/infinite.js';import fs from'node:fs';
const a={x:0,z:0},b={x:2,z:0},c={x:0,z:2},f=baryPrep(a,b,c);assert.deepEqual(f(.5,.5),[.5,.25,.25]);a.x=100;assert.deepEqual(f(.5,.5),[.5,.25,.25]);assert.ok(f(4,4)[0]<0);for(const scale of[1e-100,1e-8,1,1e8,1e100]){const q=baryPrep({x:0,z:0},{x:scale,z:0},{x:0,z:scale});assert.ok(Math.abs(q(scale*.3,scale*.2)[0]-.5)<1e-12);}for(const tri of[[{x:0,z:0},{x:1,z:1},{x:2,z:2}],[{x:0,z:0},{x:0,z:0},{x:0,z:0}],[{x:NaN,z:0},b,c]])assert.throws(()=>baryPrep(...tri));assert.throws(()=>f(NaN,0));

/* ---- 冻结基线（双档）---------------------------------------------------------
 * legacy 基线 `fixtures/infinite-bary-baseline.json` 取于 2026-11-07，那时 `relaxPolygons` 没有面积拉回项；
 * 第 117 轮给 `relaxPolygons` 加了 `areaPull=0.85`（收缩格 27→0、最小 0.450→0.640），`buildInfinite` 的默认档
 * 位置从此**必然**漂移（实测 maxError 0.0366），于是本测试长期挂红、不再守任何东西（r301 查明）。
 * 现在按两档分开断言：
 *   ① legacy 基线 + `areaPull:0` → maxError < 1e-11：证明「松弛/焊接/重心混合」核心自 11-07 一字未动；
 *   ② 默认档基线 `fixtures/infinite-bary-baseline-default.json`（本轮新冻）→ maxError < 1e-11：
 *      冻结**当前**行为，未来任何非预期漂移立刻红。
 * 需要重新冻结（改默认口径时）：
 *   node tests/bary-prep.mjs --freeze        # 重写 default 基线；legacy 基线不碰（它是历史锚点）
 * ------------------------------------------------------------------------- */
const here = (p) => new URL(p, import.meta.url);
const LEGACY = here('./fixtures/infinite-bary-baseline.json');
const DEFAULT = here('./fixtures/infinite-bary-baseline-default.json');
const freeze = process.argv.includes('--freeze');
const legacyBase = JSON.parse(fs.readFileSync(LEGACY, 'utf8'));

function measure(base, buildOpts) {
  let maxError = 0, vertices = 0;
  for (const old of base) {
    const inf = buildInfinite({ N: old.N, rings: old.rings, passes: 12, ...buildOpts });
    for (const v of inf.verts) {
      const p = inf.versions.blend(v), o = old.p[v.id];
      if (!o) continue;
      maxError = Math.max(maxError, Math.hypot(p[0] - o[0], p[1] - o[1]));
      vertices++;
    }
    assert.equal(verify(inf).invalid, 0);
    assert.ok(inf.barycentricStats.prepared < inf.barycentricStats.queries);
  }
  return { maxError, vertices };
}

// ① legacy 锚点：areaPull 关 → 位置必须逐位回到 11-07
const legacy = measure(legacyBase, { areaPull: 0 });
assert.ok(legacy.maxError < 1e-11, `legacy 基线漂移 ${legacy.maxError}`);
console.log('PASS legacy 锚点（areaPull:0）', legacy.vertices, '顶点 max drift', legacy.maxError);

// ② 默认档冻结
if (freeze) {
  const out = legacyBase.map((old) => {
    const inf = buildInfinite({ N: old.N, rings: old.rings, passes: 12 });
    const max = inf.verts.reduce((m, v) => Math.max(m, v.id), 0);
    const p = new Array(max + 1).fill(null);
    for (const v of inf.verts) { const q = inf.versions.blend(v); p[v.id] = [q[0], q[1]]; }
    return { N: old.N, rings: old.rings, areaPull: inf.areaPull, p };
  });
  fs.writeFileSync(DEFAULT, JSON.stringify(out));
  console.log('FROZEN default 基线 →', DEFAULT.pathname, out.length, '组');
} else {
  const def = measure(JSON.parse(fs.readFileSync(DEFAULT, 'utf8')), {});
  assert.ok(def.maxError < 1e-11, `默认档基线漂移 ${def.maxError}`);
  console.log('PASS 默认档冻结（areaPull 0.85）', def.vertices, '顶点 max drift', def.maxError);
}
