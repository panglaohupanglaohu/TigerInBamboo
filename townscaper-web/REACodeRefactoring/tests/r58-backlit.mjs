// 第 58 批 c1：原版 engine/backlit.js → R src/core/backlit-rim.js（经 src/world/outline.js 并列导出）。
// 1751945034851570056「adding another inverted mesh outline layer that shows up when looking into the sun」。
import assert from 'node:assert/strict';
import { loadThree, worldGeometry } from './r58-c1-helpers.mjs';
const THREE = await loadThree();
const { createBacklitRim: REF } = await import('../../REACode/engine/backlit.js');
const { createBacklitRim, backlitRimTerm, BACKLIT } = await import('../src/world/outline.js');

const src = new THREE.Mesh(await worldGeometry(), new THREE.MeshBasicMaterial());
const a = REF(src), b = createBacklitRim(src);
const strip = (s) => s.replace(/\/\/[^\n]*/g, '').replace(/\s+/g, '');
assert.equal(strip(b.mesh.material.vertexShader), strip(a.mesh.material.vertexShader), '顶点着色器（沿法线外扩）与原版一致');
assert.equal(strip(b.mesh.material.fragmentShader), strip(a.mesh.material.fragmentShader), '片元着色器（intoSun·away·graze）与原版一致');
for (const k of ['side', 'blending', 'depthWrite', 'transparent']) assert.equal(b.mesh.material[k], a.mesh.material[k], k);
assert.equal(b.mesh.material.side, THREE.BackSide, '反向外壳只画背面');
for (const k of ['uWidth', 'uStrength', 'uBias']) assert.equal(b.mesh.material.uniforms[k].value, a.mesh.material.uniforms[k].value, k);
assert.ok(b.mesh.material.uniforms.uSun.value.equals(a.mesh.material.uniforms.uSun.value), '太阳方向归一');
assert.equal(b.mesh.geometry, src.geometry, '复用源几何（一次额外 draw call）');
assert.equal(b.mesh.renderOrder, 3); assert.equal(b.mesh.frustumCulled, false); assert.equal(b.mesh.userData.isBacklitRim, true);
// 颜色：R 不转线性；convertSRGB 档与原版逐位一致
assert.ok(b.mesh.material.uniforms.uColour.value.equals(new THREE.Color('#ffd9a8')));
assert.ok(createBacklitRim(src, { convertSRGB: true }).mesh.material.uniforms.uColour.value.equals(a.mesh.material.uniforms.uColour.value));
b.setSun(new THREE.Vector3(0, 0, 2)); assert.deepEqual(b.mesh.material.uniforms.uSun.value.toArray(), [0, 0, 1]);
b.setStrength(3); assert.equal(b.mesh.material.uniforms.uStrength.value, 3);
// 片元项的 JS 镜像：迎着太阳 + 背光 + 掠射 → 有边；背对太阳看 → 0
const s = BACKLIT.sunDir;
const into = backlitRimTerm([-0.6, 0.1, -0.78], [-0.5, -0.3, -0.5], s);
assert.ok(into.intoSun > 0.9 && into.rim > BACKLIT.discard, `逆光时出边 ${into.rim}`);
assert.equal(backlitRimTerm([-0.6, 0.1, -0.78], [0.5, 0.7, 0.5], s).rim, 0, '顺光看不出边');
assert.equal(backlitRimTerm([0.5, 0.7, 0.5], [-0.5, -0.3, -0.5], s).away, 0, '迎光面不出边');
const g1 = backlitRimTerm([1, 0, 0], [0, 0, -1], [0, 0, 1]).graze, g2 = backlitRimTerm([0.6, 0, -0.8], [0, 0, -1], [0, 0, 1]).graze;
assert.ok(g1 === 1 && g2 < g1, '掠射角最强');
a.dispose(); b.dispose();
console.log('r58-backlit ok', into);
