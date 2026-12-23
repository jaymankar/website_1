import React from 'react';
import { motion } from 'framer-motion';

interface BirthdayPartyBackdropProps {
  /** 'candles' = cozy warm glow, 'cutting' = brighter golden anticipation, 'celebrating' = radiant festive warmth */
  mood: 'candles' | 'cutting' | 'celebrating';
  prefersReducedMotion: boolean;
}

const BALLOONS_LEFT = [
  { x: '3%', y: '16%', size: 68, color: '#F3C6CF', shade: '#DDA0AC', delay: 0, dur: 6.2 },
  { x: '11%', y: '27%', size: 54, color: '#FDE7CF', shade: '#E8C39E', delay: 0.45, dur: 5.4 },
  { x: '6%', y: '42%', size: 46, color: '#FFF6E8', shade: '#E6D6BE', delay: 0.9, dur: 6.8 },
];

const BALLOONS_RIGHT = [
  { x: '89%', y: '14%', size: 66, color: '#FBE0CC', shade: '#E6B999', delay: 0.25, dur: 5.9 },
  { x: '82%', y: '29%', size: 52, color: '#EED0D8', shade: '#D6A8B4', delay: 0.7, dur: 6.5 },
  { x: '91%', y: '43%', size: 48, color: '#DCE5D1', shade: '#B5C5A5', delay: 1.1, dur: 5.6 },
];

const BUNTING_COLORS = ['#E8B4BE', '#FBE7CF', '#C9D7BF', '#F7D78E', '#F3D2DA', '#FFF6EA'];

