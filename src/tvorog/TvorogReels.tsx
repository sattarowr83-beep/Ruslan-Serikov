import React from 'react';
import {
  AbsoluteFill,
  Easing,
  Html5Audio,
  Img,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import {SANS, SERIF} from './fonts';
import {tw, TOTAL_SEC} from './timewarp';

export const FPS = 30;
export const W = 1080;
export const H = 1920;
export const DURATION = Math.round(TOTAL_SEC * FPS);

/* ---------- палитра (из фото и логотипа) ---------- */
const C = {
  milk: '#F6EFE4',
  milkDeep: '#EFE5D5',
  green: '#56733F',
  greenSoft: '#8FA878',
  choco: '#3A2316',
  chocoSoft: '#6B4A35',
  night: '#181D14',
};

const CL = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const sec = (s: number) => Math.round(s * FPS);
const EASE_CAM = Easing.bezier(0.45, 0, 0.25, 1);
const EASE_OUT = Easing.out(Easing.cubic);
const prog = (f: number, a: number, b: number, e = EASE_OUT) => interpolate(f, [a, b], [0, 1], {...CL, easing: e});

/* ---------- монтажные точки (секунды видео; озвучка начинается с 0.5 с) ---------- */
const S = {
  hookEnd: tw(7.3),
  logoEnd: tw(10.65),
  prodEnd: tw(21.05),
  coffeeB: tw(24.45),
  coffeeEnd: tw(27.25),
  matchCut: tw(28.3),
  corpEnd: tw(34.3),
  bizEnd: tw(40.35),
  end: TOTAL_SEC,
};

/* ---------- фото и камера ---------- */
/**
 * Фото и холст: (w, h) — размер исходного фото, по его координатам ездит камера;
 * canvas — картинка с полями (ox, oy) вокруг фото: десерт уже стоит на мраморном фоне
 * в стиле референса (scripts/make_marble_plate.py + scripts/composite_marble.py).
 */
type Photo = {src: string; w: number; h: number; canvas?: {w: number; h: number; ox: number; oy: number}};
const MARBLE = {w: 1686, h: 2548, ox: 300, oy: 500};
const onMarble = (name: string): Photo => ({src: `tvorog/${name}_marble.jpg`, w: 1086, h: 1448, canvas: MARBLE});
const P: Record<string, Photo> = {
  flower: onMarble('choco_flower'),
  flowerLatte: onMarble('choco_flower_latte'),
  flowerEspresso: onMarble('choco_flower_espresso'),
  three: onMarble('three_choco'),
  slice: onMarble('choco_slice'),
  tiramisu: onMarble('tiramisu'),
  pistachio: onMarble('pistachio'),
  rise: {src: 'tvorog/rise_cake.png', w: 940, h: 1672},
};
/** Те же фото на белом фоне — для общей композиции, где они кладутся на мрамор «умножением». */
const WHITE: Record<string, string> = {
  pistachio: 'tvorog/pistachio_w.jpg',
  slice: 'tvorog/choco_slice_w.jpg',
  three: 'tvorog/three_choco_w.jpg',
  flower: 'tvorog/choco_flower_w.jpg',
};

/** Ключ камеры: точка фото (cx, cy) ставится в кадр в (540, fy) с масштабом z. t — секунды от начала плана. */
type Cam = {t: number; cx: number; cy: number; z: number; fy?: number};
const camAt = (keys: Cam[], t: number) => {
  if (t <= keys[0].t) return {...keys[0], fy: keys[0].fy ?? 960};
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t <= b.t) {
      const k = EASE_CAM((t - a.t) / Math.max(1e-6, b.t - a.t));
      const fa = a.fy ?? 960;
      const fb = b.fy ?? 960;
      // масштаб интерполируем в логарифме — наезд выглядит равномерным
      const z = Math.exp(Math.log(a.z) + (Math.log(b.z) - Math.log(a.z)) * k);
      return {t, cx: a.cx + (b.cx - a.cx) * k, cy: a.cy + (b.cy - a.cy) * k, z, fy: fa + (fb - fa) * k};
    }
  }
  const l = keys[keys.length - 1];
  return {...l, fy: l.fy ?? 960};
};

