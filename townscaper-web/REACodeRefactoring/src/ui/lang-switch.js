// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/langswitch.js → R src/ui/lang-switch.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
/**
 * langswitch.js — 语言选择器（左右箭头 + 定宽药丸 + 环绕）+ 缺词回退。
 *
 * 原文（x.com/OskSta/status/1277554535297236994, 2020-06-29）：
 *
 *   "Ok I'm gonna try something that probably wont work: if you wanna help me
 *    translate Townscaper to your language, I simply made the localization
 *    spreadsheet public."
 *
 * 原文只说了"公开一张表让社区来翻"，代码层面它意味着两件事，本文件分别落地：
 *
 *   ① 选择器本身必须**对付长度不一致**。片子里 8 种语言轮过去，
 *      最长的是 "Português"，最短的是 "日本語"。
 *   ② 社区表格必然出现**空单元格**（没翻的、翻错列的），所以取词必须带回退链，
 *      并且能算出每种语言的覆盖率——这决定发布时能不能挂上这个语言。
 *
 * 画面（294×98, 5.25s, 22 帧）：
 *   - 药丸**定宽 154px**（占画面 52.4%），8 帧语言全一样宽 —— 换词时外框不动，
 *     只有里面的字变。这一点很关键：定宽 = 箭头位置永远不变，玩家可以连点。
 *   - 箭头在药丸**内部**两端，三角带圆角，描边与文字同色（深青灰）。
 *   - 顺序：English → Français → Italiano → Español → 日本語 → Português →
 *     繁體中文 → 한국어 → 回到 English（末项再点是环绕，不是禁用）。
 *   - 每次切换后停留约 0.43–0.55s；这段停留就是"能不能连点"的手感来源。
 */

/** 片子里的实际顺序（不是按字母，是发布时挂的语言表顺序）。 */
export const LANGS = [
  { tag: 'en', label: 'English', dir: 'ltr' },
  { tag: 'fr', label: 'Français', dir: 'ltr' },
  { tag: 'it', label: 'Italiano', dir: 'ltr' },
  { tag: 'es', label: 'Español', dir: 'ltr' },
  { tag: 'ja', label: '日本語', dir: 'ltr' },
  { tag: 'pt', label: 'Português', dir: 'ltr' },
  { tag: 'zh-Hant', label: '繁體中文', dir: 'ltr' },
  { tag: 'ko', label: '한국어', dir: 'ltr' },
];

/** 片子量到的几何（294×98 画幅下）：药丸 154×26，箭头 11×13，内缩 5px。 */
export const FRAME = {
  pillW: 154, pillH: 26,
  arrowW: 11, arrowH: 13, arrowInset: 5,
  radius: 7,
  frameW: 294, frameH: 98,
};

/** 药丸宽度占画幅的比例 —— 换分辨率时按这个缩放，而不是写死 px。 */
export const PILL_RATIO = FRAME.pillW / FRAME.frameW;   // 0.524

/**
 * 环绕步进。dir=+1 右箭头，-1 左箭头。
 * 片子第 22 帧从 한국어 直接回到 English —— 环绕，不是夹在两端。
 */
export function cycle(index, dir, n = LANGS.length) {
  return ((index + dir) % n + n) % n;
}

/**
 * 定宽药丸里的文字适配。
 * 量到的最长词 "Português" 在 154px 药丸里约占 72px（含两侧箭头共 32px + 内缩）。
 * 所以可用宽 = pillW - 2*(arrowInset + arrowW) - 2*4 = 154 - 32 - 8 = 114。
 * 超了就缩字号，不换行、不撑宽 —— 撑宽会让箭头跑位。
 */
export function fitText(textW, availW, basePx = 15) {
  if (textW <= availW) return { px: basePx, scale: 1, clipped: false };
  const scale = availW / textW;
  return { px: +(basePx * scale).toFixed(2), scale: +scale.toFixed(3), clipped: scale < 0.62 };
}

/**
 * 社区翻译表的取词：一张表 = { key: { en: '...', ja: '...' } }。
 * 回退链：目标语言 → 英语 → key 本身（开发期占位）。
 */
export function makeTable(rows) {
  const coverage = {};
  for (const lang of LANGS) {
    let have = 0;
    for (const k in rows) if (rows[k][lang.tag] && rows[k][lang.tag].trim()) have++;
    coverage[lang.tag] = +(have / Object.keys(rows).length).toFixed(3);
  }
  return {
    rows, coverage,
    t(key, tag) {
      const r = rows[key];
      if (!r) return key;
      const v = r[tag];
      if (v && v.trim()) return v;
      return r.en && r.en.trim() ? r.en : key;   // 空单元格 → 英文，不显示空白
    },
    /** 覆盖率低于阈值就不该在发布时挂出来（否则一半英文一半本地语）。 */
    publishable(threshold = 0.8) {
      return LANGS.filter((l) => coverage[l.tag] >= threshold).map((l) => l.tag);
    },
  };
}

/** 片子里那张表的缩样：6 条 UI 词，故意让 ja/ko 缺两条。 */
export const DEMO_ROWS = {
  'ui.build': { en: 'Build', fr: 'Construire', it: 'Costruisci', es: 'Construir', ja: '建てる', pt: 'Construir', 'zh-Hant': '建造', ko: '짓기' },
  'ui.undo': { en: 'Undo', fr: 'Annuler', it: 'Annulla', es: 'Deshacer', ja: '', pt: 'Desfazer', 'zh-Hant': '復原', ko: '' },
  'ui.color': { en: 'Colour', fr: 'Couleur', it: 'Colore', es: 'Color', ja: '色', pt: 'Cor', 'zh-Hant': '顏色', ko: '색' },
  'ui.water': { en: 'Water', fr: 'Eau', it: 'Acqua', es: 'Agua', ja: '水', pt: 'Água', 'zh-Hant': '水面', ko: '물' },
  'ui.share': { en: 'Share', fr: 'Partager', it: 'Condividi', es: 'Compartir', ja: '', pt: 'Partilhar', 'zh-Hant': '分享', ko: '' },
  'ui.quit': { en: 'Quit', fr: 'Quitter', it: 'Esci', es: 'Salir', ja: '終了', pt: 'Sair', 'zh-Hant': '離開', ko: '나가기' },
};
