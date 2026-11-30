"""Звук для ролика TVOROG: тихая инструментальная музыка, звон чашки о блюдце и итоговый микс
с озвучкой (музыка автоматически приглушается под голос).
Запуск: python scripts/make_tvorog_audio.py   (нужны numpy и ffmpeg в PATH)"""
import numpy as np, subprocess, wave, os, json

SR = 48000
ROOT = os.path.join(os.path.dirname(__file__), '..')
P = lambda *a: os.path.join(ROOT, *a)
cfg = json.load(open(P('src', 'tvorog_timing.json')))
VO_OFF = cfg['voOffsetSec']

# Время эталонной озвучки → время текущей (как tw() в src/tvorog/timewarp.ts)
def _words(name):
    ws = json.load(open(P('src', name)))['words']
    return [w for w in ws if w['type'] == 'word' and not (w['text'].startswith('[') and w['text'].endswith(']'))
            and any(ch.isalnum() for ch in w['text'])]
_A, _B = _words('vo_words_design.json'), _words('vo_words.json')
assert len(_A) == len(_B), f'озвучка не совпадает с эталоном: {len(_A)} != {len(_B)}'
_pts = sorted([(a['start'] + VO_OFF, b['start'] + VO_OFF) for a, b in zip(_A, _B)] +
              [(a['end'] + VO_OFF, b['end'] + VO_OFF) for a, b in zip(_A, _B)])
def tw(t):
    if t <= _pts[0][0]: return t + _pts[0][1] - _pts[0][0]
    for (a0, b0), (a1, b1) in zip(_pts, _pts[1:]):
        if t <= a1: return b1 if a1 - a0 < 1e-6 else b0 + (t - a0) * (b1 - b0) / (a1 - a0)
    return t + _pts[-1][1] - _pts[-1][0]
TOTAL = max(45, round(tw(cfg['totalSec']) * 10) / 10)
cfg['drumsOffSec'] = tw(cfg['drumsOffSec'])
cfg['clinks'] = [[tw(t), g] for t, g in cfg['clinks']]
cfg['whooshes'] = [[tw(t), g] for t, g in cfg['whooshes']]
N = int(SR * TOTAL)
rng = np.random.default_rng(11)

def save(path, x):
    x = np.clip(x, -1, 1)
    st = x if x.ndim == 2 else np.stack([x, x], 1)
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((st * 32767).astype('<i2').tobytes())

def load_mp3(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<i2').astype(np.float64) / 32768

def midi(m): return 440 * 2 ** ((m - 69) / 12)

def reverb(x, sec=2.2, mix=0.28, seed=3):
    r = np.random.default_rng(seed)
    n = int(SR * sec); t = np.arange(n) / SR
    out = []
    for ch in range(2):
        ir = r.standard_normal(n) * np.exp(-t * 6.5 / sec)
        ir[:int(0.012 * SR)] = 0; ir /= np.sqrt(np.sum(ir ** 2))
        L = len(x) + n; F = 1 << (L - 1).bit_length()
        out.append(np.fft.irfft(np.fft.rfft(x, F) * np.fft.rfft(ir, F), F)[:len(x)])
    wet = np.stack(out, 1) * 0.6
    return np.stack([x, x], 1) * (1 - mix) + wet * mix

def lowpass(x, fc):
    a = 1 - np.exp(-2 * np.pi * fc / SR); y = np.zeros_like(x); s = 0.0
    for i in range(len(x)):
        s += a * (x[i] - s); y[i] = s
    return y

# ---------------- музыка ----------------
BPM = 84; beat = 60 / BPM; bar = beat * 4
prog = [[53, 57, 60, 64, 67],   # Fmaj9
        [45, 57, 60, 64, 67],   # Am7
        [50, 57, 60, 64, 65],   # Dm9
        [46, 58, 62, 65, 69]]   # Bbmaj7(9)
keys = np.zeros(N); pad = np.zeros(N); bass = np.zeros(N); drums = np.zeros(N)
END_MUSIC = TOTAL - 0.35

def add(buf, start, sig):
    i = int(start * SR)
    if i >= len(buf): return
    sig = sig[:len(buf) - i]; buf[i:i + len(sig)] += sig

def ep_note(f, dur, vel):
    n = int(SR * (dur + 1.6)); t = np.arange(n) / SR
    idx = 1.6 * np.exp(-t * 6)
    s = np.sin(2 * np.pi * f * t + idx * np.sin(2 * np.pi * f * t)) + 0.25 * np.sin(4 * np.pi * f * t) * np.exp(-t * 4)
    env = (1 - np.exp(-t * 400)) * np.exp(-t * 1.4)
    rel = np.clip((dur + 1.6 - t) / 1.6, 0, 1)
    return s * env * rel * vel * (1 + 0.08 * np.sin(2 * np.pi * 4.5 * t))

def pad_chord(notes, dur):
    n = int(SR * dur); t = np.arange(n) / SR; s = np.zeros(n)
    for m in notes[1:]:
        f = midi(m + 12) if m < 55 else midi(m)
        for det in (-0.12, 0.1):
            ff = f * 2 ** (det / 12)
            for h, amp in ((1, 1), (2, 0.35), (3, 0.15)):
                s += amp * np.sin(2 * np.pi * ff * h * t + rng.uniform(0, 6))
    env = np.minimum(1, t / 0.9) * np.minimum(1, (dur - t) / 0.9)
    return s * env

nbars = int(np.ceil(TOTAL / bar))
for b in range(nbars):
    t0 = b * bar
    if t0 > END_MUSIC: break
    ch = prog[b % 4]
    for j, m in enumerate(ch[1:]):
        add(keys, t0 + j * 0.012, ep_note(midi(m), beat * 2.2, 0.16))
    for j, m in enumerate(ch[2:]):
        add(keys, t0 + beat * 2.5 + j * 0.01, ep_note(midi(m + 12), beat * 0.8, 0.06))
    add(pad, t0, pad_chord(ch, bar + 0.6) * 0.022)
    if b >= 1:
        root = midi(ch[0] - 12 if ch[0] > 48 else ch[0])
        for bt, ln in ((0, 1.4), (2.5, 0.5), (3, 0.9)):
            n = int(SR * ln * beat); t = np.arange(n) / SR
            add(bass, t0 + bt * beat, np.sin(2 * np.pi * root * t) * np.minimum(1, t / 0.01) * np.exp(-t * 1.8) * 0.22)
    drums_on = 1 <= b and t0 < cfg['drumsOffSec']
    if drums_on:
        for bt in (0, 2):
            n = int(SR * 0.35); t = np.arange(n) / SR
            f = 48 + 70 * np.exp(-t * 30)
            add(drums, t0 + bt * beat, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) * 0.32)
        for bt in (1, 3):
            n = int(SR * 0.18); t = np.arange(n) / SR
            nz = rng.standard_normal(n); nz = nz - lowpass(nz, 1800)
            add(drums, t0 + bt * beat, nz * np.exp(-t * 28) * 0.07)
        for k in range(8):
            n = int(SR * 0.06); t = np.arange(n) / SR
            nz = rng.standard_normal(n); nz = nz - lowpass(nz, 6500)
            add(drums, t0 + k * beat / 2, nz * np.exp(-t * 70) * (0.03 if k % 2 else 0.018))

