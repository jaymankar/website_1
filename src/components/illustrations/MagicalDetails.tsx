import React from 'react';
import { motion } from 'framer-motion';
import { PressedFlowerBloom, type FlowerType } from './HandDrawnSVGs';

interface SectionBloomCornerProps {
  flower?: FlowerType;
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  size?: number;
  className?: string;
}

const POSITION_MAP: Record<NonNullable<SectionBloomCornerProps['position']>, string> = {
  'top-left': '-top-4 -left-4 -rotate-12',
  'top-right': '-top-4 -right-4 rotate-12',
  'bottom-left': '-bottom-4 -left-4 rotate-[16deg]',
  'bottom-right': '-bottom-4 -right-4 -rotate-[14deg]',
};

/**
 * Pressed botanical sprig tucked delicately onto a stationery card corner.
 */
export const SectionBloomCorner: React.FC<SectionBloomCornerProps> = ({
  flower = 'rose',
  position = 'bottom-right',
  size = 48,
  className = '',
}) => (
  <div
    className={`pointer-events-none absolute z-10 opacity-80 select-none ${POSITION_MAP[position]} ${className}`}
    aria-hidden="true"
  >
    <PressedFlowerBloom type={flower} size={size} bloomed />
  </div>
);

interface FloatingPetalAccentProps {
  reducedMotion?: boolean;
  count?: number;
  className?: string;
}

const PETAL_POSITIONS = [
  { left: '8%', top: '18%', delay: 0, dur: 6.2, color: '#D98E9B', size: 11 },
  { left: '88%', top: '22%', delay: 1.1, dur: 5.8, color: '#E3B04B', size: 9 },
  { left: '16%', top: '76%', delay: 2.0, dur: 6.8, color: '#8FA68A', size: 10 },
  { left: '84%', top: '72%', delay: 0.6, dur: 6.0, color: '#D98E9B', size: 10 },
  { left: '52%', top: '12%', delay: 1.7, dur: 7.2, color: '#E8C5B0', size: 8 },
];

/**
 * Lightweight atmospheric floating botanical petals honoring reduced-motion preferences.
 */
export const FloatingPetalAccent: React.FC<FloatingPetalAccentProps> = ({
  reducedMotion = false,
  count = 4,
  className = '',
}) => {
  const petals = PETAL_POSITIONS.slice(0, Math.max(1, Math.min(5, count)));
  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none ${className}`}
      aria-hidden="true"
    >
      {petals.map((p, idx) => (
        <motion.svg
          key={idx}
          viewBox="0 0 20 20"
          width={p.size}
          height={p.size}
          style={{ position: 'absolute', left: p.left, top: p.top }}
          animate={
            reducedMotion
              ? { opacity: 0.45 }
              : {
                  y: [0, -10, 4, 0],
                  x: [0, idx % 2 === 0 ? 7 : -7, 0],
                  rotate: [0, idx % 2 === 0 ? 18 : -18, 0],
                  opacity: [0.35, 0.72, 0.35],
                }
          }
          transition={
            reducedMotion
              ? { duration: 0.2 }
              : {
                  duration: p.dur,
                  delay: p.delay,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }
          }
        >
          <path
            d="M10 2 C15 5 17 12 10 18 C3 12 5 5 10 2 Z"
            fill={p.color}
            fillOpacity={0.78}
          />
        </motion.svg>
      ))}
    </div>
  );
};

interface SparkleBurstProps {
  active: boolean;
  reducedMotion?: boolean;
  className?: string;
}

const SPARKS = [
  { x: -34, y: -26, color: '#E3B04B', size: 14, delay: 0 },
  { x: 36, y: -22, color: '#D98E9B', size: 13, delay: 0.05 },
  { x: -24, y: 24, color: '#8FA68A', size: 11, delay: 0.08 },
  { x: 30, y: 26, color: '#C4694A', size: 12, delay: 0.04 },
  { x: 0, y: -38, color: '#E3B04B', size: 12, delay: 0.1 },
];

/**
 * Tiny 4-point storybook sparkle shower triggered on gentle completions.
 */
export const SparkleBurst: React.FC<SparkleBurstProps> = ({
  active,
  reducedMotion = false,
  className = '',
}) => {
  if (!active || reducedMotion) return null;
  return (
    <div
      className={`pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible z-30 ${className}`}
      aria-hidden="true"
    >
      {SPARKS.map((s, idx) => (
        <motion.svg
          key={idx}
          viewBox="0 0 24 24"
          width={s.size}
          height={s.size}
          initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
          animate={{
            opacity: [0, 1, 0],
            scale: [0.3, 1.15, 0.5],
            x: [0, s.x * 0.7, s.x],
            y: [0, s.y * 0.7, s.y],
          }}
          transition={{ duration: 0.78, delay: s.delay, ease: [0.22, 1, 0.36, 1] }}
          style={{ position: 'absolute' }}
        >
          <path
            d="M12 1 L14.6 9.4 L23 12 L14.6 14.6 L12 23 L9.4 14.6 L1 12 L9.4 9.4 Z"
            fill={s.color}
          />
        </motion.svg>
      ))}
    </div>
  );
};
