// r316 浏览器档漂移门禁 · 续跑器：按证据 mtime 升序取第 A–B 条 done，
// 抽其证据里引用的 tests/*-browser.cjs，去重、跳过历史批次已 PASS 的，串行跑。
// 与 r311/r314 版的差别：结果写独立文件（带批次区间），不覆盖前几批的账。
// 硬口径：必须串行（并发 >1 会出假红，见 r310 第 148 条）。
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';

const d = JSON.parse(fs.readFileSync('learn/data.js', 'utf8').replace(/^window\.LEARN\s*=\s*/, '').replace(/;\s*$/, ''));
const done = d.items.filter((i) => i.status === 'done' && i.reviewEvidence && fs.existsSync(i.reviewEvidence));
const withM = done.map((i) => ({ ...i, m: fs.statSync(i.reviewEvidence).mtimeMs })).sort((a, b) => a.m - b.m);

const A = Number(process.argv[2] ?? 97);
const B = Number(process.argv[3] ?? 123);
const OUT = process.argv[4] ?? `artifacts/coverage/_sweep-browsercjs-r316-${A}-${B}.json`;
const batch = withM.slice(A, B);

const prevPass = new Set();
for (const f of fs.readdirSync('artifacts/coverage').filter((x) => /^_sweep-browsercjs-r31[0-9].*\.json$/.test(x))) {
  const j = JSON.parse(fs.readFileSync(path.join('artifacts/coverage', f), 'utf8'));
  for (const r of j.results || []) if (r.code === 0) prevPass.add(r.f);
}

const tests = new Set();
for (const it of batch) {
  const md = fs.readFileSync(it.reviewEvidence, 'utf8');
  for (const m of md.matchAll(/tests\/[A-Za-z0-9_\-.]*-browser\.cjs/g)) tests.add(path.basename(m[0]));
}
const list = [...tests].filter((f) => fs.existsSync(path.join('tests', f))).sort();
const runList = list.filter((f) => !prevPass.has(f));
console.log(JSON.stringify({ range: [A, B], batchClips: batch.length, first: batch[0]?.id, last: batch.at(-1)?.id, refd: list.length, toRun: runList.length, skippedByHistPass: list.length - runList.length, out: OUT }));

const env = { ...process.env, NODE_PATH: '/tmp/pw-shim:/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules' };
const results = [];
const flush = () => fs.writeFileSync(OUT, JSON.stringify({ range: [A, B], total: results.length, bad: results.filter((x) => x.code !== 0).length, batchIds: batch.map((b) => b.id), results }, null, 2));
for (const f of runList) {
  const t0 = Date.now();
  const r = await new Promise((res) => {
    execFile('node', [path.join('tests', f)], { env, timeout: 300000, maxBuffer: 8 << 20 }, (err, stdout, stderr) => {
      res({ code: err ? (err.code ?? 1) : 0, out: (stdout || '') + (stderr || '') });
    });
  });
  const tail = r.out.trim().split('\n').slice(-4).join(' | ').slice(0, 400);
  results.push({ f, code: r.code, ms: Date.now() - t0, tail });
  console.log(`${r.code === 0 ? 'PASS' : 'FAIL'} ${f} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  flush();
}
console.log('DONE', results.filter((x) => x.code === 0).length, '/', results.length);
