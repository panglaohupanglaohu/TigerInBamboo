/**
 * r62.js — 第 62 批（自创批）能力登记：原作只在游戏 / 帖子视频里、无法直接学到资产的能力，按帖子思路自行设计完成。
 * 导出 CAPS：[{ meta, match }]；纯数据 + 选址纯函数，不 import three（三维实现见 r62-layers.js）。
 *   combat.keyframe-rig   原创骨骼关键帧（14 片段、四肢 + 武器、零打滑步态、上下身分层 + 交叉淡化）
 *                         默认在主战斗 battle-g3 里开（?animRig=0 关）；显示层 animrig 在岸边对打位循环演示。
 *   field.floatprobe-devices  真机多后端精度矩阵（SwiftShader + Apple M5 Max Metal，6 行预测 = GPU 实测）
 *   sphere.wide-taper-guard   球面宽高原护栏收分（wide:'guard'，蘑菇化超额比 r58 再降 17–67%，0 翻折）
 * hitfx / churchporch / 白崖主题的主管线接线更新在 r61.js 原条目里（不重复登记）。
 */
import { duelSites } from './r58-nav.js';

const row = (id, cells, focus, score, reason) => ({ id, cells, focus, score, reason });
const cap = (meta, match) => ({ meta: { kind: '战斗', layer: 'world', ...meta }, match });

export const CAPS = [
  cap({ id: 'combat.keyframe-rig', name: '原创骨骼关键帧动作（四肢 + 武器，默认开）', kind2: 'layer', layer3d: 'animrig',
    summary: '1022573208590057472「basic meat and potato melee combat」等帖只给出思路，原作手做骨骼动画只在游戏里：这里自行设计 14 个片段'
      + '（idle/walk/run/slash/thrust/block/hit/death/stun/fall/drown/climb/aim/shoot），17 通道按键采样（smooth/linear/in/out/back 缓动），'
      + '步态脚相位锁步幅 → 支撑脚零打滑，挥砍 / 突刺 / 举盾 / 受击叠在上身、下身照走，片段切换交叉淡化；'
      + '正向运动学出躯干 / 头 / 两臂 / 两脚 / 剑斧弓矩阵。主战斗 battle-g3 默认开（?animRig=0 关），纯显示、不改战局。',
    sources: ['1022573208590057472', '984813819280191488', '903647529203634176'], targets: '岸边对打位（守军 + 来袭者）',
    ideas: ['townscaper-web/REACode/src/combatfx.js', 'townscaper-web/REACode/src/meleeblood.js'],
    modules: ['src/core/anim-clips.js', 'src/core/keyframe-rig.js', 'src/badnorth/battle-g3.js', 'src/badnorth/rig-figure.js'],
    keywords: ['骨骼', '关键帧', '动作', '动画', '四肢', '走路', '挥砍', '弓箭手', 'rig', 'keyframe', 'skeleton', 'animation'], params: {} },
  (w) => duelSites(w).map((d, i, D) => row('rig:' + d.b, [d.a, d.b], d.b, D.length - i, `格 ${d.a} 守军与岸格 ${d.b} 来袭者循环演示原创片段`))),
  cap({ id: 'field.floatprobe-devices', kind: '场', layer: 'world', name: '浮点精度真机多后端矩阵', kind2: 'layer',
    summary: 'tools/float-backends.cjs 让 Chrome 依次走 SwiftShader / ANGLE-Metal（真 GPU）/ ANGLE-GL / 有头默认，各跑 float-precision.html 自报告；'
      + 'mergeDeviceReports 汇总 2 个真实渲染器 × 3 目标共 6 行，CPU 预测与 GPU 实跑全部一致。真机发现：Metal fast-math 会把 (a+b)-a 化简（探针改用独立 uniform）；'
      + 'Metal 着色器写 RGBA16F 是截断，但 16F 线性过滤单元按 RTE 输出半精度 —— 新增 halfFilterRounding 探针，pathFromCaps 以它为准。',
    sources: ['1664565063552847873'], targets: '流场 / 水面平流存储格式', ideas: ['townscaper-web/REACode/src/floatprobe.js'],
    modules: ['src/world/float-gpu-caps.js', 'src/core/float-precision.js', 'tools/float-backends.cjs', 'artifacts/coverage/floatprobe-devices/matrix.json'],
    keywords: ['浮点', '精度', 'GPU', '半精度', 'float', 'precision', 'Metal'], params: {} },
  () => []),
  cap({ id: 'sphere.wide-taper-guard', kind: '球面', layer: 'terrain', name: '球面宽高原护栏收分（原创）', kind2: 'layer',
    summary: '1769641473895432220「mushrooming」：第 58 批 taper 受防折叠系数 0.3 与平滑削幅所限，倾斜预算远没用满。护栏收分先给每个岸墙角点大预算并满额收分，'
      + '再逐格查翻折与相对海平面原形的相似误差（>0.3 回退 ×0.7，最多 5 轮，末轮退回 taper 做法）。planet.html 解法下拉「宽高原护栏收分」/ ?solver=guard。',
    sources: ['1769641473895432220'], targets: '球面星球宽高原', ideas: ['townscaper-web/REACode/src/spheretown.js'],
    modules: ['src/sphere/planet-taper.js', 'src/sphere/planet.js', 'planet.html'],
    keywords: ['球面', '星球', '蘑菇化', '收分', 'sphere', 'planet', 'mushroom', 'taper'], params: {} },
  () => []),
];
