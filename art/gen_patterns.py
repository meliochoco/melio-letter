"""봉투 패턴 타일(SVG)과 편지지(SVG)를 만든다.  python art/gen_patterns.py
결과: public/assets/patterns/*.svg (400x400 이음매 없는 타일), public/assets/papers/*.svg (900x1260)
직접 만든 그림으로 바꾸려면 이 스크립트를 쓰지 않고 같은 이름의 파일만 덮어써도 된다."""
import math, random
from pathlib import Path

ROOT = Path(__file__).parent.parent / "public" / "assets"
PAT, PAP = ROOT / "patterns", ROOT / "papers"
for d in (PAT, PAP): d.mkdir(parents=True, exist_ok=True)

BURG, FOREST, IVORY, GOLD, WALNUT, ROSE = "#70242B", "#263E32", "#F4E9D2", "#C5A167", "#513528", "#C89389"
P = lambda x: f"{x:.1f}"


def g(inner, x=0, y=0, s=1, r=0, extra=""):
    return f'<g transform="translate({P(x)} {P(y)}) rotate({P(r)}) scale({s:.3f})" {extra}>{inner}</g>'


def path(d, fill="none", stroke="none", w=1, extra=""):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" {extra}/>'


def leaf(L=40, W=13, col=FOREST, light="#5d7a5c", ink="#1c2c22"):
    d = f"M0 0C{L*.25} {-W} {L*.7} {-W} {L} 0C{L*.7} {W} {L*.25} {W} 0 0Z"
    half = f"M0 0C{L*.25} {-W} {L*.7} {-W} {L} 0Z"
    v = "".join(f"M{P(L*k)} 0L{P(L*k+L*.13)} {P(-W*.5)}M{P(L*k)} 0L{P(L*k+L*.13)} {P(W*.5)}" for k in (.2, .36, .52, .68))
    return path(d, col) + path(half, light, extra='opacity=".55"') + path(f"M0 0L{L} 0{v}", stroke=ink, w=.9, extra='opacity=".7"')


def cherry():
    def ball(x, y, r):
        return (f'<circle cx="{x}" cy="{y}" r="{r}" fill="#8d1f2b"/>'
                + path(f"M{x-r} {y}A{r} {r} 0 0 0 {x+r} {y}A{r*1.15:.1f} {r*.8:.1f} 0 0 1 {x-r} {y}Z", "#5c121d", extra='opacity=".75"')
                + path(f"M{x-r*.62:.1f} {y-r*.12:.1f}Q{x-r*.55:.1f} {y-r*.62:.1f} {x-r*.05:.1f} {y-r*.68:.1f}", stroke="#f0c3b4", w=2.6, extra='opacity=".9"')
                + "".join(path(f"M{x+r*k:.1f} {y+r*.35:.1f}l{-r*.18:.1f} {r*.38:.1f}", stroke="#3f0b14", w=.9, extra='opacity=".6"') for k in (.1, .32, .54)))
    stems = path("M-20 20C-16 -8 -4 -28 12 -42M22 26C24 0 20 -22 12 -42", stroke="#4b4a26", w=2.6) + path("M8 -44l9 3", stroke=WALNUT, w=5)
    return stems + g(leaf(44, 13), 12, -42, 1, 22) + g(leaf(30, 9, "#3b5a41"), 10, -42, 1, 168) + ball(-21, 32, 15.5) + ball(22, 39, 16.5)


