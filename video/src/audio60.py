# 60 秒配乐：与 120 秒同源，压缩成 60 秒并把整体音量抬上去。输出 video/build/audio60.wav
import numpy as np, wave, math

SR = 48000
DUR = 60.0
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
    for k, a in [(1, 1.0), (2, 0.32), (3, 0.14), (4, 0.06)]:
        sig += a * np.sin(2*np.pi*freq*k*tt) * np.exp(-tt*(1.8 + 0.5*k))
    return sig * np.minimum(1, tt/0.005) * np.exp(-tt*1.5) * amp

def pad(freqs, dur, amp=1.0, attack=0.5, rel=0.5):
    n = int(dur * SR); tt = np.arange(n)/SR
    e = np.minimum(1, tt/attack) * np.minimum(1, (dur-tt)/rel)
    sig = np.zeros(n)
    for f in freqs:
        for d in (-0.12, 0, 0.12):
            sig += np.sin(2*np.pi*(f+d)*tt) * (0.33/len(freqs))
    return sig * e * amp

def thump(freq=50, dur=1.0, amp=1.0):
    n = int(dur*SR); tt = np.arange(n)/SR
    f = freq*(1 + 1.1*np.exp(-tt*22))
    return np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-tt*4.8) * amp

def tick(amp=0.14, dur=0.05):
    n = int(dur*SR); tt = np.arange(n)/SR
    nz = np.diff(rng.standard_normal(n), prepend=0)
    return nz * np.exp(-tt*95) * amp

def bell(freq=659.25, dur=2.6, amp=0.2):
    n = int(dur*SR); tt = np.arange(n)/SR
    sig = np.sin(2*np.pi*freq*tt) + 0.35*np.sin(2*np.pi*freq*1.5*tt) + 0.18*np.sin(2*np.pi*freq*2.02*tt)
    return sig * np.exp(-tt*1.6) * amp

def riser(dur, amp=0.4):
    n = int(dur*SR); tt = np.arange(n)/SR
    nz = rng.standard_normal(n)
    dark = np.convolve(nz, np.ones(400)/400, mode='same')
    bright = nz - np.convolve(nz, np.ones(80)/80, mode='same')
    prog = (tt/dur)**1.6
    return (dark*(1-prog) + bright*prog) * (tt/dur)**2 * amp

# 铺底
drone = (np.sin(2*np.pi*55*t)*0.55 + np.sin(2*np.pi*82.41*t)*0.3 + np.sin(2*np.pi*110*t)*0.12)
env = np.minimum(1, t/3) * np.minimum(1, (DUR-t)/3)
add(drone*env*0.20, 0)
add(drone*env*0.15, 0, pan=0.55)

# 1 体力（0–6.5）
add(piano(220.0, 2.6, 0.34), 0.5, pan=-0.2)
add(piano(261.63, 2.4, 0.26), 3.4, pan=0.15)

# 2 行动（6.5–14）
add(thump(46, 1.4, 0.42), 6.6)
add(pad([220.0, 329.63, 440.0], 7.6, 0.14, attack=0.7), 6.7)
for k, ct in enumerate(np.arange(7.0, 13.8, 0.85)):
    add(tick(0.12), ct, pan=(-0.3 if k % 2 else 0.3))
add(piano(196.0, 2.6, 0.24), 9.8, pan=-0.1)

# 3 压力（14–21）
add(pad([174.61, 261.63, 349.23], 7.2, 0.17, attack=0.6), 14.0)
for ct in [14.2, 16.6, 19.0]:
    add(thump(52, 0.7, 0.26), ct)
add(piano(146.83, 3.2, 0.26), 17.4, pan=0.2)

# 4 赛事规则（21–29）
add(pad([196.0, 293.66, 392.0], 8.4, 0.17, attack=0.6), 21.0)
add(riser(3.6, 0.26), 25.0)
for ct in [21.4, 24.0, 26.6]:
    add(thump(50, 0.8, 0.26), ct)

# 5 第二年（29–37）
add(pad([174.61, 220.0, 329.63], 8.4, 0.19, attack=0.5), 29.0)
for k, ct in enumerate(np.arange(29.4, 36.6, 1.0)):
    add(tick(0.10), ct, pan=(0.3 if k % 2 else -0.3))
add(thump(44, 1.4, 0.34), 33.0)

# 6 第三年（37–45.2）
add(pad([196.0, 246.94, 392.0], 9.0, 0.20, attack=0.5), 37.0)
add(riser(6.4, 0.30), 38.6)
for ct in [37.4, 40.4, 43.4]:
    add(thump(48, 0.9, 0.30), ct)
add(piano(164.81, 3.0, 0.28), 41.2, pan=-0.2)

# 7 决赛（45.4–52.4）
add(thump(42, 2.0, 0.58), 45.4)
add(pad([220.0, 277.18, 329.63, 440.0], 7.0, 0.28, attack=0.2), 45.5)
add(bell(1108.73, 2.0, 0.14), 48.4)
add(bell(880.0, 2.6, 0.10), 49.0)

# 8 名声（52.6–56.4）
add(pad([130.81, 196.0, 261.63, 392.0], 4.4, 0.24, attack=0.5), 52.6)
for ct, f in [(52.8, 523.25), (54.0, 659.25), (55.2, 783.99)]:
    add(piano(f, 2.0, 0.20), ct, pan=0.1)

# 9 落版（56.6–60）
add(thump(43, 1.8, 0.5), 56.7)
add(pad([130.81, 164.81, 196.0, 261.63, 329.63], 3.4, 0.26, attack=0.12, rel=0.8), 56.7)
add(bell(659.25, 2.8, 0.20), 56.9, pan=0.1)

room = rng.standard_normal(N) * 0.0016
L += room; R += room * 0.93
master = np.minimum(1, t/0.4) * np.minimum(1, (DUR - t)/0.8)
L *= master; R *= master

# 比 120 秒版更响：软限幅 + 归一到 -0.6 dBFS
mix = np.stack([L, R], 1)
mix = np.tanh(mix * 1.25) / np.tanh(1.25)
peak = np.abs(mix).max()
mix *= 0.75 / peak

pcm = (np.clip(mix, -1, 1) * 32767).astype('<i2')
with wave.open('video/build/audio60.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print('audio60 ok', DUR, 's')
