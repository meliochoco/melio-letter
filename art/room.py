"""크리스마스 방 3D 장면.  blender -b -P art/room.py -- <작업> [샘플수]
작업: test / stills / video / bows / save
결과는 art/out 에 PNG 로 저장되고, art/pack.py 가 웹용으로 변환한다."""
import bpy, math, random, json, sys, os
from mathutils import Vector, Matrix, Euler
from bpy_extras.object_utils import world_to_camera_view

ARGV = sys.argv[sys.argv.index("--") + 1:]
JOB = ARGV[0]; SPP = int(ARGV[1]) if len(ARGV) > 1 else 128
HERE = os.path.dirname(os.path.abspath(__file__)); TEX = os.path.join(HERE, "tex"); OUT = os.path.join(HERE, "out"); os.makedirs(OUT, exist_ok=True)
MUSH = os.environ.get("MELIO_MUSHROOM", os.path.join(HERE, "mushroom.blend"))  # 버섯 초콜릿 3D 원본
R = random.Random(12)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; COL = S.collection


def rgb(h, a=1):
    h = h.lstrip("#"); f = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (a,)


# ───────── 재질 ─────────
class M:
    """노드 연결을 짧게 쓰기 위한 도우미"""
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.n = s.t.nodes
        s.b = s.n.get("Principled BSDF"); s.o = s.n.get("Material Output")
    def add(s, kind, **kw):
        n = s.n.new("ShaderNode" + kind)
        for k, v in kw.items(): setattr(n, k, v)
        return n
    def link(s, a, b): s.t.links.new(a, b)
    def coord(s, scale=(1, 1, 1), kind="Object", rot=(0, 0, 0)):
        c = s.add("TexCoord"); m = s.add("Mapping"); m.inputs["Scale"].default_value = scale; m.inputs["Rotation"].default_value = rot
        s.link(c.outputs[kind], m.inputs[0]); return m.outputs[0]
    def noise(s, scale, detail=6, vec=None, dist=0, rough=.55):
        n = s.add("TexNoise"); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = detail; n.inputs["Distortion"].default_value = dist; n.inputs["Roughness"].default_value = rough
        if vec: s.link(vec, n.inputs["Vector"])
        return n.outputs["Fac"]
    def ramp(s, fac, stops):
        r = s.add("ValToRGB"); e = r.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for x, (p, c) in zip(e, stops): x.position = p; x.color = rgb(c) if isinstance(c, str) else (c, c, c, 1)
        s.link(fac, r.inputs[0]); return r.outputs[0]
    def bump(s, h, strength=.3, dist=.002):
        b = s.add("Bump"); b.inputs["Strength"].default_value = strength; b.inputs["Distance"].default_value = dist
        s.link(h, b.inputs["Height"]); s.link(b.outputs[0], s.b.inputs["Normal"])
    def set(s, **kw):
        for k, v in kw.items(): s.b.inputs[k.replace("_", " ")].default_value = v
        return s


def plain(name, col, rough=.5, metal=0, bump=0, bs=200, **kw):
    m = M(name); m.set(Base_Color=rgb(col), Roughness=rough, Metallic=metal, **kw)
    if bump: m.bump(m.noise(bs, vec=m.coord()), bump)
    return m.m


def wood(name, dark, mid, light, axis=(1, 12, 12), scale=3, rough=.38, plank=None):
    m = M(name); v = m.coord(axis)
    n = m.noise(scale, 9, v, 1.4, .62); c = m.ramp(n, [(.28, dark), (.5, mid), (.74, light)])
    fine = m.noise(scale * 14, 4, v); mix = m.add("Mix", data_type="RGBA", blend_type="MULTIPLY"); mix.inputs[0].default_value = .5
    m.link(c, mix.inputs[6]); m.link(m.ramp(fine, [(.3, .45), (.65, 1.0)]), mix.inputs[7]); out = mix.outputs[2]
    m.link(out, m.b.inputs["Base Color"]); m.set(Roughness=rough, Coat_Weight=.25, Coat_Roughness=.25)
    m.link(m.ramp(fine, [(.2, rough + .18), (.8, rough - .06)]), m.b.inputs["Roughness"]); m.bump(fine, .22, .0012); return m.m


def velvet(name, col, sheen=1.0):
    m = M(name); m.set(Base_Color=rgb(col), Roughness=.85, Sheen_Weight=sheen, Sheen_Roughness=.35, Sheen_Tint=rgb("#ffd9c9"))
    m.bump(m.noise(420, 3, m.coord()), .25, .001); return m.m


def image(name, file, scale=(1, 1, 1), rough=.7, bump=.1, kind="UV", mul=None):
    m = M(name); t = m.add("TexImage"); t.image = bpy.data.images.load(os.path.join(TEX, file), check_existing=True)
    m.link(m.coord(scale, kind), t.inputs[0]); out = t.outputs[0]
    if mul:
        x = m.add("Mix", data_type="RGBA", blend_type="MULTIPLY"); x.inputs[0].default_value = 1; x.inputs[7].default_value = rgb(mul); m.link(out, x.inputs[6]); out = x.outputs[2]
    m.link(out, m.b.inputs["Base Color"]); m.set(Roughness=rough); m.bump(m.noise(260, vec=m.coord()), bump, .0006); return m.m


def emit(name, col, power):
    m = M(name); e = m.add("Emission"); e.inputs[0].default_value = rgb(col); e.inputs[1].default_value = power; m.link(e.outputs[0], m.o.inputs[0]); return m.m


GOLDM = plain("gold", "#d2a04e", .24, 1, .05, 60); BRASS = plain("brass", "#b98a45", .32, 1, .12, 40); CHAMP = plain("champagne", "#cbb794", .3, 1, .08, 300)
WALNUT = wood("walnut", "#2a150c", "#4f2c1a", "#7d4b2d"); OAK = wood("floorwood", "#2c1a10", "#573620", "#7f5434", (14, 1, 1), 2.2, .42)
PANEL = wood("panel", "#1b0f0a", "#3a2216", "#573522", (12, 12, 1), 2.5, .45)
IVORYP = plain("ivorypaint", "#d9c9a8", .45, 0, .2, 30); PAPERM = plain("paper", "#eadcbf", .85, 0, .3, 160); BURGV = velvet("burgv", "#6b1420"); GREENV = velvet("greenv", "#1c3328")
WAXM = plain("wax", "#efe0bf", .42, Subsurface_Weight=.6, Subsurface_Scale=.02, Subsurface_Radius=(1, .5, .25)); STONE = plain("stone", "#b9a88c", .75, 0, .5, 25)
NEEDLE = M("needle"); _i = NEEDLE.add("ObjectInfo"); NEEDLE.link(NEEDLE.ramp(_i.outputs["Random"], [(0, "#1c3a26"), (.55, "#37623f"), (1, "#648a52")]), NEEDLE.b.inputs["Base Color"]); NEEDLE.set(Roughness=.5); NEEDLE = NEEDLE.m
BARK = plain("bark", "#3b281c", .9, 0, .8, 60); CHOCO = plain("choco", "#371c12", .36, 0, .25, 90, Coat_Weight=.35, Coat_Roughness=.3, Subsurface_Weight=.08, Subsurface_Scale=.004)
BULB = emit("bulb", "#ffb65e", 42); FLAME = None


# ───────── 모양 ─────────
def obj(name, verts, faces, mat=None, uvs=None, smooth=True, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
    if uvs:
        l = me.uv_layers.new()
        for p in me.polygons:
            for li, vi in zip(p.loop_indices, p.vertices): l.data[li].uv = uvs[vi]
    if smooth: me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me); COL.objects.link(o); o.location = loc; o.rotation_euler = rot; o.parent = parent
    if mat: me.materials.append(mat)
    return o


def inst(src, loc, rot=(0, 0, 0), s=1):
    o = bpy.data.objects.new(src.name, src.data); COL.objects.link(o); o.location = loc; o.rotation_euler = rot; o.scale = (s,) * 3 if not hasattr(s, "__len__") else s
    for m in src.modifiers:
        n = o.modifiers.new(m.name, m.type)
        for k in ("width", "segments", "levels", "render_levels", "thickness", "offset"):
            if hasattr(m, k): setattr(n, k, getattr(m, k))
    return o


def box(name, size, loc, mat, rot=(0, 0, 0), bev=.004, seg=3, uvscale=None):
    x, y, z = [v / 2 for v in size]
    V = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    F = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    o = obj(name, V, F, mat, None, False, loc, rot); l = o.data.uv_layers.new(); k = uvscale or 1
    for p in o.data.polygons:
        n = p.normal; ax = max(range(3), key=lambda i: abs(n[i])); a, b = [(1, 2), (0, 2), (0, 1)][ax]
        for li, vi in zip(p.loop_indices, p.vertices): l.data[li].uv = (V[vi][a] * k + .5, V[vi][b] * k + .5)
    if bev: m = o.modifiers.new("b", "BEVEL"); m.width = bev; m.segments = seg
    return o


