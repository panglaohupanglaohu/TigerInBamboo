#!/usr/bin/env node
// 三源代码对账：REACode（原版，最大全集）× REACodeRefactoring（重构库，优先采用）× 游戏实际在用。
// 以 REACode 为全集逐文件给一个决定：
//   in-game-refactor  有重构落点，游戏已通过 vendor 副本在用 → 已用重构
//   adopt-refactor    有重构落点，游戏还没用 → 重构优先，可直接引入（vendor-sync adoptable）
//   in-game-original  没有重构落点，但游戏直接 import 了原版 → 原版在用，待重构
//   adopt-original    没有重构落点的原版核心模块 → 原版直引（REACode 是最大集合，不因没重构而放弃）
//   reference         页面 / 工具 / 资料：只作学习参考
//   unreviewed        REACode 新增、对账表还没登记 → 新发现，先扫一遍再判
// 另标 originalNewer：原版最后一次提交晚于它所有重构落点 → 原版有新改动，重构待跟进。
// 用法（在 TigerMessenger 目录）：node tools/refactor/code-ledger.mjs [--out src/scene-authoring/catalog/code-ledger.json]
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const args = process.argv.slice(2), outArg = args.indexOf('--out');
const out = outArg >= 0 ? args[outArg + 1] : 'src/scene-authoring/catalog/code-ledger.json';
const CAT = 'src/scene-authoring/catalog', REA = '../townscaper-web/REACode', REF = '../townscaper-web/REACodeRefactoring';
const json = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const repoRoot = execFileSync('git', ['rev-parse', '--show-toplevel'], {encoding: 'utf8'}).trim();
const toRoot = (p) => path.relative(repoRoot, path.resolve(p)).split(path.sep).join('/');
const SKIP = /(^|\/)(artifacts|node_modules|\.git|\.workbuddy)(\/|$)/;
const walk = (dir, base = dir) => fs.readdirSync(dir, {withFileTypes: true}).flatMap((e) => {
  const p = path.join(dir, e.name), r = path.relative(base, p).split(path.sep).join('/');
  if (SKIP.test(r)) return [];
  return e.isDirectory() ? walk(p, base) : /\.(m?js|html)$/.test(e.name) ? [r] : [];
});

export function lastCommitDates(dirs) {
  const txt = execFileSync('git', ['-C', repoRoot, 'log', '--format=@%cI', '--name-only', '--', ...dirs.map(toRoot)], {encoding: 'utf8', maxBuffer: 1 << 28});
  const at = new Map(); let d = null;
  for (const line of txt.split('\n')) { if (line.startsWith('@')) d = line.slice(1); else if (line && !at.has(line)) at.set(line, d); }
  return at;
}

// 按文件名（含重构落点路径）归到系统工坊能力库的十个场景层；顺序即优先级。
const LAYER_RULES = [
  ['combat', /battle|combat|blood|ballistic|siege|campaign|army|unit|frontier|nav|march|spear|archer|hit|wound|decal(boil)?|warband|raid/],
  ['vehicles', /boat|ship|wake|aircraft|plane|car|vehicle|sail|oar/],
  ['effects', /fire|smoke|ember|candle|spark|torch|flame|fx|explo|lantern/],
  ['water', /water|shore|wave|foam|sea|ocean|river|lake|caustic|coast|tide|splash/],
  ['life', /tree|grass|veg|flower|bush|canopy|leaf|bird|butterfly|flock|sheep|animal|wind|snow|rain|weather|cloud|fog|alive|life|ivy|moss|lsystem/],
  ['light', /light|shadow|sun|sky|backlit|bounce|gi|ao|occlu|glow|night|dawn|lamp/],
  ['terrain', /terrain|mesa|cliff|rock|relief|erode|overhang|mountain|hill|cave|ground|heightfield|slope|terrace|talus|soil|island|sand|ice|topo/],
  ['building', /build|house|roof|wall|tower|church|porch|courtyard|arch|bridge|stair|door|window|town|castle|tile|chimney|fence|ornament|wfc|module|multitile|doodle|timber|stilt|plaza|wires/],
  ['world', /palette|color|colour|style|outline|contour|ink|paint|blotch|smear|tex|toon|grade|gamut|fusion|world|scene|megatex|sprite|atlas|tint|rim|portrait/],
];
export function layerOf(source, targets = []) {
  const s = [source, ...targets].join(' ').toLowerCase().replace(/[-_]/g, '');
  for (const [id, re] of LAYER_RULES) if (re.test(s)) return id;
  return 'foundation';
}

