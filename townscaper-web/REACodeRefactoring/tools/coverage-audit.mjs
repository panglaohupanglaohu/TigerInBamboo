// coverage-audit.mjs — 只读全账审计：把 285 条逐条按 runbook §0 的四条口径 + §3 的证据结构化要求重算一遍。
//
// 用法：
//   node tools/coverage-audit.mjs            # 文本摘要 + 违规清单（有违规退出码 1）
//   node tools/coverage-audit.mjs --json     # 机器可读
//   node tools/coverage-audit.mjs --limit 40 # 每类违规最多列多少条（默认 25）
//
// 只读：不改 learn/data.js、不改 learn/coverage-progress.json、不删 artifacts。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const p = (...a) => path.join(ROOT, ...a);
const argv = process.argv.slice(2);
const asJson = argv.includes('--json');
const LIMIT = Number((argv[argv.indexOf('--limit') + 1] || '').trim()) || 25;

const raw = fs.readFileSync(p('learn/data.js'), 'utf8');
const data = JSON.parse(raw.replace(/^window\.LEARN\s*=\s*/, '').replace(/;\s*$/, ''));
const items = data.items || [];

const gifsDir = path.resolve(ROOT, '../../REA-agent/gifs');
const videos = new Set(
  fs.existsSync(gifsDir)
    ? fs.readdirSync(gifsDir).filter((f) => f.endsWith('.mp4')).map((f) => path.basename(f, '.mp4'))
    : [],
);

const counts = {};
const violations = {
  noFramesJson: [],
  decodedZero: [],
  decodedMismatch: [],
  evidenceMissing: [],
  noMp4: [],
  noContactSheet: [],
  evidenceTooThin: [],
  evidenceNoFrameSection: [],
  evidenceNoVerdict: [],
  evidenceNoVerify: [],
  testRefMissing: [],
  runtimeWithoutImpl: [],
  doneWithoutRuntime: [],
  doneWithoutNative: [],
};

const ids = new Set();
for (const it of items) {
  const id = String(it.id);
  if (ids.has(id)) violations.evidenceMissing.push(`${id} 重复登记（data.js 里出现两次）`);
  ids.add(id);
  counts[it.status] = (counts[it.status] || 0) + 1;

  const dir = p('artifacts/coverage', id);
  const seqPath = path.join(dir, 'frames.json');
  let decoded = null;
  if (!fs.existsSync(seqPath)) violations.noFramesJson.push(id);
  else {
    try {
      decoded = JSON.parse(fs.readFileSync(seqPath, 'utf8')).decoded;
    } catch {
      violations.noFramesJson.push(`${id}（frames.json 解析失败）`);
    }
  }
  if (decoded === 0) violations.decodedZero.push(id);
  if (decoded != null && it.decodedFrames !== decoded)
    violations.decodedMismatch.push(`${id} data.js=${it.decodedFrames} frames.json=${decoded}`);

  const ev = it.reviewEvidence;
  let evText = null;
  if (!ev) violations.evidenceMissing.push(`${id} reviewEvidence 为空`);
  else if (!fs.existsSync(p(ev))) violations.evidenceMissing.push(`${id} → ${ev}`);
  else {
    evText = fs.readFileSync(p(ev), 'utf8');
    const bytes = Buffer.byteLength(evText, 'utf8');
    if (bytes < 400) violations.evidenceTooThin.push(`${id} → ${ev}（${bytes}B）`);
    // 证据模板（runbook §3）只约束新写的证据；老证据（r≤100）用的是同义标题或整段散文。
    // 判据按「有没有讲到这件事」而不是「标题字面相同」——全仓 192 种标题，逐字比会误报 43 条。
    if (!/逐帧|帧序|全帧|帧号|frame-?\d{3}/i.test(evText)) violations.evidenceNoFrameSection.push(`${id} → ${ev}`);
    if (!/判定|结论|边界|差距|未完成|剩余|限制/.test(evText)) violations.evidenceNoVerdict.push(`${id} → ${ev}`);
    if (!/验证|验收|PASS/i.test(evText)) violations.evidenceNoVerify.push(`${id} → ${ev}`);
    // 证据里引用的测试文件必须真的在盘上（r359）：否则「运行验收」这句话不可复核。
    // 只查形如 `…/tests/<name>.{mjs,cjs,js}` 的确定路径；带通配/占位符（* < >）的跳过。
    // 反例不算：证据里明写「该文件已不存在/不可复核」的是本轮查出并纠正过的，别二次误报。
    for (const m of evText.matchAll(/[A-Za-z0-9_./-]*tests\/[A-Za-z0-9_./-]+\.(?:mjs|cjs|js)/g)) {
      const ref = m[0];
      if (/[*<>]/.test(ref)) continue;
      const near = evText.slice(Math.max(0, m.index - 90), m.index + ref.length + 90);
      if (/不存在|已消失|缺失|未找到|不可复核|missing|does not exist/i.test(near)) continue;
      if (!fs.existsSync(p(ref))) violations.testRefMissing.push(`${id} → ${ref}`);
    }
  }

  if (!videos.has(id)) violations.noMp4.push(id);

  const sheets = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((f) => /^sheet-\d+\.jpg$/.test(f))
    : [];
  if (!sheets.length) violations.noContactSheet.push(`${id}（${it.decodedFrames} 帧）`);

  const st = it.reviewStages || {};
  if (st.runtimeAccepted === true && st.implementationVerified !== true)
    violations.runtimeWithoutImpl.push(id);
  if (it.status === 'done' && st.runtimeAccepted !== true && it.topic !== 'static')
    violations.doneWithoutRuntime.push(`${id}（topic=${it.topic}）`);
  if (it.status === 'done' && !(st.nativeRevisits || []).length)
    violations.doneWithoutNative.push(id);
}

const allIds = new Set(items.map((i) => String(i.id)));
const orphans = [...videos].filter((v) => !allIds.has(v));

const total = Object.values(counts).reduce((a, b) => a + b, 0);
const bad = Object.entries(violations).filter(([, v]) => v.length);
const result = {
  auditedAt: new Date().toISOString(),
  total,
  videos: videos.size,
  counts,
  violations: Object.fromEntries(bad.map(([k, v]) => [k, v])),
  violationCounts: Object.fromEntries(bad.map(([k, v]) => [k, v.length])),
  orphans,
  ok: bad.length === 0 && orphans.length === 0,
};

if (asJson) {
  console.log(JSON.stringify(result, null, 2));
} else {
  console.log(`审计时间 ${result.auditedAt}`);
  console.log(`data.js ${total} 条 · REA-agent/gifs ${videos.size} 个 mp4 · 状态 ${JSON.stringify(counts)}`);
  if (!bad.length) console.log('四条口径 + 证据结构：全部通过');
  for (const [k, v] of bad) {
    console.log(`\n✗ ${k}（${v.length}）`);
    v.slice(0, LIMIT).forEach((s) => console.log('   - ' + s));
    if (v.length > LIMIT) console.log(`   … 其余 ${v.length - LIMIT} 条见 --json`);
  }
  if (orphans.length) {
    console.log(`\n✗ mp4 未登记进 data.js（${orphans.length}）`);
    orphans.slice(0, LIMIT).forEach((s) => console.log('   - ' + s));
  }
  console.log(result.ok ? '\n结论：账实相符' : '\n结论：有缺口，见上');
}
process.exit(result.ok ? 0 : 1);
