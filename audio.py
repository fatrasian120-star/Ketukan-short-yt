"""Ketukan Jam Tiga Pagi: synthesized music + SFX STEMS (music.wav, sfx.wav). Mixing happens only in mix.py."""
import numpy as np, subprocess, wave

SR = 48000
import json
DUR = json.load(open('work/phrases.json'))['duration']
N = int(DUR * SR)
rng = np.random.default_rng(7)
t_all = np.arange(N) / SR

def load_voice():
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", "voice.mp3", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
    v = np.frombuffer(raw, np.float32).copy()
    out = np.zeros(N, np.float32); out[:min(N, len(v))] = v[:N]; return out

def env(n, a=0.005, r=0.2, sus=None):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / r)
    return e

def lp(x, k):  # one-pole low-pass, k in (0,1)
    y = np.empty_like(x); acc = 0.0
    for i in range(len(x)): acc += k * (x[i] - acc); y[i] = acc
    return y

def lp_fast(x, cutoff):
    # FFT brick-ish low-pass (fast, fine for beds)
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / (1 + (f / cutoff) ** 4); return np.fft.irfft(X, len(x)).astype(np.float32)

def hp_fast(x, cutoff):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 - 1 / (1 + (f / cutoff) ** 4); return np.fft.irfft(X, len(x)).astype(np.float32)

def place(buf, sig, t0, gain=1.0):
    i = int(t0 * SR); j = min(N, i + len(sig))
    if i < N and j > i: buf[i:j] += sig[: j - i] * gain

midi = lambda m: 440 * 2 ** ((m - 69) / 12)

def brass(fs, dur):
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for f in fs:
        ph = 2 * np.pi * f * t + 0.003 * np.sin(2 * np.pi * 5 * t)
        s += sum(np.sin((k + 1) * ph) / (k + 1) ** 1.3 for k in range(8))
    a = np.minimum(1, t / 0.08) * np.minimum(1, (dur - t) / 0.15).clip(0)
    return lp_fast((s * a).astype(np.float32), 1800) / len(fs)
# ---------------- music (dark, slow, sparse: night-village suspense) ----------------
music = np.zeros(N, np.float32)
BPM = 66; beat = 60 / BPM
MUSIC_END = 115.9   # music cuts dead silent right before the punchline "Jam segitu, Pak, jam kerja kami."
def pluck(f, dur=0.9, bright=0.45):
    n = int(dur * SR); t = np.arange(n) / SR
    s = sum((bright ** k) * np.sin(2 * np.pi * f * (k + 1) * t) / (k + 1) for k in range(5))
    return (s * env(n, 0.004, dur * 0.4)).astype(np.float32)
def pad(fs, dur):
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for f in fs: s += np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2.003 * t)
    a = np.minimum(1, t / 1.2) * np.minimum(1, (dur - t) / 1.2).clip(0)
    return lp_fast((s * a).astype(np.float32), 900) / (len(fs) * 1.4)
def heart(vol=1.0):
    n = int(0.5 * SR); t = np.arange(n) / SR
    k = lambda t0: np.where(t > t0, np.sin(2 * np.pi * (48 + 40 * np.exp(-(t - t0) * 30)) * (t - t0)) * np.exp(-(t - t0) * 14), 0)
    return ((k(0) + 0.7 * k(0.18)) * vol).astype(np.float32)
prog = [([57, 60, 64], 45), ([53, 57, 60], 41), ([52, 55, 59], 40), ([57, 60, 64], 45)]  # Am F Em Am
bar = 0; tt = 0.0
while tt < MUSIC_END:
    ch, root = prog[bar % 4]; L = min(beat * 4, MUSIC_END - tt)
    tension = min(1.0, 0.35 + tt / 80.0)
    place(music, pad([midi(m) for m in ch], L + 0.4), tt, 0.10 * tension)
    place(music, pluck(midi(root), 1.4, 0.35), tt, 0.30)
    if tt > 8:
        for b in (1, 3):
            if tt + b * beat < MUSIC_END: place(music, pluck(midi(ch[(b + bar) % 3] + 12), 0.8, 0.5), tt + b * beat + beat / 2, 0.10)
    if tt > 60 and tt < 100:      # pulse builds as the 3 AM hour approaches
        for b in range(4):
            if tt + b * beat < MUSIC_END: place(music, heart(), tt + b * beat, 0.32 * min(1, (tt - 60) / 30))
    bar += 1; tt += beat * 4
