"""Makes skewer-crew/sounds/ from the takes ElevenLabs gave us (sounds.json has each sound's words and the take used).
python3 tools/skewer-sounds/build.py <folder of takes> [name ...]     needs ffmpeg and numpy
The takes stay out of the repo: name them chop-1.mp3, chop-2.mp3 ... as sounds.json does. The two loops print the seconds that game.js loops between."""
import json, pathlib, subprocess, sys, numpy as np
from measure import SR, db, level, load
HERE = pathlib.Path(__file__).parent; OUT = HERE.parent.parent/'skewer-crew/sounds'; OUT.mkdir(exist_ok=True)
SPEC = json.loads((HERE/'sounds.json').read_text())['sounds']; PAD = .2  # each loop carries a bit of itself at both ends: an mp3 player may add or drop a few hundredths of a second there
def ff(x, how, out=None, args=()):
    ch = x.shape[1]; r = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-i', '-', '-af', how or 'anull', *(args or ['-f', 'f32le']), str(out or '-')], input=x.astype(np.float32).tobytes(), capture_output=True, check=True)
    return None if out else np.frombuffer(r.stdout, np.float32).reshape(-1, ch).astype(float)
def loud(x):  # the loudest tenth of a second, weighted as ears do (less bass, a little more treble)
    y = ff(np.r_[x, np.zeros((SR//5, x.shape[1]))], 'highpass=f=100,treble=g=4:f=1700').mean(1); return db(level(y, .1, .01)[0].max())
def blend(x, a, n, f):  # n samples from a, the f samples past the end faded into the start, so the end runs straight on into it
    y = x[a:a+n].copy(); t = np.linspace(0, np.pi/2, f)[:, None]; y[:f] = x[a:a+f]*np.sin(t)+x[a+n:a+n+f]*np.cos(t); return y
def wrap(y): p = int(PAD*SR); return np.r_[y[-p:], y, y[:p]]
def save(name, x, rate): ff(x, '', OUT/f'{name}.mp3', ['-c:a', 'libmp3lame', '-b:a', f'{rate}k', '-map_metadata', '-1'])
def effect(name, s, x):
    if s.get('eq'): x = ff(x, s['eq'])
    e, hop = level(x[:, 0]); e = db(e); k = int(e.argmax()); i = k  # start where the sound first comes within `lead` dB of its loudest, end after `len` seconds or when it has faded
    while i and e[i-1] > e[k]-s.get('lead', 30): i -= 1
    a = max(0, int((i*hop-.004)*SR)); n = min(int(s['len']*SR), len(x)-a); y = x[a:a+n].copy(); q = db(level(y[:, 0])[0]); n = min(n, int((np.where(q > q.max()-45)[0][-1]*hop+.02)*SR)); y = y[:n]
    f = min(n//2, int(s.get('fade', .08)*SR)); y[-f:] *= np.cos(np.linspace(0, np.pi/2, f))[:, None]**2; y[:88] *= np.linspace(0, 1, 88)[:, None]
    want = 10**((-18-loud(y))/20); want = min(want, 10**(6/20)*.8/np.abs(y).max())  # never more than 6 dB of peak taken off
    save(name, ff(y*want, 'alimiter=limit=0.8:attack=1:release=40:level=disabled:latency=1'), 96)
def grill(name, s, x):
    x = ff(x, s['eq']); q = db(level(x[:, 0], .1, .05)[0]); w = int((s['len']+.5)/.05); i = min(range(10, len(q)-w-10), key=lambda i: np.ptp(np.percentile(q[i:i+w], [2, 98]))); n = int(s['len']*SR)
    y = blend(x, int(i*.05*SR), n, SR//2); y = ff(wrap(y*10**((-24-loud(y))/20)), 'alimiter=limit=0.16:attack=1:release=30:level=disabled:latency=1'); save(name, y, 96)
    print(f'{name}: from {i*.05:.2f} s, loops {PAD/2:.3f} to {PAD/2+n/SR:.4f}')
def music(name, s, x):
    x = ff(x, 'highpass=f=45'); m = x.mean(1); beat = 60/s['bpm']; bar = 4*beat; size = 2048; W = int(2*bar*SR)
    hop = 1024; frames = lambda a, n: np.log1p(200*np.abs(np.fft.rfft(m[a+np.arange(0, n-size, hop)[:, None]+np.arange(size)]*np.hanning(size), axis=1))[:, 2:200])
    best = None
    for b in range(1, 17):  # the bar to start on and how many to keep: where two bars from the cut sound most like the two bars that follow it
        a = int((s['one']+b*bar)*SR); A = frames(a, W); A = A-A.mean(0)
        for bars in (24, 28, 32):
            n = int(bars*bar*SR)
            if a+n+W+4000 > len(m)-6*SR: continue
            B = frames(a+n, W); B = B-B.mean(0); r = (A*B).sum()/np.sqrt((A*A).sum()*(B*B).sum())
            if best is None or r > best[0]: best = (r, a, n, bars, b)
    r, a, n, bars, b = best; k = 300; ref = m[a:a+W]; c = [np.dot(ref, m[a+n+d:a+n+d+W]) for d in range(-k, k)]; n += int(np.argmax(c))-k  # line the waves up to the sample
    y = blend(x, a, n, int(beat*SR)); q = 10**(-20/20)
    open('/tmp/skewer-music.f32', 'wb').write(y.astype(np.float32).tobytes()); e = subprocess.run(['ffmpeg', '-hide_banner', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '/tmp/skewer-music.f32', '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    now = float(e[e.rindex('I:')+2:].split()[0]); save(name, wrap(y*10**((-20-now)/20)), 96)
    print(f'{name}: bar {b} for {bars} bars, the join {r:.2f} alike, shifted {int(np.argmax(c))-k} samples; was {now} LUFS; loops {PAD/2:.3f} to {PAD/2+n/SR:.4f}')
for name, s in SPEC.items():
    if sys.argv[2:] and name not in sys.argv[2:]: continue
    x = load(pathlib.Path(sys.argv[1])/f"{name}-{s['take']}.mp3", 2 if name == 'music' else 1); {'grill': grill, 'music': music}.get(name, effect)(name, s, x)