def rose(seed=1, base=("#7d2831", "#97404a", "#b0626a", "#c98a89", "#dba9a2")):
    r = random.Random(seed); out = ""
    for a in (28, 152, 268): out += g(leaf(38, 14), 0, 0, 1, a, "") .replace("translate(0.0 0.0)", f"translate({P(math.cos(math.radians(a))*32)} {P(math.sin(math.radians(a))*32)})")
    rings = [(46, 6, 3), (37, 5, 2), (28, 5, 1), (19, 4, 0), (11, 3, 1)]
    for k, (R, n, c) in enumerate(rings):
        off = r.uniform(0, 6)
        for i in range(n):
            a = off + i * 2 * math.pi / n; w = math.pi / n * 1.45
            pts = [(R * .25, a), (R * .9, a - w), (R * r.uniform(1.0, 1.1), a - w * .45), (R * r.uniform(.94, 1.02), a), (R * r.uniform(1.0, 1.1), a + w * .45), (R * .9, a + w)]
            q = [(rr * math.cos(t), rr * math.sin(t)) for rr, t in pts]
            d = f"M{P(q[0][0])} {P(q[0][1])}C{P(q[1][0]*.8)} {P(q[1][1]*.8)} {P(q[1][0])} {P(q[1][1])} {P(q[2][0])} {P(q[2][1])}Q{P(q[3][0])} {P(q[3][1])} {P(q[4][0])} {P(q[4][1])}C{P(q[5][0])} {P(q[5][1])} {P(q[5][0]*.8)} {P(q[5][1]*.8)} {P(q[0][0])} {P(q[0][1])}Z"
            out += path(d, base[min(c + (i % 2), 4)], base[0], 1.1)
            e = f"M{P(q[2][0]*.95)} {P(q[2][1]*.95)}Q{P(q[3][0]*.95)} {P(q[3][1]*.95)} {P(q[4][0]*.95)} {P(q[4][1]*.95)}"
            out += path(e, stroke=base[4], w=1.6, extra='opacity=".75"')
            for h in (-.25, 0, .25):
                out += path(f"M{P(R*.5*math.cos(a+w*h))} {P(R*.5*math.sin(a+w*h))}L{P(R*.78*math.cos(a+w*h))} {P(R*.78*math.sin(a+w*h))}", stroke=base[0], w=.7, extra='opacity=".55"')
    return out + path("M-5 1C-5 -6 5 -6 5 0C5 5 -2 5 -2 1C-2 -2 2 -2 2 0", stroke=base[0], w=1.6)


def bud():
    return g(leaf(26, 8), 0, 8, 1, 35) + g(leaf(26, 8, "#3b5a41"), 0, 8, 1, 145) + path("M-11 6C-15 -12 -4 -20 0 -22C6 -19 15 -10 11 6C6 13 -6 13 -11 6Z", "#97404a", "#7d2831", 1) + path("M-2 -20C-9 -8 -4 6 3 10C10 0 8 -12 -2 -20Z", "#c98a89", "#7d2831", .9) + path("M-9 7Q0 16 9 7L4 15H-4Z", FOREST)


def fir(seed=2, dark="#22392d", mid="#38573f", light="#6f8a64", deco=True, star=GOLD):
    r = random.Random(seed); o = path("M-5 44h10v14h-10z", "#5a3b2b") + path("M-3 45v12M1 45v12", stroke="#33201a", w=1)
    tiers = [(44, 40, 14), (31, 34, -2), (17, 27, -17), (3, 20, -31), (-11, 13, -45)]
    for y, w, top in tiers:
        n = max(4, int(w / 5)); pts = f"M0 {top-14}"
        pts += f"Q{w*.35:.1f} {y-14} {w} {y}"
        for i in range(n):
            x1 = w - (i + .5) * 2 * w / n; x2 = w - (i + 1) * 2 * w / n
            pts += f"L{P(x1)} {P(y-6-r.uniform(0,3))}L{P(x2)} {P(y+3*math.sin(math.pi*(i+1)/n)+r.uniform(-1,1))}"
        pts += f"Q{-w*.35:.1f} {y-14} 0 {top-14}Z"
        o += path(pts, dark)
        for i in range(int(w * 1.1)):
            t = r.uniform(-1, 1); yy = r.uniform(.25, .95); x = t * w * yy * .85; Y = top - 14 + (y - top + 10) * yy
            o += path(f"M{P(x)} {P(Y)}l{P(t*5+r.uniform(-1,1))} {P(r.uniform(4,7))}", stroke=r.choice([mid, mid, light]), w=1.1)
    if deco:
        for x, y, c in [(-14, -14, "#a5343c"), (10, -3, GOLD), (-5, 7, IVORY), (21, 21, "#a5343c"), (-24, 24, GOLD), (2, 29, "#a5343c"), (4, -30, IVORY), (-34, 41, IVORY), (32, 40, GOLD)]:
            o += f'<circle cx="{x}" cy="{y}" r="3.1" fill="{c}"/><circle cx="{x-1}" cy="{y-1}" r=".9" fill="#fff" opacity=".7"/>'
    if star:
        o += path("M" + "L".join(f"{P((9 if k%2==0 else 3.8)*math.sin(k*math.pi/5))} {P(-60-(9 if k%2==0 else 3.8)*math.cos(k*math.pi/5))}" for k in range(10)) + "Z", star, "#8a6a35", .8)
    return o


