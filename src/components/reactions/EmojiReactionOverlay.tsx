import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  EMOJI_REACTION_LIST,
  type EmojiAnimationStyle,
  type EmojiReactionIntensity,
  type EmojiReactionPayload,
} from '../../types/live';
import {
  subscribeEmojiReaction,
  type EmojiReactionScope,
} from '../../utils/emojiReactionEvents';
import { useDiary } from '../../context/DiaryContext';

interface ReactionParticle {
  id: string;
  glyph: string;
  isPetal?: boolean;
  isSparkDot?: boolean;
  color?: string;
  xStart: number; // percent 0..100
  yStart: number; // percent 0..100
  xDrift: number; // vw/percent delta
  yTravel: number; // percent/px delta
  scale: number;
  rotateStart: number;
  rotateEnd: number;
  delay: number;
  duration: number;
}

interface ActiveBatch {
  id: string;
  reaction: EmojiReactionPayload;
  style: EmojiAnimationStyle;
  particles: ReactionParticle[];
  expiresAt: number;
}

const STYLE_MAP = new Map(EMOJI_REACTION_LIST.map((item) => [item.emoji, item.style]));

const PETAL_COLORS = ['#E898A8', '#D96D84', '#F4C2CC', '#C95A72', '#F7D8DF'];
const SPARK_COLORS = ['#F5C967', '#FFF2B8', '#E9A2B0', '#F7C9A2'];
const CONFETTI_COLORS = ['#D98E9B', '#E3B04B', '#8FA68A', '#C4694A', '#F7EFE2', '#F3B4C2'];

const MAX_CONCURRENT_BATCHES = 5;

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function getParticleCount(
  mode: EmojiReactionPayload['mode'],
  intensity: EmojiReactionIntensity
): number {
  if (mode === 'storm') {
    if (intensity === 'subtle') return 10;
    if (intensity === 'crazy') return 26;
    return 17;
  }
  if (mode === 'message') {
    if (intensity === 'subtle') return 4;
    if (intensity === 'crazy') return 14;
    return 8;
  }
  // quick mode
  if (intensity === 'subtle') return 4;
  if (intensity === 'crazy') return 16;
  return 8;
}

