import {PERCEPTUAL_CAPABILITIES} from './perceptual-capabilities.js';
/**
 * 通用场景管线的能力代码：作用在场景的「材质色表」上（generic-scene.js 登记的材质）。
 * 书店镇、湖沼、苔庭……这些场景不是体素世界，体素能力用不上；这一层先接入风格与氛围：
 *   scene.palette-unify  风格统一：把散乱的颜色归并到 N 个主色（按使用次数加权聚类）
 *   scene.tone           整体色调：色相旋转 / 饱和度 / 明度（相当于场景调色）
 *   scene.style-pack     套用风格包：每种材质靠向风格包里最近的颜色（莫里斯色板）
 * 输入 materials: [{ id, name, base, color, uses }]，输出 { colors: { id: '#rrggbb' } }，纯数据，在 Worker 里跑。
 */
import morris from '../../style/packs/morris.js';

import { hex2rgb, rgb2hex, rgb2hsl, hsl2rgb, dist, unifyPalette, toneShift, nearestPaletteMix } from '../../../../townscaper-web/REACodeRefactoring/src/core/palette-ops.js';
export const helpers = { hex2rgb, rgb2hex, rgb2hsl, hsl2rgb, dist };
const PACKS = { morris: [...morris.town.walls, ...Object.values(morris.town.build)].filter((c) => /^#[0-9a-f]{6}$/i.test(c)) };

export const GSCENE_CAPABILITIES = [
  ...PERCEPTUAL_CAPABILITIES,
  { meta: { id: 'scene.palette-unify', reads: ['materials'], writes: ['materials', 'palette'], preserves: ['userSaves'], domain: 'style', line: 'palette', name: '风格统一（主色归并）', does: '把场景里散乱的颜色按使用次数聚成几个主色，每种材质向所属主色靠拢；数量越少风格越统一。',
      related: ['1200520827898343425'], ideas: ['townscaper-web/REACode/src/palette.js'], modules: ['src/core/palette-ops.js'], keywords: ['统一', '风格', '颜色', '杂乱', '协调', '主色', '调色板', 'palette'], params: { colors: { label: '主色数', min: 3, max: 12, step: 1, default: 6 }, strength: { label: '靠拢程度', min: 0.1, max: 1, step: 0.05, default: 0.6 } } },
    match: (M) => M.length >= 4 ? [{ id: 'materials', count: M.length, reason: `${M.length} 种材质，${new Set(M.map((m) => m.color)).size} 种颜色` }] : [],
    run(M, p) { const { colors, k, centers } = unifyPalette(M, p); return { colors, note: `${k} 个主色：${centers.join(' ')}` }; } },
  { meta: { id: 'scene.tone', reads: ['materials'], writes: ['materials'], preserves: ['userSaves'], domain: 'atmosphere', line: 'palette', name: '整体色调', does: '对场景所有材质做同一组调色：色相旋转、饱和度缩放、明度偏移（像给场景换一种时辰或情绪）。',
      related: ['1200520827898343425'], ideas: ['townscaper-web/REACode/src/palette.js'], modules: ['src/core/palette-ops.js'], keywords: ['色调', '氛围', '暖', '冷', '暗', '亮', '饱和', '黄昏', '清晨', 'tone', 'mood'], params: { hue: { label: '色相旋转°', min: -60, max: 60, step: 5, default: 10 }, sat: { label: '饱和度×', min: 0.4, max: 1.6, step: 0.05, default: 1.1 }, light: { label: '明度±', min: -0.2, max: 0.2, step: 0.02, default: 0 } } },
    match: (M) => M.length ? [{ id: 'materials', count: M.length, reason: `调整 ${M.length} 种材质的色调` }] : [],
    run(M, p) { const colors = {}; for (const m of M) colors[m.id] = toneShift(m.color, p); return { colors }; } },
  { meta: { id: 'scene.style-pack', reads: ['materials'], writes: ['materials', 'palette'], preserves: ['userSaves'], domain: 'style', line: 'palette', name: '套用风格包', does: '每种材质靠向风格包色板里最近的颜色（目前：莫里斯色板），把场景拉进同一个风格家族。',
      related: ['1200520827898343425'], ideas: ['townscaper-web/REACode/src/palette.js'], modules: ['src/core/palette-ops.js'], keywords: ['风格包', '莫里斯', '挂毯', '统一风格', '套用', 'morris', 'pack'], params: { strength: { label: '靠拢程度', min: 0.1, max: 1, step: 0.05, default: 0.5 } } },
    match: (M) => M.length ? [{ id: 'materials', count: M.length, reason: `莫里斯色板 ${PACKS.morris.length} 色` }] : [],
    run(M, p) { const pal = PACKS.morris.map(hex2rgb), colors = {}; for (const m of M) colors[m.id] = nearestPaletteMix(m.color, pal, p.strength); return { colors }; } },
];
for(const c of GSCENE_CAPABILITIES)c.meta.params.includeEdited={label:'包含已保存人工调色',type:'bool',default:false};
export const describeGsceneCapabilities = () => GSCENE_CAPABILITIES.map((c) => ({ ...c.meta, tier: 'scene', kind2: 'style' }));
export const paramsFor = (cap, given = {}) => { const o = {}; for (const [k, d] of Object.entries(cap.meta.params)) {if(d.type==='bool'){const value=given[k]??d.default;if(typeof value!=='boolean')throw Error('无效开关：'+k);o[k]=value;continue;}const v=Number(given[k]??d.default);if(!Number.isFinite(v))throw Error('无效参数：'+k);o[k]=Math.max(d.min,Math.min(d.max,v));if(d.step===1)o[k]=Math.round(o[k]);}return o; };
const editable=M=>M.filter(m=>!m.locked);
export const matchGscene = (M) => GSCENE_CAPABILITIES.map((c) => { const t = c.match(editable(M), paramsFor(c)); return { id: c.meta.id, count: t.reduce((a, x) => a + x.count, 0), targets: t }; });
export function runGscenePlan(M, steps, onStep) {
  let cur = M.map((m) => ({ ...m })); const report = [];
  for (const s of steps) {
    onStep?.(s.id);
    const cap = GSCENE_CAPABILITIES.find((c) => c.meta.id === s.id); if (!cap) { report.push({ id: s.id, status: 'missing' }); continue; }
    const params = paramsFor(cap, s.params), out = cap.run(params.includeEdited?cur:editable(cur), params);
    let n = 0; cur = cur.map((m) => { const c = out.colors[m.id]; if (c && c !== m.color) { n++; return { ...m, color: c }; } return m; });
    report.push({ id: s.id, line: cap.meta.line, status: n ? 'applied' : 'no-target', params, count: n, changed: out.note ? [out.note] : [] });
  }
  const colors = {}; for (const m of cur) if (m.color !== M.find((x) => x.id === m.id).color) colors[m.id] = m.color;
  return { colors, report, after: cur };
}
