/**
 * p4c.js — P4 能力缺口「真缺重建」第 c 批：三条只有视频、R 里原本没有任何模块的能力，看片后原创重构。
 * 导出 CAPS：[{ meta, match }]；纯数据 + 选址纯函数，不 import three（三维实现见 p4c-layers.js）。
 *   combat.phalanx-formation  Bad North 3×3 方阵 + 分层兵模 + 头顶朝向 gizmo + navmesh 三角线框（817323301357948928）
 *   build.painted-cabin       手绘橙木屋材质 + 笔触保持 mip 链（777501038274281472 / 777596437534240768）
 *   terrain.jagged-grass      锯齿边草地片（同上两条视频的草地底片）
 *   ui.lang-capsule           语言胶囊控件，左右箭头循环 11 种语言（1277554535297236994）
 * 全部是显示层，不改体素。
 */
import { top, ground, topIsBuilt, pickSpread } from './ops.js';

const row = (id, cells, focus, score, reason) => ({ id, cells, focus, score, reason });
const cap = (meta, match) => ({ meta: { layer: 'world', kind2: 'layer', phase: 'still', ...meta }, match });
const cellsOf = (w) => w.grid?.cells ?? w.cells;

/** 平台格：顶面 > 0，一圈与两圈邻格都存在且同高（3×3 方阵 0.52 宽需要的平地）。 */
export function flatPads(w) {
  const cells = cellsOf(w), out = [];
  for (const c of cells) {
    const t = top(w, c.id);
    if (t <= 0) continue;
    const ring = new Set();
    let ok = true;
    for (const n of c.edgeNeighbors) {
      if (n < 0 || top(w, n) !== t) { ok = false; break; }
      ring.add(n);
      for (const m of cells[n].edgeNeighbors) if (m < 0 || top(w, m) !== t) { ok = false; break; }
      if (!ok) break;
    }
    if (ok) out.push({ id: c.id, top: t, built: topIsBuilt(w, c.id) });
  }
  return out;
}

/** 朝向：离该格最近的水格（top = 0）方向；全无水时朝 +z。 */
export function faceToWater(w, id) {
  const cells = cellsOf(w), c = cells[id];
  let best = null, bd = Infinity;
  for (const o of cells) if (top(w, o.id) === 0) { const d = (o.cx - c.cx) ** 2 + (o.cz - c.cz) ** 2; if (d < bd) { bd = d; best = o; } }
  return { facing: best ? Math.atan2(best.cx - c.cx, best.cz - c.cz) : 0, water: best?.id ?? -1, dist: Math.sqrt(bd) };
}

/** 三团方阵的站位（未建造的岩顶优先、越高越好），彼此至少隔 3 格宽。 */
export function phalanxSites(w, n = 3) {
  const cands = flatPads(w).map((p) => ({ focus: p.id, score: (p.built ? 0 : 10) + p.top, top: p.top }));
  return pickSpread(cands, cellsOf(w), n, 3).map((s) => ({ ...s, ...faceToWater(w, s.focus) }));
}

/** 建筑立面：顶层是建筑、且至少有一条邻边更低（露出墙面）的格。 */
export function cabinCells(w) {
  const cells = cellsOf(w), out = [];
  for (const c of cells) {
    if (!topIsBuilt(w, c.id)) continue;
    const t = top(w, c.id), g = ground(w, c.id);
    const faces = c.edgeNeighbors.filter((nb) => nb < 0 || Math.max(top(w, nb), g) < t).length;
    if (faces) out.push({ id: c.id, top: t, faces });
  }
  return out;
}

/** 草格：顶层是岩（未建造）的陆地格；heightOf = 顶面层数。 */
export const isGrassCell = (w, id) => id >= 0 && top(w, id) > 0 && !topIsBuilt(w, id);
export function grassEdgeCells(w) {
  const out = [];
  for (const c of cellsOf(w)) {
    if (!isGrassCell(w, c.id)) continue;
    const t = top(w, c.id), drops = c.edgeNeighbors.filter((nb) => nb < 0 || top(w, nb) < t).length;
    if (drops) out.push({ id: c.id, top: t, drops });
  }
  return out;
}

/** 胶囊挂点：最高格（同高取 id 小）。 */
export function capsuleAnchor(w) {
  let best = -1, bt = -1;
  for (const c of cellsOf(w)) { const t = top(w, c.id); if (t > bt) { bt = t; best = c.id; } }
  return { id: best, top: bt };
}


