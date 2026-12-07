// 「先静后动」core 组金样：在拆分**之前**的 HEAD 上跑一次（ballistic-lut / ballistic-table / fog-envelope / grass-cards）。
// 已有键不覆盖（金样只能来自拆分前）；--force 才重写。
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { sample, GOLDEN_CORE } from '../tests/still-motion-samples-core.mjs';

const force = process.argv.includes('--force');
const old = !force && existsSync(GOLDEN_CORE) ? JSON.parse(readFileSync(GOLDEN_CORE, 'utf8')) : {};
const now = await sample();
const out = { ...now, ...old, _note: '拆分前 HEAD 生成；静层 dt=0 / 静+动合成都须与此逐位相同（tools/still-motion-golden-core.mjs）' };
let added = 0;
for (const k of Object.keys(now)) if (!(k in old)) added++;
writeFileSync(GOLDEN_CORE, JSON.stringify(out, null, 1) + '\n');
console.log(`still-motion golden (core): ${Object.keys(now).length} keys, ${added} new${force ? ' (forced)' : ''}`);
