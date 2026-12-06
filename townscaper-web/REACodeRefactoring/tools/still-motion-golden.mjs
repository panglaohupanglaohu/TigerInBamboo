// 「先静后动」拆分金样：在拆分**之前**的 HEAD 上跑一次，记下三组关键模块（水面与岸浪 / 建筑与生长 / 战斗单位）
// 每个输出缓冲的 sha256。拆分后 tests/still-motion-split.mjs 用同一套采样逐位比对：静层 dt=0 输出、静+动合成输出都必须相同。
// 已有键不覆盖（金样只能来自拆分前）；--force 才重写，用于确认改动本来就意图改变输出的场合。
import { writeFileSync } from 'node:fs';
import { GOLDEN, readGolden } from '../tests/still-motion-helpers.mjs';
import { sample } from '../tests/still-motion-samples.mjs';

const force = process.argv.includes('--force');
const old = force ? {} : readGolden();
const now = await sample();
const out = { ...now, ...old, _note: '拆分前 HEAD 生成；静层 dt=0 / 静+动合成都须与此逐位相同（tools/still-motion-golden.mjs）' };
let added = 0;
for (const k of Object.keys(now)) if (!(k in old)) added++;
writeFileSync(GOLDEN, JSON.stringify(out, null, 1) + '\n');
console.log(`still-motion golden: ${Object.keys(now).length} keys, ${added} new${force ? ' (forced)' : ''}`);
