// 「先静后动」life 组金样：在拆分**之前**的 HEAD 上跑一次，记下海鸥 / 原版海鸥 / 蝴蝶群 / 蝴蝶轨道 / 原版蝴蝶
// 每个输出（几何、材质着色器、栖位、落点、N 帧后实例矩阵与个体状态）的 sha256。
// 拆分后 tests/still-motion-split-life.mjs 用同一套采样逐位比对。已有键不覆盖；--force 才重写。
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sample } from '../tests/still-motion-samples-life.mjs';

const GOLDEN = fileURLToPath(new URL('../tests/fixtures/still-motion-golden-life.json', import.meta.url));
const force = process.argv.includes('--force');
const old = !force && existsSync(GOLDEN) ? JSON.parse(readFileSync(GOLDEN, 'utf8')) : {};
const now = await sample();
const out = { ...now, ...old, _note: 'life 组拆分前 HEAD 生成；静层 dt=0 / 静+动合成都须与此逐位相同（tools/still-motion-golden-life.mjs）' };
let added = 0;
for (const k of Object.keys(now)) if (!(k in old)) added++;
writeFileSync(GOLDEN, JSON.stringify(out, null, 1) + '\n');
console.log(`still-motion golden (life): ${Object.keys(now).length} keys, ${added} new${force ? ' (forced)' : ''}`);
