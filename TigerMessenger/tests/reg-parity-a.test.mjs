import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRegParityA, REG_PARITY_A_IDS, GAPS } from '../tools/refactor/reg-parity-a.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const parityPath = (id) => join(ROOT, 'TigerMessenger/src/scene-authoring/catalog/parity', `${id}.json`);
const readDoc = (id) => JSON.parse(readFileSync(parityPath(id), 'utf8'));
const strip = ({ generatedAt, ...rest }) => JSON.parse(JSON.stringify(rest));

const WRITTEN = [
  'build.tower-crown', 'build.lighthouse-site', 'build.loop-support', 'build.candles', 'build.italian-wires', 'build.lightcap',
  'build.stilts', 'build.timberframe', 'build.lsystem-dragon', 'build.buildanim', 'build.backyard', 'build.mesh-merge',
  'build.module-census', 'build.palette-author', 'build.texture-slots', 'asset.uv-tight-pack',
];
const GAP_IDS = ['build.multitile-tower'];

test('组 A 清单：16 个写文件 + 1 个缺口，与生成器一致', () => {
  assert.deepEqual([...REG_PARITY_A_IDS].sort(), [...WRITTEN].sort());
  assert.deepEqual(GAPS.map((g) => g.id).sort(), [...GAP_IDS].sort());
});

test('每个 parity 文件结构真实可查，不等指标都已登记', () => {
  for (const id of WRITTEN) {
    assert.ok(existsSync(parityPath(id)), `${id} 缺 parity 文件`);
    const doc = readDoc(id);
    assert.equal(doc.capability, id);
    assert.equal(doc.generator, 'TigerMessenger/tools/refactor/reg-parity-a.mjs');
    assert.equal(doc.schemaVersion, 1);
    assert.ok(['equivalent', 'diff-registered'].includes(doc.verdict), `${id} verdict=${doc.verdict}`);
    assert.ok(doc.original.length > 0 && doc.refactored.length > 0, `${id} 两侧文件不能为空`);
    for (const f of doc.original) {
      assert.ok(f.startsWith('townscaper-web/REACode/'), `${id} 原版路径 ${f}`);
      assert.ok(existsSync(join(ROOT, f)), `${id} 原版文件不存在 ${f}`);
    }
    for (const f of doc.refactored) assert.ok(existsSync(join(ROOT, f)), `${id} 重构文件不存在 ${f}`);
    assert.ok(doc.metrics.length > 0, `${id} metrics 为空`);
    const unequal = doc.metrics.filter((m) => m.equal === false);
    assert.equal(doc.sameCriteriaEqual, unequal.length === 0, `${id} sameCriteriaEqual 与指标不符`);
    if (doc.verdict === 'diff-registered') assert.ok(doc.diffs.length > 0, `${id} 差异已登记但 diffs 为空`);
    else assert.equal(unequal.length + doc.diffs.length, 0, `${id} equivalent 却有差异`);
    for (const m of unequal) assert.ok(doc.diffs.some((d) => d.id === m.id), `${id} 指标 ${m.id} 不等却未在 diffs 登记`);
    for (const d of doc.diffs) assert.ok(d.kind && d.note && d.note.length > 10, `${id} 差异 ${d.id} 说明不全`);
  }
});

test('无原版对应实现的能力不写 parity 文件', () => {
  for (const { id, reason } of GAPS) {
    assert.ok(!REG_PARITY_A_IDS.includes(id));
    assert.ok(reason && reason.length > 10, `${id} 缺口理由太短`);
    assert.ok(!existsSync(parityPath(id)), `${id} 不应有 parity 文件`);
  }
});

test('重新执行对拍与落盘一致（无漂移）', async () => {
  const { files, errors } = await buildRegParityA({ only: WRITTEN });
  assert.equal(Object.keys(errors).length, 0, JSON.stringify(errors));
  for (const id of WRITTEN) {
    const doc = files[`TigerMessenger/src/scene-authoring/catalog/parity/${id}.json`];
    assert.ok(doc, `${id} 未生成`);
    assert.deepEqual(strip(doc), strip(readDoc(id)), `${id} 与落盘不一致`);
  }
});