def lathe(name, prof, mat, loc=(0, 0, 0), rot=(0, 0, 0), n=48):
    V, F = [], []
    for r, z in prof: V += [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for i in range(n)]
    for j in range(len(prof) - 1):
        for i in range(n): F.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
    return obj(name, V, F, mat, None, True, loc, rot)


def tube(name, pts, r, mat, n=8, loc=(0, 0, 0), rot=(0, 0, 0)):
    c = bpy.data.curves.new(name, "CURVE"); c.dimensions = "3D"; sp = c.splines.new("NURBS"); sp.points.add(len(pts) - 1); sp.use_endpoint_u = True
    for p, q in zip(sp.points, pts): p.co = (*q, 1)
    c.bevel_depth = r; c.bevel_resolution = n // 2; c.use_fill_caps = True; o = bpy.data.objects.new(name, c); COL.objects.link(o); o.location = loc; o.rotation_euler = rot; c.materials.append(mat); return o


def grid(name, f, nu, nv, mat, **kw):
    V = [f(i / nu, j / nv) for i in range(nu + 1) for j in range(nv + 1)]; U = [(i / nu, j / nv) for i in range(nu + 1) for j in range(nv + 1)]
    F = [(i * (nv + 1) + j, (i + 1) * (nv + 1) + j, (i + 1) * (nv + 1) + j + 1, i * (nv + 1) + j + 1) for i in range(nu) for j in range(nv)]
    return obj(name, V, F, mat, U, True, **kw)


def make_bow(name, mat, W=.42, L=1.0, tails=True, thick=.012):
    """앞에서 본 나비매듭. X 가로, Z 세로, -Y 가 보는 쪽. 크기 약 ±1"""
    objs = []
    def loop(sgn):
        def f(u, v):
            s = math.sin(math.pi * u); w = W * (.30 + .85 * s ** .75) * (1 + .1 * math.sin(3 * u + sgn))
            x = sgn * L * (s ** .82) * (1 + .05 * (v - .5)); y = -.24 * math.cos(math.pi * u) * (.35 + .65 * s) - .02
            back = u - .5; z = (v - .5) * w * 2 * (1 - .14 * s) + .17 * s * back * 2 + .13 * s - .05 * x * x * abs(sgn)
            pl = (1 - s) ** 1.3; y += .05 * pl * math.sin(v * 17 + sgn) + .035 * s * math.sin(v * 5 + u * 7 + sgn * 2) + .02 * math.sin(v * 9 + u * 4) * s
            z += .03 * s * math.sin(u * 8 + sgn)
            return x, y, z
        return grid(name, f, 90, 34, mat)
    def tail(sgn):
        def f(u, v):
            w = W * (.32 + .72 * min(1, u * 2.2) ** .8); x = sgn * (.06 + .52 * u + .10 * math.sin(u * 4)); z = -.06 - 1.12 * u + .06 * math.sin(u * 6 + sgn)
            cut = .15 * (1 - abs(2 * v - 1)) * max(0, (u - .55) / .45)
            x += (v - .5) * w * 1.55 * .93; z += (v - .5) * w * 1.1 * .36 * sgn + cut
            y = .1 - .02 * u + .05 * math.sin(u * 7 + sgn) + .05 * (1 - u) * math.sin(v * 15) + .03 * math.sin(v * 5 + u * 6)
            return x, y, z
        return grid(name, f, 80, 26, mat)
    objs = [loop(1), loop(-1)] + ([tail(1), tail(-1)] if tails else [])
    def knot(u, v):
        a = 2 * math.pi * u; z = (v - .5) * W * 1.05; r = .155 + .02 * math.cos(v * math.pi * 2)
        return r * math.cos(a) * (1.02 + .05 * math.sin(v * 14)), -.09 + .135 * math.sin(a) + .008 * math.sin(v * 16), z * (1 - .12 * abs(math.cos(a)))
    objs.append(grid(name, knot, 48, 26, mat))
    for o in objs: o.data.transform(Matrix.Identity(4)); m = o.modifiers.new("s", "SOLIDIFY"); m.thickness = thick
    e = bpy.data.objects.new(name + "_root", None); COL.objects.link(e)
    for o in objs: o.parent = e
    return e


def copy_tree(e, loc, rot, s):
    n = bpy.data.objects.new(e.name, None); COL.objects.link(n); n.location = loc; n.rotation_euler = rot; n.scale = (s,) * 3
    for c in e.children: k = inst(c, c.location, c.rotation_euler, 1); k.parent = n
    return n


def flame_mat():
    m = M("flame"); c = m.add("TexCoord"); sep = m.add("SeparateXYZ"); m.link(c.outputs["Generated"], sep.inputs[0])
    col = m.ramp(sep.outputs[2], [(0, "#ff7a1c"), (.35, "#ffc562"), (.8, "#ff9a35"), (1, "#ff6a14")]); e = m.add("Emission"); e.inputs[1].default_value = 22; m.link(col, e.inputs[0]); m.link(e.outputs[0], m.o.inputs[0]); return m.m


FLAME = flame_mat(); FLAMES = []


def candle(x, y, z, h=.12, r=.013, holder=True, light=1.0):
    if holder: lathe("holder", [(0, 0), (.045, 0), (.047, .004), (.04, .008), (.012, .012), (.009, .03), (.014, .036), (.018, .042), (.018, .056), (.0, .056)], BRASS, (x, y, z)); z += .05
    lathe("candle", [(0, 0), (r, 0), (r, h), (r * .93, h + .002), (r * .6, h - .002), (0, h - .003)], WAXM, (x, y, z))
    tube("wick", [(0, 0, 0), (0, 0, .004), (.001, 0, .009)], .0009, BARK, loc=(x, y, z + h - .003))
    lathe("flame", [(0, 0), (.0035, .003), (.0052, .009), (.004, .018), (.0018, .026), (0, .032)], FLAME, (x, y, z + h + .003), n=16)
    p = Vector((x, y, z + h + .02)); FLAMES.append(p)
    l = bpy.data.lights.new("cl", "POINT"); l.energy = 1.3 * light; l.color = (1, .55, .22); l.shadow_soft_size = .012; o = bpy.data.objects.new("cl", l); COL.objects.link(o); o.location = p + Vector((0, 0, .02))


def area(loc, target, size, power, col):
    l = bpy.data.lights.new("a", "AREA"); l.size = size; l.energy = power; l.color = col; o = bpy.data.objects.new("a", l); COL.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); o.visible_camera = False; return o


# ───────── 작은 자연물 ─────────
def twig_mesh():
    V, F = [], []
    def needle(p, d, l, w=.0011):
        side = d.cross(Vector((0, 0, 1))); side = side.normalized() * w if side.length > .01 else Vector((w, 0, 0)); up = side.cross(d).normalized() * w * .6
        b = len(V); V.extend([p - side, p + side, p + d * l * .6 + side * .8 + up, p + d * l, p + d * l * .6 - side * .8 + up]); F.append((b, b + 1, b + 2, b + 3, b + 4))
    def stem(a, d, L, n):
        for i in range(n):
            t = i / n; p = a + d * L * t; ang = i * 2.399; perp = d.cross(Vector((0, 0, 1))).normalized(); u = perp.cross(d)
            nd = (d * .75 + (perp * math.cos(ang) + u * math.sin(ang) * .75) * .85).normalized(); needle(p, nd, .021 * (1 - .35 * t) * R.uniform(.85, 1.1))
        w = .0016; q = d.cross(Vector((0, 0, 1))).normalized() * w; b = len(V); V.extend([a - q, a + q, a + d * L + q * .4, a + d * L - q * .4]); F.append((b, b + 1, b + 2, b + 3))
    d = Vector((1, 0, 0)); stem(Vector((0, 0, 0)), d, .17, 150)
    for k, (t, s) in enumerate([(.2, 1), (.3, -1), (.48, 1), (.58, -1), (.74, 1), (.82, -1)]):
        stem(Vector((.17 * t, 0, 0)), Vector((.72, s * .68, R.uniform(-.1, .1))).normalized(), .085 * (1.15 - t * .7), 70)
    return obj("twig", V, F, NEEDLE, None, False, (0, 0, -50))


TWIG = twig_mesh()


