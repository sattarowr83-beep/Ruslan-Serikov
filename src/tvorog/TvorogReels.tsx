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
type Photo = {src: string; w: number; h: number};
const P: Record<string, Photo> = {
  flower: {src: 'tvorog/choco_flower_m.png', w: 1086, h: 1448},
  three: {src: 'tvorog/three_choco_m.png', w: 1086, h: 1448},
  slice: {src: 'tvorog/choco_slice_m.png', w: 1086, h: 1448},
  tiramisu: {src: 'tvorog/tiramisu_m.png', w: 1086, h: 1448},
  pistachio: {src: 'tvorog/pistachio_m.png', w: 1086, h: 1448},
  rise: {src: 'tvorog/rise_cake.png', w: 940, h: 1672},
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
      <Img src={staticFile(photo.src)} style={{position: 'absolute', left: 0, top: 0, width: photo.w, height: photo.h}} />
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

/**
 * Фотореалистичные чашки (сгенерированы по нашему кадру, вырезаны scripts/cup_patch.py).
 * Координаты — в пикселях фото choco_flower; правый край чашки специально уходит за кадр.
 */
const CUPS = {
  latte: {src: 'tvorog/cup_latte.png', w: 398, h: 511, left: 752, top: 925, scale: 1.0},
  espresso: {src: 'tvorog/cup_espresso.png', w: 473, h: 506, left: 705, top: 958, scale: 0.95},
};
const RealCup: React.FC<{kind: keyof typeof CUPS}> = ({kind}) => {
  const c = CUPS[kind];
  const w = c.w * c.scale;
  const h = c.h * c.scale;
  return (
    <>
      {/* мягкая контактная тень блюдца (свет слева — тень чуть вправо) */}
      <div
        style={{
          position: 'absolute',
          left: c.left + w * 0.1,
          top: c.top + h * 0.8,
          width: w * 0.95,
          height: h * 0.14,
          borderRadius: '50%',
          background: 'rgba(70,45,25,0.20)',
          filter: 'blur(16px)',
        }}
      />
      <Img src={staticFile(c.src)} style={{position: 'absolute', left: c.left, top: c.top, width: w, height: h}} />
    </>
  );
};

/* ---------- начало: кофейня и ресторан «выезжают» на словах, потом десерты ---------- */
// Фото с Wikimedia Commons (CC0, зеркала Unsplash), без вывесок и логотипов: public/tvorog/web/
const H_CAFE = tw(1.4); // «кофейни»
const H_REST = tw(2.04); // «ресторана»
const H_DESSERT = tw(4.75); // «…кондитерской продукции»

const SlidePhoto: React.FC<{src: string; at: number; dir: 1 | -1 | 0; until: number; zoom: [number, number]; origin?: string}> = ({
  src,
  at,
  dir,
  until,
  zoom,
  origin = '50% 50%',
}) => {
  const f = useCurrentFrame();
  const a = sec(at);
  if (f < a - 1 || f > sec(until) + 6) return null;
  const p = dir === 0 ? 1 : prog(f, a, a + 14, Easing.bezier(0.16, 0.84, 0.24, 1));
  const z = interpolate(f, [a, sec(until)], zoom, CL);
  return (
    <AbsoluteFill
      style={{
        transform: `translateX(${(1 - p) * W * 1.05 * dir}px) rotate(${(1 - p) * 5 * dir}deg)`,
        transformOrigin: dir > 0 ? '0% 100%' : '100% 100%',
        boxShadow: p < 1 ? '-30px 0 60px rgba(20,12,6,0.45)' : 'none',
        overflow: 'hidden',
      }}
    >
      <Img src={staticFile(src)} style={{width: W, height: H, objectFit: 'cover', transform: `scale(${z})`, transformOrigin: origin}} />
      {/* лёгкое тёплое тонирование под общую гамму */}
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(40,25,12,0.35) 0%, rgba(40,25,12,0) 30%, rgba(40,25,12,0) 70%, rgba(40,25,12,0.25) 100%)'}} />
    </AbsoluteFill>
  );
};

const PlaceChip: React.FC<{text: string; at: number; out: number}> = ({text, at, out}) => {
  const f = useCurrentFrame();
  const t = prog(f, sec(at) + 6, sec(at) + 18);
  const o = 1 - prog(f, sec(out) - 6, sec(out));
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: 300, display: 'flex', justifyContent: 'center', opacity: t * o}}>
      <div
        style={{
          fontFamily: SERIF,
          fontWeight: 700,
          fontStyle: 'italic',
          fontSize: 84,
          lineHeight: 1,
          color: '#FBF6EC',
          background: 'rgba(28,20,13,0.55)',
          backdropFilter: 'blur(6px)',
          borderRadius: 999,
          padding: '14px 46px 22px',
          transform: `translateY(${(1 - t) * 24}px)`,
        }}
      >
        {text}
      </div>
    </div>
  );
};

