#!/usr/bin/env node
// P7：把逐视频页导出的本机裁决（静态服务器上写不回 catalog 时的 JSON）导入 catalog。
// 用法（在 TigerMessenger 目录）：node tools/refactor/import-video-verdicts.mjs <导出的 video-verdicts-local.json> [--catalog <目录>]
// 规则与后端 POST /api/learning/video-verdict 相同（src/scene-authoring/video-verdicts.js ↔ backend/video_verdicts.py）：
// 只收 by === 'user' 的点击记录，同一视频以较新的为准；adoptions.json 只重算本来源（learning-video-verdict）的部分。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeVerdict, applyVerdict, adoptionsFrom, SOURCE } from '../../src/scene-authoring/video-verdicts.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };

export function importVerdicts(exported, catalogDir) {
  const vpath = path.join(catalogDir, 'video-verdicts.json'), apath = path.join(catalogDir, 'adoptions.json');
  let doc = read(vpath) || { schemaVersion: 1, verdicts: {} };
  const rejected = [];
  let applied = 0;
  for (const [key, raw] of Object.entries(exported?.verdicts || {})) {
    const rec = normalizeVerdict(raw);
    if (!rec || rec.video !== key) { rejected.push(key); continue; }
    const before = JSON.stringify(doc); doc = applyVerdict(doc, rec); if (JSON.stringify(doc) !== before) applied += 1;
  }
  const adoptions = adoptionsFrom(doc, read(apath));
  fs.writeFileSync(vpath, JSON.stringify(doc, null, 1) + '\n');
  fs.writeFileSync(apath, JSON.stringify(adoptions, null, 1) + '\n');
  return { applied, rejected, verdicts: Object.keys(doc.verdicts).length, adoptions: adoptions.adoptions.filter((a) => a.source === SOURCE).length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), ci = args.indexOf('--catalog');
  const catalog = ci >= 0 ? path.resolve(args[ci + 1]) : path.resolve(here, '../../src/scene-authoring/catalog');
  const file = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--catalog');
  if (!file) { console.error('用法：node tools/refactor/import-video-verdicts.mjs <导出的 JSON> [--catalog <目录>]'); process.exit(2); }
  const exported = read(path.resolve(file));
  if (!exported) { console.error('读不了 ' + file); process.exit(2); }
  const r = importVerdicts(exported, catalog);
  console.log(`导入 ${r.applied} 条裁决（拒收 ${r.rejected.length}${r.rejected.length ? '：' + r.rejected.join('、') : ''}）；catalog 现有 ${r.verdicts} 条裁决、${r.adoptions} 个用户采用的能力。`);
  console.log('接着重跑 build-capability-maturity.mjs 与 build-learning-pipeline.mjs，⑧ 才会出现。');
}