function buildParticles(
  reaction: EmojiReactionPayload,
  style: EmojiAnimationStyle
): ReactionParticle[] {
  const count = getParticleCount(reaction.mode, reaction.intensity);
  const scaleMult =
    reaction.intensity === 'crazy' ? 1.2 : reaction.intensity === 'subtle' ? 0.88 : 1;

  const list: ReactionParticle[] = [];
  for (let i = 0; i < count; i += 1) {
    const id = `${reaction.id}-p-${i}`;
    const baseDelay = reaction.mode === 'storm' ? rand(0, 0.75) : rand(0, 0.35);

    if (style === 'petals') {
      const isPetal = i % 2 === 1;
      list.push({
        id,
        glyph: isPetal ? '' : reaction.emoji,
        isPetal,
        color: PETAL_COLORS[i % PETAL_COLORS.length],
        xStart: rand(6, 94),
        yStart: rand(-12, -2),
        xDrift: rand(-14, 14),
        yTravel: rand(96, 118),
        scale: (isPetal ? rand(0.85, 1.35) : rand(0.95, 1.35)) * scaleMult,
        rotateStart: rand(-40, 40),
        rotateEnd: rand(120, 320) * (Math.random() > 0.5 ? 1 : -1),
        delay: baseDelay,
        duration: rand(3.1, 4.4),
      });
    } else if (style === 'laugh') {
      const fromLeft = i % 2 === 0;
      list.push({
        id,
        glyph: reaction.emoji,
        xStart: fromLeft ? rand(-6, 10) : rand(90, 106),
        yStart: rand(22, 74),
        xDrift: fromLeft ? rand(65, 95) : rand(-95, -65),
        yTravel: rand(-18, 12),
        scale: rand(0.95, 1.35) * scaleMult,
        rotateStart: fromLeft ? -18 : 18,
        rotateEnd: fromLeft ? 22 : -22,
        delay: baseDelay,
        duration: rand(2.3, 3.2),
      });
    } else if (style === 'kiss') {
      const fromLeft = i % 2 === 0;
      const isMiniHeart = i % 3 === 2;
      list.push({
        id,
        glyph: isMiniHeart ? '💗' : reaction.emoji,
        xStart: fromLeft ? rand(8, 32) : rand(68, 92),
        yStart: rand(56, 82),
        xDrift: fromLeft ? rand(18, 38) : rand(-38, -18),
        yTravel: rand(-42, -62),
        scale: (isMiniHeart ? rand(0.65, 0.95) : rand(1.0, 1.35)) * scaleMult,
        rotateStart: fromLeft ? -14 : 14,
        rotateEnd: fromLeft ? 10 : -10,
        delay: baseDelay,
        duration: rand(2.2, 3.1),
      });
    } else if (style === 'sparkles' || style === 'sparkles_hearts') {
      const mixHeart = style === 'sparkles_hearts' && i % 2 === 0;
      const isSparkDot = i % 3 === 1;
      list.push({
        id,
        glyph: isSparkDot ? '' : mixHeart ? '💗' : reaction.emoji,
        isSparkDot,
        color: SPARK_COLORS[i % SPARK_COLORS.length],
        xStart: rand(10, 90),
        yStart: rand(18, 76),
        xDrift: rand(-8, 8),
        yTravel: rand(-18, -30),
        scale: (isSparkDot ? rand(0.8, 1.45) : rand(0.9, 1.35)) * scaleMult,
        rotateStart: rand(-20, 20),
        rotateEnd: rand(-30, 30),
        delay: baseDelay,
        duration: rand(2.0, 2.9),
      });
    } else if (style === 'teary') {
      list.push({
        id,
        glyph: i % 4 === 3 ? '💧' : reaction.emoji,
        xStart: rand(18, 82),
        yStart: rand(64, 86),
        xDrift: rand(-6, 6),
        yTravel: rand(-34, -52),
        scale: (i % 4 === 3 ? rand(0.7, 0.95) : rand(1.05, 1.42)) * scaleMult,
        rotateStart: rand(-10, 10),
        rotateEnd: rand(-8, 8),
        delay: baseDelay,
        duration: rand(2.8, 3.7),
      });
    } else if (style === 'fire') {
      list.push({
        id,
        glyph: i % 4 === 3 ? '✨' : reaction.emoji,
        xStart: rand(14, 86),
        yStart: rand(80, 96),
        xDrift: rand(-8, 8),
        yTravel: rand(-54, -80),
        scale: rand(0.95, 1.4) * scaleMult,
        rotateStart: rand(-12, 12),
        rotateEnd: rand(-12, 12),
        delay: baseDelay,
        duration: rand(1.9, 2.7),
      });
    } else if (style === 'confetti') {
      list.push({
        id,
        glyph: i % 3 === 0 ? '🎊' : reaction.emoji,
        xStart: rand(14, 86),
        yStart: rand(34, 72),
        xDrift: rand(-18, 18),
        yTravel: rand(-34, -52),
        scale: rand(0.95, 1.35) * scaleMult,
        rotateStart: rand(-25, 25),
        rotateEnd: rand(35, 95) * (Math.random() > 0.5 ? 1 : -1),
        delay: baseDelay,
        duration: rand(2.3, 3.1),
      });
    } else {
      // hearts & heart_eyes default graceful upward float
      list.push({
        id,
        glyph: reaction.emoji,
        xStart: rand(12, 88),
        yStart: rand(76, 94),
        xDrift: rand(-12, 12),
        yTravel: rand(-58, -82),
        scale: rand(0.9, 1.38) * scaleMult,
        rotateStart: rand(-16, 16),
        rotateEnd: rand(-14, 14),
        delay: baseDelay,
        duration: rand(2.6, 3.7),
      });
    }
  }
  return list;
}

interface EmojiReactionOverlayProps {
  /** 'live' receives real creator broadcasts; 'preview' is strictly isolated to LivePreviewModal */
  scope?: EmojiReactionScope;
  /** Use absolute positioning when mounted inside a preview frame or mini sandbox */
  contained?: boolean;
  /** Disable canvas-confetti (used inside tiny inline dashboard preview boxes) */
  disableConfetti?: boolean;
}

