import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { ArrowRight } from 'lucide-react';
import { DEFAULT_MASCOT_EXPRESSIONS } from '../../../assets/mascot/defaultMascotAssets';
import type { MascotExpression } from '../../../types/diary';
import { diaryAudio } from '../../../utils/audio';
import { getTypingCharDelay } from '../../../utils/intermission';
import { PressedFlowerBloom, WashiTapeStrip } from '../../illustrations/HandDrawnSVGs';

interface FinaleCelebrationStageProps {
  herName: string;
  mascotName?: string;
  customExpressions?: Partial<Record<MascotExpression, string>>;
  prefersReducedMotion: boolean;
  onComplete: () => void;
}

/**
 * Centered mascot entrance for the birthday cake moment:
 * Shin-chan first hops into dead-center spotlight, visibly speaks directly
 * to the guest to introduce the cake, then leads a joyful 3 -> 2 -> 1 reveal.
 */
export const FinaleCelebrationStage: React.FC<FinaleCelebrationStageProps> = ({
  herName,
  mascotName,
  customExpressions,
  prefersReducedMotion,
  onComplete,
}) => {
  const [phase, setPhase] = useState<'talking' | 'countdown'>('talking');
  const [arrived, setArrived] = useState(prefersReducedMotion);
  const [lineIdx, setLineIdx] = useState(0);
  const [countdownNum, setCountdownNum] = useState<3 | 2 | 1>(3);

  const lines = useMemo(() => {
    const cleanName = herName?.trim();
    return [
      cleanName
        ? `Oii ${cleanName}! Come look right here… it’s finally your birthday cake moment!`
        : 'Oii! Come look right here… it’s finally your birthday cake moment!',
      'Close your eyes, make your biggest wish, and let’s light up the candles!',
    ];
  }, [herName]);

  const [typedCount, setTypedCount] = useState(prefersReducedMotion ? lines[0].length : 0);

  const activeLine = lines[lineIdx] ?? '';
  const isLastLine = lineIdx >= lines.length - 1;
  const isTyping = arrived && !prefersReducedMotion && typedCount < activeLine.length;
  const speakerLabel = `${mascotName?.trim() || 'shin-chan'} says`;

  // Brief center-stage entrance settle so the mascot visibly lands in the middle before speaking
  useEffect(() => {
    if (prefersReducedMotion) {
      setArrived(true);
      setTypedCount(lines[0]?.length ?? 0);
      return;
    }
    const t = window.setTimeout(() => {
      diaryAudio.playPop();
      setArrived(true);
    }, 420);
    return () => window.clearTimeout(t);
  }, [lines, prefersReducedMotion]);

  useEffect(() => {
    return () => {
      diaryAudio.stopDialogueBlip();
    };
  }, []);

  // Typewriter progression with soft cartoon speech blip
  useEffect(() => {
    if (phase !== 'talking' || !arrived) {
      diaryAudio.stopDialogueBlip();
      return;
    }
    if (prefersReducedMotion) {
      diaryAudio.stopDialogueBlip();
      setTypedCount(activeLine.length);
      return;
    }
    if (typedCount >= activeLine.length) return;
    const ch = activeLine[typedCount] ?? '';
    const delay = getTypingCharDelay(ch, 26);
    const t = window.setTimeout(() => {
      const nextCount = Math.min(activeLine.length, typedCount + 1);
      diaryAudio.playDialogueBlip(ch, typedCount);
      setTypedCount(nextCount);
    }, delay);
    return () => window.clearTimeout(t);
  }, [activeLine, arrived, phase, prefersReducedMotion, typedCount]);

  // Comfortable pause after each line before advancing, or user can tap button anytime
  useEffect(() => {
    if (phase !== 'talking' || !arrived || isTyping) return;
    const pauseMs = prefersReducedMotion ? 900 : isLastLine ? 2200 : 1650;
    const t = window.setTimeout(() => {
      diaryAudio.stopDialogueBlip();
      if (!isLastLine) {
        diaryAudio.playPop();
        const next = lineIdx + 1;
        setLineIdx(next);
        setTypedCount(prefersReducedMotion ? (lines[next]?.length ?? 0) : 0);
      } else {
        setPhase('countdown');
        setCountdownNum(3);
      }
    }, pauseMs);
    return () => window.clearTimeout(t);
  }, [arrived, isLastLine, isTyping, lineIdx, lines, phase, prefersReducedMotion]);

  // Animated 3 -> 2 -> 1 countdown with gentle celebration chimes & cake reveal confetti
  useEffect(() => {
    if (phase !== 'countdown') return;
    diaryAudio.stopDialogueBlip();
    diaryAudio.playChime();

    if (countdownNum > 1) {
      const t = window.setTimeout(
        () => setCountdownNum((n) => (n - 1) as 3 | 2 | 1),
        prefersReducedMotion ? 550 : 880
      );
      return () => window.clearTimeout(t);
    }

    const t = window.setTimeout(() => {
      diaryAudio.playFireworkPop();
      if (!prefersReducedMotion) {
        void confetti({
          particleCount: 56,
          spread: 86,
          startVelocity: 32,
          origin: { x: 0.5, y: 0.45 },
          colors: ['#D98E9B', '#E3B04B', '#8FA68A', '#C4694A', '#FFF8EC'],
          scalar: 1,
          gravity: 0.65,
        });
      }
      onComplete();
    }, prefersReducedMotion ? 500 : 900);
    return () => window.clearTimeout(t);
  }, [countdownNum, onComplete, phase, prefersReducedMotion]);

  const handleAdvanceAction = () => {
    diaryAudio.stopDialogueBlip();
    if (isTyping) {
      setTypedCount(activeLine.length);
      return;
    }
    if (!isLastLine) {
      diaryAudio.playPop();
      const next = lineIdx + 1;
      setLineIdx(next);
      setTypedCount(prefersReducedMotion ? (lines[next]?.length ?? 0) : 0);
    } else {
      diaryAudio.playChime();
      setPhase('countdown');
      setCountdownNum(3);
    }
  };

  const pose: MascotExpression = phase === 'countdown' || lineIdx > 0 ? 'celebrating' : 'happy';
  const fallbackMascotSrc = DEFAULT_MASCOT_EXPRESSIONS[pose] || DEFAULT_MASCOT_EXPRESSIONS.celebrating;
  const mascotSrc = customExpressions?.[pose] || fallbackMascotSrc;

  return (
    <div className="relative w-full min-h-[76vh] flex flex-col items-center justify-center px-4 sm:px-6 py-10 text-center">
      {/* Subtle warm celebration spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 opacity-80"
        style={{
          background:
            'radial-gradient(circle at 50% 40%, rgba(243,206,125,0.3) 0%, rgba(217,142,155,0.16) 40%, transparent 72%)',
        }}
      />

      <div className="relative z-10 w-full max-w-[540px] flex flex-col items-center">
        <AnimatePresence mode="wait">
          {phase === 'talking' ? (
            <motion.div
              key="celebration-shinchan-talking"
              initial={{ opacity: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -14, scale: 0.94 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center w-full"
            >
              {/* Centered mascot hopping in from the side into dead-center spotlight */}
              <motion.div
                initial={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { opacity: 0, x: -110, y: 38, scale: 0.72, rotate: -9 }
                }
                animate={{ opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0.15 }
                    : { type: 'spring', stiffness: 210, damping: 16 }
                }
                className="relative z-10 mb-2 flex flex-col items-center select-none pointer-events-none"
              >
                <div className="relative w-44 h-44 sm:w-56 sm:h-56 flex items-end justify-center">
                  {/* Animated speech arcs next to Shin-chan while actively speaking */}
                  {isTyping && !prefersReducedMotion && (
                    <motion.svg
                      viewBox="0 0 36 42"
                      className="absolute -right-4 top-8 w-8 h-9 text-[#c4694a]"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: [0.45, 1, 0.45], scale: [0.92, 1.06, 0.92] }}
                      transition={{ repeat: Infinity, duration: 0.55, ease: 'easeInOut' }}
                      aria-hidden="true"
                    >
                      <path
                        d="M6 25 Q16 20 14 11"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                      />
                      <path
                        d="M14 31 Q28 23 25 9"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        opacity="0.7"
                      />
                    </motion.svg>
                  )}

                  <motion.img
                    key={pose}
                    src={mascotSrc}
                    alt={`${mascotName?.trim() || 'Shin-chan'} standing in the center talking to you`}
                    onError={(e) => {
                      if (e.currentTarget.src !== fallbackMascotSrc) {
                        e.currentTarget.src = fallbackMascotSrc;
                      }
                    }}
                    animate={
                      prefersReducedMotion
                        ? undefined
                        : isTyping
                        ? {
                            y: [0, -5, 0, -3, 0],
                            scaleY: [1, 1.035, 0.985, 1.02, 1],
                            rotate: [-2.2, 1.8, -1.4, 1.1, 0],
                          }
                        : { y: [0, -5, 0], rotate: [-1.5, 1.5, -1.5] }
                    }
                    transition={
                      isTyping
                        ? { repeat: Infinity, duration: 0.42, ease: 'easeInOut' }
                        : { repeat: Infinity, duration: 2.3, ease: 'easeInOut' }
                    }
                    className="w-full h-full object-contain object-bottom origin-bottom drop-shadow-[0_16px_26px_rgba(72,44,34,0.26)]"
                  />
                </div>

                {/* Soft ground shadow anchoring mascot in dead center */}
                <motion.div
                  aria-hidden="true"
                  animate={
                    prefersReducedMotion
                      ? undefined
                      : isTyping
                      ? { scaleX: [1, 0.92, 1, 0.95, 1], opacity: [0.24, 0.18, 0.24, 0.2, 0.24] }
                      : { scaleX: [1, 0.94, 1], opacity: [0.22, 0.17, 0.22] }
                  }
                  transition={{ repeat: Infinity, duration: isTyping ? 0.42 : 2.3, ease: 'easeInOut' }}
                  className="-mt-2 w-28 sm:w-32 h-3 rounded-full bg-[#3a2a24]/25 blur-[2px]"
                />
              </motion.div>

              {/* Connected Storybook Speech Bubble Card */}
              <motion.div
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.94 }}
                animate={arrived ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 18, scale: 0.94 }}
                transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                onClick={handleAdvanceAction}
                className="relative w-full rounded-[24px] bg-[#fbf5e9] border border-[#3a2a24]/18 shadow-[0_22px_50px_-14px_rgba(58,42,36,0.28)] px-6 sm:px-9 pt-7 pb-6 cursor-pointer"
                style={{
                  backgroundImage:
                    'radial-gradient(rgba(120,92,70,0.055) 1px, transparent 0)',
                  backgroundSize: '18px 18px',
                }}
              >
                {/* Speech tail pointing directly up at centered Shin-chan */}
                <span
                  aria-hidden="true"
                  className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-5 h-5 rotate-45 bg-[#fbf5e9] border-l border-t border-[#3a2a24]/18"
                />

                <div className="pointer-events-none absolute -top-3 left-8 opacity-90">
                  <WashiTapeStrip color="honey" rotate={-7} />
                </div>
                <div className="pointer-events-none absolute -top-3 right-8 opacity-90">
                  <WashiTapeStrip color="rose" rotate={6} />
                </div>
                <div className="pointer-events-none hidden sm:block absolute -bottom-5 -right-4 rotate-12 opacity-90">
                  <PressedFlowerBloom type="rose" size={44} bloomed />
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-2.5 rounded-[18px] border border-dashed border-[#7a3e48]/22"
                />

                <p className="font-label text-[10px] text-[#7a3e48] tracking-[0.22em] mb-2">
                  {speakerLabel}
                </p>

                <div className="min-h-[74px] flex items-center justify-center">
                  <p className="font-hand text-[1.78rem] sm:text-[2.12rem] leading-[1.24] text-[#3a2a24]">
                    {activeLine.slice(0, typedCount)}
                    {isTyping && (
                      <span
                        aria-hidden="true"
                        className="inline-block w-[2px] h-[1em] ml-0.5 align-middle bg-[#7a3e48] animate-pulse"
                      />
                    )}
                  </p>
                </div>

                {/* Progress dots between dialogue lines */}
                {lines.length > 1 && (
                  <div className="flex items-center justify-center gap-1.5 mt-3" aria-hidden="true">
                    {lines.map((_, idx) => (
                      <span
                        key={idx}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === lineIdx
                            ? 'w-5 bg-[#7a3e48]'
                            : idx < lineIdx
                            ? 'w-1.5 bg-[#c4694a]/70'
                            : 'w-1.5 bg-[#3a2a24]/15'
                        }`}
                      />
                    ))}
                  </div>
                )}

                <div
                  className="mt-5 relative z-10 flex justify-center"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={handleAdvanceAction}
                    className="cloth-btn text-sm px-6 py-2.5 min-h-[44px]"
                  >
                    <span>
                      {isTyping
                        ? 'Read full line'
                        : isLastLine
                        ? 'Bring out the cake'
                        : 'Next'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            </motion.div>
          ) : (
            <motion.div
              key="celebration-countdown"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.08 }}
              className="flex flex-col items-center gap-4"
            >
              <p className="font-label text-[#7a3e48] tracking-[0.26em]">
                make a wish in…
              </p>

              <div className="relative w-40 h-40 sm:w-48 sm:h-48 flex items-center justify-center">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full border-2 border-dashed border-[#c4694a]/35"
                />
                <AnimatePresence mode="wait">
                  <motion.span
                    key={countdownNum}
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.45, y: 12 }}
                    animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 1.4, y: -12 }}
                    transition={{ duration: prefersReducedMotion ? 0.15 : 0.42, ease: [0.22, 1, 0.36, 1] }}
                    className="font-display-tight text-[#7a3e48] leading-none tabular-nums"
                    style={{ fontSize: 'clamp(5.2rem, 15vw, 7.6rem)' }}
                  >
                    {countdownNum}
                  </motion.span>
                </AnimatePresence>
              </div>

              <motion.img
                src={mascotSrc}
                alt=""
                aria-hidden="true"
                onError={(e) => {
                  if (e.currentTarget.src !== fallbackMascotSrc) {
                    e.currentTarget.src = fallbackMascotSrc;
                  }
                }}
                animate={prefersReducedMotion ? undefined : { y: [0, -8, 0] }}
                transition={{ repeat: Infinity, duration: 0.9, ease: 'easeInOut' }}
                className="w-36 h-36 sm:w-40 sm:h-40 object-contain drop-shadow-[0_12px_20px_rgba(72,44,34,0.22)]"
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quiet skip trigger so guests are never stuck waiting */}
        <button
          type="button"
          onClick={() => {
            diaryAudio.stopDialogueBlip();
            onComplete();
          }}
          className="mt-5 inline-flex items-center gap-1.5 min-h-[44px] px-4 font-mono text-[11px] text-[#5b433a] hover:text-terracotta transition-colors cursor-pointer"
        >
          <span>Skip straight to cake</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
