#!/usr/bin/env python3
"""尧山龙纛前压 BGM：程序合成（无外部素材），输出 assets/audio/dragon-banner-bgm.wav。
乐段（小节）：A 鼓起 0–4 · B 前压 4–12 · C 破阵 12–16 · D 余响 16–20。
鼓点随段落加密，号角用 D 宫五声主题；前压段每两小节一次「压上」重音，对应游戏里的节拍式前推。
"""
import array
import math
import os
import random
import wave

SR = 44100
BPM = 84
BEAT = 60.0 / BPM
BAR = 4 * BEAT
TOTAL_BARS = 20
TAIL = 1.5
N = int((TOTAL_BARS * BAR + TAIL) * SR)
TBL_N = 4096
random.seed(7)


def make_table(harmonics, decay):
    t = [0.0] * TBL_N
    for h in range(1, harmonics + 1):
        a = 1.0 / (h ** decay)
        for i in range(TBL_N):
            t[i] += a * math.sin(2 * math.pi * h * i / TBL_N)
    m = max(abs(x) for x in t)
    return [x / m for x in t]


HORN = make_table(9, 1.1)
PAD = make_table(3, 1.6)
buf = array.array('d', [0.0]) * N


def add(start_s, samples):
    i0 = int(start_s * SR)
    for k, v in enumerate(samples):
        i = i0 + k
        if i >= N:
            break
        buf[i] += v


def taiko(dur=0.55, amp=0.9, f0=110.0, f1=42.0):
    out, ph = [], 0.0
    for i in range(int(dur * SR)):
        t = i / SR
        f = f1 + (f0 - f1) * math.exp(-t * 40)
        ph += f / SR
        s = math.sin(2 * math.pi * ph)
        nz = (random.random() * 2 - 1) * math.exp(-t * 90) * 0.35
        out.append(amp * math.exp(-t * 5.5) * (s + nz))
    return out


def snare(dur=0.2, amp=0.35):
    out, prev = [], 0.0
    for i in range(int(dur * SR)):
        t = i / SR
        n = random.random() * 2 - 1
        hp = n - prev
        prev = n
        out.append(amp * (hp * 0.6 + 0.25 * math.sin(2 * math.pi * 185 * t)) * math.exp(-t * 26))
    return out


def crash(dur=1.1, amp=0.16):
    out, prev = [], 0.0
    for i in range(int(dur * SR)):
        t = i / SR
        n = random.random() * 2 - 1
        out.append(amp * (n - prev) * math.exp(-t * 4.2))
        prev = n
    return out


def horn(freq, dur, amp=0.3, start_frac=0.0):
    out, ph = [], 0.0
    attack, release = 0.09, 0.24
    for i in range(int(dur * SR)):
        t = i / SR
        vib = 1 + 0.012 * math.sin(2 * math.pi * 5.2 * t) * min(1.0, t / 0.5)
        ph += freq * vib / SR
        ph -= math.floor(ph)
        e = min(1.0, t / attack)
        rem = dur - t
        if rem < release:
            e *= max(0.0, rem / release)
        out.append(amp * e * HORN[int(ph * TBL_N) % TBL_N])
    return out


def pad_full(freqs, amp):
    out = [0.0] * N
    phs = [0.0] * len(freqs)
    for i in range(N):
        t = i / SR
        e = min(1.0, t / 2.0) * min(1.0, max(0.0, (N / SR - t) / 3.0))
        s = 0.0
        for j, f in enumerate(freqs):
            phs[j] += f / SR
            phs[j] -= math.floor(phs[j])
            s += PAD[int(phs[j] * TBL_N) % TBL_N]
        out[i] = amp * e * s / len(freqs)
    return out


def bar_t(bar, beat=0.0):
    return (bar + beat / 4.0) * BAR


def play_phrase(bar, notes, amp=0.3):
    for beat, f, d in notes:
        add(bar_t(bar, beat), horn(f, d * BEAT, amp))


# D 宫五声：D F G A C，主题两种 + 破阵号角 + 余响
PHRASE_A = [(0, 293.66, 1), (1, 349.23, 1), (2, 392.0, 1), (3, 440.0, 1), (4, 440.0, 2), (6, 392.0, 1), (7, 349.23, 1)]
PHRASE_B = [(0, 523.25, 2), (2, 440.0, 1), (3, 392.0, 1), (4, 349.23, 2), (6, 293.66, 2)]
PHRASE_C = [(0, 587.33, 1.5), (1.5, 523.25, 0.5), (2, 440.0, 1), (3, 523.25, 1), (4, 587.33, 2), (6, 523.25, 1), (7, 440.0, 1)]
PHRASE_D = [(0, 293.66, 4), (4, 220.0, 4)]

# 段 A：鼓起（低鼓心跳 + 低音长号）
for b in range(0, 4):
    for beat in (0, 2):
        add(bar_t(b, beat), taiko(amp=0.42))
play_phrase(2, [(0, 146.83, 4), (4, 146.83, 4)], amp=0.2)
play_phrase(3, [(0, 174.61, 4), (4, 146.83, 4)], amp=0.22)

# 段 B：前压（鼓加密、重音每两小节一次「压上」，号角主题交替）
for b in range(4, 12):
    amp_b = 0.55 + 0.05 * (b - 4)
    for beat in range(4):
        add(bar_t(b, beat), taiko(amp=amp_b if beat in (0, 2) else amp_b * 0.7))
        if beat in (1, 3):
            add(bar_t(b, beat), snare(amp=0.3))
    if (b - 4) % 2 == 0:
        add(bar_t(b, 0), crash(amp=0.12))
    play_phrase(b, PHRASE_A if ((b - 4) // 2) % 2 == 0 else PHRASE_B, amp=0.3 + 0.02 * (b - 4))

# 段 C：破阵（八分音鼓、军鼓、号角高八度主题）
for b in range(12, 16):
    add(bar_t(b, 0), crash(amp=0.4))
    for k in range(8):
        accent = 1.0 if k % 2 == 0 else 0.7
        add(bar_t(b, k * 0.5), taiko(amp=0.75 * accent))
    for beat in (1, 3):
        add(bar_t(b, beat), snare(amp=0.45))
    play_phrase(b, PHRASE_C, amp=0.36)

# 段 D：余响（鼓渐稀，号角长音落到 D3）
for b in range(16, 20):
    fade = 0.6 * (1 - (b - 16) / 4.0)
    add(bar_t(b, 0), taiko(amp=fade))
play_phrase(16, PHRASE_D, amp=0.26)

# 长垫音：D2 + A2 全程淡入淡出
pad = pad_full([73.42, 110.0], 0.1)
for i in range(N):
    buf[i] += pad[i]

peak = max(abs(x) for x in buf) or 1.0
scale = 0.85 / peak
out_path = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'audio', 'dragon-banner-bgm.wav')
out_path = os.path.normpath(out_path)
os.makedirs(os.path.dirname(out_path), exist_ok=True)
pcm = array.array('h', (max(-32767, min(32767, int(x * scale * 32767))) for x in buf))
with wave.open(out_path, 'wb') as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print('wrote', out_path, 'seconds=%.1f' % (N / SR), 'peak_before_norm=%.3f' % peak)