export const EmojiReactionOverlay: React.FC<EmojiReactionOverlayProps> = ({
  scope = 'live',
  contained = false,
  disableConfetti = false,
}) => {
  const { prefersReducedMotion } = useDiary();
  const [batches, setBatches] = useState<ActiveBatch[]>([]);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const timersRef = useRef<number[]>([]);

  const scheduleCleanup = useCallback((batchId: string, delayMs: number) => {
    const t = window.setTimeout(() => {
      setBatches((prev) => prev.filter((b) => b.id !== batchId));
      timersRef.current = timersRef.current.filter((id) => id !== t);
    }, delayMs);
    timersRef.current.push(t);
  }, []);

  useEffect(() => {
    const unsub = subscribeEmojiReaction((reaction) => {
      if (!reaction?.id) return;
      // Idempotency guard against duplicate broadcasts / reconnect races
      if (seenIdsRef.current.has(reaction.id)) return;
      seenIdsRef.current.add(reaction.id);
      if (seenIdsRef.current.size > 120) {
        const first = seenIdsRef.current.values().next().value;
        if (first) seenIdsRef.current.delete(first);
      }

      const style = STYLE_MAP.get(reaction.emoji) ?? 'hearts';
      const particles = prefersReducedMotion ? [] : buildParticles(reaction, style);
      const maxDurMs = prefersReducedMotion
        ? reaction.message
          ? 4200
          : 2200
        : Math.max(
            reaction.message ? 4600 : 2800,
            ...particles.map((p) => (p.delay + p.duration) * 1000 + 250)
          );

      // Fire lightweight canvas confetti for 🎉 or crazy-intensity storms
      if (
        !prefersReducedMotion &&
        !disableConfetti &&
        !contained &&
        (style === 'confetti' || (reaction.mode === 'storm' && reaction.intensity === 'crazy'))
      ) {
        const count =
          reaction.intensity === 'crazy' ? 88 : reaction.intensity === 'subtle' ? 28 : 52;
        void confetti({
          particleCount: count,
          spread: reaction.intensity === 'crazy' ? 110 : 78,
          startVelocity: reaction.intensity === 'crazy' ? 38 : 28,
          origin: { x: 0.5, y: style === 'confetti' ? 0.52 : 0.44 },
          colors: CONFETTI_COLORS,
          scalar: 0.96,
          gravity: 0.72,
          ticks: 185,
        });
      }

      const batch: ActiveBatch = {
        id: reaction.id,
        reaction,
        style,
        particles,
        expiresAt: Date.now() + maxDurMs,
      };

      setBatches((prev) => [...prev.slice(-(MAX_CONCURRENT_BATCHES - 1)), batch]);
      scheduleCleanup(batch.id, maxDurMs);
    }, scope);

    return () => {
      unsub();
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, [contained, disableConfetti, prefersReducedMotion, scheduleCleanup, scope]);

  return (
    <div
      className={`${
        contained ? 'absolute' : 'fixed'
      } inset-0 pointer-events-none overflow-hidden ${
        contained ? 'z-[40]' : 'z-[72]'
      }`}
      aria-live="polite"
      aria-atomic="false"
    >
      <AnimatePresence>
        {batches.map((batch) => {
          const { reaction, style, particles } = batch;
          return (
            <div key={batch.id} className="absolute inset-0">
              {/* Calm accessibility fallback for reduced motion */}
              {prefersReducedMotion && !reaction.message && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.35 }}
                  className="absolute top-16 left-1/2 -translate-x-1/2 rounded-full bg-[#fffdf8]/95 border border-[#3a2a24]/15 px-4 py-1.5 shadow-md text-2xl"
                >
                  {reaction.emoji}
                </motion.div>
              )}

              {/* Handcrafted floating particles */}
              {!prefersReducedMotion &&
                particles.map((p) => {
                  const isPetals = style === 'petals';
                  const isLaugh = style === 'laugh';
                  const isSpark = style === 'sparkles' || style === 'sparkles_hearts';
                  const xMid = p.xDrift * 0.45;
                  const xEnd = p.xDrift;
                  const yEnd = p.yTravel;
                  const xUnit = contained ? 'px' : 'vw';
                  const yUnit = contained ? 'px' : 'vh';
                  const xScale = contained ? 2.4 : 1;
                  const yScale = contained ? 1.55 : 1;

                  return (
                    <motion.span
                      key={p.id}
                      initial={{
                        opacity: 0,
                        scale: isSpark ? 0.2 : 0.45 * p.scale,
                        rotate: p.rotateStart,
                        x: 0,
                        y: 0,
                      }}
                      animate={
                        isLaugh
                          ? {
                              opacity: [0, 1, 1, 0.9, 0],
                              scale: [0.6 * p.scale, 1.15 * p.scale, 1 * p.scale, 1.12 * p.scale, 0.7 * p.scale],
                              x: [0, `${xMid * xScale}${xUnit}`, `${xEnd * xScale}${xUnit}`],
                              y: [0, -24 * yScale, 10 * yScale, -16 * yScale, yEnd],
                              rotate: [p.rotateStart, p.rotateEnd, -p.rotateEnd * 0.5, p.rotateEnd],
                            }
                          : isPetals
                          ? {
                              opacity: [0, 0.95, 0.92, 0],
                              scale: [0.75 * p.scale, p.scale, p.scale * 0.92, 0.75 * p.scale],
                              x: [0, `${xMid * 1.15 * xScale}${xUnit}`, `${-xMid * 0.7 * xScale}${xUnit}`, `${xEnd * xScale}${xUnit}`],
                              y: [0, `${yEnd * 0.35 * yScale}${yUnit}`, `${yEnd * 0.7 * yScale}${yUnit}`, `${yEnd * yScale}${yUnit}`],
                              rotate: [p.rotateStart, p.rotateEnd * 0.45, p.rotateEnd * 0.8, p.rotateEnd],
                            }
                          : isSpark
                          ? {
                              opacity: [0, 1, 0.35, 1, 0],
                              scale: [0.25 * p.scale, 1.2 * p.scale, 0.75 * p.scale, 1.15 * p.scale, 0.2 * p.scale],
                              x: [0, `${xEnd * 0.5 * xScale}${xUnit}`, `${xEnd * xScale}${xUnit}`],
                              y: [0, `${yEnd * 0.45 * yScale}${yUnit}`, `${yEnd * yScale}${yUnit}`],
                              rotate: [p.rotateStart, p.rotateEnd],
                            }
                          : {
                              opacity: [0, 1, 0.96, 0],
                              scale: [0.45 * p.scale, 1.12 * p.scale, p.scale, 0.82 * p.scale],
                              x: [0, `${xMid * xScale}${xUnit}`, `${-xMid * 0.5 * xScale}${xUnit}`, `${xEnd * xScale}${xUnit}`],
                              y: [0, `${yEnd * 0.34 * yScale}${yUnit}`, `${yEnd * 0.7 * yScale}${yUnit}`, `${yEnd * yScale}${yUnit}`],
                              rotate: [p.rotateStart, p.rotateEnd * 0.6, p.rotateEnd],
                            }
                      }
                      transition={{
                        duration: p.duration,
                        delay: p.delay,
                        ease: 'easeInOut',
                      }}
                      className="absolute select-none will-change-transform"
                      style={{
                        left: `${p.xStart}%`,
                        top: `${p.yStart}%`,
                        fontSize: contained ? '1.35rem' : 'clamp(1.5rem, 3.6vw, 2.35rem)',
                        lineHeight: 1,
                        filter: 'drop-shadow(0 4px 10px rgba(72, 42, 34, 0.14))',
                      }}
                    >
                      {p.isPetal ? (
                        <svg width="20" height="24" viewBox="0 0 20 24" fill="none">
                          <path
                            d="M10 1 C17 6 19 14 10 23 C1 14 3 6 10 1 Z"
                            fill={p.color}
                            fillOpacity="0.92"
                          />
                          <path
                            d="M10 4 C12 9 11 15 10 20"
                            stroke="#FFFFFF"
                            strokeOpacity="0.35"
                            strokeWidth="1"
                          />
                        </svg>
                      ) : p.isSparkDot ? (
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                          <path
                            d="M8 0 L9.7 6.3 L16 8 L9.7 9.7 L8 16 L6.3 9.7 L0 8 L6.3 6.3 Z"
                            fill={p.color}
                          />
                        </svg>
                      ) : (
                        p.glyph
                      )}
                    </motion.span>
                  );
                })}

              {/* Cute floating speech bubble for Emoji + Message mode */}
              {reaction.message && (
                <motion.div
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, y: -14, scale: 0.88, rotate: -2 }
                  }
                  animate={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : { opacity: [0, 1, 1, 0], y: [-14, 0, -4, -18], scale: [0.88, 1.03, 1, 0.96], rotate: [-2, 0.8, 0, -1] }
                  }
                  transition={{ duration: prefersReducedMotion ? 0.35 : 4.3, times: prefersReducedMotion ? undefined : [0, 0.1, 0.82, 1], ease: [0.22, 1, 0.36, 1] }}
                  className={`absolute left-1/2 -translate-x-1/2 ${
                    contained ? 'top-10 max-w-[88%]' : 'top-16 sm:top-18 max-w-[min(86vw,340px)]'
                  }`}
                >
                  <div className="relative flex items-center gap-2.5 rounded-[22px] bg-[#fffdf8]/96 backdrop-blur-sm border border-[#d98e9b]/55 px-4 py-2.5 shadow-[0_14px_30px_-10px_rgba(92,48,42,0.28)]">
                    <span className="text-2xl sm:text-3xl leading-none shrink-0">
                      {reaction.emoji}
                    </span>
                    <p className="font-hand text-xl sm:text-2xl text-ink leading-tight m-0 break-words">
                      {reaction.message}
                    </p>
                    <span
                      className="absolute -bottom-1.5 left-8 w-3 h-3 rotate-45 bg-[#fffdf8] border-r border-b border-[#d98e9b]/55"
                      aria-hidden="true"
                    />
                  </div>
                </motion.div>
              )}
            </div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