const Plate: React.FC<{photo: Photo; keys: Cam[]; children?: React.ReactNode}> = ({photo, keys, children}) => {
  const f = useCurrentFrame();
  const c = camAt(keys, f / FPS);
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: photo.w,
        height: photo.h,
        transformOrigin: '0 0',
        transform: `translate(${W / 2 - c.cx * c.z}px, ${c.fy - c.cy * c.z}px) scale(${c.z})`,
      }}
    >
      {photo.canvas ? (
        <Img
          src={staticFile(photo.src)}
          style={{position: 'absolute', left: -photo.canvas.ox, top: -photo.canvas.oy, width: photo.canvas.w, height: photo.canvas.h}}
        />
      ) : (
        <Img src={staticFile(photo.src)} style={{position: 'absolute', left: 0, top: 0, width: photo.w, height: photo.h}} />
      )}
      {children}
    </div>
  );
};

/* ---------- свет: мягкий боковой слева + тени от окна ---------- */
const SideLight: React.FC<{mood?: 'warm' | 'late'; drift?: number}> = ({mood = 'warm', drift = 0}) => {
  const f = useCurrentFrame();
  const warm = mood === 'warm';
  const shift = drift + f * 0.35;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill
        style={{
          background: warm
            ? 'linear-gradient(100deg, rgba(255,238,210,0.20) 0%, rgba(255,238,210,0.0) 42%, rgba(70,45,25,0.0) 62%, rgba(70,45,25,0.12) 100%)'
            : 'linear-gradient(112deg, rgba(255,226,190,0.14) 0%, rgba(255,226,190,0.0) 38%, rgba(55,40,35,0.0) 55%, rgba(55,40,35,0.18) 100%)',
        }}
      />
      <AbsoluteFill
        style={{
          opacity: warm ? 0.55 : 0.8,
          filter: 'blur(28px)',
          transform: `translateX(${-200 + (shift % 400)}px)`,
          background: `repeating-linear-gradient(${warm ? 62 : 70}deg, rgba(80,55,35,0.0) 0px, rgba(80,55,35,0.0) 170px, rgba(80,55,35,0.07) 230px, rgba(80,55,35,0.0) 300px)`,
          left: -300,
          right: -300,
        }}
      />
      {/* мягкая виньетка */}
      <AbsoluteFill style={{background: 'radial-gradient(120% 85% at 45% 50%, rgba(0,0,0,0) 60%, rgba(60,40,25,0.16) 100%)'}} />
    </AbsoluteFill>
  );
};

/* ---------- план с мягкой склейкой ---------- */
const Shot: React.FC<{from: number; to: number; fade?: number; children: React.ReactNode}> = ({from, to, fade = 4, children}) => {
  const a = sec(from);
  const b = sec(to);
  return (
    <Sequence from={a} durationInFrames={b - a + fade} layout="none">
      <Fading fade={fade}>{children}</Fading>
    </Sequence>
  );
};
const Fading: React.FC<{fade: number; children: React.ReactNode}> = ({fade, children}) => {
  const f = useCurrentFrame();
  const o = fade > 0 ? interpolate(f, [0, fade], [0, 1], CL) : 1;
  return <AbsoluteFill style={{opacity: o}}>{children}</AbsoluteFill>;
};

