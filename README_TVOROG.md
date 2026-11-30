# TVOROG — рекламный Reels для B2B (кофейни, рестораны, корпоративные заказы)

Готовое видео: **`out/TVOROG_Reels_B2B.mp4`** (1080×1920, 9:16, 30 fps, 47,4 с, H.264 + AAC, −15 LUFS).

## Что внутри
- Озвучка: ElevenLabs, голос «Fil — Warm Versatile Russian Male Voice», модель eleven_v4, текст дословно (`public/audio/vo.mp3`, пословные тайминги — `src/vo_words.json`).
- Смена голоса: положите новый `vo.mp3` и его `vo_words.json` (распознавание ElevenLabs Scribe с пословными таймингами) — склейки и титры сами
  переедут на те же слова (`src/tvorog/timewarp.ts`; эталонная разметка монтажа — `src/vo_words_design.json`), затем `npm run tvorog:audio` и `npm run tvorog:final`.
- Музыка (без вокала) и звон чашки синтезируются скриптом, музыка приглушается под голос: `npm run tvorog:audio` → `public/audio/mix.wav`.
- Монтаж: `src/tvorog/TvorogReels.tsx` (сцены и тайминги под фразы).
- Чашки кофе — фотореалистичные (сгенерированы в Canva по кадру ролика), вырезаны и подогнаны под молочный фон: `scripts/cup_patch.py` → `public/tvorog/cup_latte.png`, `cup_espresso.png`. Кладутся отдельным слоем поверх фото.
- Начало: бариста → на слове «кофейни» выезжает фото кофейни, на «ресторана» — ресторана (CC0, без вывесок и логотипов; источники — `public/tvorog/web/SOURCES.md`), десерты появляются на «кондитерской продукции».
- Фото: оригиналы в `public/tvorog/*.png`; `*_m.png` — те же фото с молочным фоном вместо белого (`scripts/prep_photos.py`).
- Логотип для финала (`logo_green.png`) вырезан из оригинального неонового логотипа (`scripts/extract_logo.py`).

## Рендер
```bash
npm install
npm run tvorog:audio   # если меняли тайминги/музыку
npm run tvorog:draft   # черновик 540×960
npm run tvorog:final   # финал → out/TVOROG_Reels_B2B.mp4
```
