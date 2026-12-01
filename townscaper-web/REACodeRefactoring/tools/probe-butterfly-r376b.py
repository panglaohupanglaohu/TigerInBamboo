# coding: utf-8
"""r376 量法续：把"会动的白点"跟成轨迹，量角速度 / 绕行半径(px) / 换点间隔。

判据（可复用）：全局位移用相位相关补偿；残差 >1.5px/帧 的 blob 判为"自身在飞"，
其余（残差≈0）是跟着相机走的静态白花。轨迹窗口 15 帧（≈0.48s）代数圆拟合。
"""
import json, math
from pathlib import Path
import numpy as np

root = Path(__file__).resolve().parents[1]
cid = '1273520600221433857'
out = root / 'artifacts/coverage' / cid
rows = json.load(open(out / 'butterfly-detect.json'))
fps = json.loads((out / 'frames.json').read_text())['fps']

# ---- 匹配 + 残差 ----
pairs = []
for a, b in zip(rows, rows[1:]):
    dx, dy = b['gdx'], b['gdy']
    matched = []
    for (x, y, ar) in a['blobs']:
        px, py = x - dx, y - dy
        best = None
        for j, (x2, y2, a2) in enumerate(b['blobs']):
            d = math.hypot(x2 - px, y2 - py)
            if best is None or d < best[0]:
                best = (d, j, x2, y2)
        if best and best[0] < 12:
            matched.append({'from': (x, y), 'to': (best[2], best[3]), 'res': best[0]})
    pairs.append(matched)

moving = [sum(1 for m in ps if m['res'] > 1.5) for ps in pairs]
print('每帧「在飞」白点数：中位 %d 最大 %d' % (int(np.median(moving)), max(moving)))
res_all = np.array([m['res'] for ps in pairs for m in ps])
moving_res = res_all[res_all > 1.5]
print('在飞白点残差 px/帧：中位 %.2f p90 %.2f → %.1f / %.1f px/s' % (
    np.median(moving_res), np.percentile(moving_res, 90),
    np.median(moving_res) * fps, np.percentile(moving_res, 90) * fps))


def fit_circle(pts):
    P = np.array(pts, dtype=float)
    A = np.c_[2 * P[:, 0], 2 * P[:, 1], np.ones(len(P))]
    bvec = (P ** 2).sum(1)
    try:
        sol, *_ = np.linalg.lstsq(A, bvec, rcond=None)
    except np.linalg.LinAlgError:
        return None
    cx, cy = sol[0], sol[1]
    r2 = sol[2] + cx ** 2 + cy ** 2
    if r2 <= 0:
        return None
    r = math.sqrt(r2)
    err = float(np.mean(np.abs(np.hypot(P[:, 0] - cx, P[:, 1] - cy) - r)))
    return cx, cy, r, err


# ---- 逐轨迹：按帧序把"在飞"点连成链 ----
win = 15
radii, omegas, hops = [], [], []
for i in range(0, len(pairs) - win, 3):
    # 用第 i 帧的一个在飞点做种子，向后贪心连
    seeds = [m for m in pairs[i] if m['res'] > 1.5]
    for s in seeds[:4]:
        pts = [s['to']]
        cur = s['to']
        for k in range(i + 1, min(i + win, len(pairs))):
            cand = [m['to'] for m in pairs[k] if math.hypot(m['to'][0] - cur[0], m['to'][1] - cur[1]) < 14]
            if not cand:
                break
            cand.sort(key=lambda p: math.hypot(p[0] - cur[0], p[1] - cur[1]))
            cur = cand[0]
            pts.append(cur)
        if len(pts) < win * 0.8:
            continue
        f = fit_circle(pts)
        if not f:
            continue
        cx, cy, r, err = f
        if not (1.5 < r < 60) or err > 0.35 * r:
            continue
        ang = np.unwrap(np.arctan2(np.array([p[1] - cy for p in pts]), np.array([p[0] - cx for p in pts])))
        dt = (len(pts) - 1) / fps
        w = abs(ang[-1] - ang[0]) / dt
        radii.append(r)
        omegas.append(w)

print('圆拟合通过 %d 段：半径 px 中位 %.1f（p10 %.1f p90 %.1f）· 角速度 rad/s 中位 %.2f（p10 %.2f p90 %.2f）' % (
    len(radii), np.median(radii), np.percentile(radii, 10), np.percentile(radii, 90),
    np.median(omegas), np.percentile(omegas, 10), np.percentile(omegas, 90)))

json.dump({'movingPerFrame': moving, 'radii': radii, 'omegas': omegas}, open(out / 'butterfly-track.json', 'w'), indent=1)
