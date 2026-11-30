"""Вырезает логотип и бумажный самолёт из референса G-Launcher в PNG с прозрачностью.
Фон оценивается по краю вырезки (он почти однотонный), затем «color to alpha»."""
import sys
import numpy as np
from PIL import Image, ImageFilter

ref = Image.open(sys.argv[1]).convert('RGB')
out = sys.argv[2]

def extract(box, name, scale, cut=0.0, shadow_kill=None, darker_only=False):
    im = np.asarray(ref.crop(box)).astype(np.float32)
    h, w, _ = im.shape
    # фон: плавный градиент, аппроксимируем плоскостью по пикселям рамки
    border = np.concatenate([im[:4].reshape(-1, 3), im[-4:].reshape(-1, 3), im[:, :4].reshape(-1, 3), im[:, -4:].reshape(-1, 3)])
    ys = np.concatenate([np.repeat(np.arange(4), w), np.repeat(np.arange(h - 4, h), w), np.tile(np.arange(h), 4), np.tile(np.arange(h), 4)])
    xs = np.concatenate([np.tile(np.arange(w), 4), np.tile(np.arange(w), 4), np.repeat(np.arange(4), h), np.repeat(np.arange(w - 4, w), h)])
    A = np.stack([xs, ys, np.ones_like(xs)], 1).astype(np.float32)
    coef = np.linalg.lstsq(A, border, rcond=None)[0]
    gy, gx = np.mgrid[0:h, 0:w]
    bg = np.stack([gx, gy, np.ones_like(gx)], -1).astype(np.float32) @ coef
    bg = np.clip(bg, 1, 254)
    # color to alpha относительно белого направления (передний план темнее фона)
    lighter = 0 if darker_only else (im - bg) / (255 - bg)
    a = np.max(np.where(im < bg, (bg - im) / bg, lighter), axis=-1)
    a = np.clip((a - cut) / (1 - cut), 0, 1)
    if shadow_kill is not None:
        a = shadow_kill(a, im)
    fg = np.where(a[..., None] > 1e-3, (im - bg) / np.maximum(a[..., None], 1e-3) + bg, 0)
    rgba = np.dstack([np.clip(fg, 0, 255), a * 255]).astype(np.uint8)
    img = Image.fromarray(rgba, 'RGBA')
    img = img.resize((round(w * scale), round(h * scale)), Image.LANCZOS)
    img.save(f'{out}/{name}.png')
    print(name, img.size)

# логотип: знак + надпись
extract((335, 55, 615, 250), 'logo', 3.0, cut=0.1, darker_only=True)

def plane_mask(a, im):
    # тень под самолётом — серо-голубая и светлая; самолёт насыщенно-синий.
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    sat = (b - r) / np.maximum(b, 1)
    body = (sat > 0.5).astype(np.float32)
    # закрытие: заполняем блики на гранях, затем мягкий край
    m = Image.fromarray((body * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.GaussianBlur(0.8))
    m = np.asarray(m).astype(np.float32) / 255
    return a * m

extract((195, 720, 815, 1105), 'plane', 2.0, cut=0.05, shadow_kill=plane_mask)
