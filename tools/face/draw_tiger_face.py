#!/usr/bin/env python3
# 虎面特征面具 v2：对照真实虎照——杏仁眼、火焰眉白、额心扇形笔阵、颊髯留白、须点弧列
# 通道：R=墨  G=留白  B=琥珀（R+B=瞳）
# 锚点（bind 空间）：须垫根 x±[.10,.20] y[1.93,2.00]；眉须根 x±[.12,.17] y2.38 →
#   眼心 x±.17 y2.31；鼻 u.42-.58 v.50-.66 为几何体占位，面具留空
import math, sys
from PIL import Image, ImageDraw

W, H = 1116, 1043
SS = 2

def uv(x, y):
    """bind ref 坐标 → 面具归一化 (u, vTop)"""
    return ((x + 0.62) / 1.24, 1 - (y - 1.62) / 1.16)

def bez(p0, p1, p2, p3=None, n=24):
    pts = []
    for i in range(n + 1):
        t = i / n
        if p3 is None:
            x = (1-t)**2*p0[0] + 2*(1-t)*t*p1[0] + t*t*p2[0]
            y = (1-t)**2*p0[1] + 2*(1-t)*t*p1[1] + t*t*p2[1]
        else:
            x = (1-t)**3*p0[0] + 3*(1-t)**2*t*p1[0] + 3*(1-t)*t*t*p2[0] + t**3*p3[0]
            y = (1-t)**3*p0[1] + 3*(1-t)**2*t*p1[1] + 3*(1-t)*t*t*p2[1] + t**3*p3[1]
        pts.append((x, y))
    return pts

class Mask:
    def __init__(self):
        self.R = Image.new('L', (W * SS, H * SS), 0)
        self.G = Image.new('L', (W * SS, H * SS), 0)
        self.B = Image.new('L', (W * SS, H * SS), 0)
    def _px(self, pts):
        return [(x * W * SS, y * H * SS) for x, y in pts]
    def poly(self, ch, pts):
        ImageDraw.Draw(getattr(self, ch)).polygon(self._px(pts), fill=255)
    def stroke(self, ch, pts, w0, w1, taper_in=0.12, taper_out=0.8):
        """变宽笔道多边形：w0/w1 归一化宽（以图像宽为 1）"""
        n = len(pts)
        left, right = [], []
        for i, (x, y) in enumerate(pts):
            t = i / (n - 1)
            if t < taper_in: k = t / taper_in
            elif t > taper_out: k = (1 - t) / (1 - taper_out)
            else: k = 1.0
            w = (w0 + (w1 - w0) * t) * (0.2 + 0.8 * k)
            if i == 0: dx, dy = pts[1][0] - x, pts[1][1] - y
            elif i == n - 1: dx, dy = x - pts[i-1][0], y - pts[i-1][1]
            else: dx, dy = pts[i+1][0] - pts[i-1][0], pts[i+1][1] - pts[i-1][1]
            L = math.hypot(dx, dy) or 1e-6
            nx, ny = -dy / L * w / 2, dx / L * w / 2
            left.append((x + nx, y + ny)); right.append((x - nx, y - ny))
        ImageDraw.Draw(getattr(self, ch)).polygon(self._px(left + right[::-1]), fill=255)
    def ellipse(self, ch, cx, cy, rx, ry):
        ImageDraw.Draw(getattr(self, ch)).ellipse(
            [(cx - rx) * W * SS, (cy - ry) * H * SS, (cx + rx) * W * SS, (cy + ry) * H * SS], fill=255)
    def save(self, path):
        img = Image.merge('RGB', tuple(getattr(self, c).resize((W, H), Image.LANCZOS) for c in 'RGB'))
        img.save(path)
        print('saved', path)

def mir(pts): return [(1 - x, y) for x, y in pts]

