"""art/out 의 렌더 결과를 웹용으로 변환한다.  python art/pack.py"""
import os, json, shutil, subprocess
from pathlib import Path
import os, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

HERE = Path(__file__).parent; O = HERE / "out"; PUB = HERE.parent / "public"; A = PUB / "assets"; FF = str(HERE.parent.parent / "tools/ffmpeg-2025-09-18-git-c373636f55-essentials_build/bin/ffmpeg.exe")
for d in ("room", "ribbon", "chocolate"): (A / d).mkdir(parents=True, exist_ok=True)
for o in "pl":
    for v in ("room", "desk", "tree"): Image.open(O / f"{v}-{o}.png").convert("RGB").save(A / f"room/{v}-{o}.webp", quality=84, method=6)
    for v in ("room", "tree"):
        Image.open(O / f"{v}-{o}-fire.png").convert("RGB").save(A / f"room/{v}-{o}-fire.webp", quality=70, method=6)
        m = Image.open(O / f"{v}-{o}-mask.png").convert("L"); w = Image.new("RGBA", m.size, (255, 255, 255, 0)); w.putalpha(m); w.save(A / f"room/{v}-{o}-mask.webp", quality=60, method=6)
    for v in ("room-desk", "desk-tree"):
        d = O / f"v/{v}-{o}"
        if len(list(d.glob("*.png"))) == 48: subprocess.run([FF, "-y", "-loglevel", "error", "-framerate", "24", "-i", str(d / "%03d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "24", "-preset", "slow", "-g", "12", "-movflags", "+faststart", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-vf", "scale=out_color_matrix=bt709", str(A / f"room/{v}-{o}.mp4")], check=True)
        else: print("영상 프레임 부족:", d, len(list(d.glob("*.png"))))
for f in (O / "ribbon").glob("*.png"):
    im = Image.open(f); im = im.convert("L") if "mask" in f.name else im.convert("RGBA"); im.save(A / f"ribbon/{f.stem}.webp", quality=88, method=6)
SRC = HERE.parent.parent / "melio_opera/img"
for i in range(1, 6): shutil.copy(SRC / f"s{i}.webp", A / f"chocolate/{i}.webp")
B = Path(os.environ.get("MELIO_PHOTOS", HERE / "photos"))  # 다크.png, 밀크.png 원본이 있는 폴더
for n, f in (("dark", "다크.png"), ("milk", "밀크.png")): im = Image.open(B / f).convert("RGBA"); im.crop(im.getbbox()).save(A / f"chocolate/{n}.webp", quality=88)
(HERE.parent / "src/data").mkdir(exist_ok=True); shutil.copy(O / "points.json", HERE.parent / "src/data/points.json")
im = Image.open(O / "room-l.png").convert("RGB"); im.crop((0, 60, 2000, 1110)).resize((1200, 630), Image.LANCZOS).save(PUB / "og.jpg", quality=86)
ic = Image.open(A / "chocolate/1.webp").convert("RGBA"); ic.thumbnail((140, 140)); q = Image.new("RGBA", (192, 192), (112, 36, 43, 255)); q.alpha_composite(ic, ((192 - ic.width) // 2, (192 - ic.height) // 2)); q.convert("RGB").save(PUB / "icon.png")
print("\n".join(f"{f.stat().st_size//1024:6d} KB  {f.relative_to(A)}" for f in sorted(A.rglob("*")) if f.is_file() and f.stat().st_size > 60000))
t = Image.open(O / "tool.png"); t.crop(t.getbbox()).save(A / "ribbon/tool.webp", quality=90)
