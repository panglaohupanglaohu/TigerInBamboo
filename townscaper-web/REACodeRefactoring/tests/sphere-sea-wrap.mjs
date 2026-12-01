/**
 * 1768627849529893109 · 球面海面/岸带贴球 + 径向 up（r285）
 * 纯逻辑口径锁：岸带弯到球上后 |p-center| = R + y、球壳顶点严格在半径 R 上、
 * radialUp 在球面侧壁给出 1（世界 +Y 给 0）、大半径时退化成平面口径。
 */
import assert from 'node:assert/strict';
import { makeWrapPatch, bendPositions, bendNormals, radialUp, upClassDiff } from '../src/sphere/sphere-wrap.js';

const R = 8, patch = makeWrapPatch({ R });
const center = [0, -R, 0];
const rad = (p) => Math.hypot(p[0] - center[0], p[1] - center[1], p[2] - center[2]);

// A. 岸带（skirt 内圈 y=0 / 外圈抬升 y=0.075，沿岸环 24 段）贴球后径向恒等式
{
  const segs = 24, inner = [], outer = [], arr = [];
  for (let i = 0; i < segs; i++) {
    const t = (i / segs) * Math.PI * 2, x = 3.1 * Math.cos(t), z = 3.1 * Math.sin(t);
    inner.push([x, 0, z]); outer.push([x * 1.06, 0.075, z * 1.06]);
    arr.push(x, 0, z, x * 1.06, 0.075, z * 1.06);        // 三角带：内圈点、外圈点交替
  }
  const bent = bendPositions(new Float32Array(arr), patch);
  let maxErr = 0;
  for (let i = 0; i < segs; i++) {
    const a = [bent[i * 6], bent[i * 6 + 1], bent[i * 6 + 2]];
    const b = [bent[i * 6 + 3], bent[i * 6 + 4], bent[i * 6 + 5]];
    maxErr = Math.max(maxErr, Math.abs(rad(a) - R), Math.abs(rad(b) - (R + 0.075)));
  }
  assert.ok(maxErr < 1e-5, '岸带径向恒等式，最大偏差 ' + maxErr);
  // 岸线（同一 (x,z) 在内外圈各出现一次 ⇒ 首尾闭合段必须贴到同一点）
  const closed = bendPositions(new Float32Array([3.1, 0, 0, 3.1, 0, 0]), patch);
  assert.ok(Math.abs(closed[0] - closed[3]) + Math.abs(closed[1] - closed[4]) + Math.abs(closed[2] - closed[5]) === 0, '同平面坐标必贴同一点');
  console.log(`PASS A 岸带贴球：${segs} 段内外圈 maxΔ=${maxErr.toExponential(2)}（内圈 = R、外圈 = R+0.075）`);
}

// B. 海面壳口径：整颗球都是水 ⇒ 顶点严格在 R 上，覆盖全天（经度一圈 + 两极）
{
  const W = 128, H = 64;                                  // 与 view.js 的 SphereGeometry(R,128,64) 同参
  let maxErr = 0, minY = Infinity, maxY = -Infinity, n = 0;
  for (let iy = 0; iy <= H; iy++) {
    const phi = (iy / H) * Math.PI;                       // 0 = 北极
    for (let ix = 0; ix <= W; ix++) {
      const th = (ix / W) * Math.PI * 2;
      const p = [R * Math.sin(phi) * Math.cos(th), -R + R * Math.cos(phi), R * Math.sin(phi) * Math.sin(th)];
      maxErr = Math.max(maxErr, Math.abs(rad(p) - R));
      minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); n++;
    }
  }
  assert.ok(maxErr < 1e-9, '壳顶点径向残差 ' + maxErr);
  assert.ok(Math.abs(maxY - 0) < 1e-9, '北极恰在海平面 y=0（与平面原点同位），实得 ' + maxY);
  assert.ok(Math.abs(minY + 2 * R) < 1e-9, '南极在 y=-2R，实得 ' + minY);
  assert.equal(n, (W + 1) * (H + 1), '顶点数 = (宽段+1)×(高段+1)');
  console.log(`PASS B 海面壳：${n} 顶点 maxΔ=${maxErr.toExponential(1)}，y 从 0 到 ${minY}（整颗球）`);
}

