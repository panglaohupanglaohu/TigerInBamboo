// 「先静后动」water 组金样：在拆分**之前**的 HEAD 上跑一次，记下主场景水帘 / 原版缎带瀑布 / SDF 叠层浅水 /
// 原版落水涟漪 / 冠状水花 / 浓烟 / 浓烟外挂层每个输出（几何、纹理、着色器、N 帧后实例矩阵与粒子状态）的 sha256。
// 拆分后 tests/still-motion-split-water.mjs 用同一套采样逐位比对。已有键不覆盖；--force 才重写。
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sample, GOLDEN_WATER } from '../tests/still-motion-samples-water.mjs';

const GOLDEN = fileURLToPath(GOLDEN_WATER);
const force = process.argv.includes('--force');
const old = !force && existsSync(GOLDEN) ? JSON.parse(readFileSync(GOLDEN, 'utf8')) : {};
const now = await sample();
const out = { ...now, ...old, _note: 'water 组拆分前 HEAD 生成；静层 dt=0 / 静+动合成都须与此逐位相同（tools/still-motion-golden-water.mjs）' };
let added = 0;
for (const k of Object.keys(now)) if (!(k in old)) added++;
writeFileSync(GOLDEN, JSON.stringify(out, null, 1) + '\n');
console.log(`still-motion golden (water): ${Object.keys(now).length} keys, ${added} new${force ? ' (forced)' : ''}`);
