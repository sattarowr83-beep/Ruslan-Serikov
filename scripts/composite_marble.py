"""Ставит фото десертов (белый студийный фон) на мраморный фон в стиле референса.
Изделия — непрозрачно (маска), белый фон и родные тени — «умножением» на мрамор.
Результат — холст в координатах фото с полями OX/OY (камера в ролике ездит по нему).
python scripts/composite_marble.py"""
from PIL import Image, ImageFilter
import numpy as np, os
from scipy import ndimage as ndi
D = os.path.join(os.path.dirname(__file__), '..', 'public', 'tvorog')
OX, OY = 300, 500                       # поля вокруг фото 1086×1448
PW, PH = 1086, 1448
CW, CH = PW + 2 * OX, PH + 2 * OY + 100
TABLE_AT = 650                          # на какой высоте фото начинается стол фона

plate = Image.open(os.path.join(D, 'plate_marble.jpg')).convert('RGB')
sc = CW / plate.width
plate_s = plate.resize((CW, int(plate.height * sc)), Image.LANCZOS)
top = int(OY + TABLE_AT - 956 * sc)     # 956 — край стола на plate_marble.jpg
canvas0 = Image.new('RGB', (CW, CH), (238, 233, 226)); canvas0.paste(plate_s, (0, top))
C0 = np.asarray(canvas0).astype(float) / 255

def product_mask(P):
    dark = 1 - P.min(2); sat = P.max(2) - P.min(2)
    m = (dark > 0.10) | (sat > 0.10)
    m = ndi.binary_opening(m, iterations=3)          # убрать тонкие рёбра прозрачных коробок
    m = ndi.binary_closing(m, iterations=4)
    holes = ndi.binary_fill_holes(m) & ~m              # просветы внутри изделия (крем) — тоже изделие,
    hl, hn = ndi.label(holes)                          # но большие просветы (сквозь прозрачную коробку) — нет
    ha = ndi.sum(holes, hl, range(1, hn + 1))
    m = m | np.isin(hl, 1 + np.nonzero(ha < 2500)[0])
    lab, n = ndi.label(m); areas = ndi.sum(m, lab, range(1, n + 1))
    m = np.isin(lab, 1 + np.nonzero(areas > 4000)[0])
    return ndi.gaussian_filter(m.astype(float), 1.5)

def put(C, P, x, y, alpha=None):
    h, w = P.shape[:2]
    R = C[y:y + h, x:x + w]
    M = product_mask(P)[..., None]
    comp = M * P + (1 - M) * (R * P)
    if alpha is not None: comp = alpha * comp + (1 - alpha) * R
    C[y:y + h, x:x + w] = comp

def load(name):
    return np.asarray(Image.open(os.path.join(D, name)).convert('RGB')).astype(float) / 255

def save(C, name):
    Image.fromarray((np.clip(C, 0, 1) * 255 + 0.5).astype('uint8')).save(os.path.join(D, name), quality=92); print(name)

for name in ['three_choco', 'choco_slice', 'tiramisu', 'pistachio', 'choco_flower']:
    C = C0.copy(); put(C, load(name + '_w.jpg'), OX, OY); save(C, name + '_marble.jpg')
    if name == 'choco_flower':
        base = C.copy()
        for cup, (left, top_, s) in {'latte': (752, 925, 1.0), 'espresso': (705, 958, 0.95)}.items():
            im = Image.open(os.path.join(D, f'cup_{cup}_w.png'))
            im = im.resize((int(im.width * s), int(im.height * s)), Image.LANCZOS)
            a = np.asarray(im).astype(float) / 255
            C2 = base.copy(); put(C2, a[..., :3], OX + left, OY + top_, a[..., 3:4])
            save(C2, f'choco_flower_{cup}_marble.jpg')
print('canvas', CW, CH, 'offset', OX, OY)
