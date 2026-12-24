"""Measures the takes, for picking one without a pair of ears.  python3 tools/skewer-sounds/measure.py <folder of takes> [name ...]
len = seconds that can be heard (within 45 dB of the loudest), start = silence before it, rise = from there to the loudest moment, peak and rms in dB,
hits = separate hits and when they fall, bright = spectral centroid in Hz, tail = seconds after the loudest moment until it is 30 dB down,
high = share of the energy above 6 kHz (hiss), wobble = how far a quarter second's level strays from the average (dB, 5th to 95th percentile)."""
import subprocess, sys, pathlib, numpy as np
SR = 44100
def load(f, ch=1): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, ch).astype(float)
db = lambda v: 20*np.log10(np.maximum(v, 1e-7))
def level(x, win=.005, hop=.0025): w, h = int(win*SR), int(hop*SR); c = np.cumsum(np.r_[0, x*x]); i = np.arange(0, max(1, len(x)-w), h); return np.sqrt((c[np.minimum(i+w, len(x))]-c[i])/w), hop
def measure(x):
    env, hop = level(x); e = db(env); top = e.max(); on = np.where(e > top-45)[0]; a, b = on[0]*hop, on[-1]*hop+.005; k = e.argmax()
    down = np.where(e[k:] < top-30)[0]; hits, last = [], -1  # a hit = the level jumps by 8 dB within 25 ms and gets within 20 dB of the loudest
    for i in range(1, len(e)-1):
        if e[i] > top-20 and e[i] >= e[max(0, i-3):i+4].max() and e[i]-e[max(0, i-10):i].min() > 8 and i*hop-last > .05: hits.append(i*hop); last = i*hop
    part = x[int(a*SR):int(b*SR)]; s = np.abs(np.fft.rfft(part))**2; f = np.fft.rfftfreq(len(part), 1/SR); q, _ = level(part, .25, .05)
    return dict(len=b-a, start=a, rise=k*hop-a, peak=db(np.abs(x).max()), rms=db(np.sqrt((part**2).mean())), hits=hits, bright=(s*f).sum()/s.sum(), tail=(down[0] if len(down) else len(e)-k)*hop, high=s[f > 6000].sum()/s.sum(), wobble=np.ptp(np.percentile(db(q), [5, 95])))
if __name__ == '__main__':
    want = sys.argv[2:]
    for f in sorted(pathlib.Path(sys.argv[1]).glob('*.mp3')):
        if want and f.stem.rsplit('-', 1)[0] not in want: continue
        m = measure(load(f)[:, 0])
        print(f"{f.stem:10} len {m['len']:6.2f}  start {m['start']:.3f}  rise {m['rise']:.3f}  peak {m['peak']:6.1f}  rms {m['rms']:6.1f}  bright {m['bright']:5.0f}  tail {m['tail']:.2f}  high {m['high']:4.0%}  wobble {m['wobble']:4.1f}  hits {len(m['hits'])}: {' '.join(f'{h:.2f}' for h in m['hits'][:9])}")
