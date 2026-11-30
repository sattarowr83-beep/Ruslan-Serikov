"""Достаёт силуэт оригинального логотипа tvorog из неоновой картинки (по тонким светлым
контурам букв) и сохраняет его в фирменном зелёном на прозрачном фоне.
Нужны numpy, scipy, Pillow:  python scripts/extract_logo.py public/tvorog/logo_neon.png public/tvorog/logo_green.png"""
from PIL import Image, ImageFilter
import numpy as np, sys
from scipy import ndimage as ndi

src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('L')
a = np.asarray(im).astype(float)
b = np.asarray(im.filter(ImageFilter.GaussianBlur(4))).astype(float)
ridge = a - b

def letters(thr, min_speck, dil):
    r = ridge > thr
    rl, rn = ndi.label(r, structure=np.ones((3, 3)))
    sizes = ndi.sum(r, rl, range(1, rn + 1))
    r = np.isin(rl, 1 + np.nonzero(sizes >= min_speck)[0])
    R = ndi.binary_dilation(r, iterations=dil)
    lab, n = ndi.label(~R)
    areas = ndi.sum(~R, lab, range(1, n + 1))
    bg = lab[0, 0]
    depth = {bg: 0}; frontier = [bg]
    while frontier:
        nxt = []
        for k in frontier:
            ring = ndi.binary_dilation(lab == k, iterations=dil * 3 + 3) & (lab != k) & (lab > 0)
            for j in np.unique(lab[ring]):
                if j not in depth and areas[j - 1] >= 60:
                    depth[j] = depth[k] + 1; nxt.append(j)
        frontier = nxt
    fill = np.isin(lab, [k for k, d in depth.items() if d % 2 == 1])
    return ndi.binary_dilation(fill, iterations=dil)

def letters_parity(thr, dil):
    R = ndi.binary_dilation(ridge > thr, iterations=dil)
    lab, n = ndi.label(~R)
    bg = lab[0, 0]; fill = np.zeros_like(R); rng = np.random.default_rng(0)
    for k in range(1, n + 1):
        if k == bg: continue
        pts = np.argwhere(lab == k)
        if len(pts) < 60: continue
        sel = pts[rng.choice(len(pts), min(51, len(pts)), replace=False)]
        votes = 0
        for y, xx in sel:
            row = R[y, :xx].astype(np.int8)
            votes += (np.count_nonzero(np.diff(row) == 1) + int(row[0])) % 2
        if votes > len(sel) / 2: fill |= lab == k
    return ndi.binary_dilation(fill, iterations=dil)

A = letters_parity(2.5, 2)   # надёжно ловит «t» и «g»
B = letters(3.0, 3, 3)    # надёжно ловит «voro»
x = np.arange(a.shape[1])[None, :]
fill = np.where((x < 240) | (x > 1185), A, B)
fill = ndi.binary_opening(fill, iterations=2)
lab, n = ndi.label(fill)
areas = ndi.sum(fill, lab, range(1, n + 1))
fill = np.isin(lab, 1 + np.nonzero(areas >= 2000)[0])
ys, xs = np.nonzero(fill)
x0, y0, x1, y1 = xs.min() - 6, ys.min() - 6, xs.max() + 7, ys.max() + 7
m = Image.fromarray((fill[y0:y1, x0:x1] * 255).astype('uint8'))
m = m.resize((m.width * 2, m.height * 2), Image.LANCZOS).filter(ImageFilter.GaussianBlur(2.2))
m = m.point(lambda v: 0 if v < 90 else (255 if v > 165 else int((v - 90) * 255 / 75)))
g = Image.new('RGBA', m.size, (86, 115, 66, 255)); g.putalpha(m)
g.save(out); print('saved', g.size)