def almond(cx, cy, hw, hh, tilt=0.0):
    """杏仁眼轮廓：hw 半宽(u) hh 半高(v)，tilt 内眦下沉量(v)"""
    inner = (cx + hw, cy + tilt)
    outer = (cx - hw, cy - tilt * 0.3)
    top = (cx - hw * 0.08, cy - hh)
    bot = (cx + hw * 0.08, cy + hh * 0.9)
    return bez(outer, top, inner, n=20) + bez(inner, bot, outer, n=20)

def draw(m):
    # ---------- 左眼（x 正侧 = u 大侧）；右眼镜像 ----------
    for side in (0, 1):
        f = (lambda p: p) if side == 0 else mir
        ex, ey = uv(0.17, 2.315)     # 眼心
        hw, hh = 0.044, 0.034        # 杏仁半宽(u)/半高(v)

        # -- 眼眶墨床（R）：眼球几何体的衬底，比眼球略大一圈的杏仁形 --
        m.poly('R', f(almond(ex, ey, hw * 1.15, hh * 1.1, tilt=0.005)))
        # -- 上睑重墨：外眦起笔重按、过睑缘、内眦出锋下延成泪线 --
        lid = bez((ex - hw * 1.25, ey + 0.002), (ex - hw * 0.1, ey - hh * 1.75), (ex + hw * 1.02, ey - hh * 0.15), n=22)
        m.stroke('R', f(lid), 0.0085, 0.005)

        # 泪线：内眦向鼻翼延伸
        tear = bez((ex + hw * 1.0, ey + hh * 0.3), (ex + hw * 1.16, ey + hh * 1.3), (ex + hw * 0.98, ey + hh * 2.2), n=14)
        m.stroke('R', f(tear), 0.0055, 0.0025)
        # 下睑细线
        low = bez((ex - hw * 0.9, ey + hh * 0.35), (ex, ey + hh * 1.25), (ex + hw * 0.9, ey + hh * 0.75), n=16)
        m.stroke('R', f(low), 0.0035, 0.002)

        # -- 火焰眉白（G）：眼上方向外上挑的白斑 --
        # 火焰眉白：外缘用贝塞尔拱成火苗形，下缘顺眼睑弧线
        # 眉白：眼上方一条横向弯带（参考照 compact 白眉），外梢微挑
        bwout = bez((ex - hw * 1.5, ey - hh * 1.1), (ex - hw * 0.5, ey - hh * 2.5), (ex + hw * 0.9, ey - hh * 2.1), n=16) + bez((ex + hw * 0.9, ey - hh * 2.1), (ex + hw * 1.5, ey - hh * 1.5), (ex + hw * 1.55, ey - hh * 0.9), n=8)
        bwin = bez((ex + hw * 1.55, ey - hh * 0.9), (ex + hw * 0.3, ey - hh * 1.15), (ex - hw * 1.5, ey - hh * 1.1), n=12)
        m.poly('G', f(bwout + bwin))
        # 眉白内破一两缕墨丝（白斑不完全留白，参考照眉白中有细毛流）
        # —— 省略，保持净白
        # -- 眼下白楔（G）--
        wed = bez((ex - hw * 0.85, ey + hh * 1.05), (ex, ey + hh * 1.6), (ex + hw * 0.9, ey + hh * 1.15), n=12) \
            + bez((ex + hw * 0.9, ey + hh * 1.15), (ex + hw * 0.35, ey + hh * 2.5), (ex - hw * 0.4, ey + hh * 2.35), n=12) \
            + bez((ex - hw * 0.4, ey + hh * 2.35), (ex - hw * 0.75, ey + hh * 1.6), (ex - hw * 0.85, ey + hh * 1.05), n=8)
        m.poly('G', f(wed))

        # -- 额头横弧纹（R，参考照特征）：三条横向弧带自耳侧横过前额，中部下凹 --
        # 每条带以 binder 坐标布笔：自外向内横走，过额心时下垂成浅弧
        arcs = [
            (2.72, 0.024, 0.030),   # y 高度, 笔宽, 中央下垂量
            (2.65, 0.026, 0.040),
            (2.58, 0.024, 0.048),
            (2.515, 0.020, 0.052),
        ]
        for ay, w, dip in arcs:
            # 左半：自 x0.42 向中线 x0.02 横走
            pts = bez(uv(0.44, ay + 0.02), uv(0.24, ay + 0.012), uv(0.03, ay - dip), n=22)
            m.stroke('R', f(pts), w, w * 0.55)
        # 额侧短斜纹：耳前向眉梢的两三撇
        sidebind = [
            ((0.44, 2.52), (0.38, 2.46), (0.33, 2.41), 0.012),
            ((0.40, 2.60), (0.35, 2.55), (0.30, 2.51), 0.010),
        ]
        for (x0, y0), (x1, y1), (x2, y2), w in sidebind:
            m.stroke('R', f(bez(uv(x0, y0), uv(x1, y1), uv(x2, y2), n=14)), w, w * 0.35)


        # -- 颊纹三撇（R）：外眦下方向后下方扫 --
        cheekbind = [
            ((0.23, 2.27), (0.31, 2.22), (0.385, 2.10), 0.012),
            ((0.22, 2.17), (0.30, 2.08), (0.36, 1.99), 0.011),
            ((0.21, 2.08), (0.27, 1.99), (0.32, 1.90), 0.008),
        ]
        for (x0, y0), (x1, y1), (x2, y2), w in cheekbind:
            m.stroke('R', f(bez(uv(x0, y0), uv(x1, y1), uv(x2, y2), n=18)), w, w * 0.25)

        # -- 颊髯留白（G）：白色髯颊大区，外缘毛糙 --
        ruff = [uv(0.26, 2.16), uv(0.40, 2.12), uv(0.50, 2.04), uv(0.52, 1.92),
                uv(0.44, 1.84), uv(0.30, 1.82), uv(0.22, 1.90), uv(0.20, 2.04)]
        m.poly('G', f(ruff))

        # -- 须垫留白（G）：鼻下两瓣，上缘沿鼻侧托起、下过颏相连 --
        pad = [uv(-0.005, 2.13), uv(0.075, 2.15), uv(0.135, 2.10), uv(0.185, 2.02),
               uv(0.20, 1.95), uv(0.165, 1.88), uv(0.09, 1.855), uv(-0.005, 1.855)]
        m.poly('G', f(pad))
        # -- 颏留白 --
        chin = [uv(-0.0 + 0.02, 1.86), uv(0.10, 1.87), uv(0.12, 1.78), uv(0.06, 1.72), uv(0.0 + 0.02, 1.74)]
        # —— 颏只画一次（在中轴），移至循环外

    # ---- 颏留白（中轴，不镜像）----
    chin = [uv(-0.07, 1.87), uv(0.07, 1.87), uv(0.09, 1.77), uv(0.0, 1.71), uv(-0.09, 1.77)]
    m.poly('G', chin)

    # ---- 须点弧列（R+G）：bind x±[.10,.20] y[1.93,1.995] 三行 ----
    for sx in (1, -1):
        rows = [(1.985, [0.105, 0.135, 0.165, 0.195]), (1.955, [0.11, 0.14, 0.17, 0.20]), (1.928, [0.115, 0.145, 0.175])]
        for ry, xs in rows:
            for xi in xs:
                uu, vv = uv(sx * xi, ry)
                m.ellipse('R', uu, vv, 0.0030, 0.0026)
                m.ellipse('G', uu, vv, 0.0030, 0.0026)

    # ---- 鼻下中缝 + 唇人字 + 颏心墨点 ----
    m.stroke('R', bez(uv(0, 2.02), uv(0, 1.95), uv(0, 1.895), n=10), 0.005, 0.0035)
    m.stroke('R', bez(uv(0, 1.895), uv(-0.045, 1.875), uv(-0.085, 1.895), n=12), 0.005, 0.0025)
    m.stroke('R', bez(uv(0, 1.895), uv(0.045, 1.875), uv(0.085, 1.895), n=12), 0.005, 0.0025)



if __name__ == '__main__':
    m = Mask()
    draw(m)
    m.save(sys.argv[1] if len(sys.argv) > 1 else '/tmp/tiger-face-draft.png')