# extra low swell into the three knocks (73-77 s) and the door opening (88-91 s)
for t0, d in [(72.8, 4.6), (88.0, 3.5)]:
    n = int(d * SR); t = np.arange(n) / SR
    sw = lp_fast((np.sin(2 * np.pi * 55 * t) + np.sin(2 * np.pi * 58 * t)).astype(np.float32), 400) * (t / d) ** 2
    place(music, sw, t0, 0.22)
# hard stop
i0 = int((MUSIC_END - 0.06) * SR); music[i0:] *= np.linspace(1, 0, N - i0) ** 6
# ---------------- sfx ----------------
sfx = np.zeros(N, np.float32)
def noise(d): return rng.standard_normal(int(d * SR)).astype(np.float32)
def thunk(f0=90, d=0.3):
    n = int(d * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * f0 * t * (1 + 0.6 * np.exp(-t * 40))) * np.exp(-t * 14) + lp_fast(noise(d), 1200) * np.exp(-t * 30) * 0.5).astype(np.float32)
def rumble(d):
    n = int(d * SR); t = np.arange(n) / SR
    s = lp_fast(noise(d), 160) * 3 * np.minimum(1, t / 0.15) * np.exp(-t / (d * 0.45))
    return s.astype(np.float32)
def crash(d=1.2):
    n = int(d * SR); t = np.arange(n) / SR; s = np.zeros(n, np.float32)
    for k in range(14):
        tk = rng.uniform(0, d * 0.6); i = int(tk * SR); g = thunk(rng.uniform(60, 160), 0.35) * rng.uniform(0.3, 0.9)
        s[i:i + len(g)] += g[: n - i]
    s += lp_fast(noise(d), 2500) * np.exp(-t * 3) * 0.25
    return s
def cuckoo():
    out = []
    for f, d in [(740, 0.16), (587, 0.24)]:
        n = int(d * SR); t = np.arange(n) / SR
        out.append(np.sin(2 * np.pi * f * t) * np.minimum(1, t / 0.01) * np.exp(-t * 6)); out.append(np.zeros(int(0.06 * SR)))
    return np.concatenate(out).astype(np.float32)
def scrape(d=0.8):
    n = int(d * SR); t = np.arange(n) / SR
    s = noise(d) * (0.5 + 0.5 * np.sin(2 * np.pi * 13 * t)) * np.sin(np.pi * t / d)
    s = hp_fast(lp_fast(s, 5000), 1500)
    ring = np.sin(2 * np.pi * 1870 * t) * np.exp(-t * 3) * 0.2
    return (s * 0.6 + ring).astype(np.float32)
def ting():
    n = int(1.2 * SR); t = np.arange(n) / SR
    return (sum(np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, k in [(2093, 4), (3136, 6), (4186, 8)]) * 0.3).astype(np.float32)
def sting():
    n = int(2.0 * SR); t = np.arange(n) / SR
    low = np.sin(2 * np.pi * 41 * t) * np.exp(-t * 1.5) * 1.2
    hit = lp_fast(noise(2.0), 900) * np.exp(-t * 6) * 0.8
    stab = brass([midi(45), midi(48), midi(51)], 1.4); s = low + hit; s[: len(stab)] += stab * 2.2 * np.exp(-np.arange(len(stab)) / SR * 2)
    return s.astype(np.float32)
def creak(d=0.6, f0=140):
    n = int(d * SR); t = np.arange(n) / SR
    rate = f0 * (1 + 0.35 * np.sin(2 * np.pi * 1.3 * t / d))
    ph = np.cumsum(rate) / SR; pulses = (np.mod(ph, 1) < 0.08).astype(np.float32)
    s = lp_fast(pulses * (0.6 + 0.4 * rng.random(n).astype(np.float32)), 2200) * np.sin(np.pi * t / d)
    return hp_fast(s, 200) * 2.5
