"""Готовит фото десертов к монтажу: переводит белый студийный фон в молочный (умножение)
и мягко растушёвывает края в прозрачность. Сами изделия не меняются."""
from PIL import Image
import numpy as np, os
CREAM = np.array([246, 239, 228], float) / 255
D = os.path.join(os.path.dirname(__file__), '..', 'public', 'tvorog')
for name in ['choco_flower', 'three_choco', 'choco_slice', 'tiramisu', 'pistachio']:
    a = np.asarray(Image.open(os.path.join(D, name + '.png')).convert('RGB')).astype(float) / 255
    white = np.percentile(a.reshape(-1, 3), 97, axis=0)            # уровень белого фона
    a = np.clip(a / white, 0, 1) * CREAM
    h, w = a.shape[:2]; F = 70
    ry = np.clip(np.minimum(np.arange(h), h - 1 - np.arange(h)) / F, 0, 1)
    rx = np.clip(np.minimum(np.arange(w), w - 1 - np.arange(w)) / F, 0, 1)
    al = (np.outer(ry, rx) ** 1.2)
    out = np.dstack([a, al])
    Image.fromarray((out * 255 + 0.5).astype('uint8'), 'RGBA').save(os.path.join(D, name + '_m.png'))
    print(name, white.round(3))