t_all = np.arange(N) / SR
fade = np.clip((END_MUSIC - t_all) / cfg['musicFadeSec'], 0, 1) ** 1.5
fade *= np.clip(t_all / 0.6, 0, 1)
music_dry = lowpass(keys, 5200) + pad + bass + drums
music = reverb(music_dry, 2.4, 0.3) * fade[:, None]

# ---------------- звон чашки о блюдце ----------------
def clink():
    n = int(SR * 1.4); t = np.arange(n) / SR; s = np.zeros(n)
    for f, a, d in ((2210, 0.5, 9), (3170, 0.8, 7), (4480, 0.6, 9), (5990, 0.45, 12), (7850, 0.3, 16), (9400, 0.2, 20)):
        s += a * np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * np.exp(-t * d)
    tick = rng.standard_normal(n) * np.exp(-t * 900) * 0.6
    s = (s + tick) * np.minimum(1, t / 0.0008)
    s2 = np.zeros(n); k = int(0.075 * SR); s2[k:] = s[:n - k] * 0.35   # лёгкий второй касательный удар
    return s + s2
fx = np.zeros(N)
for at, g in cfg['clinks']:
    add(fx, at, clink() * g)
whoosh_raw = None
if os.path.exists(P('public', 'sfx', 'swipe.wav')):
    with wave.open(P('public', 'sfx', 'swipe.wav')) as w:
        whoosh_raw = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2)[:, 0] / 32768
    for at, g in cfg['whooshes']:
        add(fx, at, whoosh_raw * g)
fx_st = reverb(fx, 1.2, 0.18, seed=5)

# ---------------- озвучка + дакинг ----------------
vo = load_mp3(P('public', 'audio', 'vo.mp3'))
# громкость голоса — по средней громкости речи (а не по пикам), чтобы любой диктор звучал одинаково
_w = int(0.05 * SR); _fr = vo[:len(vo) // _w * _w].reshape(-1, _w)
_rms = np.sqrt((_fr ** 2).mean(1)); _speech = _rms[_rms > _rms.max() * 0.1]
vo = vo * (10 ** (cfg.get('voRmsDb', -17) / 20) / np.sqrt((_speech ** 2).mean()))
vo_full = np.zeros(N); add(vo_full, VO_OFF, vo)
win = int(0.02 * SR)
env = np.sqrt(np.convolve(vo_full ** 2, np.ones(win) / win, 'same'))
env = np.clip(env / 0.05, 0, 1)
sm = np.zeros(N); s = 0.0
att = 1 - np.exp(-1 / (0.03 * SR)); rel = 1 - np.exp(-1 / (0.45 * SR))
for i in range(N):
    c = att if env[i] > s else rel
    s += c * (env[i] - s); sm[i] = s
duck = 1 - 0.55 * sm             # ≈ −7 дБ под голосом

music_level = 0.5 / (np.max(np.abs(music)) + 1e-9)
mix = music * music_level * duck[:, None] + np.stack([vo_full, vo_full], 1) + fx_st * 0.55
# мягкий лимитер: всё выше −3 дБFS плавно прижимается, потолок ≈ −1 дБFS
th = 0.708; ceil = 0.89
over = np.abs(mix) > th
mix[over] = np.sign(mix[over]) * (th + (ceil - th) * np.tanh((np.abs(mix[over]) - th) / (ceil - th)))
os.makedirs(P('public', 'audio'), exist_ok=True)
save(P('public', 'audio', 'music.wav'), music * music_level)
save(P('public', 'audio', 'mix.wav'), mix)
print('ok', TOTAL, 's')
