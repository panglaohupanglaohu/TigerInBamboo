#!/usr/bin/env node
/**
 * shape-audit-r386.mjs — next[1]「形状漂移对账」的静态检索器。
 *
 * 病型：期望值按**旧 data 形状**取值（数组 vs Set vs Map vs TypedArray 互串）。
 * 历史检索式 `grep "expect ="` 只能抓到「显式拿旧常量做期望」的那一处，抓不到形状互串。
 *
 * 做法（每文件独立、不做跨文件类型推断）：
 *   1) 扫容器绑定，**锚定在 RHS 开头**：`const x = new Set(` / `this.x = []` / …
 *      同一文件里同名变量若出现**多种形状**（多是函数级 shadowing），整名跳过，不猜；
 *   2) 对唯一的形状，核该名字的每个成员访问 `x.y` 与下标 `x[`；
 *   3) 成员不属于该容器的 API 集 ⇒ 形状漂移候选。
 *
 * 输出：候选表（文件:行 名字 绑定形状 @绑定行 触发的成员）。
 * 用法：node tools/shape-audit-r386.mjs [--json] [--only=src|tests|both]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const asJson = argv.includes('--json');
const only = (argv.find((a) => a.startsWith('--only=')) || '').split('=')[1] || 'both';
const customPath = (argv.find((a) => a.startsWith('--path=')) || '').split('=')[1] || null;

const BAD = {
  set: new Set(['length', 'push', 'pop', 'indexOf', 'includes', 'map', 'filter', 'slice', 'sort', 'join', 'splice', 'concat', 'find', 'findIndex', 'some', 'every', 'reduce', 'at', 'flat', 'shift', 'unshift', 'reverse']),
  map: new Set(['length', 'push', 'pop', 'indexOf', 'includes', 'map', 'filter', 'slice', 'sort', 'join', 'splice', 'concat', 'find', 'findIndex', 'some', 'every', 'reduce', 'at', 'flat', 'shift', 'unshift', 'reverse']),
  array: new Set(['has', 'get', 'add', 'size', 'subarray', 'byteLength']),
  // TypedArray 本身就有 reduce/map/filter/some/every/forEach/find/indexOf/includes/join/slice/sort/reverse/fill
  typed: new Set(['has', 'get', 'add', 'size', 'push', 'pop', 'splice', 'concat', 'shift', 'unshift', 'flat', 'flatMap']),
  object: new Set(['has', 'get', 'add', 'push', 'pop', 'splice', 'map', 'filter', 'reduce', 'join', 'includes', 'forEach']),
};

// RHS 锚定
const KIND = [
  [/^new\s+Set\s*\(/, 'set'],
  [/^new\s+(?:Weak)?Map\s*\(/, 'map'],
  [/^new\s+(?:Uint8Array|Uint16Array|Uint32Array|Int8Array|Int16Array|Int32Array|Float32Array|Float64Array|Uint8ClampedArray)\s*\(/, 'typed'],
  [/^\[\s*\]/, 'array'],
  [/^new\s+Array\s*\(/, 'array'],
  [/^Array\s*\.\s*from\s*\(/, 'array'],
  [/^\[[^\]\n]*\]\s*(?:[,;)]|$)/, 'array'],   // 字面量数组（含内容）
  [/^\{/, 'object'],                          // 对象字面量：x[key] 合法、x.has 非法
  [/^Object\s*\.\s*create\s*\(/, 'object'],
];

const kindOf = (rhs) => {
  const t = rhs.trimStart();
  for (const [rx, k] of KIND) if (rx.test(t)) return k;
  return null;
};

const walk = (dir, out = []) => {
  if (!fs.existsSync(dir)) return out;
  if (fs.statSync(dir).isFile()) { if (/\.(m?js|cjs|html)$/.test(dir)) out.push(dir); return out; }
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!/node_modules|artifacts|\.git|^fixtures$/.test(e.name)) walk(p, out); }
    else if (/\.(m?js|cjs|html)$/.test(e.name)) out.push(p);
  }
  return out;
};

const files = [];
if (customPath) walk(path.resolve(ROOT, customPath), files);
else {
  if (only !== 'tests') walk(path.join(ROOT, 'src'), files);
  if (only !== 'src') walk(path.join(ROOT, 'tests'), files);
}

/** 按顶层逗号切分（忽略 ()[]{} 与字符串内部），用于拆 `const a=[], b=new Set()` */
const splitTop = (s) => {
  const out = [];
  let depth = 0, cur = '', q = null;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { cur += ch; if (ch === q && s[i - 1] !== '\\') q = null; continue; }
    if (ch === '"' || ch === "'" || ch === '`') { q = ch; cur += ch; continue; }
    if ('([{'.includes(ch)) depth++;
    if (')]}'.includes(ch)) depth--;
    if (ch === ',' && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur);
  return out;
};

const RESERVED = new Set(['of', 'in', 'if', 'for', 'while', 'return', 'typeof', 'new', 'delete', 'void', 'instanceof', 'case', 'switch', 'do', 'else', 'await', 'yield', 'function', 'class', 'const', 'let', 'var', 'this']);
const DECL = /(?:const|let|var)\s+(.+)$/;
const THIS = /this\s*\.\s*([A-Za-z_$][\w$]*)\s*=\s*([^\n]*)$/;

