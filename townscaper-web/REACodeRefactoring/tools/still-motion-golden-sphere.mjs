// 「先静后动」sphere 组金样：在拆分**之前**跑一次，记下星球阶段 / 防蘑菇松弛 / 小镇生长 / 构建线框转镜四组模块的
// 静态（dt=0）与动态（推进 N 帧）输出摘要。拆分后 tests/still-motion-split-sphere.mjs 用同一套采样逐位比对。
// 已有键不覆盖（金样只能来自拆分前）；--force 才重写。
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sampleSphere } from '../tests/still-motion-samples-sphere.mjs';

export const GOLDEN_SPHERE = fileURLToPath(new URL('../tests/fixtures/still-motion-golden-sphere.json', import.meta.url));
const force = process.argv.includes('--force');
const old = !force && existsSync(GOLDEN_SPHERE) ? JSON.parse(readFileSync(GOLDEN_SPHERE, 'utf8')) : {};
const t0 = Date.now();
const now = await sampleSphere();
const out = { ...now, ...old, _note: '拆分前 HEAD 生成；静层 dt=0 / 静+动合成都须与此逐位相同（tools/still-motion-golden-sphere.mjs）' };
let added = 0;
for (const k of Object.keys(now)) if (!(k in old)) added++;
writeFileSync(GOLDEN_SPHERE, JSON.stringify(out, null, 1) + '\n');
console.log(`still-motion golden (sphere): ${Object.keys(now).length} keys, ${added} new${force ? ' (forced)' : ''}, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
