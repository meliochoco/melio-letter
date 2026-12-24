"""배경음악과 효과음을 전부 계산으로 합성한다. (외부 음원 없음)  python art/gen_audio.py
음악: 'O Tannenbaum' (전통 민요, 저작권 소멸) 의 멜로디를 재즈 왈츠로 직접 편곡.
결과: public/assets/sound/*.mp3  — 같은 이름으로 덮어쓰면 교체된다."""
import subprocess, tempfile, wave
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 44100; R = np.random.default_rng(7)
OUT = Path(__file__).parent.parent / "public/assets/sound"; OUT.mkdir(parents=True, exist_ok=True)
FF = str(Path(__file__).parent.parent.parent / "tools/ffmpeg-2025-09-18-git-c373636f55-essentials_build/bin/ffmpeg.exe")
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
T = lambda d: np.arange(int(d * SR)) / SR
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], "band", fs=SR, output="sos"), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, "low", fs=SR, output="sos"), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, "high", fs=SR, output="sos"), x)
noise = lambda n: R.normal(0, 1, n)


def save(name, x, peak=.8, kbps=96):
    x = np.asarray(x); x = x / np.abs(x).max() * peak
    if x.ndim == 1: x = x[:, None]
    f = tempfile.mktemp(".wav")
    with wave.open(f, "wb") as w: w.setnchannels(x.shape[1]); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes())
    subprocess.run([FF, "-y", "-loglevel", "error", "-i", f, "-b:a", f"{kbps}k", str(OUT / f"{name}.mp3")], check=True); Path(f).unlink()
    print(name, f"{len(x)/SR:.1f}s", (OUT / f"{name}.mp3").stat().st_size // 1024, "KB")


def ir(d, col, seed): r = np.random.default_rng(seed); t = T(d); return lp(r.normal(0, 1, len(t)) * np.exp(-t * 5.5 / d), col) * .02


# ───────── 악기 ─────────
def vibes(m, d, v):
    t = T(d + 1.6); f = hz(m); trem = 1 + .16 * np.sin(2 * np.pi * 4.6 * t)
    e = np.exp(-t * 1.9); x = np.sin(2 * np.pi * f * t) * e + .22 * np.sin(2 * np.pi * f * 3.98 * t) * np.exp(-t * 7) + .07 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t * 26)
    return x * trem * v * np.minimum(1, t / .003) * np.clip((d + 1.6 - t) / .3, 0, 1)
def piano(m, d, v):
    t = T(d + .7); f = hz(m); x = 0
    for k in range(1, 9): fk = f * k * np.sqrt(1 + .0004 * k * k); x = x + np.sin(2 * np.pi * fk * t + k) * np.exp(-t * (1.1 + .55 * k + m / 90)) / k ** (1.55 - .3 * v)
    ham = lp(noise(len(t)) * np.exp(-t * 90), 1400) * .25
    return (x + ham) * v * np.minimum(1, t / .002) * np.where(t < d, 1, np.exp(-(t - d) * 9))
def rhodes(m, d, v):
    t = T(d + .5); f = hz(m); x = np.sin(2 * np.pi * f * t + 1.1 * v * np.exp(-t * 3) * np.sin(2 * np.pi * f * t) + .25 * np.exp(-t * 12) * np.sin(2 * np.pi * f * 14 * t))
    return x * np.exp(-t * 1.5) * v * np.minimum(1, t / .006) * np.where(t < d, 1, np.exp(-(t - d) * 12))
def bass(m, d, v):
    n = int((d + .15) * SR); p = int(SR / hz(m)); buf = lp(R.uniform(-1, 1, p), 900) * 3; o = np.zeros(n)
    for i in range(0, n, p):
        k = min(p, n - i); o[i:i + k] = buf[:k]; buf = .996 * (.5 * buf + .5 * np.roll(buf, 1))
    t = np.arange(n) / SR; return (lp(o, 700) + .5 * np.sin(2 * np.pi * hz(m) * t) * np.exp(-t * 2.4)) * v * np.minimum(1, t / .006) * np.where(t < d, 1, np.exp(-(t - d) * 30))
def brush(d, v, seed): t = T(d); return bp(np.random.default_rng(seed).normal(0, 1, len(t)), 2200, 9000) * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.6 * v
def tap(v): t = T(.12); return bp(noise(len(t)), 1500, 7500) * np.exp(-t * 48) * v


