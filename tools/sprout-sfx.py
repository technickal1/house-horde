# Sprout Swap sound effects, made from scratch here (no samples), so they're ours to use anywhere.
# python3 tools/sprout-sfx.py  -> sprout-swap/sfx/*.wav (22.05 kHz mono)
import numpy as np, wave, os
R = 22050
out = os.path.join(os.path.dirname(__file__), '..', 'sprout-swap', 'sfx')
os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(7)
t = lambda d: np.arange(int(R * d)) / R
def env(n, a=0.005, d=None, k=6.0):
    x = np.arange(n) / R; e = np.minimum(1, x / max(a, 1e-4))
    return e * np.exp(-k * x / (d or (n / R)))
def tone(f0, f1, d, k=6, shape='sine', a=0.004):
    x = t(d); f = np.linspace(f0, f1, len(x)); ph = 2 * np.pi * np.cumsum(f) / R
    w = np.sin(ph) if shape == 'sine' else (2 * ((ph / (2 * np.pi)) % 1) - 1) if shape == 'saw' else np.sign(np.sin(ph)) * 0.6
    return w * env(len(x), a, d, k)
def bell(f, d, k=5):
    x = t(d); return (np.sin(2 * np.pi * f * x) + 0.4 * np.sin(2 * np.pi * f * 2.01 * x) + 0.15 * np.sin(2 * np.pi * f * 3.02 * x)) * env(len(x), 0.003, d, k) / 1.55
def noise(d, lo, hi, k=6, a=0.01):
    n = int(R * d); w = rng.standard_normal(n)
    spec = np.fft.rfft(w); fr = np.fft.rfftfreq(n, 1 / R); spec[(fr < lo) | (fr > hi)] = 0
    w = np.fft.irfft(spec, n); w /= np.max(np.abs(w)) + 1e-9
    return w * env(n, a, d, k)
def mix(*parts):
    n = max(len(p[1]) + int(p[0] * R) for p in parts); y = np.zeros(n)
    for off, s in parts: i = int(off * R); y[i:i + len(s)] += s
    return y
def save(name, y, vol=0.8):
    y = y / (np.max(np.abs(y)) + 1e-9) * vol
    fade = min(len(y), int(R * 0.01)); y[-fade:] *= np.linspace(1, 0, fade)
    with wave.open(os.path.join(out, name + '.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((y * 32767).astype('<i2').tobytes())

save('swap', tone(320, 640, 0.09, k=4), 0.45)
save('bad', mix((0, tone(240, 220, 0.09, k=5, shape='square')), (0.11, tone(200, 180, 0.11, k=5, shape='square'))), 0.35)
for k, f in enumerate([523, 587, 659, 784, 880, 988], 1):   # matches go up a note per cascade
    save('pop%d' % k, mix((0, tone(f * 1.5, f, 0.14, k=7)), (0, bell(f * 2, 0.16, 8) * 0.35)), 0.6)
save('weed', noise(0.16, 2500, 7000, k=5, a=0.004), 0.4)
save('rock', mix((0, noise(0.2, 200, 1500, k=7, a=0.002)), (0, tone(140, 60, 0.18, k=6))), 0.7)
save('made', mix((0, bell(1319, 0.35, 6)), (0.07, bell(1976, 0.4, 6))), 0.55)
save('spray', mix((0, noise(0.38, 1500, 6000, k=3.5, a=0.03)), (0, noise(0.38, 400, 1200, k=5, a=0.03) * 0.4)), 0.55)
save('bomb', mix((0, tone(110, 38, 0.36, k=4)), (0, noise(0.25, 80, 900, k=7, a=0.002) * 0.7)), 0.85)
x = t(0.36); save('bug', tone(190, 230, 0.36, k=2.5, shape='saw', a=0.02) * (0.6 + 0.4 * np.sin(2 * np.pi * 32 * x)), 0.4)
save('bloom', mix(*[(k * 0.07, bell(f, 0.5, 5)) for k, f in enumerate([1047, 1319, 1568, 2093, 2637])]), 0.5)
save('acorn', mix((0, tone(700, 520, 0.08, k=8)), (0.0, noise(0.03, 2000, 6000, k=12, a=0.001) * 0.5), (0.1, tone(900, 700, 0.08, k=8))), 0.55)
save('shuffle', noise(0.45, 600, 4000, k=2.2, a=0.15) * np.sin(np.linspace(0, np.pi, int(R * 0.45))), 0.4)
save('win', mix(*[(k * 0.12, bell(f, 0.8 if k == 4 else 0.35, 4)) for k, f in enumerate([523, 659, 784, 1047, 1319])], (0.5, bell(1047, 0.9, 3) * 0.6)), 0.6)
save('lose', mix((0, bell(784, 0.35, 5)), (0.22, bell(659, 0.35, 5)), (0.44, bell(523, 0.7, 4))), 0.45)
save('click', tone(1200, 1000, 0.04, k=10), 0.3)
print(sorted(os.listdir(out)))
