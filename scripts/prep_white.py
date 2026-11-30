"""Готовит фото десертов к наложению на фон «умножением»: выравнивает белый студийный фон
до чистого белого и плавно доводит края кадра до белого — тогда на мраморе нет ни
прямоугольника, ни серых углов, а родные тени изделий сохраняются."""
from PIL import Image
import numpy as np, os
D = os.path.join(os.path.dirname(__file__), '..', 'public', 'tvorog')
for name in ['choco_flower', 'three_choco', 'choco_slice', 'tiramisu', 'pistachio']:
    a = np.asarray(Image.open(os.path.join(D, name + '.png')).convert('RGB')).astype(float) / 255
    white = np.percentile(a.reshape(-1, 3), 97, axis=0)
    a = np.clip(a / white, 0, 1)
    h, w = a.shape[:2]; F = 90
    ry = np.clip(np.minimum(np.arange(h), h - 1 - np.arange(h)) / F, 0, 1)
    rx = np.clip(np.minimum(np.arange(w), w - 1 - np.arange(w)) / F, 0, 1)
    k = (np.outer(ry, rx) ** 1.3)[..., None]
    a = a * k + (1 - k)                       # к краям — чистый белый
    Image.fromarray((a * 255 + 0.5).astype('uint8')).save(os.path.join(D, name + '_w.jpg'), quality=93)
    print(name)