/* ---------- типографика ---------- */
const Reveal: React.FC<{at: number; out?: number; delay?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({
  at,
  out,
  delay = 0,
  children,
  style,
}) => {
  const f = useCurrentFrame();
  const s = sec(at) + delay;
  const t = prog(f, s, s + 14);
  const o = out !== undefined ? 1 - prog(f, sec(out) - 8, sec(out), Easing.in(Easing.quad)) : 1;
  return (
    <div style={{opacity: t * o, transform: `translateY(${(1 - t) * 34}px)`, filter: `blur(${(1 - t) * 6}px)`, ...style}}>
      {children}
    </div>
  );
};

const headline: React.CSSProperties = {
  fontFamily: SERIF,
  fontWeight: 700,
  color: C.choco,
  lineHeight: 0.98,
  letterSpacing: -1,
  textAlign: 'center',
  textShadow: '0 0 28px rgba(246,239,228,0.95), 0 0 10px rgba(246,239,228,0.9)',
};
const kicker: React.CSSProperties = {
  fontFamily: SANS,
  fontWeight: 800,
  fontSize: 30,
  letterSpacing: 6,
  textTransform: 'uppercase',
  color: C.green,
  textAlign: 'center',
  textShadow: '0 0 18px rgba(246,239,228,0.95)',
};

const pill: React.CSSProperties = {
  background: 'rgba(246,239,228,0.92)',
  borderRadius: 28,
  padding: '22px 44px 26px',
  boxShadow: '0 18px 40px rgba(60,35,20,0.18)',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 8,
};

const TextBlock: React.FC<{top: number; children: React.ReactNode}> = ({top, children}) => (
  <div style={{position: 'absolute', left: 80, right: 80, top, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18}}>
    {children}
  </div>
);

/* ================= СЦЕНЫ ================= */


/* ---------- начало: экран пополам — сверху слева выезжает зал кофейни, снизу справа — зал ресторана ---------- */
// Фото залов — Wikimedia Commons (CC0), знаки и надписи заретушированы: public/tvorog/web/SOURCES.md
const H_CAFE = tw(1.4); // «кофейни»
const H_REST = tw(2.04); // «ресторана»
const H_DESSERT = tw(4.75); // «…кондитерской продукции»
const SLIDE = 0.62; // длительность выезда, с
const EXIT = 0.4; // уезжают, открывая десерт
const HALF_H = 955;
const GAP = 10;

const HalfSlide: React.FC<{src: string; top: number; from: 'left' | 'right'; at: number; until: number; label: string}> = ({
  src,
  top,
  from,
  at,
  until,
  label,
}) => {
  const f = useCurrentFrame();
  const a = sec(at);
  const e = sec(until);
  if (f < a - 1 || f > e + sec(EXIT) + 1) return null;
  const dir = from === 'left' ? -1 : 1;
  const p = prog(f, a, a + sec(SLIDE), Easing.bezier(0.12, 0.88, 0.2, 1)); // въезд
  const q = prog(f, e, e + sec(EXIT), Easing.bezier(0.55, 0, 0.85, 0.35)); // выезд в другую сторону
  const x = (1 - p) * (W + 120) * dir - q * (W + 120) * dir;
  const speed = Math.abs(prog(f, a, a + sec(SLIDE), Easing.bezier(0.12, 0.88, 0.2, 1)) - prog(f - 1, a, a + sec(SLIDE), Easing.bezier(0.12, 0.88, 0.2, 1))) + q * 0.08;
  const inner = (1 - p) * 0.28 * W * -dir; // параллакс: фото внутри отстаёт от рамки
  const z = interpolate(f, [a, a + sec(SLIDE)], [1.16, 1.04], {...CL, easing: EASE_OUT}) + interpolate(f, [a + sec(SLIDE), e], [0, 0.05], CL);
  const chip = prog(f, a + sec(SLIDE) - 6, a + sec(SLIDE) + 8);
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top,
        width: W,
        height: HALF_H,
        overflow: 'hidden',
        transform: `translateX(${x}px)`,
        boxShadow: '0 20px 50px rgba(30,18,8,0.35)',
        filter: `blur(${Math.min(6, speed * 90)}px)`,
      }}
    >
      <Img
        src={staticFile(src)}
        style={{width: W, height: HALF_H, objectFit: 'cover', transform: `translateX(${inner}px) scale(${z})`, transformOrigin: '50% 55%'}}
      />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(30,20,10,0.28) 0%, rgba(30,20,10,0) 35%, rgba(30,20,10,0) 75%, rgba(30,20,10,0.22) 100%)'}} />
      <div style={{position: 'absolute', left: 0, right: 0, top: top === 0 ? 290 : 46, display: 'flex', justifyContent: 'center', opacity: chip}}>
        <div
          style={{
            fontFamily: SERIF,
            fontWeight: 700,
            fontStyle: 'italic',
            fontSize: 80,
            lineHeight: 1,
            color: '#FBF6EC',
            background: 'rgba(28,20,13,0.55)',
            backdropFilter: 'blur(6px)',
            borderRadius: 999,
            padding: '12px 44px 20px',
            transform: `translateY(${(1 - chip) * 20}px)`,
          }}
        >
          {label}
        </div>
      </div>
    </div>
  );
};