const findings = [];
let ambiguousNames = 0;
for (const f of files) {
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  // 1) 收集每个名字的全部绑定形状
  const binds = new Map();   // name -> [{k,line}]
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const declAll = /(?:const|let|var)\s+([^;]+)/g;
    let md;
    while ((md = declAll.exec(line))) {
      for (const part of splitTop(md[1])) {
        const m = part.match(/^\s*([A-Za-z_$][\w$]*)\s*=\s*([\s\S]*)$/);
        if (!m) continue;
        const name = m[1];
        const k = kindOf(m[2]);
        if (!binds.has(name)) binds.set(name, []);
        binds.get(name).push({ k, line: li + 1 });
      }
    }
    // pass B：行内嵌套声明（如 `const f = () => { const out = []; … }`）
    const nested = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/g;
    let nb;
    while ((nb = nested.exec(line))) {
      const name = nb[1];
      let i = nb.index + nb[0].length, depth = 0, q = null, rhs = '';
      for (; i < line.length; i++) {
        const ch = line[i];
        if (q) { rhs += ch; if (ch === q && line[i - 1] !== '\\') q = null; continue; }
        if (ch === '"' || ch === "'" || ch === '`') { q = ch; rhs += ch; continue; }
        if ('([{'.includes(ch)) depth++;
        if (')]}'.includes(ch)) { if (depth === 0) break; depth--; }
        if (depth === 0 && (ch === ',' || ch === ';')) break;
        rhs += ch;
      }
      if (!binds.has(name)) binds.set(name, []);
      binds.get(name).push({ k: kindOf(rhs), line: li + 1 });
    }
    const mt = line.match(THIS);
    if (mt) {
      const name = mt[1];
      if (!binds.has(name)) binds.set(name, []);
      binds.get(name).push({ k: kindOf(mt[2]), line: li + 1 });
    }
  }
  // 1b) 函数参数 → 形状未知（遮蔽了外层同名变量，是最主要的误报来源）
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const t = line.trimStart();
    if (t.startsWith('//') || t.startsWith('*')) continue;
    const rx = /(?:function\s*[A-Za-z_$]*\s*\(([^)]*)\))|(?:\(([^)]*)\)\s*=>)|(?:[A-Za-z_$][\w$]*\s*=>)/g;
    let pm;
    while ((pm = rx.exec(line))) {
      const list = (pm[1] ?? pm[2] ?? '').trim();
      if (!list) continue;
      for (const part of splitTop(list)) {
        const nm = (part.match(/^\s*\.\.\.\s*([A-Za-z_$][\w$]*)/) || part.match(/^\s*([A-Za-z_$][\w$]*)/) || [])[1];
        if (!nm || RESERVED.has(nm)) continue;
        if (!binds.has(nm)) binds.set(nm, []);
        binds.get(nm).push({ k: null, line: li + 1 });
      }
    }
  }

  // 2) 取**最近的前一条绑定**（同名在不同函数里常被重新绑定；按行序最近化）
  const byName = new Map();
  for (const [name, list] of binds) byName.set(name, list.sort((a, b) => a.line - b.line));
  const multi = [...byName.values()].filter((l) => l.length > 1).length;
  if (!byName.size) continue;
  // 3) 成员与下标对账（每条用法先用扫描推进取最近绑定）
  const names = [...byName.keys()].join('|');
  const rAny = new RegExp(`(^|[^\\w$.])([A-Za-z_$][\\w$]*)\\s*(\\??)\\.`, 'g');
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const t = line.trimStart();
    if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) continue;   // 注释/文档行不算用法
    let m;
    while ((m = rAny.exec(line))) {
      const name = m[2];
      if (RESERVED.has(name)) continue;
      const list = byName.get(name);
      if (!list) continue;
      let info = null;
      for (const b of list) { if (b.line <= li + 1) info = b; else break; }
      if (!info || !info.k) continue;
      const after = line.slice(m.index + m[0].length);
      const member = (after.match(/^([A-Za-z_$][\w$]*)/) || [])[1];
      if (!member) continue;
      const isCall = line.slice(m.index + m[0].length + member.length).trimStart().startsWith('(');
      if (info.k === 'object' && !isCall) continue;
      if (BAD[info.k].has(member)) {
        findings.push({ file: path.relative(ROOT, f), line: li + 1, name, bound: info.k, boundLine: info.line, bad: '.' + member, text: line.trim().slice(0, 170) });
      }
    }
    // 下标：Set/Map 不能用 x[k]（object/array/typed 合法）
    const rIdx = new RegExp(`(^|[^\\w$.])([A-Za-z_$][\\w$]*)\\s*\\[`, 'g');
    let n2;
    while ((n2 = rIdx.exec(line))) {
      const name = n2[2];
      if (RESERVED.has(name)) continue;
      const list = byName.get(name);
      if (!list) continue;
      let info = null;
      for (const b of list) { if (b.line <= li + 1) info = b; else break; }
      if (!info || !info.k || (info.k !== 'set' && info.k !== 'map')) continue;
      findings.push({ file: path.relative(ROOT, f), line: li + 1, name, bound: info.k, boundLine: info.line, bad: '[]', text: line.trim().slice(0, 170) });
    }
  }
  ambiguousNames += multi;
}

const seen = new Set();
const uniq = findings.filter((x) => { const k = x.file + ':' + x.line + ':' + x.name + ':' + x.bad; return seen.has(k) ? false : (seen.add(k), true); });

if (asJson) {
  fs.writeFileSync(path.join(ROOT, 'artifacts/coverage/shape-audit-r386.json'), JSON.stringify({ files: files.length, ambiguousNames, findings: uniq }, null, 2));
  console.log(JSON.stringify({ files: files.length, count: uniq.length, ambiguousNames }, null, 1));
} else {
  console.log(`扫描文件 ${files.length} 个；同名多形状跳过 ${ambiguousNames} 个；形状漂移候选 ${uniq.length} 条`);
  for (const x of uniq) console.log(`${x.file}:${x.line}  ${x.name}(${x.bound}@${x.boundLine})  ${x.bad}   | ${x.text}`);
}
