# coding: utf-8
"""r376 量法：俯视院子里的白蝶在缩略图下不可见 → 原生帧白点检测 + 全局位移补偿 + 轨迹统计。

输出（stdout + artifacts/coverage/1273520600221433857-butterfly.json）：
- 每帧白点 blob 数（中性亮、面积 8..400）
- 相控全局位移，用于把"跟着相机走的静态白花"和"自己飞的蝶"分开
- 蝶类 blob 的：每秒角速度（绕滚动中心）、绕行半径、换点间隔、同向系数
"""
import json, math, sys
from pathlib import Path
import cv2
import numpy as np

root = Path(__file__).resolve().parents[1]
cid = "1270725616430530566"
out = root / 'artifacts/coverage' / cid
frames = sorted(out.glob('frame-*.jpg'))
fps = json.loads((out / 'frames.json').read_text())['fps']
print('frames', len(frames), 'fps', fps)


def blobs(bgr):
    b, g, r = bgr[:, :, 0].astype(np.int16), bgr[:, :, 1].astype(np.int16), bgr[:, :, 2].astype(np.int16)
    mx = np.maximum(np.maximum(b, g), r)
    mn = np.minimum(np.minimum(b, g), r)
    mask = ((mx > 205) & (mx - mn < 26)).astype(np.uint8)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    n, lab, stats, cents = cv2.connectedComponentsWithStats(mask, 8)
    res = []
    for i in range(1, n):
        a = stats[i, cv2.CC_STAT_AREA]
        if 8 <= a <= 400:
            x, y, w, h = stats[i, cv2.CC_STAT_LEFT], stats[i, cv2.CC_STAT_TOP], stats[i, cv2.CC_STAT_WIDTH], stats[i, cv2.CC_STAT_HEIGHT]
            if w > 4 * h or h > 4 * w:
                continue
            res.append((float(cents[i][0]), float(cents[i][1]), int(a)))
    return res


prev_gray = None
prev_blobs = None
rows = []
for fp in frames:
    img = cv2.imread(str(fp))
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)
    bl = blobs(img)
    gdx = gdy = 0.0
    if prev_gray is not None:
        (gdx, gdy), resp = cv2.phaseCorrelate(prev_gray, gray)
    rows.append({'frame': int(fp.stem.split('-')[1]), 'n': len(bl), 'blobs': bl, 'gdx': gdx, 'gdy': gdy})
    prev_gray, prev_blobs = gray, bl

json.dump(rows, open(out / 'butterfly-detect.json', 'w'), indent=1)
counts = [r['n'] for r in rows]
print('blob/frame: min %d max %d mean %.2f' % (min(counts), max(counts), sum(counts) / len(counts)))

# 逐帧最近邻匹配，扣掉全局位移 → 静止白花残差≈0，蝶残差>0
res_mag = []
for a, b in zip(rows, rows[1:]):
    dx, dy = b['gdx'], b['gdy']
    for (x, y, ar) in a['blobs']:
        px, py = x - dx, y - dy   # 按全局位移预测的位置
        best = None
        for (x2, y2, a2) in b['blobs']:
            d = math.hypot(x2 - px, y2 - py)
            if best is None or d < best[0]:
                best = (d, x2, y2)
        if best:
            res_mag.append(best[0])
res_mag = np.array(res_mag)
print('残差 px: p10 %.2f 中位 %.2f p90 %.2f  >2px 占比 %.1f%%' % (
    np.percentile(res_mag, 10), np.median(res_mag), np.percentile(res_mag, 90), 100 * (res_mag > 2).mean()))

# 全局位移总量 → 相机是否只绕行（每帧位移应该很小且方向稳定）
g = np.array([[r['gdx'], r['gdy']] for r in rows])
print('全局位移 每帧 |dx,dy| 中位 %.2f px，累计 %.0f px' % (np.median(np.hypot(g[:, 0], g[:, 1])), np.hypot(g[:, 0].sum(), g[:, 1].sum())))
