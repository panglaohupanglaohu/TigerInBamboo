// 第 60 批 voxelshadow → View：环境面板「烘焙太阳阴影」(setDebug('bakesun')) 把当前 sunDir 的逐顶点体素太阳阴影
// 烘进 WorldMesh.bakeLighting；关 = sunShadow:null，网格顶点色与从未开过逐位一致；改太阳方位会按新方向重烘。
import assert from 'node:assert/strict';
import * as F from './fixtures/g2-build.mjs';
const { View } = await import('../src/world/view.js');
const { WorldMesh } = await import('../src/world/worldmesh.js');
const THREE = await import('three');
const w = F.world('quad', 'town', 7);
const wm = new WorldMesh(w, { levelHeight: F.L });
const colors = () => { wm.rebuild(); return Array.from(wm.geometry.getAttribute('color').array); };
const base = colors();
// View 桩：只带 applyBakeSun / setSunPosition 读写的字段
const v = { worldMesh: wm, sunDir: new THREE.Vector3(13, 24, 17).normalize(), updateCamera() {}, applyBakeSun: View.prototype.applyBakeSun };
const apply = View.prototype.applyBakeSun, setSun = View.prototype.setSunPosition;
assert.equal(apply.call(v), false, '没开过 = 不动烘焙参数'); assert.equal(wm.builtVersion, w.version);
v.bakeSun = true; assert.equal(apply.call(v), true);
assert.deepEqual(wm.bakeLightingOptions.sunShadow.dir.map((x) => +x.toFixed(4)), v.sunDir.toArray().map((x) => +x.toFixed(4)));
const on = colors();
assert.equal(on.length, base.length, '只改顶点色，不改几何');
let darker = 0, brighter = 0, dSum = 0, bSum = 0, bMax = 0;
for (let i = 0; i < on.length; i++) { const d = on[i] - base[i]; if (d < -1e-6) { darker++; dSum -= d; } else if (d > 1e-6) { brighter++; bSum += d; bMax = Math.max(bMax, d); } }
assert.ok(darker > 0, '有顶点落进体素太阳阴影');
// 分块烘焙按影长加边，块边 bounce 采样域略变 → 极少数顶点有 <0.01 的抬亮；太阳阴影本身只压暗
assert.ok(bMax < .01 && dSum > 100 * bSum, `压暗为主 dSum=${dSum} bSum=${bSum} bMax=${bMax}`);
setSun.call(v, 200, 25);   // 低太阳、换方位 → 重烘
assert.deepEqual(wm.bakeLightingOptions.sunShadow.dir.map((x) => +x.toFixed(4)), v.sunDir.toArray().map((x) => +x.toFixed(4)));
const low = colors(); let diff = 0; for (let i = 0; i < low.length; i++) if (Math.abs(low[i] - on[i]) > 1e-6) diff++;
assert.ok(diff > 0, '太阳方位变了，阴影跟着变');
v.bakeSun = false; assert.equal(apply.call(v), true);
assert.equal(wm.bakeLightingOptions.sunShadow, null);
assert.deepEqual(colors(), base, '关掉后与从未开过逐位一致');
console.log('PASS r60 bake sun shadow view toggle', JSON.stringify({ verts: base.length / 3, darker, dSum: +dSum.toFixed(1), bMax: +bMax.toFixed(4), lowDiff: diff }));
