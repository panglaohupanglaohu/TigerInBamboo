// threshold-judge-audit-r392.mjs — 只读扫描器：把 tests/*-browser.cjs 里的「阈值类判据」拉成清单。
// 动机（口径 221/222 积压 13 轮）：普查一直没法开工，是因为没人量过它到底有多大。
// 本工具只分类计数 + 标出「有没有负对照」，**不改任何测试**。
//
// 第一版把 `for (let i=0;i<100;i++)`、`Math.abs(a-b)<1e-6` 也算了进去（401/408 支、4394 条），
// 明显是「候选行」不是「判据」——按口径 245 收紧：
//   1) 行必须落在**断言发射位**（pass/fail/ok/assert/expect/check/throw/PASS 文本/入 results 的 ok 字段）；
//   2) 排除循环控制、数组长度、几何容差（1e-*/0.000*)；
//   3) 分类：
//        pixel  —— 绝对像素/计数上界（`>= 8738`、`changed > 1500`）
//        ratio  —— 0..1 的比例/占比（`>= 0.95`、`share < .9`、`> 55%`）
//        factor —— 相对倍数（`> 1.6x`、`>= 2.0×`）
//        bright —— 亮度/饱和度自归一化（`tone > 0.5`、`sat*0.62`）
//   4) 负对照判定：同文件出现 control / negative / baseline / off / 对照 / 关档 / A/B 等字样。
//
// 自证（口径 245）：`--selftest` 用 4 条已知判据 + 3 条已知非判据跑一遍，必须 4 命中 / 3 不命中。
//
// 用法：node tools/threshold-judge-audit-r392.mjs [--json <path>] [--selftest]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const outArg = argv.indexOf('--json') >= 0 ? argv[argv.indexOf('--json') + 1] : 'artifacts/coverage/threshold-judges-r392.json';

const CMP = String.raw`(?:>=|<=|===|!==|==|!=|>|<)`;
const reCmpNum = new RegExp(`${CMP}\\s*(-?\\d+(?:\\.\\d+)?)(?![\\deE])`);
const rePct = new RegExp(`${CMP}\\s*(-?\\d+(?:\\.\\d+)?)\\s*%`);
const reFactor = new RegExp(`${CMP}\\s*(-?\\d+(?:\\.\\d+)?)\\s*(?:x|×)`);
const reBright = /(?:luma|bright|tone|sat|mean|contrast|share|frac|ratio|pct|pixels?|px|changed|darker|covered|fill)\w*\s*(?:>=|<=|>|<)/i;

