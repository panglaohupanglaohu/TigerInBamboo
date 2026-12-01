// r324：门禁换口径 —— 按 done 条目切片（slice(A,B)）已用尽（done 且证据存在的条目 247 条，
// slice(254,280) 为空），从此改成**按测试名单**取：全量 tests/*-browser.cjs 减去所有批次里已 PASS 的，
// 剩下的就是真残差（本轮实测 398 支：243 PASS / 22 记录红 / 133 从未跑）。
// 用法：node tools/sweep-browsercjs-r324-neverrun.mjs <A> <B> <out.json>
// 硬口径：串行；单支超时 300s；已知慢支（ao-modes/ao-stages）放在末尾，避免一开头就吃掉半小时。
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';

const A = Number(process.argv[2] ?? 0);
const B = Number(process.argv[3] ?? 12);
const OUT = process.argv[4] ?? `artifacts/coverage/_sweep-browsercjs-r324-never-${A}-${B}.json`;

const all = fs.readdirSync('tests').filter((f) => f.endsWith('-browser.cjs')).sort();
const tried = new Set(), passed = new Set();
for (const f of fs.readdirSync('artifacts/coverage').filter((x) => /^_sweep-browsercjs-r3.*\.json$/.test(x))) {
  let j; try { j = JSON.parse(fs.readFileSync(path.join('artifacts/coverage', f), 'utf8')); } catch { continue; }
  for (const r of j.results || []) { tried.add(r.f); if (r.code === 0) passed.add(r.f); }
}
const SLOW = ['ao-modes-browser.cjs', 'ao-stages-browser.cjs', 'ao-stages-five-baked-browser.cjs'];
const never = all.filter((f) => !tried.has(f)).sort((a, b) => (SLOW.includes(a) ? 1 : 0) - (SLOW.includes(b) ? 1 : 0));
/* r325：切片是**对「当前没跑过的名单」按位取**，而每跑完一批这份名单就变短 →
 * 连续两批用 [24,36) / [36,48) 会**跳过**中间 12 支（r325 实测：第 4 批实际跑到了原第 48–60 位）。
 * 所以补一个显式名单模式：`--names a.cjs,b.cjs,...`，绕开按位取，专门补跳过的洞。 */
const NAMES = (process.argv[2] === '--names') ? String(process.argv[3] || '').split(',').map((x) => x.trim()).filter(Boolean) : null;
const runList = NAMES ?? never.slice(A, B);
console.log(JSON.stringify({ all: all.length, tried: tried.size, passed: passed.size, never: never.length, range: NAMES ? 'names' : [A, B], toRun: runList.length, out: OUT }));

const env = { ...process.env, NODE_PATH: '/tmp/pw-shim:/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules' };
const results = [];
const flush = () => fs.writeFileSync(OUT, JSON.stringify({ source: 'never-run', all: all.length, range: [A, B], total: results.length, bad: results.filter((x) => x.code !== 0).length, results }, null, 2));
for (const f of runList) {
  const t0 = Date.now();
  const r = await new Promise((res) => {
    execFile('node', [path.join('tests', f)], { env, timeout: 300000, maxBuffer: 8 << 20 }, (err, stdout, stderr) => {
      res({ code: err ? (err.code ?? 1) : 0, out: (stdout || '') + (stderr || '') });
    });
  });
  const tail = r.out.trim().split('\n').slice(-3).join(' | ').slice(0, 300);
  results.push({ f, code: r.code, ms: Date.now() - t0, tail });
  console.log(`${r.code === 0 ? 'PASS' : 'FAIL'} ${f} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  flush();
}
console.log('DONE', results.filter((x) => x.code === 0).length, '/', results.length);
