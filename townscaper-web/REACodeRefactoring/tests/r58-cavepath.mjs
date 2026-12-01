// 第 58 批 c2：原版 cavepath.js（Oskar：「两层可走表面」——洞穴下穿与上翻两条路径共存）→ R src/core/cave-route.js。
// R 的 world/layerednav.js 是同一概念的通用分层寻路；这里对照原版的固定场景测量。
import * as R from '../src/core/cave-route.js';
import { orig, sameAsOriginal, ok, eq, done } from './r58-c2-helpers.mjs';
const O = await orig('cavepath');

for (const k of ['CFG', 'inSlab', 'inTunnel', 'heightAt', 'archHead', 'surfaces', 'routeThrough', 'routeOver', 'resample', 'measure']) ok(k in R, 'R 缺导出 ' + k);
sameAsOriginal(R.CFG, O.CFG, 'CFG 常量');
sameAsOriginal(R.measure(), O.measure(), 'measure()');
sameAsOriginal(R.surfaces(), O.surfaces(), 'surfaces()');
for (const sp of [0.3, 0.56, 1.0]) {
  sameAsOriginal(R.resample(R.routeThrough(), sp), O.resample(O.routeThrough(), sp), '下穿重采样 ' + sp);
  sameAsOriginal(R.resample(R.routeOver(), sp, 0), O.resample(O.routeOver(), sp, 0), '上翻重采样 ' + sp);
}
for (let i = 0; i < R.CFG.I; i++) for (let j = 0; j < R.CFG.J; j++) {
  eq(R.inSlab(i, j), O.inSlab(i, j), `inSlab ${i},${j}`);
  eq(R.inTunnel(i, j), O.inTunnel(i, j), `inTunnel ${i},${j}`);
  eq(R.heightAt(i, j), O.heightAt(i, j), `heightAt ${i},${j}`);
}
for (let x = 9; x <= 13; x += 0.25) eq(R.archHead(x), O.archHead(x), 'archHead ' + x);
const m = R.measure();
// 关键性质：板 10×4 格；洞宽 4 格；洞下净空 2 层；同一列上下两层可走面（doubleCells = 洞宽×板厚）
eq(m.slabCells, 40, '厚板 10×4'); eq(m.archSpan, 4, '洞宽 4'); eq(m.thick, 4, '板厚 4');
eq(m.doubleCells, 16, '双层格 = 4×4'); ok(Math.abs(m.clearLevels - 2) < 1e-9, '净空 2 层');
ok(m.inTunnelDots > 0, '下穿路线确实有点落在洞里: ' + m.inTunnelDots);
ok(m.A.dots.some((d) => d.on === 'tunnelFloor') && m.B.dots.length > m.A.dots.length, '下穿走洞底、上翻更长: ' + m.A.dots.length + '/' + m.B.dots.length);
// 原版论点：只查 heightAt（单层高度场）摆点会错——下穿的错点全在洞里、被抬到板顶 +2.70；上翻有上飘下埋
eq(m.A.missed, m.inTunnelDots, '下穿：heightAt 错点 = 洞内点（全在洞里）');
ok(Math.abs(m.A.maxUp - 2.7) < 1e-9, '下穿错点被抬 +2.70');
ok(m.B.missed > 0 && m.B.maxUp > 2 && m.B.maxDown < -2, '上翻：上飘 ' + m.B.maxUp.toFixed(2) + ' / 下埋 ' + m.B.maxDown.toFixed(2));
// 等距：相邻点弧长间距 = SPACING
for (const r of [m.A, m.B]) ok(r.dots.every((d, i) => i === 0 || Math.abs(d.s - r.dots[i - 1].s - R.CFG.SPACING) < 1e-9), '弧长等距 0.56');
done('r58-cavepath');