def pinecone(loc, rot, s):
    V, F = [], []; n = 90
    for i in range(n):
        t = i / n; a = i * 2.39996; r = .021 * math.sin(math.pi * (.12 + .84 * t)) ** .8; z = -.03 + .062 * t; tilt = .5 + t * .75; w = .0085 * (1 - .55 * t) + .001
        o = Vector((math.cos(a), math.sin(a), 0)); q = Vector((-math.sin(a), math.cos(a), 0)); d = o * math.cos(tilt) + Vector((0, 0, 1)) * math.sin(tilt); up = q.cross(d) * -1
        c = o * r * .45 + Vector((0, 0, z)); L = .0155 * (1 - .4 * t); b = len(V)
        for th in (0, .0022): V += [c - q * w * .4 + up * th, c + q * w * .4 + up * th, c + d * L * .7 + q * w + up * th, c + d * L * 1.08 + up * (th + .001), c + d * L * .7 - q * w + up * th]
        F += [(b, b + 4, b + 3, b + 2, b + 1), (b + 5, b + 6, b + 7, b + 8, b + 9)] + [(b + k, b + (k + 1) % 5, b + 5 + (k + 1) % 5, b + 5 + k) for k in range(5)]
    m = bpy.data.materials.get("cone")
    if not m: q = M("cone"); q.link(q.ramp(q.noise(50, vec=q.coord()), [(.3, "#3a2114"), (.7, "#8a5d3a")]), q.b.inputs["Base Color"]); q.set(Roughness=.7); m = q.m
    o = obj("cone", V, F, m, None, False, loc, rot); o.scale = (s,) * 3; return o


def sprig(x, y, z, a, n=4, s=1.0):
    for k in range(n):
        inst(TWIG, (x + .055 * k * math.cos(a) * s, y + .055 * k * math.sin(a) * s, z + .012 + .003 * k), (R.uniform(-.2, .2), -.05, a + R.uniform(-.35, .35)), s * R.uniform(.85, 1.1))


# ───────── 방 ─────────
WALLP = image("wallpaper", "wallpaper.png", (2.6, 2.6, 1), .85, .15, mul="#d9cbbb"); WY = 4.2; CEIL = 3.35; HX = 2.75
WX, WW, WZ0, WZ1 = -1.28, .98, .98, 2.72
for a, b, z0, z1 in [(-HX, WX - WW / 2, 0, CEIL), (WX + WW / 2, HX, 0, CEIL), (WX - WW / 2, WX + WW / 2, 0, WZ0), (WX - WW / 2, WX + WW / 2, WZ1, CEIL)]:
    obj("wall", [(a, WY, z0), (b, WY, z0), (b, WY, z1), (a, WY, z1)], [(0, 1, 2, 3)], WALLP, [(a, z0), (b, z0), (b, z1), (a, z1)], False)
for sx in (-1, 1): obj("side", [(sx * HX, -3, 0), (sx * HX, WY, 0), (sx * HX, WY, CEIL), (sx * HX, -3, CEIL)], [(0, 1, 2, 3)], WALLP, [(-3, 0), (WY, 0), (WY, CEIL), (-3, CEIL)], False)
obj("behind", [(-HX, -3, 0), (HX, -3, 0), (HX, -3, CEIL), (-HX, -3, CEIL)], [(0, 1, 2, 3)], WALLP, [(0, 0), (4, 0), (4, 3), (0, 3)], False)
box("ceil", (2 * HX, 8, .1), (0, .8, CEIL + .05), plain("ceil", "#6a5140", .9), bev=0)
for y in (.2, 1.6, 3.0): box("beam", (2 * HX, .2, .2), (0, y, CEIL - .08), PANEL, bev=.015)
for i in range(38): box("plank", (.145, 7.6, .02), (-HX + .0725 + i * .1455, .8, -.01), OAK, bev=.002, seg=1).location.y += R.uniform(-.0, .0)
for i, o in enumerate([o for o in COL.objects if o.name.startswith("plank")]): o.data.transform(Matrix.Translation((0, i * 3.7, i * 1.3))); o.location.y -= i * 3.7; o.location.z -= i * 1.3
# 허리 높이 판벽
box("wains", (2 * HX, .02, .96), (0, WY - .012, .48), PANEL, bev=0); box("rail", (2 * HX, .06, .05), (0, WY - .03, .97), PANEL, bev=.012); box("skirt", (2 * HX, .05, .16), (0, WY - .025, .08), PANEL, bev=.012)
for i in range(9):
    x = -2.45 + i * .61
    for w, h, d in ((.5, .64, .035), (.42, .56, .05)): box("pf", (w, .012, h), (x, WY - d, .54), PANEL, bev=.006)
# 창문
GL = M("dusk"); tc = GL.add("TexCoord"); sp = GL.add("SeparateXYZ"); GL.link(tc.outputs["Generated"], sp.inputs[0]); e = GL.add("Emission"); e.inputs[1].default_value = 1.15
GL.link(GL.ramp(sp.outputs[2], [(0, "#a9b3bf"), (.3, "#8794a6"), (.62, "#4f5f78"), (1, "#28354c")]), e.inputs[0]); GL.link(e.outputs[0], GL.o.inputs[0])
sky = obj("SKY", [(-6, 9, -1), (3.5, 9, -1), (3.5, 9, 5.5), (-6, 9, 5.5)], [(0, 1, 2, 3)], GL.m, None, False)
SNOWE = emit("snowhill", "#a9bccf", .8); FARTREE = emit("fartree", "#2b3f52", .55)
grid("hill", lambda u, v: (-6 + 9 * u, 8.2 - v * .01, -1 + v * (2.0 + .28 * math.sin(u * 9) + .12 * math.sin(u * 23))), 60, 1, SNOWE)
for i in range(16):
    x = -5 + i * .5 + R.uniform(-.2, .2); h = R.uniform(.7, 1.5); z = .95 + .2 * math.sin(i)
    for k in range(5): obj("ft", [(x - h * .22 * (1 - k * .17), 8.1, z + h * k * .17), (x + h * .22 * (1 - k * .17), 8.1, z + h * k * .17), (x, 8.1, z + h * (k * .17 + .34))], [(0, 1, 2)], FARTREE, None, False)
for x, z, sx, sz in [(WX, WZ0 - .03, WW + .2, .07), (WX, WZ1 + .03, WW + .16, .09), (WX - WW / 2 - .035, (WZ0 + WZ1) / 2, .08, WZ1 - WZ0 + .1), (WX + WW / 2 + .035, (WZ0 + WZ1) / 2, .08, WZ1 - WZ0 + .1)]: box("wf", (sx, .1, sz), (x, WY - .02, z), IVORYP, bev=.01)
box("sill", (WW + .26, .2, .035), (WX, WY - .08, WZ0 - .01), IVORYP, bev=.01)
for k in (-1, 0, 1): box("mul", (.028 if k else .045, .035, WZ1 - WZ0), (WX + k * WW / 4, WY + .01, (WZ0 + WZ1) / 2), IVORYP, bev=.006)
for k in range(1, 4): box("mul", (WW, .035, .026), (WX, WY + .01, WZ0 + k * (WZ1 - WZ0) / 4), IVORYP, bev=.006)
SNOW = plain("snow", "#dfe8f2", .8, 0, .5, 40, Subsurface_Weight=.4, Subsurface_Scale=.02)
for k in range(4):
    for j in range(4):
        x0 = WX - WW / 2 + k * WW / 4; z0 = WZ0 + j * (WZ1 - WZ0) / 4
        grid("sn", lambda u, v, x0=x0, z0=z0: (x0 + u * WW / 4, WY + .035, z0 + .012 + v * (.03 + .05 * abs(2 * u - 1) ** 2.2)), 14, 1, SNOW)
def curtain(x0, x1, sgn):
    def f(u, v):
        t = max(0, 1 - abs(v - .36) / .36) ** 2 if v < .72 else 0; wz = 1 - .52 * (math.exp(-((v - .34) / .16) ** 2)) - .12 * (1 - v)
        q = u * wz if sgn < 0 else 1 - (1 - u) * wz
        return x0 + (x1 - x0) * q, WY - .12 - .035 * math.sin(u * 44 + v * 1.5) - .012 * math.sin(u * 17 + 2), .12 + v * (WZ1 + .18 - .12)
    o = grid("curt", f, 150, 60, BURGV); m = o.modifiers.new("s", "SOLIDIFY"); m.thickness = .006
