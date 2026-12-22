import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { syntheticSite } from '../src/system-workshop/lightlife/scene-voxels.js';
import { arenaSite } from '../src/system-workshop/terrain/arena-generic.js';
import { terraceField, buildingSite } from './lib/building-fixtures.mjs';
import { layersFor, scanGrowth, generateRecipe, validateRecipe, verifyRecipe, growthStore, isQwenSupplement } from '../src/scene-authoring/scene-growth.js';

const model = JSON.parse(readFileSync(new URL('../src/scene-authoring/catalog/learning-pipeline.json', import.meta.url)));
const lake = { id: 'morris-lake', edit: 'workbench' };
const generic = id => ({ id, plugin: 'generic' });
const town = generic('bookshop');
const materials = ['#222233', '#68aadd', '#ee8844', '#aaeeff'].map((color, i) => ({ id: 'm'+i, color, uses: 1, locked: !i }));
const scan = () => scanGrowth(town, 'gscene', materials, model);
const recipe = { name: '晨色', steps: [{ id: 'scene.tone', params: { hue: 15 } }] };

test('scene layers cover the tree, respect plugin scope and extend to new runtime targets', () => {
  const sites = [lake, ...['bookshop','apostles','moss','citadel','old-port','swamp','moon-lake','gate','crystal'].map(generic)];
  assert.deepEqual(new Set(sites.flatMap(layersFor)), new Set(model.caps.map(c => c.layer)));
  for (const s of sites) {
    const layers = layersFor(s);
    assert.equal(layers.includes('voxel'), s === lake);
    assert.equal(layers.includes('gscene'), s !== lake);
    assert.equal(layers.includes('mountain'), s.id === 'citadel');
    assert.equal(layers.includes('building'), ['citadel','crystal'].includes(s.id));
    assert.equal(layers.includes('relief'), ['moss','old-port'].includes(s.id));
  }
  assert.ok(layersFor(generic('future')).includes('gscene'));
  assert.deepEqual(layersFor({ id: 'unknown', edit: 'view' }), []);
});

test('no untrusted code, cross-layer ids, locked edits, invalid parameters or self-awarded passes', async () => {
  const s = await scan();
  for (const bad of [{ action: 'place' }, { ...recipe, verified: true }, { ...recipe, steps: [] },
    ...[{ id: 'object.yaw-variety' }, { id: 'scene.tone', params: { includeEdited: true } },
      { id: 'scene.tone', params: { hue: 61 } }, { id: 'scene.tone', params: { hue: '10' } },
      { id: 'scene.tone', code: 'run()' }].map(step => ({ ...recipe, steps: [step] }))]) {
    assert.throws(() => validateRecipe(s, bad));
  }
  await assert.rejects(scanGrowth(lake, 'gscene', materials, model));
  await assert.rejects(scanGrowth(town, 'gscene', materials.map(m => ({ ...m, locked: true })), model));
});

test('copy execution + independent checks; no-target does not pass; persistence scoped to scene', async () => {
  const s = await scan(), before = structuredClone(materials);
  const data = new Map(), store = growthStore({ getItem: k => data.get(k), setItem: (k,v) => data.set(k,v) });
  const key = `tm.learning.recipes.v1:${s.scene.id}:${s.layer}`;
  const unknown = { scene: s.scene.id, layer: s.layer, recipe, source: { model: 'Qwen4' } };
  data.set(key, JSON.stringify([unknown]));
  assert.deepEqual(store.read(s), []);
  assert.throws(() => store.propose(s, recipe, '暖色'), /回执/);
  const local = { available: true, provider: 'http://127.0.0.1:8081', model: 'Glimmer-1.5' };
  const completion = await generateRecipe(s, '暖色', [], path => Response.json(path.endsWith('status') ? local :
    { model: local.model, id: 'chatcmpl-test', choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(recipe) } }] }));
  const item = store.propose(s, completion, '暖色');
  assert.equal(isQwenSupplement(item), true);
  assert.equal(isQwenSupplement({ ...item, recipe: { ...recipe, name: '改名' } }), false);
  assert.equal(isQwenSupplement({ ...item, source: null, model: local.model }), false);
  assert.equal(store.read(s)[0].status, 'candidate');
  assert.equal(store.read({ ...s, scene: generic('moss') }).length, 0);
  const result = await verifyRecipe(s, item.recipe);
  assert.equal(result.status, 'verified');
  assert.equal(result.changed, 3);
  assert.deepEqual(materials, before);
  assert.throws(() => store.record(s, item, { ...result }), /验证样本/);
  const other = await verifyRecipe(s, { ...recipe, name: '不同配方' });
  assert.throws(() => store.record(s, item, other), /验证样本/);
  store.record(s, item, result);
  assert.deepEqual(JSON.parse(data.get(key))[1], unknown);
  const saved = store.read(await scan())[0];
  assert.equal(saved.status, 'verified');
  assert.equal(saved.source.completion, 'chatcmpl-test');
  assert.equal((await verifyRecipe(s, saved.recipe)).planHash, result.planHash);
  const noop = { ...recipe, steps: [{ id: 'scene.tone', params: { hue: 0, sat: 1, light: 0 } }] };
  assert.equal((await verifyRecipe(s, noop)).status, 'failed');
  assert.equal(store.read({ ...s, catalogHash: 'changed' })[0].status, 'candidate');
  assert.equal(store.read({ ...s, inputHash: 'changed' })[0].status, 'candidate');
});

