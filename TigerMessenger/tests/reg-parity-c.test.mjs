import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRegParityC, REG_PARITY_C_IDS, GAPS } from '../tools/refactor/reg-parity-c.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const parityPath = (id) => join(ROOT, 'TigerMessenger/src/scene-authoring/catalog/parity', `${id}.json`);
const readDoc = (id) => JSON.parse(readFileSync(parityPath(id), 'utf8'));
const strip = ({ generatedAt, ...rest }) => JSON.parse(JSON.stringify(rest));

const WRITTEN = [
  'grid.mixed-tri-quad',
  'grid.straight-runs',
  'life.birds-orbit',
  'life.butterflies-orbit',
  'life.butterfly-flock',
  'life.grass-cards',
  'lines.dark-contour',
  'lines.rim',
  'lines.grass-edge',
  'lines.grass-plot',
  'lines.loop-tint',
  'lines.paint-blotch',
  'lines.view-modes',
  'terrain.field-stripes',
  'terrain.final-rings',
];
const GAP_IDS = ['render.stroke-lines'];

test('组 C 16 个能力全部有去处：parity 文件或如实缺口', () => {
  assert.deepEqual([...REG_PARITY_C_IDS].sort(), [...WRITTEN].sort());
  assert.deepEqual(GAPS.map((g) => g.id).sort(), [...GAP_IDS].sort());
  assert.equal(new Set([...WRITTEN, ...GAP_IDS]).size, 16);
});

test('每个 parity 文件结构真实可查，不等指标都已登记', () => {
  for (const id of WRITTEN) {
    assert.ok(existsSync(parityPath(id)), `${id} 缺 parity 文件`);
    const doc = readDoc(id);
    assert.equal(doc.capability, id);
    assert.equal(doc.schemaVersion, 1);
    assert.equal(doc.parityVersion, 1);
    assert.equal(doc.generator, 'TigerMessenger/tools/refactor/reg-parity-c.mjs');
    assert.ok(['equivalent', 'diff-registered'].includes(doc.verdict), `${id} verdict=${doc.verdict}`);
    assert.ok(doc.original.length > 0 && doc.refactored.length > 0, `${id} 两侧文件不能为空`);
    for (const f of doc.original) {
      assert.ok(f.startsWith('townscaper-web/REACode/'), `${id} 原版路径 ${f}`);
      assert.ok(existsSync(join(ROOT, f)), `${id} 原版文件不存在 ${f}`);
    }
    for (const f of doc.refactored) assert.ok(existsSync(join(ROOT, f)), `${id} 重构文件不存在 ${f}`);
    assert.ok(doc.metrics.length > 0, `${id} metrics 为空`);
    const covered = new Set(doc.diffs.flatMap((d) => d.metrics ?? []));
    for (const m of doc.metrics) {
      if (m.equal === false) assert.ok(covered.has(m.id), `${id} 指标 ${m.id} 不等却未登记`);
    }
    for (const d of doc.diffs) for (const mid of d.metrics ?? []) assert.ok(doc.metrics.some((m) => m.id === mid), `${id} diff ${d.id} 指向不存在的指标 ${mid}`);
    const unequal = doc.metrics.some((m) => m.equal === false);
    assert.equal(doc.verdict, unequal || doc.diffs.length ? 'diff-registered' : 'equivalent', `${id} verdict 与指标不符`);
    assert.equal(doc.sameCriteriaEqual, doc.verdict === 'equivalent', `${id} sameCriteriaEqual 与 verdict 不符`);
  }
});

test('缺口能力不写 parity 文件', () => {
  for (const { id, reason } of GAPS) {
    assert.ok(!REG_PARITY_C_IDS.includes(id));
    assert.ok(reason && reason.length > 10, `${id} 缺口理由太短`);
    assert.ok(!existsSync(parityPath(id)), `${id} 不应有 parity 文件`);
  }
});

test('重新执行对拍与落盘一致（无漂移）', async () => {
  const { files, errors } = await buildRegParityC({ only: WRITTEN });
  assert.equal(Object.keys(errors).length, 0, JSON.stringify(errors));
  for (const id of WRITTEN) {
    const doc = files[`TigerMessenger/src/scene-authoring/catalog/parity/${id}.json`];
    assert.ok(doc, `${id} 未生成`);
    assert.deepEqual(strip(doc), strip(readDoc(id)));
  }
});
