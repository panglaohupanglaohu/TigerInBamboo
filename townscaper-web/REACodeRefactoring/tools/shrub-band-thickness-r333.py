#!/usr/bin/env python3
"""灌木边带「厚度 / apothem」标定量具（第 333 轮 · 1707497006640365880 / 1707490932017279035）。

为什么新写一支：r105 这套标定两边都走 `tools/shrub-salmon-metric.py` 的鲑橙门限
（`R>=190 & R-G>=45 & R-B>=55`）。r330 把场景组合的视觉属性同步前置后，默认页灌木色
是 `#b7a16a`（r-g=22）⇒ 本仓侧 `salmonPx=0`，**厚度一个像素都量不出来**，
而原片侧仍是鲑橙（13.42% / 8 / 18 / 36，读数没变）—— 口径单边失效，账等于断了一半。

本工具把「带子掩膜怎么来」与「厚度怎么量」拆开：
  - `--mode salmon`：鲑橙门限（原片那一半，形状无关、与原 r105 读数逐位兼容）；
  - `--mode diff`  ：**开/关差分**（本仓那一半）—— 颜色改多少次都不影响，
    只保留 `R>=G` 的像素以剔掉绿色树冠（树也归 shrubOn 管，混进来会把 P90 抬成树冠厚度）。

厚度两支都用同一个 Chebyshev 腐蚀（8 邻域，`2×存活步数` = 内切厚度，与原量具同实现），
所以 `R = thickP90 / apothemPx` 仍是「带厚 ÷ 格心到这条边的像素距离」这个无量纲量。

用法：
  python3 tools/shrub-band-thickness-r333.py diff  --on on.png --off off.png --apothem 129.81
  python3 tools/shrub-band-thickness-r333.py salmon --img frame-0150.jpg --apothem 130
"""
import json
import sys

import numpy as np
from PIL import Image


def load(path):
    return np.asarray(Image.open(path).convert('RGB')).astype(np.int16)


def erode_steps(mask, max_steps=40):
    """Chebyshev 腐蚀存活步数（与 tools/shrub-salmon-metric.py 同一实现）。"""
    cur = mask.copy()
    steps = np.zeros(mask.shape, np.int16)
    for k in range(1, max_steps + 1):
        p = np.pad(cur, 1, constant_values=False)
        nxt = cur.copy()
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dy == 0 and dx == 0:
                    continue
                nxt &= p[1 + dy:1 + dy + cur.shape[0], 1 + dx:1 + dx + cur.shape[1]]
        if not nxt.any():
            break
        steps[nxt] = k
        cur = nxt
    return steps


def salmon_mask(A):
    R, G, B = A[:, :, 0], A[:, :, 1], A[:, :, 2]
    return (R >= 190) & ((R - G) >= 45) & ((R - B) >= 55)


def diff_mask(on, off, thr=18):
    d = np.abs(on - off).sum(2)
    R, G = on[:, :, 0], on[:, :, 1]
    return (d > thr) & (R >= G)          # 剔掉绿色树冠，只留带子（含其暗边）


def thickness(mask):
    st = erode_steps(mask)
    th = (2 * st[mask]).astype(np.float32)
    th = th[th >= 2]
    if not th.size:
        return {}
    return {
        'thickP50': int(np.percentile(th, 50)),
        'thickP90': int(np.percentile(th, 90)),
        'thickMax': int(th.max()),
    }


def split_body(mask, on):
    """把差分掩膜拆成「带体」与「内阴影」。

    着色器里内阴影是 `base * (1 - .42*shadow)`（草色压暗，不是带色），带体是 `uShrubColor`。
    两者在亮度上是两簇：以差分像素亮度中位为界，亮的一半=带体、暗的一半=内阴影。
    原片侧没有开/关对照，鲑橙门限本来就只命中带体，所以「比厚度」必须用带体这一半。
    """
    L = on.mean(2)
    med = float(np.median(L[mask])) if mask.any() else 0.0
    return (mask & (L >= med)), (mask & (L < med)), med


def main(argv):
    mode = argv[1]
    apothem = None
    thr = 18
    body_split = '--split' in argv
    out = {'mode': mode}
    if mode == 'diff':
        on = load(argv[argv.index('--on') + 1])
        off = load(argv[argv.index('--off') + 1])
        if '--thr' in argv:
            thr = int(argv[argv.index('--thr') + 1])
        mask = diff_mask(on, off, thr)
        out['bandPx'] = int(mask.sum())
        out['framePx'] = int(mask.size)
    elif mode == 'salmon':
        A = load(argv[argv.index('--img') + 1])
        out['bandPx'] = int(salmon_mask(A).sum())
        out['framePx'] = int(A.shape[0] * A.shape[1])
        mask = salmon_mask(A)
        on = A
    else:
        raise SystemExit('mode 只能是 diff | salmon')
    if '--apothem' in argv:
        apothem = float(argv[argv.index('--apothem') + 1])
    out['full'] = thickness(mask)
    if body_split and mode == 'diff':
        body, shadow, med = split_body(mask, on)
        out['bodyMask'] = thickness(body)
        out['shadowMask'] = thickness(shadow)
        out['lumSplitAt'] = round(med, 1)
        out['bodyPx'] = int(body.sum())
        out['shadowPx'] = int(shadow.sum())
    # 主读数用「带体」：与片内鲑橙门限同一语义
    primary = out.get('bodyMask') or out['full']
    if apothem and primary.get('thickP90'):
        out['apothemPx'] = round(apothem, 2)
        out['R_p90'] = round(primary['thickP90'] / apothem, 4)
        out['R_p50'] = round(primary['thickP50'] / apothem, 4)
    print(json.dumps(out, ensure_ascii=False))
    if not out['bandPx']:
        # r333：0 像素必须是失败，不许当「厚度没量到」静默过关（r105 的 salmonPx=0 就是这么漏掉的）
        print('ERROR 带子掩膜 0 像素：门限/配色不匹配，读数不可用', file=sys.stderr)
        raise SystemExit(1)


if __name__ == '__main__':
    main(sys.argv)
