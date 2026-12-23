import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, X } from 'lucide-react';
import { DEFAULT_MASCOT_EXPRESSIONS } from '../../assets/mascot/defaultMascotAssets';
import type { MascotExpression, ShinchanMomentConfig, ShinchanMomentId } from '../../types/diary';
import { diaryAudio } from '../../utils/audio';
import { clampDodgeOffset, getTypingCharDelay, type Point2D } from '../../utils/intermission';
import { PressedFlowerBloom, WashiTapeStrip } from '../illustrations/HandDrawnSVGs';

interface ShinchanIntermissionOverlayProps {
  moment: ShinchanMomentConfig;
  customExpressions?: Partial<Record<MascotExpression, string>>;
  prefersReducedMotion?: boolean;
  contained?: boolean;
  nextUpLabel?: string;
  onContinue: (choice?: 'yes' | 'no' | 'continue') => void;
  onClose?: () => void;
}

const MOMENT_FLOW_META: Record<ShinchanMomentId, { step: string; nextUp: string }> = {
  welcomePermission: { step: 'before we begin', nextUp: 'Your birthday diary' },
  beforeGames: { step: 'chapter turn', nextUp: 'Playful mini-games' },
  beforePromises: { step: 'heartfelt pause', nextUp: 'Little promises' },
  beforeLetter: { step: 'quiet moment', nextUp: 'Your personal letter' },
  beforeFinale: { step: 'final surprise', nextUp: 'Birthday song & cake' },
};

const ENTRANCE_VARIANTS = {
  bounce: {
    initial: { opacity: 0, y: 42, scale: 0.72 },
    animate: { opacity: 1, y: 0, scale: 1 },
    transition: { type: 'spring' as const, stiffness: 280, damping: 16 },
  },
  hop: {
    initial: { opacity: 0, y: 64, scale: 0.85, rotate: -6 },
    animate: { opacity: 1, y: 0, scale: 1, rotate: 0 },
    transition: { type: 'spring' as const, stiffness: 260, damping: 18 },
  },
  pop: {
    initial: { opacity: 0, scale: 0.5 },
    animate: { opacity: 1, scale: 1 },
    transition: { type: 'spring' as const, stiffness: 320, damping: 20 },
  },
  slide: {
    initial: { opacity: 0, x: -48, scale: 0.92 },
    animate: { opacity: 1, x: 0, scale: 1 },
    transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const },
  },
};

