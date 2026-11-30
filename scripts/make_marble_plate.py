"""Фон «как на референсе»: стена с мягкими тенями, травертиновый блок и белая коробка tvorog
(взяты с референса клиента, текст и десерт убраны) + стол из белого мрамора с тёплыми прожилками
(генерируется, в перспективе). Выход: public/tvorog/plate_marble.jpg
python scripts/make_marble_plate.py <ref.png>"""
from PIL import Image, ImageDraw, ImageFilter
import numpy as np, sys, os

ref = Image.open(sys.argv[1]).convert('RGB')          # 1320×2335, кадр референса без статус-бара
W, H = ref.size
S = 1320 / 921                                         # координаты экрана скриншота → пиксели
Y0 = 190
def P(x, y): return (x * S, y * S - Y0)
rng = np.random.default_rng(4)

# ---------- 1) стена: убираем текст (по строкам + сильное размытие) ----------
a = np.asarray(ref).astype(float)
mask = Image.new('L', (W, H), 0); d = ImageDraw.Draw(mask)
d.polygon([P(110, 205), P(800, 205), P(800, 588), P(680, 612), P(680, 880), P(110, 880)], fill=255)
m = np.asarray(mask) > 0; out = a.copy()
for y in range(H):
    xs = np.nonzero(m[y])[0]
    if not len(xs): continue
    x0, x1 = xs[0] - 1, xs[-1] + 1
    L = a[y, max(0, x0 - 16):max(1, x0)].mean(0); R = a[y, x1:min(W, x1 + 16)].mean(0)
    t = np.linspace(0, 1, len(xs))[:, None]; out[y, xs] = L * (1 - t) + R * t
wall = Image.fromarray(out.astype('uint8')).filter(ImageFilter.GaussianBlur(40))
base = Image.composite(wall, ref, mask.filter(ImageFilter.GaussianBlur(20)))

# ---------- 2) мрамор ----------
def fbm(h, w, octaves=6, base_res=3, seed=0):
    r = np.random.default_rng(seed); acc = np.zeros((h, w)); amp = 1; tot = 0
    for o in range(octaves):
        res = base_res * 2 ** o
        g = r.random((res + 1, res + 1))
        up = np.asarray(Image.fromarray((g * 255).astype('uint8')).resize((w, h), Image.BICUBIC)).astype(float) / 255
        acc += up * amp; tot += amp; amp *= 0.5
    return acc / tot

TW, TH = 2000, 2000
yy, xx = np.mgrid[0:TH, 0:TW] / TW
n1 = fbm(TH, TW, 7, 3, 1); n2 = fbm(TH, TW, 7, 4, 2); n3 = fbm(TH, TW, 5, 6, 3)
def veins(dirx, diry, freq, warp, width, n):
    v = np.abs(np.sin((xx * dirx + yy * diry) * freq * np.pi + warp * n))
    return np.exp(-(v / width) ** 2)
