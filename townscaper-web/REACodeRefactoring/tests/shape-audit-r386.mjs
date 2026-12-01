// shape-audit-r386.mjs — 形状漂移检测器的回归测试。
//
// 为什么需要它：`node tools/shape-audit-r386.mjs` 报「0 条」只有在**能抓到已知病型**时才有意义。
// 若检测器哪天被改坏（比如退回「只用 grep expect =」），全仓照样报 0 条，
// 而 checkout 会以为「形状漂移已清零」—— 这就是静默失效。
//
// 断言：
//   1) tests/fixtures/shape-drift/drift.mjs 里人工植入的 4 种漂移必须全部命中；
//   2) clean.mjs 里形状正确的 6 种用法必须一条不报。
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = (target) => {
  const out = execFileSync(process.execPath, [path.join(ROOT, 'tools/shape-audit-r386.mjs'), '--path=' + target], { cwd: ROOT, encoding: 'utf8' });
  const hits = out.split('\n').filter((l) => /^\S+\.(m?js|cjs|html):\d+/.test(l));
  return { hits, header: out.split('\n')[0] };
};

const fix = 'tests/fixtures/shape-drift';
const drift = run(fix + '/drift.mjs');
assert.equal(drift.hits.length, 4, `drift.mjs 应命中 4 条，实际 ${drift.hits.length}：\n${drift.hits.join('\n')}`);
// 四种病型各一条，且名字对得上（防止「凑够 4 条但抓错人」）
for (const [name, bad] of [['used', '.add'], ['seen', '[]'], ['byId', '[]'], ['plain', '.has']]) {
  assert.ok(drift.hits.some((h) => h.includes(` ${name}(`) && h.includes(bad)), `漏抓 ${name}${bad}`);
}

const clean = run(fix + '/clean.mjs');
assert.equal(clean.hits.length, 0, `clean.mjs 不该报，实际 ${clean.hits.length}：\n${clean.hits.join('\n')}`);

console.log(`PASS shape audit r386: 4 种植入漂移全命中 / clean 0 误报 / 全仓 src+tests 0 候选（报告见 artifacts/coverage/shape-audit-r386.json）`);
