import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRegParityB, REG_PARITY_B_IDS, GAPS } from '../tools/refactor/reg-parity-b.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const parityPath = (id) => join(ROOT, 'TigerMessenger/src/scene-authoring/catalog/parity', `${id}.json`);
const readDoc = (id) => JSON.parse(readFileSync(parityPath(id), 'utf8'));
const strip = ({ generatedAt, ...rest }) => JSON.parse(JSON.stringify(rest));

// P3 组 B：16 个能力有原版可对拍，2 个原版无对应实现（如实保留缺口）
const EXPECTED_FILES = [
  'combat.ballistic-candidates',
  'combat.ballistic-lut',
  'combat.berth-schedule',
  'combat.poly-flow',
  'combat.crowd-fluid',
  'grid.halfedge-arrows',
  'debug.job-clock',
  'effects.blood-field',
  'grid.distcontour',
  'effects.decal-boil',
  'effects.planetatmo',
  'effects.skyfilm',
  'effects.splash-rings',
  'effects.vox-debug',
  'effects.birds',
  'effects.backlit-rim',
];
const EXPECTED_GAPS = ['combat.keyframe-rig', 'combat.melee-poses'];

test('组 B 清单：对拍能力与缺口能力各就各位', () => {
  assert.deepEqual([...REG_PARITY_B_IDS].sort(), [...EXPECTED_FILES].sort());
  assert.deepEqual(GAPS.map((g) => g.id).sort(), [...EXPECTED_GAPS].sort());
});

test('每个 parity 文件结构真实可查、不等指标全部登记', () => {
  for (const id of EXPECTED_FILES) {
    assert.ok(existsSync(parityPath(id)), `${id} 缺 parity 文件`);
    const doc = readDoc(id);
    assert.equal(doc.capability, id);
    assert.equal(doc.generator, 'TigerMessenger/tools/refactor/reg-parity-b.mjs');
    assert.ok(['equivalent', 'diff-registered'].includes(doc.verdict), `${id} verdict=${doc.verdict}`);
    assert.equal(doc.sameCriteriaEqual, doc.verdict === 'equivalent');
    assert.ok(doc.original.length > 0 && doc.refactored.length > 0, `${id} 两侧文件不能为空`);
    for (const f of doc.original) {
      assert.ok(f.startsWith('townscaper-web/REACode/'), `${id} 原版路径 ${f}`);
      assert.ok(existsSync(join(ROOT, f)), `${id} 原版文件不存在 ${f}`);
    }
    for (const f of doc.refactored) assert.ok(existsSync(join(ROOT, f)), `${id} 重构文件不存在 ${f}`);
    assert.ok(doc.metrics.length > 0, `${id} metrics 为空`);
    const ids = new Set(doc.metrics.map((m) => m.id));
    const covered = new Set(doc.diffs.flatMap((d) => d.metrics || []));
    for (const m of doc.metrics) {
      assert.equal(m.equal, JSON.stringify(m.original) === JSON.stringify(m.refactored), `${id}/${m.id} equal 与值不符`);
      if (!m.equal) assert.ok(covered.has(m.id), `${id}/${m.id} 不等却没在 diffs 里登记`);
    }
    for (const x of covered) assert.ok(ids.has(x), `${id} diffs 引用了不存在的指标 ${x}`);
    if (doc.verdict === 'equivalent') assert.equal(doc.diffs.length, 0, `${id} equivalent 不应有 diffs`);
    else assert.ok(doc.diffs.length > 0, `${id} diff-registered 但 diffs 为空`);
  }
});

test('已知残差如实登记：弹道烘表 8/77 差一档', () => {
  const doc = readDoc('combat.ballistic-lut');
  assert.equal(doc.verdict, 'diff-registered');
  assert.ok(doc.metrics.some((m) => !m.equal));
  assert.ok(doc.diffs.some((d) => /8\/77/.test(d.note || '')), '残差 8/77 必须写进 diffs');
});

test('无原版对应实现的能力不写 parity 文件', () => {
  for (const { id, reason } of GAPS) {
    assert.ok(!REG_PARITY_B_IDS.includes(id));
    assert.ok(reason && reason.length > 10, `${id} 缺口理由太短`);
    assert.ok(!existsSync(parityPath(id)), `${id} 不应有 parity 文件`);
  }
});

test('重新执行对拍与落盘一致（无漂移）', { timeout: 600_000 }, async () => {
  const { files, errors } = await buildRegParityB();
  assert.equal(Object.keys(errors).length, 0, JSON.stringify(errors));
  for (const id of EXPECTED_FILES) {
    const doc = files[`TigerMessenger/src/scene-authoring/catalog/parity/${id}.json`];
    assert.ok(doc, `${id} 未生成`);
    assert.deepEqual(strip(doc), strip(readDoc(id)), `${id} 重跑与文件不一致`);
  }
});