def flake(col=IVORY, w=2, kind=0):
    arm = "M0 0V-40"
    sp = [(-14, 8), (-24, 12), (-33, 7)] if kind == 0 else [(-18, 13), (-30, 9)]
    for y, l in sp: arm += f"M0 {y}l{-l*.72:.1f} {-l*.62:.1f}M0 {y}l{l*.72:.1f} {-l*.62:.1f}"
    if kind == 1: arm += "M-7 -7L0 -15L7 -7"
    o = "".join(f'<path d="{arm}" transform="rotate({a})"/>' for a in range(0, 360, 60))
    dots = "".join(f'<circle cx="0" cy="-43" r="{w*.95:.1f}" transform="rotate({a})" fill="{col}" stroke="none"/>' for a in range(0, 360, 60))
    return f'<g fill="none" stroke="{col}" stroke-width="{w}" stroke-linecap="round">{o}{dots}</g><circle r="3.4" fill="{col}"/>'


def bow(a="#8d2f39", b="#5c1a23", c="#c06a6d", line="#3f0f18"):
    L = "M0 0C-14 -24 -48 -30 -50 -9C-52 14 -18 16 0 0Z"
    t = "M-2 2C-10 18 -20 30 -32 44L-22 42L-17 52C-8 36 0 20 4 4Z"
    half = path(t, a, line, 1) + path("M-4 8C-10 22 -18 34 -24 42", stroke=b, w=2.4, extra='opacity=".7"') + path(L, a, line, 1) + path("M-6 -3C-20 -17 -40 -18 -42 -8C-42 3 -20 6 -6 -1Z", b) + path("M-10 -13C-22 -23 -40 -24 -45 -13", stroke=c, w=2.6, extra='opacity=".85"') + path("M-6 1C-20 9 -34 10 -44 3M-5 0C-14 5 -24 6 -30 4", stroke=line, w=.8, extra='opacity=".6"')
    return half + f'<g transform="scale(-1 1)">{half}</g>' + path("M-8 -8C-4 -11 4 -11 8 -8C10 -2 10 4 8 8C4 11 -4 11 -8 8C-10 3 -10 -3 -8 -8Z", a, line, 1) + path("M-4 -8C-5 -2 -5 3 -4 8M2 -9C1 -3 1 3 2 9", stroke=b, w=1.5) + path("M5 -6C6 -2 6 2 5 5", stroke=c, w=1.6)