/** Пока залы не выехали — логотип на молочном фоне и тонкая линия раздела экрана */
const SplitIntro: React.FC = () => {
  const f = useCurrentFrame();
  const line = prog(f, 2, 20);
  const logo = prog(f, 0, 14) * (1 - prog(f, sec(H_CAFE - 0.3), sec(H_CAFE + 0.1)));
  return (
    <AbsoluteFill style={{background: C.milk}}>
      <div style={{position: 'absolute', left: (W - W * line) / 2, width: W * line, top: HALF_H + GAP / 2 - 1, height: 2, background: C.green, opacity: 0.6}} />
      <div style={{position: 'absolute', left: (W - 560) / 2, top: 760, width: 560, opacity: logo, transform: `scale(${0.94 + 0.06 * logo})`}}>
        <Img src={staticFile('tvorog/logo_green.png')} style={{width: 560, display: 'block'}} />
      </div>
    </AbsoluteFill>
  );
};

/** 0–7.3 c: экран пополам (кофейня/ресторан) → десерт с клубникой целиком рядом с чашкой кофе */
const Hook: React.FC = () => (
  <AbsoluteFill style={{background: C.milk}}>
    <SplitIntro />
    <Sequence from={sec(H_DESSERT - EXIT)} layout="none">
      <AbsoluteFill style={{background: C.milk}}>
        <Plate
          photo={P.flowerLatte}
          keys={[
            {t: 0, cx: 338, cy: 852, z: 2.25, fy: 960},
            {t: 0.35 + EXIT, cx: 344, cy: 858, z: 2.15, fy: 960},
            {t: 1.3 + EXIT, cx: 600, cy: 1010, z: 1.0, fy: 1235},
            {t: 4.5 + EXIT, cx: 610, cy: 1020, z: 1.06, fy: 1235},
          ]}
        />
        <SideLight />
        <TextBlock top={270}>
          <Reveal at={0.95 + EXIT}>
            <div style={kicker}>tvorog · для бизнеса</div>
          </Reveal>
          <Reveal at={1.05 + EXIT} delay={3}>
            <div style={{...headline, fontSize: 104}}>
              Десерты для кофеен
              <br />и ресторанов
            </div>
          </Reveal>
        </TextBlock>
      </AbsoluteFill>
    </Sequence>
    <HalfSlide src="tvorog/web/cafe_hall.jpg" top={0} from="left" at={H_CAFE - 0.3} until={H_DESSERT - EXIT} label="кофейня" />
    <HalfSlide src="tvorog/web/restaurant_hall.jpg" top={HALF_H + GAP} from="right" at={H_REST - 0.3} until={H_DESSERT - EXIT} label="ресторан" />
  </AbsoluteFill>
);