curtain(WX - WW / 2 - .3, WX - WW / 2 + .26, -1); curtain(WX + WW / 2 - .26, WX + WW / 2 + .22, 1)
tube("rod", [(WX - .95, WY - .13, WZ1 + .2), (WX, WY - .13, WZ1 + .2), (WX + .9, WY - .13, WZ1 + .2)], .016, BRASS)
for q, s in ((WX - WW / 2 - .16, 1), (WX + WW / 2 + .1, 1)): tube("tie", [(q - .13, WY - .15, 1.06), (q, WY - .2, 1.02), (q + .13, WY - .15, 1.06)], .012, GOLDM)
candle(WX - .22, WY - .1, WZ0 + .01, .13, light=.6); candle(WX + .02, WY - .1, WZ0 + .01, .09, light=.6)
# 벽난로
FX, FW = 1.42, 1.45; FY = WY - .3
for sx in (-1, 1): box("jamb", (.27, .34, 1.02), (FX + sx * (FW / 2 - .135), FY + .1, .51), STONE, bev=.012); box("jp", (.17, .02, .74), (FX + sx * (FW / 2 - .135), FY - .08, .5), STONE, bev=.01)
box("lint", (FW, .34, .24), (FX, FY + .1, 1.09), STONE, bev=.012); box("lp", (.76, .02, .13), (FX, FY - .08, 1.09), STONE, bev=.01)
box("mantel", (FW + .22, .44, .06), (FX, FY + .07, 1.25), WALNUT, bev=.014); box("hearth", (FW + .2, .8, .04), (FX, FY - .25, .02), STONE, bev=.01)
BRICK = M("brick"); t = BRICK.add("TexBrick"); BRICK.link(BRICK.coord((1, 1, 1), "Generated"), t.inputs["Vector"]); t.inputs["Color1"].default_value = rgb("#5a2f22"); t.inputs["Color2"].default_value = rgb("#3a1f18"); t.inputs["Mortar"].default_value = rgb("#191210"); t.inputs["Scale"].default_value = 6; BRICK.link(t.outputs[0], BRICK.b.inputs["Base Color"]); BRICK.set(Roughness=.9)
box("fb", (FW, .05, 1.1), (FX, WY + .12, .5), BRICK.m, bev=0)
for sx in (-1, 1): box("fs", (.03, .5, 1.0), (FX + sx * (FW / 2 - .27), WY - .1, .5), BRICK.m, bev=0)
for x, y, z, a in [(-.12, 0, .1, .12), (.12, .03, .1, -.1), (0, -.07, .1, .02), (-.03, 0, .175, -.35), (.05, -.02, .2, .3)]: tube("log", [(-.24, 0, 0), (0, .008, .006), (.24, 0, 0)], .042, BARK, loc=(FX + x, WY - .17 + y, z), rot=(0, 0, a))
EMB = emit("ember", "#ff4d10", 14)
for _ in range(40): lathe("em", [(0, -.012), (.014, -.004), (.012, .008), (0, .012)], EMB, (FX + R.uniform(-.24, .24), WY - .17 + R.uniform(-.1, .06), .055), n=7)
def fire_mat(seed):
    m = M(f"fire{seed}"); c = m.add("TexCoord"); mp = m.add("Mapping"); mp.inputs["Location"].default_value = (seed * 3.1, seed, 0); mp.inputs["Scale"].default_value = (3.4, 1, 1.5); m.link(c.outputs["Object"], mp.inputs[0])
    n = m.noise(3.2, 3, mp.outputs[0], .8); s = m.add("SeparateXYZ"); m.link(c.outputs["UV"], s.inputs[0])
    def mt(op, a, b): q = m.add("Math", operation=op); [m.link(v, q.inputs[i]) if hasattr(v, "links") else setattr(q.inputs[i], "default_value", v) for i, v in enumerate((a, b))]; return q.outputs[0]
    ax = mt("ABSOLUTE", mt("SUBTRACT", mt("ADD", s.outputs[0], mt("MULTIPLY", mt("SUBTRACT", n, .5), mt("MULTIPLY", s.outputs[1], .9))), .5), 0)
    wid = mt("MULTIPLY", mt("POWER", mt("SUBTRACT", 1.0, s.outputs[1]), .85), .36); d = mt("DIVIDE", mt("SUBTRACT", wid, ax), .2)
    col = m.ramp(d, [(0, "#ff3a06"), (.35, "#ff7a1a"), (.7, "#ffb347"), (1, "#ffe09a")]); e = m.add("Emission"); e.inputs[1].default_value = 7; m.link(col, e.inputs[0]); tr = m.add("BsdfTransparent"); mx = m.add("MixShader")
    m.link(m.ramp(d, [(0, 0.0), (.55, .9)]), mx.inputs[0]); m.link(tr.outputs[0], mx.inputs[1]); m.link(e.outputs[0], mx.inputs[2]); m.link(mx.outputs[0], m.o.inputs[0]); return m.m
for i, (x, y, w, h) in enumerate([(-.12, 0, .3, .42), (.1, .02, .34, .5), (0, -.05, .3, .36), (-.2, -.03, .2, .26), (.2, -.04, .22, .3)]):
    obj("fire", [(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, 0, h), (-w / 2, 0, h)], [(0, 1, 2, 3)], fire_mat(i), [(0, 0), (1, 0), (1, 1), (0, 1)], False, (FX + x, WY - .2 + y, .1))
FIREL = [area((FX, WY - .32, .3), (FX - .8, 1.2, .5), .5, 24, (1, .42, .15))]
_p = bpy.data.lights.new("fp", "POINT"); _p.energy = 9; _p.color = (1, .4, .12); _p.shadow_soft_size = .15; _o = bpy.data.objects.new("fp", _p); COL.objects.link(_o); _o.location = (FX, WY - .22, .34); FIREL.append(_o)
# 벽난로 위 장식
BOW = make_bow("bowv", BURGV); BOW.location = (0, 0, -60); BOWS = make_bow("bows", plain("satin", "#7a1a28", .28, 0, .05, 30, Sheen_Weight=.4, Coat_Weight=.2)); BOWS.location = (0, 0, -60)
LIGHTS = []
def bulb(p, r=.0085):
    o = inst(BULB_O, p, s=r / .0085); LIGHTS.append(Vector(p))
BULB_O = lathe("bulbo", [(0, -.0085), (.006, -.006), (.0085, 0), (.006, .006), (0, .0085)], BULB, (0, 0, -50), n=10)
for k in range(56):
    u = k / 55; x = FX - FW / 2 - .06 + u * (FW + .12); sag = .1 * abs(math.sin(u * math.pi * 3)); z = 1.28 - sag
    for _ in range(2): inst(TWIG, (x, FY - .13 + R.uniform(-.03, .02), z + R.uniform(-.02, .03)), (R.uniform(-1, 1), R.uniform(-.3, .8), R.uniform(-2.6, -.5) if R.random() < .6 else R.uniform(0, 6.2)), R.uniform(.75, 1))
    if k % 3 == 1: bulb((x + R.uniform(-.02, .02), FY - .2, z + R.uniform(-.03, .03)))
for u in (0, 1 / 3, 2 / 3, 1): copy_tree(BOW, (FX - FW / 2 - .06 + u * (FW + .12), FY - .22, 1.27), (0, 0, 0), .075)
for x, h in ((-.52, .22), (-.42, .15), (.48, .24), (.58, .16)): candle(FX + x, FY + .02, 1.28, h, .016, light=1.1)
def stocking(x, mat, rot):
    c = bpy.data.curves.new("stk", "CURVE"); c.dimensions = "2D"; c.fill_mode = "BOTH"; sp = c.splines.new("BEZIER"); P = [(-.055, 0), (.055, 0), (.052, -.2), (.02, -.31), (-.1, -.33), (-.12, -.27), (-.05, -.2)]; sp.bezier_points.add(len(P) - 1)
    for p, q in zip(sp.bezier_points, P): p.co = (*q, 0); p.handle_left_type = p.handle_right_type = "AUTO"
    sp.use_cyclic_u = True; c.extrude = .008; c.bevel_depth = .016; c.bevel_resolution = 4; o = bpy.data.objects.new("stk", c); COL.objects.link(o); o.location = (x, FY - .19, 1.16); o.rotation_euler = (math.pi / 2, rot, 0); c.materials.append(mat)
    box("cuff", (.15, .065, .06), (x, FY - .19, 1.155), velvet("cuffm", "#d9c8a4"), (0, rot, 0), .02, 5)
stocking(FX - .3, BURGV, .04); stocking(FX, image("tart", "green-tartan.png", (3, 3, 1), .9, .3, "Generated"), -.03); stocking(FX + .3, velvet("rosev", "#8f5248"), .03)
box("frame", (.62, .04, .82), (FX, WY - .03, 2.12), GOLDM, bev=.018, seg=5); box("mat", (.52, .02, .72), (FX, WY - .05, 2.12), PAPERM, bev=0)
obj("pic", [(FX - .21, WY - .062, 1.81), (FX + .21, WY - .062, 1.81), (FX + .21, WY - .062, 2.43), (FX - .21, WY - .062, 2.43)], [(0, 1, 2, 3)], image("deer", "deer.png", rough=.5, bump=.02), [(0, 0), (1, 0), (1, 1), (0, 1)], False)
# 버섯 다섯 가지
MU = []
with bpy.data.libraries.load(MUSH) as (src, dst): dst.objects = [n for n in src.objects if n.startswith("tripo")]
for o in dst.objects:
    me = o.data; co = [v.co for v in me.vertices]; lo = Vector([min(c[i] for c in co) for i in range(3)]); hi = Vector([max(c[i] for c in co) for i in range(3)])
    me.transform(Matrix.Scale(1 / (hi.z - lo.z), 4) @ Matrix.Translation(-(lo + hi) / 2)); me.materials.clear(); me.materials.append(CHOCO); me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); MU.append(o)

