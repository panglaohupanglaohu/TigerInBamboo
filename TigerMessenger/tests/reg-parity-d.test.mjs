import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRegParityD, REG_PARITY_D_IDS, GAPS } from '../tools/refactor/reg-parity-d.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const parityPath = (id) => join(ROOT, 'TigerMessenger/src/scene-authoring/catalog/parity', `${id}.json`);
const readDoc = (id) => JSON.parse(readFileSync(parityPath(id), 'utf8'));
const strip = ({ generatedAt, ...rest }) => JSON.parse(JSON.stringify(rest));

const WRITTEN = [
  'water.cascades', 'water.tideflat', 'water.waterline', 'water.icefringe', 'water.waterfall-ribbons',
  'ui.order-badge', 'ui.bind-chain', 'world.ladder-climb', 'world.occupancy-mask', 'world.cube-sphere', 'world.voxel-shell',
  'terrain.ground-patches', 'terrain.terrace-slabs', 'terrain.stepped-soft-slopes', 'terrain.quad-surface-nets', 'terrain.river-joint-rebuild',
  'fx.replay',
];
const GAP_IDS = ['object.scale-variety', 'object.yaw-variety', 'planet.light-ink-rim'];

test('组 D 20 个能力全部有归属：要么写 parity 文件，要么在 GAPS 里', () => {
  assert.deepEqual([...REG_PARITY_D_IDS].sort(), [...WRITTEN].sort());
  assert.deepEqual(GAPS.map((g) => g.id).sort(), [...GAP_IDS].sort());
  assert.equal(new Set([...WRITTEN, ...GAP_IDS]).size, 20);
});

test('每个写出的 parity 文件结构真实可查、不等指标全部登记', () => {
  for (const id of WRITTEN) {
    assert.ok(existsSync(parityPath(id)), `${id} 缺 parity 文件`);
    const doc = readDoc(id);
    assert.equal(doc.capability, id);
    assert.equal(doc.generator, 'TigerMessenger/tools/refactor/reg-parity-d.mjs');
    assert.ok(['equivalent', 'diff-registered'].includes(doc.verdict), `${id} verdict=${doc.verdict}`);
    assert.equal(doc.sameCriteriaEqual, doc.verdict === 'equivalent');
    assert.ok(doc.original.length > 0 && doc.refactored.length > 0, `${id} 两侧文件不能为空`);
    for (const f of doc.original) {
      assert.ok(f.startsWith('townscaper-web/REACode/'), `${id} 原版路径 ${f}`);
      assert.ok(existsSync(join(ROOT, f)), `${id} 原版文件不存在 ${f}`);
    }
    for (const f of doc.refactored) assert.ok(existsSync(join(ROOT, f)), `${id} 重构文件不存在 ${f}`);
    assert.ok(doc.metrics.length > 0, `${id} metrics 为空`);
    const covered = new Set(doc.diffs.flatMap((d) => d.metrics || []));
    for (const m of doc.metrics) {
      assert.equal(typeof m.equal, 'boolean', `${id}/${m.id} equal 非布尔`);
      if (!m.equal) assert.ok(covered.has(m.id), `${id}/${m.id} 不等但没有在 diffs 里登记`);
    }
    if (doc.verdict === 'diff-registered') assert.ok(doc.diffs.length > 0, `${id} 差异已登记但 diffs 为空`);
    if (doc.verdict === 'equivalent') assert.ok(doc.metrics.every((m) => m.equal), `${id} equivalent 却有不等指标`);
  }
});

test('无可比原版实现的能力不写 parity 文件', () => {
  for (const { id, reason } of GAPS) {
    assert.ok(!REG_PARITY_D_IDS.includes(id));
    assert.ok(reason && reason.length > 10, `${id} 缺口理由太短`);
    assert.ok(!existsSync(parityPath(id)), `${id} 不应有 parity 文件`);
  }
});

test('重新执行对拍与落盘一致（无漂移）', async () => {
  const { files, errors } = await buildRegParityD();
  assert.equal(Object.keys(errors).length, 0, JSON.stringify(errors));
  for (const id of WRITTEN) {
    const doc = files[`TigerMessenger/src/scene-authoring/catalog/parity/${id}.json`];
    assert.ok(doc, `${id} 未生成`);
    assert.deepEqual(strip(doc), strip(readDoc(id)), `${id} 重跑结果与文件不一致`);
  }
});