/** 7.3–10.65 c: оригинальный неоновый логотип */
const LogoIntro: React.FC = () => {
  const f = useCurrentFrame();
  const local = f;
  const z = interpolate(local, [0, sec(3.5)], [1.0, 1.07], CL);
  const glow = 0.9 + 0.1 * Math.sin(local / 9);
  const reveal = prog(local, 0, 16);
  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(180deg, #2E3529 0%, #1A1F15 30%, #12160E 50%, #1D2318 70%, #3B4536 100%)',
      }}
    >
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center'}}>
        <Img
          src={staticFile('tvorog/logo_neon.png')}
          style={{
            width: W,
            height: (W * 1024) / 1536,
            transform: `scale(${z * (0.96 + 0.04 * reveal)})`,
            opacity: reveal,
            filter: `brightness(${glow})`,
            WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, #000 22%, #000 80%, transparent 100%)',
            maskImage: 'linear-gradient(180deg, transparent 0%, #000 22%, #000 80%, transparent 100%)',
          }}
        />
      </AbsoluteFill>
      <TextBlock top={520}>
        <Reveal at={tw(7.45) - S.hookEnd}>
          <div style={{fontFamily: SERIF, fontStyle: 'italic', fontWeight: 600, fontSize: 76, color: '#D7E8C3', textAlign: 'center'}}>
            Кондитерский дом
          </div>
        </Reveal>
      </TextBlock>
      <TextBlock top={1290}>
        <Reveal at={tw(8.75) - S.hookEnd}>
          <div style={{...kicker, color: '#CFE3B8', textShadow: 'none', fontSize: 36, letterSpacing: 7, lineHeight: 1.5}}>
            приглашает
            <br />к сотрудничеству
          </div>
        </Reveal>
      </TextBlock>
    </AbsoluteFill>
  );
};

/** 10.65–21.05 c: ассортимент */
const Assortment: React.FC = () => {
  const t0 = S.logoEnd;
  const shots: {from: number; to: number; photo: Photo; keys: Cam[]}[] = [
    {from: t0, to: tw(12.95), photo: P.pistachio, keys: [{t: 0, cx: 560, cy: 760, z: 0.98, fy: 1160}, {t: 2.4, cx: 430, cy: 960, z: 1.38, fy: 1180}]},
    {from: tw(12.95), to: tw(14.95), photo: P.slice, keys: [{t: 0, cx: 380, cy: 930, z: 1.6, fy: 1180}, {t: 2.1, cx: 520, cy: 800, z: 1.03, fy: 1170}]},
    {from: tw(14.95), to: tw(16.95), photo: P.three, keys: [{t: 0, cx: 560, cy: 760, z: 1.0, fy: 1170}, {t: 2.1, cx: 410, cy: 960, z: 1.42, fy: 1190}]},
    {from: tw(16.95), to: tw(18.15), photo: P.tiramisu, keys: [{t: 0, cx: 560, cy: 790, z: 1.05, fy: 1150}, {t: 1.3, cx: 560, cy: 800, z: 1.2, fy: 1150}]},
    // задержка на разрезе и декоре
    {from: tw(18.15), to: tw(19.6), photo: P.pistachio, keys: [{t: 0, cx: 300, cy: 1050, z: 1.95, fy: 1080}, {t: 1.5, cx: 470, cy: 980, z: 2.05, fy: 1080}]},
    {from: tw(19.6), to: S.prodEnd, photo: P.three, keys: [{t: 0, cx: 470, cy: 860, z: 1.85, fy: 1060}, {t: 1.5, cx: 400, cy: 980, z: 1.98, fy: 1060}]},
  ];
  return (
    <AbsoluteFill style={{background: C.milk}}>
      {shots.map((s, i) => (
        <Shot key={i} from={s.from - t0} to={s.to - t0} fade={i === 0 ? 0 : 4}>
          <AbsoluteFill style={{background: C.milk}}>
            <Plate photo={s.photo} keys={s.keys} />
            <SideLight drift={i * 90} />
          </AbsoluteFill>
        </Shot>
      ))}
      <Sequence from={0} layout="none">
        <AssortmentText />
      </Sequence>
    </AbsoluteFill>
  );
};

