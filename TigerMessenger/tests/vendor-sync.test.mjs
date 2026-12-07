// vendor-sync 工具的两处判读修复（vendor 同步收尾）：
//   ① export const A = 1, B = 2 —— 逗号后的声明符也算导出（splash-c07-still.js 的 CROWN_LIFE / RING_LIFE / RING_DELAYS 曾被误判缺导出 → blocked）；
//   ② 只在合并提交（冲突解决）里出现过的历史版本也算「重构库历史」（ballistic-table / birds 曾因 --follow 略过合并而误判 fork）。
// 用 4e52ed335（同步前）副本里的这三个文件拼一个临时副本，跑 dry run 判读；另核 fork 行带 localLines / tmMarks。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const TM = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PRE = '4e52ed335', VREL = 'TigerMessenger/src/vendor/townscaper-rea-refactoring/src';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vsync-')), vendor = path.join(tmp, 'src'), out = path.join(tmp, 'out.json');
for (const f of ['life/splash-c07.js', 'core/ballistic-table.js', 'life/birds.js', 'core/render-mode.js']) {
  fs.mkdirSync(path.dirname(path.join(vendor, f)), { recursive: true });
  fs.writeFileSync(path.join(vendor, f), execFileSync('git', ['show', `${PRE}:${VREL}/${f}`], { cwd: TM, maxBuffer: 1e8 }));
}
execFileSync(process.execPath, ['tools/refactor/vendor-sync.mjs', '--vendor', vendor, '--out', out], { cwd: TM, stdio: 'ignore' });
const j = JSON.parse(fs.readFileSync(out, 'utf8'));
const row = (f) => j.files.find((r) => r.file === f);

test('多声明符导出：splash-c07 旧版可升级（新 still 文件的 export const 逗号声明符都算导出）', () => {
  assert.equal(row('life/splash-c07.js').status, 'upgrade', row('life/splash-c07.js').reason);
  assert.deepEqual(row('life/splash-c07.js').adds.sort(), ['life/splash-c07-motion.js', 'life/splash-c07-still.js']);
});

test('合并提交里的历史版本算历史：ballistic-table / birds 旧版判 upgrade 而不是 fork', () => {
  for (const f of ['core/ballistic-table.js', 'life/birds.js']) assert.equal(row(f).status, 'upgrade', f);
});

test('正式副本：fork 行写明 localLines 与 tmMarks，带 [TM] 的 fork 不许 --take', () => {
  const o2 = path.join(tmp, 'real.json');
  execFileSync(process.execPath, ['tools/refactor/vendor-sync.mjs', '--out', o2], { cwd: TM, stdio: 'ignore' });
  const r = JSON.parse(fs.readFileSync(o2, 'utf8'));
  for (const x of r.files.filter((x) => x.status === 'fork')) { assert.equal(typeof x.localLines, 'number', x.file); assert.equal(typeof x.tmMarks, 'number', x.file); }
  const tm = r.files.find((x) => x.status === 'fork' && x.tmMarks > 0);
  if (tm) assert.throws(() => execFileSync(process.execPath, ['tools/refactor/vendor-sync.mjs', '--take', tm.file, '--out', path.join(tmp, 't.json')], { cwd: TM, stdio: 'pipe' }));
});
