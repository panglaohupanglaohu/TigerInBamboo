import test from 'node:test';
import assert from 'node:assert/strict';
import { blockSlots, ringSlots, assignSlots, claimCells, surrounded, formSquad, turnToward, fitToCell } from '../src/world/vikings/squadFormation.js';

const minNN = (pts) => Math.min(...pts.map((p, i) => Math.min(...pts.filter((_, j) => j !== i).map((q) => Math.hypot(p.x - q.x, p.z - q.z)))));
const extent = (pts) => Math.max(...pts.map((p) => Math.hypot(p.x, p.z)));

test('12 人方阵：紧凑（能放进一格）且不小于身体直径', () => {
  const s = blockSlots(12, 0.7, { spacing: 0.12 });
  assert.equal(s.length, 12);
  assert.ok(minNN(s) >= 0.11 * 0.98, `minNN ${minNN(s)}`);
  assert.ok(extent(s) < 0.26, `extent ${extent(s)}`);   // 旧 6×2 横线半宽 0.21+、纵深只有 0.1
  const ranks = new Set(s.map((p) => p.rank));
  assert.ok(ranks.size >= 3, '至少三排，不是细长横线');
});

test('就近分配：换朝向时总挪动距离不比按序号分配大', () => {
  const center = { x: 0, z: 0 };
  const members = blockSlots(12, 0, { spacing: 0.12, jitter: 0 }).map((p) => ({ x: p.x, z: p.z }));
  const next = blockSlots(12, Math.PI, { spacing: 0.12, jitter: 0 });
  const cost = (slots) => members.reduce((s, u, i) => s + Math.hypot(slots[i].x - u.x, slots[i].z - u.z), 0);
  assert.ok(cost(assignSlots(members, next, center)) < cost(next) * 0.6);
});

test('一队一格：三队想去同一格时各占不同的相邻格', () => {
  const cells = [];
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) cells.push({ id: `${i},${j}`, cx: i * 0.4, cz: j * 0.4 });
  const want = cells.find((c) => c.id === '0,0');
  const out = claimCells([want, want, want], cells, { face: 0 });
  assert.equal(new Set(out.map((c) => c.id)).size, 3);
  assert.equal(out[0], want);
  assert.ok(out.slice(1).every((c) => c.cz <= 0.01), '后两队落在面朝方向的身后一侧');
});

test('两面受敌转圆阵，弓队不转', () => {
  const foes = [{ x: 0.5, z: 0 }, { x: -0.5, z: 0.1 }, { x: 0, z: 0.6 }, { x: 0.1, z: -0.5 }];
  assert.ok(surrounded({ x: 0, z: 0 }, foes));
  const m = Array.from({ length: 8 }, (_, i) => ({ x: i * 0.01, z: 0 }));
  assert.equal(formSquad(m, { face: 0, center: { x: 0, z: 0 }, foes }).shape, 'ring');
  assert.equal(formSquad(m, { face: 0, center: { x: 0, z: 0 }, foes, kind: 'bow' }).shape, 'block');
  assert.ok(minNN(ringSlots(8, 0, { spacing: 0.12 })) >= 0.11);
});

test('朝向缓转：一次最多转 0.5 弧度，绕最短方向', () => {
  assert.equal(turnToward(0, 3), 0.5);
  assert.ok(Math.abs(turnToward(3, -3) - (3 + 2 * Math.PI - 6)) < 1e-9);
});

test('收进格子：阵位整体缩进不规则四边形格内，避免在格边抖动', () => {
  const cell = { cx: 0, cz: 0, pts: [{ x: -0.2, z: -0.18 }, { x: 0.21, z: -0.2 }, { x: 0.19, z: 0.2 }, { x: -0.18, z: 0.19 }] };
  const s = fitToCell(blockSlots(12, 0.4, { spacing: 0.12 }), cell, 0.03);
  assert.ok(extent(s) < 0.2);
  const wide = blockSlots(4, 0, { spacing: 0.05 });
  assert.deepEqual(fitToCell(wide, cell, 0.03), wide, '本来就在格内的不动');
});
test('龙纛人字阵：一骑领纛，八对分翼，一骑压后',async()=>{
 const {cavalrySlots}=await import('../src/world/vikings/squadFormation.js');
 const {slots,banner}=cavalrySlots(18,0,'chevron');
 assert.equal(banner,0);
 assert.equal(slots.length,18);
 assert.equal(slots[17].x,0);
 for(let i=1;i<=15;i+=2){
  assert.equal(slots[i].x,-slots[i+1].x);
  assert.equal(slots[i].z,slots[i+1].z);
  assert.ok(slots[i].z<slots[i-1].z);
 }
});