const AssortmentText: React.FC = () => {
  // локальное время сцены = время видео − S.logoEnd
  const L = (t: number) => tw(t) - S.logoEnd;
  const words: [string, number][] = [
    ['Торты', 11.5],
    ['Пирожные', 12.02],
    ['Десерты', 13.66],
  ];
  return (
    <>
      <TextBlock top={300}>
        <div style={{display: 'flex', gap: 26, justifyContent: 'center', flexWrap: 'wrap'}}>
          {words.map(([w, at], i) => (
            <Reveal key={w} at={L(at)} out={L(14.95)}>
              <div style={{...headline, fontSize: 84, display: 'flex', alignItems: 'center', gap: 26}}>
                {i > 0 ? <span style={{color: C.greenSoft, fontSize: 50}}>•</span> : null}
                {w}
              </div>
            </Reveal>
          ))}
        </div>
      </TextBlock>
      <TextBlock top={290}>
        <Reveal at={L(15.0)} out={L(18.1)}>
          <div style={kicker}>каждый день</div>
        </Reveal>
        <Reveal at={L(15.06)} out={L(18.1)} delay={3}>
          <div style={{...headline, fontSize: 88}}>
            Качественные
            <br />
            ингредиенты
          </div>
        </Reveal>
      </TextBlock>
      <TextBlock top={290}>
        <Reveal at={L(18.18)}>
          <div style={pill}>
            <div style={{...headline, textShadow: 'none', fontSize: 84}}>
              Вкус и <span style={{fontStyle: 'italic', color: C.green}}>внешний вид</span>
            </div>
          </div>
        </Reveal>
      </TextBlock>
    </>
  );
};

/** 21.05–27.25 c: снова кофе — два момента за тем же столом */
const Coffee: React.FC = () => {
  const t0 = S.prodEnd;
  return (
    <AbsoluteFill style={{background: C.milk}}>
      <Shot from={0} to={S.coffeeB - t0} fade={0}>
        <AbsoluteFill style={{background: C.milk}}>
          <Plate photo={P.flowerLatte} keys={[{t: 0, cx: 600, cy: 1010, z: 1.1, fy: 1210}, {t: 3.5, cx: 585, cy: 1005, z: 1.16, fy: 1210}]} />
          <SideLight mood="warm" />
        </AbsoluteFill>
      </Shot>
      <Shot from={S.coffeeB - t0} to={S.coffeeEnd - t0} fade={3}>
        <AbsoluteFill style={{background: C.milkDeep}}>
          <Plate photo={P.flowerEspresso} keys={[{t: 0, cx: 560, cy: 995, z: 1.04, fy: 1230}, {t: 3, cx: 570, cy: 1000, z: 1.09, fy: 1230}]} />
          <SideLight mood="late" drift={160} />
        </AbsoluteFill>
      </Shot>
      <TextBlock top={290}>
        <Reveal at={S.coffeeB + 0.2 - t0}>
          <div style={kicker}>гости возвращаются</div>
        </Reveal>
        <Reveal at={S.coffeeB + 0.3 - t0} delay={3}>
          <div style={{...headline, fontSize: 92}}>
            За любимым десертом
            <br />
            <span style={{fontStyle: 'italic', color: C.green}}>возвращаются</span>
          </div>
        </Reveal>
      </TextBlock>
    </AbsoluteFill>
  );
};

