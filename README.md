# Muslim Food — рекламный ролик для Reels «Что берём сегодня?»

Готовое видео: **`out/Muslim_Food_Reels.mp4`** (1080×1920, 9:16, 30 fps, 15 с, H.264 High + AAC).

## Как обновить меню
Все названия, цены, пути к фото, цвета и тексты лежат в **`menu.json`**.
- `price` — число (1990 → «1 990 ₸»).
- `photo` — путь внутри `public/`, например `"photos/shawarma.png"` (лучше PNG без фона). `null` — рисуется иллюстрация.
- `brand.logo` — путь к логотипу в `public/`; `null` — логотип набран текстом.
- `brand.address` — подтверждённый адрес: появится под «Заходи за своим!».

## Рендер (Windows, 8 ГБ ОЗУ)
```bash
npm install
npm run studio   # предпросмотр в браузере
npm run draft    # черновик 540×960 → out/draft_540x960.mp4
npm run final    # финал 1080×1920, concurrency=1 → out/Muslim_Food_Reels.mp4
```
Шаг `final` после Remotion прогоняет файл через FFmpeg (`npx remotion ffmpeg`): yuv420p, ТВ-диапазон, ровно 15 с, faststart.
Звуки свайпа и удара лежат в `public/sfx`; пересоздать их можно командой `npm run sfx` (нужен Python + numpy).

## Структура
- `src/MuslimFoodReels.tsx` — сцены, камера, свайпы, звук
- `src/timing.ts` — тайминги в кадрах и безопасные зоны под интерфейс Reels
- `src/food/` — SVG-иллюстрации шаурмы и чизбургера

---

# G-Launcher — ролик для Reels «Всё ещё ищете тендеры вручную?»

Готовое видео: **`out/G-Launcher_Reels.mp4`** (1080×1920, 9:16, 30 fps, 15 с, H.264 + AAC 48 кГц, −14 LUFS).

- 0:00–0:03 — хук и быстрая прокрутка карточек закупок.
- 0:03–0:08 — поиск подходящих закупок, пролёт самолёта, карточка «Новая закупка по вашим фильтрам». Она и звук уведомления стоят на кадре 193, на слове «Телеграм».
- 0:08–0:15 — финальная композиция из референса: «7 дней бесплатно», «Без привязки карты», glauncher.kz (полностью собрана с 11,2 с).

Озвучка — ElevenLabs (голос Ivan, eleven_v4), исходный дубль и тайминги слов лежат в `audio_src/`. Музыка и эффекты синтезированы скриптом (уведомление — свой звук в духе мессенджера, не оригинальный звук Telegram).

```bash
npm run gl:audio   # собрать public/glauncher/mix.wav и timing.json из audio_src/
npm run gl:draft   # черновик 540×960
npm run gl:final   # финал → out/G-Launcher_Reels.mp4
```
Логотип и самолёт вырезаны из референса: `python scripts/extract_assets.py public/glauncher/reference.png public/glauncher`.
Безопасная зона: в Studio включите проп `showSafe`.
Код: `src/glauncher/GLauncherReels.tsx`.
