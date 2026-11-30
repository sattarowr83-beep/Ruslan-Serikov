import React from 'react';
import '@fontsource/montserrat/500.css';
import '@fontsource/montserrat/600.css';
import '@fontsource/montserrat/700.css';
import '@fontsource/montserrat/800.css';
import {
  AbsoluteFill,
  Easing,
  Html5Audio,
  Img,
  continueRender,
  delayRender,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import timing from '../../public/glauncher_v2/timing.json';

/* ================= бренд и тайминги ================= */
const C = {
  bgTop: '#EEF6FD',
  bgBottom: '#E3EFFC',
  navy: '#031742',
  blue: '#0551CE',
  bright: '#0876FD',
  muted: '#5B6B8C',
  line: '#DCE6F5',
  white: '#FFFFFF',
};
const FONT = 'Montserrat, Arial, sans-serif';
const FPS = 30;
const fr = (s: number) => Math.round(s * FPS);

// Reels: верх 230, низ 420, справа 150 — под интерфейс. Крупный текст держим в 780 px по центру.
export const SAFE = {top: 230, bottom: 420, left: 72, right: 150};
const CONTENT_W = 780;

// все ключевые кадры (30 fps); моменты речи — из озвучки v2 (scripts/make_glauncher_audio.py v2 → timing.json)
const T = timing;
const F = {
  hookWords: [-4, 10, 19, 32, 41], // «Всё» «ещё» «ищете» «тендеры» «вручную?» (звучат на 4/13/22/35/44)
  hookOut: [74, 88] as const,
  panel: fr(T.voice2), // «Настройте фильтры…»
  filterSet: [fr(T.filters) - 6, fr(T.filters) + 4, fr(T.filters) + 14], // категория, регион, сумма
  save: fr(T.once) + 8, // «…один раз»
  logo: fr(T.brand) - 2, // «Джи-Лаунчер»
  panelOut: [fr(T.brand) + 2, fr(T.brand) + 20] as const,
  tenders: fr(T.newTenders) - 6, // «новые закупки»
  criteria: fr(T.criteria), // «по вашим критериям»
  rowsOut: [fr(T.planeStart) + 2, fr(T.planeStart) + 20] as const,
  plane: [fr(T.planeStart), fr(T.telegram) - 3] as const,
  card: fr(T.telegram), // сразу после «Телеграм» — карточка и звук уведомления
  planeExit: [fr(T.telegram), fr(T.telegram) + 20] as const,
  cardOut: [fr(T.voice3) + 3, fr(T.voice3) + 14] as const, // карточка видна ~0,7 с, затем уходит
  final: fr(T.voice3) + 7,
  headline: [fr(T.voice3) + 13, fr(T.voice3) + 18, fr(T.voice3) + 23],
  finalPlane: [fr(T.voice3) + 11, fr(T.voice3) + 53] as const,
  pill: fr(T.free) - 2, // «семь дней бесплатно»
  sub: fr(T.noCard) - 4, // «без привязки карты»
  url: fr(T.link) - 6, // «ссылка в шапке профиля»
};

const CL = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const ease = (f: number, a: number, b: number, e: (t: number) => number = Easing.out(Easing.cubic)) =>
  interpolate(f, [a, b], [0, 1], {...CL, easing: e});
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* ================= шрифт и измерение текста ================= */
const fontHandle = delayRender('Montserrat');
Promise.all(
  [500, 600, 700, 800].map((w) => document.fonts.load(`${w} 80px Montserrat`, 'Всё ещё ищете тендеры 7 ₸ glauncher.kz')),
)
  .then(() => continueRender(fontHandle))
  .catch(() => continueRender(fontHandle));

let ctx: CanvasRenderingContext2D | null = null;
const measure = (text: string, size: number, weight: number) => {
  if (!ctx) ctx = document.createElement('canvas').getContext('2d');
  ctx!.font = `${weight} ${size}px Montserrat`;
  return ctx!.measureText(text).width;
};
// самый крупный кегль, при котором все строки помещаются в maxW
const fitSize = (lines: string[], maxW: number, maxSize: number, weight: number) => {
  for (let s = maxSize; s > 20; s -= 1) if (lines.every((l) => measure(l, s, weight) <= maxW)) return s;
  return 20;
};

/* ================= фон ================= */
const Background: React.FC<{frame: number}> = ({frame}) => {
  const draw = ease(frame, F.final, F.final + 50, Easing.inOut(Easing.cubic));
  const drift = Math.sin(frame / 70) * 18;
  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, ${C.bgTop} 0%, #F3F8FE 45%, ${C.bgBottom} 100%)`}}>
      <div
        style={{
          position: 'absolute',
          width: 900,
          height: 900,
          right: -380 + drift,
          top: 120,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(8,118,253,0.14) 0%, rgba(8,118,253,0) 65%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 1000,
          height: 1000,
          left: -520 - drift,
          bottom: -180,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(5,81,206,0.10) 0%, rgba(5,81,206,0) 65%)',
        }}
      />
      {/* белая «волна» из референса */}
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <defs>
          <linearGradient id="sw" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="1" stopColor="#FFFFFF" stopOpacity="0.35" />
          </linearGradient>
        </defs>
        <path
          d="M -60 1560 C 260 1380, 520 1430, 760 1120 S 1080 520, 1180 380"
          fill="none"
          stroke="url(#sw)"
          strokeWidth={170}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1 1"
          strokeDashoffset={1 - draw}
          opacity={0.75 * Math.min(1, draw * 6)}
        />
      </svg>
    </AbsoluteFill>
  );
};