/** 27.25–34.3 c: клубника → клубника на торте RISE, отъезд на весь торт */
const Corporate: React.FC = () => {
  const t0 = S.coffeeEnd;
  return (
    <AbsoluteFill style={{background: C.milk}}>
      <Shot from={0} to={S.matchCut - t0} fade={0}>
        <AbsoluteFill style={{background: C.milk}}>
          <Plate photo={P.flower} keys={[{t: 0, cx: 352, cy: 852, z: 2.2, fy: 960}, {t: 1.1, cx: 340, cy: 846, z: 2.42, fy: 960}]} />
          <SideLight />
        </AbsoluteFill>
      </Shot>
      <Shot from={S.matchCut - t0} to={S.corpEnd - t0} fade={6}>
        <AbsoluteFill style={{background: '#EFE8E2'}}>
          <Plate
            photo={P.rise}
            keys={[
              {t: 0, cx: 674, cy: 608, z: 2.5, fy: 960},
              {t: 0.5, cx: 670, cy: 612, z: 2.42, fy: 960},
              {t: 5.0, cx: 470, cy: 836, z: 1.152, fy: 960},
            ]}
          />
        </AbsoluteFill>
      </Shot>
      <TextBlock top={300}>
        <Reveal at={tw(28.4) - t0}>
          <div style={pill}>
            <div style={{...kicker, textShadow: 'none', fontSize: 26}}>торты на заказ</div>
            <div style={{...headline, textShadow: 'none', fontSize: 84}}>Корпоративные заказы</div>
          </div>
        </Reveal>
      </TextBlock>
      <TextBlock top={1240}>
        <Reveal at={tw(31.3) - t0}>
          <div
            style={{
              fontFamily: SANS,
              fontWeight: 700,
              fontSize: 34,
              color: C.choco,
              background: 'rgba(246,239,228,0.9)',
              borderRadius: 999,
              padding: '14px 34px',
              letterSpacing: 1,
            }}
          >
            мероприятия · презентации · праздники
          </div>
        </Reveal>
      </TextBlock>
    </AbsoluteFill>
  );
};

/** 34.3–40.35 c: порционные десерты в фирменной упаковке одной композицией */
const Business: React.FC = () => {
  const f = useCurrentFrame();
  const t0 = S.corpEnd;
  const cells: {src: string; x: number; y: number}[] = [
    {src: WHITE.pistachio, x: 20, y: 545},
    {src: WHITE.slice, x: 550, y: 545},
    {src: WHITE.three, x: 20, y: 1185},
    {src: WHITE.flower, x: 550, y: 1185},
  ];
  const sc = 0.47;
  const zoom = interpolate(f, [0, sec(S.bizEnd - t0)], [1, 1.045], CL);
  return (
    <AbsoluteFill style={{background: C.milk}}>
      <AbsoluteFill style={{transform: `scale(${zoom})`, transformOrigin: '50% 62%'}}>
        <Img src={staticFile('tvorog/plate_marble.jpg')} style={{position: 'absolute', left: -60, top: -90, width: W + 120, height: ((W + 120) * 2335) / 1320}} />
        {cells.map((c, i) => {
          const t = prog(f, i * 5, i * 5 + 20);
          return (
            <Img
              key={i}
              src={staticFile(c.src)}
              style={{
                position: 'absolute',
                left: c.x,
                top: c.y + (1 - t) * 70,
                width: 1086 * sc,
                height: 1448 * sc,
                opacity: t,
                mixBlendMode: 'multiply',
              }}
            />
          );
        })}
      </AbsoluteFill>
      <SideLight />
      <TextBlock top={285}>
        <Reveal at={0.1} out={tw(37.8) - t0}>
          <div style={kicker}>для кофеен и ресторанов</div>
        </Reveal>
        <Reveal at={0.15} out={tw(37.8) - t0} delay={3}>
          <div style={{...headline, fontSize: 86}}>
            Долгосрочное
            <br />
            сотрудничество
          </div>
        </Reveal>
      </TextBlock>
      <TextBlock top={285}>
        <Reveal at={tw(37.85) - t0}>
          <div style={kicker}>условия обсуждаем</div>
        </Reveal>
        <Reveal at={tw(37.9) - t0} delay={3}>
          <div style={{...headline, fontSize: 84}}>
            Индивидуальные условия
            <br />
            <span style={{fontStyle: 'italic', color: C.green}}>для вашего бизнеса</span>
          </div>
        </Reveal>
      </TextBlock>
    </AbsoluteFill>
  );
};

