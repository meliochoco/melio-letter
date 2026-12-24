"""빈티지 우표, 소인, 종이 결 이미지.  python art/gen_stamps.py
사진·렌더를 동판화처럼 굵기가 변하는 선으로 바꿔 한 가지 잉크로 찍는다."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps, ImageFilter
from scipy.ndimage import gaussian_filter

HERE = Path(__file__).parent; OUT = HERE.parent / "public/assets/stamps"; OUT.mkdir(parents=True, exist_ok=True)
OP = HERE.parent.parent / "melio_opera/img"; FB = Path.home() / "FontBase/Providers/Google"
FELL = next(iter(FB.glob("IMFell*SC*.ttf")), None) or next(FB.glob("IMFell*.ttf")); R = np.random.default_rng(4)
W, H, K = 300, 364, 3
IV = np.array([240, 228, 202.])


def cut(im, bg): im = im.convert("RGBA"); b = Image.new("RGBA", im.size, bg); b.alpha_composite(im); return b.convert("L")


def art(name):
    if name in ("m1", "m4"):
        im = Image.open(OP / f"{name}.webp").convert("RGBA"); s = 520 / max(im.size); im = im.resize((int(im.width * s), int(im.height * s)))
        c = Image.new("RGBA", (680, 700), (0, 0, 0, 0)); c.alpha_composite(im, ((680 - im.width) // 2, (700 - im.height) // 2 - 10)); a = np.asarray(c.getchannel("A")) / 255.
        g = np.asarray(ImageOps.autocontrast(cut(c, (128, 128, 128, 255)), cutoff=1)) / 255.; y, x = np.mgrid[0:700, 0:680]
        bg = .95 - .28 * np.clip(np.hypot((x - 340) / 470, (y - 330) / 480), 0, 1) ** 3; sh = gaussian_filter(np.roll(a, (18, 22), (0, 1)), 14) * .5
        return np.clip(np.where(a > .5, g * .85 + .08, bg - sh), 0, 1)
    src, box = {"tree": ("room-p.png", (150, 90, 930, 1400)), "cocoa": ("desk-p.png", (60, 235, 440, 626)), "deer": ("../tex/deer.png", (0, 90, 700, 811)), "tin": ("desk-p.png", (660, 150, 1060, 562))}[name]
    im = Image.open(HERE / "out" / src).convert("L").crop(box); im = ImageOps.fit(im, (680, 700)); return np.clip(np.asarray(ImageOps.equalize(im)) / 255. * .6 + np.asarray(ImageOps.autocontrast(im, cutoff=1)) / 255. * .5, 0, 1)


def engrave(L, ang, f=.105):
    h, w = L.shape; y, x = np.mgrid[0:h, 0:w]; L = gaussian_filter(L, 1.2); b = gaussian_filter(L, 9); wav = (b - .5) * 16
    def lines(a, fr): return .5 + .5 * np.sin((x * np.sin(a) + y * np.cos(a) + wav) * fr * 2 * np.pi)
    d = np.clip((lines(ang, f) - np.clip(L * 1.12 - .02, 0, 1)) * 5 + .5, 0, 1); d2 = np.clip((lines(ang + 1.15, f) - np.clip(L * 1.9 + .1, 0, 1)) * 5 + .5, 0, 1)
    edge = np.clip(np.hypot(*np.gradient(gaussian_filter(L, 1.6))) * 16 - .35, 0, 1); return np.maximum(np.maximum(d, d2 * .9), edge * .8)


def stamp(file, src, ink, top, val, ang):
    ink = np.array(ink, float); w, h = W * K, H * K; ip = Image.new("L", (w, h), 0); d = ImageDraw.Draw(ip); m = 48
    d.rectangle([m, m, w - m, h - m], outline=255, width=5); d.rectangle([m + 13, m + 13, w - m - 13, h - m - 13], outline=255, width=2)
    aw, ah = w - 2 * m - 60, h - 2 * m - 60 - 150; e = Image.fromarray((engrave(np.asarray(Image.fromarray((art(src) * 255).astype(np.uint8)).resize((aw, ah), Image.LANCZOS)) / 255., ang) * 255).astype(np.uint8)); ip.paste(e, (m + 30, m + 30))
    d.rectangle([m + 30, m + 30, m + 30 + aw, m + 30 + ah], outline=255, width=3); f1 = ImageFont.truetype(str(FELL), 74); f2 = ImageFont.truetype(str(FELL), 100); yy = m + 30 + ah + 75
    d.text((m + 36, yy + 4), top, font=f1, fill=255, anchor="lm"); d.text((w - m - 36, yy), val, font=f2, fill=255, anchor="rm")
    I = np.asarray(ip) / 255. * np.clip(1.02 - .22 * np.abs(gaussian_filter(R.normal(0, 1, (h, w)), 2) * 3), .5, 1)
    pap = IV + (gaussian_filter(R.normal(0, 1, (h, w)), 1.2) * 14 + gaussian_filter(R.normal(0, 1, (h, w)), 60) * 260)[..., None]; rgb = pap * (1 - I[..., None]) + ink * I[..., None]
    a = Image.new("L", (w, h), 255); q = ImageDraw.Draw(a); r = 11
    for i in range(13):
        for y in (0, h): x = w * i / 12; q.ellipse([x - r, y - r, x + r, y + r], fill=0)
    for i in range(16):
        for x in (0, w): y = h * i / 15; q.ellipse([x - r, y - r, x + r, y + r], fill=0)
    im = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).convert("RGBA"); im.putalpha(a); im.resize((W, H), Image.LANCZOS).save(OUT / f"{file}.webp", quality=88)


for a in [("mushroom", "m1", (122, 36, 44), "MELIO", "25", .12), ("tree", "tree", (34, 74, 56), "NOEL", "12", -.1), ("cocoa", "cocoa", (112, 66, 38), "COCOA", "5", .5), ("deer", "deer", (38, 58, 82), "WINTER", "24", 0), ("mushrooms", "m4", (150, 98, 38), "MELIO", "50", -.35), ("tin", "tin", (140, 74, 72), "SWEET", "10", .3)]: stamp(*a)


def ring_text(im, txt, cx, cy, r, font, a0, a1, flip=False):
    n = len(txt)
    for i, c in enumerate(txt):
        a = a0 + (a1 - a0) * (i + .5) / n; g = Image.new("L", (120, 120), 0); ImageDraw.Draw(g).text((60, 60), c, font=font, fill=255, anchor="mm")
        g = g.rotate(-np.degrees(a) + (180 if flip else 0), Image.BICUBIC); x, y = cx + r * np.sin(a), cy - r * np.cos(a); im.paste(255, (int(x - 60), int(y - 60)), g)


def worn(im, name, col, size):
    w, h = im.size; a = np.asarray(im.filter(ImageFilter.GaussianBlur(1.1))) / 255.; n = gaussian_filter(R.normal(0, 1, (h, w)), 3) * 7; n2 = gaussian_filter(R.normal(0, 1, (h, w)), 45) * 80
    a = np.clip((a - .32) * 3, 0, 1) * np.clip(.86 + .42 * n + .25 * n2, .12, 1) * .84; o = np.zeros((h, w, 4), np.uint8); o[..., :3] = col; o[..., 3] = (a * 255).astype(np.uint8); Image.fromarray(o).resize(size, Image.LANCZOS).save(OUT / f"{name}.webp", quality=90)


im = Image.new("L", (1300, 640), 0); d = ImageDraw.Draw(im); cx = cy = 320
for r, w in ((290, 9), (272, 3), (178, 4)): d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=255, width=w)
F = lambda s: ImageFont.truetype(str(FELL), s)
ring_text(im, "MELIO  POST  OFFICE", cx, cy, 224, F(70), -1.9, 1.9); ring_text(im, "SEOUL"[::-1], cx, cy, 226, F(64), np.pi - .62, np.pi + .62, True)
for y, t, s in ((-78, "DEC", 78), (2, "24", 116), (86, "2026", 74)): d.text((cx, cy + y), t, font=F(s), fill=255, anchor="mm")
for k in range(6):
    p = [(x, 130 + k * 76 + 22 * np.sin(x / 62)) for x in range(630, 1290, 4)]; d.line(p, fill=255, width=9, joint="curve")
worn(im, "postmark", (52, 38, 36), (650, 320))
im = Image.new("L", (1000, 420), 0); d = ImageDraw.Draw(im); d.rectangle([16, 16, 984, 404], outline=255, width=11); d.rectangle([38, 38, 962, 382], outline=255, width=4)
d.text((500, 150), "WITH LOVE", font=F(150), fill=255, anchor="mm"); d.text((500, 294), "CHRISTMAS  MAIL", font=F(84), fill=255, anchor="mm"); worn(im, "withlove", (126, 34, 42), (500, 210))

# 종이 결 (곱하기로 얹는 타일)
n = 512; r = R.normal(0, 1, (n, n)); g = lambda s, k: gaussian_filter(r, s, mode="wrap") / gaussian_filter(r, s, mode="wrap").std() * k
fib = np.zeros((n, n))
for _ in range(900):
    x, y, a = *R.uniform(0, n, 2), R.uniform(0, 6.3); c = R.uniform(-.06, .06); v = R.choice([-1, .8])
    for _ in range(R.integers(12, 46)): fib[int(y) % n, int(x) % n] = v; x += np.cos(a); y += np.sin(a); a += c
hgt = g(1.1, .5) + g(3, .6) + g(14, .35); sh = np.roll(hgt, 1, 0) + np.roll(hgt, 1, 1) - 2 * hgt
v = 243 + sh * 6.5 + g(26, 2.6) + gaussian_filter(fib, .6, mode="wrap") * 9
Image.fromarray(np.clip(np.stack([v + 2, v, v - 4], -1), 0, 255).astype(np.uint8)).save(OUT.parent / "paper-grain.webp", quality=82)
s = Image.new("RGB", (6 * 310, 740), (90, 60, 50))
for i, k in enumerate(["mushroom", "tree", "cocoa", "deer", "mushrooms", "tin"]): q = Image.open(OUT / f"{k}.webp"); s.paste(q, (i * 310, 5), q)
s.paste((214, 190, 150), (0, 380, 1860, 740))
for i, k in enumerate(["postmark", "withlove"]): q = Image.open(OUT / f"{k}.webp"); s.paste(q, (i * 700 + 20, 400), q)
s.paste(Image.open(OUT.parent / "paper-grain.webp"), (1300, 390)); s.save(HERE / "out/stamps.png")
