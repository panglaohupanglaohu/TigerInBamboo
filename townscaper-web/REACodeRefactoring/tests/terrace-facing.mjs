// 815236105079398400 · 台地剖面「实际网格」口径的纯逻辑验收（r275 补）
//
// 该条旧 note 的残差是「未含变形坡面/洞内/悬垂面积」。本轮把它拆成两件可测的事：
//   ① 变形坡面 = 真实三角倾角落在 soft 桶（meshSlopeProfile 已有，这里验它真能认出斜顶）；
//   ② 悬垂/洞内 = 墙四边形里朝下（under）与朝上（up）的面积（本轮新增 wallFacingProfile）。
// 合成面必须给出解析值，否则「测出来 0」可能只是量具坏了。
import assert from 'node:assert/strict';
import { meshSlopeProfile, wallFacingProfile, terraceProfile, plateauRuns, stepDropArea } from '../src/core/terrace-profile.js';
import { World } from '../src/core/world.js';
import { buildSquareGrid } from '../src/core/grid.js';

// A. 斜顶三角：水平抬高 0.5 个单位 → 倾角 atan(0.5/1)=26.57°，必须落 soft 桶（3°≤x<40°）
const tilted = { tops: [{ t: [[0, 0, 0], [1, 0, 0], [0, 0.5, 1]] }], walls: [] };
const flatTop = { tops: [{ t: [[0, 0, 0], [1, 0, 0], [0, 0, 1]] }], walls: [] };
const sTilt = meshSlopeProfile(tilted), sFlat = meshSlopeProfile(flatTop);
assert.ok(sTilt.top.soft > 0, '斜顶未落 soft 桶：' + JSON.stringify(sTilt.top));
assert.ok(Math.abs(sTilt.maxTopDeg - 26.565) < 0.01, '斜顶倾角 ' + sTilt.maxTopDeg.toFixed(3));
assert.equal(sFlat.top.flat > 0 && sFlat.top.soft === 0, true, '平顶被误判成 soft');
assert.equal(sTilt.softShare, 1, '斜顶 softShare 应为 1');

// B. 墙面朝向：解析四面 → side（竖直）/ under（朝下）/ up（朝上）各一面，面积各 1
const wall = (q) => ({ q });
const surf = {
  tops: [{ t: [[0, 0, 0], [1, 0, 0], [0, 0, 1]] }],
  walls: [
    wall([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]),          // 竖直面 → side
    wall([[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]]),          // 水平朝上 → up
    wall([[0, 1, 0], [1, 1, 0], [1, 0, 0], [0, 0, 0]]),          // 同一竖直面反向绕 → side（反向不改朝向分类）
    wall([[0, 2, 0], [1, 2, 0], [1, 2, 1], [0, 2, 1]].reverse()),// 水平面反向绕 → under
  ],
};
const face = wallFacingProfile(surf);
assert.equal(face.total, 4, 'wallFacingProfile total ' + face.total);
assert.equal(face.side, 2, 'side ' + face.side);
assert.equal(face.up, 1, 'up ' + face.up);
assert.equal(face.under, 1, 'under ' + face.under);
assert.equal(face.overhangFaces, 1, 'overhangFaces ' + face.overhangFaces);
assert.equal(face.underShare, 0.25, 'underShare ' + face.underShare);
assert.throws(() => wallFacingProfile({}), RangeError, '缺 walls 应抛 RangeError');

// C. 真实 World 的四个诊断仍互不越界（本轮只加量具，不改既有口径）
const world = new World(buildSquareGrid({ radius: 2 }));
for (const c of world.cells) { world.rock[c.id] = 2; world.solid[c.id] = 2; }
const hi = world.cells[0];
world.rock[hi.id] = world.solid[hi.id] = 4;
world.touch();
const prof = terraceProfile(world, { levelHeight: 1 });
const runs = plateauRuns(world);
const drop = stepDropArea(world, { minStep: 2, height: 'ground' });
assert.ok(prof.patches.length >= 2, '阶地未分成多片');
assert.equal(runs.count >= 2, true, '同高片应 ≥2');
assert.equal(drop.edges > 0, true, '阶差边应 >0');
assert.equal(drop.byDrop[2] > 0, true, '两层级差边应 >0');
assert.equal(prof.logicalColumnsOnly, true, '逻辑列口径标记丢失');

console.log('PASS terrace facing/slope 量具（斜顶 26.565° 落 soft、墙面 side/under/up 解析 2/1/1、真实 World 四诊断不越界）');
