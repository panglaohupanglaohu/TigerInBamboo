// r419: 911913981731885056 —— 光圈颗粒是**暗点**（减色），不是亮颗粒（加色）。
// 片内依据：f0006 原尺寸 568×448，黑描边外 2–8 px 处散着直径 3–5 px 的近黑小圆点、间距 8–12 px，
// 落在周围是亮雾/亮海的那一片上 ⇒ 只能乘暗，不能加亮（r415/r418 的加色层降到 0 也只是「不发光」）。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const { haloDarkDotField, haloDarkDotStats, DARK_DOTS_F0006 } = await import('../src/world/island-snapshot.js');

const N = 64;
// 一个居中的实心圆盘（半径 14），外面一圈是「雾」
const mask = new Float32Array(N * N);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (Math.hypot(x - 32, y - 32) <= 14) mask[y * N + x] = 1;

// 独立算一遍「离实心几个纹素」，不复用实现里的 BFS
const dist = new Int16Array(N * N).fill(-1);
let q = [];
for (let i = 0; i < N * N; i++) if (mask[i] >= .5) { dist[i] = 0; q.push(i); }
for (let d = 1; d <= 4; d++) {
  const nx = [];
  for (const i of q) {
    const x = i % N, y = (i / N) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= N || Y >= N) continue;
      const j = Y * N + X; if (dist[j] >= 0) continue; dist[j] = d; nx.push(j);
    }
  }
  q = nx;
}

const BAND = 3, STRENGTH = .65;
const f = haloDarkDotField(N, { dots: .4, seed: 911913, dot: 2, band: BAND, strength: STRENGTH, mask });
const st = haloDarkDotStats(f, { strength: STRENGTH });

// ① 点必须真的变暗，且乘数就是 1-strength（不是「比别处亮」）
assert(st.dots > 0, `必须落点（实测 ${st.dots}）`);
assert(st.dotPixels > 40, `点像素太少：${st.dotPixels}`);
assert(Math.abs(st.meanMul - (1 - STRENGTH)) < 1e-6, `点内乘数应为 ${1 - STRENGTH}，实测 ${st.meanMul}`);
assert(Math.abs(st.minMul - (1 - STRENGTH)) < 1e-6, `最小乘数应为 ${1 - STRENGTH}，实测 ${st.minMul}`);
// ② 点外严格 1.0（乘法下不动）
assert.equal(st.outsideChanged, 0, `点外不许被动：${st.outsideChanged} 像素`);

// ③ 每一粒都必须落在 band 环带里（1..band），不落在实心内、也不落在雾的更外侧
let outOfBand = 0, inSolid = 0;
for (let i = 0; i < f.length; i++) {
  if (f[i] >= 1 - 1e-6) continue;
  if (mask[i] >= .5) inSolid++;
  if (!(dist[i] >= 1 && dist[i] <= BAND)) outOfBand++;
}
assert.equal(outOfBand, 0, `点越出环带 ${outOfBand} 像素`);
assert.equal(inSolid, 0, `点落在实心轮廓内 ${inSolid} 像素`);

// ④ strength=0 必须逐位不变（关档可逆）
const zero = haloDarkDotField(N, { dots: .4, seed: 911913, dot: 2, band: BAND, strength: 0, mask });
assert(zero.every((v) => v === 1), 'strength=0 必须全 1');

// ⑤ 抽签是确定性的：同参同结果，换 seed 换布局
const a = haloDarkDotField(N, { dots: .4, seed: 7, dot: 2, band: BAND, strength: STRENGTH, mask });
const b = haloDarkDotField(N, { dots: .4, seed: 7, dot: 2, band: BAND, strength: STRENGTH, mask });
assert.deepEqual(Array.from(a), Array.from(b), '同 seed 必须逐位一致');
const c = haloDarkDotField(N, { dots: .4, seed: 8, dot: 2, band: BAND, strength: STRENGTH, mask });
assert.notDeepEqual(Array.from(a), Array.from(c), '换 seed 必须换布局');

// ⑥ 密度单调：dots 越大粒数越多
const loose = haloDarkDotStats(haloDarkDotField(N, { dots: .6, seed: 911913, dot: 2, band: BAND, strength: STRENGTH, mask }));
const tight = haloDarkDotStats(haloDarkDotField(N, { dots: .15, seed: 911913, dot: 2, band: BAND, strength: STRENGTH, mask }));
assert(loose.dots > tight.dots, `密度应单调：${tight.dots} → ${loose.dots}`);

// ⑦ 参数校验
for (const bad of [{ strength: 2 }, { dot: 0 }, { band: 0 }, { dots: 0 }, { dots: 1.5 }]) {
  assert.throws(() => haloDarkDotField(N, { dots: .3, seed: 1, dot: 2, band: 3, strength: .5, mask, ...bad }), RangeError);
}

// ⑧ f0006 实测预设：每岛约 3 粒（原帧 11 粒/5 岛为下限）、点内乘数 .18、点外不动
{
  const sq = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (Math.max(Math.abs(x - 32), Math.abs(y - 32)) <= 14) sq[y * N + x] = 1;
  let sum = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const s = haloDarkDotStats(haloDarkDotField(N, { ...DARK_DOTS_F0006, seed, mask: sq }), { strength: DARK_DOTS_F0006.strength });
    assert.equal(s.outsideChanged, 0);
    if (s.dots) assert(Math.abs(s.meanMul - .18) < 1e-3, `点内乘数应为 .18：${s.meanMul}`);
    sum += s.dots;
  }
  assert(sum / 60 >= 2 && sum / 60 <= 4, `f0006 预设每岛应 2–4 粒：${sum / 60}`);
}

console.log('snapshot-dark-dots-r419 PASS', JSON.stringify({ ...st, loose: loose.dots, tight: tight.dots, outOfBand, inSolid }));
