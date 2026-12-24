"""봉투에 묶는 리본 렌더.  blender -b -P art/ribbons.py -- ribbons 96
흰색으로 렌더한 뒤 웹에서 고른 색을 입힌다. (체크·레이스는 무늬 마스크를 함께 만든다)"""
import os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "room.py"), encoding="utf8").read()
exec(compile(src.split("# ───────── 방 ─────────")[0], "room.py", "exec"))
import numpy as np
RO = os.path.join(OUT, "ribbon"); os.makedirs(RO, exist_ok=True)

im = bpy.data.images.load(os.path.join(TEX, "lace.png")); im.colorspace_settings.name = "Non-Color"  # gen_lace.py 결과


def white(kind):
    m = M("w" + kind); m.set(Base_Color=(.62, .62, .62, 1))
    uv = m.add("TexCoord").outputs["UV"]
    if kind == "satin": m.set(Roughness=.3, Sheen_Weight=.25, Anisotropic=.5, Coat_Weight=.12, Coat_Roughness=.3)
    if kind == "velvet": m.set(Base_Color=(.38, .38, .38, 1), Roughness=.9, Sheen_Weight=1, Sheen_Roughness=.3); m.bump(m.noise(260, 3, m.coord()), .35, .004)
    if kind in ("check", "lace"): m.set(Roughness=.8, Sheen_Weight=.3)
    if kind in ("check", "lace"): m.bump(m.noise(180, 2, m.coord()), .3, .003)
    if kind == "lace":
        mp = m.add("Mapping"); mp.inputs["Scale"].default_value = LS; m.link(uv, mp.inputs[0]); t = m.add("TexImage"); t.image = im; m.link(mp.outputs[0], t.inputs[0]); m.link(t.outputs[0], m.b.inputs["Alpha"]); m.set(Base_Color=(.8, .8, .8, 1))
    if kind == "twine":
        m.set(Roughness=.85, Sheen_Weight=.4); w = m.add("TexWave"); w.inputs["Scale"].default_value = 9; w.inputs["Distortion"].default_value = 2; w.inputs["Detail"].default_value = 3; m.link(m.coord((1, 1, 1), "Object", (.7, .7, .7)), w.inputs[0]); m.bump(w.outputs["Fac"], .9, .02)
        m.link(m.ramp(w.outputs["Fac"], [(0, .28), (1, .7)]), m.b.inputs["Base Color"])
    return m.m


def checkmask():
    m = M("cm"); mp = m.add("Mapping"); mp.inputs["Scale"].default_value = CS; m.link(m.add("TexCoord").outputs["UV"], mp.inputs[0]); s = m.add("SeparateXYZ"); m.link(mp.outputs[0], s.inputs[0]); out = []
    for i in (0, 1):
        f = m.add("Math", operation="FRACT"); m.link(s.outputs[i], f.inputs[0]); g_ = m.add("Math", operation="GREATER_THAN"); g_.inputs[1].default_value = .5; m.link(f.outputs[0], g_.inputs[0]); out.append(g_.outputs[0])
    a = m.add("Math", operation="ADD"); m.link(out[0], a.inputs[0]); m.link(out[1], a.inputs[1]); h = m.add("Math", operation="MULTIPLY"); h.inputs[1].default_value = .5; m.link(a.outputs[0], h.inputs[0])
    e = m.add("Emission"); m.link(h.outputs[0], e.inputs[0]); m.link(e.outputs[0], m.o.inputs[0]); return m.m


S.render.engine = "CYCLES"; pr = bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type = "OPTIX"; pr.get_devices()
for d in pr.devices: d.use = d.type == "OPTIX"
S.cycles.device = "GPU"; S.cycles.samples = SPP; S.cycles.use_denoising = True; S.render.film_transparent = True; S.view_settings.view_transform = "Standard"; S.render.image_settings.color_mode = "RGBA"
W = bpy.data.worlds.new("w"); S.world = W; W.use_nodes = True; W.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); W.node_tree.nodes["Background"].inputs[1].default_value = .32
area((-2.2, -2.6, 2.6), (0, 0, 0), 1.2, 170, (1, 1, 1)); area((2.6, -1.6, .4), (0, 0, 0), .6, 26, (1, 1, 1)); area((.2, -1.2, 3), (0, 0, 0), .4, 40, (1, 1, 1))
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); COL.objects.link(cam); S.camera = cam; cam.data.type = "ORTHO"; cam.location = (0, -6, 0); cam.rotation_euler = (math.pi / 2, 0, 0)