# ───────── 트리 ─────────
TX, TY, TH, TR = .02, 2.75, 2.62, .88
tube("trunk", [(TX, TY, .02), (TX, TY, 1.2), (TX, TY, TH)], .035, BARK)
SURF = []
nb = 250
for i in range(nb):
    t = (i / nb) ** 1.12; z = .34 + t * (TH - .42); L = TR * (1 - t) ** .88 * R.uniform(.86, 1.08) + .05; a = i * 2.39996 + R.uniform(-.2, .2); lift = .1 + .9 * t
    n = max(2, int(L / .058)); prev = None
    for k in range(n):
        u = (k + .8) / n
        if u < .22 and L > .4: continue
        rr = L * u; zz = z + rr * (.18 * lift) - .30 * L * u * u * (1 - .7 * t); w = a
        p = Vector((TX + rr * math.cos(w), TY + rr * math.sin(w), zz));
        for s in ((-1, 1) if u < .92 else (0,)): inst(TWIG, p, (R.uniform(-.35, .35), .16 - .2 * t + R.uniform(-.15, .2), w + s * R.uniform(.35, .75)), R.uniform(.85, 1.18) * (1 - .3 * t))
        if u > .55: SURF.append((p, w, u, t))
for k in range(14): inst(TWIG, (TX, TY, TH - .1 + k * .006), (0, -1.0 - R.uniform(0, .4), k * 2.4), .7)
front = [q for q in SURF if math.sin(q[1]) < .35]
R.shuffle(front); used = []
def far(p, d): return all((p - q).length > d for q in used)
GLASS = [plain("ob", "#7d1622", .12, .55, 0, Coat_Weight=1, Coat_Roughness=.04), plain("og", "#c8964a", .2, 1), plain("oi", "#e8d9b8", .22, .15, Coat_Weight=.8), plain("of", "#1f4a36", .14, .5, Coat_Weight=1), plain("or", "#b8766c", .24, .4, Coat_Weight=.6)]
BALL = [lathe("ball", [(0, -1)] + [(math.sin(k * math.pi / 20), -math.cos(k * math.pi / 20)) for k in range(1, 20)] + [(.2, .98), (.2, 1.16), (0, 1.18)], g, (0, 0, -50), n=32) for g in GLASS]
cnt = 0
for p, w, u, t in front:
    if cnt > 62: break
    if u < .8 or not far(p, .135): continue
    q = p + Vector((math.cos(w) * .035, math.sin(w) * .035, -.05)); used.append(p); c = cnt % 9
    if c == 4: copy_tree(BOW, q + Vector((math.cos(w) * .03, math.sin(w) * .03, .04)), (0, 0, w + math.pi / 2), .062)
    elif c == 7: o = inst(MU[cnt % 5], q, (0, 0, w + R.uniform(-.2, .2)), .085); tube("str", [(0, 0, 0), (0, 0, .03), (0, 0, .05)], .0008, GOLDM, loc=q + Vector((0, 0, .04)))
    else: inst(BALL[[0, 1, 2, 0, 0, 3, 1, 0, 4][c]], q, (0, 0, 0), R.uniform(.026, .042) * (1 - .25 * t))
    cnt += 1
R.shuffle(front); used = []
for p, w, u, t in front:
    if len(used) > 230: break
    if u > .62 and far(p, .05): used.append(p); bulb(p + Vector((math.cos(w) * .02, math.sin(w) * .02, R.uniform(.004, .03))))
BEAD = lathe("bead", [(0, -.007), (.005, -.005), (.007, 0), (.005, .005), (0, .007)], GLASS[1], (0, 0, -50), n=10)
for k in range(760):
    t = k / 760; a = -t * 2 * math.pi * 6.5; z = .42 + t * (TH - .62); r = (TR * (1 - t) ** .88) * .93 + .05; z -= .16 * r + .035 * abs(math.sin(a * 3.0))
    if math.sin(a) < .3: inst(BEAD, (TX + r * math.cos(a), TY + r * math.sin(a), z))
star = [((.13 if k % 2 == 0 else .055) * math.sin(k * math.pi / 5), (.13 if k % 2 == 0 else .055) * math.cos(k * math.pi / 5)) for k in range(10)]
sm = plain("star", "#e2ae57", .22, 1, Emission_Color=rgb("#ffb85a"), Emission_Strength=.9)
obj("star", [(x, 0, z) for x, z in star] + [(0, -.035, 0), (0, .035, 0)], [(k, (k + 1) % 10, 10) for k in range(10)] + [((k + 1) % 10, k, 11) for k in range(10)], sm, None, False, (TX, TY - .02, TH + .12))
# 트리 아래
def skirt(u, v): a = 2 * math.pi * u; r = .08 + .72 * v; return TX + r * math.cos(a), TY + r * math.sin(a), .035 + .02 * math.sin(a * 15) * v - .02 * v + .03 * (1 - v)
grid("skirt", skirt, 220, 20, velvet("skirtm", "#7c222c"))
grid("skirte", lambda u, v: (lambda a, r: (TX + r * math.cos(a), TY + r * math.sin(a), .02 + .02 * math.sin(a * 15)))(2 * math.pi * u, .78 + .06 * v), 220, 3, velvet("skirt2", "#dbcaa6"))
RUG = M("rug"); c = RUG.coord((1, 1, 1)); RUG.link(RUG.ramp(RUG.noise(9, 2, c), [(.35, "#4a1a1e"), (.6, "#6b2a2c")]), RUG.b.inputs["Base Color"]); RUG.set(Roughness=.95, Sheen_Weight=.5); RUG.bump(RUG.noise(300, 2, c), .8, .004)
def disc(u, v): a = 2 * math.pi * u; return .05 + 1.45 * v * math.cos(a), 2.2 + 1.05 * v * math.sin(a), .012
grid("rug", disc, 120, 10, RUG.m)
for v0, m in ((.93, "#c5a167"), (.8, "#c5a167")): grid("rb", lambda u, v, v0=v0: (.05 + 1.45 * (v0 + .025 * v) * math.cos(2 * math.pi * u), 2.2 + 1.05 * (v0 + .025 * v) * math.sin(2 * math.pi * u), .014), 160, 1, plain("rbm", m, .95, 0, .6, 300))
CLO = ["#74252d", "#33503f", "#a07a4c", "#7a4a33", "#8b6a45"]
def book(x, y, z, w, d, h, rot, c):
    cv = plain("bk" + c, c, .62, 0, .3, 120)
    for dz in (0, h - .005): box("bc", (w, d, .005), (x, y, z + dz + .0025), cv, (0, 0, rot), .002)
    ca, sa = math.cos(rot), math.sin(rot); box("bp", (w - .012, d - .012, h - .01), (x, y, z + h / 2), PAPERM, (0, 0, rot), 0)
    box("sp", (w + .002, .006, h), (x + sa * d / 2, y - ca * d / 2, z + h / 2), cv, (0, 0, rot), .0028)
    for q in (-.36, -.3, .3, .36): box("gl", (.005, .0075, h * .96), (x + sa * d / 2 + ca * q * w, y - ca * d / 2 + sa * q * w, z + h / 2), GOLDM, (0, 0, rot), 0)
BX, BY = .0, 1.86; z = .016
for i, (w, d, h) in enumerate([(.44, .28, .06), (.40, .27, .048), (.42, .26, .055), (.36, .24, .042)]): book(BX + R.uniform(-.015, .015), BY + .02, z, w, d, h, R.uniform(-.06, .06), CLO[i]); z += h + .001
def parcel(x, y, w, d, h, rot, tex, bowm):
    box("par", (w, d, h), (x, y, .016 + h / 2), image("p" + tex, tex + ".png", (1, 1, 1), .6, .15), (0, 0, rot), .006, uvscale=3.4)
    ca, sa = math.cos(rot), math.sin(rot); box("r1", (.028, d + .003, h + .003), (x, y, .016 + h / 2), bowm, (0, 0, rot), .004); box("r2", (w + .003, .028, h + .003), (x, y, .016 + h / 2), bowm, (0, 0, rot), .004)
    copy_tree(BOWS, (x, y, .016 + h + .012), (-math.pi / 2, 0, rot), .09)
SAT = bpy.data.materials["satin"]
parcel(-.52, 2.12, .34, .27, .2, .25, "tree", SAT); parcel(.56, 2.1, .3, .3, .24, -.3, "green-tartan", SAT); parcel(-.36, 2.42, .3, .26, .34, -.1, "red-stripe", SAT); parcel(.36, 2.45, .28, .24, .36, .15, "mushroom", SAT)
ENVM = image("oldenv", "kraft.png", (1, 1, 1), .8, .3)
def letters(x, y, z, rot, n=5, s=1):
    for k in range(n): box("env", (.17 * s, .12 * s, .004), (x + R.uniform(-.004, .004), y + R.uniform(-.004, .004), z + .003 + k * .0046), [PAPERM, ENVM][k % 2], (0, 0, rot + R.uniform(-.06, .06)), .001, 2)
    zz = z + n * .0046 + .002; box("tw", (.006, .124 * s, n * .0046 + .004), (x, y, z + n * .0023 + .001), SAT, (0, 0, rot), .001); copy_tree(BOWS, (x, y, zz + .006), (-math.pi / 2, 0, rot), .035 * s)
