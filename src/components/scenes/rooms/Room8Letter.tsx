import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { RotateCw } from 'lucide-react';
import { useDiary } from '../../../context/DiaryContext';
import { useLive } from '../../../context/LiveContext';
import { GENERATED_ASSETS } from '../../../types/diary';
import { diaryAudio } from '../../../utils/audio';
import { emitCompanion } from '../../../utils/companionEvents';
import { SafeImage } from '../../ui/SafeImage';
import {
  PencilCircleWord,
  PressedFlowerBloom,
  WashiTapeStrip,
} from '../../illustrations/HandDrawnSVGs';
import { FloatingPetalAccent } from '../../illustrations/MagicalDetails';
import { RoomFrame, fireRoomSparkle } from './RoomFrame';

interface Room8LetterProps {
  onBack: () => void;
  onNext: () => void;
}

export const Room8Letter: React.FC<Room8LetterProps> = ({ onBack, onNext }) => {
  const { data, prefersReducedMotion } = useDiary();
  const { reportGuestActivity } = useLive();
  const [opened, setOpened] = useState(false);
  const [typedCount, setTypedCount] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [handwritingMode, setHandwritingMode] = useState<'serif' | 'ink'>('serif');
  const letterMoodTimerRef = useRef<number | null>(null);
  const rustleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (letterMoodTimerRef.current) window.clearTimeout(letterMoodTimerRef.current);
      if (rustleTimerRef.current) window.clearTimeout(rustleTimerRef.current);
    };
  }, []);

  const fullText =
    data.letter.trim().length > 0
      ? data.letter
      : `Happy Birthday ${data.herName || 'you'} — every moment together has been my favourite story.`;

  useEffect(() => {
    if (!opened) return;
    if (prefersReducedMotion) {
      setTypedCount(fullText.length);
      return;
    }
    if (typedCount >= fullText.length) return;
    const t = window.setTimeout(() => {
      setTypedCount((c) => Math.min(fullText.length, c + 4));
    }, 18);
    return () => window.clearTimeout(t);
  }, [fullText.length, opened, prefersReducedMotion, typedCount]);

  const handleBreakSeal = () => {
    if (opened) return;
    diaryAudio.playWaxCrack();
    if (rustleTimerRef.current) window.clearTimeout(rustleTimerRef.current);
    rustleTimerRef.current = window.setTimeout(() => diaryAudio.playPaperRustle(), 110);
    if (!prefersReducedMotion) {
      void confetti({
        particleCount: 22,
        spread: 56,
        startVelocity: 20,
        origin: { x: 0.5, y: 0.52 },
        colors: ['#7A3E48', '#C4694A', '#D98E9B', '#E3B04B'],
        scalar: 0.82,
      });
    }
    setOpened(true);
    fireRoomSparkle(prefersReducedMotion);
    emitCompanion({ expression: 'surprised', eventKey: 'envelopeOpen' });
    reportGuestActivity('letter_opened', 8);
    if (letterMoodTimerRef.current) window.clearTimeout(letterMoodTimerRef.current);
    letterMoodTimerRef.current = window.setTimeout(() => {
      emitCompanion({ expression: 'crying', eventKey: 'personalLetter' });
    }, 1500);
  };

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const letterChapter = data.chapters?.find((c) => c.key === 'letter');

  return (
    <RoomFrame
      sceneNumber={8}
      chapterLabel={letterChapter?.title || 'the sealed letter'}
      heading={
        <>
          Break the wax <PencilCircleWord color="#7A3E48">seal</PencilCircleWord>
        </>
      }
      instruction={
        opened
          ? 'Read slowly, then turn the letter over for the P.S.'
          : letterChapter?.intro || 'Tap the wax seal to unfold the letter kept inside.'
      }
      bgColor="#F2E4E6"
      completed={opened}
      completionLine="Jo baat samne kehne mein sharm aati hai, woh kagaz pe likh di."
      nextLabel="Start celebration"
      onBack={onBack}
      onNext={onNext}
      nextDisabled={!opened}
    >
      <div className="w-full max-w-[700px] flex flex-col items-center">
        {!opened ? (
          <motion.button
            type="button"
            onClick={handleBreakSeal}
            whileHover={{ scale: 1.02, y: -3, rotate: -0.6 }}
            whileTap={{ scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 250, damping: 22 }}
            className="relative group cursor-pointer max-w-[460px] w-full pt-3"
            aria-label="Break the wax seal to open the letter"
          >
            {/* Subtle folded stationery sheet peeking underneath */}
            <div
              className="absolute inset-x-4 top-0 bottom-5 rounded-[6px] bg-[#fbf5e9] border border-[#7a563e]/20 shadow-md -rotate-2 transition-transform duration-300 group-hover:-rotate-3 group-hover:-translate-y-1"
              aria-hidden="true"
            />
            <div className="relative rounded-[10px] bg-[#fdf8ee] border border-[#7a563e]/16 p-3.5 sm:p-4 shadow-[0_18px_40px_-16px_rgba(58,42,36,0.28)]">
              <div className="overflow-hidden rounded-[6px] bg-[#f6ecdc]">
                <SafeImage
                  src={GENERATED_ASSETS.waxEnvelope}
                  alt="Kraft envelope sealed with wax seal"
                  className="w-full h-auto blend-paper"
                />
              </div>
              <div className="mt-3.5 flex flex-col items-center gap-0.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#7a3e48]/80">
                  sealed for {data.herName || 'you'}
                </span>
                <span className="font-hand text-[1.55rem] text-ink group-hover:text-[#7a3e48] transition-colors">
                  tap the wax seal to unfold
                </span>
              </div>
            </div>
          </motion.button>
        ) : (
          <div className="w-full [perspective:1600px]">
            <motion.div
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: 28, rotateX: -20, scale: 0.96 }
              }
              animate={{
                opacity: 1,
                y: 0,
                rotateX: 0,
                scale: 1,
                rotateY: flipped ? 180 : 0,
              }}
              transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: 'top center' }}
              className="relative w-full min-h-[430px] [transform-style:preserve-3d]"
            >
              {/* Layered backing sheet peeking subtly for physical stationery depth */}
              <div
                className="pointer-events-none hidden sm:block absolute inset-x-3 -bottom-2.5 top-3 rounded-[6px] bg-[#efe3cf] border border-[#7a563e]/16 shadow-md rotate-[1.1deg] [backface-visibility:hidden]"
                aria-hidden="true"
              />

              {/* Front: Vintage Handwritten / Printed Letter */}
              <article className="relative vintage-letter-paper px-6 sm:px-14 py-9 sm:py-12 [backface-visibility:hidden] min-h-[430px] flex flex-col justify-between overflow-visible">
                <FloatingPetalAccent reducedMotion={prefersReducedMotion} count={3} />
                {/* Soft horizontal paper-fold creases from being inside the envelope */}
                <span className="letter-fold-crease top-1/3" aria-hidden="true" />
                <span className="letter-fold-crease top-2/3" aria-hidden="true" />

                <div className="hidden sm:block absolute -top-3.5 left-12 z-10">
                  <WashiTapeStrip color="rose" rotate={-4} />
                </div>

                {/* Small pressed flower tucked gently outside the bottom-right corner */}
                <div
                  className="pointer-events-none hidden sm:block absolute -bottom-5 -right-5 rotate-12 opacity-90"
                  aria-hidden="true"
                >
                  <PressedFlowerBloom type="rose" size={62} bloomed />
                </div>

                <div>
                  {/* Quiet stationery header */}
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pb-5 mb-6 border-b border-[#7a3e48]/14">
                    <span className="font-hand text-[1.75rem] sm:text-[2rem] text-[#7a3e48] leading-none">
                      Dearest {data.herName || 'you'},
                    </span>
                    <div className="flex items-center gap-4">
                      <span className="font-mono text-[10px] tracking-[0.12em] text-ink-muted uppercase">
                        {todayFormatted}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setHandwritingMode((m) => (m === 'serif' ? 'ink' : 'serif'))
                        }
                        className="font-mono text-[10px] tracking-[0.08em] text-[#7a3e48]/80 underline underline-offset-4 hover:text-[#7a3e48] cursor-pointer"
                        aria-label="Switch letter font style"
                      >
                        {handwritingMode === 'serif' ? 'handwritten' : 'classic serif'}
                      </button>
                    </div>
                  </div>

                  {/* Letter prose with generous measure and calm reading rhythm */}
                  <div
                    className={`max-w-[58ch] whitespace-pre-line text-[#3a2a24] ${
                      handwritingMode === 'ink'
                        ? 'font-hand text-[1.5rem] sm:text-[1.68rem] leading-[1.62]'
                        : 'font-display font-normal text-[1.04rem] sm:text-[1.12rem] leading-[1.95] tracking-[0.005em]'
                    }`}
                  >
                    {fullText.slice(0, typedCount)}
                    {typedCount < fullText.length && (
                      <span className="inline-block w-[2px] h-5 bg-[#7a3e48] align-middle ml-0.5 animate-pulse" />
                    )}
                  </div>
                </div>

                {/* Signature & P.S. turn footer */}
                <div className="pt-7 mt-8 border-t border-dashed border-[#7a563e]/22 flex flex-wrap items-end justify-between gap-4">
                  <div className="flex flex-col gap-0.5">
                    {typedCount < fullText.length ? (
                      <button
                        type="button"
                        onClick={() => setTypedCount(fullText.length)}
                        className="font-mono text-xs text-ink-muted underline underline-offset-4 hover:text-[#7a3e48] cursor-pointer"
                      >
                        unfold full letter
                      </button>
                    ) : (
                      <>
                        <span className="font-display italic text-sm text-ink-soft">
                          Always yours,
                        </span>
                        <span className="font-signature text-[2.6rem] sm:text-[3rem] leading-none text-[#7a3e48] mt-1">
                          {data.yourName || 'Yours'}
                        </span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      diaryAudio.playPaperRustle();
                      setFlipped(true);
                    }}
                    className="linen-btn text-xs py-2.5 px-4 min-h-[44px]"
                  >
                    <RotateCw className="w-3.5 h-3.5 text-[#7a3e48]" />
                    <span>Turn for P.S.</span>
                  </button>
                </div>
              </article>

              {/* Back: P.S. Side on matching vintage stationery */}
              <div className="absolute inset-0 vintage-letter-paper px-7 sm:px-14 py-10 [backface-visibility:hidden] [transform:rotateY(180deg)] flex flex-col items-center justify-center text-center gap-5 overflow-hidden">
                <FloatingPetalAccent reducedMotion={prefersReducedMotion} count={3} />
                <span className="letter-fold-crease top-1/3" aria-hidden="true" />
                <span className="letter-fold-crease top-2/3" aria-hidden="true" />

                <span className="font-label text-[#7a3e48]">
                  on the back of the letter
                </span>
                <p className="font-display italic text-2xl sm:text-[1.95rem] text-[#3a2a24] leading-[1.5] max-w-md">
                  &ldquo;{data.ps || 'P.S. Save me the corner slice of cake.'}&rdquo;
                </p>
                <span className="h-px w-12 bg-[#7a3e48]/28" aria-hidden="true" />
                <p className="font-signature text-5xl text-[#7a3e48]">
                  {data.herName} &amp; {data.yourName}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    diaryAudio.playPaperRustle();
                    setFlipped(false);
                  }}
                  className="linen-btn text-xs py-2.5 px-4 mt-2 min-h-[44px]"
                >
                  <RotateCw className="w-3.5 h-3.5 text-[#7a3e48]" />
                  <span>Turn back</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </div>
    </RoomFrame>
  );
};
