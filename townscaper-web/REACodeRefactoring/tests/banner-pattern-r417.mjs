/**
 * r417 / 926834721392340992：三面团旗的**布底**各不相同（10× 放大 f0760 实读）。
 * 门禁目标：
 *   ① `plain` 与 r416 逐字节相同（默认档不许动旧账）；
 *   ② `frame` = 贴边一圈白边，宽度 = `height*frameRatio`，且**不覆盖边墨**；
 *   ③ `hoist` = 靠杆一侧亮带，随 u 单调变暗；
 *   ④ `dots` = 白边 + 两枚小圆点，中线上正好两段；
 *   ⑤ 非法参数全抛。
 */
import assert from 'node:assert/strict';
import { bakeBanner, BANNER_PATTERNS } from '../src/core/banner.js';

const base = { width: 128, height: 64, color: [127, 198, 224], tail: 'straight', emblem: 'none', notch: .45, edgeInk: 1 };
const lum = (r, g, b) => .2126 * r + .7152 * g + .0722 * b;
const at = (img, x, y) => { const i = (y * img.width + x) * 4; return [img.rgba[i], img.rgba[i + 1], img.rgba[i + 2], img.rgba[i + 3]]; };

// ① 默认档不许动旧账
const plain = bakeBanner(base);
const explicit = bakeBanner({ ...base, pattern: 'plain' });
assert.deepEqual([...explicit.rgba], [...plain.rgba], 'pattern=plain 必须与原档逐字节相同');
assert.equal(plain.patternPx, 0);
assert.equal(plain.pattern, 'plain');
assert.deepEqual(BANNER_PATTERNS, ['plain', 'frame', 'hoist', 'dots']);

// ② frame：贴边白边
const frame = bakeBanner({ ...base, pattern: 'frame' });
const frameW = Math.max(1, Math.round(base.height * .06));
assert.equal(frameW, 4, 'frameW 应为 4 px（布高 6%）');
assert(frame.patternPx > 0, 'frame 必须真的涂了像素');
// 中线 y=32 上，从左缘数：第 0 列是边墨，第 1..frameW 列是白边
let whiteRun = 0;
for (let x = 1; x <= 8; x++) { const [r, g, b] = at(frame, x, 32); if (lum(r, g, b) > 200) whiteRun++; else break; }
assert.equal(whiteRun, frameW, `白边宽度应为 ${frameW} px，实测 ${whiteRun}`);
assert.deepEqual(at(frame, 0, 32).slice(0, 3), [30, 40, 48], '最外 1 px 必须是边墨（pattern 不许盖掉 edgeInk）');
// 布心仍是原色
assert.deepEqual(at(frame, 64, 32).slice(0, 3), [127, 198, 224], '布心颜色不许被改');

// ③ hoist：靠杆一侧亮、单调变暗
const hoist = bakeBanner({ ...base, pattern: 'hoist' });
const row = [];
for (let x = 2; x < 120; x += 4) { const [r, g, b] = at(hoist, x, 32); row.push(lum(r, g, b)); }
const q = Math.floor(row.length / 4);
const head = row.slice(0, q).reduce((a, b) => a + b, 0) / q;
const tail = row.slice(-q).reduce((a, b) => a + b, 0) / q;
assert(head > tail + 8, `靠杆一侧必须更亮：head ${head.toFixed(1)} vs tail ${tail.toFixed(1)}`);
let drops = 0, rises = 0;
for (let i = 1; i < q * 2; i++) { if (row[i] < row[i - 1] - .5) drops++; else if (row[i] > row[i - 1] + .5) rises++; }
assert(drops > rises * 3, `亮带从旗杆往外应大体单调变暗（降 ${drops} / 升 ${rises}）`);
assert.deepEqual(at(hoist, 120, 32).slice(0, 3), [127, 198, 224], '亮带以外必须回到原色');

// ④ dots：白边 + 中线上两段圆点
const dots = bakeBanner({ ...base, pattern: 'dots' });
const runs = [];
let cur = 0;
// 中线 y=32 上，跳过左右白边（各 frameW+1 px），数白色段
for (let x = frameW + 2; x < base.width - frameW - 2; x++) {
  const [r, g, b] = at(dots, x, 32);
  const white = lum(r, g, b) > 200;
  if (white) cur++;
  else if (cur) { runs.push(cur); cur = 0; }
}
if (cur) runs.push(cur);
assert.equal(runs.length, 2, `中线上应正好两段圆点，实测 ${JSON.stringify(runs)}`);
assert(Math.abs(runs[0] - runs[1]) <= 1, `两枚圆点宽度应一致：${JSON.stringify(runs)}`);
// 圆点是画在 v=0.5 上的：中线以下的同一列（y=40）应已回到布色
assert(lum(...at(dots, 30, 44).slice(0, 3)) < 200, '圆点不该超出 v≈0.5 的带宽');
assert(dots.patternPx > frame.patternPx, 'dots = frame + 圆点，墨量必须多于 frame');

// ⑤ 非法参数
for (const bad of [{ pattern: 'stripe' }, { pattern: null }, { frameRatio: 0 }, { frameRatio: .3 }, { hoistWidth: 0 }, { hoistWidth: .6 }]) {
  assert.throws(() => bakeBanner({ ...base, ...bad }), RangeError, `${JSON.stringify(bad)} 应抛`);
}

// 确定性
assert.deepEqual([...bakeBanner({ ...base, pattern: 'frame' }).rgba], [...frame.rgba], '同一参数两次必须逐字节相同');

console.log('banner-pattern-r417 PASS', JSON.stringify({ frameW, plainPx: plain.patternPx, framePx: frame.patternPx, hoistPx: hoist.patternPx, dotsPx: dots.patternPx, dotRuns: runs }));
