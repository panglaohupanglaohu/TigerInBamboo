#!/usr/bin/env python3
"""尧山龙纛前压 BGM v2（原创）：前奏（低沉长音 + 慢速鼓滚渐起）→ 鼓起 → 鼓为主的前压与破阵 → 余响。
不使用任何参考曲的旋律或素材；鼓是主体，号角只做短促点缀。输出 assets/audio/dragon-banner-bgm-v2.wav。
"""
import array
import math
import os
import random
import wave

SR = 44100
BPM = 92
BEAT = 60.0 / BPM
BAR = 4 * BEAT
SIXTEENTH = BEAT / 4
TOTAL_BARS = 26
TAIL = 2.0
N = int((TOTAL_BARS * BAR + TAIL) * SR)
TBL_N = 4096
random.seed(11)


def make_table(harmonics, decay):
    t = [0.0] * TBL_N
    for h in range(1, harmonics + 1):
        a = 1.0 / (h ** decay)
        for i in range(TBL_N):
            t[i] += a * math.sin(2 * math.pi * h * i / TBL_N)
    m = max(abs(x) for x in t)
    return [x / m for x in t]


HORN = make_table(7, 1.3)
CELLO_SAW = make_table(24, 1.0)   # 锯齿波源（大提琴弓弦）
DRONE = make_table(2, 2.0)
buf = array.array('d', [0.0]) * N


def add(start_s, samples, gain=1.0):
    i0 = int(start_s * SR)
    for k, v in enumerate(samples):
        i = i0 + k
        if i >= N:
            break
        buf[i] += v * gain


def t_at(bar, slot16=0):
    return bar * BAR + slot16 * SIXTEENTH


# —— 鼓色（只算一次，之后按力度缩放复用） ——
def make_taiko_big():
    out, ph = [], 0.0
    for i in range(int(0.75 * SR)):
        t = i / SR
        f = 40 + 60 * math.exp(-t * 32)
        ph += f / SR
        s = math.sin(2 * math.pi * ph)
        nz = (random.random() * 2 - 1) * math.exp(-t * 120) * 0.4
        out.append(math.exp(-t * 4.2) * (s + nz))
    return out


def make_taiko_mid():
    out, ph = [], 0.0
    for i in range(int(0.4 * SR)):
        t = i / SR
        f = 70 + 90 * math.exp(-t * 45)
        ph += f / SR
        s = math.sin(2 * math.pi * ph)
        nz = (random.random() * 2 - 1) * math.exp(-t * 150) * 0.3
        out.append(math.exp(-t * 7) * (s + nz))
    return out


def make_rim():
    out, prev = [], 0.0
    for i in range(int(0.06 * SR)):
        t = i / SR
        n = random.random() * 2 - 1
        out.append((n - prev) * math.exp(-t * 80))
        prev = n
    return out


def make_snare():
    out, prev = [], 0.0
    for i in range(int(0.22 * SR)):
        t = i / SR
        n = random.random() * 2 - 1
        out.append(((n - prev) * 0.6 + 0.25 * math.sin(2 * math.pi * 190 * t)) * math.exp(-t * 24))
        prev = n
    return out


def make_crash():
    out, prev = [], 0.0
    for i in range(int(1.6 * SR)):
        t = i / SR
        n = random.random() * 2 - 1
        out.append((n - prev) * math.exp(-t * 3.2))
        prev = n
    return out


TAIKO_BIG = make_taiko_big()
TAIKO_MID = make_taiko_mid()
RIM = make_rim()
SNARE = make_snare()
CRASH = make_crash()


def biquad_bp(x_list, f0, Q):
    """RBJ 带通（0 dB 峰值增益）：模拟大提琴琴身的共振峰。"""
    w0 = 2 * math.pi * f0 / SR
    alpha = math.sin(w0) / (2 * Q)
    cosw = math.cos(w0)
    b0, b2 = alpha, -alpha
    a0, a1, a2 = 1 + alpha, -2 * cosw, 1 - alpha
    x1 = x2 = y1 = y2 = 0.0
    out = []
    for x in x_list:
        y = (b0 * x + b2 * x2 - a1 * y1 - a2 * y2) / a0
        x2, x1 = x1, x
        y2, y1 = y1, y
        out.append(y)
    return out


def cello(freq, dur, amp):
    """弓弦音（大提琴）：锯齿波源 → 两个琴身共振峰 → 弓毛摩擦噪声；慢起音、延迟颤音、慢松弦。"""
    n = int(dur * SR)
    src, ph = [], 0.0
    for i in range(n):
        t = i / SR
        vib = 1 + 0.006 * math.sin(2 * math.pi * 5.4 * t) * min(1.0, max(0.0, (t - 0.6) / 0.8))
        ph += freq * vib / SR
        ph -= math.floor(ph)
        src.append(CELLO_SAW[int(ph * TBL_N) % TBL_N])
    f1 = biquad_bp(src, 420.0, 2.2)
    f2 = biquad_bp(src, 1100.0, 3.0)
    out = []
    attack, release = 0.4, 0.6
    for i in range(n):
        t = i / SR
        e = min(1.0, t / attack)
        rem = dur - t
        if rem < release:
            e *= max(0.0, rem / release)
        bow = (random.random() * 2 - 1) * math.exp(-t * 30) * 0.12
        out.append(3.0 * amp * e * (0.9 * f1[i] + 0.5 * f2[i] + bow))
    return out