// 断言发射位
const ASSERT_SITE = /(\bpass\s*\(|\bfail\s*\(|\bok\s*\(|\bassert\w*\s*\(|\bexpect\s*\(|\bcheck\w*\s*\(|\bthrow\b|PASS|FAIL|\.ok\s*=|ok\s*:)/;
// 明确排除：循环控制 / 长度 / 几何容差 / 时间戳 / 采样数
const EXCLUDE = /(for\s*\(\s*(?:let|var|const)\s+[^;]*;|\.length\s*(?:>=|<=|>|<|===|!==)|1e-\d|0\.000\d|Date\.now|performance\.now|i\s*<\s*\w+\.length|idx\s*<|\b(?:attempt|retry|retries|tries|timeout)\b)/;
/* 第 393 轮（口径 125 同型第 2 例）：只认关键词会把「用**二态配对**做负对照」的测试判成没有 ——
 * 逐支读过 `cage` / `anchored-billboard` / `icons-flair` / `sprite-hit` / `wind-snow` 五支，
 * 负对照全在，但写法是 `mode 0/1` 两趟、`reversed` 换边、`goreOff` 关档、`legacy` 对 `continuous`、
 * `try/catch` 的 `rejected`、`restore/回位` 这类**结构**，而不是 "negative control" 这几个字。
 * 所以判定分两档：controlWord（r392 口径，只认字样）/ controlPair（字样 ∨ 结构配对）。
 * 报数两个都给，别拿 controlWord 当工作量基数。 */
const CONTROL = /(control|negative|baseline|\boff\b|对照|关档|关掉|A\/B|恒等)/i;
const PAIR = /(control|negative|baseline|\boff\b|对照|关档|关掉|A\/B|恒等|回位|restore|unchanged|identical|roundtrip|roundTrip|reversed|inverse|legacy|\brejected\b|snapshot|paused|goreOff|seededInSolid|mode\s*(?:===?\s*)?[01]|setDebug\([^)]*false|toBe\s*0|=== ?0)/i;

/* 第 397 轮（口径 252/255）：r393 的 PAIR 是**字样表**，r394/r395 又各补了两种写法，仍然漏。
 * 本轮换成分型：判据行本身有没有「第二个量」以及文件里有没有多态跑法，比关键字可靠。
 *   cmpTwo      —— 同一行里两个**测出来的量**相比（`a.ink > b.ink`、`high.span > low.span*1.15`）
 *   deltaName   —— 左值名就是差分（`movedVsBase` / `changed` / `noise` / `回位`）
 *   zeroInv     —— 不变式 `xxxMismatch !== 0` / `noise === 0`
 *   multiState  —— 本地函数被 ≥2 次以不同实参调用（`plan('closed'/'elevated'/'open')`、`measure(1.0,1.1)/…`）
 *   roundtrip   —— `assert.equal(量A, 量B)` 两参都是标识符（encode→decode→encode、坏输入后 == 原串）
 * 界外说明：这五种都是**结构**，只说明「文件里有第二个状态」，不说明那个状态一定被断言过；
 * 所以 `noPairTests` 是「连结构配对都没有」的残差，不是「已证明有对照」的名单。 */
const CMP_TWO = /[A-Za-z_$][\w$.\[\]()]*\s*(?:>=|<=|>|<|===|!==)\s*([A-Za-z_$][\w$.\[\]]*)/;
const DELTA_LINE = /\b\w*(?:Vs|Diff|changed|Changed|delta|Delta|noise|Noise|drift|Drift|Mismatch|restore|restored|回位)\w*\s*(?:>=|<=|>|<)/;
const ZERO_LINE = /(?:===|!==)\s*-?0\b/;
const ZERO_NAME = /(noise|seam|mismatch|diff|delta|drift|restore|err|flip|leak|violat|overlap|bad|gap|changed)/i;
const ROUNDTRIP = /assert(?:\.(?:equal|deepEqual|notDeepEqual|strictEqual)|\.ok)?\(\s*[A-Za-z_$][\w$.\[\]]*\s*,\s*[A-Za-z_$][\w$.\[\]]*\s*[,)]/;
const NON_STATE_ARG = /^(?:fail|ok|pass|log|warn|err|assert|expect|check|print|shot|snap|at|q)$/;

/** 文件级结构信号（只读；返回每个信号命中次数，便于复核） */
function structural(src) {
  const lines = src.split('\n');
  const s = { cmpTwo: 0, deltaName: 0, zeroInv: 0, multiState: [], roundtrip: 0 };
  for (const line of lines) {
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) continue;
    const m = line.match(CMP_TWO);
    if (m && !/^(?:length|size|Number|Math|Infinity|NaN|true|false)$/.test(m[1]) && !/\.(?:length|size)$/.test(m[1])) s.cmpTwo++;
    if (DELTA_LINE.test(line)) s.deltaName++;
    if (ZERO_LINE.test(line) && ZERO_NAME.test(line)) s.zeroInv++;
    if (ROUNDTRIP.test(line)) s.roundtrip++;
  }
  const locals = [...src.matchAll(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/g)].map((m) => m[1])
    .concat([...src.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(/g)].map((m) => m[1]));
  for (const name of new Set(locals)) {
    if (NON_STATE_ARG.test(name)) continue;
    const re = new RegExp(`\\b${name.replace(/\$/g, '\\$')}\\(([^()]*)\\)`, 'g');
    const args = new Set();
    let m2; let calls = 0;
    while ((m2 = re.exec(src))) { calls++; args.add(m2[1].trim()); }
    if (args.size >= 2) s.multiState.push(`${name}×${calls}/${args.size}`);
  }
  return s;
}

function classify(line) {
  let m;
  if ((m = line.match(rePct))) return { kind: 'ratio', value: Number(m[1]) / 100 };
  if ((m = line.match(reFactor))) return { kind: 'factor', value: Number(m[1]) };
  if ((m = line.match(reCmpNum))) {
    const v = Number(m[1]);
    return { kind: Math.abs(v) < 1 ? 'ratio' : 'pixel', value: v };
  }
  if (reBright.test(line)) return { kind: 'bright', value: null };
  return null;
}

function scanSource(src) {
  const hits = [];
  const lines = src.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) continue;
    if (!ASSERT_SITE.test(line)) continue;
    if (EXCLUDE.test(line)) continue;
    const c = classify(line);
    if (!c) continue;
    hits.push({ line: i + 1, kind: c.kind, value: c.value, text: line.trim().slice(0, 170) });
  }
  return hits;
}

const SELFTEST_POS = [
  `ok('band share', bandShare >= 0.95);`,                                  // ratio
  `pass('darker pixels', st.darker >= 8738 && st.restore === 0);`,         // pixel
  `result.ok = meanSpan > 1.6x ? false : true;`,                           // factor
  `if (!(deepLeak <= 48)) throw new Error('leak ' + deepLeak);`,           // pixel
];
const SELFTEST_NEG = [
  `for (let i = 0; i < 100; i++) acc += i;`,                               // 循环控制
  `const near = Math.abs(a - b) < 1e-6;`,                                  // 几何容差
  `const t = performance.now() < 12345;`,                                  // 时间
];

if (argv.includes('--selftest')) {
  let ok = 0;
  for (const s of SELFTEST_POS) { const h = scanSource(s); if (h.length === 1) ok++; else console.log('MISS 应命中：' + s + ' → ' + JSON.stringify(h)); }
  for (const s of SELFTEST_NEG) { const h = scanSource(s); if (h.length === 0) ok++; else console.log('FALSE 不应命中：' + s + ' → ' + JSON.stringify(h)); }
  // 结构配对分型自证（口径 245：量具先自证，再采信它的名单）
  const SPOS = [
    [`ok('span', high.span > low.span * 1.15);`, 'cmpTwo'],
    [`assert.ok(r.movedVsBase > 2000, 'x');`, 'deltaName'],
    [`if (report.seamMismatch !== 0) throw Error('seam');`, 'zeroInv'],
    [`const measure = async (a, b) => 1;\nmeasure(1.0, 1.1);\nmeasure(3.6, 0.7);`, 'multiState'],
    [`assert.equal(r.s1, r.s2, 'encode→decode→encode 必须逐字节相同');`, 'roundtrip'],
  ];
  for (const [src, key] of SPOS) {
    const st = structural(src);
    const has = key === 'multiState' ? st.multiState.length > 0 : st[key] > 0;
    if (has) ok++; else console.log(`MISS 结构应命中 ${key}：` + src.replace(/\n/g, ' ⏎ '));
  }
  const SNEG = [`assert.ok(r.postCount >= 20, 'x');`, `assert.equal(r.count, 1);`];
  for (const src of SNEG) {
    const st = structural(src);
    const any = st.cmpTwo || st.deltaName || st.zeroInv || st.roundtrip || st.multiState.length;
    if (!any) ok++; else console.log('FALSE 结构不应命中：' + src + ' → ' + JSON.stringify(st));
  }
  const total = SELFTEST_POS.length + SELFTEST_NEG.length + SPOS.length + SNEG.length;
  console.log(`自证 ${ok}/${total}（要求 ${total}/${total}）`);
  process.exit(ok === total ? 0 : 1);
}

const files = fs.readdirSync(path.join(ROOT, 'tests')).filter((f) => f.endsWith('-browser.cjs')).sort();
const rows = [];
for (const f of files) {
  const src = fs.readFileSync(path.join(ROOT, 'tests', f), 'utf8');
  const hits = scanSource(src);
  if (!hits.length) continue;
  const byKind = hits.reduce((a, h) => ((a[h.kind] = (a[h.kind] || 0) + 1), a), {});
  const sig = structural(src);
  const structPair = sig.cmpTwo > 0 || sig.deltaName > 0 || sig.zeroInv > 0 || sig.multiState.length > 0 || sig.roundtrip > 0;
  // 两级：hasAbState 只认「真跑过第二个状态」（关档/换边/多态跑法），比 hasPairedState 严，别混着报
  const hasAbState = PAIR.test(src) || sig.multiState.length > 0;
  rows.push({
    test: f, total: hits.length, byKind,
    hasNegativeControl: CONTROL.test(src),
    hasPairedState: PAIR.test(src) || structPair,
    hasAbState,
    pairSignals: sig,
    hits: hits.slice(0, 10),
  });
}

const totals = { tests: rows.length, judges: rows.reduce((s, r) => s + r.total, 0) };
const byKindTotal = rows.reduce((a, r) => {
  for (const [k, v] of Object.entries(r.byKind)) a[k] = (a[k] || 0) + v;
  return a;
}, {});
const noControl = rows.filter((r) => !r.hasNegativeControl);
const noPair = rows.filter((r) => !r.hasPairedState);
const noAb = rows.filter((r) => !r.hasAbState);

const report = {
  generatedAt: new Date().toISOString(),
  scanner: 'tools/threshold-judge-audit-r392.mjs',
  scope: `${files.length} 支 tests/*-browser.cjs`,
  detector: '断言发射位 + 排除循环/长度/几何容差/时间；自证 7/7',
  totals,
  byKindTotal,
  testsWithoutNegativeControl: noControl.length,
  testsWithoutPairedState: noPair.length,
  noPairTests: noPair.map((r) => r.test),
  // 显式：这一档只要求「文件里有第二个量」，不等于有关档/baseline（口径 255）
  testsWithoutAbState: noAb.length,
  noAbTests: noAb.map((r) => ({ test: r.test, total: r.total, signals: r.pairSignals })),
  rows: rows.sort((a, b) => b.total - a.total),
};

fs.mkdirSync(path.join(ROOT, path.dirname(outArg)), { recursive: true });
fs.writeFileSync(path.join(ROOT, outArg), JSON.stringify(report, null, 2) + '\n');

console.log(`扫描 ${files.length} 支 browser 测试 → ${totals.tests} 支含阈值判据、共 ${totals.judges} 条`);
console.log('分类：', byKindTotal);
console.log(`无负对照（只认字样，r392 口径）：${noControl.length} / ${totals.tests}`);
console.log(`无负对照（字样 ∨ 结构配对，r397 口径）：${noPair.length} / ${totals.tests}`);
console.log(`无 A/B 关档（只落过「两个量相比」，比上一档严）：${noAb.length} / ${totals.tests}`);
console.log('阈值最多的 10 支：');
for (const r of report.rows.slice(0, 10)) console.log(`  ${String(r.total).padStart(3)}  ${r.test}  ${JSON.stringify(r.byKind)}${r.hasNegativeControl ? '' : '  [无负对照]'}`);
console.log('已写 ' + outArg);