def mushroom(cap="#8d2f39", capd="#5f1a24", stem="#ead9b8", ink="#3a231b", tall=0):
    o = path(f"M-11 4C-9 20 -13 32 -16 {44+tall}Q0 {51+tall} 16 {44+tall}C12 32 9 20 11 4Z", stem, ink, 1.4)
    o += "".join(path(f"M{x} {y+tall*.5:.0f}q{q} 8 {q*.6} {h}", stroke=ink, w=.8, extra='opacity=".6"') for x, y, q, h in [(-7, 16, -1, 22), (-2, 22, 1, 20), (4, 14, 1, 26), (8, 24, 1.5, 16)])
    o += path("M-13 12Q0 20 13 12L11 6H-11Z", "#dcc59c", ink, 1.1)
    o += path("M-44 2C-30 14 30 14 44 2C28 -4 -28 -4 -44 2Z", "#e6cfa6", ink, 1.2)
    o += path("".join(f"M{P(x*.42)} 1L{x} {P(7.5-abs(x)*.11)}" for x in range(-36, 37, 6)), stroke=ink, w=.8, extra='opacity=".7"')
    o += path("M-46 2C-46 -30 -22 -46 0 -46C22 -46 46 -30 46 2C30 -8 -30 -8 -46 2Z", cap, ink, 1.5)
    o += path("M46 2C46 -22 34 -38 16 -44C30 -30 32 -14 24 -4C32 -4 40 -2 46 2Z", capd, extra='opacity=".75"')
    for x, y, rx, ry, a in [(-24, -17, 6.5, 5, -20), (-6, -32, 7, 5, 0), (4, -14, 6, 4.4, 0), (22, -26, 5.6, 4.6, 25), (31, -10, 4.4, 3.8, 20), (-12, -11, 3, 2.2, 0), (-32, -6, 3.4, 2.8, -20)]:
        o += f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{IVORY}" stroke="{ink}" stroke-width=".8" transform="rotate({a} {x} {y})"/>'
    return o


def sprig(n=9, L=70, berries=True, col="#34523d", dark="#22392d"):
    o = path(f"M0 0Q{L*.5} -6 {L} 0", stroke=WALNUT, w=2)
    for i in range(n * 3):
        x = L * (i + 1) / (n * 3 + 1); y = -12 * (x / L) * (1 - x / L)
        l = 17 * (1 - .55 * x / L)
        for s in (-1, 1): o += path(f"M{P(x)} {P(y)}l{P(l*.62)} {P(s*l*.7)}", stroke=col if i % 2 else dark, w=1.7)
    if berries: o += "".join(f'<circle cx="{x}" cy="{y}" r="5" fill="#8d1f2b" stroke="#3f0b14" stroke-width=".8"/><circle cx="{x-1.6}" cy="{y-1.6}" r="1.3" fill="#f0c3b4"/>' for x, y in [(4, 5), (-4, -3), (7, -6)])
    return o


def tile(items, bg, extra="", T=400):
    """가장자리에 걸친 그림은 반대편에도 그려 이음매를 없앤다"""
    o = ""
    for art, x, y, s, r in items:
        for dx in (-T, 0, T):
            for dy in (-T, 0, T):
                if -70 * s < x + dx < T + 70 * s and -70 * s < y + dy < T + 70 * s: o += g(art, x + dx, y + dy, s, r)
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{T}" height="{T}" viewBox="0 0 {T} {T}"><rect width="{T}" height="{T}" fill="{bg}"/>{extra}{o}</svg>'


def specks(col, n, seed, T=400, r=(.5, 1.4), op=.5):
    q = random.Random(seed)
    return "".join(f'<circle cx="{P(q.uniform(3,T-3))}" cy="{P(q.uniform(3,T-3))}" r="{q.uniform(*r):.2f}" fill="{col}" opacity="{op*q.uniform(.4,1):.2f}"/>' for _ in range(n))