const BalloonClusterItem: React.FC<{
  x: string;
  y: string;
  size: number;
  color: string;
  shade: string;
  delay: number;
  dur: number;
  reducedMotion: boolean;
}> = ({ x, y, size, color, shade, delay, dur, reducedMotion }) => {
  const id = `balloon-${color.replace('#', '')}-${size}`;
  return (
    <motion.div
      animate={reducedMotion ? undefined : { y: [0, -10, 0], rotate: [-2.2, 2.2, -2.2] }}
      transition={{ repeat: Infinity, duration: dur, delay, ease: 'easeInOut' }}
      className="pointer-events-none absolute hidden sm:block"
      style={{ left: x, top: y, width: size, transformOrigin: '50% 100%' }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 80 155" className="w-full h-auto overflow-visible drop-shadow-[0_10px_18px_rgba(94,65,52,0.14)]">
        <defs>
          <radialGradient id={id} cx="34%" cy="28%" r="68%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
            <stop offset="28%" stopColor={color} />
            <stop offset="100%" stopColor={shade} />
          </radialGradient>
        </defs>
        {/* Curled twine string */}
        <path
          d="M40 88 C32 104 49 118 39 135 C34 143 38 150 42 155"
          fill="none"
          stroke="#9B8070"
          strokeWidth="1.2"
          strokeOpacity="0.52"
          strokeLinecap="round"
        />
        {/* Knot */}
        <path d="M36 85 L44 85 L42 90 L38 90 Z" fill={shade} />
        {/* Balloon body */}
        <path
          d="M40 6 C61 6 74 24 74 46 C74 68 56 84 40 86 C24 84 6 68 6 46 C6 24 19 6 40 6 Z"
          fill={`url(#${id})`}
        />
        {/* Glossy reflection arc */}
        <ellipse
          cx="26"
          cy="30"
          rx="6.5"
          ry="13"
          transform="rotate(20 26 30)"
          fill="#FFFFFF"
          opacity="0.48"
        />
        <circle cx="22" cy="46" r="2.2" fill="#FFFFFF" opacity="0.42" />
      </svg>
    </motion.div>
  );
};

export const BirthdayPartyBackdrop: React.FC<BirthdayPartyBackdropProps> = ({
  mood,
  prefersReducedMotion,
}) => {
  const isBright = mood === 'celebrating' || mood === 'cutting';

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden transition-colors duration-1000"
      aria-hidden="true"
    >
      {/* Rich warm pastel wall gradient */}
      <div
        className="absolute inset-0 transition-opacity duration-1000"
        style={{
          background:
            mood === 'celebrating'
              ? 'radial-gradient(ellipse 85% 65% at 50% 24%, #FFF6E0 0%, #FCE7DF 44%, #F4DCD9 78%, #EED0C8 100%)'
              : mood === 'cutting'
              ? 'radial-gradient(ellipse 80% 62% at 50% 28%, #FFF7E8 0%, #FAE8E2 48%, #F2DCD5 84%, #EBD0C7 100%)'
              : 'radial-gradient(ellipse 74% 58% at 50% 34%, #FFF1D6 0%, #F8E0DC 46%, #EAD2CC 82%, #DEC3BC 100%)',
        }}
      />

      {/* Soft dreamy light bokeh circles */}
      <div
        className="absolute -top-16 left-[18%] w-[340px] h-[340px] rounded-full blur-[68px] transition-opacity duration-1000"
        style={{ backgroundColor: '#FBE096', opacity: isBright ? 0.45 : 0.34 }}
      />
      <div
        className="absolute top-[12%] right-[12%] w-[300px] h-[300px] rounded-full blur-[72px]"
        style={{ backgroundColor: '#F5BAC6', opacity: isBright ? 0.42 : 0.3 }}
      />
      <div
        className="absolute bottom-[16%] left-[8%] w-[320px] h-[280px] rounded-full blur-[78px]"
        style={{ backgroundColor: '#F8D4BA', opacity: 0.38 }}
      />

      {/* Subtle top ribbon bunting + dual warm fairy-light garlands */}
      <svg
        viewBox="0 0 1440 210"
        preserveAspectRatio="xMidYMin slice"
        className="absolute top-0 inset-x-0 w-full h-[160px] sm:h-[210px] opacity-95"
      >
        <defs>
          <radialGradient id="fairy-bulb-glow">
            <stop offset="0%" stopColor="#FFF5CC" stopOpacity="0.95" />
            <stop offset="45%" stopColor="#F5CA69" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#F5CA69" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Draped ribbon bunting */}
        <path
          d="M-20 26 Q360 128 720 62 Q1080 128 1460 26"
          fill="none"
          stroke="#A88976"
          strokeWidth="1.6"
          strokeOpacity="0.45"
        />
        {Array.from({ length: 16 }).map((_, idx) => {
          const t = (idx + 0.5) / 16;
          const x = t * 1440;
          // Approximate sag along double arch
          const segT = t < 0.5 ? t * 2 : (t - 0.5) * 2;
          const y = 32 + Math.sin(segT * Math.PI) * 58 + (t < 0.5 ? segT * 26 : (1 - segT) * 26);
          const color = BUNTING_COLORS[idx % BUNTING_COLORS.length];
          return (
            <path
              key={`flag-${idx}`}
              d={`M${x - 24} ${y - 4} L${x + 24} ${y - 4} L${x} ${y + 42} Z`}
              fill={color}
              stroke="#6E5245"
              strokeOpacity="0.16"
              strokeWidth="1"
            />
          );
        })}

        {/* Delicate cascading silk ribbons on far corners */}
        <path
          d="M90 0 C74 58 112 96 86 154"
          fill="none"
          stroke="#E5B2BC"
          strokeWidth="6"
          strokeLinecap="round"
          opacity="0.42"
        />
        <path
          d="M1350 0 C1368 62 1330 100 1356 164"
          fill="none"
          stroke="#F5CEA9"
          strokeWidth="6"
          strokeLinecap="round"
          opacity="0.45"
        />

        {/* Main warm fairy-light wire */}
        <path
          d="M-10 42 Q260 156 720 82 Q1180 156 1450 42"
          fill="none"
          stroke="#7A5F4D"
          strokeWidth="1.5"
          strokeOpacity="0.38"
        />
        {Array.from({ length: 19 }).map((_, idx) => {
          const t = (idx + 0.35) / 19;
          const x = t * 1440;
          const u = t < 0.5 ? t * 2 : (t - 0.5) * 2;
          const y = 44 + Math.sin(u * Math.PI) * 66 + (t < 0.5 ? u * 34 : (1 - u) * 34);
          return (
            <g key={`bulb-${idx}`}>
              <circle
                cx={x}
                cy={y + 8}
                r={isBright ? 24 : 20}
                fill="url(#fairy-bulb-glow)"
                className={prefersReducedMotion ? undefined : 'party-bulb-glow'}
                style={{ animationDelay: `${idx * -0.35}s` }}
              />
              <rect x={x - 2.5} y={y} width="5" height="5" rx="1" fill="#A08069" opacity="0.65" />
              <circle cx={x} cy={y + 8} r="4.6" fill="#FFF8DC" stroke="#D8A94F" strokeWidth="1" />
            </g>
          );
        })}
      </svg>

      {/* Left & Right Pastel Balloon Clusters */}
      {BALLOONS_LEFT.map((b, i) => (
        <BalloonClusterItem key={`bl-${i}`} {...b} reducedMotion={prefersReducedMotion} />
      ))}
      {BALLOONS_RIGHT.map((b, i) => (
        <BalloonClusterItem key={`br-${i}`} {...b} reducedMotion={prefersReducedMotion} />
      ))}

      {/* Draped cream celebration tabletop + delicate scalloped lace hem */}
      <div
        className="absolute inset-x-0 bottom-0 h-[31%] sm:h-[34%]"
        style={{
          background:
            'linear-gradient(180deg, #FFF9F0 0%, #F7EBDA 42%, #EEDDC6 100%)',
          boxShadow: 'inset 0 2px 16px rgba(108,74,56,0.08)',
        }}
      >
        {/* Soft tablecloth fold crease highlights */}
        <div
          className="absolute inset-0 opacity-40"
          style={{
            background:
              'radial-gradient(ellipse 52% 28% at 50% 0%, rgba(255,255,255,0.95) 0%, transparent 72%)',
          }}
        />
        {/* Scalloped lace tablecloth rim */}
        <svg
          viewBox="0 0 1200 24"
          preserveAspectRatio="none"
          className="absolute -top-3 inset-x-0 w-full h-5"
        >
          <path
            d={`M0 24 L0 12 ${Array.from({ length: 24 })
              .map((_, i) => `Q${i * 50 + 25} -2 ${(i + 1) * 50} 12`)
              .join(' ')} L1200 24 Z`}
            fill="#FFF9F0"
            stroke="#CBB49B"
            strokeOpacity="0.32"
            strokeWidth="1"
          />
        </svg>
      </div>

      {/* Tiny drifting golden sparkles */}
      {!prefersReducedMotion && (
        <div className="absolute inset-0">
          {[
            { left: '16%', top: '38%', s: 6, d: '0s' },
            { left: '28%', top: '24%', s: 4, d: '-1.4s' },
            { left: '42%', top: '18%', s: 5, d: '-2.6s' },
            { left: '60%', top: '22%', s: 5, d: '-0.8s' },
            { left: '74%', top: '34%', s: 6, d: '-2.1s' },
            { left: '84%', top: '48%', s: 4, d: '-3.3s' },
            { left: '22%', top: '58%', s: 4, d: '-1.9s' },
            { left: '70%', top: '56%', s: 5, d: '-0.4s' },
          ].map((sp, i) => (
            <span
              key={i}
              className="party-sparkle absolute rounded-full bg-[#F5C967]"
              style={{
                left: sp.left,
                top: sp.top,
                width: sp.s,
                height: sp.s,
                animationDelay: sp.d,
                boxShadow: '0 0 10px 2px rgba(245, 201, 103, 0.55)',
              }}
            />
          ))}
        </div>
      )}

      {/* Soft warm cinematic vignette that softens when candles go out */}
      <div
        className="absolute inset-0 transition-opacity duration-1000"
        style={{
          background:
            'radial-gradient(ellipse at 50% 44%, transparent 46%, rgba(88,54,42,0.16) 90%, rgba(72,42,32,0.28) 100%)',
          opacity: isBright ? 0.52 : 0.9,
        }}
      />
    </div>
  );
};
