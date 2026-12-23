import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';

export const GlobalPaperFilters: React.FC = () => (
  <svg width="0" height="0" className="fixed pointer-events-none" aria-hidden="true">
    <defs>
      <filter id="pencil-wobble" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="7" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.5" xChannelSelector="R" yChannelSelector="G" />
      </filter>

      <filter id="paper-grain-filter">
        <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>

      <radialGradient id="wc-rose" cx="45%" cy="35%" r="65%">
        <stop offset="0%" stopColor="#EBBBC3" />
        <stop offset="70%" stopColor="#D98E9B" />
        <stop offset="100%" stopColor="#BD6E7D" />
      </radialGradient>

      <radialGradient id="wc-sage" cx="40%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#AFC1A9" />
        <stop offset="100%" stopColor="#6E8668" />
      </radialGradient>

      <radialGradient id="wc-honey" cx="42%" cy="35%" r="68%">
        <stop offset="0%" stopColor="#F3CE7D" />
        <stop offset="100%" stopColor="#D49A2E" />
      </radialGradient>

      <radialGradient id="wc-terracotta" cx="38%" cy="32%" r="70%">
        <stop offset="0%" stopColor="#D8896B" />
        <stop offset="100%" stopColor="#B05538" />
      </radialGradient>

      <radialGradient id="wc-cream" cx="50%" cy="40%" r="65%">
        <stop offset="0%" stopColor="#FFFBF2" />
        <stop offset="100%" stopColor="#EADBC3" />
      </radialGradient>
    </defs>
  </svg>
);

export type FlowerType = 'rose' | 'daisy' | 'lavender' | 'cosmos' | 'buttercup';

interface PressedFlowerProps {
  type: FlowerType;
  size?: number;
  className?: string;
  bloomed?: boolean;
}

