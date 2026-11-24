"""
PRO-Shorts-Studio — Built-in Royalty-Free Micro-SFX Synthesizer (engine/gen-sfx.py)
Generates 18 crisp 44.1kHz stereo 16-bit WAV SFX files into ./sfx/ with zero external deps.
"""
import math
import os
import random
import struct
import wave

SR = 44100
STUDIO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SFX_DIR = os.path.join(STUDIO_ROOT, "sfx")


def write_wav(filename: str, samples: list[float], peak: float = 0.85):
    os.makedirs(SFX_DIR, exist_ok=True)
    max_abs = max((abs(x) for x in samples), default=1.0) or 1.0
    scale = peak / max_abs
    out_path = os.path.join(SFX_DIR, filename)
    with wave.open(out_path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        buf = bytearray()
        for s in samples:
            v = max(-1.0, min(1.0, s * scale))
            iv = int(v * 32767)
            buf.extend(struct.pack("<hh", iv, iv))
        wf.writeframes(bytes(buf))
    return out_path


def env_ad(t: float, attack: float, decay: float) -> float:
    if t < 0:
        return 0.0
    if t < attack and attack > 0:
        return t / attack
    return math.exp(-(t - attack) / max(0.001, decay))


def lowpass_1pole(data: list[float], cutoff_hz: float) -> list[float]:
    rc = 1.0 / (2.0 * math.pi * max(20.0, cutoff_hz))
    dt = 1.0 / SR
    alpha = dt / (rc + dt)
    out = []
    y = 0.0
    for x in data:
        y = y + alpha * (x - y)
        out.append(y)
    return out


def gen_whoosh(dur: float, f_lo: float, f_hi: float, seed: int) -> list[float]:
    rng = random.Random(seed)
    n = int(SR * dur)
    raw = [rng.uniform(-1.0, 1.0) for _ in range(n)]
    out = []
    y = 0.0
    dt = 1.0 / SR
    for i, x in enumerate(raw):
        p = i / max(1, n - 1)
        # Bell-shaped frequency sweep & amplitude envelope
        bell = math.sin(p * math.pi)
        cutoff = f_lo + (f_hi - f_lo) * (bell ** 1.4)
        rc = 1.0 / (2.0 * math.pi * cutoff)
        alpha = dt / (rc + dt)
        y = y + alpha * (x - y)
        # Subtle pitched air resonance
        air = math.sin(2 * math.pi * (160 + 260 * p) * (i / SR)) * 0.14
        out.append((y * 1.6 + air) * (bell ** 1.25))
    return out


def gen_riser_short() -> list[float]:
    dur = 0.85
    n = int(SR * dur)
    rng = random.Random(303)
    out = []
    phase = 0.0
    y = 0.0
    dt = 1.0 / SR
    for i in range(n):
        p = i / max(1, n - 1)
        freq = 120.0 * (4.5 ** p)
        phase += 2 * math.pi * freq * dt
        tone = (math.sin(phase) + 0.35 * math.sin(2 * phase)) * (p ** 1.6)
        cutoff = 250 + 3600 * (p ** 2)
        rc = 1.0 / (2.0 * math.pi * cutoff)
        alpha = dt / (rc + dt)
        y = y + alpha * (rng.uniform(-1, 1) - y)
        tail = 1.0 if p < 0.94 else max(0.0, (1.0 - p) / 0.06)
        out.append((0.55 * tone + 0.75 * y * (p ** 1.5)) * tail)
    return out


def gen_boom_sub() -> list[float]:
    dur = 0.75
    n = int(SR * dur)
    out = []
    phase = 0.0
    dt = 1.0 / SR
    for i in range(n):
        t = i / SR
        freq = 125.0 * math.exp(-t * 9.0) + 42.0
        phase += 2 * math.pi * freq * dt
        body = math.sin(phase) * env_ad(t, 0.008, 0.24)
        punch = math.sin(2 * math.pi * 220 * t) * env_ad(t, 0.002, 0.03) * 0.45
        out.append(math.tanh((body + punch) * 1.4))
    return out


def gen_pop() -> list[float]:
    dur = 0.14
    n = int(SR * dur)
    out = []
    phase = 0.0
    dt = 1.0 / SR
    for i in range(n):
        t = i / SR
        freq = 360.0 + 520.0 * (1.0 - math.exp(-t * 48.0))
        phase += 2 * math.pi * freq * dt
        out.append(math.sin(phase) * env_ad(t, 0.004, 0.032))
    return out


def gen_pop_wa() -> list[float]:
    dur = 0.28
    n = int(SR * dur)
    out = [0.0] * n
    # Crisp dual-tone upward notification (B5 -> E6)
    notes = [(0.0, 987.77, 0.055), (0.085, 1318.51, 0.085)]
    for start_t, f0, dec in notes:
        for i in range(n):
            t = i / SR - start_t
            if t < 0:
                continue
            s = (math.sin(2 * math.pi * f0 * t) + 0.25 * math.sin(4 * math.pi * f0 * t))
            out[i] += s * env_ad(t, 0.004, dec)
    return out


def gen_click() -> list[float]:
    dur = 0.06
    n = int(SR * dur)
    rng = random.Random(77)
    raw = []
    for i in range(n):
        t = i / SR
        snap = math.sin(2 * math.pi * 2400 * t) * env_ad(t, 0.001, 0.006)
        body = math.sin(2 * math.pi * 920 * t) * env_ad(t, 0.001, 0.012) * 0.7
        noise = rng.uniform(-1, 1) * env_ad(t, 0.0005, 0.004) * 0.5
        raw.append(snap + body + noise)
    return raw


def gen_key_type() -> list[float]:
    dur = 0.055
    n = int(SR * dur)
    rng = random.Random(108)
    raw = []
    for i in range(n):
        t = i / SR
        n1 = rng.uniform(-1, 1) * env_ad(t, 0.001, 0.007)
        thock = math.sin(2 * math.pi * 620 * t) * env_ad(t, 0.001, 0.009) * 0.65
        raw.append(n1 * 0.8 + thock)
    return lowpass_1pole(raw, 3400)


def gen_scan_beep() -> list[float]:
    dur = 0.22
    n = int(SR * dur)
    out = []
    for i in range(n):
        t = i / SR
        f = 1760.0 if t < 0.08 else 2349.32
        e = env_ad(t, 0.004, 0.04) if t < 0.08 else env_ad(t - 0.08, 0.004, 0.06)
        out.append((math.sin(2 * math.pi * f * t) + 0.15 * math.sin(6 * math.pi * f * t)) * e)
    return out


def gen_shutter() -> list[float]:
    dur = 0.18
    n = int(SR * dur)
    rng = random.Random(512)
    raw = []
    for i in range(n):
        t = i / SR
        c1 = rng.uniform(-1, 1) * env_ad(t, 0.001, 0.012)
        c2 = rng.uniform(-1, 1) * env_ad(t - 0.055, 0.001, 0.018) * 0.85
        mech = math.sin(2 * math.pi * 1450 * t) * env_ad(t, 0.001, 0.008) * 0.4
        raw.append(c1 + c2 + mech)
    return lowpass_1pole(raw, 4800)


def gen_ding() -> list[float]:
    dur = 0.65
    n = int(SR * dur)
    out = []
    # Clean bright bell (A5 + harmonics)
    for i in range(n):
        t = i / SR
        s = (
            1.0 * math.sin(2 * math.pi * 1046.50 * t) * env_ad(t, 0.003, 0.22)
            + 0.45 * math.sin(2 * math.pi * 2093.00 * t) * env_ad(t, 0.002, 0.13)
            + 0.22 * math.sin(2 * math.pi * 3135.96 * t) * env_ad(t, 0.001, 0.07)
        )
        out.append(s)
    return out


def gen_chime_success() -> list[float]:
    dur = 0.72
    n = int(SR * dur)
    out = [0.0] * n
    # Uplifting major triad arpeggio (C6 - E6 - G6)
    notes = [(0.0, 1046.50, 0.20), (0.075, 1318.51, 0.22), (0.15, 1567.98, 0.30)]
    for st, freq, dec in notes:
        for i in range(n):
            t = i / SR - st
            if t < 0:
                continue
            tone = math.sin(2 * math.pi * freq * t) + 0.28 * math.sin(4 * math.pi * freq * t)
            out[i] += tone * env_ad(t, 0.004, dec)
    return out


def gen_coin_sparkle() -> list[float]:
    dur = 0.48
    n = int(SR * dur)
    out = [0.0] * n
    # Crisp 2-step sparkle (B5 -> E6 -> B6 shimmer)
    notes = [(0.0, 1174.66, 0.09), (0.065, 1760.00, 0.22), (0.12, 2349.32, 0.18)]
    for st, freq, dec in notes:
        for i in range(n):
            t = i / SR - st
            if t < 0:
                continue
            tone = math.sin(2 * math.pi * freq * t) + 0.2 * math.sin(3 * math.pi * freq * t)
            out[i] += tone * env_ad(t, 0.003, dec)
    return out


def gen_alert_warn() -> list[float]:
    dur = 0.38
    n = int(SR * dur)
    out = [0.0] * n
    # Double amber caution ping (F5 -> F5)
    for st in (0.0, 0.14):
        for i in range(n):
            t = i / SR - st
            if t < 0 or t > 0.13:
                continue
            tone = math.sin(2 * math.pi * 698.46 * t) + 0.3 * math.sin(2 * math.pi * 1396.91 * t)
            out[i] += tone * env_ad(t, 0.004, 0.05)
    return out


def gen_error_buzz() -> list[float]:
    dur = 0.34
    n = int(SR * dur)
    out = [0.0] * n
    # Subtle low double-step downward alert (not harsh)
    notes = [(0.0, 210.0, 0.09), (0.12, 165.0, 0.14)]
    for st, freq, dec in notes:
        for i in range(n):
            t = i / SR - st
            if t < 0:
                continue
            s = (
                math.sin(2 * math.pi * freq * t)
                + 0.4 * math.sin(2 * math.pi * freq * 1.5 * t)
                + 0.25 * math.sin(2 * math.pi * freq * 2.0 * t)
            )
            out[i] += math.tanh(s) * env_ad(t, 0.005, dec)
    return lowpass_1pole(out, 1100)


def gen_tick() -> list[float]:
    dur = 0.06
    n = int(SR * dur)
    out = []
    for i in range(n):
        t = i / SR
        s = math.sin(2 * math.pi * 1850 * t) * env_ad(t, 0.001, 0.008)
        s += math.sin(2 * math.pi * 3400 * t) * env_ad(t, 0.0008, 0.004) * 0.5
        out.append(s)
    return out


def gen_heartbeat() -> list[float]:
    dur = 0.65
    n = int(SR * dur)
    out = [0.0] * n
    # Warm lub-dub double thump
    beats = [(0.0, 72.0, 1.0, 0.075), (0.19, 58.0, 0.72, 0.095)]
    for st, f0, amp, dec in beats:
        phase = 0.0
        for i in range(n):
            t = i / SR - st
            if t < 0:
                continue
            freq = f0 + 35.0 * math.exp(-t * 25.0)
            phase += 2 * math.pi * freq / SR
            out[i] += math.sin(phase) * amp * env_ad(t, 0.008, dec)
    return out


def gen_glitch_short() -> list[float]:
    dur = 0.16
    n = int(SR * dur)
    rng = random.Random(909)
    out = []
    for i in range(n):
        t = i / SR
        gate = 1.0 if ((i // 420) % 2 == 0) else 0.15
        f = 180 + ((i // 700) * 310) % 1600
        sq = 1.0 if math.sin(2 * math.pi * f * t) >= 0 else -1.0
        nz = rng.uniform(-0.6, 0.6)
        env = env_ad(t, 0.002, 0.065)
        out.append((sq * 0.55 + nz * 0.45) * gate * env)
    return lowpass_1pole(out, 4200)


def main():
    catalog = [
        # Transisi & Impact (4)
        ("whoosh-soft.wav", gen_whoosh(0.36, 180, 1850, 11), 0.75),
        ("whoosh-fast.wav", gen_whoosh(0.22, 240, 3200, 22), 0.80),
        ("riser-short.wav", gen_riser_short(), 0.78),
        ("boom-sub.wav", gen_boom_sub(), 0.85),
        # UI, Chat & Kantor (6)
        ("pop.wav", gen_pop(), 0.82),
        ("pop-wa.wav", gen_pop_wa(), 0.80),
        ("click.wav", gen_click(), 0.80),
        ("key-type.wav", gen_key_type(), 0.72),
        ("scan-beep.wav", gen_scan_beep(), 0.72),
        ("shutter.wav", gen_shutter(), 0.78),
        # Status & Angka (5)
        ("ding.wav", gen_ding(), 0.80),
        ("chime-success.wav", gen_chime_success(), 0.78),
        ("coin-sparkle.wav", gen_coin_sparkle(), 0.78),
        ("alert-warn.wav", gen_alert_warn(), 0.75),
        ("error-buzz.wav", gen_error_buzz(), 0.78),
        # Psikologi & Tempo (3)
        ("tick.wav", gen_tick(), 0.75),
        ("heartbeat.wav", gen_heartbeat(), 0.85),
        ("glitch-short.wav", gen_glitch_short(), 0.72),
    ]
    for name, samples, peak in catalog:
        p = write_wav(name, samples, peak)
        print(f"[SFX] Generated {os.path.basename(p)} ({len(samples) / SR:.2f}s)")
    print(f"[SFX] Done! {len(catalog)} SFX files ready in {SFX_DIR}")


if __name__ == "__main__":
    main()