def shot(file, w, h, scale, z=0): S.render.resolution_x, S.render.resolution_y = w, h; cam.data.ortho_scale = scale; cam.location.z = z; S.render.filepath = os.path.join(RO, file); bpy.ops.render.render(write_still=True); print("DONE", file, flush=True)


def strip(mat, twine=False):
    if twine: return [tube("tw", [(-3.2 + .2 * i, 0, .012 * math.sin(i * 1.3) + dz) for i in range(33)], .055, mat, 14) for dz in (-.075, .075)]
    return [grid("st", lambda u, v: ((u - .5) * 6.4, .012 * math.sin(v * 9 + u * 5) + .02 * math.sin(u * 31 + v * 2), (v - .5) * .84), 260, 24, mat)]


def twine_bow(mat):
    e = bpy.data.objects.new("tb", None); COL.objects.link(e)
    for s in (-1, 1):
        for k in (0, 1):
            L, Hh, dy = .95 - .13 * k, .30 - .05 * k, .05 * k
            o = tube("l", [(0, -.05 - dy, 0), (s * L * .4, -.12 - dy, Hh * .9), (s * L * .9, -.1 - dy, Hh * 1.1), (s * L * 1.08, -.04 - dy, Hh * .25), (s * L * .85, 0 - dy, -Hh * .5), (s * L * .35, .02 - dy, -Hh * .25), (0, -.02, 0)], .05, mat, 14); o.parent = e
        o = tube("t", [(0, 0, 0), (s * .16, -.03, -.3), (s * .38, 0, -.66), (s * .36, -.02, -.98), (s * .5, 0, -1.2)], .05, mat, 14); o.parent = e
    for q in (-.055, .045): o = tube("k", [(-.11, .02, q), (-.08, -.2, q), (.08, -.2, q + .02), (.11, .02, q + .01)], .055, mat, 14); o.parent = e
    return e


if "tool" in ARGV:  # 왁스에 찍는 황동 도장
    cam.location = (0, -6, 3.2); cam.rotation_euler = (math.atan2(6, 3.2), 0, 0)
    for prf, m in [([(0, 0), (.42, 0), (.44, .03), (.42, .16), (.30, .22), (.17, .34), (.13, .46), (.17, .50), (.17, .55)], BRASS), ([(.13, .55), (.2, .62), (.27, .9), (.23, 1.2), (.17, 1.42), (.2, 1.55), (.24, 1.72), (.2, 1.9), (.1, 1.98), (0, 2.0)], WALNUT)]: lathe("tool", prf, m, (0, 0, -.9), n=96)
    S.render.resolution_x, S.render.resolution_y = 420, 760; cam.data.ortho_scale = 2.5; S.render.filepath = os.path.join(OUT, "tool.png"); bpy.ops.render.render(write_still=True); sys.exit()
for kind in (ARGV[2].split(",") if len(ARGV) > 2 else ("satin", "velvet", "check", "lace", "twine")):
    LS = (5, 1, 1); CS = (9, 3.5, 1)
    mat = white(kind); b = twine_bow(mat) if kind == "twine" else make_bow("b", mat, thick=.006 if kind == "lace" else .012)
    shot(f"{kind}-bow.png", 900, 760, 2.55, -.36)
    if kind == "check":
        cm = checkmask(); old = [(o, o.data.materials[0]) for o in b.children]
        for o, _ in old: o.data.materials[0] = cm
        S.cycles.use_denoising = False; shot("check-bow-mask.png", 900, 760, 2.55, -.36); S.cycles.use_denoising = True
    for o in list(b.children): bpy.data.objects.remove(o)
    LS = (11, 1, 1); CS = (6.4 / .84 * 3.5, 3.5, 1); mat = white(kind); st = strip(mat, kind == "twine")
    shot(f"{kind}-strip.png", 1400, 210, 6)
    if kind == "check":
        cm = checkmask()
        for o in st: o.data.materials[0] = cm
        S.cycles.use_denoising = False; shot("check-strip-mask.png", 1400, 210, 6); S.cycles.use_denoising = True
    for o in st: bpy.data.objects.remove(o)
