/**
 * r418 / 926834721392340992 f0760：三面团旗的自由端是**硬边直切**，不是燕尾/双叉。
 * 片内读数（420² 源帧，12× 最近邻裁切，薄荷旗 60×42 px 裁切窗）：
 *  - 右缘一条竖直白边从上到下不断，下缘一条水平边直到底，旗角是直角；
 *  - 红旗同款（14× 裁切同判）。
 * 门禁：`tail:'straight'` 的 `bottomShare/endShare` 必须 ≈1；燕尾/叉尾必须显著低；战斗侧默认走直切，开关可回退。
 */
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const { bakeBanner, bannerTailProfile, BANNER_TAILS } = await import('../src/core/banner.js');

// ① 直切尾：末行/末列几乎全是实心（直角旗角）
const cut = bakeBanner({ tail: 'straight', pattern: 'frame' });
const pCut = bannerTailProfile(cut.rgba, cut.width, cut.height);
assert(pCut.bottomShare > .95, `直切尾最后一行必须几乎全实心：${pCut.bottomShare}`);
assert(pCut.endShare > .95, `直切尾最后一列必须几乎全实心：${pCut.endShare}`);

// ② 旧三型必须明显不是直切（否则这条判据没有分辨力）
// 注意：本仓的 fork/triple 是**沿 v 打的横向口子**，最后一行的实心率不能分辨（≈.98）——
// 真正能分辨的是**自由端那一列**（直切全实心，燕尾/叉口在中间挖空）。
const forked = {};
const notchShare = (b) => { // 末 40% 列里空像素占比 = 凹口面积
  let empty = 0, total = 0;
  for (let y = 0; y < b.height; y++) for (let x = Math.floor(b.width * .6); x < b.width; x++) {
    total++; if (b.rgba[((y * b.width + x) * 4) + 3] < 128) empty++;
  }
  return +(empty / total).toFixed(4);
};
const cutNotch = notchShare(cut);
assert(cutNotch < .05, `直切尾的自由端不许有凹口：${cutNotch}`);
for (const t of ['fork', 'triple', 'swallow']) {
  const b = bakeBanner({ tail: t });
  forked[t] = bannerTailProfile(b.rgba, b.width, b.height);
  const n = notchShare(b);
  forked[t].notch = n;
  assert(n > .2, `${t} 的自由端必须有凹口：${n}`);
  assert(forked[t].endShare < .6, `${t} 的末列不该是直切：${forked[t].endShare}`);
}

// ③ 直切不改变布面面积以外的任何东西：描边/徽记/布底读数保持
assert(cut.outline > 0 && cut.white > 0, '直切尾仍必须有描边与徽记');
assert.equal(bakeBanner({ tail: 'straight', pattern: 'frame' }).patternPx, cut.patternPx, '同参数必须可复现');

// ④ 非法输入
assert.throws(() => bannerTailProfile(new Uint8Array(10), 4, 4), RangeError);
assert(!BANNER_TAILS.includes('cut'), '不要偷偷加新尾型：片内只是「直切」，就是 straight');

console.log('banner-cut-tail-r418 PASS', JSON.stringify({
  straight: { bottom: pCut.bottomShare, end: pCut.endShare, notch: cutNotch },
  fork: { end: forked.fork.endShare, notch: forked.fork.notch },
  swallow: { end: forked.swallow.endShare, notch: forked.swallow.notch },
  triple: { end: forked.triple.endShare, notch: forked.triple.notch },
}));
