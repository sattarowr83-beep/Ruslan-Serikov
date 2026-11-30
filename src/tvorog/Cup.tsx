import React from 'react';

/**
 * Чашка кофе на блюдце — реквизит отдельным слоем (вид сверху под ~35°, как на фото десертов).
 * Свет слева: блики слева, тень уходит вправо-вниз. Размер задаётся шириной блюдца в px.
 */
export const Cup: React.FC<{
  uid: string;
  w: number;
  variant: 'white' | 'sage';
  steam?: number; // фаза пара, 0..1 по кругу
}> = ({uid, w, variant, steam = 0}) => {
  const ceramic =
    variant === 'white'
      ? {hi: '#FFFFFF', mid: '#F1ECE4', lo: '#CFC6B9', rim: '#FFFFFF', edge: '#B9AE9F'}
      : {hi: '#C9D6BB', mid: '#9DB088', lo: '#6E845C', rim: '#DCE6D0', edge: '#5B6F4B'};
  const coffee =
    variant === 'white'
      ? {a: '#C68A52', b: '#8A532A', c: '#5C3219'}
      : {a: '#B47A45', b: '#7A4523', c: '#4A2612'};
  const id = (s: string) => `${uid}-${s}`;
  const s1 = Math.sin(steam * Math.PI * 2);
  return (
    <svg viewBox="0 0 600 470" width={w} height={(w * 470) / 600} style={{overflow: 'visible'}}>
      <defs>
        <radialGradient id={id('sau')} cx="35%" cy="35%" r="75%">
          <stop offset="0" stopColor={ceramic.hi} />
          <stop offset="0.6" stopColor={ceramic.mid} />
          <stop offset="1" stopColor={ceramic.lo} />
        </radialGradient>
        <linearGradient id={id('body')} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor={ceramic.hi} />
          <stop offset="0.35" stopColor={ceramic.mid} />
          <stop offset="0.85" stopColor={ceramic.lo} />
          <stop offset="1" stopColor={ceramic.edge} />
        </linearGradient>
        <radialGradient id={id('cof')} cx="42%" cy="40%" r="70%">
          <stop offset="0" stopColor={coffee.a} />
          <stop offset="0.55" stopColor={coffee.b} />
          <stop offset="1" stopColor={coffee.c} />
        </radialGradient>
        <filter id={id('blur')} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="16" />
        </filter>
        <filter id={id('soft')} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
        <filter id={id('steam')} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="10" />
        </filter>
      </defs>
      {/* тень на столе */}
      <ellipse cx="335" cy="352" rx="285" ry="108" fill="rgba(70,45,25,0.30)" filter={`url(#${id('blur')})`} />
      {/* блюдце */}
      <ellipse cx="300" cy="330" rx="290" ry="118" fill={ceramic.edge} />
      <ellipse cx="300" cy="322" rx="290" ry="116" fill={`url(#${id('sau')})`} />
      <ellipse cx="300" cy="322" rx="200" ry="78" fill="none" stroke={ceramic.lo} strokeOpacity="0.45" strokeWidth="5" />
      <ellipse cx="300" cy="322" rx="282" ry="111" fill="none" stroke={ceramic.rim} strokeOpacity="0.8" strokeWidth="3" />
      {/* тень чашки на блюдце */}
      <ellipse cx="328" cy="318" rx="150" ry="58" fill="rgba(60,40,25,0.28)" filter={`url(#${id('blur')})`} />
      {/* ручка */}
      <path
        d="M 452 170 C 540 150 560 250 470 282 L 462 258 C 520 236 512 182 452 196 Z"
        fill={`url(#${id('body')})`}
        stroke={ceramic.edge}
        strokeOpacity="0.5"
        strokeWidth="2"
      />
      {/* корпус */}
      <path
        d="M 140 150 L 162 268 C 175 318 425 318 438 268 L 460 150 Z"
        fill={`url(#${id('body')})`}
      />
      <path d="M 140 150 L 162 268 C 175 318 425 318 438 268 L 460 150" fill="none" stroke={ceramic.edge} strokeOpacity="0.35" strokeWidth="2" />
      {/* блик слева */}
      <path d="M 170 168 L 186 262 C 190 276 200 284 210 288 L 196 168 Z" fill="#fff" opacity="0.55" filter={`url(#${id('soft')})`} />
      {/* верхний край и кофе */}
      <ellipse cx="300" cy="150" rx="160" ry="62" fill={ceramic.rim} />
      <ellipse cx="300" cy="150" rx="160" ry="62" fill="none" stroke={ceramic.edge} strokeOpacity="0.45" strokeWidth="2" />
      <ellipse cx="300" cy="154" rx="146" ry="54" fill={`url(#${id('cof')})`} />
      {variant === 'white' ? (
        // латте-арт «сердце»
        <g filter={`url(#${id('soft')})`} opacity="0.92">
          <ellipse cx="300" cy="156" rx="118" ry="42" fill="none" stroke="#E9D3B6" strokeOpacity="0.55" strokeWidth="10" />
          <path
            d="M 300 196 C 248 170 228 142 252 126 C 270 114 292 122 300 138 C 308 122 330 114 348 126 C 372 142 352 170 300 196 Z"
            fill="#F7EBDD"
          />
          <path d="M 300 196 L 300 150" stroke={coffee.b} strokeWidth="3" opacity="0.6" />
        </g>
      ) : (
        // капучино: пенка с розеттой
        <g filter={`url(#${id('soft')})`} opacity="0.92">
          <ellipse cx="300" cy="156" rx="132" ry="47" fill="#EAD6BC" opacity="0.55" />
          {[0, 1, 2, 3, 4].map((i) => (
            <path
              key={i}
              d={`M ${245 + i * 6} ${132 + i * 9} Q 300 ${118 + i * 11} ${355 - i * 6} ${132 + i * 9}`}
              fill="none"
              stroke="#F8EEE2"
              strokeWidth={9 - i}
              strokeLinecap="round"
            />
          ))}
          <path d="M 300 120 L 300 192" stroke="#F8EEE2" strokeWidth="4" strokeLinecap="round" />
        </g>
      )}
      {/* блик на кромке */}
      <path d="M 175 128 C 205 104 250 92 290 90" fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="4" strokeLinecap="round" />
      {/* лёгкий пар */}
      <g opacity={0.22} filter={`url(#${id('steam')})`}>
        <path
          d={`M ${285 + s1 * 8} 120 C ${250 + s1 * 14} 60 ${330 - s1 * 10} 20 ${290 + s1 * 12} -40`}
          stroke="#fff"
          strokeWidth="26"
          fill="none"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
};