/* ================= карточки закупок ================= */
const TENDERS = [
  {t: 'Поставка офисной мебели', s: '4 250 000 ₸', d: 'до 05.12'},
  {t: 'Ремонт кровли школы №12', s: '18 900 000 ₸', d: 'до 08.12'},
  {t: 'Закуп медицинских расходников', s: '7 640 000 ₸', d: 'до 03.12'},
  {t: 'Услуги по уборке помещений', s: '2 300 000 ₸', d: 'до 10.12'},
  {t: 'Поставка компьютерной техники', s: '12 480 000 ₸', d: 'до 12.12'},
  {t: 'Благоустройство территории', s: '31 000 000 ₸', d: 'до 15.12'},
  {t: 'Поставка канцтоваров', s: '960 000 ₸', d: 'до 04.12'},
  {t: 'Техобслуживание лифтов', s: '5 120 000 ₸', d: 'до 09.12'},
];

const TenderCard: React.FC<{i: number; w: number}> = ({i, w}) => {
  const x = TENDERS[i % TENDERS.length];
  return (
    <div
      style={{
        width: w,
        height: 230,
        background: C.white,
        borderRadius: 28,
        padding: '26px 30px',
        boxSizing: 'border-box',
        boxShadow: '0 12px 30px rgba(3,23,66,0.08)',
        fontFamily: FONT,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
        <span style={{background: '#E7F0FE', color: C.blue, fontWeight: 700, fontSize: 20, padding: '6px 14px', borderRadius: 99}}>
          Закупка №{4810 + i * 37}
        </span>
        <span style={{color: C.muted, fontWeight: 600, fontSize: 20}}>{x.d}</span>
      </div>
      <div style={{color: C.navy, fontWeight: 700, fontSize: 28, lineHeight: 1.2}}>{x.t}</div>
      <div style={{color: C.navy, fontWeight: 800, fontSize: 30}}>{x.s}</div>
    </div>
  );
};

/* ---------- 0:00–0:03 хук: карточки быстро листаются ---------- */
const ScrollingCards: React.FC<{frame: number}> = ({frame}) => {
  const out = ease(frame, F.hookOut[0] - 2, F.hookOut[1], Easing.in(Easing.quad));
  // быстро в начале, слегка замедляется — «бесконечная ручная прокрутка»
  const y = frame * 26 + Math.max(0, frame - 60) * 4;
  const col = (k: number, speed: number, shift: number) => {
    const step = 258;
    const off = ((y * speed + shift) % step) - step;
    return (
      <div style={{position: 'absolute', left: k === 0 ? 40 : 560, top: 0}}>
        {Array.from({length: 10}).map((_, j) => (
          <div key={j} style={{position: 'absolute', top: j * step - off - step * 2, left: 0}}>
            <TenderCard i={j * 2 + k + Math.floor((y * speed + shift) / step) * 2} w={480} />
          </div>
        ))}
      </div>
    );
  };
  return (
    <AbsoluteFill style={{opacity: 0.62 * (1 - out), filter: 'blur(1.6px)'}}>
      {col(0, 1, 0)}
      {col(1, 1.18, 120)}
    </AbsoluteFill>
  );
};

const HookText: React.FC<{frame: number; fps: number}> = ({frame, fps}) => {
  const lines = [['Всё', 'ещё', 'ищете'], ['тендеры'], ['вручную?']];
  const size = fitSize(['Всё ещё ищете', 'вручную?'], CONTENT_W, 118, 800);
  const out = ease(frame, F.hookOut[0], F.hookOut[1], Easing.in(Easing.cubic));
  let idx = 0;
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', paddingBottom: 140}}>
      {/* мягкая подложка для читаемости поверх карточек */}
      <div
        style={{
          position: 'absolute',
          width: 1300,
          height: 900,
          top: 430,
          left: -110,
          background: 'radial-gradient(ellipse at center, rgba(243,248,254,0.97) 38%, rgba(243,248,254,0) 70%)',
          opacity: 1 - out,
        }}
      />
      <div
        style={{
          textAlign: 'center',
          fontFamily: FONT,
          fontWeight: 800,
          fontSize: size,
          lineHeight: 1.08,
          color: C.navy,
          letterSpacing: -1,
          transform: `translateY(${-140 * out}px) scale(${1 - 0.12 * out})`,
          opacity: 1 - out,
          zIndex: 1,
        }}
      >
        {lines.map((ln, li) => (
          <div key={li} style={{whiteSpace: 'nowrap'}}>
            {ln.map((w) => {
              const start = F.hookWords[idx++];
              const s = spring({frame: frame - start, fps, config: {damping: 15, mass: 0.55}});
              const isAccent = w === 'вручную?';
              return (
                <span
                  key={w}
                  style={{
                    display: 'inline-block',
                    margin: '0 0.12em',
                    opacity: frame >= start ? Math.min(1, (frame - start + 1) / 4) : 0,
                    transform: `translateY(${(1 - s) * 60}px) scale(${0.86 + 0.14 * s})`,
                    color: isAccent ? C.white : C.navy,
                    background: isAccent ? C.blue : 'transparent',
                    borderRadius: isAccent ? 30 : 0,
                    padding: isAccent ? '4px 30px 12px' : 0,
                    marginTop: isAccent ? 18 : 0,
                    boxShadow: isAccent ? '0 18px 40px rgba(5,81,206,0.28)' : 'none',
                  }}
                >
                  {w}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

/* ================= логотип (из референса) ================= */
const LOGO_RATIO = 840 / 585;
const Logo: React.FC<{frame: number; fps: number}> = ({frame, fps}) => {
  if (frame < F.logo) return null;
  const s = spring({frame: frame - F.logo, fps, config: {damping: 16, mass: 0.6}});
  const toFinal = ease(frame, F.final, F.final + 26, Easing.inOut(Easing.cubic));
  const h = lerp(132, 172, toFinal);
  const top = lerp(SAFE.top + 22, SAFE.top + 14, toFinal);
  return (
    <Img
      src={staticFile('glauncher/logo.png')}
      style={{
        position: 'absolute',
        height: h,
        width: h * LOGO_RATIO,
        left: 540 - (h * LOGO_RATIO) / 2,
        top: top + (1 - s) * -40,
        opacity: Math.min(1, s * 1.6),
        transform: `scale(${0.9 + 0.1 * s})`,
      }}
    />
  );
};

/* ---------- 0:03–0:05 «Настройте фильтры один раз» ---------- */
const FILTERS = [
  {k: 'Категория', v: 'IT и оргтехника'},
  {k: 'Регион', v: 'Алматы'},
  {k: 'Сумма', v: 'от 1 000 000 ₸'},
];
const PANEL_TOP = 600;
const Tap: React.FC<{frame: number; at: number; x: number; y: number}> = ({frame, at, x, y}) => {
  const t = (frame - at) / 14;
  if (t < -0.35 || t > 1) return null;
  const ring = Math.max(0, t);
  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: x - 40 * (0.6 + ring),
          top: y - 40 * (0.6 + ring),
          width: 80 * (0.6 + ring),
          height: 80 * (0.6 + ring),
          borderRadius: '50%',
          border: `4px solid rgba(8,118,253,${0.5 * (1 - ring)})`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: x - 22,
          top: y - 22,
          width: 44,
          height: 44,
          borderRadius: '50%',
          background: 'rgba(3,23,66,0.28)',
          border: '3px solid rgba(255,255,255,0.9)',
          opacity: t < 0 ? 1 + t / 0.35 : 1 - ring,
          transform: `scale(${t < 0.15 ? 0.85 : 1})`,
        }}
      />
    </>
  );
};

const FilterSetup: React.FC<{frame: number; fps: number}> = ({frame, fps}) => {
  if (frame < F.panel || frame > F.panelOut[1] + 40) return null;
  const s = spring({frame: frame - F.panel, fps, config: {damping: 17, mass: 0.7}});
  const out = ease(frame, F.panelOut[0], F.panelOut[1], Easing.inOut(Easing.cubic));
  const saved = spring({frame: frame - F.save - 4, fps, config: {damping: 13, mass: 0.5}});
  const press = frame >= F.save && frame < F.save + 5 ? 0.95 : 1;
  const ROW_H = 118;
  const btnTop = PANEL_TOP + 120 + FILTERS.length * ROW_H + 22;
  // после сохранения панель сворачивается в плашку «3 фильтра активны» под логотипом
  const chip = spring({frame: frame - F.panelOut[1] + 6, fps, config: {damping: 15, mass: 0.6}});
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <div
        style={{
          position: 'absolute',
          left: 540 - CONTENT_W / 2,
          top: PANEL_TOP,
          width: CONTENT_W,
          background: C.white,
          borderRadius: 36,
          padding: '30px 34px 34px',
          boxSizing: 'border-box',
          boxShadow: '0 30px 70px rgba(3,23,66,0.14), 0 6px 16px rgba(3,23,66,0.05)',
          opacity: Math.min(1, s * 1.5) * (1 - out),
          transformOrigin: '50% 30%',
          transform: `translateY(${(1 - s) * 90 - out * 90}px) scale(${(0.94 + 0.06 * s) * (1 - 0.18 * out)})`,
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 16, marginBottom: 18}}>
          <svg width={44} height={44} viewBox="0 0 24 24">
            <path d="M3 5h18l-7 8.2V19l-4 2v-7.8z" fill={C.blue} />
          </svg>
          <div style={{color: C.navy, fontWeight: 800, fontSize: 40}}>Фильтры закупок</div>
        </div>
        {FILTERS.map((f, i) => {
          const on = spring({frame: frame - F.filterSet[i], fps, config: {damping: 14, mass: 0.5}});
          const set = frame >= F.filterSet[i];
          return (
            <div
              key={f.k}
              style={{
                height: ROW_H,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderTop: `2px solid ${C.line}`,
              }}
            >
              <span style={{color: C.muted, fontWeight: 600, fontSize: 30}}>{f.k}</span>
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontWeight: set ? 800 : 600,
                  fontSize: 30,
                  color: set ? C.white : '#9AA8C2',
                  background: set ? C.blue : '#F1F5FC',
                  padding: '14px 24px',
                  borderRadius: 99,
                  transform: `scale(${set ? 0.85 + 0.15 * on : 1})`,
                  boxShadow: set ? `0 10px 24px rgba(5,81,206,${0.25 * on})` : 'none',
                }}
              >
                {set && (
                  <svg width={28} height={28} viewBox="0 0 24 24">
                    <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="#fff" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
                {set ? f.v : 'Не выбрано'}
              </span>
            </div>
          );
        })}
        <div
          style={{
            marginTop: 22,
            height: 96,
            borderRadius: 24,
            background: saved > 0.02 ? C.bright : C.blue,
            color: C.white,
            fontWeight: 800,
            fontSize: 34,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
            transform: `scale(${press})`,
          }}
        >
          {saved > 0.02 ? (
            <>
              <svg width={36} height={36} viewBox="0 0 24 24" style={{transform: `scale(${saved})`}}>
                <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="#fff" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Фильтры сохранены
            </>
          ) : (
            'Сохранить'
          )}
        </div>
      </div>
      {out < 0.05 &&
        F.filterSet.map((at, i) => (
          <Tap key={i} frame={frame} at={at} x={540 + CONTENT_W / 2 - 150} y={PANEL_TOP + 120 + i * ROW_H + ROW_H / 2 + 34} />
        ))}
      {out < 0.05 && <Tap frame={frame} at={F.save} x={600} y={btnTop + 34 + 48} />}
      {frame >= F.panelOut[1] - 6 && (
        <div style={{position: 'absolute', top: SAFE.top + 186, width: 1080, display: 'flex', justifyContent: 'center'}}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              background: C.white,
              color: C.navy,
              fontWeight: 700,
              fontSize: 28,
              padding: '14px 26px',
              borderRadius: 99,
              boxShadow: '0 10px 26px rgba(3,23,66,0.08)',
              opacity: Math.min(1, chip * 1.5) * (1 - ease(frame, F.final - 6, F.final + 6)),
              transform: `scale(${0.8 + 0.2 * chip})`,
            }}
          >
            <svg width={30} height={30} viewBox="0 0 24 24">
              <path d="M3 5h18l-7 8.2V19l-4 2v-7.8z" fill={C.bright} />
            </svg>
            3 фильтра активны
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};

/* ---------- 0:05–0:07.5 «будет присылать новые закупки по вашим критериям» ---------- */
const INCOMING = [
  {t: 'Поставка ноутбуков для школ', s: '12 480 000 ₸', d: 'до 12.12'},
  {t: 'Закуп серверного оборудования', s: '8 950 000 ₸', d: 'до 15.12'},
  {t: 'Поставка МФУ и картриджей', s: '3 270 000 ₸', d: 'до 10.12'},
];
const IncomingTenders: React.FC<{frame: number; fps: number}> = ({frame, fps}) => {
  if (frame < F.tenders || frame > F.rowsOut[1] + 2) return null;
  const out = ease(frame, F.rowsOut[0], F.rowsOut[1], Easing.in(Easing.cubic));
  const crit = spring({frame: frame - F.criteria, fps, config: {damping: 10, mass: 0.5}});
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      {INCOMING.map((x, i) => {
        const s = spring({frame: frame - F.tenders - i * 6, fps, config: {damping: 16, mass: 0.6}});
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: 540 - CONTENT_W / 2,
              top: 620 + i * 196,
              width: CONTENT_W,
              height: 172,
              boxSizing: 'border-box',
              background: C.white,
              borderRadius: 28,
              borderLeft: `10px solid ${C.bright}`,
              boxShadow: '0 14px 34px rgba(3,23,66,0.09)',
              padding: '22px 28px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              opacity: Math.min(1, s * 1.5) * (1 - out),
              transform: `translateX(${(1 - s) * 260}px) translateY(${out * (i - 1) * 60}px) scale(${1 - 0.06 * out})`,
            }}
          >
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <span style={{color: C.navy, fontWeight: 800, fontSize: 31}}>{x.t}</span>
              <span style={{background: '#E7F0FE', color: C.blue, fontWeight: 800, fontSize: 22, padding: '6px 14px', borderRadius: 99}}>
                Новая
              </span>
            </div>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <span style={{color: C.muted, fontWeight: 600, fontSize: 26}}>
                {x.s} · {x.d}
              </span>
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  color: C.white,
                  background: C.blue,
                  fontWeight: 700,
                  fontSize: 22,
                  padding: '8px 16px',
                  borderRadius: 99,
                  transform: `scale(${frame >= F.criteria ? 1 + 0.12 * Math.sin(Math.min(1, crit) * Math.PI) : 1})`,
                }}
              >
                <svg width={22} height={22} viewBox="0 0 24 24">
                  <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="#fff" strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                по фильтрам
              </span>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/* ================= бумажный самолёт ================= */
const PLANE_W0 = 1240;
const PLANE_H0 = 770;
const NOSE_ANGLE = -34; // направление носа на картинке, градусы
type P = [number, number];
const bez = (p: P[], t: number): P => {
  const u = 1 - t;
  return [
    u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0],
    u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1],
  ];
};
const Plane: React.FC<{x: number; y: number; w: number; rot: number; opacity?: number; shadow?: number}> = ({
  x,
  y,
  w,
  rot,
  opacity = 1,
  shadow = 0,
}) => (
  <Img
    src={staticFile('glauncher/plane.png')}
    style={{
      position: 'absolute',
      width: w,
      height: (w * PLANE_H0) / PLANE_W0,
      left: x - w / 2,
      top: y - (w * PLANE_H0) / PLANE_W0 / 2,
      transform: `rotate(${rot}deg)`,
      opacity,
      filter: `drop-shadow(0 ${30 + 20 * shadow}px ${26 + 14 * shadow}px rgba(5,81,206,${0.22 + 0.08 * shadow}))`,
    }}
  />
);

// 0:05–0:06.4 — самолёт пролетает через кадр и приводит к карточке
const FLIGHT: P[] = [
  [-320, 1560],
  [160, 980],
  [560, 1260],
  [860, 690],
];
const EXIT: P[] = [
  [860, 690],
  [940, 540],
  [1060, 360],
  [1380, 160],
];
const FlyingPlane: React.FC<{frame: number}> = ({frame}) => {
  if (frame < F.plane[0] || frame > F.planeExit[1]) return null;
  const inFlight = frame < F.card;
  const t = inFlight ? ease(frame, F.plane[0], F.plane[1], Easing.inOut(Easing.sin)) : ease(frame, F.planeExit[0], F.planeExit[1], Easing.in(Easing.quad));
  const path = inFlight ? FLIGHT : EXIT;
  const [x, y] = bez(path, t);
  const [x2, y2] = bez(path, Math.min(1, t + 0.02));
  const ang = (Math.atan2(y2 - y, x2 - x) * 180) / Math.PI;
  const w = inFlight ? lerp(620, 300, t) : lerp(300, 220, t);
  // хвост: путь, пройденный за полёт
  const trail: string[] = [];
  const tt = inFlight ? t : 1;
  for (let k = 0; k <= 24; k++) {
    const [px, py] = bez(FLIGHT, (k / 24) * tt);
    trail.push(`${k ? 'L' : 'M'} ${px.toFixed(1)} ${py.toFixed(1)}`);
  }
  const trailOpacity = inFlight ? 0.85 : 1 - ease(frame, F.card, F.card + 14);
  return (
    <AbsoluteFill>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <path d={trail.join(' ')} fill="none" stroke={C.bright} strokeOpacity={0.35 * trailOpacity} strokeWidth={6} strokeDasharray="4 18" strokeLinecap="round" />
      </svg>
      <Plane x={x} y={y} w={w} rot={Math.max(-40, Math.min(40, ang - NOSE_ANGLE))} />
    </AbsoluteFill>
  );
};

/* ---------- 0:06.4 — карточка сообщения «Новая закупка по вашим фильтрам» ---------- */
const MessageCard: React.FC<{frame: number; fps: number}> = ({frame, fps}) => {
  if (frame < F.card || frame > F.cardOut[1]) return null;
  const s = spring({frame: frame - F.card, fps, config: {damping: 13, mass: 0.7}});
  const out = ease(frame, F.cardOut[0], F.cardOut[1], Easing.in(Easing.cubic));
  const badge = spring({frame: frame - F.card - 6, fps, config: {damping: 8, mass: 0.5}});
  const float = Math.sin((frame - F.card) / 14) * 4;
  const row = (k: string, v: string) => (
    <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 28, padding: '10px 0', borderTop: `2px solid ${C.line}`}}>
      <span style={{color: C.muted, fontWeight: 600}}>{k}</span>
      <span style={{color: C.navy, fontWeight: 800}}>{v}</span>
    </div>
  );
  return (
    <div
      style={{
        position: 'absolute',
        left: 540 - CONTENT_W / 2,
        top: 640,
        width: CONTENT_W,
        fontFamily: FONT,
        transformOrigin: '92% 6%',
        transform: `translateY(${float - 90 * out}px) scale(${(0.62 + 0.38 * s) * (1 - 0.1 * out)})`,
        opacity: Math.min(1, (frame - F.card + 2) / 3) * (1 - out),
      }}
    >
      {/* плашка-уведомление над карточкой */}
      <div style={{display: 'flex', justifyContent: 'center', marginBottom: 22}}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            background: C.navy,
            color: C.white,
            fontWeight: 700,
            fontSize: 28,
            padding: '14px 28px',
            borderRadius: 99,
            transform: `scale(${0.7 + 0.3 * badge})`,
            opacity: Math.min(1, badge * 2),
          }}
        >
          <svg width={30} height={30} viewBox="0 0 24 24">
            <path d="M12 3a6 6 0 00-6 6v3.6L4.4 15.4A1 1 0 005.3 17h13.4a1 1 0 00.9-1.6L18 12.6V9a6 6 0 00-6-6zM9.5 19a2.5 2.5 0 005 0" fill="#fff" />
          </svg>
          Telegram · сейчас
        </div>
      </div>
      <div
        style={{
          background: C.white,
          borderRadius: 36,
          padding: '30px 34px 34px',
          boxShadow: '0 30px 70px rgba(3,23,66,0.16), 0 6px 16px rgba(3,23,66,0.06)',
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
          <div
            style={{
              width: 84,
              height: 84,
              borderRadius: '50%',
              background: `linear-gradient(135deg, ${C.bright}, ${C.blue})`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <svg width={46} height={46} viewBox="0 0 24 24">
              <path d="M21.5 3.2L2.9 10.4c-.9.4-.9 1.6 0 1.9l4.6 1.6 1.8 5.6c.2.7 1.1.9 1.6.4l2.6-2.4 4.6 3.4c.6.4 1.4.1 1.6-.6L22.9 4.6c.2-.9-.6-1.7-1.4-1.4z" fill="#fff" />
            </svg>
          </div>
          <div style={{flex: 1}}>
            <div style={{color: C.navy, fontWeight: 800, fontSize: 34}}>G-Launcher</div>
            <div style={{color: C.muted, fontWeight: 600, fontSize: 24, marginTop: 2}}>бот · тендеры по фильтрам</div>
          </div>
          <div
            style={{
              background: C.bright,
              color: C.white,
              fontWeight: 800,
              fontSize: 26,
              minWidth: 48,
              height: 48,
              borderRadius: 24,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transform: `scale(${badge})`,
            }}
          >
            1
          </div>
        </div>
        <div style={{color: C.blue, fontWeight: 800, fontSize: 40, lineHeight: 1.15, margin: '26px 0 10px'}}>
          Новая закупка по&nbsp;вашим фильтрам
        </div>
        <div style={{color: C.navy, fontWeight: 700, fontSize: 32, marginBottom: 12}}>Поставка компьютерной техники</div>
        {row('Сумма', '12 480 000 ₸')}
        {row('Регион', 'Алматы')}
        {row('Приём заявок', 'до 12 декабря')}
        <div
          style={{
            marginTop: 18,
            background: C.blue,
            color: C.white,
            fontWeight: 800,
            fontSize: 30,
            textAlign: 'center',
            padding: '22px 0',
            borderRadius: 22,
          }}
        >
          Открыть закупку
        </div>
      </div>
    </div>
  );
};

/* ---------- 0:08–0:15 финальная композиция из референса ---------- */
const FINAL_PLANE = {x: 565, y: 940, w: 520};
const FinalScene: React.FC<{frame: number; fps: number}> = ({frame, fps}) => {
  if (frame < F.final) return null;
  const headLines = ['Подходящие', 'тендеры —', 'в Telegram'];
  const headSize = fitSize(headLines, CONTENT_W, 92, 800);
  const pillText = '7 дней бесплатно';
  const pillPadX = 46;
  const pillSize = fitSize([pillText], CONTENT_W - pillPadX * 2, 84, 800);
  const pill = spring({frame: frame - F.pill, fps, config: {damping: 12, mass: 0.7}});
  const sub = spring({frame: frame - F.sub, fps, config: {damping: 16, mass: 0.6}});
  const url = spring({frame: frame - F.url, fps, config: {damping: 16, mass: 0.6}});
  // самолёт влетает на своё место из референса и мягко парит
  const pt = ease(frame, F.finalPlane[0], F.finalPlane[1], Easing.out(Easing.cubic));
  const path: P[] = [
    [-380, 1260],
    [80, 1180],
    [380, 980],
    [FINAL_PLANE.x, FINAL_PLANE.y],
  ];
  const [px, py] = bez(path, pt);
  const hover = pt >= 1 ? Math.sin((frame - F.finalPlane[1]) / 18) * 8 : 0;
  const rot = lerp(-14, 0, pt) + (pt >= 1 ? Math.sin((frame - F.finalPlane[1]) / 26) * 1.2 : 0);
  const shadowOn = ease(frame, F.finalPlane[1] - 16, F.finalPlane[1] + 6);
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      {/* заголовок */}
      <div style={{position: 'absolute', top: 452, width: 1080, textAlign: 'center'}}>
        {headLines.map((l, i) => {
          const s = spring({frame: frame - F.headline[i], fps, config: {damping: 16, mass: 0.6}});
          return (
            <div key={l} style={{overflow: 'hidden', height: headSize * 1.1}}>
              <div
                style={{
                  fontWeight: 800,
                  fontSize: headSize,
                  lineHeight: 1.1,
                  color: C.navy,
                  letterSpacing: -1,
                  transform: `translateY(${(1 - s) * headSize * 1.1}px)`,
                }}
              >
                {l}
              </div>
            </div>
          );
        })}
      </div>
      {/* мягкая тень под самолётом */}
      <div
        style={{
          position: 'absolute',
          left: FINAL_PLANE.x - 190,
          top: FINAL_PLANE.y + 128,
          width: 380,
          height: 50,
          borderRadius: '50%',
          background: 'radial-gradient(ellipse, rgba(5,81,206,0.22) 0%, rgba(5,81,206,0) 70%)',
          opacity: shadowOn,
          transform: `scale(${1 - hover / 80})`,
        }}
      />
      <Plane x={px} y={py + hover} w={FINAL_PLANE.w * lerp(0.7, 1, pt)} rot={rot} opacity={Math.min(1, pt * 4)} shadow={shadowOn} />
      {/* «7 дней бесплатно» */}
      <div style={{position: 'absolute', top: 1110, width: 1080, display: 'flex', justifyContent: 'center'}}>
        <div
          style={{
            background: `linear-gradient(180deg, #0A5DE0 0%, ${C.blue} 100%)`,
            color: C.white,
            fontWeight: 800,
            fontSize: pillSize,
            lineHeight: 1,
            padding: `${Math.round(pillSize * 0.42)}px ${pillPadX}px ${Math.round(pillSize * 0.48)}px`,
            borderRadius: 999,
            whiteSpace: 'nowrap',
            boxShadow: '0 22px 48px rgba(5,81,206,0.32)',
            opacity: frame >= F.pill ? Math.min(1, (frame - F.pill + 1) / 4) : 0,
            transform: `scale(${0.6 + 0.4 * pill})`,
          }}
        >
          {pillText}
        </div>
      </div>
      {/* «Без привязки карты» */}
      <div
        style={{
          position: 'absolute',
          top: 1290,
          width: 1080,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 26,
          opacity: Math.min(1, sub * 1.5),
          transform: `translateY(${(1 - sub) * 30}px)`,
        }}
      >
        <div style={{width: 70 * sub, height: 5, borderRadius: 3, background: C.bright}} />
        <div style={{fontWeight: 700, fontSize: 50, color: C.navy}}>Без привязки карты</div>
        <div style={{width: 70 * sub, height: 5, borderRadius: 3, background: C.bright}} />
      </div>
      {/* адрес сайта */}
      <div
        style={{
          position: 'absolute',
          top: 1388,
          width: 1080,
          textAlign: 'center',
          fontWeight: 800,
          fontSize: 62,
          color: C.navy,
          opacity: Math.min(1, url * 1.5),
          transform: `translateY(${(1 - url) * 30}px) scale(${0.94 + 0.06 * url})`,
        }}
      >
        glauncher.kz
      </div>
    </AbsoluteFill>
  );
};

/* ---------- отладка безопасной зоны Reels ---------- */
const SafeOverlay: React.FC = () => (
  <AbsoluteFill style={{pointerEvents: 'none'}}>
    <div style={{position: 'absolute', inset: 0, borderTop: `${SAFE.top}px solid rgba(255,0,0,0.18)`, borderBottom: `${SAFE.bottom}px solid rgba(255,0,0,0.18)`}} />
    <div style={{position: 'absolute', right: 0, top: SAFE.top, bottom: SAFE.bottom, width: SAFE.right, background: 'rgba(255,0,0,0.18)'}} />
    <div style={{position: 'absolute', left: 540 - CONTENT_W / 2, width: CONTENT_W, top: 0, bottom: 0, outline: '2px dashed rgba(0,160,0,0.6)'}} />
  </AbsoluteFill>
);

export const GLauncherReelsV2: React.FC<{showSafe?: boolean}> = ({showSafe = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      <Background frame={frame} />
      {frame < F.hookOut[1] + 12 && <ScrollingCards frame={frame} />}
      {frame < F.hookOut[1] + 2 && <HookText frame={frame} fps={fps} />}
      <FilterSetup frame={frame} fps={fps} />
      <IncomingTenders frame={frame} fps={fps} />
      <FlyingPlane frame={frame} />
      <MessageCard frame={frame} fps={fps} />
      <FinalScene frame={frame} fps={fps} />
      <Logo frame={frame} fps={fps} />
      <Html5Audio src={staticFile('glauncher_v2/mix.wav')} />
      {showSafe && <SafeOverlay />}
    </AbsoluteFill>
  );
};
