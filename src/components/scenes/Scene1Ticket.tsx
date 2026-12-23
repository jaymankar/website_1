import React, { useCallback, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { BookOpen, RotateCcw, ArrowLeft, Sparkles } from 'lucide-react';
import { useDiary } from '../../context/DiaryContext';
import { useTimeoutRegistry } from '../../hooks/useTimeoutRegistry';
import { GENERATED_ASSETS } from '../../types/diary';
import { diaryAudio } from '../../utils/audio';
import { emitCompanion } from '../../utils/companionEvents';
import { formatDaysTogether, formatPrettyDate } from '../../utils/imageCompress';
import {
  FlowerBorderStrip,
  PencilCircleWord,
  PressedFlowerBloom,
  StickerIcon,
  WashiTapeStrip,
} from '../illustrations/HandDrawnSVGs';
import { SparkleBurst } from '../illustrations/MagicalDetails';
import { SafeImage } from '../ui/SafeImage';

interface Scene1TicketProps {
  onEnterStory: () => void;
}

type UnwrapPhase = 'wrapped' | 'untying' | 'sealCrack' | 'unwrapped';

export const Scene1Ticket: React.FC<Scene1TicketProps> = ({ onEnterStory }) => {
  const { data, startDiaryMusic, setScene, prefersReducedMotion } = useDiary();
  const [phase, setPhase] = useState<UnwrapPhase>('wrapped');
  const [opened, setOpened] = useState(false);
  const [pullProgress, setPullProgress] = useState(0); // 0 to 1 while dragging
  const [isDraggingRibbon, setIsDraggingRibbon] = useState(false);
  const [showUnwrapSparkles, setShowUnwrapSparkles] = useState(false);

  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const slideSoundPlayedRef = useRef(false);
  const { schedule } = useTimeoutRegistry();

  const days = formatDaysTogether(data.togetherDate);
  const birthdayLabel = formatPrettyDate(data.herBirthday);

  const completeRibbonUnwrap = useCallback(() => {
    if (phase !== 'wrapped') return;
    setPhase('untying');
    setIsDraggingRibbon(false);
    setPullProgress(1);
    diaryAudio.playRibbonSlide();

    schedule(() => {
      setPhase('sealCrack');
      diaryAudio.playWaxCrack();
    }, prefersReducedMotion ? 100 : 320);

    schedule(() => {
      setShowUnwrapSparkles(true);
      diaryAudio.playPetalShimmer();
      if (!prefersReducedMotion) {
        void confetti({
          particleCount: 28,
          spread: 74,
          startVelocity: 24,
          origin: { x: 0.5, y: 0.5 },
          colors: ['#D98E9B', '#E3B04B', '#8FA68A', '#C4694A', '#FFF8EC'],
          scalar: 0.85,
          gravity: 0.65,
          ticks: 150,
        });
      }
      emitCompanion({
        expression: 'happy',
        eventKey: 'envelopeOpen',
        silent: true,
      });
    }, prefersReducedMotion ? 160 : 520);

    schedule(() => {
      setPhase('unwrapped');
    }, prefersReducedMotion ? 240 : 880);
  }, [phase, prefersReducedMotion, schedule]);

  const handleOpenDiary = () => {
    if (opened || phase !== 'unwrapped') return;
    diaryAudio.playPaperRustle();
    diaryAudio.playChime();
    // Music starts strictly here on user tap (never autoplayed)
    startDiaryMusic();
    emitCompanion({
      expression: 'surprised',
      eventKey: 'envelopeOpen',
    });
    setOpened(true);
  };

  const handleRibbonPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'wrapped') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragOriginRef.current = { x: e.clientX, y: e.clientY };
    slideSoundPlayedRef.current = false;
    setIsDraggingRibbon(true);
  };

  const handleRibbonPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRibbon || !dragOriginRef.current || phase !== 'wrapped') return;
    const dx = e.clientX - dragOriginRef.current.x;
    const dy = e.clientY - dragOriginRef.current.y;
    const dist = Math.hypot(dx, Math.max(0, dy * 1.15));
    const progress = Math.min(1, dist / 115);
    setPullProgress(progress);

    if (progress > 0.24 && !slideSoundPlayedRef.current) {
      slideSoundPlayedRef.current = true;
      diaryAudio.playRibbonSlide();
    }

    if (progress >= 0.72) {
      dragOriginRef.current = null;
      completeRibbonUnwrap();
    }
  };

  const handleRibbonPointerEnd = () => {
    if (!isDraggingRibbon || phase !== 'wrapped') return;
    setIsDraggingRibbon(false);
    dragOriginRef.current = null;
    if (pullProgress >= 0.56) {
      completeRibbonUnwrap();
    } else {
      setPullProgress(0);
    }
  };

  const isRibbonVisible = phase !== 'unwrapped';
  const bowStretch = phase === 'wrapped' ? 1 + pullProgress * 0.42 : 1.56;
  const bowSquashY = phase === 'wrapped' ? 1 - pullProgress * 0.22 : 0.42;
  const ribbonOpacity =
    phase === 'wrapped' ? Math.max(0.45, 1 - pullProgress * 0.35) : 0;

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center px-4 sm:px-6 py-20">
      <div className="w-full max-w-[920px] mx-auto flex flex-col items-center">
        <p className="font-label text-ink-muted mb-6 text-center">
          your birthday invitation
        </p>

        {/* 3D Book Flip Stage (perspective 1600px, rotateY 900ms) */}
        <div className="book-stage w-full max-w-[760px] relative">
          <div className="relative min-h-[490px] sm:min-h-[520px] w-full">
            {/* INSIDE RIGHT SPREAD (revealed when the front cover flips open) */}
            <div
              className="diary-card stitched-inset w-full min-h-[490px] sm:min-h-[520px] p-7 sm:p-11 flex flex-col justify-between gap-6"
              style={{ backgroundColor: '#FBF5EA' }}
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-7 items-center my-auto">
                <div className="md:col-span-6 space-y-4 text-left">
                  <p className="font-label text-terracotta">
                    the opening page
                  </p>
                  <h2
                    className="font-display-tight text-ink"
                    style={{ fontSize: 'clamp(2rem, 4vw, 3rem)' }}
                  >
                    From me to <PencilCircleWord>you.</PencilCircleWord>
                  </h2>
                  <p className="font-hand text-2xl text-ink-soft leading-snug">
                    Aaj tumhare liye har woh chhoti yaad samet ke rakhi hai jo mere dil ke sabse kareeb hai.
                  </p>
                  <div className="pt-2 space-y-1 font-mono text-xs text-ink-muted">
                    <div>{days.toLocaleString()} days of us · since {formatPrettyDate(data.togetherDate)}</div>
                    <div>birthday edition · {birthdayLabel}</div>
                  </div>
                </div>

                <div className="md:col-span-6 flex justify-center">
                  <div className="relative polaroid-frame pb-4 -rotate-1">
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <WashiTapeStrip color="rose" rotate={-4} />
                    </div>
                    <SafeImage
                      src={GENERATED_ASSETS.heroCouple}
                      alt="Gouache illustration of a couple forehead to forehead"
                      fallbackLabel="Illustration unavailable"
                      loading="eager"
                      className="w-full max-w-[290px] rounded-[4px] blend-paper object-cover"
                    />
                    <p className="mt-2.5 text-center font-hand text-xl text-ink-soft">
                      {data.herName} &amp; {data.yourName}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-5 border-t border-dashed border-[#3a2a24]/18 flex flex-wrap items-center justify-between gap-4">
                <span className="font-label text-ink-muted">
                  turn the page · our story awaits
                </span>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      diaryAudio.playPaperRustle();
                      setOpened(false);
                    }}
                    className="linen-btn text-xs py-2 px-3.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Close cover</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      diaryAudio.playPaperRustle();
                      setScene(0);
                    }}
                    className="linen-btn text-xs py-2 px-3.5"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Lock again</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      diaryAudio.playPaperRustle();
                      onEnterStory();
                    }}
                    className="cloth-btn text-xs py-2 px-4"
                  >
                    <span>Begin reading</span>
                  </button>
                </div>
              </div>
            </div>

            {/* FRONT COVER LAYER (Wrapped Gift Ribbon -> Crack Seal -> 3D Book Flip!) */}
            <div
              className={`book-cover-3d absolute inset-0 z-20 ${opened ? 'is-open pointer-events-none' : ''}`}
            >
              {/* Front Face: Torn Ticket + Gift-Wrapped Ribbon */}
              <div
                className="book-face absolute inset-0 rounded-[24px] p-6 sm:p-10 flex flex-col items-center justify-between linen-weave overflow-hidden"
                style={{
                  backgroundColor: '#F3E8D5',
                  boxShadow:
                    '-6px 0 0 #CBB496, 0 1px 1px rgba(58,42,36,0.08), 0 14px 28px -10px rgba(58,42,36,0.24), 0 32px 64px -16px rgba(58,42,36,0.26)',
                }}
              >
                <div
                  className="absolute inset-3 rounded-[18px] pointer-events-none"
                  style={{ border: '1.5px dashed rgba(120,92,70,0.34)' }}
                  aria-hidden="true"
                />

                <SparkleBurst
                  active={showUnwrapSparkles}
                  reducedMotion={prefersReducedMotion}
                />

                <FlowerBorderStrip className="max-w-md opacity-70" />

                {/* Torn vintage ticket stub underneath the satin ribbon */}
                <motion.div
                  initial={{ opacity: 0, y: 18, rotate: -1.8 }}
                  animate={{
                    opacity: phase === 'wrapped' ? 0.88 : 1,
                    y: 0,
                    rotate: -1.5,
                    scale: phase === 'unwrapped' ? 1 : 0.985,
                  }}
                  transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  className="relative w-full max-w-[540px]"
                >
                  <div className="hidden sm:block absolute -top-3.5 left-10 z-20">
                    <WashiTapeStrip color="honey" rotate={-9} />
                  </div>
                  <div className="hidden sm:block absolute -top-3.5 right-10 z-20">
                    <WashiTapeStrip color="rose" rotate={8} />
                  </div>

                  <div className="ticket-stub px-7 py-6 sm:px-9 sm:py-7 border border-[#3a2a24]/16 flex flex-col sm:flex-row items-center gap-5 sm:gap-7">
                    <div className="flex flex-col items-center sm:items-start text-center sm:text-left flex-1">
                      <span className="font-label text-terracotta tracking-[0.2em]">
                        admit one · {data.herName || 'you'} · today
                      </span>
                      <h1
                        className="font-display-tight text-ink mt-2"
                        style={{ fontSize: 'clamp(1.75rem, 3.6vw, 2.55rem)' }}
                      >
                        A quiet birthday walk through <PencilCircleWord>us</PencilCircleWord>
                      </h1>
                      <p className="font-hand text-2xl text-ink-soft mt-3 leading-snug">
                        &ldquo;Chai garam hai, diary khuli hai — aaram se padhna.&rdquo;
                      </p>
                      <span className="font-mono text-[11px] text-ink-muted mt-3">
                        seat: right next to {data.yourName || 'me'} · valid forever
                      </span>
                    </div>

                    {/* Perforated tear divider */}
                    <div
                      className="hidden sm:flex flex-col items-center justify-between self-stretch py-1 px-1 border-l-2 border-dashed border-[#3a2a24]/20"
                      aria-hidden="true"
                    >
                      <PressedFlowerBloom type="daisy" size={44} bloomed />
                      <StickerIcon name="chai" size={28} />
                      <span className="font-mono text-[10px] text-ink-muted tracking-widest [writing-mode:vertical-rl] rotate-180">
                        no. 01 · birthday
                      </span>
                    </div>
                  </div>
                </motion.div>

                {/* Wrapped silk ribbon bands + bow + wax seal overlay (unwraps with tension & release) */}
                <AnimatePresence>
                  {isRibbonVisible && (
                    <motion.div
                      key="gift-ribbon-wrap"
                      initial={{ opacity: 1 }}
                      exit={{ opacity: 0, transition: { duration: 0.35 } }}
                      className="absolute inset-0 z-30 flex flex-col items-center justify-center pointer-events-none"
                    >
                      {/* Soft warm parchment veil over wrapped state */}
                      <motion.div
                        animate={{
                          opacity: phase === 'wrapped' ? 0.22 * (1 - pullProgress * 0.5) : 0,
                        }}
                        className="absolute inset-0 bg-[#EFE2CE]"
                        aria-hidden="true"
                      />

                      {/* Vertical silk ribbon strap sliding away smoothly */}
                      <motion.div
                        animate={{
                          y:
                            phase === 'wrapped'
                              ? pullProgress * 36
                              : -280,
                          scaleX: phase === 'wrapped' ? 1 - pullProgress * 0.14 : 0.65,
                          opacity: ribbonOpacity,
                        }}
                        transition={
                          isDraggingRibbon
                            ? { duration: 0.04 }
                            : { duration: 0.62, ease: [0.22, 1, 0.36, 1] }
                        }
                        className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-6 sm:w-7"
                        style={{
                          background:
                            'linear-gradient(90deg, #B56272 0%, #DF9AA7 45%, #B56272 100%)',
                          boxShadow: '0 4px 14px rgba(58,42,36,0.2)',
                        }}
                        aria-hidden="true"
                      >
                        <div className="absolute inset-y-0 left-1 border-l border-dashed border-[#FFF7EC]/40" />
                        <div className="absolute inset-y-0 right-1 border-r border-dashed border-[#FFF7EC]/40" />
                      </motion.div>

                      {/* Horizontal silk ribbon strap loosening & sliding left/right */}
                      <motion.div
                        animate={{
                          x:
                            phase === 'wrapped'
                              ? pullProgress * -24
                              : -240,
                          scaleY: phase === 'wrapped' ? 1 - pullProgress * 0.18 : 0.5,
                          opacity: ribbonOpacity,
                        }}
                        transition={
                          isDraggingRibbon
                            ? { duration: 0.04 }
                            : { duration: 0.58, ease: [0.22, 1, 0.36, 1] }
                        }
                        className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-6 sm:h-7"
                        style={{
                          background:
                            'linear-gradient(180deg, #B56272 0%, #DF9AA7 48%, #B56272 100%)',
                          boxShadow: '0 6px 16px rgba(58,42,36,0.2)',
                        }}
                        aria-hidden="true"
                      >
                        <div className="absolute inset-x-0 top-1 border-t border-dashed border-[#FFF7EC]/40" />
                        <div className="absolute inset-x-0 bottom-1 border-b border-dashed border-[#FFF7EC]/40" />
                      </motion.div>

                      {/* Center interactive Bow + Burgundy Wax Seal + Draggable Silk Pull Tail */}
                      <div className="relative z-20 flex flex-col items-center pointer-events-auto">
                        {/* Interactive ribbon pull container */}
                        <div
                          onPointerDown={handleRibbonPointerDown}
                          onPointerMove={handleRibbonPointerMove}
                          onPointerUp={handleRibbonPointerEnd}
                          onPointerCancel={handleRibbonPointerEnd}
                          className="relative flex flex-col items-center cursor-grab active:cursor-grabbing touch-none select-none p-2"
                          role="button"
                          tabIndex={0}
                          aria-label="Pull or drag the silk ribbon to unwrap your diary"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              completeRibbonUnwrap();
                            }
                          }}
                        >
                          {/* Unraveling double silk bow */}
                          <motion.svg
                            viewBox="0 0 220 110"
                            className="w-48 sm:w-56 h-24 sm:h-28 overflow-visible drop-shadow-[0_8px_14px_rgba(58,42,36,0.22)]"
                            animate={{
                              scaleX: bowStretch,
                              scaleY: bowSquashY,
                              y: phase === 'wrapped' ? pullProgress * 14 : -18,
                              opacity: phase === 'wrapped' ? 1 : 0,
                            }}
                            transition={
                              isDraggingRibbon
                                ? { duration: 0.04 }
                                : { type: 'spring', stiffness: 220, damping: 18 }
                            }
                            aria-hidden="true"
                          >
                            {/* Left ribbon tail */}
                            <motion.path
                              d="M102 52 C82 72, 62 90, 44 104 L62 106 C76 92, 92 74, 106 56 Z"
                              fill="#C57483"
                              stroke="#9E5160"
                              strokeWidth="1.2"
                              animate={{
                                rotate: phase === 'wrapped' ? -pullProgress * 18 : -32,
                                x: phase === 'wrapped' ? -pullProgress * 12 : -26,
                              }}
                            />
                            {/* Right pullable ribbon tail extending slightly further */}
                            <motion.path
                              d="M118 52 C138 72, 160 92, 178 106 L158 108 C144 92, 128 74, 114 56 Z"
                              fill="#C57483"
                              stroke="#9E5160"
                              strokeWidth="1.2"
                              animate={{
                                rotate: phase === 'wrapped' ? pullProgress * 22 : 34,
                                y: phase === 'wrapped' ? pullProgress * 16 : 24,
                              }}
                            />
                            {/* Left bow loop */}
                            <motion.path
                              d="M104 48 C68 12, 22 24, 34 54 C44 74, 82 62, 104 52 Z"
                              fill="#D98E9B"
                              stroke="#9E5160"
                              strokeWidth="1.4"
                              animate={{
                                scaleX: phase === 'wrapped' ? 1 + pullProgress * 0.14 : 1.35,
                                x: phase === 'wrapped' ? -pullProgress * 10 : -28,
                              }}
                            />
                            {/* Right bow loop */}
                            <motion.path
                              d="M116 48 C152 12, 198 24, 186 54 C176 74, 138 62, 116 52 Z"
                              fill="#D98E9B"
                              stroke="#9E5160"
                              strokeWidth="1.4"
                              animate={{
                                scaleX: phase === 'wrapped' ? 1 + pullProgress * 0.14 : 1.35,
                                x: phase === 'wrapped' ? pullProgress * 10 : 28,
                              }}
                            />
                          </motion.svg>

                          {/* Hand-stamped burgundy wax seal underneath the bow knot */}
                          <motion.div
                            animate={
                              phase === 'sealCrack'
                                ? { scale: [1, 1.15, 0.85], rotate: [0, -8, 12], opacity: [1, 1, 0] }
                                : phase === 'untying'
                                ? { scale: 1.08, y: 0 }
                                : { scale: 1 - pullProgress * 0.06, y: pullProgress * 4 }
                            }
                            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                            className="-mt-14 w-16 h-16 rounded-full flex items-center justify-center border border-[#421A22]/40 shadow-lg relative"
                            style={{
                              background:
                                'radial-gradient(circle at 32% 28%, #B25D6A 0%, #7A3E48 64%, #52242C 100%)',
                              boxShadow:
                                '0 8px 18px -4px rgba(58,42,36,0.42), inset 0 2px 3px rgba(255,236,240,0.28)',
                            }}
                          >
                            <div className="absolute inset-1.5 rounded-full border border-dashed border-[#FFF4E6]/35 pointer-events-none" />
                            <Sparkles className="w-5 h-5 text-[#FFF7EC]/90" />
                            {phase === 'sealCrack' && (
                              <motion.svg
                                viewBox="0 0 48 48"
                                initial={{ opacity: 0, scale: 0.5 }}
                                animate={{ opacity: 1, scale: 1.15 }}
                                className="absolute inset-0 w-full h-full pointer-events-none"
                              >
                                <path
                                  d="M24 6 L20 20 L29 26 L22 42"
                                  stroke="#FFF7EC"
                                  strokeWidth="2.2"
                                  fill="none"
                                  strokeLinecap="round"
                                />
                              </motion.svg>
                            )}
                          </motion.div>
                        </div>

                        {/* Clear tactile prompt + single-tap fallback button (min-h 44px) */}
                        {phase === 'wrapped' && (
                          <motion.div
                            animate={{ y: pullProgress * 8 }}
                            className="mt-4 flex flex-col items-center gap-1.5"
                          >
                            <button
                              type="button"
                              onClick={completeRibbonUnwrap}
                              className="cloth-btn text-sm px-6 py-2.5 min-h-[44px]"
                            >
                              <span>
                                {isDraggingRibbon && pullProgress > 0.1
                                  ? `Pulling ribbon… ${Math.round(pullProgress * 100)}%`
                                  : 'Pull ribbon to unwrap'}
                              </span>
                            </button>
                            <span className="font-hand text-lg text-ink bg-[#FBF5EA]/90 px-3 py-0.5 rounded-md border border-[#3a2a24]/12 shadow-xs">
                              drag the bow or tap to untie
                            </span>
                          </motion.div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Primary CTA cloth tag button (becomes active once unwrapped) */}
                <div className="relative z-10 flex flex-col items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleOpenDiary}
                    disabled={phase !== 'unwrapped'}
                    className={`cloth-btn text-base px-8 py-3.5 min-h-[44px] transition-opacity duration-300 ${
                      phase === 'unwrapped' ? 'opacity-100' : 'opacity-0 pointer-events-none'
                    }`}
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>Open the diary</span>
                  </button>
                  <span
                    className={`font-mono text-[11px] text-ink-muted transition-opacity duration-300 ${
                      phase === 'unwrapped' ? 'opacity-100' : 'opacity-0'
                    }`}
                  >
                    {data.soundtrack?.enabled !== false &&
                    ((data.soundtrack?.source === 'custom' && data.soundtrack.customUrl) ||
                      data.music !== 'none')
                      ? 'music begins when you turn the cover'
                      : 'sound effects ready'}
                  </span>
                </div>
              </div>

              {/* Back Face (inside left cover visible while rotating open) */}
              <div
                className="book-face book-face-back absolute inset-0 rounded-[24px] p-8 flex flex-col items-center justify-center text-center"
                style={{
                  backgroundColor: '#EFE4D0',
                  boxShadow: 'inset -12px 0 24px rgba(58,42,36,0.12)',
                }}
                aria-hidden="true"
              >
                <PressedFlowerBloom type="cosmos" size={64} bloomed />
                <p className="font-signature text-5xl text-ink mt-4">
                  {data.herName} &amp; {data.yourName}
                </p>
                <p className="font-label text-ink-muted mt-3">
                  ex libris · pressed between pages
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
