"""Звук для роликов G-Launcher: раскладка озвучки, музыка, эффекты, сведение.
Запуск: python scripts/make_glauncher_audio.py [v1|v2]  (нужны numpy и ffmpeg)
v1: audio_src/take1.mp3     → public/glauncher/mix.wav,    public/glauncher/timing.json
v2: audio_src/v2_take1.mp3  → public/glauncher_v2/mix.wav, public/glauncher_v2/timing.json
Тайминги слов — из расшифровки ElevenLabs Scribe (audio_src/*_words.json) и пауз (silencedetect)."""
import json, subprocess, os, sys
import numpy as np

VERSION = sys.argv[1] if len(sys.argv) > 1 else 'v1'
# segs — куски дубля по паузам (с), place — где кусок начинается в ролике (с),
# events — (номер куска, время в дубле): из них считаются тайминги для анимации.
CONFIGS = {
    'v1': dict(
        take='take1.mp3', out='glauncher',
        segs=[(0.0, 2.30), (2.38, 6.60), (6.70, None)],
        place=[0.12, 3.05, 8.20],
        events=dict(telegram=(1, 5.76), hookEnd=(0, 2.16), voice2=(1, 2.38), voice3=(2, 6.70),
                    offerStart=(2, 6.80), voiceEnd=(2, 11.52)),
        plane=5.0, notify='telegram', duck=(-0.25, 0.9),
    ),
    'v2': dict(
        # голос Lev Lavrin (ElevenLabs), дубль 2. «Телеграм» кончается на 8.38 с (тишина 8.38–8.78);
        # после него 0.55 с под сигнал уведомления
        take='v2_lev_take2.mp3', out='glauncher_v2',
        segs=[(0.0, 2.20), (2.36, 8.55), (8.70, None)],
        place=[0.12, 2.95, 9.32],
        events=dict(hookEnd=(0, 1.98), voice2=(1, 2.36), filters=(1, 3.02), once=(1, 3.38), brand=(1, 4.34),
                    newTenders=(1, 5.76), criteria=(1, 6.92), telegramStart=(1, 7.90), telegram=(1, 8.38),
                    voice3=(2, 8.70), seven=(2, 8.90), free=(2, 9.38), noCard=(2, 10.16), link=(2, 11.46),
                    voiceEnd=(2, 12.72)),
        plane=7.6, notify='telegram', duck=(-0.05, 0.75),
    ),
}
CFG = CONFIGS[VERSION]

SR = 48000
DUR = 15.0
N = int(SR * DUR)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', CFG['out'])
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)

def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()

def save(path, x):
    x = np.clip(x, -1, 1)
    st = x if x.ndim == 2 else np.stack([x, x], 1)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'pcm_s24le', path],
                   input=st.astype(np.float32).tobytes(), check=True)

def fade(x, a=0.01, b=0.02):
    n1, n2 = int(a * SR), int(b * SR)
    x = x.copy()
    if n1: x[:n1] *= np.linspace(0, 1, n1)
    if n2: x[-n2:] *= np.linspace(1, 0, n2)
    return x

def lowpass(x, fc):
    a = np.exp(-2 * np.pi * fc / SR)
    from_ = np.empty_like(x); y = 0.0
    for i in range(len(x)):  # однополюсный ФНЧ
        y = (1 - a) * x[i] + a * y; from_[i] = y
    return from_

def fft_lowpass(x, fc, order=2):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X / np.sqrt(1 + (f / fc) ** (2 * order)), len(x))

def fft_highpass(x, fc, order=2):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X * (1 - 1 / np.sqrt(1 + (f / fc) ** (2 * order))), len(x))

def reverb(x, t60=1.6, wet=0.25):
    n = int(SR * t60)
    ir = rng.standard_normal(n) * np.exp(-6.9 * np.arange(n) / n)
    ir = fft_lowpass(ir, 5000)
    ir /= np.sqrt(np.sum(ir ** 2))
    L = len(x) + n
    y = np.fft.irfft(np.fft.rfft(x, L) * np.fft.rfft(ir, L), L)[:len(x)]
    return x * (1 - wet) + y * wet * 0.6