/** 40.35–50 c: логотип, десерт и призыв */
const Finale: React.FC = () => {
  const f = useCurrentFrame();
  const t0 = S.bizEnd;
  const logoT = prog(f, 0, 22);
  const ctaAt = sec(tw(44.45) - t0);
  const ctaT = prog(f, ctaAt, ctaAt + 16, Easing.out(Easing.back(1.4)));
  const shine = interpolate(f, [ctaAt + 20, ctaAt + 50], [-0.3, 1.3], CL);
  const LOGO_W = 720;
  return (
    <AbsoluteFill style={{background: C.milk}}>
      <Plate photo={P.pistachio} keys={[{t: 0, cx: 430, cy: 985, z: 1.0, fy: 1520}, {t: 9.6, cx: 430, cy: 985, z: 1.06, fy: 1500}]} />
      <SideLight />
      {/* логотип */}
      <div
        style={{
          position: 'absolute',
          left: (W - LOGO_W) / 2,
          top: 300,
          width: LOGO_W,
          opacity: logoT,
          transform: `translateY(${(1 - logoT) * 24}px) scale(${0.97 + 0.03 * logoT})`,
          WebkitMaskImage: `linear-gradient(90deg, #000 ${logoT * 120 - 20}%, transparent ${logoT * 120}%)`,
          maskImage: `linear-gradient(90deg, #000 ${logoT * 120 - 20}%, transparent ${logoT * 120}%)`,
        }}
      >
        <Img src={staticFile('tvorog/logo_green.png')} style={{width: LOGO_W, display: 'block'}} />
      </div>
      <TextBlock top={530}>
        <Reveal at={0.45}>
          <div style={{fontFamily: SERIF, fontStyle: 'italic', fontWeight: 600, fontSize: 54, color: C.chocoSoft, textAlign: 'center', lineHeight: 1.08}}>
            ваш надёжный партнёр
            <br />в мире кондитерского искусства
          </div>
        </Reveal>
      </TextBlock>
      {/* призыв */}
      <div
        style={{
          position: 'absolute',
          left: 110,
          right: 110,
          top: 700,
          opacity: Math.min(1, ctaT * 1.5),
          transform: `scale(${0.88 + 0.12 * ctaT})`,
        }}
      >
        <div
          style={{
            position: 'relative',
            overflow: 'hidden',
            background: C.green,
            borderRadius: 40,
            padding: '30px 30px 34px',
            textAlign: 'center',
            boxShadow: '0 22px 50px rgba(50,70,35,0.35)',
          }}
        >
          <div style={{fontFamily: SANS, fontWeight: 800, fontSize: 72, color: '#FBF6EC', lineHeight: 1.05}}>Напишите нам</div>
          <div style={{fontFamily: SANS, fontWeight: 700, fontSize: 50, color: '#E4EED8', lineHeight: 1.15, marginTop: 6}}>
            для сотрудничества
          </div>
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              width: 160,
              left: `${shine * 100}%`,
              transform: 'skewX(-20deg)',
              background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.28), rgba(255,255,255,0))',
            }}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ================= РОЛИК ================= */
export const TvorogReels: React.FC = () => {
  const scenes: [number, number, React.FC][] = [
    [0, S.hookEnd, Hook],
    [S.hookEnd, S.logoEnd, LogoIntro],
    [S.logoEnd, S.prodEnd, Assortment],
    [S.prodEnd, S.coffeeEnd, Coffee],
    [S.coffeeEnd, S.corpEnd, Corporate],
    [S.corpEnd, S.bizEnd, Business],
    [S.bizEnd, S.end, Finale],
  ];
  return (
    <AbsoluteFill style={{background: C.milk}}>
      {scenes.map(([a, b, Comp], i) => {
        const from = sec(a);
        const dur = sec(b) - from + (i < scenes.length - 1 ? 5 : 0);
        return (
          <Sequence key={i} from={from} durationInFrames={dur}>
            <SceneFade fade={i === 0 ? 0 : 5}>
              <Comp />
            </SceneFade>
          </Sequence>
        );
      })}
      <Html5Audio src={staticFile('audio/mix.wav')} />
    </AbsoluteFill>
  );
};

const SceneFade: React.FC<{fade: number; children: React.ReactNode}> = ({fade, children}) => {
  const f = useCurrentFrame();
  return <AbsoluteFill style={{opacity: fade ? interpolate(f, [0, fade], [0, 1], CL) : 1}}>{children}</AbsoluteFill>;
};