def music():
    B = 60 / 86; bars = 32; L = int(bars * 3 * B * SR); mix = {k: np.zeros(L) for k in ("mel", "keys", "bass", "drum")}
    def put(tr, beat, x):
        i = int(beat * B * SR) % L; idx = (i + np.arange(len(x))) % L; np.add.at(mix[tr], idx, x)  # 끝 여운이 앞으로 이어져 매끄럽게 반복된다
    swing = lambda b: np.floor(b) + (.62 if abs(b % 1 - .5) < .01 else .72 if abs(b % 1 - .75) < .01 else b % 1)
    A = [(65, .75), (65, .25), (65, 1.5), (67, .5), (69, .75), (69, .25), (69, 1.5), (69, .5), (67, .5), (69, .5), (70, 1), (64, 1), (67, 1), (65, 1)]
    Br = [(72, .5), (69, .5), (74, 1.5), (72, .5), (72, .5), (70, .5), (70, 1.5), (70, .5), (70, .5), (67, .5), (72, 1.5), (70, .5), (70, .5), (69, .5), (69, 1)]
    form = [(A, 0), (A, 4), (Br, 8), (A, 12)]
    for ch in range(2):
        for ph, (mel, bar) in enumerate(form):
            b = (ch * 16 + bar) * 3
            pick = [(b - 1, 60, 1)] if mel is A else [(b - .5, 72, .5)]
            for m, d in mel: pick.append((b, m, d)); b += d
            for bb, m, d in pick:
                lay = R.uniform(0, .035); v = R.uniform(.8, 1)
                if ch == 0: put("mel", swing(bb) + lay, vibes(m + 12, d * B, .30 * v))
                else:
                    put("mel", swing(bb) + lay, piano(m + 12, d * B * .95, .34 * v))
                    if d >= 1: put("mel", swing(bb) + lay + .02, piano(m + 12 - R.choice([3, 4, 5]) if m != 64 else m + 5, d * B, .15))
                    if d >= 1.5 and R.random() < .75:
                        for j, q in enumerate([2, 4, 7]): put("mel", bb + .75 + j * .22, piano(m + 12 + q - (1 if q == 4 and m in (69, 74) else 0), .2, .13))
    V = {"F": [57, 60, 64, 67], "D7": [54, 60, 63, 69], "Gm": [58, 62, 65, 69], "C7": [58, 62, 64, 69], "F6": [57, 62, 65, 67], "Bb": [58, 62, 65, 69], "C7b": [58, 61, 64, 69], "Am": [55, 60, 64, 67], "Dm": [53, 57, 60, 64]}
    root = {"F": 41, "D7": 38, "Gm": 43, "C7": 36, "F6": 41, "Bb": 46, "C7b": 36, "Am": 45, "Dm": 38}
    pa = [("F", "Dm"), ("Am", "D7"), ("Gm", "C7"), ("F6", "C7b")]; pb = [("F", "Bb"), ("Gm", "Gm"), ("C7", "C7b"), ("F6", "D7")]; last = [("F", "Dm"), ("Am", "D7"), ("Gm", "C7"), ("F6", "F6")]
    prog = (pa + pa[:3] + [("F6", "F6")] + pb[:3] + [("F6", "C7")] + last) * 2
    for i, (c1, c2) in enumerate(prog):
        b = i * 3; nx = prog[(i + 1) % len(prog)][0]
        for c, bb, d in ((c1, b + (.62 if i % 2 else 1), .9), (c2, b + 2, .8)):
            for m in V[c]: put("keys", bb + R.uniform(0, .03), rhodes(m, d * B, .115 * R.uniform(.8, 1)))
        put("bass", b, bass(root[c1], 1.7 * B, .62))
        if i % 2 or R.random() < .5: put("bass", b + 2, bass(root[nx] + R.choice([-1, 1, 2]), .85 * B, .46))
        else: put("bass", b + 2, bass(root[c2] + (7 if root[c2] < 40 else 0), .85 * B, .44))
        put("drum", b + .05, brush(1.7 * B, .035, i)); put("drum", b + 1.9, brush(1.0 * B, .03, i + 99))
        for q, v in ((1, .10), (2, .085), (2.62, .04)): put("drum", b + q, tap(v * R.uniform(.7, 1.1)))
    room = [ir(1.7, 4200, s) for s in (1, 2)]; ch = []
    for s, (pm, pk) in enumerate(((.92, 1.08), (1.08, .92))):
        dry = mix["mel"] * pm + mix["keys"] * pk + mix["bass"] * .9 + mix["drum"]; wet = mix["mel"] * 1.0 + mix["keys"] * .6 + mix["drum"] * .5
        w = fftconvolve(np.concatenate([wet[-SR * 2:], wet]), room[s])[SR * 2:SR * 2 + L]; ch.append(dry + w * 1.4)
    x = np.stack(ch, 1); x = np.stack([lp(hp(x[:, k], 45), 6800) for k in (0, 1)], 1)
    i = np.arange(L); wow = 14 * np.sin(2 * np.pi * i / L * 30) + 5 * np.sin(2 * np.pi * i / L * 190)  # 낡은 음반의 미세한 흔들림
    x = np.stack([np.interp((i + wow) % L, np.arange(L), x[:, k]) for k in (0, 1)], 1); x = np.tanh(x * 1.1)
    cr = np.zeros(L); k = R.integers(0, L - 400, 330)
    for p in k: n = R.integers(20, 160); cr[p:p + n] += noise(n) * np.exp(-np.arange(n) / 22) * R.exponential(.012)
    hiss = bp(noise(L), 900, 6000) * .0016
    save("music", x + (hp(cr, 700) + hiss)[:, None], .72, 112)


