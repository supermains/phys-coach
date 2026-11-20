# 15 秒配乐/音效：全部合成，无版权素材。
# 输出 video/build/audio.wav（48kHz 立体声）
import numpy as np, wave, struct, math

SR = 48000
DUR = 15.0
N = int(SR * DUR)
t = np.arange(N) / SR
L = np.zeros(N)
R = np.zeros(N)


def add(sig, start, gain=1.0, pan=0.0):
    i = int(start * SR)
    if i >= N:
        return
    n = min(len(sig), N - i)
    lg = gain * math.sqrt((1 - pan) / 2)
    rg = gain * math.sqrt((1 + pan) / 2)
    L[i:i + n] += sig[:n] * lg
    R[i:i + n] += sig[:n] * rg


def env_ad(n, attack, decay, curve=3.0):
    a = max(1, int(attack * SR))
    e = np.ones(n)
    e[:a] = np.linspace(0, 1, a) ** 0.6
    rest = n - a
    if rest > 0:
        e[a:] = np.exp(-np.linspace(0, curve, rest))
    return e


def piano(freq, dur, amp=1.0, bright=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    sig = np.zeros(n)
    for k, a in [(1, 1.0), (2, 0.32 * bright), (3, 0.14 * bright), (4, 0.06 * bright)]:
        sig += a * np.sin(2 * np.pi * freq * k * tt) * np.exp(-tt * (1.9 + 0.55 * k))
    return sig * env_ad(n, 0.004, dur, 2.2) * amp


def pad(freqs, dur, amp=1.0, attack=0.6):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    e = np.minimum(1, tt / attack) * np.exp(-np.maximum(0, tt - dur * 0.55) * 1.6)
    sig = np.zeros(n)
    for f in freqs:
        for det in (-0.15, 0.0, 0.15):
            sig += np.sin(2 * np.pi * (f + det) * tt) * (0.33 / len(freqs))
    return sig * e * amp


def thump(freq=52, dur=0.9, amp=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    f = freq * (1 + 0.9 * np.exp(-tt * 24))
    phase = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(phase) * np.exp(-tt * 5.2) * amp


def tick(amp=0.2, dur=0.05):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    noise = np.random.default_rng(7).standard_normal(n)
    noise = np.diff(noise, prepend=0)          # 粗糙高通
    return noise * np.exp(-tt * 90) * amp


def bell(freq=660.0, dur=3.2, amp=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    sig = (np.sin(2 * np.pi * freq * tt) * 1.0 +
           np.sin(2 * np.pi * freq * 1.5 * tt) * 0.35 +
           np.sin(2 * np.pi * freq * 2.02 * tt) * 0.18)
    return sig * np.exp(-tt * 1.6) * amp


def noise_riser(dur, amp=0.5):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    nz = np.random.default_rng(3).standard_normal(n)
    # 一阶低通，截止频率从 180Hz 抬到 5kHz
    y = np.zeros(n)
    prev = 0.0
    for i in range(n):
        c = 180 + (5000 - 180) * (i / n) ** 2
        a = 1 - math.exp(-2 * math.pi * c / SR)
        prev = prev + a * (nz[i] - prev)
        y[i] = prev
    return y * (tt / dur) ** 2 * amp

# —— 铺底：极低音 drone ——
n_all = N
drone = (np.sin(2 * np.pi * 55 * t) * 0.5 + np.sin(2 * np.pi * 82.41 * t) * 0.28)
drone_env = np.minimum(1, t / 2.0) * (0.55 + 0.45 * np.exp(-((t - 7) ** 2) / 30))
add(drone * drone_env * 0.16, 0.0)
add(drone * drone_env * 0.13, 0.0, pan=0.6)

# —— B1：96 / 95，钢琴两音 ——
add(piano(220.0, 2.6, 0.30), 0.10, pan=-0.15)
add(piano(261.63, 2.4, 0.24), 1.05, pan=0.10)

# —— B2：退役，低频砸下 + 静音感 ——
add(thump(49, 1.6, 0.55), 2.55)
add(piano(164.81, 2.2, 0.16), 2.60, pan=0.2)

# —— B3：名单，节拍器 + 轻垫 ——
add(pad([220.0, 329.63, 440.0], 3.4, 0.10), 4.55)
for k, ct in enumerate([4.60, 5.25, 5.90, 6.55, 7.20]):
    add(tick(0.10), ct, pan=(-0.25 if k % 2 else 0.25))

# —— B4：体力卡，稳定心跳感 ——
add(pad([196.0, 293.66, 392.0], 3.2, 0.12), 7.50)
for ct in [7.60, 8.40, 9.20, 10.00]:
    add(thump(62, 0.5, 0.22), ct)

# —— B5：压力，渐强 + 双心跳 ——
add(noise_riser(2.3, 0.28), 10.50)
add(thump(58, 0.6, 0.35), 11.25)
add(thump(58, 0.6, 0.28), 11.75)

# —— B6：落版，和弦 + 铃 ——
add(thump(45, 1.8, 0.5), 12.95)
add(pad([220.0, 261.63, 329.63, 493.88], 2.1, 0.26, attack=0.08), 12.95)
add(bell(659.25, 2.4, 0.16), 13.05, pan=0.15)

# 室内底噪
rng = np.random.default_rng(11)
room = rng.standard_normal(N) * 0.0016
L += room
R += room * 0.92

# 淡入淡出 + 归一
master = np.minimum(1, t / 0.15) * np.minimum(1, (DUR - t) / 0.5)
L *= master
R *= master
peak = max(np.abs(L).max(), np.abs(R).max())
g = 0.89 / peak
L *= g
R *= g

stereo = np.stack([L, R], axis=1)
pcm = (np.clip(stereo, -1, 1) * 32767).astype('<i2')

with wave.open('video/build/audio.wav', 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print('audio ok', DUR, 's', pcm.shape)