export function decide(row, {inGame, gameVia}) {
  if (row.unreviewed) return 'unreviewed';
  const hasRef = row.targets.length > 0;
  if (hasRef && inGame) return 'in-game-refactor';
  if (hasRef) return 'adopt-refactor';
  if (gameVia === 'direct') return 'in-game-original';
  if (row.kind === '核心模块') return 'adopt-original';
  return 'reference';
}

export function buildLedger({status, vendor, library, reaFiles, directRefs, dates}) {
  const known = new Map(status.rows.map((r) => [r.source, r]));
  const vendorHas = new Set((vendor.files || []).filter((f) => f.status !== 'missing').map((f) => 'src/' + f.file));
  const adoptable = new Set((vendor.adoptable || []).map((f) => 'src/' + f.file));
  const targeted = new Set();
  const rows = [];
  const all = [...new Set([...known.keys(), ...reaFiles])].sort();
  for (const source of all) {
    const k = known.get(source), exists = reaFiles.includes(source);
    if (!exists && k?.kind === '第三方依赖') continue;
    const targets = (k?.targets || []).filter((t) => t.exists !== false).map((t) => t.path);
    targets.forEach((t) => targeted.add(t));
    const srcTargets = targets.filter((t) => t.startsWith('src/'));
    const viaVendor = srcTargets.filter((t) => vendorHas.has(t)), direct = directRefs.has(source);
    const inGame = viaVendor.length > 0;
    const gameVia = inGame ? 'vendor' : direct ? 'direct' : null;
    const reaDate = dates.get(toRoot(path.join(REA, source))) || null;
    const refDate = targets.map((t) => dates.get(toRoot(path.join(REF, t)))).filter(Boolean).sort().pop() || null;
    const module = /\.m?js$/.test(source) && /^(src|engine)\//.test(source);
    const row = {source, kind: module ? '核心模块' : k?.kind || (source.endsWith('.html') ? '页面/内联代码' : '核心模块'), layer: layerOf(source, targets), lines: k?.lines ?? null, state: k?.state || '未登记', unreviewed: !k, targets};
    rows.push({...row, viaVendor, adoptable: srcTargets.filter((t) => adoptable.has(t)), direct, gameVia,
      reaDate, refDate, originalNewer: !!(reaDate && refDate && reaDate > refDate), decision: decide(row, {inGame, gameVia})});
  }
  const refModules = (library.modules || []).map((m) => m.path);
  const refactorOnly = refModules.filter((p) => !targeted.has(p));
  const count = (f) => rows.filter(f).length;
  const decisions = {};
  const layers = {};
  for (const r of rows) { decisions[r.decision] = (decisions[r.decision] || 0) + 1; const l = (layers[r.layer] ??= {total: 0, refactored: 0, inGame: 0, originalOnly: 0}); l.total++; if (r.targets.length) l.refactored++; if (r.gameVia) l.inGame++; if (r.decision === 'adopt-original' || r.decision === 'in-game-original') l.originalOnly++; }
  return {
    sets: {reacode: rows.length, refactor: refModules.length, overlap: count((r) => r.targets.length), game: count((r) => r.gameVia),
      refactorOnly: refactorOnly.length, gameRefactorOnly: refactorOnly.filter((p) => vendorHas.has(p)).length, originalNewer: count((r) => r.originalNewer), unreviewed: count((r) => r.unreviewed)},
    decisions, layers, rows, refactorOnly: refactorOnly.map((p) => ({path: p, inGame: vendorHas.has(p)})),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const status = json(`${CAT}/reacode-file-status.json`), vendor = json(`${CAT}/vendor-sync.json`), library = json(`${CAT}/refactored-code-library.json`);
  const reaFiles = walk(REA);
  const directRefs = new Set();
  for (const f of walk('src')) if (!f.startsWith('vendor/') && f.endsWith('.js'))
    for (const m of fs.readFileSync(path.join('src', f), 'utf8').matchAll(/townscaper-web\/REACode\/([A-Za-z0-9_./-]+\.m?js)/g)) directRefs.add(m[1]);
  const dates = lastCommitDates([REA, REF]);
  const ledger = buildLedger({status, vendor, library, reaFiles, directRefs, dates});
  const doc = {schemaVersion: 1, generatedAt: new Date().toISOString(), rule: 'REACode 是最大全集，逐文件对账；有重构落点用重构（优先），没有的原版核心模块照样可直引，不因未重构而放弃', sources: {reacode: toRoot(REA), refactor: toRoot(REF), status: `${CAT}/reacode-file-status.json · ${status.generatedAt}`, vendor: `${CAT}/vendor-sync.json · ${vendor.generatedAt}`}, ...ledger};
  fs.writeFileSync(out, JSON.stringify(doc, null, 1) + '\n');
  console.log(JSON.stringify({out, sets: doc.sets, decisions: doc.decisions}));
}