test('large scenes preserve manual edits and restrict changes to the 500 most used, full-table verification', async () => {
  const input = Array.from({ length: 505 }, (_,i) => ({ id: 'm'+i, color: '#5599bb', uses: i+1, locked: i === 504 }));
  const s = await scanGrowth(town, 'gscene', input, model);
  assert.equal(s.input.length, 505);
  assert.equal(s.input.filter(m => !m.locked).length, 500);
  assert.ok(s.input[3].locked && !s.input[4].locked && s.input[504].locked);
  assert.equal(s.allowed.some(c => c.id === 'scene.oklab-contrast'), false);
  const result = await verifyRecipe(s, recipe);
  assert.equal(result.status, 'verified');
  assert.equal(result.changed, 500);
});

test('lake uses real object adapter, not material or voxel fallback', async () => {
  const rows = [0,1,2].map(i => ({ id: 'tree'+i, kind: 'tree', x: i, z: 0, r: .2, edit: { s: 1, ry: 0 } }));
  const s = await scanGrowth(lake, 'object', rows, model);
  const r = await verifyRecipe(s, { name: '朝向变化', steps: [{ id: 'object.yaw-variety', params: { degrees: 30 } }] });
  assert.equal(r.status, 'verified');
  assert.equal(r.changed, 3);
});

test('lightlife requires a matching scene sample and executes its prerequisite before bounce', async () => {
  const fixture = syntheticSite(24);
  await assert.rejects(scanGrowth(town, 'lightlife', fixture, model), /采样/);
  const s = await scanGrowth(town, 'lightlife', { ...fixture, source: 'probe', scene: { id: town.id } }, model);
  const plan = { name: '光影检查', steps: [{ id: 'light.bounce', params: {} }] };
  assert.throws(() => validateRecipe(s, plan), /前置/);
  plan.steps.unshift({ id: 'light.voxel-ao', params: {} });
  const result = await verifyRecipe(s, plan);
  assert.equal(result.status, 'verified');
  assert.ok(result.checks.some(c => c.id === 'ao' && c.status === 'pass'));
  const diagnostic = await verifyRecipe(s, { name: '只读诊断', steps: [{ id: 'scene.plateau-diag', params: {} }] });
  assert.equal(diagnostic.status, 'failed');
  assert.equal(diagnostic.changed, 0);
});

