"""Render the soundtrack (reference Do, the Mi being tuned, and the closing chord) to public/audio.wav.

The pitch curve comes from src/timeline.json, which the video reads too, so sound and picture stay in sync.
"""
import json, math, struct, wave
from pathlib import Path

HERE = Path(__file__).parent
T = json.loads((HERE / "src/timeline.json").read_text())
SR = 44100
N = int(T["durationSec"] * SR)
buf = [0.0] * N
HARM = [1.0, 0.55, 0.32, 0.18, 0.09, 0.05]


def cents_at(t, keys):
    if t <= keys[0][0]:
        return keys[0][1]
    for (t0, c0), (t1, c1) in zip(keys, keys[1:]):
        if t0 <= t <= t1:
            x = (t - t0) / (t1 - t0)
            x = x * x * (3 - 2 * x)  # smoothstep, matches the video
            return c0 + (c1 - c0) * x
    return keys[-1][1]


def tone(start, end, freq_fn, gain=0.18, release=0.25):
    phase = 0.0
    s0, s1 = int(start * SR), int(end * SR)
    for i in range(s0, min(s1, N)):
        t = i / SR
        f = freq_fn(t)
        phase += 2 * math.pi * f / SR
        a = min(1.0, (t - start) / 0.04) * min(1.0, (end - t) / release)
        # No vibrato: the pitch must stay perfectly steady except when the wheel moves it.
        v = sum(h * math.sin((k + 1) * phase) for k, h in enumerate(HARM))
        buf[i] += gain * a * v


do = T["doHz"]
mi = do * 2 ** (4 / 12)
# Do and Mi hold until the next sound begins, then hand over with a short crossfade.
tone(T["doNote"]["start"], T["doNote"]["end"], lambda t: do, release=0.05)
tone(T["miNote"]["start"], T["miNote"]["end"], lambda t: mi * 2 ** (cents_at(t, T["miCents"]) / 1200), release=0.05)
for n in T["outro"]:
    f = do * 2 ** (n["semitones"] / 12)
    tone(n["start"], n["end"], lambda t, f=f: f, gain=0.12, release=0.6)

peak = max(abs(x) for x in buf) or 1
with wave.open(str(HERE / "public/audio.wav"), "w") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(b"".join(struct.pack("<h", int(32767 * 0.85 * x / peak)) for x in buf))
print("wrote public/audio.wav")