v_main = veins(1.0, 0.55, 3.2, 9.0, 0.035, n1) * np.clip((n3 - 0.35) * 3, 0, 1)
v_thin = veins(-0.4, 1.0, 7.0, 12.0, 0.022, n2) * np.clip((n1 - 0.45) * 4, 0, 1) * 0.6
v_hair = veins(0.8, -0.3, 13.0, 16.0, 0.015, n3) * np.clip((n2 - 0.5) * 4, 0, 1) * 0.35
vein = np.clip(v_main + v_thin + v_hair, 0, 1)
vein = np.asarray(Image.fromarray((vein * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.1))).astype(float) / 255
halo = np.asarray(Image.fromarray((vein * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(9))).astype(float) / 255
baseC = np.array([241, 236, 229.]); mott = (fbm(TH, TW, 5, 5, 9) - 0.5)[..., None] * 10
veinC = np.array([178, 150, 128.]); halоC = np.array([222, 210, 198.])
tex = baseC + mott
tex = tex * (1 - 0.45 * halo[..., None]) + halоC * 0.45 * halo[..., None]
tex = tex * (1 - 0.75 * vein[..., None]) + veinC * 0.75 * vein[..., None]
tex += rng.normal(0, 1.6, tex.shape)                    # мелкое зерно
tex_img = Image.fromarray(np.clip(tex, 0, 255).astype('uint8'))

# перспектива: дальний край стола (сверху) сжат
top_y = int(P(0, 800)[1]); dst_h = H - top_y
def persp_coeffs(dst, src):
    A = []; B = []
    for (x, y), (u, v) in zip(dst, src):
        A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; B += [u, v]
    return np.linalg.solve(np.array(A, float), np.array(B, float))
dst = [(0, 0), (W, 0), (W, dst_h), (0, dst_h)]
src = [(-350, 0), (TW + 350, 0), (TW * 0.78, TH), (TW * 0.22, TH)]
table = tex_img.transform((W, dst_h), Image.PERSPECTIVE, persp_coeffs(dst, src), Image.BICUBIC)
# мягкий свет: светлее у дальнего края, лёгкая тень снизу слева
g = np.linspace(1.02, 0.95, dst_h)[:, None, None] * np.linspace(0.97, 1.02, W)[None, :, None]
table = Image.fromarray(np.clip(np.asarray(table).astype(float) * g, 0, 255).astype('uint8'))

# ---------- 3) сборка: мрамор под всем, кроме блока и коробки ----------
plate = base.copy()
tm = Image.new('L', (W, H), 0); dm = ImageDraw.Draw(tm)
dm.rectangle([0, top_y, W, H], fill=255)
dm.polygon([P(0, 640), P(215, 700), P(205, 965), P(0, 1000)], fill=0)          # травертиновый блок
dm.polygon([P(680, 600), P(921, 540), P(921, 1080), P(680, 1000)], fill=0)      # коробка tvorog
# у края стены — плавный переход
grad = (np.clip((np.arange(H) - top_y) / 130.0, 0, 1) ** 0.8)[:, None]
tm = Image.fromarray((np.asarray(tm) * grad).astype('uint8')).filter(ImageFilter.GaussianBlur(6))
full_table = Image.new('RGB', (W, H)); full_table.paste(table, (0, top_y))
plate = Image.composite(full_table, plate, tm)
# контактные тени у блока и коробки
sh = Image.new('L', (W, H), 0); ds = ImageDraw.Draw(sh)
ds.polygon([P(0, 965), P(215, 960), P(260, 1000), P(0, 1050)], fill=55)
ds.polygon([P(690, 995), P(921, 1075), P(921, 1120), P(660, 1030)], fill=80)
sh = sh.filter(ImageFilter.GaussianBlur(22))
plate = Image.composite(Image.new('RGB', (W, H), (120, 100, 85)), plate, sh)
# мягкие тени листвы по диагонали
leaf = Image.new('L', (W, H), 0); dl = ImageDraw.Draw(leaf)
for i in range(26):
    cx, cy = rng.uniform(-100, W * 0.6), rng.uniform(H * 0.35, H * 1.0)
    rx, ry = rng.uniform(40, 110), rng.uniform(14, 34); ang = rng.uniform(-0.9, -0.4)
    pts = [(cx + rx * np.cos(t) * np.cos(ang) - ry * np.sin(t) * np.sin(ang), cy + rx * np.cos(t) * np.sin(ang) + ry * np.sin(t) * np.cos(ang)) for t in np.linspace(0, 2 * np.pi, 24)]
    dl.polygon(pts, fill=int(rng.uniform(25, 45)))
leaf = leaf.filter(ImageFilter.GaussianBlur(26))
plate = Image.composite(Image.new('RGB', (W, H), (150, 135, 120)), plate, leaf)
out = os.path.join(os.path.dirname(__file__), '..', 'public', 'tvorog', 'plate_marble.jpg')
plate.save(out, quality=93); print('saved', plate.size, 'table top y', top_y)
