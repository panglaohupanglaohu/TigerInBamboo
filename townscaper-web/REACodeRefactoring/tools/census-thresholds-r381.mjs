#!/usr/bin/env node
// r381 · 阈值类判据普查（口径 221/222/238）
// 静态扫描 tests/ 下所有断言里的「写死数字 / 写死比例」，按来源分类：
//   W = 世界生成供给（种子/格数/构件数）  → 应改「机会==实现」结构判据或扩样本
//   G = 几何构造常数（板厚/层高/帘宽）    → 应与 src 常数对账
//   A = 美术标定（色/亮度/密度）          → 降级为读数
//   S = 自归一化阈值（k×邻域均值 / k×旧档 / 占比<k） → 改方向性计数（口径 238）
// 用法：node tools/census-thresholds-r381.mjs [--json]
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const TESTS = path.join(ROOT, 'tests');

const CMP = /(===|!==|>=|<=|>|<)/g;
const NUM_LIT = /(?<![.\w])-?\d+(?:\.\d+)?(?:e-?\d+)?/i;

// 指标名 → 语义类别（按出现顺序优先匹配）
const NAME_RULES = [
  [/selfnorm|self_norm|ringDark|darkFrac|brightFrac|satRatio|relDiff|ratioTo|vsOff|vsOn|thanOff|thanOn|_vsoff|_vson/i, 'S'],
  [/frac|share|ratio|pct|percent|rate|‰|permille/i, 'S'],
  [/arch|voussoir|instanc|count|total|num|n[A-Z]|cells?|blocks?|tiles?|seeds?|houses?|windows?|doors?|verts?|tris?|edges?|nodes?|leaves?|tufts?|runs?/i, 'W'],
  [/thick|thickness|width|height|depth|slab|layer|level|radius|len|length|gap|sag|spacing|apothem|curtain|notch|up|drop/i, 'G'],
  [/color|rgb|hue|sat'|luma|lum|bright|dark|light|mean|median|px|pixel|noise|diff|area|allowed/i, 'A'],
];

const ARTIFACT_KEYS = /^(px|pixels?|noise|diff|area|allowed|tolerance|eps|epsilon)$/i;

function classify(metric) {
  if (!metric) return 'A';
  for (const [re, kind] of NAME_RULES) if (re.test(metric)) return kind;
  return 'A';
}

// 自归一化写法：右侧是「系数 × 变量」或「变量 / 变量」
function selfNormalized(rhs) {
  if (!rhs) return false;
  if (/\d*\.?\d+\s*\*\s*[A-Za-z_$]/.test(rhs)) return true;
  if (/[A-Za-z_$][\w.$\[\]']*\s*\/\s*[A-Za-z_$]/.test(rhs)) return true;
  if (/\b(mean|avg|average|base|off|on|prev|old)\b/i.test(rhs) && /\d*\.?\d+\s*\*/.test(rhs)) return true;
  return false;
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name === 'node_modules') continue; walk(p, out); }
    else if (/\.(mjs|cjs|js)$/.test(e.name)) out.push(p);
  }
  return out;
}

const files = walk(TESTS);
const rows = [];
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8').split('\n');
  src.forEach((line, i) => {
    if (/^\s*(\/\/|\*)/.test(line)) return;
    // 找出该行所有「比较 + 数字字面量」的组合
    const re = /([A-Za-z0-9_$.\[\]'"]{2,60})\s*(===|!==|>=|<=|>|<|=)\s*(-?\d+(?:\.\d+)?(?:e-?\d+)?)/gi;
    let m;
    while ((m = re.exec(line))) {
      const [, lhs, op, lit] = m;
      if (op === '=' && !/=/.test(line.slice(m.index + lhs.length, m.index + lhs.length + 3))) {
        // 纯赋值 = / += 之类不算判据，跳过（除非是 assert 行）
        if (!/assert|expect|check|ok\(|throw|if\s*\(/i.test(line)) continue;
      }
      // 取该行是否在断言上下文
      const isAssert = /assert|expect|check|ok\(|throw|console\.(log|error)|if\s*\(|strict/i.test(line);
      if (!isAssert) continue;
      const rhsTail = line.slice(m.index + m[0].length, m.index + m[0].length + 80);
      rows.push({
        file: path.relative(ROOT, f),
        line: i + 1,
        lhs: lhs.trim(),
        op,
        lit,
        kind: classify(lhs),
        selfnorm: selfNormalized(rhsTail) || /frac|share|ratio|pct|percent|rate/i.test(lhs),
        text: line.trim().slice(0, 160),
      });
    }
  });
}

// 与 src 常数对账：该字面量是否在 src/ 里以常量形式出现
const srcFiles = walk(path.join(ROOT, 'src'));
const srcBlob = srcFiles.map(f => fs.readFileSync(f, 'utf8')).join('\n');
for (const r of rows) {
  r.inSrc = new RegExp(`(?<!\\d)${r.lit.replace('.', '\\.')}(?!\\d)`).test(srcBlob);
}

const byKind = {};
for (const r of rows) (byKind[r.kind] ||= []).push(r);

const summary = {
  files: files.length,
  mjs: files.filter(f => f.endsWith('.mjs')).length,
  browser: files.filter(f => f.endsWith('-browser.cjs')).length,
  total: rows.length,
  byKind: Object.fromEntries(Object.entries(byKind).map(([k, v]) => [k, v.length])),
  selfnorm: rows.filter(r => r.selfnorm).length,
  inSrc: rows.filter(r => r.inSrc).length,
};

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ summary, rows }, null, 1));
  process.exit(0);
}

const L = [];
L.push('# 阈值类判据普查（r381 · 口径 221/222/238）');
L.push('');
L.push(`- 扫描范围：\`tests/\` 下 ${summary.files} 个 js（${summary.mjs} 支 \`.mjs\` + ${summary.browser} 支 \`-browser.cjs\`）`);
L.push(`- 抓到「比较 + 数字字面量」判据 **${summary.total}** 处；其中自归一化写法嫌疑 **${summary.selfnorm}** 处；字面量在 \`src/\` 里以常数出现 **${summary.inSrc}** 处`);
L.push('');
L.push('## 分类计数');
L.push('');
L.push('| 类 | 含义 | 条数 |');
L.push('|---|---|---|');
const MEAN = { W: '世界生成供给（计数）', G: '几何构造常数（尺寸）', A: '美术标定/像素读数', S: '比例型（易自归一化）' };
for (const k of ['W', 'G', 'S', 'A']) L.push(`| ${k} | ${MEAN[k]} | ${byKind[k]?.length || 0} |`);
L.push('');
for (const k of ['S', 'W', 'G']) {
  const list = (byKind[k] || []).filter(r => r.selfnorm || k !== 'A').slice(0, 400);
  L.push(`## ${k} 类明细（${list.length} 条，按文件）`);
  L.push('');
  L.push('| 文件 | 行 | 判据 | 字面量 | src 有同值常数 |');
  L.push('|---|---|---|---|---|');
  for (const r of list) {
    L.push(`| ${r.file} | ${r.line} | \`${r.lhs.replace(/\|/g, '\\|')} ${r.op} ${r.lit}\` | ${r.lit} | ${r.inSrc ? 'yes' : ''} |`);
  }
  L.push('');
}
console.log(L.join('\n'));
