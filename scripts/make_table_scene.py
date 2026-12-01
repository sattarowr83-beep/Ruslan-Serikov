"""Реалистичная сцена для десертов: мраморная столешница во весь кадр в той же перспективе,
что и съёмка десертов (камера ≈30° к столу), мягкий свет из окна, тени листвы и контактные тени.
Десерты — исходные фото: изделие кладётся непрозрачно, белый фон и родные тени — «умножением»
на столешницу; общий свет и тени листвы ложатся и на стол, и на изделия.

Выход (холсты в координатах фото с полями OX/OY, по ним ездит камера в ролике):
  public/tvorog/<name>_table.jpg, choco_flower_{latte,espresso}_table.jpg, table_frame.jpg (кадр 1080×1920)
python scripts/make_table_scene.py"""
from PIL import Image, ImageFilter
import numpy as np, os
from scipy import ndimage as ndi

D = os.path.join(os.path.dirname(__file__), '..', 'public', 'tvorog')
OX, OY = 300, 500
PW, PH = 1086, 1448
CW, CH = PW + 2 * OX, PH + 2 * OY + 100
rng = np.random.default_rng(7)


# ---------------- мрамор ----------------
def fbm(h, w, octaves, base_res, seed):
    r = np.random.default_rng(seed); acc = np.zeros((h, w)); amp = 1.0; tot = 0.0
    for o in range(octaves):
        res = base_res * 2 ** o
        g = r.random((res + 1, res + 1))
        up = np.asarray(Image.fromarray((g * 255).astype('uint8')).resize((w, h), Image.BICUBIC)).astype(float) / 255
        acc += up * amp; tot += amp; amp *= 0.5
    return acc / tot


def marble(TW, TH, seed):
    yy, xx = np.mgrid[0:TH, 0:TW] / max(TW, TH)
    n1, n2, n3 = fbm(TH, TW, 7, 3, seed), fbm(TH, TW, 7, 4, seed + 1), fbm(TH, TW, 5, 6, seed + 2)

    def veins(dx, dy, freq, warp, width, n):
        v = np.abs(np.sin((xx * dx + yy * dy) * freq * np.pi + warp * n))
        return np.exp(-(v / width) ** 2)

    vein = (veins(1.0, 0.5, 2.6, 9.0, 0.03, n1) * np.clip((n3 - 0.4) * 3, 0, 1)
            + veins(-0.35, 1.0, 6.0, 12.0, 0.02, n2) * np.clip((n1 - 0.5) * 4, 0, 1) * 0.55
            + veins(0.8, -0.3, 12.0, 16.0, 0.013, n3) * np.clip((n2 - 0.52) * 4, 0, 1) * 0.3)
    vein = np.clip(vein, 0, 1)
    vein = ndi.gaussian_filter(vein, 0.9)
    halo = ndi.gaussian_filter(vein, 8)
    base = np.array([243, 238, 231.]) + (fbm(TH, TW, 5, 5, seed + 3) - 0.5)[..., None] * 9
    tex = base * (1 - 0.35 * halo[..., None]) + np.array([224, 212, 200.]) * 0.35 * halo[..., None]
    tex = tex * (1 - 0.6 * vein[..., None]) + np.array([182, 158, 138.]) * 0.6 * vein[..., None]
    tex += rng.normal(0, 1.4, tex.shape)
    return np.clip(tex, 0, 255).astype('uint8')


def persp_coeffs(dst, src):
    A, B = [], []
    for (x, y), (u, v) in zip(dst, src):
        A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; B += [u, v]
    return np.linalg.solve(np.array(A, float), np.array(B, float))


def tabletop(w, h, seed, fore=0.5):
    """Столешница в перспективе: вертикаль сжата (камера ≈30°), дальний край чуть уже ближнего."""
    TW, TH = int(w * 1.5), int(h * 1.5 / fore * 0.75)
    tex = Image.fromarray(marble(TW, TH, seed))
    dst = [(0, 0), (w, 0), (w, h), (0, h)]
    src = [(TW * 0.05, 0), (TW * 0.95, 0), (TW * 0.80, TH), (TW * 0.20, TH)]
    top = tex.transform((w, h), Image.PERSPECTIVE, persp_coeffs(dst, src), Image.BICUBIC)
    return np.asarray(top).astype(float) / 255


def light_field(w, h, seed):
    """Свет из окна слева-сверху + мягкие тени листвы (множитель освещённости 0.8…1.04)."""
    yy, xx = np.mgrid[0:h, 0:w]
    L = 1.03 - 0.10 * (xx / w) * 0.6 - 0.07 * (yy / h)
    leaf = np.zeros((h, w)); r = np.random.default_rng(seed)
    from PIL import ImageDraw
    img = Image.new('L', (w, h), 0); d = ImageDraw.Draw(img)
    for _ in range(int(w * h / 60000)):
        cx, cy = r.uniform(-0.2, 1.1) * w, r.uniform(-0.1, 1.1) * h
        if cx + cy * 0.5 > w * 0.9: continue                # тени листвы — со стороны окна
        rx, ry, a = r.uniform(30, 90), r.uniform(10, 26), r.uniform(-0.9, -0.3)
        t = np.linspace(0, 2 * np.pi, 20)
        d.polygon([(cx + rx * np.cos(s) * np.cos(a) - ry * np.sin(s) * np.sin(a),
                    cy + rx * np.cos(s) * np.sin(a) + ry * np.sin(s) * np.cos(a)) for s in t], fill=int(r.uniform(40, 80)))
    leaf = np.asarray(img.filter(ImageFilter.GaussianBlur(22))).astype(float) / 255
    return np.clip(L - 0.16 * leaf, 0.78, 1.05)