// C. radialUp：北极顶面 = 1；东侧壁径向法线 = 1 而世界 +Y = 0；球心方向朝下 = -1
{
  const top = [0, 0, 0], nTop = [0, 1, 0];
  assert.ok(Math.abs(radialUp(nTop, top, R) - 1) < 1e-12, '北极顶面径向 up = 1');
  // 赤道点（沿 +x 走 90°）：位置 (R,-R,0)，侧壁法线 = (1,0,0)
  const eq = [R, -R, 0], nWall = [1, 0, 0];
  assert.ok(Math.abs(radialUp(nWall, eq, R) - 1) < 1e-12, '赤道侧壁径向 up = 1，实得 ' + radialUp(nWall, eq, R));
  assert.equal(nWall[1], 0, '同一法线的世界 +Y 分量 = 0（旧口径判成侧壁/水平面）');
  assert.ok(Math.abs(radialUp([0, -1, 0], top, R) + 1) < 1e-12, '北极点朝球心（法线 -Y）= -1');
  console.log('PASS C radialUp：顶面 1.000 / 赤道侧壁 1.000（旧世界口径 0.000）/ 朝球心 -1.000');
}

// D. upClassDiff：只数「径向过阈值、世界不过」的那些，且均值随球面弯下去
{
  const pos = [], nrm = [];
  const push = (p, n) => { pos.push(...p); nrm.push(...n); };
  push([0, 0, 0], [0, 1, 0]);                       // 北极顶面：两边都过
  push([R, -R, 0], [1, 0, 0]);                      // 赤道侧壁：径向过、世界不过 → flipAbove
  push([0, -R, R], [0, 0, 1]);                      // 另一侧壁：同上
  push([0, -2 * R, 0], [0, -1, 0]);                 // 南极外侧：径向过、世界不过
  const d = upClassDiff(new Float32Array(pos), new Float32Array(nrm), { R });
  assert.equal(d.vertices, 4);
  assert.equal(d.radialAbove, 4, '四个点的径向 up 都 > 0.8');
  assert.equal(d.worldAbove, 1, '世界 +Y>0.8 只有北极那一个');
  assert.equal(d.flipAbove, 3, '翻类（径向过 / 世界不过）= 3');
  assert.equal(d.flipBelow, 0, '没有「世界过 / 径向不过」的方向（球面外侧不会）');
  const flat = upClassDiff(new Float32Array(pos), new Float32Array(nrm), { R: 1e7 });
  assert.ok(Math.abs(flat.meanRadialUp - 0) < 1e-4, 'R→大 时径向 up 退化到 ≈ 世界 +Y 均值（4 点 1,0,0,-1 ⇒ 0），实得 ' + flat.meanRadialUp);
  console.log(`PASS D upClassDiff：radial>0.8 ${d.radialAbove} vs world>0.8 ${d.worldAbove}，翻类 ${d.flipAbove}+${d.flipBelow}，mean radial ${d.meanRadialUp.toFixed(3)}；R=1e7 退化为平面口径 ${flat.meanRadialUp.toExponential(1)}`);
}

// E. 平顶面在任意经度都该判「朝上」：旧口径（换基后法线世界 Y = cos θ）会把它判成斜坡
{
  const d = [0.5, 2, 4, 6, 7.5];                          // 平面 x 位移 ⇒ 与极点的球面角 = d/R
  let worstRadial = 0, worstWorld = 0;
  for (const x of d) {
    const pos = new Float32Array([x, 0, 0]);
    const bentN = bendNormals(pos, new Float32Array([0, 1, 0]), patch);
    const bentP = bendPositions(pos, patch);
    const up = radialUp([bentN[0], bentN[1], bentN[2]], [bentP[0], bentP[1], bentP[2]], R);
    worstRadial = Math.max(worstRadial, Math.abs(up - 1));
    worstWorld = Math.min(worstWorld, bentN[1]);          // 旧口径 = 换基后法线的世界 Y
  }
  assert.ok(worstRadial < 1e-5, '平顶面在 5 个经度上径向 up 恒 = 1，最大偏差 ' + worstRadial);
  const ang = Math.asin(7.5 / R) * 180 / Math.PI;
  assert.ok(worstWorld < 0.98, '旧口径在 |x|=7.5（≈' + ang.toFixed(1) + '°）处把平顶判成坡：法线 Y 最低 ' + worstWorld.toFixed(4));
  console.log(`PASS E 平顶面：5 个经度径向 up 恒 1（maxΔ=${worstRadial.toExponential(1)}）；旧口径法线 Y 最低 ${worstWorld.toFixed(4)}（x=7.5 ≈ ${ang.toFixed(1)}°，即被判成坡而不是顶）`);
}

console.log('ALL PASS · 5 组（岸带贴球 / 海面壳 / radialUp / upClassDiff / 退化）');