letters(-.3, 1.72, .014, .5, 6, 1.15); letters(.34, 1.7, .014, -.4, 4, 1.1)
candle(-.46, 1.75, .014, .11, .018); candle(.5, 1.78, .014, .16, .018); candle(.6, 1.66, .014, .09, .018)
for x, y, s in ((.2, 1.66, 1.2), (-.16, 1.63, 1.05), (.43, 1.62, 1), (-.6, 1.7, 1.2)): pinecone((x, y, .014 + .022 * s), (1.35, R.uniform(-.3, .3), R.uniform(0, 6)), s)
sprig(-.24, 1.58, .014, .4, 3); sprig(.27, 1.56, .014, 2.6, 3); sprig(.62, 1.55, .014, 2.9, 3)

# ───────── 책상 ─────────
DZ = .76; DY0, DY1 = -1.25, .02
for i, (y0, y1) in enumerate([(-1.25, -.93), (-.93, -.62), (-.62, -.3), (-.3, .02)]):
    o = box("desk", (2.6, y1 - y0 - .0015, .045), (0, (y0 + y1) / 2, DZ - .0225), WALNUT, bev=.004); o.data.transform(Matrix.Translation((i * 1.7, i * .9, 0))); o.location.x -= i * 1.7; o.location.y -= i * .9
box("apron", (2.5, .03, .12), (0, DY1 - .04, DZ - .1), WALNUT, bev=.005)
for x in (-1.22, 1.22): lathe("leg", [(.03, 0), (.036, .1), (.024, .16), (.04, .4), (.03, .5), (.04, .62), (.04, .72)], WALNUT, (x, -.06, 0))
BLOT = M("blot"); c = BLOT.coord(); BLOT.link(BLOT.ramp(BLOT.noise(7, 5, c), [(.25, "#22382c"), (.75, "#294335")]), BLOT.b.inputs["Base Color"]); BLOT.set(Roughness=.62); BLOT.bump(BLOT.noise(380, 3, c), .5, .0008)
CX, CY = 0, -.60; bw, bh = .56, .44
box("blotter", (bw, bh, .005), (CX, CY, DZ + .0025), BLOT.m, bev=.002); LEA = plain("leather", "#6a3a24", .5, 0, .5, 260)
for sx in (-1, 1):
    for sy in (-1, 1):
        x, y = CX + sx * bw / 2, CY + sy * bh / 2; k = .07; q = [(x + sx * .003, y + sy * .003, DZ + .0062), (x - sx * k, y + sy * .003, DZ + .0062), (x + sx * .003, y - sy * k, DZ + .0062)]
        obj("lc", q, [(0, 1, 2) if sx * sy > 0 else (0, 2, 1)], LEA, None, False).modifiers.new("s", "SOLIDIFY").thickness = -.0015
        tube("lg", [(x - sx * (k - .006), y + sy * .001, DZ + .0066), (x - sx * k / 2, y - sy * k / 2 + sy * .003, DZ + .0066), (x + sx * .001, y - sy * (k - .006), DZ + .0066)], .0006, GOLDM)
# 코코아
def mug(x, y, a):
    MG = plain("mug", "#e6d8ba", .22, 0, .1, 12, Coat_Weight=.8); lathe("saucer", [(0, .003), (.04, .003), (.07, .011), (.072, .013), (.07, .0135), (.042, .007), (0, .006)], MG, (x, y, DZ))
    z = DZ + .006; lathe("mug", [(0, 0), (.026, 0), (.028, .003), (.036, .02), (.041, .05), (.043, .076), (.0425, .078), (.0405, .077), (.038, .05), (.033, .02), (0, .008)], MG, (x, y, z)); lathe("mrim", [(.0432, .0735), (.0436, .076), (.0428, .0785), (.0415, .078)], GOLDM, (x, y, z))
    CO = M("cocoa"); CO.link(CO.ramp(CO.noise(38, 5, CO.coord(), 2.5), [(.42, "#4a2414"), (.62, "#8c5a38"), (.74, "#c69a70")]), CO.b.inputs["Base Color"]); CO.set(Roughness=.2); lathe("cocoa", [(0, .069), (.0395, .069)], CO.m, (x, y, z))
    pts = [(math.cos(t) * .026 + .038, 0, math.sin(t) * .024 + .04) for t in [k * math.pi / 8 - math.pi / 2 for k in range(9)]]; tube("handle", pts, .0045, MG, 10, (x, y, z), (0, 0, a))
    MM = plain("marsh", "#f3e6d2", .7, 0, .2, 90, Subsurface_Weight=.6, Subsurface_Scale=.006)
    for k in range(6): r = .02 * math.sqrt(k / 5); t = k * 2.4; lathe("ms", [(0, 0), (.0075, 0), (.009, .002), (.009, .01), (.0075, .012), (0, .012)], MM, (x + r * math.cos(t), y + r * math.sin(t), z + .064 + R.uniform(0, .003)), (R.uniform(-.3, .3), R.uniform(-.3, .3), 0), 20)
mug(-.135, -.235, 2.7)
# 멜리오 틴
def tin(x, y, a, s=.095):
    e = bpy.data.objects.new("tin", None); COL.objects.link(e); e.location = (x, y, DZ); e.rotation_euler = (0, 0, a)
    P = [box("tb", (s, s, s * .84), (0, 0, s * .42), CHAMP, bev=.011, seg=6), box("tl", (s * 1.025, s * 1.025, s * .2), (0, 0, s * .93), CHAMP, bev=.009, seg=6), box("tr", (s * 1.045, s * 1.045, .0022), (0, 0, s * .83), CHAMP, bev=.001), box("tt", (s * .86, s * .86, .002), (0, 0, s * 1.03), CHAMP, bev=.001)]
    L = obj("label", [(-s * .46, -s / 2 - .0006, s * .13), (s * .46, -s / 2 - .0006, s * .13), (s * .46, -s / 2 - .0006, s * .64), (-s * .46, -s / 2 - .0006, s * .64)], [(0, 1, 2, 3)], image("lab", "label.png", rough=.6, bump=.03), [(0, 0), (1, 0), (1, 1), (0, 1)], False)
    for o in P + [L]: o.parent = e
tin(.15, -.185, -.28, .1)
for i, (x, y, a, s) in enumerate([(.055, -.285, .5, .046), (.105, -.31, 2.2, .04), (.02, -.235, -.6, .043), (.215, -.285, -1.0, .042), (.165, -.335, .2, .04)]): inst(MU[i], (x, y, DZ + .2 * s), (0, math.pi / 2, a), s * 1.3)
# 리본 뭉치
def spool(x, y, col_mat, r=.03, h=.026, lay=0, tailp=None, z=0):
    lathe("spb", [(0, h + .001), (r * .3, h + .001), (r * .34, h - .001), (r * .34, 0)], ENVM, (x, y, DZ + z), n=48)
    V = [(r * .34, h - .001)]
    for k in range(9): a = r * (.36 + .62 * k / 9); V += [(a, h), (a + r * .034, h + .0007), (a + r * .066, h - .0012)]
    V += [(r * .985, h - .001)] + [(r * (.985 + .01 * math.sin(k * 2.2)), h - .002 - (h - .003) * k / 12) for k in range(13)]; lathe("rib", V, col_mat, (x, y, DZ + z), n=72)
    if tailp:
        n = len(tailp) - 1
        def f(u, v): i = min(int(u * n), n - 1); t = u * n - i; a, b = tailp[i], tailp[i + 1]; return x + a[0] + (b[0] - a[0]) * t, y + a[1] + (b[1] - a[1]) * t, DZ + z + .002 + (h - .005) * v * (1 - .0 * u)
        q = grid("rt", f, 60, 2, col_mat); q.modifiers.new("s", "SOLIDIFY").thickness = .0007