export const PressedFlowerBloom: React.FC<PressedFlowerProps> = ({
  type,
  size = 44,
  className = '',
  bloomed = true,
}) => {
  const petalStyle = (angle: number, delayMs: number): React.CSSProperties => ({
    transformOrigin: '50px 50px',
    transform: bloomed ? `rotate(${angle}deg) scale(1)` : `rotate(${angle - 18}deg) scale(0.08)`,
    opacity: bloomed ? 1 : 0,
    transition: `transform 620ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms, opacity 420ms ease ${delayMs}ms`,
  });

  if (type === 'daisy') {
    const angles = [0, 36, 72, 108, 144, 180, 216, 252, 288, 324];
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" className={className} style={{ filter: 'url(#pencil-wobble)' }}>
        {angles.map((a, i) => (
          <path
            key={a}
            d="M50 48 C43 32, 42 16, 50 11 C58 16, 57 32, 50 48 Z"
            fill="url(#wc-cream)"
            stroke="#3A2A24"
            strokeWidth="1.2"
            strokeOpacity="0.58"
            style={petalStyle(a, i * 26)}
          />
        ))}
        <circle
          cx="50"
          cy="50"
          r={bloomed ? 11 : 3}
          fill="url(#wc-honey)"
          stroke="#3A2A24"
          strokeWidth="1.4"
          strokeOpacity="0.65"
          style={{ transition: 'r 450ms cubic-bezier(0.22, 1, 0.36, 1) 120ms' }}
        />
      </svg>
    );
  }

  if (type === 'rose') {
    const outer = [0, 72, 144, 216, 288];
    const inner = [36, 108, 180, 252, 324];
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" className={className} style={{ filter: 'url(#pencil-wobble)' }}>
        {outer.map((a, i) => (
          <path
            key={`o-${a}`}
            d="M50 50 C26 42, 24 14, 50 14 C76 14, 74 42, 50 50 Z"
            fill="url(#wc-rose)"
            stroke="#3A2A24"
            strokeWidth="1.2"
            strokeOpacity="0.55"
            style={petalStyle(a, i * 40)}
          />
        ))}
        {inner.map((a, i) => (
          <path
            key={`i-${a}`}
            d="M50 50 C34 45, 34 25, 50 25 C66 25, 66 45, 50 50 Z"
            fill="#E8ABB6"
            stroke="#3A2A24"
            strokeWidth="1.1"
            strokeOpacity="0.5"
            style={petalStyle(a, 140 + i * 35)}
          />
        ))}
        <circle cx="50" cy="50" r="6" fill="#C4694A" opacity={bloomed ? 0.9 : 0} style={{ transition: 'opacity 360ms ease 260ms' }} />
      </svg>
    );
  }

  if (type === 'cosmos') {
    const angles = [0, 45, 90, 135, 180, 225, 270, 315];
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" className={className} style={{ filter: 'url(#pencil-wobble)' }}>
        {angles.map((a, i) => (
          <path
            key={a}
            d="M50 50 C37 37, 36 16, 44 12 L50 17 L56 12 C64 16, 63 37, 50 50 Z"
            fill={i % 2 === 0 ? 'url(#wc-terracotta)' : 'url(#wc-rose)'}
            stroke="#3A2A24"
            strokeWidth="1.2"
            strokeOpacity="0.55"
            style={petalStyle(a, i * 32)}
          />
        ))}
        <circle cx="50" cy="50" r="9" fill="url(#wc-honey)" stroke="#3A2A24" strokeWidth="1.3" strokeOpacity="0.6" />
      </svg>
    );
  }

  if (type === 'lavender') {
    const buds = [
      { y: 72, x: -7, r: -28 },
      { y: 72, x: 7, r: 28 },
      { y: 58, x: -8, r: -26 },
      { y: 58, x: 8, r: 26 },
      { y: 44, x: -7, r: -24 },
      { y: 44, x: 7, r: 24 },
      { y: 31, x: -5, r: -20 },
      { y: 31, x: 5, r: 20 },
      { y: 18, x: 0, r: 0 },
    ];
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" className={className} style={{ filter: 'url(#pencil-wobble)' }}>
        <path
          d="M50 92 C49 68, 51 44, 50 18"
          fill="none"
          stroke="#5E7459"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {buds.map((b, i) => (
          <path
            key={i}
            d={`M${50 + b.x} ${b.y + 8} C${44 + b.x} ${b.y + 2}, ${45 + b.x} ${b.y - 6}, ${50 + b.x} ${b.y - 9} C${55 + b.x} ${b.y - 6}, ${56 + b.x} ${b.y + 2}, ${50 + b.x} ${b.y + 8} Z`}
            fill="#9B8BA8"
            stroke="#3A2A24"
            strokeWidth="1.05"
            strokeOpacity="0.52"
            style={{
              transformOrigin: `${50 + b.x}px ${b.y + 4}px`,
              transform: bloomed ? `rotate(${b.r}deg) scale(1)` : `rotate(${b.r}deg) scale(0.05)`,
              opacity: bloomed ? 0.94 : 0,
              transition: `transform 460ms cubic-bezier(0.22, 1, 0.36, 1) ${i * 35}ms, opacity 350ms ease ${i * 35}ms`,
            }}
          />
        ))}
      </svg>
    );
  }

  // buttercup
  const petals = [0, 72, 144, 216, 288];
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} style={{ filter: 'url(#pencil-wobble)' }}>
      {petals.map((a, i) => (
        <path
          key={a}
          d="M50 50 C31 44, 29 18, 50 15 C71 18, 69 44, 50 50 Z"
          fill="url(#wc-honey)"
          stroke="#3A2A24"
          strokeWidth="1.2"
          strokeOpacity="0.52"
          style={petalStyle(a, i * 42)}
        />
      ))}
      <circle cx="50" cy="50" r="8" fill="#C4694A" stroke="#3A2A24" strokeWidth="1.2" strokeOpacity="0.5" />
    </svg>
  );
};

interface PencilCircleWordProps {
  children: React.ReactNode;
  color?: string;
}

export const PencilCircleWord: React.FC<PencilCircleWordProps> = ({
  children,
  color = '#C4694A',
}) => {
  const pathRef = useRef<SVGPathElement | null>(null);

  useEffect(() => {
    const path = pathRef.current;
    if (!path) return;
    const len = path.getTotalLength();
    gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
    const tween = gsap.to(path, {
      strokeDashoffset: 0,
      duration: 1.05,
      delay: 0.25,
      ease: 'power2.out',
    });
    return () => {
      tween.kill();
    };
  }, [children]);

  return (
    <span className="relative inline-block font-hand font-semibold text-[1.18em] leading-[0.9] text-terracotta px-2.5 mx-0.5 align-baseline">
      <span className="relative z-10">{children}</span>
      <svg
        viewBox="0 0 180 76"
        preserveAspectRatio="none"
        className="pointer-events-none absolute -inset-x-2 -inset-y-1.5 w-[calc(100%+16px)] h-[calc(100%+12px)] z-0 overflow-visible"
        aria-hidden="true"
      >
        <path
          ref={pathRef}
          d="M14 40 C10 14, 58 6, 108 8 C156 10, 174 28, 168 48 C162 66, 110 72, 64 68 C24 64, 6 48, 22 25 C34 10, 82 10, 134 14"
          fill="none"
          stroke={color}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeOpacity="0.82"
        />
      </svg>
    </span>
  );
};