midi = lambda m: 440 * 2 ** ((m - 69) / 12)

# ---------- 1. озвучка: три фразы из одного дубля ----------
take = load(os.path.join(ROOT, 'audio_src', CFG['take']))
segs = [(a, b if b is not None else len(take) / SR) for a, b in CFG['segs']]
place = CFG['place']
voice = np.zeros(N)
for (a, b), t in zip(segs, place):
    s = fade(take[int(a * SR):int(b * SR)], 0.004, 0.03)
    i = int(t * SR); voice[i:i + len(s)] += s[:N - i]
voice *= 0.9 / np.max(np.abs(voice))
ev = {k: place[i] + t - segs[i][0] for k, (i, t) in CFG['events'].items()}
tg = ev[CFG['notify']]

# ---------- 2. музыка: спокойный современный бит, 100 BPM ----------
bpm = 100; beat = 60 / bpm; bar = 4 * beat
chords = [[50, 57, 61, 64, 66], [47, 54, 57, 62, 66], [43, 50, 54, 59, 62], [45, 52, 57, 61, 64]]  # Dmaj9 Bm9 Gmaj7 A6
t = np.arange(N) / SR
pad = np.zeros(N); pluck = np.zeros(N); bass = np.zeros(N); drums = np.zeros(N)
nbars = int(np.ceil(DUR / bar)) + 1
for k in range(nbars):
    c = chords[k % 4]; t0 = k * bar
    i0, i1 = int(t0 * SR), min(N, int((t0 + bar + 0.6) * SR))
    if i0 >= N: break
    tt = t[i0:i1] - t0
    env = np.minimum(1, tt / 0.35) * np.exp(-np.maximum(0, tt - bar) * 4)
    for m in c[1:]:
        for d in (-0.08, 0.08):  # расстроенные пилообразные голоса, мягко
            f = midi(m + 12) * 2 ** (d / 12)
            ph = 2 * np.pi * f * tt
            pad[i0:i1] += env * (np.sin(ph) + 0.25 * np.sin(2 * ph) + 0.08 * np.sin(3 * ph)) * 0.05
    # бас на 1 и 3 доли
    for bt in (0, 2):
        j0 = int((t0 + bt * beat) * SR); j1 = min(N, j0 + int(beat * 1.8 * SR))
        if j0 >= N: continue
        u = t[j0:j1] - t[j0]
        bass[j0:j1] += np.sin(2 * np.pi * midi(c[0] - 12) * u) * np.minimum(1, u / 0.01) * np.exp(-u * 1.6) * 0.32
    # арпеджио восьмыми
    pattern = [c[1] + 12, c[2] + 12, c[3] + 12, c[4] + 12, c[3] + 12, c[2] + 12, c[4] + 12, c[2] + 24]
    for e, m in enumerate(pattern):
        j0 = int((t0 + e * beat / 2) * SR); j1 = min(N, j0 + int(0.6 * SR))
        if j0 >= N: continue
        u = t[j0:j1] - t[j0]; f = midi(m)
        pluck[j0:j1] += (np.sin(2 * np.pi * f * u) + 0.3 * np.sin(4 * np.pi * f * u)) * np.exp(-u * 7) * np.minimum(1, u / 0.003) * 0.09
    # ударные: мягкая бочка с 2-го такта, хэт восьмыми, щелчок на 2 и 4
    for b4 in range(4):
        j0 = int((t0 + b4 * beat) * SR)
        if j0 >= N: continue
        if k >= 1 and b4 in (0, 2):
            j1 = min(N, j0 + int(0.35 * SR)); u = t[j0:j1] - t[j0]
            fr = 48 + 90 * np.exp(-u * 30)
            drums[j0:j1] += np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-u * 9) * 0.55
        if k >= 1 and b4 in (1, 3):
            j1 = min(N, j0 + int(0.18 * SR)); u = t[j0:j1] - t[j0]
            drums[j0:j1] += fft_highpass(rng.standard_normal(j1 - j0), 1800) * np.exp(-u * 28) * 0.10
        for h in (0, 1):
            j0h = int((t0 + b4 * beat + h * beat / 2) * SR); j1 = min(N, j0h + int(0.05 * SR))
            if j0h >= N: continue
            u = t[j0h:j1] - t[j0h]
            drums[j0h:j1] += fft_highpass(rng.standard_normal(j1 - j0h), 8000) * np.exp(-u * 90) * (0.05 if h else 0.035)