curl = lambda r0, a0, a1, k, cx=0, cy=0: [(cx + (r0 + k * i / 40) * math.cos(a0 + (a1 - a0) * i / 40), cy + (r0 + k * i / 40) * math.sin(a0 + (a1 - a0) * i / 40)) for i in range(41)]
SG = plain("sgold", "#b98d4c", .3, .3, Sheen_Weight=.3); SI = plain("sivory", "#e4d3b0", .38, Sheen_Weight=.4); SF = plain("sforest", "#1f4030", .32, Sheen_Weight=.4)
spool(-.03, -.165, SAT, .03, .03, tailp=curl(.0295, 0, 3.6, .035)); spool(.045, -.12, SG, .024, .024); spool(-.02, -.095, SF, .027, .022)
spool(-.36, -.40, SI, .036, .034, tailp=curl(.035, -1.2, 2.6, .05)); spool(-.44, -.34, BURGV, .034, .028); spool(-.415, -.445, SG, .026, .02)
# 가위, 만년필, 실링왁스
def scissors(x, y, a, s=1):
    e = bpy.data.objects.new("sc", None); COL.objects.link(e); e.location = (x, y, DZ + .004); e.rotation_euler = (0, 0, a); e.scale = (s,) * 3
    for q in (-1, 1):
        o = obj("bl", [(-.004, 0, 0), (.004, 0, 0), (.0055 * 1, .012, 0), (.0008, .078, 0), (-.0022, .02, 0)], [(0, 1, 2, 3, 4)], GOLDM, None, False); m = o.modifiers.new("s", "SOLIDIFY"); m.thickness = .0022; m = o.modifiers.new("b", "BEVEL"); m.width = .0006
        o.rotation_euler = (0, 0, q * .2); o.location.z = q * .0012; o.scale.x = q; o.parent = e
        pts = [(math.cos(t) * .0145 * 1, math.sin(t) * .02, 0) for t in [k * math.pi / 9 for k in range(19)]]; r = tube("rg", pts, .0026, GOLDM, 10, (q * .021, -.052, 0), (0, 0, q * .25)); r.parent = e
        r = tube("ar", [(q * -.001, .004, 0), (q * .002, -.012, 0), (q * .009, -.026, 0), (q * .014, -.036, 0)], .0027, GOLDM, 10); r.parent = e
    o = lathe("pv", [(0, .004), (.003, .0035), (.0036, .001), (.0036, -.003), (0, -.003)], BRASS); o.parent = e
scissors(.37, -.52, .55, 1.15); scissors(.075, -.18, -1.9, .62)
def pen(x, y, a):
    e = bpy.data.objects.new("pen", None); COL.objects.link(e); e.location = (x, y, DZ + .008); e.rotation_euler = (0, math.pi / 2, a); PB = plain("penb", "#3d0f17", .1, 0, Coat_Weight=1)
    for pr, m in [([(0, -.062), (.004, -.061), (.0062, -.045), (.0066, 0), (.006, .024)], PB), ([(.0067, -.004), (.007, -.003), (.007, .001), (.0067, .002)], GOLDM), ([(.006, .024), (.0063, .025), (.0063, .028), (.0052, .029)], GOLDM), ([(.0052, .029), (.0042, .044), (.0038, .046), (0, .046)], PB)]: o = lathe("pp", pr, m, n=32); o.parent = e
    o = obj("nib", [(-.0032, 0, .044), (.0032, 0, .044), (.0036, .001, .052), (0, .0015, .066), (-.0036, .001, .052)], [(0, 1, 2, 3, 4)], GOLDM, None, False); o.modifiers.new("s", "SOLIDIFY").thickness = .0008; o.parent = e
pen(.33, -.66, -1.9); pen(.21, -.40, 2.6)
WAXB = plain("waxb", "#6e1722", .32, 0, .3, 40, Subsurface_Weight=.2, Subsurface_Scale=.005)
def stamp(x, y, a):
    e = bpy.data.objects.new("st", None); COL.objects.link(e); e.location = (x, y, DZ + .0125); e.rotation_euler = (0, math.pi / 2 - .06, a)
    for pr, m in [([(0, -.03), (.0125, -.03), (.0125, -.022), (.008, -.018), (.006, -.012)], BRASS), ([(.006, -.012), (.009, -.004), (.0105, .014), (.0085, .03), (.0065, .036), (.0085, .044), (.0075, .052), (0, .056)], WALNUT)]: o = lathe("sp", pr, m); o.parent = e
stamp(-.335, -.60, 2.2); stamp(-.2, -.37, .9)
for x, y, a, m in [(-.375, -.69, .5, WAXB), (-.36, -.72, .62, plain("waxg", "#a77a35", .3, .3)), (-.235, -.335, -.4, WAXB)]: box("wstick", (.075, .0105, .0105), (x, y, DZ + .0055), m, (0, 0, a), .0018)
def seal(x, y, m, s=1, z=0):
    def f(u, v): a = 2 * math.pi * u; r = v * (.0135 + .0014 * math.sin(3 * a + x * 90) + .0009 * math.sin(7 * a)) * s; h = .0034 if v < .68 else .0048 if v < .86 else .0045 * max(0, (1 - v) / .14) ** .5; return r * math.cos(a), r * math.sin(a), h
    o = grid("seal", f, 60, 16, m, loc=(x, y, DZ + z)); q = inst(MU[0], (x, y, DZ + z + .0034), (0, -math.pi / 2, math.pi / 2), (.0035 * s, .013 * s, .013 * s)); q.data = q.data.copy(); q.data.materials[0] = m
seal(-.29, -.655, WAXB); seal(-.265, -.70, bpy.data.materials["waxg"]); seal(-.255, -.385, WAXB)
# 종이들
def sheet(x, y, w, h, a, tex, z=0, curlk=.0):
    grid("sheet", lambda u, v: ((u - .5) * w, (v - .5) * h, .0005 + curlk * max(0, u + v - 1.55) ** 2), 24, 24, image("s" + tex, tex + ".png", (w * 6, h * 6, 1), .75, .2), loc=(x, y, DZ + z), rot=(0, 0, a))
for i, (x, y, w, h, a, t) in enumerate([(-.56, -.62, .2, .28, .3, "green-tartan"), (-.53, -.66, .2, .28, .12, "cherry"), (-.50, -.72, .2, .28, -.1, "burgundy-check"), (.56, -.70, .2, .28, -.32, "rose"), (.53, -.76, .2, .28, -.1, "snowflake"), (.50, -.84, .2, .28, .1, "bow"), (.44, -.27, .16, .22, .5, "tree"), (-.255, -.13, .15, .2, .35, "burgundy-check"), (-.23, -.09, .15, .2, -.1, "rose"), (.27, -.09, .16, .2, -.2, "mushroom")]): sheet(x, y, w, h, a, t, .0004 * (i % 4 + 1), .05)
SPM = [plain(f"stp{i}", c, .7, 0, .3, 400) for i, c in enumerate(["#8a2f36", "#2f5142", "#a9763f", "#6c4a68" if 0 else "#97625a"])]
def pstamp(x, y, a, m, z=.001):
    w, h = .021, .026; pts = []; n1, n2 = 8, 10
    for (ax, ay, bx, by, n) in [(-w / 2, -h / 2, w / 2, -h / 2, n1), (w / 2, -h / 2, w / 2, h / 2, n2), (w / 2, h / 2, -w / 2, h / 2, n1), (-w / 2, h / 2, -w / 2, -h / 2, n2)]:
        nx, ny = (by - ay), -(bx - ax); l = math.hypot(nx, ny)
        for i in range(n * 4): t = i / (n * 4); d = -.0007 * max(0, math.sin(t * n * 2 * math.pi)); pts.append((ax + (bx - ax) * t + nx / l * d, ay + (by - ay) * t + ny / l * d, 0))
    obj("ps", pts, [tuple(range(len(pts)))], PAPERM, None, False, (x, y, DZ + z), (0, 0, a)).modifiers.new("s", "SOLIDIFY").thickness = .0003
    box("pi", (w * .78, h * .8, .0002), (x, y, DZ + z + .0003), m, (0, 0, a), 0); q = inst(MU[int(abs(x * 1000)) % 5], (x, y, DZ + z + .0006), (0, -math.pi / 2, a + math.pi / 2), (.0008, .013, .013)); q.data = q.data.copy(); q.data.materials[0] = PAPERM
for i, (x, y, a) in enumerate([(.345, -.40, .3), (.37, -.385, -.2), (.36, -.425, .9), (.39, -.42, .1), (.20, -.36, -.3), (.225, -.345, .2), (.235, -.38, .6)]): pstamp(x, y, a, SPM[i % 4], .001 + .0005 * i)
candle(-.33, -.175, DZ, .1, .013, light=1.0); candle(.335, -.20, DZ, .15, .013, light=1.0); candle(.40, -.16, DZ, .1, .013, light=.8)
for x, y, s in ((-.21, -.27, .95), (.265, -.235, .9), (-.30, -.3, 1.05), (.45, -.45, 1.1), (-.46, -.55, 1)): pinecone((x, y, DZ + .021 * s), (1.35, R.uniform(-.4, .4), R.uniform(0, 6)), s)
sprig(-.31, -.02, DZ, -.5, 3); sprig(-.42, -.24, DZ, .2, 4); sprig(.34, -.05, DZ, 3.5, 3); sprig(.52, -.36, DZ, 2.6, 4); sprig(.0, -.03, DZ, .1, 2); sprig(-.62, -.45, DZ, .4, 4); sprig(.7, -.55, DZ, 2.9, 3)
for x, y in ((-.24, -.205), (-.225, -.215), (.30, -.29), (.31, -.28), (.305, -.27)): lathe("berry", [(0, -.005), (.0042, -.0025), (.005, 0), (.0042, .003), (0, .005)], GLASS[0], (x, y, DZ + .005), n=16)

