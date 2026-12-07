import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGapParity, GAP_PARITY_IDS, GAPS } from '../tools/refactor/gap-parity.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const parityPath = (id) => join(ROOT, 'TigerMessenger/src/scene-authoring/catalog/parity', `${id}.json`);
const readDoc = (id) => JSON.parse(readFileSync(parityPath(id), 'utf8'));
const strip = ({ generatedAt, ...rest }) => JSON.parse(JSON.stringify(rest));

test('每个缺口能力的 parity 文件结构真实可查', () => {
  assert.ok(GAP_PARITY_IDS.length > 0);
  for (const id of GAP_PARITY_IDS) {
    assert.ok(existsSync(parityPath(id)), `${id} 缺 parity 文件`);
    const doc = readDoc(id);
    assert.equal(doc.capability, id);
    assert.equal(doc.generator, 'TigerMessenger/tools/refactor/gap-parity.mjs');
    assert.ok(['equivalent', 'diff-registered'].includes(doc.verdict), `${id} verdict=${doc.verdict}`);
    assert.ok(doc.original.length > 0 && doc.refactored.length > 0, `${id} 两侧文件不能为空`);
    for (const f of doc.original) {
      assert.ok(f.startsWith('townscaper-web/REACode/'), `${id} 原版路径 ${f}`);
      assert.ok(existsSync(join(ROOT, f)), `${id} 原版文件不存在 ${f}`);
    }
    for (const f of doc.refactored) assert.ok(existsSync(join(ROOT, f)), `${id} 重构文件不存在 ${f}`);
    assert.ok(doc.metrics.length > 0, `${id} metrics 为空`);
    if (doc.verdict === 'diff-registered') assert.ok(doc.diffs.length > 0, `${id} 差异已登记但 diffs 为空`);
    if (doc.metrics.some((m) => m.equal === false)) assert.ok(doc.diffs.length > 0, `${id} 有不等指标但无 diffs`);
  }
});

test('无原版对应实现的能力不写 parity 文件', () => {
  for (const { id, reason } of GAPS) {
    assert.ok(!GAP_PARITY_IDS.includes(id));
    assert.ok(reason && reason.length > 10, `${id} 缺口理由太短`);
    assert.ok(!existsSync(parityPath(id)), `${id} 不应有 parity 文件`);
  }
});

test('重新执行对拍与落盘一致（无漂移）', async () => {
  const only = ['light.time', 'battle.waves', 'mountain.protect', 'planet.sea-reflection'];
  const { files, errors } = await buildGapParity({ only });
  assert.equal(Object.keys(errors).length, 0, JSON.stringify(errors));
  for (const id of only) {
    const doc = files[`TigerMessenger/src/scene-authoring/catalog/parity/${id}.json`];
    assert.ok(doc, `${id} 未生成`);
    assert.deepEqual(strip(doc), strip(readDoc(id)));
  }
});
