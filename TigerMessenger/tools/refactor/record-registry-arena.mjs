// P3 ⑦ 擂台登记：注册表第 57/58/61/62 批能力（record-voxel-arena.mjs 那 13 个之外、带 REACode 原版出处的几何 / 显示层能力）
// 在系统工坊实践用的确定性目标场景（agent/practice-targets.js：town 合成小镇 → river 河网岛 → loop 小镇+悬空楼环，按此顺序取第一座
// match 得出目标的）上真跑，实测量：
//   几何类（有 run）：targets / applied / voxels（体素位面变化数）/ verify（verify.js 五项检查，build.* 按 orchestrator 口径声明改建筑）
//                     / deterministic（同场景重建重跑体素逐格相同）
//   显示层（layer3d）：targets / layerCount（layers.js 真工厂 refresh + update×3 后的层计数）/ vertices（层在场景里新增的顶点数）
// 判定规则写死：几何类 targets≥1 且 applied≥1 且 voxels>0 且 verify≠fail 且 deterministic 为「擂过」；
//               显示层 targets≥1 且 layerCount>0 且 vertices>0 为「擂过」。比 voxel 擂台（layer 只看声明）更严。
// 共享表 catalog/arena/registry.json，每个能力一份 catalog/arena/<id>.json 指针。单测：tests/registry-practice-caps.test.mjs。
// 运行（仓库根目录）：$NODE TigerMessenger/tools/refactor/record-registry-arena.mjs
import fs from 'node:fs';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const R = path.resolve(HERE, '../../../townscaper-web/REACodeRefactoring');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(path.join(R, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const imp = (p) => import(pathToFileURL(path.join(R, p)).href);
const THREE = await imp('vendor/three.module.js');
const reg = await imp('src/capabilities/registry.js');
const { createLayer } = await imp('src/capabilities/layers.js');
const { verifyCandidate } = await imp('src/capabilities/verify.js');
const { MeshWriter } = await imp('src/core/meshwriter.js');
const { buildTerrain } = await imp('src/terrain/terrainmesh.js');
const { shapeTerrain } = await imp('src/terrain/shape.js');
const { PRACTICE_TARGET_SCENES } = await import(pathToFileURL(path.resolve(HERE, '../../src/scene-authoring/agent/practice-targets.js')).href);

const SCENE_ORDER = ['town', 'river', 'loop'];
const voxelIds = new Set(JSON.parse(fs.readFileSync(path.resolve(HERE, '../../src/scene-authoring/catalog/arena/voxel.json'), 'utf8')).results.map((r) => r.id));
// 入选：有 REACode 原版出处、可执行、不在 voxel 擂台的几何 / 显示层能力（星球 / 工坊等另有擂台的家族按 id 前缀排除）。
const OTHER_ARENAS = /^(planet|relief|building|mountain|apostles|object|fx|light|life\.animals)\./;
const picked = reg.CAPABILITIES.filter((c) => reg.isExecutable(c) && !voxelIds.has(c.meta.id) && !OTHER_ARENAS.test(c.meta.id)
  && [...(c.meta.ideas || []), ...(c.meta.sources || [])].some((s) => /REACode\//.test(s)) && (c.run || c.meta.layer3d));
if (process.argv.includes('--list')) { console.log(JSON.stringify(picked.map((c) => c.meta.id))); process.exit(0); }

// node 里蜡烛贴图用的最小 2D 画布（只记录调用，不出像素）。
globalThis.document ??= { createElement: () => { const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => (/Gradient$/.test(String(k)) ? { addColorStop() {} } : undefined)), set: (t, k, v) => { t[k] = v; return true; } }); return { width: 0, height: 0, getContext: () => ctx }; } };

const defaults = (meta) => Object.fromEntries(Object.entries(meta.params || {}).map(([k, p]) => [k, p.default]));
const scene = async (name) => (await PRACTICE_TARGET_SCENES[name].build()).world;
const planes = (w) => ({ solid: Array.from(w.solid), rock: Array.from(w.rock), color: Array.from(w.color) });
const delta = (a, b) => { let n = 0; for (let i = 0; i < a.solid.length; i++) n += (a.solid[i] !== b.solid[i]) + (a.rock[i] !== b.rock[i]) + (a.color[i] !== b.color[i]); return n; };
const same = (a, b) => delta(a, b) === 0;
function hostFor(world) {
  const s = new THREE.Scene(), mw = new MeshWriter();
  buildTerrain(mw, world, { L: 0.5, shape: shapeTerrain(world) });
  const land = new THREE.Mesh(mw.toGeometry(), new THREE.MeshBasicMaterial()); s.add(land);
  return { host: { scene: s, world, index: world.index, levelHeight: 0.5, uTime: { value: 0 }, uNight: { value: 0 }, chimneys: () => [] }, land };
}
const vertices = (root, skip) => { let n = 0; root.traverse((o) => { if (o === skip) return; const p = o.geometry?.getAttribute?.('position'); if (p) n += p.count; if (o.isSprite) n++; }); return n; };

const results = [];
for (const cap of picked) {
  const id = cap.meta.id, meta = cap.meta;
  let sc = null, w = null, targets = [];
  for (const name of SCENE_ORDER) { const cand = await scene(name); const t = cap.match(cand, {}, defaults(meta)); if (t.length) { sc = name; w = cand; targets = t; break; } }
  const entry = { id, name: meta.name, kind2: cap.run ? 'geometry' : 'layer', layer3d: meta.layer3d || null, scene: sc, targets: targets.length };
  const t0 = Date.now();
  if (!sc) entry.pass = false;
  else if (cap.run) {
    const before = planes(w);
    const [step] = reg.runPlan(w, [{ id }]);
    const after = planes(w);
    entry.applied = step.applied?.length ?? 0;
    entry.voxels = delta(before, after);
    const v = verifyCandidate(await scene(sc), w, { touchesBuilt: id.startsWith('build.') });
    entry.verify = { status: v.status, checks: Object.fromEntries(v.checks.map((c) => [c.id, c.status])) };
    const again = await scene(sc); reg.runPlan(again, [{ id }]);
    entry.deterministic = same(planes(again), after);
    entry.pass = entry.targets >= 1 && entry.applied >= 1 && entry.voxels > 0 && v.status !== 'fail' && entry.deterministic;
  } else {
    const { host, land } = hostFor(w);
    const layer = createLayer(meta.layer3d, host);
    layer.refresh(w); for (let i = 0; i < 3; i++) layer.update?.(1 / 30);
    entry.layerCount = layer.count; entry.vertices = vertices(host.scene, land);
    layer.dispose();
    entry.pass = entry.targets >= 1 && entry.layerCount > 0 && entry.vertices > 0;
  }
  entry.ms = Date.now() - t0;
  entry.verdict = entry.pass ? '擂过' : '未过';
  results.push(entry);
}

const day = new Date().toISOString().slice(0, 10);
const RUNNER = 'TigerMessenger/tools/refactor/record-registry-arena.mjs（实算）';
const table = {
  schemaVersion: 1, generatedAt: new Date().toISOString(),
  arena: { scenes: SCENE_ORDER.map((n) => `${n}：${PRACTICE_TARGET_SCENES[n].label || n}`), pick: '按 town → river → loop 取第一座 match 得出目标的场景', runner: RUNNER },
  judge: '规则写死：几何类 targets≥1 且 applied≥1 且 voxels>0 且 verify≠fail（build.* 声明改建筑）且重跑逐格相同为「擂过」；显示层 targets≥1 且真工厂层计数>0 且场景新增顶点>0 为「擂过」。',
  results,
  counts: { caps: results.length, passed: results.filter((r) => r.pass).length },
};
const outDir = path.resolve(HERE, '../../src/scene-authoring/catalog/arena');
fs.writeFileSync(path.join(outDir, 'registry.json'), JSON.stringify(table, null, 1) + '\n');
for (const r of results) {
  fs.writeFileSync(path.join(outDir, `${r.id}.json`), JSON.stringify({
    capability: r.id, line: 'registry', schemaVersion: 1, pass: r.pass,
    basis: `本能力在实践目标场景 ${r.scene ?? '（三座都没有目标）'} 上真实跑过 match→${r.kind2 === 'geometry' ? 'runPlan + verify + 重跑' : '显示层工厂 refresh/update'}，成绩见共享表——判定规则写在表头，不手改。`,
    see: 'TigerMessenger/src/scene-authoring/catalog/arena/registry.json#' + r.id,
    runner: RUNNER, test: 'TigerMessenger/tests/registry-practice-caps.test.mjs',
    arena: { scene: r.scene },
    result: { verdict: r.verdict, targets: r.targets, applied: r.applied ?? null, voxels: r.voxels ?? null, verify: r.verify?.status ?? null, deterministic: r.deterministic ?? null, layer3d: r.layer3d, layerCount: r.layerCount ?? null, vertices: r.vertices ?? null, ms: r.ms },
    recordedAt: day,
  }, null, 1) + '\n');
}
console.log(`registry arena: ${table.counts.passed}/${table.counts.caps} 擂过`);
for (const r of results) if (!r.pass) console.log(` 未过 ${r.id} scene=${r.scene} ${JSON.stringify(r)}`);
