/**
 * lang-capsule.js — 语言胶囊控件：左右箭头循环切换语言，外框不动、只换标签文字（P4 原创重构，纯函数状态机 + 布局）。
 *
 * 依据 1277554535297236994（2020-06-29，Townscaper 社区翻译公告，294×98，171 帧 @ 32.571fps）：
 *   逐帧扫描药丸内文字区的变化（P4c 抽帧），实测切换顺序与切换所在帧号：
 *     English 0 → Français 22 → Italiano 32 → Deutsch 42 → Español 52 → 日本語 60 → Português 68
 *     → Русский 77 → 简体中文 86 → 繁體中文 95 → 한국어 107 → 回到 English 120。
 *   共 11 种语言、末项再点环绕回首项；药丸填色浅青、箭头三角在药丸内部两端、文字深青灰；
 *   实测药丸占 x=130..283（154px 宽），与 src/ui/lang-switch.js 的 FRAME.pillW 一致，换语言时外框像素不动。
 *   （coverage review 写的是 9 种、learn 卡写 "Pyccкий"，lang-switch.js 的 LANGS 只有 8 种；以逐帧实测为准。）
 * REACode 只读参考：src/langswitch.js（定宽药丸 + 环绕 + 缺词回退）、engine/langswitchlab.html。
 * 本文件不重复 lang-switch.js 的回退表，只做「胶囊控件」本身：
 *   reduce(state, action)  next / prev / set，按语言表长度环绕；
 *   labelOf / autoIndexAt  当前标签、按固定周期自动轮换的下标；
 *   measuredDwells          由实测切换帧号算每种语言的停留（帧 / 秒），中位数给自动轮换默认周期；
 *   textAdvance             等宽西文 0.6em、CJK / 谚文 1em 的文字估宽（无 canvas 时用）；
 *   capsuleLayout           圆角胶囊外框点列、左右箭头三角、文字条（宽度随标签变，外框恒定）。
 */
import { FRAME, fitText } from './lang-switch.js';

export const VIDEO_FPS = 32.571;

/** 片中实测顺序（frame = 该语言第一次出现的帧号）。 */
export const CAPSULE_LANGS = [
  { tag: 'en', label: 'English', frame: 0 },
  { tag: 'fr', label: 'Français', frame: 22 },
  { tag: 'it', label: 'Italiano', frame: 32 },
  { tag: 'de', label: 'Deutsch', frame: 42 },
  { tag: 'es', label: 'Español', frame: 52 },
  { tag: 'ja', label: '日本語', frame: 60 },
  { tag: 'pt', label: 'Português', frame: 68 },
  { tag: 'ru', label: 'Русский', frame: 77 },
  { tag: 'zh-Hans', label: '简体中文', frame: 86 },
  { tag: 'zh-Hant', label: '繁體中文', frame: 95 },
  { tag: 'ko', label: '한국어', frame: 107 },
];
/** 片中回到 English 的帧号（环绕证据）。 */
export const WRAP_FRAME = 120;

export const initState = (index = 0, langs = CAPSULE_LANGS) => ({ index: ((index % langs.length) + langs.length) % langs.length, clicks: 0 });

/** 状态机：{type:'next'|'prev'|'set', index?}；未知动作原样返回。 */
export function reduce(state, action, langs = CAPSULE_LANGS) {
  const n = langs.length, wrap = (i) => ((i % n) + n) % n;
  switch (action?.type) {
    case 'next': return { index: wrap(state.index + 1), clicks: state.clicks + 1 };
    case 'prev': return { index: wrap(state.index - 1), clicks: state.clicks + 1 };
    case 'set': return { index: wrap(action.index | 0), clicks: state.clicks };
    default: return state;
  }
}

export const labelOf = (state, langs = CAPSULE_LANGS) => langs[state.index].label;

/** 每种语言的停留：相邻切换帧之差（末项到 WRAP_FRAME）。 */
export function measuredDwells(langs = CAPSULE_LANGS, wrapFrame = WRAP_FRAME, fps = VIDEO_FPS) {
  const frames = langs.map((l, i) => (i + 1 < langs.length ? langs[i + 1].frame : wrapFrame) - l.frame);
  const sorted = [...frames].sort((a, b) => a - b), mid = sorted.length >> 1;
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return { frames, seconds: frames.map((f) => f / fps), medianFrames: median, medianSeconds: median / fps };
}

/** 自动轮换：t 秒时的下标（period 秒一格，环绕）。 */
export function autoIndexAt(t, period = measuredDwells().medianSeconds, n = CAPSULE_LANGS.length, start = 0) {
  const k = Math.floor(Math.max(0, t) / period + 1e-9);
  return (start + k) % n;
}

const isWide = (cp) => (cp >= 0x1100 && cp <= 0x11ff) || (cp >= 0x2e80 && cp <= 0x9fff) || (cp >= 0xac00 && cp <= 0xd7af) || (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0xff00 && cp <= 0xff60);
/** 文字估宽（单位 px）：西文 / 西里尔按等宽 0.6em，CJK / 谚文 1em。 */
export function textAdvance(label, px = 15) {
  let w = 0;
  for (const ch of label) w += isWide(ch.codePointAt(0)) ? px : 0.6 * px;
  return w;
}

/**
 * 胶囊布局（像素坐标，原点 = 胶囊左上角，y 向下）：
 *   outline  圆角矩形外框点列（每角 seg 段）；leftArrow / rightArrow  三角三点（尖朝外）；
 *   text     { x0, x1, cx, px, scale, clipped }，居中、可用宽 = 胶囊宽 − 两侧箭头区。
 * 外框只取决于 frame，与标签无关 —— 这是「只换文字」的几何保证。
 */
export function capsuleLayout(label, { frame = FRAME, px = 15, seg = 4, measure = textAdvance } = {}) {
  const W = frame.pillW, H = frame.pillH, r = Math.min(frame.radius, H / 2), outline = [];
  const corners = [[W - r, r, -Math.PI / 2], [W - r, H - r, 0], [r, H - r, Math.PI / 2], [r, r, Math.PI]];
  for (const [cx, cy, a0] of corners) for (let s = 0; s <= seg; s++) {
    const a = a0 + (s / seg) * (Math.PI / 2); outline.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  const ins = frame.arrowInset, aw = frame.arrowW, ah = frame.arrowH, cy = H / 2;
  const leftArrow = [[ins, cy], [ins + aw, cy - ah / 2], [ins + aw, cy + ah / 2]];
  const rightArrow = [[W - ins, cy], [W - ins - aw, cy - ah / 2], [W - ins - aw, cy + ah / 2]];
  const avail = W - 2 * (ins + aw + 6), fit = fitText(measure(label, px), avail, px), tw = Math.min(measure(label, px), avail);
  return { w: W, h: H, outline, leftArrow, rightArrow, text: { x0: (W - tw) / 2, x1: (W + tw) / 2, cx: W / 2, px: fit.px, scale: fit.scale, clipped: fit.clipped, avail } };
}

/** 点击命中：x 落在左 / 右箭头区返回 'prev' / 'next'，否则 null。 */
export function hitArrow(x, y, frame = FRAME) {
  if (y < 0 || y > frame.pillH || x < 0 || x > frame.pillW) return null;
  const zone = frame.arrowInset + frame.arrowW + 6;
  return x <= zone ? 'prev' : x >= frame.pillW - zone ? 'next' : null;
}

export const CAPSULE_COLORS = { fill: '#c5e1e2', ink: '#2f4a4c', frame: '#ffffff' };
