"""Готовит фотореалистичную чашку (сгенерирована по нашему кадру) к вклейке в ролик.
Берёт область чашки, выравнивает фон вокруг неё под молочный цвет ролика (тона самой
чашки не трогает), делает мягкий овальный вырез; правый край — жёсткий (уходит за кадр).
python scripts/cup_patch.py <gen.png> <x0,y0,x1,y1> <cx,cy,rx,ry> <out.png> [gold_x_max] [kill_polygon]
cx,cy,rx,ry — эллипс чашки с блюдцем и тенью в координатах патча;
gold_x_max — левее этой линии убирается золотая подложка десерта, попавшая в кадр."""
from PIL import Image, ImageFilter
import numpy as np, sys

src = sys.argv[1]
x0, y0, x1, y1 = map(int, sys.argv[2].split(','))
ecx, ecy, erx, ery = map(float, sys.argv[3].split(','))
out = sys.argv[4]
gold_x = int(sys.argv[5]) if len(sys.argv) > 5 else 0
# необязательный многоугольник «x,y;x,y;…» — область, которую убрать целиком (край подложки)
kill_poly = [tuple(map(float, q.split(','))) for q in sys.argv[6].split(';')] if len(sys.argv) > 6 else None
import os
CREAM = np.array([float(v) for v in os.environ.get("CUP_BG", "246,239,228").split(",")])   # цвет, к которому выравнивается фон вокруг чашки

a = np.asarray(Image.open(src).convert('RGB').crop((x0, y0, x1, y1))).astype(float)
h, w = a.shape[:2]
yy, xx = np.mgrid[0:h, 0:w]
blur = lambda m, r: np.asarray(Image.fromarray((np.clip(m, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r))).astype(float) / 255

ell = (((xx - ecx) / erx) ** 2 + ((yy - ecy) / ery) ** 2)
lum = a.mean(2); sat = a.max(2) - a.min(2)
gold = (xx < gold_x) & (ell > 0.8) & (a[..., 0] - a[..., 2] > 22)
gold = blur(gold.astype(float), 6) > 0.03
# фон: светлые малонасыщенные пиксели вне эллипса
bgmask = (ell > 1.0) & (lum > 150) & (sat < 40) & ~gold
A = np.stack([np.ones(bgmask.sum()), xx[bgmask] / w, yy[bgmask] / h], 1)
field = np.zeros_like(a)
for c in range(3):
    coef, *_ = np.linalg.lstsq(A, a[..., c][bgmask], rcond=None)
    field[..., c] = coef[0] + coef[1] * xx / w + coef[2] * yy / h
wgt = blur((ell <= 0.85).astype(float), 26)            # внутри — родные тона
gain = 1 + (CREAM / field - 1) * (1 - wgt)[..., None]
graded = np.clip(a * gain, 0, 255)

alpha = blur((ell <= 1.0).astype(float), 22)
alpha = np.where(xx > w - 30, np.maximum(alpha, (ell <= 1.25)), alpha)   # к правому краю без растушёвки
alpha *= np.clip((h - 1 - yy) / 30, 0, 1) * np.clip(yy / 30, 0, 1)   # верх/низ — край исходного кадра
alpha *= 1 - blur(gold.astype(float), 10)
if kill_poly:
    from PIL import ImageDraw
    km = Image.new('L', (w, h), 0); ImageDraw.Draw(km).polygon(kill_poly, fill=255)
    alpha *= 1 - blur(np.asarray(km) / 255.0, 8)
Image.fromarray(np.dstack([graded, np.clip(alpha, 0, 1) * 255]).astype('uint8'), 'RGBA').save(out)
print('saved', out, (w, h), 'bg px', int(bgmask.sum()))
