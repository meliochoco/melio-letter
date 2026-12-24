"""레이스 리본 무늬(알파) 이미지. ribbons.py 보다 먼저 실행"""
import numpy as np
from pathlib import Path
from PIL import Image
n = 256; yy, xx = np.mgrid[0:n, 0:n] / n
def lace():
    a = np.zeros((n, n)); u = (xx * 4) % 1 - .5; v = yy
    net = (np.abs(np.sin((xx * 24 + yy * 12) * np.pi)) < .3) | (np.abs(np.sin((xx * 24 - yy * 12) * np.pi)) < .3); a[net & (np.abs(v - .5) < .4)] = .8
    for cy, r0 in ((.5, .17),):
        rr = np.hypot(u * .5, v - cy); th = np.arctan2(v - cy, u * .5); pet = r0 * (.62 + .38 * np.abs(np.cos(th * 3))); a[rr < pet] = 1; a[(rr < .035) & (rr > .018)] = .1
    for s in (0, 1):
        e = np.abs(v - s); sc = .05 + .075 * np.sqrt(np.clip(1 - (u * 2) ** 2, 0, 1)); base = .15 - e
        a[(np.abs(e - .15) < .02)] = 1; a[(e < .15) & (e > .13 - sc)] = 1; a[(np.hypot(u * .5, e - .075) < .022)] = 0
    return a
Image.fromarray((lace()*255).astype("uint8")[::-1]).resize((512,512), 3).save(Path(__file__).parent/"tex"/"lace.png")