# ───────── 조명, 렌더 설정 ─────────
AMB = [area((-1.3, .5, 2.7), (.1, 2.7, 1.1), 1.0, 62, (1, .77, .5)), area((1.0, .7, 1.2), (0, 2.6, .6), .8, 16, (1, .7, .42)), area((-.5, -.9, 3.1), (0, .4, .6), 1.6, 34, (1, .74, .48)), area((.9, 1.4, 3.0), (0, 2.8, .9), 1.4, 30, (1, .72, .44)), area((WX, 5.2, 2.6), (-.4, 1.5, .4), 1.4, 46, (.42, .6, 1)), area((-.75, -.2, 1.95), (.02, -.55, DZ), .5, 5.0, (1, .76, .5))]
W = bpy.data.worlds.new("w"); S.world = W; W.use_nodes = True; W.node_tree.nodes["Background"].inputs[0].default_value = rgb("#3a2a22"); W.node_tree.nodes["Background"].inputs[1].default_value = .22
S.render.engine = "CYCLES"; pr = bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type = "OPTIX"; pr.get_devices()
for d in pr.devices: d.use = d.type == "OPTIX"
S.cycles.device = "GPU"; S.cycles.samples = SPP; S.cycles.use_denoising = True; S.cycles.denoiser = "OPENIMAGEDENOISE"; S.cycles.denoising_use_gpu = True; S.cycles.max_bounces = 6; S.cycles.transparent_max_bounces = 16; S.cycles.sample_clamp_indirect = 6; S.cycles.caustics_reflective = S.cycles.caustics_refractive = False
S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"; S.view_settings.exposure = .55; S.render.use_persistent_data = True; S.render.image_settings.file_format = "PNG"
S.use_nodes = True; T = S.node_tree; T.nodes.clear(); rl = T.nodes.new("CompositorNodeRLayers"); gl = T.nodes.new("CompositorNodeGlare"); co = T.nodes.new("CompositorNodeComposite")
gl.glare_type = "BLOOM"
for k, v in (("Threshold", 1.6), ("Strength", .28), ("Size", .42)):
    if k in gl.inputs: gl.inputs[k].default_value = v
T.links.new(rl.outputs[0], gl.inputs[0]); T.links.new(gl.outputs[0], co.inputs[0])
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); COL.objects.link(cam); S.camera = cam; cam.data.sensor_fit = "VERTICAL"; cam.data.clip_start = .02

# 시점: 위치, 바라보는 곳, 세로 화각
VIEWS = {
    "p": {"size": (1080, 2160), "room": ((0, -1.50, 1.52), (0, 1.0, .98), 66), "desk": ((0, -1.10, 1.70), (0, -.565, .74), 48), "tree": ((0, .0, 1.06), (0, 1.75, .36), 60)},
    "l": {"size": (2000, 1250), "room": ((0, -1.62, 1.62), (0, 1.2, 1.14), 53), "desk": ((0, -1.16, 1.60), (0, -.53, .74), 36), "tree": ((0, -.02, 1.02), (0, 1.9, .47), 50)},
}


def aim(loc, tgt, fov):
    cam.location = loc; cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); cam.data.angle_y = math.radians(fov)


def res(k, f=1.0): S.render.resolution_x, S.render.resolution_y = [int(v * f) // 2 * 2 for v in VIEWS[k]["size"]]; S.render.resolution_percentage = 100


def render(p): S.render.filepath = os.path.join(OUT, p); bpy.ops.render.render(write_still=True); print("DONE", p, flush=True)


def points(k, v):
    """전구·촛불·창·편지 자리의 화면 좌표(0~1). 가려진 전구는 뺀다"""
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); o = cam.matrix_world.translation; out = {"lights": [], "flames": []}
    def pr(p): c = world_to_camera_view(S, cam, p); return [round(c.x, 4), round(1 - c.y, 4)], c.z
    for key, src, eps in (("lights", LIGHTS, .03), ("flames", FLAMES, .04)):
        for p in src:
            q, z = pr(p)
            if z < 0 or not (0 < q[0] < 1 and 0 < q[1] < 1): continue
            d = p - o; hit, loc, *_ = S.ray_cast(dg, o, d.normalized(), distance=d.length - eps)
            if not hit: out[key].append(q + [round(z, 2)])
    out["fire"] = pr(Vector((FX, WY - .2, .3)))[0]
    w, h, y, zz = .50, .355, 1.64, .016; tl = math.radians(14)
    out["env"] = [pr(Vector((BX + sx * w / 2, y + (h * math.sin(tl) if t else 0), zz + (h * math.cos(tl) if t else 0))))[0] for t, sx in ((1, -1), (1, 1), (0, 1), (0, -1))]
    return out


if JOB == "test":
    for k in ARGV[2].split(","):
        a, v = k.split("-"); res(a, .5); aim(*VIEWS[a][v]); render(f"test_{k}.png")
elif JOB == "stills":
    ONLY = ARGV[2].split(",") if len(ARGV) > 2 else ["room", "desk", "tree"]; pj = os.path.join(OUT, "points.json"); meta = json.load(open(pj)) if os.path.exists(pj) else {}
    for a in VIEWS:
        for v in ONLY:
            res(a); aim(*VIEWS[a][v]); meta[f"{v}-{a}"] = points(a, v); render(f"{v}-{a}.png")
    json.dump(meta, open(os.path.join(OUT, "points.json"), "w"))
    # 벽난로 불빛만 켠 층
    keep = [o for o in COL.objects if o.type == "LIGHT" and o not in FIREL]
    for o in keep: o.hide_render = True
    BULB.node_tree.nodes["Emission"].inputs[1].default_value = 0; FLAME.node_tree.nodes["Emission"].inputs[1].default_value = 0; W.node_tree.nodes["Background"].inputs[1].default_value = 0; GL.m.node_tree.nodes["Emission"].inputs[1].default_value = 0; SNOWE.node_tree.nodes["Emission"].inputs[1].default_value = 0; FARTREE.node_tree.nodes["Emission"].inputs[1].default_value = 0; sm.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0
    for a in VIEWS:
        for v in [q for q in ONLY if q != "desk"]: res(a, .5); aim(*VIEWS[a][v]); render(f"{v}-{a}-fire.png")
    # 창 유리 마스크 (눈이 내릴 자리)
    T.links.new(rl.outputs[0], co.inputs[0]); BL = emit("black", "#000000", 0); WH = emit("white", "#ffffff", 1); S.view_settings.view_transform = "Raw"; S.view_settings.look = "None"; S.view_settings.exposure = 0; S.cycles.samples = 16; S.cycles.use_denoising = False
    outside = {GL.m.name, SNOWE.name, FARTREE.name}
    for o in COL.objects:
        if hasattr(o.data, "materials"):
            for i, m in enumerate(o.data.materials):
                if m and m.name not in ("black", "white"): o.data.materials[i] = WH if m.name in outside else BL
    for a in VIEWS:
        for v in [q for q in ONLY if q != "desk"]: res(a, .5); aim(*VIEWS[a][v]); render(f"{v}-{a}-mask.png")
elif JOB == "video":
    N = 48; ease = lambda t: t * t * t * (t * (t * 6 - 15) + 10)
    for a in ARGV[2].split(","):
        for A, B in (("room", "desk"), ("desk", "tree")):
            res(a, .667 if a == "p" else .64); (p0, t0, f0), (p1, t1, f1) = VIEWS[a][A], VIEWS[a][B]
            for i in range(N):
                s = ease(i / (N - 1)); mid = (0, -.05, 1.72) if B == "tree" else tuple((x + y) / 2 for x, y in zip(p0, p1))
                p = [(1 - s) ** 2 * x + 2 * s * (1 - s) * m + s * s * y for x, m, y in zip(p0, mid, p1)]
                t = [x + (y - x) * s for x, y in zip(t0, t1)]
                if B == "tree": s2 = ease(min(1, i / (N - 1) * 1.15)); t = [x + (y - x) * s2 for x, y in zip(t0, t1)]; t[1] = max(t[1], p[1] + .35)
                fp = os.path.join(OUT, f"v/{A}-{B}-{a}/{i:03d}.png")
                if os.path.exists(fp) and os.path.getsize(fp) > 1000: continue
                aim(p, t, f0 + (f1 - f0) * s); render(f"v/{A}-{B}-{a}/{i:03d}.png")
elif JOB == "save": bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "room.blend"))