interface WashiTapeStripProps {
  color?: 'sage' | 'rose' | 'honey' | 'terracotta' | 'parchment';
  rotate?: number;
  className?: string;
}

const TAPE_COLORS = {
  sage: 'rgba(143, 166, 138, 0.72)',
  rose: 'rgba(217, 142, 155, 0.68)',
  honey: 'rgba(227, 176, 75, 0.62)',
  terracotta: 'rgba(196, 105, 74, 0.6)',
  parchment: 'rgba(224, 206, 178, 0.82)',
};

export const WashiTapeStrip: React.FC<WashiTapeStripProps> = ({
  color = 'rose',
  rotate = -4,
  className = '',
}) => (
  <div
    className={`washi-tape ${className}`}
    style={{
      backgroundColor: TAPE_COLORS[color],
      transform: `rotate(${rotate}deg)`,
    }}
    aria-hidden="true"
  />
);

export type StickerName = 'heart' | 'star' | 'chai' | 'camera' | 'key' | 'plane' | 'butterfly' | 'sunflower';

export const StickerIcon: React.FC<{ name: StickerName; size?: number; className?: string }> = ({
  name,
  size = 28,
  className = '',
}) => {
  const wrap = (content: React.ReactNode) => (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className={className}
      fill="none"
      stroke="#3A2A24"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {content}
    </svg>
  );

  switch (name) {
    case 'heart':
      return wrap(
        <path
          d="M24 39 C12 31, 7 23, 8 15 C9 9, 17 7, 24 14 C31 7, 39 9, 40 15 C41 23, 36 31, 24 39 Z"
          fill="#D98E9B"
        />
      );
    case 'star':
      return wrap(
        <path
          d="M24 6 L28.8 18 L42 19 L31.8 27.2 L35 40 L24 33 L13 40 L16.2 27.2 L6 19 L19.2 18 Z"
          fill="#E3B04B"
        />
      );
    case 'chai':
      return wrap(
        <>
          <path d="M12 20 h20 v10 c0 6-4.5 10-10 10 s-10-4-10-10 Z" fill="#C4694A" />
          <path d="M32 23 h4 c3 0 4 2 4 4 s-1 4-4 4 h-4" />
          <path d="M18 15 c-1-3 2-4 1-7 M25 14 c-1-3 2-4 1-6" strokeOpacity="0.65" />
          <path d="M10 40 h24" />
        </>
      );
    case 'camera':
      return wrap(
        <>
          <rect x="7" y="15" width="34" height="23" rx="5" fill="#EBDDC6" />
          <path d="M16 15 l3-5 h10 l3 5" fill="#EBDDC6" />
          <circle cx="24" cy="26.5" r="7" fill="#8FA68A" />
          <circle cx="24" cy="26.5" r="3" fill="#FBF6ED" />
          <circle cx="35" cy="20" r="1.4" fill="#3A2A24" />
        </>
      );
    case 'key':
      return wrap(
        <>
          <circle cx="16" cy="24" r="8" fill="#E3B04B" />
          <circle cx="16" cy="24" r="3" fill="#FBF6ED" />
          <path d="M24 24 h17 M34 24 v6 M39 24 v5" />
        </>
      );
    case 'plane':
      return wrap(
        <>
          <path d="M6 23 L42 9 L31 39 L22 28 Z" fill="#FBF6ED" />
          <path d="M42 9 L22 28 L22 36 L27 31" />
        </>
      );
    case 'butterfly':
      return wrap(
        <>
          <path d="M24 24 C17 10, 6 12, 8 22 C9 29, 17 28, 24 24 Z" fill="#D98E9B" />
          <path d="M24 24 C31 10, 42 12, 40 22 C39 29, 31 28, 24 24 Z" fill="#D98E9B" />
          <path d="M24 24 C16 28, 12 36, 17 39 C22 41, 24 34, 24 24 Z" fill="#E3B04B" />
          <path d="M24 24 C32 28, 36 36, 31 39 C26 41, 24 34, 24 24 Z" fill="#E3B04B" />
          <path d="M24 14 v24 M21 10 l3 4 l3-4" />
        </>
      );
    case 'sunflower':
      return wrap(
        <>
          <circle cx="24" cy="24" r="14" fill="#E3B04B" strokeDasharray="3 3" />
          <circle cx="24" cy="24" r="7" fill="#6D4B3A" />
        </>
      );
  }
};