/** 0–7.3 c: бариста → кофейня → ресторан → десерт с клубникой целиком рядом с чашкой кофе */
const Hook: React.FC = () => (
  <AbsoluteFill style={{background: C.night}}>
    <SlidePhoto src="tvorog/web/barista.jpg" at={0} dir={0} until={H_CAFE + 0.6} zoom={[1.12, 1.04]} origin="60% 70%" />
    <SlidePhoto src="tvorog/web/cafe.jpg" at={H_CAFE} dir={1} until={H_REST + 0.6} zoom={[1.0, 1.08]} origin="45% 60%" />
    <SlidePhoto src="tvorog/web/restaurant.jpg" at={H_REST} dir={-1} until={H_DESSERT + 0.2} zoom={[1.0, 1.1]} origin="50% 55%" />
    <PlaceChip text="кофейня" at={H_CAFE} out={H_REST + 0.2} />
    <PlaceChip text="ресторан" at={H_REST} out={H_DESSERT} />
    <Sequence from={sec(H_DESSERT)} layout="none">
      <Fading fade={4}>
        <AbsoluteFill style={{background: C.milk}}>
          <Plate
            photo={P.flower}
            keys={[
              {t: 0, cx: 338, cy: 852, z: 2.25, fy: 960},
              {t: 0.35, cx: 344, cy: 858, z: 2.15, fy: 960},
              {t: 1.3, cx: 600, cy: 1010, z: 1.0, fy: 1235},
              {t: 4.5, cx: 610, cy: 1020, z: 1.06, fy: 1235},
            ]}
          >
            <RealCup kind="latte" />
          </Plate>
          <SideLight />
          <TextBlock top={270}>
            <Reveal at={0.95}>
              <div style={kicker}>tvorog · для бизнеса</div>
            </Reveal>
            <Reveal at={1.05} delay={3}>
              <div style={{...headline, fontSize: 104}}>
                Десерты для кофеен
                <br />и ресторанов
              </div>
            </Reveal>
          </TextBlock>
        </AbsoluteFill>
      </Fading>
    </Sequence>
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
          <Plate photo={P.flower} keys={[{t: 0, cx: 600, cy: 1010, z: 1.1, fy: 1210}, {t: 3.5, cx: 585, cy: 1005, z: 1.16, fy: 1210}]}>
            <RealCup kind="latte" />
          </Plate>
          <SideLight mood="warm" />
        </AbsoluteFill>
      </Shot>
      <Shot from={S.coffeeB - t0} to={S.coffeeEnd - t0} fade={3}>
        <AbsoluteFill style={{background: C.milkDeep}}>
          <Plate photo={P.flower} keys={[{t: 0, cx: 560, cy: 995, z: 1.04, fy: 1230}, {t: 3, cx: 570, cy: 1000, z: 1.09, fy: 1230}]}>
            <RealCup kind="espresso" />
          </Plate>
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
  const cells: {photo: Photo; x: number; y: number}[] = [
    {photo: P.pistachio, x: 20, y: 545},
    {photo: P.slice, x: 550, y: 545},
    {photo: P.three, x: 20, y: 1185},
    {photo: P.flower, x: 550, y: 1185},
  ];
  const sc = 0.47;
  const zoom = interpolate(f, [0, sec(S.bizEnd - t0)], [1, 1.045], CL);
  return (
    <AbsoluteFill style={{background: C.milk}}>
      <AbsoluteFill style={{transform: `scale(${zoom})`, transformOrigin: '50% 62%'}}>
        {cells.map((c, i) => {
          const t = prog(f, i * 5, i * 5 + 20);
          return (
            <Img
              key={i}
              src={staticFile(c.photo.src)}
              style={{
                position: 'absolute',
                left: c.x,
                top: c.y + (1 - t) * 70,
                width: c.photo.w * sc,
                height: c.photo.h * sc,
                opacity: t,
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
      <AbsoluteFill
        style={{
          WebkitMaskImage: 'linear-gradient(180deg, transparent 0px, transparent 980px, #000 1200px)',
          maskImage: 'linear-gradient(180deg, transparent 0px, transparent 980px, #000 1200px)',
        }}
      >
        <Plate photo={P.pistachio} keys={[{t: 0, cx: 430, cy: 985, z: 1.08, fy: 1520}, {t: 9.6, cx: 430, cy: 985, z: 1.16, fy: 1500}]} />
      </AbsoluteFill>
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
