// 证据腐化巡检：找出 reviewEvidence 早于其 where 指向模块最后修改时间的条目
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = '/Users/panglaohu/Downloads/TigerInBamboo/townscaper-web/REACodeRefactoring';
const srcDir = path.join(root, 'src');

// 递归收集 src 下所有 js 的 mtime
const srcFiles = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js')) srcFiles.push(p);
  }
})(srcDir);

const raw = fs.readFileSync(path.join(root, 'learn/data.js'), 'utf8');
const data = JSON.parse(raw.replace(/^window\.LEARN\s*=\s*/, '').replace(/;\s*$/, ''));
const items = data.clips ?? data.items ?? data;

const rows = [];
for (const it of items) {
  const ev = it.reviewEvidence;
  if (!ev) continue;
  const p = path.join(root, ev);
  if (!fs.existsSync(p)) { rows.push({ id: it.id, ev, missing: true }); continue; }
  const evT = fs.statSync(p).mtimeMs;
  const where = it.where || '';
  // where 形如 "模块 · 实验页"；按首个 slug 关键词匹配 src 文件
  const toks = String(where).match(/[a-z0-9][a-z0-9./-]{3,}/gi) || [];
  const hits = [];
  for (const t of toks) {
    const base = t.split(/[./]/).filter(Boolean).pop();
    if (!base || base.length < 4) continue;
    for (const f of srcFiles) {
      if (path.basename(f).toLowerCase().includes(base.toLowerCase())) {
        const m = fs.statSync(f).mtimeMs;
        if (m > evT) hits.push({ f: path.relative(root, f), newerH: ((m - evT) / 3600000).toFixed(1) });
      }
    }
  }
  if (hits.length) rows.push({ id: it.id, ev, where, hits });
}
rows.sort((a, b) => (b.hits ? b.hits.length : 0) - (a.hits ? a.hits.length : 0));
console.log('候选（证据早于 where 模块改动）:', rows.length);
for (const r of rows.slice(0, 30)) {
  console.log(r.id, '|', r.ev, r.missing ? '|| MISSING' : '');
  if (r.hits) for (const h of r.hits.slice(0, 4)) console.log('    ', h.f, '+', h.newerH, 'h');
}
