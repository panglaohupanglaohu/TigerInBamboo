#!/usr/bin/env node
// 重构优先：把游戏实际运行的 vendor 副本（src/vendor/townscaper-rea-refactoring/src）对齐到最新的
// townscaper-web/REACodeRefactoring/src。每个副本文件判一类：
//   same      与最新库逐字相同
//   upgrade   副本 = 重构库历史上的某一版（没有本地改动），最新版导出 ⊇ 副本导出、相对依赖都能落在副本里 → 可直接换成最新
//   blocked   同上是旧版，但最新版少了导出或依赖缺失且补不齐 → 先不换，写明原因
//   fork      副本有本地改动（不在重构库任何历史版本里）→ 不覆盖，列为待嫁接
// 另列 adoptable：最新库里有、副本没有、且依赖都能补齐的模块（引入后游戏即可 import）。
// 用法（在 TigerMessenger 目录）：node tools/refactor/vendor-sync.mjs [--apply] [--adopt life/smoke.js,…] [--out src/scene-authoring/catalog/vendor-sync.json]
// --adopt：把 adoptable 里点名的模块连同依赖闭包一起拷进副本（嫁接：库里已有、游戏还没用的能力）。
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const outArg = args.indexOf('--out');
const out = outArg >= 0 ? args[outArg + 1] : 'src/scene-authoring/catalog/vendor-sync.json';
const adoptArg = args.indexOf('--adopt');
const adoptList = adoptArg >= 0 ? args[adoptArg + 1].split(',').map((s) => s.trim()).filter(Boolean) : [];
const VENDOR = 'src/vendor/townscaper-rea-refactoring/src';
const LATEST = '../townscaper-web/REACodeRefactoring/src';
const repoRoot = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const relToRoot = (p) => path.relative(repoRoot, path.resolve(p)).split(path.sep).join('/');

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.js') ? [path.join(dir, e.name)] : []);
const rel = (base, p) => path.relative(base, p).split(path.sep).join('/');
const read = (p) => fs.readFileSync(p, 'utf8');

const exportsOf = (src) => {
  const names = new Set();
  for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
  for (const m of src.matchAll(/export\s*\{([^}]*)\}/g))
    for (const part of m[1].split(',')) { const n = part.trim().split(/\s+as\s+/).pop(); if (n) names.add(n); }
  if (/export\s+default\b/.test(src)) names.add('default');
  for (const m of src.matchAll(/export\s+(?:const|let|var)\s*\{([^}]*)\}/g))
    for (const part of m[1].split(',')) { const n = part.trim().split(':').pop().trim(); if (n) names.add(n); }
  return names;
};
const relImports = (src) => [...src.matchAll(/(?:import|export)\s[^'"]*?from\s*['"](\.{1,2}\/[^'"]+)['"]|import\s*\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)|import\s+['"](\.{1,2}\/[^'"]+)['"]/g)]
  .map((m) => (m[1] || m[2] || m[3]).split('?')[0]);

const blobOf = (p) => execFileSync('git', ['hash-object', p], { encoding: 'utf8' }).trim();
const historyBlobs = (latestRel) => {
  const p = relToRoot(path.join(LATEST, latestRel));
  let commits = [];
  try { commits = execFileSync('git', ['log', '--format=%H', '--follow', '--', p], { encoding: 'utf8', cwd: repoRoot }).trim().split('\n').filter(Boolean); } catch { /* 未入库 */ }
  const blobs = new Set();
  for (const c of commits) {
    try { blobs.add(execFileSync('git', ['rev-parse', `${c}:${p}`], { encoding: 'utf8', cwd: repoRoot, stdio: ['ignore', 'pipe', 'ignore'] }).trim()); } catch { /* 改名前路径 */ }
  }
  return blobs;
};

const vendorFiles = walk(VENDOR).map((p) => rel(VENDOR, p));
const vendorSet = new Set(vendorFiles);
const latestFiles = walk(LATEST).map((p) => rel(LATEST, p));
const latestSet = new Set(latestFiles);

// 依赖闭包：最新版 file 的相对 import 必须落在 (副本已有 ∪ 计划补入)；缺的从最新库补，递归。
const closure = (file, planned) => {
  const need = [], stack = [file], seen = new Set();
  while (stack.length) {
    const f = stack.pop(); if (seen.has(f)) continue; seen.add(f);
    const src = read(path.join(LATEST, f));
    for (const spec of relImports(src)) {
      const dep = path.posix.normalize(path.posix.join(path.posix.dirname(f), spec));
      if (!dep.endsWith('.js')) continue;
      if (vendorSet.has(dep) || planned.has(dep)) continue;
      if (!latestSet.has(dep)) return { ok: false, missing: dep };
      need.push(dep); stack.push(dep);
    }
  }
  return { ok: true, add: [...new Set(need)] };
};

const rows = [];
const planned = new Set();
for (const f of vendorFiles.sort()) {
  const vp = path.join(VENDOR, f), lp = path.join(LATEST, f);
  if (!fs.existsSync(lp)) { rows.push({ file: f, status: 'vendor-only' }); continue; }
  const vs = read(vp), ls = read(lp);
  if (vs === ls) { rows.push({ file: f, status: 'same' }); continue; }
  const vLines = vs.split('\n').length, lLines = ls.split('\n').length;
  const inHistory = historyBlobs(f).has(blobOf(vp));
  if (!inHistory) { rows.push({ file: f, status: 'fork', vendorLines: vLines, latestLines: lLines }); continue; }
  const lost = [...exportsOf(vs)].filter((n) => !exportsOf(ls).has(n));
  if (lost.length) { rows.push({ file: f, status: 'blocked', reason: `最新版少了导出 ${lost.join(', ')}`, vendorLines: vLines, latestLines: lLines }); continue; }
  rows.push({ file: f, status: 'upgrade', vendorLines: vLines, latestLines: lLines });
}
// 依赖闭包在全部升级都定下来后再算（升级文件之间可互相满足依赖）
for (const r of rows.filter((x) => x.status === 'upgrade')) {
  const c = closure(r.file, planned);
  if (!c.ok) { r.status = 'blocked'; r.reason = `最新版依赖 ${c.missing} 在库里也找不到`; continue; }
  r.adds = c.add; for (const a of c.add) planned.add(a);
}
// 具名导入核对：升级 / 补入后的文件 import { x } from './y.js'，y 在副本里的最终版本（分叉 / 相同 / 升级后）必须导出 x
const finalSrc = (f) => read(path.join(rows.find((r) => r.file === f)?.status === 'upgrade' || planned.has(f) ? LATEST : VENDOR, f));
const namedImports = (src) => [...src.matchAll(/import\s*(?:[\w$]+\s*,\s*)?\{([^}]*)\}\s*from\s*['"](\.{1,2}\/[^'"]+)['"]/g)]
  .map((m) => ({ spec: m[2].split('?')[0], names: m[1].split(',').map((x) => x.trim().split(/\s+as\s+/)[0]).filter(Boolean) }));