def grains(d, n, lo, hi, env, size=(.002, .02), pw=2.2, seed=1):
    """종이처럼 잘게 구겨지는 소리: 짧은 잡음 알갱이를 무작위로 흩뿌린다"""
    r = np.random.default_rng(seed); L = int(d * SR); x = np.zeros(L + SR // 10)
    for _ in range(n):
        while True:
            p = r.random()
            if r.random() < env(p): break
        k = int(r.uniform(*size) * SR); i = int(p * (L - k)); x[i:i + k] += r.normal(0, 1, k) * np.exp(-np.arange(k) / k * 4) * r.random() ** pw
    return bp(x, lo, hi)


def sfx():
    bell = lambda c, w: (lambda p: np.exp(-((p - c) / w) ** 2))
    t = T(12); L = len(t); f = lp(noise(L), 220) * 1.4 * (1 + .35 * np.sin(2 * np.pi * t / 6) * np.sin(2 * np.pi * t / 4)); r = np.random.default_rng(3)
    for _ in range(120): i = r.integers(0, L - 3000); n = r.integers(60, 1500); f[i:i + n] += bp(r.normal(0, 1, n + 200), 900, 7500)[200:] * np.exp(-np.arange(n) / n * 6) * r.exponential(.55)
    k = SR; f[:k] = f[:k] * np.linspace(0, 1, k) + f[-k:] * np.linspace(1, 0, k); save("fire", f[:-k], .6, 64)
    x = grains(.55, 240, 900, 9500, bell(.4, .3), seed=2); b = brush(.5, .06, 1); x[:len(b)] += b; save("paper", x, .5)
    x = grains(.8, 420, 700, 8500, lambda p: .25 + .75 * np.exp(-((p - .75) / .16) ** 2), seed=4); i = int(.62 * SR); n = int(.1 * SR); x[i:i + n] += lp(noise(n), 500) * np.exp(-np.arange(n) / n * 5) * 3; save("fold", x, .6)
    a = grains(.17, 90, 1800, 9000, lambda p: p, (.001, .005), seed=5); b = tap(1.0); b[:2200] += lp(noise(2200), 420) * np.exp(-np.arange(2200) / 420) * 2.6; save("sticker", np.concatenate([a * .8, b * .9]), .5)
    save("peel", grains(.34, 260, 1500, 8500, lambda p: .3 + .7 * p, (.001, .006), 1.6, 6), .45)
    t = T(.75); save("ribbon", bp(noise(len(t)), 1800, 7000) * (np.exp(-((t - .22) / .12) ** 2) + .7 * np.exp(-((t - .52) / .09) ** 2)) * (1 + .5 * np.sin(2 * np.pi * 46 * t)), .32)
    t = T(1.1); th = np.sin(2 * np.pi * (70 - 25 * np.minimum(1, t * 8)) * t) * np.exp(-t * 15) * 1.6 + lp(noise(len(t)), 900) * np.exp(-t * 45) * 1.4
    sq = bp(noise(len(t)), 500, 2600) * np.exp(-((t - .34) / .13) ** 2) * .14; siz = hp(grains(1.0, 200, 3000, 11000, lambda p: np.exp(-p * 3), (.001, .004), 3, 8), 3000)[:len(t)] * .22; save("wax", th + sq + siz, .72)
    t = T(.4); save("stamp", np.sin(2 * np.pi * 95 * t) * np.exp(-t * 26) + lp(noise(len(t)), 1700) * np.exp(-t * 55), .65)
    x = grains(1.0, 520, 800, 8800, lambda p: .35 + .65 * np.sin(np.pi * p), (.002, .016), 2, 9); save("envelope", x, .55)
    save("pen", grains(.3, 120, 1800, 6500, bell(.5, .3), (.002, .01), 1.4, 10), .16)
    ch = np.zeros(int(3.2 * SR))
    for k, m in enumerate((84, 88, 91, 96)): y = vibes(m, 1.2, .3); i = int(k * .13 * SR); y = y[:len(ch) - i]; ch[i:i + len(y)] += y
    save("chime", ch + fftconvolve(ch, ir(1.7, 5000, 5))[:len(ch)] * 1.5, .5)


music(); sfx()