export const CAPS = [
  cap({ id: 'combat.phalanx-formation', kind: '战斗', name: 'Bad North 方阵站位 + 分层兵模 + 朝向 gizmo + navmesh 线框（原创重构）', layer3d: 'phalanx',
    summary: '817323301357948928（2017-01-06，421 帧）只有视频：远景三块台地各站一团兵 → 推近到一队 9 人，白骨色头盔 + 深蓝身体 + 两三片叠披风，'
      + '每人头顶一根蓝紫竖线，台面剖成深灰三角线框。REACode navgrid.js / unitbatch.js 只有路径跟随与 10px 读兵思路，没有队形 / 分层模 / gizmo。'
      + '原创重构 src/badnorth/phalanx-formation.js：队伍中心 + 朝向 → 3×3 确定性槽位（第 0 排最前、间距 0.26、全队同朝向，最小间距 > 兵身宽），'
      + '每兵 6 层零件（身体 → 3 片逐片后移变宽变暗的披风 → 头盔圆顶 → 窄檐），头顶竖杆 + 沿朝向的水平箭头与倒钩，台面格四边形沿短对角线切成三角并去重出线框边。'
      + '显示层在小镇两圈同高的平台上挑 3 处（岩顶优先、彼此 ≥3），每团朝最近的水，脚下画该平台的三角线框。静态队形，不改体素。',
    sources: ['817323301357948928', 'townscaper-web/REACode/src/navgrid.js', 'townscaper-web/REACode/src/unitbatch.js'],
    targets: '小镇平台（西岩台、塔顶、广场）上的 3 团方阵',
    ideas: ['townscaper-web/REACode/src/navgrid.js', 'townscaper-web/REACode/src/unitbatch.js'],
    modules: ['src/badnorth/phalanx-formation.js', 'src/capabilities/p4c-layers.js'],
    keywords: ['方阵', '队形', '小队', '头盔', '披风', '朝向', 'gizmo', 'navmesh', '三角', 'phalanx', 'squad', 'formation', 'Bad North'], params: {} },
  (w) => phalanxSites(w).map((s, i) => row('phalanx:' + s.focus, [s.focus], s.focus, 3 - i, `平台格 ${s.focus}（${s.top} 层）站 3×3 方阵，朝最近水格 ${s.water}`))),

  cap({ id: 'build.painted-cabin', kind: '建筑', name: '手绘橙木屋材质 + 笔触保持 mip 链（原创重构）', layer3d: 'paintedcabin',
    summary: '777501038274281472 / 777596437534240768（2016-09-18）只有视频：三栋橙红竖板木屋，白色转角收边、白框十字窗、绿门、黄橙屋顶上 C 形墨笔触、屋檐一道墨线，'
      + '转台远近变化时墨线不糊。REACode mipcustom.js / mipfilter.js 讲手绘纹理要自定义 mip 过滤。原创重构 src/build/painted-cabin.js：'
      + '确定性哈希画墙板（6 条竖板 + 低频刷痕色带 + 断笔板缝 + 木纹短笔 + 白收边 + 可选窗 / 门）与屋顶（错缝瓦行 + C 形笔触），颜料层与墨层分开；'
      + 'strokeMips 在线性空间降采样颜料、对墨覆盖率做 c→c^0.5 的逐级衰减加粗（fade 4 级后回到真实平均）——实测 32px 级墨线保持率 0.66 vs box 0.45，远级平均亮度与 box 差 <0.02。'
      + '显示层在小镇建筑格露出的墙面贴这套材质（自带 mipmaps，关自动生成），顶面贴屋顶材质，屋檐描墨线。不改体素。',
    sources: ['777501038274281472', '777596437534240768', 'townscaper-web/REACode/src/mipcustom.js', 'townscaper-web/REACode/src/mipfilter.js'],
    targets: '小镇东广场一圈建筑、西岩台城墙上的建筑格',
    ideas: ['townscaper-web/REACode/src/mipcustom.js', 'townscaper-web/REACode/src/mipfilter.js'],
    modules: ['src/build/painted-cabin.js', 'src/light/mip-chain.js', 'src/capabilities/p4c-layers.js'],
    keywords: ['手绘', '木屋', '橙色', '笔触', '墨线', 'mip', '纹理', '材质', 'painted', 'cabin', 'hand-painted', 'mipmap'], params: {} },
  (w) => pickSpread(cabinCells(w).map((c) => ({ focus: c.id, score: c.faces + c.top })), cellsOf(w), 6, 2)
    .map((s, i, A) => row('cabin:' + s.focus, [s.focus], s.focus, A.length - i, `建筑格 ${s.focus} 露出墙面贴手绘橙木板 + 黄橙屋顶`))),

  cap({ id: 'terrain.jagged-grass', kind: '地形', name: '锯齿边草地片（原创重构）', layer3d: 'jaggedgrass',
    summary: '777501038274281472 / 777596437534240768 里木屋立在一块亮绿草地片上，片子边缘一圈参差的小三角齿，转台时齿形固定不跳。'
      + 'REACode 没有对应文件（grassplot.js 是相邻做法：连通草格 + 路缘描线）。原创重构 src/terrain/jagged-grass.js：草格外缘边（邻格更低 / 水 / 出界）'
      + '按 0.11 齿长细分，每段一枚三角齿，齿尖 = 段中点 + 外法线·0.075·(0.55..1)，深度按两端顶点 id + 段号哈希，与遍历方向无关 → 共享边正反都出同一排齿。'
      + '显示层在小镇岩顶草格的落差边上铺亮绿齿片（略高于顶面、向外伸出崖口）。不改体素。',
    sources: ['777501038274281472', '777596437534240768', 'townscaper-web/REACode/src/grassplot.js'],
    targets: '小镇西岩台、岩塔与岸边岩顶的落差边',
    ideas: ['townscaper-web/REACode/src/grassplot.js'],
    modules: ['src/terrain/jagged-grass.js', 'src/capabilities/p4c-layers.js'],
    keywords: ['草地', '锯齿', '草片', '边缘', '手绘', 'grass', 'jagged', 'edge'], params: {} },
  (w) => pickSpread(grassEdgeCells(w).map((c) => ({ focus: c.id, score: c.drops * 10 + c.top })), cellsOf(w), 8, 2)
    .map((s, i, A) => row('grass:' + s.focus, [s.focus], s.focus, A.length - i, `岩顶草格 ${s.focus} 落差边出锯齿草片`))),

  cap({ id: 'ui.lang-capsule', kind: '界面', name: '语言胶囊控件（左右箭头循环 11 种语言，原创重构）', layer3d: 'langcapsule', phase: 'motion',
    summary: '1277554535297236994（2020-06-29，171 帧 @32.571fps）逐帧扫药丸文字区实测切换：English 0 → Français 22 → Italiano 32 → Deutsch 42 → Español 52 → 日本語 60 → '
      + 'Português 68 → Русский 77 → 简体中文 86 → 繁體中文 95 → 한국어 107 → 第 120 帧环绕回 English，共 11 种（review 写 9 种、lang-switch.js 只登了 8 种）；'
      + '药丸 x=130..283 恒定 154px，只换字。REACode langswitch.js / langswitchlab.html 有定宽药丸与缺词回退。原创重构 src/ui/lang-capsule.js：next / prev / set 环绕状态机、'
      + '实测停留中位数 10 帧（0.307s）作自动轮换周期、CJK/谚文 1em + 西文等宽 0.6em 估宽、圆角外框 + 内侧两箭头三角 + 居中文字条布局（外框与标签无关）；'
      + 'lang-capsule.html 演示点箭头 / 键盘 / 自动轮换 + 11 语言时间轴。显示层把胶囊挂在小镇最高格上空，按周期轮换标签（有 document 时加文字 sprite）。不改体素。',
    sources: ['1277554535297236994', 'townscaper-web/REACode/src/langswitch.js', 'townscaper-web/REACode/engine/langswitchlab.html'],
    targets: '小镇最高格上空的界面胶囊',
    ideas: ['townscaper-web/REACode/src/langswitch.js', 'townscaper-web/REACode/engine/langswitchlab.html'],
    modules: ['src/ui/lang-capsule.js', 'src/ui/lang-switch.js', 'lang-capsule.html', 'src/capabilities/p4c-layers.js'],
    keywords: ['语言', '切换', '胶囊', '箭头', '本地化', '翻译', 'language', 'localization', 'capsule', 'switch'], params: {} },
  (w) => { const a = capsuleAnchor(w); return a.id < 0 ? [] : [row('capsule:' + a.id, [a.id], a.id, 1, `最高格 ${a.id}（${a.top} 层）上空挂语言胶囊`)]; }),
];
