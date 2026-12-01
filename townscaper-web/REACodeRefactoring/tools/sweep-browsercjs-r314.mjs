// r314 浏览器档漂移门禁 · 第 3 批：按证据 mtime 升序取第 72–97 条 done，
// 抽其证据里引用的 tests/*-browser.cjs，去重、跳过 r310/r311 已 PASS 的，串行跑。
// 硬口径：必须串行（并发 >1 会出假红，见 r310 第 148 条）。
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';

const ROOT = process.cwd();
const data = JSON.parse(fs.readFileSync('learn/data.js', 'utf8').replace(/^window\.LEARN\s*=\s*/, '').replace(/;\s*$/, ''));
const done = data.items.filter((i) => i.status === 'done' && i.reviewEvidence && fs.existsSync(i.reviewEvidence));
const withM = done.map((i) => ({ ...i, m: fs.statSync(i.reviewEvidence).mtimeMs })).sort((a, b) => a.m - b.m);

const A = Number(process.argv[2] ?? 71);
const B = Number(process.argv[3] ?? 97);
const batch = withM.slice(A, B);

const prevPass = new Set();
for (const f of ['artifacts/coverage/_sweep-browsercjs-r310.json', 'artifacts/coverage/_sweep-browsercjs-r311.json']) {
  if (!fs.existsSync(f)) continue;
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const r of j.results || []) if (r.code === 0) prevPass.add(r.f);
}

const tests = new Set();
for (const it of batch) {
  const md = fs.readFileSync(it.reviewEvidence, 'utf8');
  for (const m of md.matchAll(/tests\/[A-Za-z0-9_\-.]*-browser\.cjs/g)) tests.add(path.basename(m[0]));
}
const list = [...tests].filter((f) => fs.existsSync(path.join('tests', f))).sort();
const runList = list.filter((f) => !prevPass.has(f));
console.log(JSON.stringify({ batchClips: batch.length, first: batch[0]?.id, last: batch.at(-1)?.id, refd: list.length, toRun: runList.length, skipped: list.length - runList.length }));

const env = { ...process.env, NODE_PATH: '/tmp/pw-shim:/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules' };
const results = [];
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
  fs.writeFileSync('artifacts/coverage/_sweep-browsercjs-r314.json', JSON.stringify({ total: results.length, bad: results.filter((x) => x.code !== 0).length, batchIds: batch.map((b) => b.id), results }, null, 2));
}
console.log('DONE', results.filter((x) => x.code === 0).length, '/', results.length);