export const ShinchanIntermissionOverlay: React.FC<ShinchanIntermissionOverlayProps> = ({
  moment,
  customExpressions,
  prefersReducedMotion = false,
  contained = false,
  nextUpLabel,
  onContinue,
  onClose,
}) => {
  const lines = useMemo(
    () => moment.lines.map((l) => l.trim()).filter(Boolean),
    [moment.lines]
  );

  const [lineIndex, setLineIndex] = useState(0);
  const [typedCount, setTypedCount] = useState(0);
  const [choiceState, setChoiceState] = useState<'none' | 'yes' | 'no'>('none');
  const [dodgeAttempts, setDodgeAttempts] = useState(0);
  const [noOffset, setNoOffset] = useState<Point2D>({ x: 0, y: 0 });
  const [overridePose, setOverridePose] = useState<MascotExpression | null>(null);
  const [responseText, setResponseText] = useState<string | null>(null);

  const playgroundRef = useRef<HTMLDivElement | null>(null);
  const noButtonRef = useRef<HTMLButtonElement | null>(null);
  const autoTimerRef = useRef<number | null>(null);

  const activeText = responseText ?? lines[lineIndex] ?? '';
  const isTyping = !prefersReducedMotion && typedCount < activeText.length;
  const isLastLine = lineIndex >= lines.length - 1;
  const showYesNo =
    moment.yesNo.enabled && choiceState === 'none' && responseText === null && isLastLine && !isTyping;
  const showNextLineBtn = !isTyping && responseText === null && !isLastLine;
  const showContinueBtn =
    !isTyping &&
    ((choiceState !== 'none') ||
      (responseText === null && isLastLine && !moment.yesNo.enabled));

  // Reset state and play gentle entrance cue whenever a moment appears
  useEffect(() => {
    diaryAudio.stopDialogueBlip();
    setLineIndex(0);
    setTypedCount(prefersReducedMotion ? (lines[0]?.length ?? 0) : 0);
    setChoiceState('none');
    setDodgeAttempts(0);
    setNoOffset({ x: 0, y: 0 });
    setOverridePose(null);
    setResponseText(null);
    if (moment.animation === 'slide') diaryAudio.playFootsteps();
    else if (moment.animation === 'pop') diaryAudio.playSurprisePop();
    else diaryAudio.playWaveGreeting();
  }, [moment.animation, moment.id, prefersReducedMotion, lines]);

  // Stop any lingering dialogue blip cleanly when the overlay closes or unmounts
  useEffect(() => {
    return () => {
      diaryAudio.stopDialogueBlip();
    };
  }, []);

  // Typewriter character scheduler with punctuation pauses & synchronized blip
  useEffect(() => {
    if (prefersReducedMotion) {
      diaryAudio.stopDialogueBlip();
      setTypedCount(activeText.length);
      return;
    }
    if (typedCount >= activeText.length) return;
    const ch = activeText[typedCount] ?? '';
    const delay = getTypingCharDelay(ch, moment.typingSpeedMs);
    const id = window.setTimeout(() => {
      diaryAudio.playDialogueBlip(ch, typedCount);
      setTypedCount((c) => Math.min(activeText.length, c + 1));
    }, delay);
    return () => window.clearTimeout(id);
  }, [activeText, moment.typingSpeedMs, prefersReducedMotion, typedCount]);

  // Optional auto-continue after typing completes (when YES/NO isn't waiting on input)
  useEffect(() => {
    if (autoTimerRef.current) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    if (!moment.autoContinue || moment.yesNo.enabled) return;
    if (isTyping || !isLastLine || responseText !== null) return;
    autoTimerRef.current = window.setTimeout(() => {
      onContinue('continue');
    }, moment.autoContinueDelayMs || 1400);
    return () => {
      if (autoTimerRef.current) window.clearTimeout(autoTimerRef.current);
    };
  }, [isLastLine, isTyping, moment.autoContinue, moment.autoContinueDelayMs, moment.yesNo.enabled, onContinue, responseText]);

  const revealOrAdvance = useCallback(() => {
    if (isTyping) {
      diaryAudio.stopDialogueBlip();
      setTypedCount(activeText.length);
      return;
    }
    if (responseText === null && !isLastLine) {
      diaryAudio.stopDialogueBlip();
      diaryAudio.playTick();
      const next = lineIndex + 1;
      setLineIndex(next);
      setTypedCount(prefersReducedMotion ? (lines[next]?.length ?? 0) : 0);
    }
  }, [activeText.length, isLastLine, isTyping, lineIndex, lines, prefersReducedMotion, responseText]);

  const handleYesClick = () => {
    diaryAudio.playChime();
    diaryAudio.playGiggle();
    setChoiceState('yes');
    setOverridePose(moment.id === 'beforeFinale' ? 'celebrating' : 'happy');
    const resp = moment.yesNo.yesResponse.trim() || 'Yayyy! Let’s go!';
    setResponseText(resp);
    setTypedCount(prefersReducedMotion ? resp.length : 0);
  };

  const triggerDodge = useCallback(() => {
    const area = playgroundRef.current?.getBoundingClientRect();
    const btn = noButtonRef.current?.getBoundingClientRect();
    const nextAttempts = dodgeAttempts + 1;
    setDodgeAttempts(nextAttempts);
    diaryAudio.playBoing();

    const offset = clampDodgeOffset(
      noOffset,
      area?.width ?? 280,
      area?.height ?? 104,
      btn?.width ?? 110,
      btn?.height ?? 44,
      nextAttempts * 7 + lineIndex
    );
    setNoOffset(offset);
  }, [dodgeAttempts, lineIndex, noOffset]);

  const handleNoAction = (e: React.MouseEvent | React.PointerEvent) => {
    if (moment.yesNo.dodgeNoButton && dodgeAttempts < 2) {
      e.preventDefault();
      e.stopPropagation();
      triggerDodge();
      return;
    }
    diaryAudio.playPop();
    setChoiceState('no');
    setOverridePose('confused');
    const resp = moment.yesNo.noResponse.trim() || 'Hehe okay! Come along anyway!';
    setResponseText(resp);
    setTypedCount(prefersReducedMotion ? resp.length : 0);
  };

  const activePose: MascotExpression = overridePose ?? moment.pose;
  const fallbackMascotSrc =
    DEFAULT_MASCOT_EXPRESSIONS[activePose] || DEFAULT_MASCOT_EXPRESSIONS.idle;
  const mascotSrc = customExpressions?.[activePose] || fallbackMascotSrc;
  const entrance = ENTRANCE_VARIANTS[moment.animation] ?? ENTRANCE_VARIANTS.bounce;
  const flowMeta = MOMENT_FLOW_META[moment.id] ?? {
    step: 'story moment',
    nextUp: 'Next page',
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: prefersReducedMotion ? 0.15 : 0.32 }}
      className={`${
        contained ? 'absolute' : 'fixed'
      } inset-0 z-[90] flex flex-col items-center justify-center px-4 py-6 bg-[#2a1c15]/58 backdrop-blur-[3px] overflow-y-auto`}
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 38%, rgba(247,232,205,0.2) 0%, rgba(42,28,21,0.58) 72%)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label={moment.label}
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) {
          diaryAudio.stopDialogueBlip();
          onClose();
        }
      }}
    >
      {/* Subtle skip link tucked away so guests never feel stuck */}
      <button
        type="button"
        onClick={() => {
          diaryAudio.stopDialogueBlip();
          diaryAudio.playSoftPop();
          if (onClose) onClose();
          else onContinue('continue');
        }}
        className="absolute top-4 right-4 z-20 inline-flex items-center gap-1 rounded-full bg-[#fbf5e9]/80 hover:bg-[#fbf5e9] border border-[#3a2a24]/15 px-3 py-1 font-mono text-[10px] text-[#5b433a] cursor-pointer transition-colors"
      >
        <span>{onClose ? 'Close' : 'Skip'}</span>
        {onClose && <X className="w-3 h-3" />}
      </button>

      <div className="relative w-full max-w-[520px] flex flex-col items-center my-auto">
        {/* Story flow breadcrumb tying this moment into the diary journey */}
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32 }}
          className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#fbf5e9]/92 border border-[#3a2a24]/14 px-3.5 py-1 shadow-sm"
        >
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7a3e48]">
            {flowMeta.step}
          </span>
          <span aria-hidden="true" className="text-[#c4694a]/70">·</span>
          <span className="font-hand text-base leading-none text-[#3a2a24]">
            Up next: {nextUpLabel || flowMeta.nextUp}
          </span>
        </motion.div>

        {/* Prominent, unobstructed Shin-chan entrance */}
        <motion.div
          key={`${moment.id}-${activePose}`}
          initial={prefersReducedMotion ? { opacity: 1 } : entrance.initial}
          animate={entrance.animate}
          transition={prefersReducedMotion ? { duration: 0.15 } : entrance.transition}
          className="relative z-10 mb-2 w-40 h-40 sm:w-48 sm:h-48 select-none pointer-events-none flex items-end justify-center"
        >
          <motion.img
            src={mascotSrc}
            alt="Shin-chan storyteller"
            onError={(e) => {
              if (e.currentTarget.src !== fallbackMascotSrc) {
                e.currentTarget.src = fallbackMascotSrc;
              }
            }}
            animate={
              prefersReducedMotion
                ? undefined
                : activePose === 'celebrating'
                ? { y: [0, -8, 0], rotate: [-4, 4, -4] }
                : { y: [0, -5, 0] }
            }
            transition={{ repeat: Infinity, duration: activePose === 'celebrating' ? 1.15 : 2.6, ease: 'easeInOut' }}
            className="w-full h-full object-contain object-bottom drop-shadow-[0_14px_22px_rgba(44,31,25,0.34)]"
          />
        </motion.div>

        {/* Vintage pressed-flower parchment dialogue card */}
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          onClick={revealOrAdvance}
          className="relative w-full rounded-[24px] bg-[#fbf5e9] border border-[#3a2a24]/18 shadow-[0_24px_56px_-14px_rgba(44,31,25,0.44)] px-6 sm:px-9 pt-7 pb-6 text-center cursor-pointer"
          style={{
            backgroundImage:
              'radial-gradient(rgba(120,92,70,0.06) 1px, transparent 0)',
            backgroundSize: '18px 18px',
          }}
        >
          {/* Speech tail pointing cleanly up toward Shin-chan */}
          <span
            aria-hidden="true"
            className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-5 h-5 rotate-45 bg-[#fbf5e9] border-l border-t border-[#3a2a24]/18"
          />
          <div className="pointer-events-none absolute -top-3 left-7 opacity-90">
            <WashiTapeStrip color="rose" rotate={-7} />
          </div>
          <div className="pointer-events-none absolute -top-3 right-7 opacity-90">
            <WashiTapeStrip color="sage" rotate={6} />
          </div>
          <div className="pointer-events-none hidden sm:block absolute -bottom-5 -right-5 rotate-12 opacity-90">
            <PressedFlowerBloom type="daisy" size={44} bloomed />
          </div>
          <div
            className="pointer-events-none absolute inset-2.5 rounded-[18px] border border-dashed border-[#7a3e48]/20"
            aria-hidden="true"
          />

          <p className="font-label text-[10px] text-[#7a3e48] tracking-[0.22em] mb-2">
            shin-chan says
          </p>

          {/* Typewriter text */}
          <div className="min-h-[72px] flex items-center justify-center">
            <p className="font-hand text-[1.75rem] sm:text-[2.1rem] leading-[1.24] text-[#3a2a24] whitespace-pre-wrap">
              {activeText.slice(0, typedCount)}
              {isTyping && (
                <span
                  aria-hidden="true"
                  className="inline-block w-[2px] h-[1.05em] ml-0.5 align-middle bg-[#7a3e48] animate-pulse"
                />
              )}
            </p>
          </div>

          {isTyping && (
            <p className="mt-1 font-mono text-[10px] text-ink-muted/80">
              tap box to skip typing
            </p>
          )}

          {/* Optional multi-line progress dots */}
          {lines.length > 1 && responseText === null && (
            <div className="flex items-center justify-center gap-1.5 mt-3" aria-hidden="true">
              {lines.map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === lineIndex ? 'w-5 bg-[#7a3e48]' : idx < lineIndex ? 'w-1.5 bg-[#c4694a]/70' : 'w-1.5 bg-[#3a2a24]/15'
                  }`}
                />
              ))}
            </div>
          )}

          {/* Interactive actions area */}
          <div className="mt-5 relative z-10" onClick={(e) => e.stopPropagation()}>
            <AnimatePresence mode="wait">
              {showNextLineBtn && (
                <motion.div
                  key="btn-next-line"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="flex justify-center"
                >
                  <button
                    type="button"
                    onClick={() => {
                      diaryAudio.stopDialogueBlip();
                      diaryAudio.playTick();
                      const next = lineIndex + 1;
                      setLineIndex(next);
                      setTypedCount(prefersReducedMotion ? (lines[next]?.length ?? 0) : 0);
                    }}
                    className="cloth-btn text-sm px-6 py-2.5 min-h-[44px]"
                  >
                    <span>Next</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </motion.div>
              )}

              {showYesNo && (
                <motion.div
                  key="btn-yes-no"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="space-y-2.5"
                >
                  {moment.yesNo.question.trim() && (
                    <p className="font-display text-base sm:text-lg text-[#5b433a]">
                      {moment.yesNo.question}
                    </p>
                  )}

                  <div
                    ref={playgroundRef}
                    className="relative min-h-[96px] sm:min-h-[84px] flex flex-wrap items-center justify-center gap-3 px-2 py-2 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={handleYesClick}
                      className="cloth-btn text-sm px-6 py-2.5 min-h-[44px] relative z-10"
                    >
                      <span>{moment.yesNo.yesLabel || 'YES'}</span>
                    </button>

                    <motion.button
                      ref={noButtonRef}
                      type="button"
                      onMouseEnter={() => {
                        if (moment.yesNo.dodgeNoButton && dodgeAttempts < 2 && !prefersReducedMotion) {
                          triggerDodge();
                        }
                      }}
                      onClick={handleNoAction}
                      animate={{ x: noOffset.x, y: noOffset.y }}
                      transition={{ type: 'spring', stiffness: 360, damping: 20 }}
                      className="linen-btn text-sm px-5 py-2.5 min-h-[44px] relative z-10"
                    >
                      <span>{moment.yesNo.noLabel || 'NO'}</span>
                    </motion.button>
                  </div>

                  {dodgeAttempts > 0 && dodgeAttempts < 2 && moment.yesNo.dodgeNoButton && (
                    <p className="font-hand text-lg text-[#7a3e48]">
                      hehe too slow! try catching it again…
                    </p>
                  )}

                  {dodgeAttempts >= 2 && moment.yesNo.dodgeNoButton && (
                    <p className="font-mono text-[10px] text-ink-muted">
                      okay okay, tap {moment.yesNo.noLabel || 'NO'} now if you dare!
                    </p>
                  )}
                </motion.div>
              )}

              {showContinueBtn && (
                <motion.div
                  key="btn-continue"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="flex flex-col items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      diaryAudio.stopDialogueBlip();
                      diaryAudio.playPaperRustle();
                      onContinue(choiceState === 'none' ? 'continue' : choiceState);
                    }}
                    className="cloth-btn text-sm px-7 py-2.5 min-h-[44px]"
                  >
                    <span>{moment.continueLabel || 'Continue'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};