# ---------------- фото десерта ----------------
def white_normalize(P):
    """Делит фото на плавное поле фона: фон становится ровно белым, тени изделий остаются."""
    lum = P.mean(2); bg = lum > 0.86
    f = np.where(bg[..., None], P, 0)
    wsum = ndi.gaussian_filter(bg.astype(float), 120) + 1e-6
    field = np.stack([ndi.gaussian_filter(f[..., c], 120) for c in range(3)], 2) / wsum[..., None]
    field = np.clip(field, 0.6, 1)
    return np.clip(P / field, 0, 1)


def product_mask(P):
    dark = 1 - P.min(2); sat = P.max(2) - P.min(2); lum = P.mean(2)
    # тень на столе — бесцветная, гладкая и не слишком тёмная: её в маску не берём
    mu = ndi.uniform_filter(lum, 9); sd = np.sqrt(np.clip(ndi.uniform_filter(lum ** 2, 9) - mu ** 2, 0, None))
    shadow = (sat < 0.06) & (sd < 0.025) & (lum > 0.55)
    m = ((dark > 0.10) | (sat > 0.10)) & ~shadow
    m = ndi.binary_opening(m, iterations=3)
    m = ndi.binary_closing(m, iterations=4)
    holes = ndi.binary_fill_holes(m) & ~m                # крем внутри изделия — тоже изделие,
    hl, hn = ndi.label(holes); ha = ndi.sum(holes, hl, range(1, hn + 1))
    m = m | np.isin(hl, 1 + np.nonzero(ha < 30000)[0])   # но не огромные просветы сквозь коробку
    # белый крем по краю изделия: светлый, но с фактурой — примыкает к изделию
    near = ndi.binary_dilation(m, iterations=40)
    cream = near & (sd > 0.018) & (lum > 0.75) & ~shadow
    cream = ndi.binary_opening(ndi.binary_closing(cream, iterations=6), iterations=4)
    lab2, n2 = ndi.label(cream); a2 = ndi.sum(cream, lab2, range(1, n2 + 1))
    m = ndi.binary_fill_holes(m | np.isin(lab2, 1 + np.nonzero(a2 > 1500)[0])) & ~(ndi.binary_fill_holes(m) & ~m & ~np.isin(hl, 1 + np.nonzero(ha < 30000)[0]))
    lab, n = ndi.label(m); areas = ndi.sum(m, lab, range(1, n + 1))
    return np.isin(lab, 1 + np.nonzero(areas > 4000)[0])


def contact_shadow(m):
    """Тёмная «прилипшая» тень у основания + широкая мягкая тень вправо-назад (свет слева-спереди)."""
    base = m & ~ndi.binary_erosion(m, iterations=1, border_value=0)
    lowest = np.zeros_like(m)
    cols = np.nonzero(m.any(0))[0]
    for x in cols:                                   # нижний контур изделия по каждому столбцу
        ys = np.nonzero(m[:, x])[0]; lowest[ys[-1], x] = True
    occl = ndi.gaussian_filter(ndi.binary_dilation(lowest, iterations=3).astype(float), 5) * 2.2
    wide = ndi.shift(ndi.gaussian_filter(m.astype(float), 28), (-14, 22), order=1) * 0.55
    return np.clip(occl, 0, 1) * 0.55 + np.clip(wide, 0, 1) * 0.28


def put(C, P, x, y, alpha=None):
    h, w = P.shape[:2]
    R = C[y:y + h, x:x + w]
    m = product_mask(P)
    M = ndi.gaussian_filter(m.astype(float), 1.4)[..., None]
    sh = contact_shadow(m)[..., None] * (1 - M)
    table = R * (1 - sh)
    comp = M * P + (1 - M) * (table * P)
    if alpha is not None: comp = alpha * comp + (1 - alpha) * R
    C[y:y + h, x:x + w] = comp


def load(name):
    return np.asarray(Image.open(os.path.join(D, name)).convert('RGB')).astype(float) / 255


def save(C, name):
    Image.fromarray((np.clip(C, 0, 1) * 255 + 0.5).astype('uint8')).save(os.path.join(D, name), quality=92); print(name)


if __name__ == '__main__':
    LIGHT = light_field(CW, CH, 3)[..., None]
    for i, name in enumerate(['choco_flower', 'three_choco', 'choco_slice', 'tiramisu', 'pistachio']):
        C = tabletop(CW, CH, seed=10 + i)
        P = white_normalize(load(name + '.png'))
        put(C, P, OX, OY)
        if name != 'choco_flower':
            save(C * LIGHT, name + '_table.jpg')
            continue
        save(C * LIGHT, 'choco_flower_table.jpg')
        for cup, (left, top, s) in {'latte': (752, 925, 1.0), 'espresso': (705, 958, 0.95)}.items():
            im = Image.open(os.path.join(D, f'cup_{cup}_w.png'))
            im = im.resize((int(im.width * s), int(im.height * s)), Image.LANCZOS)
            a = np.asarray(im).astype(float) / 255
            C2 = C.copy(); put(C2, a[..., :3], OX + left, OY + top, a[..., 3:4])
            save(C2 * LIGHT, f'choco_flower_{cup}_table.jpg')
    # кадр для общей композиции (1080×1920)
    T = tabletop(1080, 1920, seed=40) * light_field(1080, 1920, 5)[..., None]
    save(T, 'table_frame.jpg')
    # нормализованные фото для общей композиции
    for name in ['choco_flower', 'three_choco', 'choco_slice', 'pistachio']:
        P = white_normalize(load(name + '.png'))
        Image.fromarray((P * 255 + 0.5).astype('uint8')).save(os.path.join(D, name + '_w.jpg'), quality=93)