export const CassetteIllustration: React.FC<{ label?: string; spinning?: boolean }> = ({
  label = 'our quiet mixtape',
  spinning = false,
}) => (
  <svg viewBox="0 0 280 176" className="w-full max-w-[280px] drop-shadow-md" aria-hidden="true">
    <rect x="8" y="10" width="264" height="156" rx="16" fill="#EBDDC6" stroke="#3A2A24" strokeWidth="2.2" />
    <rect x="22" y="24" width="236" height="92" rx="8" fill="#FBF6ED" stroke="#3A2A24" strokeWidth="1.6" />
    <rect x="22" y="24" width="236" height="24" rx="8" fill="#D98E9B" fillOpacity="0.55" />
    <text x="140" y="40" textAnchor="middle" fontFamily="Caveat, cursive" fontSize="16" fill="#3A2A24">
      {label}
    </text>
    <rect x="52" y="60" width="176" height="44" rx="22" fill="#E7D8C0" stroke="#3A2A24" strokeWidth="1.6" />
    <g
      style={{
        transformOrigin: '92px 82px',
        animation: spinning ? 'spin 3.8s linear infinite' : 'none',
      }}
    >
      <circle cx="92" cy="82" r="16" fill="#FDF8EF" stroke="#3A2A24" strokeWidth="2" />
      <circle cx="92" cy="82" r="5" fill="#3A2A24" />
      <path d="M92 66 v8 M92 90 v8 M76 82 h8 M100 82 h8" stroke="#3A2A24" strokeWidth="1.6" />
    </g>
    <g
      style={{
        transformOrigin: '188px 82px',
        animation: spinning ? 'spin 3.8s linear infinite' : 'none',
      }}
    >
      <circle cx="188" cy="82" r="16" fill="#FDF8EF" stroke="#3A2A24" strokeWidth="2" />
      <circle cx="188" cy="82" r="5" fill="#3A2A24" />
      <path d="M188 66 v8 M188 90 v8 M172 82 h8 M196 82 h8" stroke="#3A2A24" strokeWidth="1.6" />
    </g>
    <path d="M110 82 h60" stroke="#3A2A24" strokeWidth="4" strokeOpacity="0.7" />
    <path d="M58 166 L72 134 H208 L222 166 Z" fill="#D9C8AE" stroke="#3A2A24" strokeWidth="1.8" />
    <circle cx="94" cy="150" r="5" fill="#3A2A24" fillOpacity="0.7" />
    <circle cx="186" cy="150" r="5" fill="#3A2A24" fillOpacity="0.7" />
    <circle cx="140" cy="152" r="4" fill="#3A2A24" fillOpacity="0.7" />
  </svg>
);

export const FlowerBorderStrip: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 600 44"
    className={`w-full h-9 opacity-80 ${className}`}
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
  >
    <path
      d="M0 24 Q75 10, 150 24 T300 24 T450 24 T600 24"
      fill="none"
      stroke="#8FA68A"
      strokeWidth="2"
      strokeLinecap="round"
    />
    {[60, 150, 240, 330, 420, 510].map((x, idx) => (
      <g key={x} transform={`translate(${x} ${idx % 2 === 0 ? 19 : 25})`}>
        <ellipse cx="-12" cy="4" rx="7" ry="3.2" transform="rotate(-18 -12 4)" fill="#8FA68A" />
        <ellipse cx="12" cy="4" rx="7" ry="3.2" transform="rotate(18 12 4)" fill="#8FA68A" />
        <circle r="5.5" fill={idx % 3 === 0 ? '#D98E9B' : idx % 3 === 1 ? '#E3B04B' : '#C4694A'} />
        <circle r="2" fill="#FBF6ED" />
      </g>
    ))}
  </svg>
);