def weave(bg, bands, T=400, twill="#000"):
    """bands: (위치, 폭, 색, 불투명도). 가로·세로로 교차시키고 능직 사선을 얹는다"""
    o = f'<rect width="{T}" height="{T}" fill="{bg}"/>'
    for p, w, c, a in bands: o += f'<rect x="{p}" width="{w}" height="{T}" fill="{c}" opacity="{a}"/>'
    for p, w, c, a in bands: o += f'<rect y="{p}" height="{w}" width="{T}" fill="{c}" opacity="{a*.82:.2f}"/>'
    o += f'<defs><pattern id="t" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M-1 1L1 -1M0 5L5 0M4 6L6 4" stroke="{twill}" stroke-width="1.1" opacity=".17"/><path d="M-1 3.5L3.5 -1M1.5 6L6 1.5" stroke="#fff" stroke-width=".8" opacity=".07"/></pattern></defs><rect width="{T}" height="{T}" fill="url(#t)"/>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{T}" height="{T}" viewBox="0 0 {T} {T}">{o}</svg>'


def save(d, name, s): (d / f"{name}.svg").write_text(s, encoding="utf8"); print(name, len(s) // 1024, "KB")


HALF = [(100, 100), (300, 300)]; ALT = [(300, 100), (100, 300)]
save(PAT, "burgundy-check", weave("#efe0c6", [(b, 40, BURG, .78) for b in range(0, 400, 80)]))
save(PAT, "green-tartan", weave("#2b4537", sum([[(b + 0, 46, "#142219", .62), (b + 70, 10, "#8d2f39", .9), (b + 88, 4, GOLD, .9), (b + 100, 46, "#142219", .55), (b + 160, 4, IVORY, .8), (b + 174, 12, "#8d2f39", .75)] for b in (0, 200)], [])))
stripes = "".join(f'<rect x="{x}" width="25" height="400" fill="#8b2a32"/><rect x="{x+30}" width="2.4" height="400" fill="#8b2a32" opacity=".7"/><rect x="{x+42}" width="2.4" height="400" fill="#8b2a32" opacity=".7"/>' for x in range(0, 400, 50))
save(PAT, "red-stripe", tile([], "#f2e6cd", stripes + specks("#513528", 60, 3, op=.25)))
save(PAT, "cherry", tile([(cherry(), x, y, .84, r) for (x, y), r in zip(HALF, (-8, 10))] + [(cherry(), x, y, .84, r) for (x, y), r in zip(ALT, (14, -14))] + [(bow(), x, y, .3, 0) for x, y in [(0, 0), (200, 200), (200, 0), (0, 200)]], "#f3e7cf", specks(ROSE, 70, 4, op=.6)))
save(PAT, "rose", tile([(rose(1), 100, 96, 1.12, 0), (rose(5, ("#7a4a2d", "#a9763f", "#c5a167", "#dcc08c", "#ecd9b2")), 306, 292, 1.0, 40), (rose(9), 306, 78, .72, 80), (rose(12), 96, 302, .82, 10), (bud(), 204, 180, .95, 20), (bud(), 206, 12, .85, 160), (bud(), 14, 196, .85, -60), (g(leaf(40, 12)), 176, 330, 1, 60), (g(leaf(40, 12)), 370, 180, 1, 210), (g(leaf(34, 10, "#3b5a41")), 210, 110, 1, -40)], "#ecdcc0", specks("#97404a", 90, 6, op=.5)))
save(PAT, "tree", tile([(fir(2), 100, 104, 1.12, 0), (fir(4), 300, 304, 1.12, 0), (fir(6, deco=False), 300, 100, .74, 0), (fir(8, deco=False), 100, 300, .74, 0)], "#ead9b9", specks("#8d2f39", 46, 7, r=(1, 2.2), op=.8) + specks("#fff", 70, 8, r=(1, 2.4), op=.9)))
save(PAT, "snowflake", tile([(flake(IVORY, 2.1), 100, 100, 1.25, 0), (flake(IVORY, 2.1, 1), 300, 300, 1.25, 0), (flake(GOLD, 2.4, 1), 300, 100, .68, 15), (flake(GOLD, 2.4), 100, 300, .68, 15)], "#2c4639", specks(IVORY, 90, 9, r=(.8, 2.1), op=.8)))
save(PAT, "bow", tile([(bow(), x, y, .92, r) for (x, y), r in zip(HALF + ALT, (-6, 6, 8, -8))] + [(g(f'<circle r="3" fill="{BURG}"/>' + "".join(f'<circle cx="{8*math.cos(a)}" cy="{8*math.sin(a)}" r="2" fill="{ROSE}"/>' for a in (0, 1.57, 3.14, 4.71))), x, y, 1, 0) for x, y in [(0, 0), (200, 200), (200, 0), (0, 200)]], "#ecd3c6", specks(BURG, 40, 10, op=.3)))
save(PAT, "mushroom", tile([(mushroom(), 100, 100, 1.05, -5), (mushroom("#7a5235", "#513528", tall=6), 300, 302, .95, 7), (mushroom("#c5a167", "#93703a"), 302, 94, .7, 10), (mushroom("#8d2f39", "#5f1a24", tall=12), 98, 304, .72, -8), (sprig(6, 50, False), 180, 200, .8, 20), (sprig(6, 50, False), 10, 14, .8, 200), (sprig(6, 50, False), 205, 10, .7, -30), (sprig(6, 50, False), 10, 210, .7, 140)], "#e9dbbd", specks(WALNUT, 70, 11, op=.5)))
q = random.Random(5); fib = "".join(path(f"M{P(q.uniform(6,390))} {P(q.uniform(6,390))}q{P(q.uniform(-9,9))} {P(q.uniform(-5,5))} {P(q.uniform(-16,16))} {P(q.uniform(-9,9))}", stroke=q.choice(["#7d5a38", "#e2c8a0", "#94704a"]), w=.8, extra=f'opacity="{q.uniform(.25,.7):.2f}"') for _ in range(260))
save(PAT, "kraft", tile([], "#bf9a6b", fib + specks("#5d3f25", 120, 12, op=.6)))

# ───────── 편지지 ─────────
W, H = 900, 1260


def paper(name, base, art="", age=.5):
    s = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><defs><radialGradient id="a" cx=".5" cy=".46" r=".78"><stop offset=".55" stop-color="#b98b52" stop-opacity="0"/><stop offset="1" stop-color="#9a6a35" stop-opacity="{.42*age:.2f}"/></radialGradient><radialGradient id="b"><stop offset="0" stop-color="#a87440" stop-opacity="{.2*age:.2f}"/><stop offset=".5" stop-color="#a87440" stop-opacity="{.07*age:.2f}"/><stop offset="1" stop-color="#a87440" stop-opacity="0"/></radialGradient></defs><rect width="{W}" height="{H}" fill="{base}"/><rect width="{W}" height="{H}" fill="url(#a)"/><circle cx="800" cy="130" r="150" fill="url(#b)"/><circle cx="90" cy="1130" r="190" fill="url(#b)"/>{art}</svg>'''
    save(PAP, name, s)


def frame(m, col, w, op=1): return f'<rect x="{m}" y="{m}" width="{W-2*m}" height="{H-2*m}" fill="none" stroke="{col}" stroke-width="{w}" opacity="{op}"/>'


corner = lambda s: g(s, 0, 0) + g(s, W, 0, 1, 0, "").replace("scale(1.000)", "scale(-1 1)") + g(s, 0, H).replace("scale(1.000)", "scale(1 -1)") + g(s, W, H).replace("scale(1.000)", "scale(-1 -1)")
paper("ivory", "#f1e3c6", g(sprig(9, 90), 450, 62, .62, 0) + g(sprig(9, 90), 450, 62, .62, 180) + frame(34, "#8a6a42", 1.4, .55), 1.15)
ck, s = "", 30
for i in range(0, W // s):
    for j in range(0, H // s):
        if i < 2 or j < 2 or i >= W // s - 2 or j >= H // s - 2:
            a = (.82 if i % 2 == 0 and j % 2 == 0 else .42 if (i + j) % 2 else 0)
            if a: ck += f'<rect x="{i*s}" y="{j*s}" width="{s}" height="{s}" fill="#9a2f38" opacity="{a}"/>'
paper("check", "#f6ecd8", ck + frame(66, "#9a2f38", 2.2, .85) + frame(73, "#9a2f38", .9, .7), .35)
trees = "<defs>" + "".join(f'<g id="f{k}">{fir(20 + k, deco=k == 0)}</g>' for k in (0, 1)) + "</defs>" + "".join(g(f'<use href="#f{i % 2}"/>', x, y, .42, 0) for i, (x, y) in enumerate([(60 + k * 97.5, 58) for k in range(9)] + [(60 + k * 97.5, 1206) for k in range(9)] + [(50, 155 + k * 105) for k in range(10)] + [(850, 155 + k * 105) for k in range(10)]))
paper("tree", "#f3e8d0", trees + frame(96, FOREST, 1.4, .6), .4)
cl = g(rose(1), 88, 88, 1.15) + g(rose(12), 182, 62, .68) + g(rose(9), 62, 180, .7) + g(bud(), 252, 50, .8, 80) + g(bud(), 48, 254, .8, 5) + g(leaf(46, 13), 215, 76, 1, 12) + g(leaf(46, 13), 76, 212, 1, 80)
paper("flower", "#f0e1c6", frame(44, "#8a5a4a", 1.6, .6) + frame(52, "#8a5a4a", .8, .6) + corner(cl), .9)
q = random.Random(3); fl = ""; pts = []
while len(pts) < 34:
    x, y = q.uniform(20, 880), q.uniform(20, 1240); e = min(x, W - x, y * .8, (H - y) * .8)
    if e > 150 and q.random() < .8 or any(math.hypot(x - a, y - b) < 105 for a, b in pts): continue
    pts.append((x, y)); fl += g(flake("#5f7f78", 2.2, len(pts) % 2), x, y, q.uniform(.45, .95), q.uniform(0, 60), f'opacity="{.6 if e < 110 else .22}"')
paper("snow", "#eef0e6", fl, .22)
paper("lined", "#f5ebd4", "".join(f'<path d="M60 {y}H840" stroke="#7f98a0" stroke-width="1.5" opacity=".6"/>' for y in range(254, 1200, 58)) + '<path d="M104 0V1260M110 0V1260" stroke="#a5484c" stroke-width="1.3" opacity=".55"/>', .45)
paper("dot", "#f4e9d2", "".join(f'<circle cx="{x}" cy="{y}" r="2.3" fill="#8a6a42" opacity=".42"/>' for x in range(45, 880, 45) for y in range(45, 1240, 45)), .3)
paper("plain", "#f7efdf", "", .22)

# ───────── 방 벽지 (블렌더 전용) ─────────
ART = Path(__file__).parent / "tex"; ART.mkdir(exist_ok=True)
def clover(c, k=1):
    """멜리오 네잎 심볼"""
    return "".join(f'<ellipse cx="{x*k}" cy="{y*k}" rx="{rx*k}" ry="{ry*k}" fill="{c}"/>' for x, y, rx, ry in [(0, -15, 11, 9.5), (0, 15, 11, 9.5), (-17, 0, 10, 9.5), (17, 0, 10, 9.5)]) + f'<rect x="{-9*k}" y="{-9*k}" width="{18*k}" height="{18*k}" fill="{c}"/>'
ST = "".join(f'<rect x="{x}" width="100" height="400" fill="#4d1a21"/><path d="M{x} 0V400M{x+100} 0V400" stroke="#8a5a45" stroke-width="2" opacity=".6"/>' for x in (0, 200))
save(ART, "wallpaper", tile([(clover("#9a6a50"), x, y, .95, 0) for x, y in [(150, 100), (350, 300)]] + [(clover("#7a3f3c"), x, y, .55, 0) for x, y in [(150, 300), (350, 100), (50, 0), (50, 200), (250, 0), (250, 200)]], "#5a2028", ST))