test('old port relief copy keeps buildings, rails and coastline, and a zero pass does not pass', async () => {
  const port = generic('old-port');
  const site = { ...arenaSite(), scene: 'old-port', source: 'probe' };
  const before = structuredClone(site);
  await assert.rejects(scanGrowth(port, 'relief', { ...site, source: 'arena' }, model), /地貌采样/);
  await assert.rejects(scanGrowth(town, 'relief', site, model), /不支持/);
  const s = await scanGrowth(port, 'relief', site, model);
  assert.ok(s.allowed.some(c => c.id === 'relief.soft' && c.targets > 0));
  assert.equal(s.stats.protected > 0, true);
  const soft = { name: '连续软坡', steps: [{ id: 'relief.soft', params: { passes: 2 } }] };
  const result = await verifyRecipe(s, soft);
  assert.equal(result.status, 'verified');
  assert.ok(result.changed > 0);
  assert.ok(result.checks.some(c => c.id === 'protect' && c.status === 'pass'));
  assert.ok(result.checks.some(c => c.id === 'coast' && c.status === 'pass'));
  assert.equal(result.checks.some(c => c.status === 'fail'), false);
  assert.deepEqual(site, before);
  const flat = await verifyRecipe(s, { name: '不平滑', steps: [{ id: 'relief.soft', params: { passes: 0 } }] });
  assert.equal(flat.status, 'failed');
  const data = new Map(), store = growthStore({ getItem: k => data.get(k), setItem: (k,v) => data.set(k,v) });
  const local = { available: true, provider: 'http://127.0.0.1:8081', model: 'Glimmer-1.5' };
  const completion = await generateRecipe(s, '软坡', [], path => Response.json(path.endsWith('status') ? local :
    { model: local.model, id: 'chatcmpl-relief', choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(soft) } }] }));
  const item = store.propose(s, completion, '软坡');
  store.record(s, item, result);
  assert.equal(store.read(s)[0].status, 'verified');
  assert.equal(store.read(s)[0].evidence.checks.some(c => c.status === 'warn' || c.status === 'pass'), true);
});

test('citadel building copy keeps existing buildings and rails, and sites alone do not pass', async () => {
  const citadel = generic('citadel');
  const site = { ...buildingSite(terraceField()), source: 'probe', ok: true };
  const before = structuredClone(site);
  await assert.rejects(scanGrowth(citadel, 'building', { ...site, source: 'arena' }, model), /建筑采样/);
  await assert.rejects(scanGrowth(town, 'building', site, model), /不支持/);
  const s = await scanGrowth(citadel, 'building', site, model);
  assert.ok(s.allowed.some(c => c.id === 'building.sites' && c.targets > 0));
  assert.ok(s.allowed.some(c => c.id === 'building.joint-wfc'));
  assert.equal(s.stats.protected > 0 && s.stats.rail > 0, true);
  const sitesOnly = { name: '只选址', steps: [{ id: 'building.sites', params: { cellSize: 4, band: 4, railBand: 6, maxSlope: 26 } }] };
  assert.equal((await verifyRecipe(s, sitesOnly)).status, 'failed');
  const plan = { name: '台地房', steps: [
    { id: 'building.sites', params: { cellSize: 4, band: 4, railBand: 6, maxSlope: 26 } },
    { id: 'building.prefabs', params: {} },
    { id: 'building.joint-wfc', params: { seed: 7, span: 16, density: 1, maxStep: 3, minBuildings: 3 } }
  ] };
  const result = await verifyRecipe(s, plan);
  assert.equal(result.status, 'verified', result.issue);
  assert.ok(result.changed >= 3);
  assert.equal(result.checks.some(c => c.status === 'fail'), false);
  assert.ok(result.checks.some(c => /userBuildings|buildingBuffer|railClearance/.test(c.id) && c.status === 'pass'));
  assert.deepEqual(site, before);
  const data = new Map(), store = growthStore({ getItem: k => data.get(k), setItem: (k,v) => data.set(k,v) });
  const local = { available: true, provider: 'http://127.0.0.1:8081', model: 'Glimmer-1.5' };
  const completion = await generateRecipe(s, '台地房', [], path => Response.json(path.endsWith('status') ? local :
    { model: local.model, id: 'chatcmpl-building', choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(plan) } }] }));
  const item = store.propose(s, completion, '台地房');
  store.record(s, item, result);
  assert.equal(store.read(s)[0].status, 'verified');
});

test('model path rejects gateway, remote providers and bad / incomplete responses', async () => {
  const s = await scan(), local = { available: true, provider: 'http://127.0.0.1:8081', model: 'Glimmer-1.5' };
  for (const provider of ['http://127.0.0.1:8082', 'https://example.org']) {
    await assert.rejects(generateRecipe(s, '暖色', [], path => {
      assert.equal(path, '/api/llm/status');
      return Response.json({ ...local, provider });
    }), /Glimmer-1.5/);
  }
  for (const [content, finish_reason] of [['not JSON','stop'],[JSON.stringify(recipe),'length'],[JSON.stringify(recipe),'stop']]) {
    await assert.rejects(generateRecipe(s, '暖色', [], path => Response.json(path.endsWith('status') ? local :
      { model: local.model, choices: [{ message: { content }, finish_reason }] })));
  }
});
