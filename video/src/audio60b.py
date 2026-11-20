# 60 秒「玩法讲解」版配乐：120 BPM 节奏，每 4 秒一个镜头，落在小节线上。
import numpy as np, wave, math

SR = 48000
DUR = 60.0
N = int(SR * DUR)
t = np.arange(N) / SR
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(11)

def add(sig, start, gain=1.0, pan=0.0):
    i = int(start * SR)
    if i >= N or i < 0: return
    n = min(len(sig), N - i)
    L[i:i+n] += sig[:n] * gain * math.sqrt((1 - pan) / 2)
    R[i:i+n] += sig[:n] * gain * math.sqrt((1 + pan) / 2)

def kick(dur=0.35, amp=1.0):
    n = int(dur*SR); tt = np.arange(n)/SR
    f = 120*np.exp(-tt*30) + 45
    return np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-tt*9) * amp

def hat(dur=0.06, amp=1.0):
    n = int(dur*SR); tt = np.arange(n)/SR
    nz = np.diff(rng.standard_normal(n), prepend=0)
    return nz * np.exp(-tt*70) * amp

def bass(freq, dur, amp=1.0):
    n = int(dur*SR); tt = np.arange(n)/SR
    env = np.minimum(1, tt/0.01) * np.exp(-tt*1.2)
    return (np.sin(2*np.pi*freq*tt) + 0.3*np.sin(4*np.pi*freq*tt)) * env * amp

def pad(freqs, dur, amp=1.0, attack=0.35, rel=0.4):
    n = int(dur*SR); tt = np.arange(n)/SR
    e = np.minimum(1, tt/attack) * np.minimum(1, (dur-tt)/rel)
    sig = np.zeros(n)
    for f in freqs:
        for d in (-0.1, 0, 0.1):
            sig += np.sin(2*np.pi*(f+d)*tt) * (0.33/len(freqs))
    return sig * e * amp

def piano(freq, dur, amp=1.0):
    n = int(dur*SR); tt = np.arange(n)/SR
    sig = np.zeros(n)
    for k, a in [(1, 1.0), (2, 0.3), (3, 0.14)]:
        sig += a*np.sin(2*np.pi*freq*k*tt)*np.exp(-tt*(2.0+0.6*k))
    return sig * np.minimum(1, tt/0.004) * np.exp(-tt*1.4) * amp

def riser(dur, amp=0.35):
    n = int(dur*SR); tt = np.arange(n)/SR
    nz = rng.standard_normal(n)
    dark = np.convolve(nz, np.ones(300)/300, mode='same')
    bright = nz - np.convolve(nz, np.ones(70)/70, mode='same')
    p = (tt/dur)**1.7
    return (dark*(1-p) + bright*p) * p * amp

# 和弦进行（每 8 秒换一次）
CHORDS = [
    (0,  [55.00, 130.81, 164.81, 220.00]),   # Am
    (8,  [43.65, 174.61, 220.00, 261.63]),   # F
    (16, [65.41, 130.81, 196.00, 261.63]),   # C
    (24, [49.00, 146.83, 196.00, 246.94]),   # G
    (32, [55.00, 164.81, 220.00, 329.63]),   # Am
    (40, [43.65, 174.61, 261.63, 349.23]),   # F
    (48, [49.00, 146.83, 220.00, 293.66]),   # G
    (56, [55.00, 164.81, 220.00, 329.63]),   # Am
]
for start, freqs in CHORDS:
    add(pad(freqs, 8.2, 0.14, attack=0.5), start)
    add(bass(freqs[0], 7.6, 0.30), start)
    add(bass(freqs[1] / 2, 7.6, 0.10), start, pan=-0.2)

# 鼓组：120 BPM
for i in range(int(DUR / 0.5)):
    bt = i * 0.5
    if i % 4 == 0:
        add(kick(0.35, 0.55), bt)
    else:
        add(kick(0.18, 0.22), bt)
    add(hat(0.05, 0.05), bt + 0.25, pan=0.35)
    if i % 2 == 0:
        add(hat(0.04, 0.03), bt + 0.12, pan=-0.3)

# 旋律：每 4 秒一个短句，落在镜头切点上
mel = [
    (0.0, 440.0), (0.9, 523.25), (4.0, 392.0), (5.2, 440.0),
    (8.0, 523.25), (8.9, 440.0), (12.0, 349.23), (13.0, 392.0),
    (16.0, 440.0), (17.0, 523.25), (20.0, 392.0), (21.0, 329.63),
    (24.0, 440.0), (25.2, 493.88), (28.0, 523.25), (29.0, 587.33),
    (32.0, 523.25), (33.0, 440.0), (36.0, 392.0), (37.0, 440.0),
    (40.0, 493.88), (41.0, 523.25), (44.0, 587.33), (45.0, 659.25),
    (48.0, 440.0), (49.0, 392.0), (52.0, 349.23), (53.0, 392.0),
    (55.0, 523.25), (56.0, 587.33), (57.0, 659.25),
]
for at, f in mel:
    add(piano(f, 1.8, 0.20), at, pan=0.12 if int(at) % 2 else -0.12)

# 镜头切点上的轻击
for cut in range(0, 60, 4):
    if cut == 0: continue
    add(kick(0.25, 0.35), cut)

# 冲刺 + 落版
add(riser(6.0, 0.30), 52.0)
add(kick(0.5, 0.6), 58.0)
add(pad([55.0, 220.0, 261.63, 329.63, 440.0], 2.4, 0.26, attack=0.05, rel=0.6), 58.0)
add(piano(880.0, 2.0, 0.16), 58.1)

room = rng.standard_normal(N) * 0.0012
L += room; R += room * 0.93
master = np.minimum(1, t/0.3) * np.minimum(1, (DUR - t)/0.6)
L *= master; R *= master
mix = np.stack([L, R], 1)
mix = np.tanh(mix * 3.4) / np.tanh(3.4)
mix *= 0.56 / np.abs(mix).max()
pcm = (np.clip(mix, -1, 1) * 32767).astype('<i2')
with wave.open('video/build/audio60b.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print('audio60b ok')
