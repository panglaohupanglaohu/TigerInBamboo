import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildAssetCoverageMatrix } from '../src/system-workshop/asset-capability-scout.js';
import { gapTip } from '../src/system-workshop/asset-radar-view.js';

const RADAR_PATH = path.resolve('TigerMessenger/src/scene-authoring/catalog/asset-capability-radar.json');

test('asset-capability-radar.json meets asset-driven rubric & blueprint invariants', () => {
  const data = JSON.parse(fs.readFileSync(RADAR_PATH, 'utf8'));
  assert.ok(data.rubric?.formula, 'rubric formula present');
  assert.ok(Array.isArray(data.assetMatrix) && data.assetMatrix.length >= 7, '7+ asset categories');
  assert.ok(Array.isArray(data.discoveries) && data.discoveries.length >= 20, 'discoveries populated');

  const validSys = new Set(['planet', 'scene', 'object', 'multi']);
  let prevScore = Infinity;
  for (const d of data.discoveries) {
    assert.ok(validSys.has(d.targetSystem), `valid targetSystem: ${d.targetSystem}`);
    assert.ok(typeof d.priorityScore === 'number' && d.priorityScore <= prevScore + 1e-9, 'sorted descending by priorityScore');
    prevScore = d.priorityScore;
    assert.ok(Array.isArray(d.blueprint?.steps) && d.blueprint.steps.length === 4, `4-step blueprint for ${d.source}`);
    assert.ok(typeof d.blueprint?.targetModule === 'string' && d.blueprint.targetModule.includes('REACodeRefactoring'), `refactor targetModule for ${d.source}`);
    assert.ok(typeof d.blueprint?.agentPrompt === 'string' && d.blueprint.agentPrompt.length > 20, `agentPrompt for ${d.source}`);
  }
});

test('缺口 = 还没有能力覆盖的资产数；覆盖 100% 时缺口为 0，资产体量单独记 assetWeight', () => {
  const data = JSON.parse(fs.readFileSync(RADAR_PATH, 'utf8'));
  for (const m of data.assetMatrix) {
    assert.equal(m.gapScore, Math.round(m.assetCount * (1 - m.coveragePct / 100) * 10) / 10, `${m.category} 缺口 = 资产数 × 未覆盖比例`);
    assert.equal(m.assetWeight, m.assetCount);
    if (m.coveragePct === 100) assert.equal(m.gapScore, 0, `${m.category} 覆盖 100% 不该还有缺口`);
  }
  const src = (cat, n) => Array.from({ length: n }, (_, i) => ({ id: `assets__${cat}${i}`, category: cat }));
  const rows = buildAssetCoverageMatrix({
    inventory: { sources: [...src('地形与场景构件', 36), ...src('载具', 8)] },
    maturityRows: [{ line: 'terrain', level: 6 }, { line: 'terrain', level: 3 }, { line: 'shore', level: 6 }],
  });
  const terrain = rows.find((r) => r.category === '地形与场景构件'), cars = rows.find((r) => r.category === '载具');
  // 地形：3 个能力 / 需要 ceil(36×0.45)=17 个 ⇒ 覆盖 3/17，36 项里约 29.6 项没覆盖
  assert.equal(terrain.gapScore, Math.round(36 * (1 - 3 / 17) * 10) / 10);
  assert.equal(cars.gapScore, 8, '没有能力 ⇒ 全部 8 项都是缺口');
  assert.deepEqual(rows.map((r) => r.category), ['地形与场景构件', '载具'], '按缺口从大到小');
  assert.equal(gapTip(terrain), `地形与场景构件：36 项资产里 ${terrain.gapScore} 项还没覆盖（能力覆盖率 ${terrain.coveragePct}%）`);
});

test('雷达图例用直白中文，不再出现「缺口分」「越外越该补」', () => {
  const view = fs.readFileSync(path.resolve('TigerMessenger/src/system-workshop/asset-radar-view.js'), 'utf8');
  assert.ok(view.includes('能力覆盖率（越靠外覆盖越全）'));
  assert.ok(view.includes('缺口：还没有能力覆盖的资产数（越靠外缺得越多）'));
  assert.ok(!/缺口分|越外越该补/.test(view));
});