def snap():
    d = 0.5; n = int(d * SR); t = np.arange(n) / SR
    return (hp_fast(noise(d), 800) * np.exp(-t * 18) * 1.4 + np.pad(thunk(120, 0.4), (0, n - int(0.4 * SR))) * 0.6).astype(np.float32)
def splash(d=1.0):
    n = int(d * SR); t = np.arange(n) / SR
    s = lp_fast(noise(d), 4000) * (np.exp(-t * 4) * np.minimum(1, t / 0.01)) + lp_fast(noise(d), 400) * np.exp(-t * 7) * 1.5
    return s.astype(np.float32)
def whoosh(d=0.5):
    n = int(d * SR); t = np.arange(n) / SR
    return (lp_fast(noise(d), 1500) * np.sin(np.pi * t / d) ** 2 * 0.6).astype(np.float32)
def snore(d=1.1):
    n = int(d * SR); t = np.arange(n) / SR
    buzz = (np.mod(np.cumsum(60 + 25 * np.sin(np.pi * t / d)) / SR, 1) < 0.3).astype(np.float32)
    return (lp_fast(buzz * 0.5 + noise(d) * 0.15, 700) * np.sin(np.pi * t / d) ** 2).astype(np.float32)
def leaves(d):
    n = int(d * SR); t = np.arange(n) / SR
    return (hp_fast(lp_fast(noise(d), 6000), 2500) * (0.3 + 0.3 * np.sin(2 * np.pi * 0.7 * t) ** 2) * np.minimum(1, t / 0.4) * np.minimum(1, (d - t) / 0.4)).astype(np.float32)
def water(d):
    n = int(d * SR); t = np.arange(n) / SR
    return (lp_fast(noise(d), 900) * 0.5 + hp_fast(lp_fast(noise(d), 3000), 1200) * 0.15 * (0.6 + 0.4 * np.sin(2 * np.pi * 0.4 * t))).astype(np.float32)


F = lambda f: f / 30
def cricket(d, seed=3):
    r = np.random.default_rng(seed); n = int(d * SR); t = np.arange(n) / SR
    tone = np.sin(2 * np.pi * 4300 * t + 3 * np.sin(2 * np.pi * 40 * t))
    gate = ((np.mod(t * 7.0 + r.random() * 3, 1.0) < 0.22) * (np.mod(t * 0.9, 1) < 0.6)).astype(np.float32)
    return (lp_fast(tone.astype(np.float32) * gate, 6000) * 0.25).astype(np.float32)
def tick(hi=True):
    n = int(0.06 * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * (2400 if hi else 1700) * t) * np.exp(-t * 90) + hp_fast(noise(0.06)[:n], 2000) * np.exp(-t * 120) * 0.5).astype(np.float32)
def knock():
    n = int(0.5 * SR); t = np.arange(n) / SR
    thump = np.sin(2 * np.pi * (95 * (1 + 0.9 * np.exp(-t * 60))) * t) * np.exp(-t * 26)                      # weight of the door
    wood = (np.sin(2 * np.pi * 420 * t) + 0.6 * np.sin(2 * np.pi * 730 * t + 1) + 0.35 * np.sin(2 * np.pi * 1180 * t)) * np.exp(-t * 36)  # panel resonance
    click = hp_fast(noise(0.5)[:n], 1500) * np.exp(-t * 220)                                                   # knuckle contact
    rattle = hp_fast(noise(0.5)[:n], 3000) * np.exp(-t * 60) * (0.5 + 0.5 * np.sin(2 * np.pi * 55 * t))        # hinge buzz
    x = (1.0 * thump + 0.55 * wood + 0.8 * click + 0.12 * rattle).astype(np.float32); y = x.copy()
    for d, g in [(0.045, 0.28), (0.09, 0.14), (0.15, 0.07)]:                                                    # short room tail
        k = int(d * SR); y[k:] += g * x[:-k]
    return y
def jingle():
    out = np.zeros(int(1.0 * SR), np.float32)
    for k, f in enumerate([2349, 3136, 2637]): place(out, ting()[: int(0.5 * SR)], k * 0.07, 0.6 * 0.8 ** k)
    return out
def gulp():
    n = int(0.22 * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * (260 - 160 * t / 0.22) * t) * np.exp(-t * 14) * 0.9).astype(np.float32)