for (let changed = true; changed;) {
  changed = false;
  for (const r of rows.filter((x) => x.status === 'upgrade')) {
    for (const f of [r.file, ...(r.adds || [])]) {
      for (const { spec, names } of namedImports(read(path.join(LATEST, f)))) {
        const dep = path.posix.normalize(path.posix.join(path.posix.dirname(f), spec));
        if (!fs.existsSync(path.join(VENDOR, dep)) && !planned.has(dep)) continue;
        const have = exportsOf(finalSrc(dep));
        const miss = names.filter((n) => !have.has(n));
        if (miss.length && r.status === 'upgrade') {
          r.status = 'blocked'; r.reason = `${f} 要从 ${dep} 导入 ${miss.join(', ')}，副本里的 ${dep} 没有（本地分叉）`;
          for (const a of r.adds || []) planned.delete(a); changed = true;
        }
      }
    }
  }
}
// 可引入：最新库有、副本没有的模块（只报依赖能补齐的）
const adoptable = latestFiles.filter((f) => !vendorSet.has(f) && !planned.has(f)).map((f) => {
  const c = closure(f, planned);
  return c.ok ? { file: f, lines: read(path.join(LATEST, f)).split('\n').length, deps: c.add.length } : null;
}).filter(Boolean);

const adopted = [];
for (const f of adoptList) {
  const hit = adoptable.find((a) => a.file === f);
  if (!hit) { console.error(`--adopt ${f}: 不在 adoptable（已在副本或依赖补不齐）`); process.exitCode = 1; continue; }
  const c = closure(f, planned);
  for (const a of [f, ...c.add]) { fs.mkdirSync(path.dirname(path.join(VENDOR, a)), { recursive: true }); fs.copyFileSync(path.join(LATEST, a), path.join(VENDOR, a)); planned.add(a); adopted.push(a); }
}

const count = (s) => rows.filter((r) => r.status === s).length;
const summary = {
  generatedAt: new Date().toISOString(),
  vendor: VENDOR, latest: LATEST.replace(/^\.\.\//, ''),
  rule: '重构优先：游戏用的副本凡是重构库旧版一律换成最新版；本地分叉不覆盖，列为待嫁接',
  counts: { vendor: vendorFiles.length, same: count('same'), upgrade: count('upgrade'), blocked: count('blocked'), fork: count('fork'), vendorOnly: count('vendor-only'), addedDeps: planned.size, adoptable: adoptable.length, latest: latestFiles.length },
  applied: apply,
  adopted,
  files: rows,
  adoptable,
};

if (apply) {
  for (const r of rows.filter((x) => x.status === 'upgrade')) fs.copyFileSync(path.join(LATEST, r.file), path.join(VENDOR, r.file));
  for (const a of planned) { fs.mkdirSync(path.dirname(path.join(VENDOR, a)), { recursive: true }); fs.copyFileSync(path.join(LATEST, a), path.join(VENDOR, a)); }
}
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(summary, null, 1));
console.log(JSON.stringify({ out, ...summary.counts, applied: apply }, null, 1));
for (const r of rows.filter((x) => x.status !== 'same')) console.log(r.status.padEnd(8), r.file, r.vendorLines ? `${r.vendorLines}→${r.latestLines}` : '', r.reason || '', r.adds?.length ? `+deps ${r.adds.join(',')}` : '');