def horn(freq, dur, amp, vib=0.01):
    out, ph = [], 0.0
    attack, release = 0.12, 0.3
    for i in range(int(dur * SR)):
        t = i / SR
        v = 1 + vib * math.sin(2 * math.pi * 5.0 * t) * min(1.0, t / 0.6)
        ph += freq * v / SR
        ph -= math.floor(ph)
        e = min(1.0, t / attack)
        rem = dur - t
        if rem < release:
            e *= max(0.0, rem / release)
        out.append(amp * e * HORN[int(ph * TBL_N) % TBL_N])
    return out


# 原创前奏主题：E 为主音，降六度与上行四度（非任何参考曲的旋律）
PRELUDE_MOTIF = [(0, 164.81, 2.0), (2, 220.0, 1.0), (3, 246.94, 1.0), (4, 293.66, 3.0)]
# 破阵号角：短促三下点缀
STABS = [(0, 329.63, 0.5), (1, 329.63, 0.5), (2, 440.0, 1.5)]


def drone_bed(freqs, amp, start, end):
    """低沉长音底：慢速淡入，结尾淡出。"""
    s0, s1 = int(start * SR), int(end * SR)
    phs = [0.0] * len(freqs)
    total = s1 - s0
    for k in range(total):
        t = k / SR
        e = min(1.0, t / 3.0) * min(1.0, (total / SR - t) / 2.5)
        acc = 0.0
        for j, f in enumerate(freqs):
            phs[j] += f / SR
            phs[j] -= math.floor(phs[j])
            acc += DRONE[int(phs[j] * TBL_N) % TBL_N]
        i = s0 + k
        if i < N:
            buf[i] += amp * e * acc / len(freqs)


# —— 段落 ——
# 前奏 0–6 小节：低沉长音 + 慢速渐起的鼓滚 + 原创主题
drone_bed([41.2, 61.7], 0.12, 0.0, 6 * BAR)
for i in range(16):   # 慢速鼓滚：间隔逐渐缩短、力度渐强
    t = (i / 16.0) ** 1.7 * 5.0 * BAR
    add(t, RIM, 0.25 + 0.5 * i / 16)
add(0.0, TAIKO_BIG, 0.9)
for beat, f, d in PRELUDE_MOTIF:
    add(t_at(2) + beat * BEAT, cello(f, d * BEAT, 0.34), 1.0)

# 鼓起 6–8 小节：小鼓滚 + 大鼓四拍
for b in range(6, 8):
    for beat in range(4):
        add(t_at(b, beat * 4), TAIKO_MID, 0.55)
    for k in range(16):
        add(t_at(b, k), SNARE, 0.12 + 0.2 * (k / 16))

# 前压 8–18 小节：鼓为主（十六分音型 + 每两秒半一次大鼓压上），号角只在每 4 小节开头短促一下
PATTERN_BIG = [1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0]
PATTERN_MID = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
for b in range(8, 18):
    level = 0.6 + 0.04 * (b - 8)
    for k in range(16):
        if PATTERN_BIG[k]:
            accent = 1.0 if k % 4 == 0 else 0.75
            add(t_at(b, k), TAIKO_BIG, level * accent)
        if k % 4 == 2:
            add(t_at(b, k), TAIKO_MID, level * 0.55)
        if k % 2 == 1:
            add(t_at(b, k), RIM, 0.14)
        if k in (4, 12):
            add(t_at(b, k), SNARE, 0.4)
    if (b - 8) % 2 == 0:
        add(t_at(b, 0), CRASH, 0.2)
    if (b - 8) % 4 == 0:
        add(t_at(b, 0), cello(146.83, 2.0 * BEAT, 0.2), 1.0)
    # 大提琴律动线：每小节两个低音，与鼓同步，给战场底下一层沧桑的弦
    add(t_at(b, 0), cello(73.42 if (b % 2) else 97.99, 1.4 * BEAT, 0.14), 1.0)
    add(t_at(b, 8), cello(110.0, 1.2 * BEAT, 0.12), 1.0)

# 破阵 18–22 小节：十六分鼓滚加重，破阵号角三下
for b in range(18, 22):
    add(t_at(b, 0), CRASH, 0.5)
    for k in range(16):
        add(t_at(b, k), TAIKO_BIG, (0.8 if k % 4 == 0 else 0.55) * (1.0 + 0.05 * (b - 18)))
        add(t_at(b, k), TAIKO_MID, 0.35)
        if k in (4, 12):
            add(t_at(b, k), SNARE, 0.55)
for beat, f, d in STABS:
    add(t_at(18) + beat * BEAT, cello(f / 2, d * BEAT, 0.36), 1.0)

# 余响 22–26 小节：鼓渐稀，心跳式大鼓收尾
for b in range(22, 26):
    level = 0.55 * (1 - (b - 22) / 4.0)
    add(t_at(b, 0), TAIKO_BIG, level)
    if b < 25:
        add(t_at(b, 8), TAIKO_MID, level * 0.6)

peak = max(abs(x) for x in buf) or 1.0
scale = 0.85 / peak
out_path = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'audio', 'dragon-banner-bgm-v2.wav'))
os.makedirs(os.path.dirname(out_path), exist_ok=True)
pcm = array.array('h', (max(-32767, min(32767, int(x * scale * 32767))) for x in buf))
with wave.open(out_path, 'wb') as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print('wrote', out_path, 'seconds=%.1f' % (N / SR), 'peak_before_norm=%.3f' % peak)