def rustle(d):
    n = int(d * SR); t = np.arange(n) / SR
    return (hp_fast(lp_fast(noise(d), 3500), 600) * (0.4 + 0.6 * np.abs(np.sin(2 * np.pi * 4.5 * t))) * np.sin(np.pi * t / d)).astype(np.float32)
def boing():
    n = int(0.5 * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * np.cumsum(300 + 500 * np.sin(np.pi * t / 0.5)) / SR) * np.exp(-t * 6) * 0.7).astype(np.float32)
def wind(d):
    n = int(d * SR); t = np.arange(n) / SR
    return (lp_fast(noise(d), 700) * 1.6 * np.sin(np.pi * t / d)).astype(np.float32)
def bonk():
    n = int(0.5 * SR); t = np.arange(n) / SR
    return ((np.sin(2 * np.pi * 523 * t) + 0.5 * np.sin(2 * np.pi * 1046 * t)) * np.exp(-t * 7) * 0.5).astype(np.float32)

# --- ambience: night crickets under the whole short (not inside the bedroom shots they just get quieter)
place(sfx, cricket(DUR, 3), 0.0, 0.12)
# --- clock
for tsec in np.arange(F(60), F(104), 1.0): place(sfx, tick(), tsec, 0.45)
for tsec in np.arange(F(2127), F(2180), 1.0): place(sfx, tick(), tsec, 0.5)
for tsec in np.arange(F(2181), F(2262), 0.22): place(sfx, tick(int(tsec * 10) % 2 == 0), tsec, 0.55)
place(sfx, ting(), F(2263), 0.8); place(sfx, sting(), F(2263), 0.45)       # the clock hits three
# --- knocks (+ whooshes on the flash cuts)
for fr in [166, 180, 194, 688, 702, 717, 1050, 1062, 1074, 1580, 1592, 1604, 2312, 2336, 2360]: place(sfx, knock(), F(fr), 2.2)
for fr in [276, 401, 1363, 1830, 3250, 3294]: place(sfx, whoosh(0.5), F(fr) - 0.1, 0.55)
place(sfx, rustle(1.8), F(752), 0.55)                                         # blanket pulled to the nose
place(sfx, rustle(0.8), F(1318), 0.5); place(sfx, boing(), F(1318), 0.6)       # Budi jumps
place(sfx, ting(), F(1130), 0.35)                                              # bell is hung
for fr in [1262, 1272, 1284]: place(sfx, jingle(), F(fr), 0.8)
for fr in [1580, 1592, 1604, 2312, 2336, 2360]: place(sfx, jingle(), F(fr) + 0.03, 0.35)
place(sfx, thunk(120, 0.3), F(1708), 0.7); place(sfx, splash(0.7), F(1708) + 0.05, 0.4)  # basin set down
place(sfx, whoosh(0.4), F(1878), 0.5); place(sfx, splash(1.1), F(1884), 0.9)   # slip
place(sfx, wind(2.0), F(2590), 0.5)                                             # cold breath at the handle
place(sfx, creak(1.8, 110), F(2643), 1.0)                                       # door creaks open
place(sfx, whoosh(1.2), F(2706), 0.4)
place(sfx, gulp(), F(2893), 0.8)
place(sfx, ting(), F(3106), 0.6)                                                # green sandal pops
place(sfx, sting(), F(3146), 0.5)                                               # "Itu sandalku."
place(sfx, whoosh(0.5), F(2779), 0.4)
place(sfx, sting(), 116.0, 0.9)                                                 # SFX sting right as the music drops, before the punchline
place(sfx, bonk(), F(3552), 0.7)                                                # lands on the last word

def wr(path, x):
    pcm = (np.clip(x / max(1.0, np.abs(x).max() / 0.98), -1, 1) * 32767).astype(np.int16)
    with wave.open(path, "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
# NOTE: stems only. Levels (music = 50 % of voice, SFX <= 50 %, peak cap) are set by mix.py, never here.
sc = lambda x: x / max(1e-9, np.abs(x).max())
wr("music.wav", sc(music) * 0.9); wr("sfx.wav", sc(sfx) * 0.9)
print("stems ok", DUR)