pad = fft_lowpass(pad, 2600)
pluck = reverb(fft_lowpass(pluck, 4500), 1.8, 0.35)
# простая задержка на арпеджио (3/8)
dl = int(beat * 0.75 * SR); pluck[dl:] += 0.25 * pluck[:-dl]
music = pad + pluck + bass + drums
music = reverb(music, 1.2, 0.15)
music /= np.max(np.abs(music))
# общая огибающая: мягкий вход, затухание к концу
menv = np.minimum(1, t / 0.4) * np.clip((DUR - t) / 1.6, 0, 1) ** 1.5

# ---------- 3. эффекты ----------
def notify():
    """Короткое входящее уведомление в духе мессенджера (синтез, не оригинальный звук Telegram)."""
    n = int(0.55 * SR); u = np.arange(n) / SR; x = np.zeros(n)
    for start, f, g in ((0.0, 1567.98, 0.8), (0.085, 2093.0, 1.0)):  # G6 → C7
        v = np.clip(u - start, 0, None); on = (u >= start)
        e = on * np.minimum(1, v / 0.002) * np.exp(-v * 11)
        x += g * e * (np.sin(2 * np.pi * f * v) + 0.35 * np.sin(2 * np.pi * 2.76 * f * v) * np.exp(-v * 25) + 0.2 * np.sin(2 * np.pi * f / 2 * v))
    x = reverb(x, 0.6, 0.18)
    return x / np.max(np.abs(x))

def whoosh(d=0.8):
    n = int(d * SR); u = np.arange(n) / SR
    noise = rng.standard_normal(n)
    # полосовой шум, центр поднимается — «пролёт»
    out = np.zeros(n); seg = 2048
    for i in range(0, n, seg):
        c = 400 + 2600 * (i / n) ** 1.4
        blk = noise[i:i + seg]
        out[i:i + seg] = blk
    out = fft_highpass(fft_lowpass(out, 2400, 4), 300)
    env = np.sin(np.pi * np.clip(u / d, 0, 1)) ** 2
    out *= env
    return out / np.max(np.abs(out))

nt = notify(); wh = whoosh(0.9)
sfx = np.zeros(N)
def put(x, at, g):
    i = int(at * SR); sfx[i:i + len(x)] += g * x[:N - i]
PLANE_START = CFG['plane']  # пролёт самолёта
put(wh, PLANE_START, 0.16)
put(nt, tg, 0.42)

# ---------- 4. сведение с приглушением музыки ----------
def smooth(x, ms=60):
    k = int(SR * ms / 1000); ker = np.ones(k) / k
    return np.convolve(x, ker, 'same')
vact = smooth((np.abs(voice) > 0.02).astype(float), 250) > 0.05
duck = np.where(vact, 10 ** (-4 / 20), 1.0)
duck = smooth(duck, 120)
nd = np.ones(N); a, b = int((tg + CFG['duck'][0]) * SR), int((tg + CFG['duck'][1]) * SR)
nd[a:b] = 10 ** (-7 / 20); nd = smooth(nd, 150)
music_bus = music * menv * duck * nd * 0.20
mix = voice + music_bus + sfx
mix = mix / np.max(np.abs(mix)) * 0.95
tmp = os.path.join(OUT, '_mix_raw.wav'); save(tmp, mix)
# громкость под соцсети: −14 LUFS, true peak −1 dBTP
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', 'loudnorm=I=-14:TP=-1.2:LRA=11', '-ar', str(SR), '-c:a', 'pcm_s24le',
                os.path.join(OUT, 'mix.wav')], check=True)
os.remove(tmp)

timing = {'fps': 30, **{k: round(v, 3) for k, v in ev.items()}, 'planeStart': PLANE_START}
json.dump(timing, open(os.path.join(OUT, 'timing.json'), 'w'), indent=1)
print(json.dumps(timing, indent=1))
