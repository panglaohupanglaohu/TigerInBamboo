// P2：莫西斯湖里 no-target 的 14 个体素能力，在专用目标场景（agent/practice-targets.js）上必须本步 applied、体素真变、验证不是 fail
import test from 'node:test';
import assert from 'node:assert/strict';
import { PRACTICE_TARGETS, practiceTarget } from '../src/scene-authoring/agent/practice-targets.js';
import { createWorkerEngine } from '../src/pipeline-engine/worker-adapters.js';
import { worldFrom } from '../src/scene-authoring/agent/world-cache.js';

const REA = new URL('../../townscaper-web/REACodeRefactoring/', import.meta.url);

test('practice targets: every registered no-target capability really changes voxels on its target scene', { timeout: 600000 }, async () => {
  const { verifyCandidate } = await import(new URL('src/capabilities/verify.js', REA).href);
  assert.equal(Object.keys(PRACTICE_TARGETS).length, 14);
  const eng = await createWorkerEngine('voxel');
  for (const id of Object.keys(PRACTICE_TARGETS)) {
    const tg = await practiceTarget(id);
    const run = await eng.run({ data: tg.data, allowed: tg.allowed }, [{ id, params: {} }], { context: { tier: 'scene', sceneId: 'morris-lake' } });
    const st = run.report.find((r) => r.id === id);
    assert.equal(st?.status, 'applied', `${id}: 本步 ${st?.status}`);
    assert.notEqual(run.data, tg.data, `${id}: 体素没变`);
    const v = verifyCandidate((await worldFrom(tg.data)).world, (await worldFrom(run.data)).world, { allowed: Uint8Array.from(tg.allowed), touchesBuilt: id.startsWith('build.') });
    assert.notEqual(v.status, 'fail', `${id}: ${v.checks.filter((c) => c.status === 'fail').map((c) => c.name + '：' + c.detail).join('；')}`);
  }
});
