// tests/town-growth.mjs — 1215642481162887168「整个项目放到水上」的生长时序核账。
// 片内（330 帧 / 9.94fps）小镇是从空水面**逐块**长出来的：0000–0002 纯水面、0003 起墙身整块出现、
// 0035 起钢腿码头往外接、0300 才稳定。本仓原来一次算完 → 新增 src/world/town-growth.js 回放。
// 这里断言的是「回放 == 一次性生成」以及「逐块从中心往外长」两条，不涉及渲染。
import assert from 'node:assert/strict';
import * as F from './fixtures/g2-build.mjs';
const { generateTown } = await import('../src/world/townDemo.js');
const { recordTownGrowth, replayTownGrowth, growthStats, interleaveGrowth } = await import('../src/world/town-growth.js');

const make = (kind = 'quad') => { const w = new F.World(F.grid(kind)); w.palette = F.PALETTES.town; return w; };
const bits = (w) => ({ solid: Array.from(w.solid), rock: Array.from(w.rock), color: Array.from(w.color) });
const solidCount = (w) => { let n = 0; for (const v of w.solid) if (v) n++; return n; };

for (const kind of ['quad', 'mixed']) {
  for (const seed of [7, 12345]) {
    /* ① 步骤表可复现且非空 ------------------------------------------------------ */
    const a = make(kind);
    const steps = recordTownGrowth(a, seed, 0);
    const b = make(kind);
    const again = recordTownGrowth(b, seed, 0);
    assert.deepEqual(steps, again, '同 seed 的步骤表必须逐字段相同');
    const st = growthStats(steps);
    assert.ok(st.total > 60, `步骤数太少：${st.total}`);
    assert.deepEqual(bits(a), bits(b), '同 seed 两次生成的 World 必须逐体素相同');

    /* ② 第一段是码头：先 fill(lv1)，不是房子 -------------------------------- */
    const firstFill = steps.find((s) => s.op === 'fill');
    assert.equal(firstFill.lv, 1, `第一笔写入应是 1 层码头，实测 lv=${firstFill.lv}`);
    const housesBeforeQuay = steps.slice(0, steps.findIndex((s) => s.lv >= 2));
    assert.ok(housesBeforeQuay.every((s) => s.op === 'color' || s.lv === 1), '房子必须晚于码头');

    /* ③ 逐块往外长：每个新码头格都与已实心格共边 ------------------------------ */
    const cells = a.grid.cells;
    const filled = new Set();
    let contiguous = 0, grows = 0;
    const counts = [];
    for (const s of steps) {
      if (s.op === 'fill' && !filled.has(s.id)) {
        const c = cells[s.id];
        const around = [...c.edgeNeighbors, ...c.cornerNeighbors];   // 片中也会沿格角长出来（环屋只共角）
        const touch = filled.size === 0 || around.some((id) => id >= 0 && filled.has(id));
        if (touch) contiguous++;
        grows++;
        filled.add(s.id);
        counts.push(filled.size);
      }
    }
    assert.ok(grows > 30, `生长格数太少：${grows}`);
    assert.equal(contiguous, grows, `有 ${grows - contiguous} 格是「凭空出现」，不是从已有岸线接出去的`);
    assert.deepEqual(counts, counts.slice().sort((x, y) => x - y), '生长计数必须单调');

    /* ④ 回放：逐步只增不减，终态与一次性生成逐体素一致 ------------------------ */
    const c1 = make(kind);
    c1.reset();
    let prev = 0, cursor = 0;
    for (let n = 1; n <= steps.length; n += Math.max(1, Math.floor(steps.length / 40))) {
      replayTownGrowth(c1, steps, n, cursor);
      cursor = n;
      const now = solidCount(c1);
      assert.ok(now >= prev, `第 ${n} 步后实心格从 ${prev} 掉到 ${now}`);
      prev = now;
    }
    replayTownGrowth(c1, steps, steps.length, cursor);
    const replay = make(kind);
    replay.reset();
    replayTownGrowth(replay, steps);
    const oneShot = make(kind);
    generateTown(oneShot, seed, 0);
    assert.deepEqual(bits(replay), bits(oneShot), '回放终态必须等于一次性生成');
    assert.deepEqual(bits(c1), bits(oneShot), '分段回放终态也必须等于一次性生成');

    /* ④b 按格重排（块整块出现）：终态不变、每格写入连续 ---------------------- */
    const inter = interleaveGrowth(steps);
    assert.equal(inter.length, steps.length, '重排不得丢步/加步');
    const seenDone = new Set();
    let prevId = -1;
    for (const s of inter) {
      if (s.id !== prevId) { assert.ok(!seenDone.has(s.id), `格 ${s.id} 的写入被拆成两段`); if (prevId >= 0) seenDone.add(prevId); prevId = s.id; }
    }
    const viaInter = make(kind);
    viaInter.reset();
    replayTownGrowth(viaInter, inter);
    assert.deepEqual(bits(viaInter), bits(oneShot), '按格重排回放的终态必须与一次性生成相同');

    console.log(`PASS ${kind}/seed ${seed}：${st.total} 步（fill ${st.fill} / solid ${st.solid} / color ${st.color}）· ` +
      `${st.cells} 格 · 码头 ${grows} 格全部共边/共角生长 · 回放终态 == 一次性生成`);
  }
}

/* ⑤ 空 World 起步：0 步 = 全空，1 步 = 只有一格码头（片内 0000–0002 的纯水面） ----- */
{
  const w = make('quad');
  const steps = recordTownGrowth(w, 7, 0);
  w.reset();
  assert.equal(solidCount(w), 0, '回放起点必须是空水面');
  replayTownGrowth(w, steps, 1, 0);
  assert.equal(solidCount(w), 1, '第 1 步只落一格');
  console.log('PASS 空水面起步：0 步 0 格 → 第 1 步 1 格');
}

/* ⑥ 不传 record 时行为不变（零回归） ---------------------------------------------- */
{
  const plain = make('quad');
  generateTown(plain, 7, 0);
  const rec = make('quad');
  recordTownGrowth(rec, 7, 0);
  assert.deepEqual(bits(plain), bits(rec), '记录开关不得改变生成结果');
  console.log('PASS 记录开关不改变生成结果');
}
