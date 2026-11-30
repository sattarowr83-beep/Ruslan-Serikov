/**
 * Монтаж был размечен под пословные тайминги эталонной озвучки (src/vo_words_design.json).
 * tw() переводит «эталонное» время видео в реальное для текущей озвучки (src/vo_words.json):
 * кусочно-линейно по началу и концу каждого слова. Так при смене голоса все склейки и титры
 * сами встают на те же слова.
 */
import design from '../vo_words_design.json';
import actual from '../vo_words.json';
import cfg from '../tvorog_timing.json';

type Word = {text: string; type: string; start: number; end: number};
const clean = (ws: Word[]) => ws.filter((w) => w.type === 'word' && !/^\[.*\]$/.test(w.text) && /[\p{L}\p{N}]/u.test(w.text));
const A = clean((design as {words: Word[]}).words);
const B = clean((actual as {words: Word[]}).words);
if (A.length !== B.length) throw new Error(`Озвучка не совпадает с эталоном по словам: ${A.length} ≠ ${B.length}`);

const OFF = cfg.voOffsetSec;
const pts: [number, number][] = [];
A.forEach((w, i) => {
  pts.push([w.start + OFF, B[i].start + OFF]);
  pts.push([w.end + OFF, B[i].end + OFF]);
});
pts.sort((p, q) => p[0] - q[0]);

export const tw = (t: number): number => {
  if (t <= pts[0][0]) return t + (pts[0][1] - pts[0][0]);
  for (let i = 0; i < pts.length - 1; i++) {
    const [a0, b0] = pts[i];
    const [a1, b1] = pts[i + 1];
    if (t <= a1) return a1 - a0 < 1e-6 ? b1 : b0 + ((t - a0) * (b1 - b0)) / (a1 - a0);
  }
  const [aL, bL] = pts[pts.length - 1];
  return t + (bL - aL);
};

/** Длина ролика: эталонные 50 с, сдвинутые вместе с концом озвучки (не меньше 45 с). */
export const TOTAL_SEC = Math.max(45, Math.round(tw(cfg.totalSec) * 10) / 10);
