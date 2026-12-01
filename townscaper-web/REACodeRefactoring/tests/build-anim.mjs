// R57 build 组：buildanim（帖子 818857408848130048 / 806856212260278272 / 802 建造回放）——五趟分批、rebuild 模式 flush、按面积加权的增长曲线。
import assert from 'node:assert/strict';
import * as BA from '../src/build/build-anim.js';
import { CAPS } from '../src/capabilities/r57-build.js';
import { testWorld, runLayer } from './r57-build-helpers.mjs';

// 五趟顺序：底板 → 墙 → 盖板 → 第二批 → 浪花；前两趟流式、后面整批提交。
assert.deepEqual(BA.PASSES.map((p) => p.key), ['plate', 'walls', 'decks', 'batch', 'foam']);
assert.deepEqual(BA.PASSES.map((p) => p.mode), ['stream', 'stream', 'flush', 'flush', 'flush']);
assert.ok(BA.WEIGHT.trim > BA.WEIGHT.deck && BA.WEIGHT.deck > BA.WEIGHT.wall);

const town = BA.makeTown(7), plan = BA.planBuild(town.modules);
assert.equal(plan.order.length, town.modules.length);
for (let i = 1; i < plan.order.length; i++) assert.ok(plan.order[i].passIndex >= plan.order[i - 1].passIndex, '模块按趟排序');
assert.ok(plan.counts.every((n) => n > 0), '五趟都有模块');

// rebuild：先开顶（墙在长、盖板没下），最后才露浪花，结束时 100%。
const st = BA.createBuild(plan, { duration: 3 });
let sawOpen = false, foamBeforeEnd = false;
for (let i = 0; i < 60 * 4; i++) {
  BA.stepBuild(st, 1 / 60);
  if (BA.isOpenTop(st)) sawOpen = true;
  if (BA.foamVisible(st) && BA.areaPct(st) < 99) foamBeforeEnd = true;
}
assert.ok(sawOpen, '有一段开顶期');
assert.ok(!foamBeforeEnd, '浪花最后才出现');
assert.equal(Math.round(BA.areaPct(st)), 100);

// 曲线：分趟加权比「每模块等量」和「线性」都更贴 818 实测。
const M = BA.MEASURED[818857408848130048];
const pass = BA.compareCurve(plan, M, 3).rms, equal = BA.compareCurve(plan, M, 3, { baseline: 'equal' }).rms, linear = BA.compareCurve(plan, M, 3, { baseline: 'linear' }).rms;
assert.ok(pass < equal && pass < linear, `rms pass ${pass.toFixed(1)} < equal ${equal.toFixed(1)} / linear ${linear.toFixed(1)}`);

// 调色走最短色相弧：13° 与 259° 的中点在 −44°，不是 136°。
assert.equal(BA.mixPalette(BA.PALETTES.terracotta, BA.PALETTES.lilac, 0.5).h, -44);

// 接 World：每格陆地一块底板，楼格有墙/盖板，岸边有浪花。
const w = testWorld(), mods = BA.worldBuildModules(w);
const byPass = (k) => mods.modules.filter((m) => m.pass === k).length;
assert.ok(byPass('plate') > 100 && byPass('walls') >= 25 * 2 && byPass('decks') >= 25 && byPass('foam') > 0);
const wplan = BA.planBuild(mods.modules);
assert.ok(wplan.counts.every((n) => n > 0));

const cap = CAPS.find((c) => c.meta.id === 'build.buildanim');
assert.equal(cap.match(w, {}, {}).length, 1);
const { layer, meshes } = await runLayer('build-anim', w, 240);
assert.ok(layer.count > 0 && meshes.length > 0);
layer.dispose();
console.log('build-anim ok', { rms: { pass: +pass.toFixed(2), equal: +equal.toFixed(2), linear: +linear.toFixed(2) }, modules: mods.modules.length });
