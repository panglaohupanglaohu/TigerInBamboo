// r416 · 911913981731885056 f0002：黑菱形底板（五个贴片各垫一块旋转 45° 的纯黑菱形）。
// 原尺寸量具：过菱形中心的**行剖面** —— 底板宽 141 px、左右各 16 px 黑边 ⇒ 贴片 109 px ⇒ 141/109 = 1.2936。
// 这里只验几何换算（底板边长 / 贴片边长 / 对角半宽）与「不给底板就没有这层」的负对照。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const { SNAPSHOT_PLATE, snapshotPlateGeometry, createSnapshotPlate } = await import('../src/world/island-snapshot.js');

const MEASURED = 141 / 109;   // 片内实测

// ① 默认 inset 必须复现片内比例（误差 < 0.5%）
{
  const g = snapshotPlateGeometry(2);
  assert.equal(g.inset, SNAPSHOT_PLATE.inset);
  assert(Math.abs(g.scale - MEASURED) / MEASURED < .005, `默认档必须贴近片内 1.2936，实得 ${g.scale.toFixed(4)}`);
  assert(Math.abs(g.side - 2 * g.scale) < 1e-12);
  assert(Math.abs(g.halfDiag - g.side / Math.SQRT2) < 1e-12);
}

// ② inset 的物理含义：贴片外黑边 = inset × 底板边长（片内 16/141 = .1135）
{
  const inset = .1135, g = snapshotPlateGeometry(1, { inset });
  const rim = (g.side - 1) / 2;
  assert(Math.abs(rim / g.side - inset) < 1e-12, `黑边占比必须等于 inset：${(rim / g.side).toFixed(4)}`);
  assert(Math.abs(rim - 16 / 109) < .001, `1 单位贴片的黑边应 ≈ 0.1468（= 16/109 px，片内同一读数），实得 ${rim.toFixed(4)}`);
}

// ③ 单调性：inset 越大底板越大
{
  const a = snapshotPlateGeometry(1, { inset: .08 }), b = snapshotPlateGeometry(1, { inset: .2 });
  assert(a.side < b.side);
}

// ④ 真实网格：旋转 45° 的方块 ⇒ 包围盒对角 = side·√2；贴片（未转）对角 = 贴片边长·√2
{
  const THREE = await import('three');
  const patch = 2, mesh = createSnapshotPlate({ size: patch });
  mesh.geometry.computeBoundingBox();
  const bb = mesh.geometry.boundingBox;
  const w = bb.max.x - bb.min.x, h = bb.max.y - bb.min.y;
  const want = snapshotPlateGeometry(patch).side * Math.SQRT2;
  assert(Math.abs(w - want) < 1e-6 && Math.abs(h - want) < 1e-6, `包围盒应为 ${want.toFixed(4)}，实得 ${w.toFixed(4)}×${h.toFixed(4)}`);
  assert(Math.abs(w / (patch * Math.SQRT2) - MEASURED) < .005, `包围盒比必须贴近片内 1.2936：${(w / (patch * Math.SQRT2)).toFixed(4)}`);
  assert.equal(mesh.renderOrder, -1, '底板必须在贴片之下');
  assert(mesh.material.color.getHex() === SNAPSHOT_PLATE.color);
  // 顶点数保持 4（一个 quad，不是细分菱形）—— 底板是「一层」，不该变成几何噪声
  assert.equal(mesh.geometry.attributes.position.count, 4);
}

// ⑤ 非法参数
for (const bad of [{ inset: 0 }, { inset: .5 }, { inset: -.1 }, { inset: NaN }])
  assert.throws(() => snapshotPlateGeometry(1, bad), RangeError, `必须拒绝 ${JSON.stringify(bad)}`);
assert.throws(() => snapshotPlateGeometry(0), RangeError);
assert.throws(() => snapshotPlateGeometry(-1), RangeError);
assert.throws(() => createSnapshotPlate({ size: 0 }), RangeError);
console.log(`PASS plate scale ${snapshotPlateGeometry(2).scale.toFixed(4)} vs measured ${MEASURED.toFixed(4)}, rim = inset × side, bbox = side·√2, 4-vertex quad, invalid inputs rejected`);
