// 1201179450668441600 / 1024679338292256769（第 50 轮，迁自 REACode src/uidecor.js）：纯描边图标等墨量 + 徽记折数闭合；接进共享工具栏。
import assert from 'node:assert/strict';
import { DEFAULT_ICONS, inkBalance, iconSvg, foldClosure, emblem, emblemMetrics, emblemSvg, EMB } from '../src/ui/icon-ink.js';
const W = inkBalance(DEFAULT_ICONS);
assert.ok(W.cvEq < W.cvFit && W.cvFit < W.cvRaw, `墨量离散度 raw ${W.cvRaw.toFixed(3)} → 光学框 ${W.cvFit.toFixed(3)} → 等墨量 ${W.cvEq.toFixed(3)}`);
assert.ok(W.rows.every((r) => r.width >= 1.55 && r.width <= 2.45), '线宽夹在上下限内');
const svg = iconSvg(DEFAULT_ICONS.close, { scale: 1, width: 2 }); assert.ok(/^<svg[^>]*><path d="M[^"]+" fill="none" stroke="currentColor"/.test(svg), 'SVG');
const E = foldClosure([{ name: '皇冠', rep: 1, r: 1.3 }, { name: '六边', rep: 6, r: 1 }, { name: '放射', rep: 24, r: .86 }, { name: '月桂', rep: 18, r: .74 }, { name: '环', rep: 0, r: .47 }, { name: '内芯', rep: 4, r: .37 }], 4);
assert.deepEqual(E.closed, ['放射', '内芯']); assert.deepEqual(E.open, ['皇冠', '六边', '月桂']); assert.ok(E.mono && E.minGap > 0);
// 第 60 批：徽记图形（原 uidecor emblem / emblemMetrics / uidecorlab drawEmblem）
{
  const g = emblem(), M = emblemMetrics();
  assert.equal(g.hex.length, 6); assert.equal(g.hatch.length, 24); assert.equal(g.leaves.length, 18); assert.equal(g.knot.length, 4);
  assert.deepEqual(M.closed, ['放射三角', '内芯']); assert.deepEqual(M.open, ['皇冠', '六边底片', '月桂']); assert.equal(M.order, 1); assert.ok(M.mono && Math.abs(M.minGap - .1) < 1e-9);
  // 90° 闭合是真的几何事实：放射三角 / 内芯点集转 90° 后与自身重合，六边底片不重合
  const rot = ([x, y]) => [-y, x], key = (p) => p.map((v) => v.toFixed(6)).join(',');
  const same = (pts) => { const S = new Set(pts.map(key)); return pts.every((p) => S.has(key(rot(p)).replace(/-0\.000000/g, '0.000000'))); };
  const norm = (pts) => pts.map((p) => p.map((v) => Math.abs(v) < 5e-7 ? 0 : v));
  assert.ok(same(norm(g.hatch.flat())) && same(norm(g.knot)) && !same(norm(g.hex)), '放射/内芯 90° 自重合，六边不重合');
  for (const l of g.leaves) assert.ok(Math.abs(Math.hypot(l.x, l.y) - EMB.rWreath) < 1e-12, '月桂叶心都在花环半径上');
  assert.equal(new Set(g.leaves.map((l) => l.a.toFixed(9))).size, 18, '18 片叶各占一个角位（与原版同式：两枝都排在左半弧）');
  const svg = emblemSvg({ size: 120 }), svg90 = emblemSvg({ size: 120, rot: Math.PI / 2 });
  const count = (s, layer) => (s.match(new RegExp(`data-layer="${layer}"`, 'g')) || []).length;
  assert.deepEqual(['hex', 'hatch', 'leaf', 'knot', 'cross', 'crown'].map((k) => count(svg, k)), [1, 1, 18, 4, 1, 2]);
  assert.ok(/<g transform="rotate\(0\)">/.test(svg) && /<g transform="rotate\(90\)">/.test(svg90));
  // 整图落在 viewBox 内：皇冠顶 -1.24R ≥ -size/2
  const R = 120 / 2 / (EMB.R + EMB.crown + .04); assert.ok(1.24 * R <= 60, '皇冠不出框');
}
// 工具栏：DOM 桩，item.paths → 内联 SVG + data-ink-width
const els = []; const mk = () => { const e = { dataset: {}, style: {}, classList: { toggle() {} }, setAttribute() {}, addEventListener() {}, remove() {}, html: '', insertAdjacentHTML(_, h) { this.html += h; }, append(...c) { els.push(...c); } }; return e; };
globalThis.document = { createElement: mk }; globalThis.matchMedia = () => ({ matches: true });
const { mountIconToolbar } = await import('../src/ui/icon-toolbar.js');
const host = mk(); const items = Object.entries(DEFAULT_ICONS).map(([key, paths]) => ({ key, label: key, paths }));
const tb = mountIconToolbar(host, items);
const btns = els.filter((e) => e.dataset.key);
assert.equal(btns.length, items.length); assert.ok(btns.every((b) => b.html.startsWith('<svg') && Number(b.dataset.inkWidth) >= 1.55), '按钮带等墨量 SVG');
tb.dispose();
console.log('PASS 图标等墨量（接进共享工具栏）+ 徽记折数闭合 + 徽记图形', JSON.stringify({ cvRaw: +W.cvRaw.toFixed(3), cvFit: +W.cvFit.toFixed(3), cvEq: +W.cvEq.toFixed(3), widths: W.rows.map((r) => +r.width.toFixed(2)) }));
