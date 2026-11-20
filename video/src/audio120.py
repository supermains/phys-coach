# 120 秒配乐：全部合成，无版权素材。输出 video/build/audio120.wav
import numpy as np, wave, math

SR = 48000
DUR = 120.0
N = int(SR * DUR)
t = np.arange(N) / SR
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(7)

def add(sig, start, gain=1.0, pan=0.0):
    i = int(start * SR)
    if i >= N or i < 0: return
    n = min(len(sig), N - i)
    L[i:i+n] += sig[:n] * gain * math.sqrt((1 - pan) / 2)
    R[i:i+n] += sig[:n] * gain * math.sqrt((1 + pan) / 2)

def piano(freq, dur, amp=1.0):
    n = int(dur * SR); tt = np.arange(n) / SR
    sig = np.zeros(n)
    for k, a in [(1, 1.0), (2, 0.3), (3, 0.13), (4, 0.05)]:
        sig += a * np.sin(2*np.pi*freq*k*tt) * np.exp(-tt*(1.8 + 0.5*k))
    e = np.minimum(1, tt/0.005) * np.exp(-tt*1.6)
    return sig * e * amp

def pad(freqs, dur, amp=1.0, attack=0.5, rel=0.5):
    n = int(dur * SR); tt = np.arange(n)/SR
    e = np.minimum(1, tt/attack) * np.minimum(1, (dur-tt)/rel)
    sig = np.zeros(n)
    for f in freqs:
        for d in (-0.12, 0, 0.12):
            sig += np.sin(2*np.pi*(f+d)*tt) * (0.33/len(freqs))
    return sig * e * amp

def thump(freq=50, dur=1.2, amp=1.0):
    n = int(dur*SR); tt = np.arange(n)/SR
    f = freq*(1 + 1.1*np.exp(-tt*22))
    ph = 2*np.pi*np.cumsum(f)/SR
    return np.sin(ph) * np.exp(-tt*4.6) * amp

def tick(amp=0.12, dur=0.05):
    n = int(dur*SR); tt = np.arange(n)/SR
    nz = np.diff(rng.standard_normal(n), prepend=0)
    return nz * np.exp(-tt*95) * amp

def bell(freq=659.25, dur=3.0, amp=0.2):
    n = int(dur*SR); tt = np.arange(n)/SR
    sig = np.sin(2*np.pi*freq*tt) + 0.35*np.sin(2*np.pi*freq*1.5*tt) + 0.18*np.sin(2*np.pi*freq*2.02*tt)
    return sig * np.exp(-tt*1.5) * amp

def riser(dur, amp=0.4):
    n = int(dur*SR); tt = np.arange(n)/SR
    nz = rng.standard_normal(n)
    # 用两个不同宽度的滑动平均模拟低通，随进度从暗到亮
    dark = np.convolve(nz, np.ones(400)/400, mode='same')
    bright = nz - np.convolve(nz, np.ones(80)/80, mode='same')
    prog = (tt/dur)**1.6
    sig = dark*(1-prog) + bright*prog
    return sig * (tt/dur)**2 * amp

# 1) 长音铺底
drone = (np.sin(2*np.pi*55*t)*0.55 + np.sin(2*np.pi*82.41*t)*0.3 + np.sin(2*np.pi*110*t)*0.12)
env = np.minimum(1, t/6) * np.minimum(1, (DUR-t)/4) * (0.5 + 0.5*np.exp(-((t-88)**2)/900))
add(drone*env*0.15, 0)
add(drone*env*0.11, 0, pan=0.55)

# 2) B1 开场
add(piano(220.0, 3.0, 0.28), 1.2, pan=-0.2)
add(piano(261.63, 2.6, 0.2), 6.6, pan=0.15)
add(thump(46, 1.6, 0.35), 12.2)

# 3) B2 第一年：节拍器 + Am 垫
add(pad([220.0, 329.63, 440.0], 18.0, 0.10, attack=1.2), 12.4)
for k, ct in enumerate(np.arange(13.0, 31.0, 0.95)):
    add(tick(0.09), ct, pan=(-0.25 if k % 2 else 0.25))
add(piano(196.0, 3.2, 0.18), 18.8, pan=-0.1)
add(thump(44, 1.8, 0.32), 31.8)

# 4) B3 第二年：更低的垫 + 稀疏低音
add(pad([174.61, 261.63, 349.23], 14.0, 0.13, attack=1.0), 32.0)
for ct in [33.0, 36.4, 39.8, 43.2]:
    add(thump(52, 0.7, 0.18), ct)
for k, ct in enumerate(np.arange(32.5, 45.5, 1.35)):
    add(tick(0.07), ct, pan=(0.3 if k % 2 else -0.3))

# 5) B3r 退役：抽空
add(piano(146.83, 4.0, 0.22), 46.4, pan=0.1)
add(pad([110.0, 164.81], 5.0, 0.06, attack=1.4), 46.4)

# 6) B4 第三年：张力上升
add(pad([196.0, 293.66, 392.0], 20.0, 0.12, attack=0.8), 52.5)
for ct in [54.0, 58.0, 62.0, 66.0]:
    add(thump(50, 0.8, 0.22), ct)
add(riser(9.0, 0.22), 64.5)
for k, ct in enumerate(np.arange(52.8, 73.0, 1.1)):
    add(tick(0.08), ct, pan=(-0.3 if k % 2 else 0.3))

# 7) B5 决赛：打开
add(thump(42, 2.2, 0.5), 73.9)
add(pad([220.0, 277.18, 329.63, 440.0], 16.0, 0.22, attack=0.25), 74.0)
add(pad([440.0, 554.37], 10.0, 0.10, attack=1.2), 76.0)
add(bell(1108.73, 2.2, 0.10), 83.2)
add(bell(880.0, 3.0, 0.08), 83.9)

# 8) B5r 差 14 名：收
add(pad([130.81, 196.0], 6.0, 0.08, attack=0.9), 90.9)
add(piano(196.0, 3.4, 0.16), 91.2, pan=0.2)

# 9) B6 三年后：暖起来
add(pad([130.81, 196.0, 261.63, 392.0], 16.0, 0.18, attack=1.6), 96.4)
for ct, f in [(97.6, 523.25), (99.4, 659.25), (101.2, 783.99), (103.0, 523.25)]:
    add(piano(f, 2.6, 0.16), ct, pan=0.15 if ct % 2 else -0.15)
add(bell(783.99, 2.6, 0.07), 106.0)

# 10) B7 落版
add(thump(43, 2.4, 0.42), 112.0)
add(pad([130.81, 164.81, 196.0, 261.63, 329.63], 7.6, 0.2, attack=0.15, rel=1.2), 112.0)
add(bell(659.25, 4.0, 0.18), 112.2, pan=0.1)

# 室内底噪 + 母线
room = rng.standard_normal(N) * 0.0014
L += room; R += room * 0.93
master = np.minimum(1, t/0.8) * np.minimum(1, (DUR - t)/1.2)
L *= master; R *= master
peak = max(np.abs(L).max(), np.abs(R).max())
L *= 0.89/peak; R *= 0.89/peak

pcm = (np.clip(np.stack([L, R], 1), -1, 1) * 32767).astype('<i2')
with wave.open('video/build/audio120.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print('audio120 ok', DUR, 's')
