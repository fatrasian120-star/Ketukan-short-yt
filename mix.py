#!/usr/bin/env python3
"""Lock levels: music = 50 % of the voice's gated RMS (-6.0 dB), SFX = 50 % (peaks capped at 0.7x the voice peak).
Only linear gains on the stems, no ducking or compression. Usage: python3 mix.py voice.mp3 music.wav sfx.wav  -> mix_raw.wav"""
import sys, subprocess, wave, numpy as np
SR = 48000
def load(p):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
    return np.frombuffer(raw, np.float32).copy()
def grms(x, win=2400):
    n = len(x) // win; r = np.sqrt((x[: n * win].reshape(n, win) ** 2).mean(1)); keep = r > 0.1 * r.max()
    return float(np.sqrt((r[keep] ** 2).mean())) if keep.any() else 1e-9
db = lambda a, b: 20 * np.log10(max(a, 1e-9) / max(b, 1e-9))
v = load(sys.argv[1]); m = load(sys.argv[2]); s = load(sys.argv[3]); N = len(v)
m = np.pad(m, (0, max(0, N - len(m))))[:N]; s = np.pad(s, (0, max(0, N - len(s))))[:N]
V = grms(v); gm = 0.5 * V / grms(m); gs = 0.5 * V / grms(s)
vpk = np.abs(v).max(); gs = min(gs, 0.7 * vpk / max(np.abs(s).max(), 1e-9))
mix = v + m * gm + s * gs
pk = np.abs(mix).max()
if pk > 0.98: mix = mix * (0.98 / pk)            # one linear gain only, if needed to avoid clipping
sc = 0.98 / pk if pk > 0.98 else 1.0
print(f"voice gated RMS: ref (0.0 dB)")
print(f"music: {db(grms(m * gm * sc), grms(v * sc)):+.1f} dB vs voice   (target -6.0)")
print(f"sfx  : {db(grms(s * gs * sc), grms(v * sc)):+.1f} dB vs voice   (target <= -6.0)   peak {np.abs(s*gs*sc).max()/(vpk*sc):.2f}x voice peak (cap 0.70)")
with wave.open("mix_raw.wav", "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32767).astype(np.int16).tobytes())
print("mix_raw.wav", N / SR, "s")
