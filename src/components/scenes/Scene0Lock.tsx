import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Lock, LockOpen, Delete, CornerDownLeft } from 'lucide-react';
import { useDiary } from '../../context/DiaryContext';
import { useLive } from '../../context/LiveContext';
import { useTimeoutRegistry } from '../../hooks/useTimeoutRegistry';
import { diaryAudio } from '../../utils/audio';
import { emitCompanion } from '../../utils/companionEvents';
import {
  PencilCircleWord,
  PressedFlowerBloom,
  WashiTapeStrip,
} from '../illustrations/HandDrawnSVGs';

const WRONG_LINES = [
  'Clasp atka raha — shayad ek digit idhar-udhar!',
  'Close tha yaar… thoda aur socho.',
  'Bagal wala clue note padho chupke se.',
  'Lo, doosra rescue clue bhi khul gaya!',
];

interface Scene0LockProps {
  onUnlock: () => void;
}

export const Scene0Lock: React.FC<Scene0LockProps> = ({ onUnlock }) => {
  const { data, prefersReducedMotion } = useDiary();
  const { isCloudGuest, guestPinVerified, unlockCloudGuestPin } = useLive();
  const targetPin = (data.pin || '').padEnd(data.pinLength, '0').slice(0, data.pinLength);

  const [digits, setDigits] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [wrongMsg, setWrongMsg] = useState('');
  const [rattling, setRattling] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const checkingRef = useRef(false);
  const { schedule } = useTimeoutRegistry();

  // Subtle physical diary tilt following pointer
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-3, 3]), { stiffness: 120, damping: 20 });
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [2.4, -2.4]), { stiffness: 120, damping: 20 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - rect.left) / rect.width - 0.5);
    my.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleMouseLeave = () => {
    mx.set(0);
    my.set(0);
  };

  const triggerUnlock = useCallback(() => {
    setUnlocked(true);
    setWrongMsg('');
    diaryAudio.playBrassUnlock();
    schedule(() => diaryAudio.playRibbonSlide(), 110);
    emitCompanion({
      expression: 'happy',
      eventKey: 'correctPin',
      hopToCenter: true,
    });
    schedule(() => diaryAudio.playChime(), 240);

    if (!prefersReducedMotion) {
      void confetti({
        particleCount: 44,
        spread: 80,
        startVelocity: 26,
        origin: { x: 0.45, y: 0.46 },
        colors: ['#D98E9B', '#E3B04B', '#8FA68A', '#C4694A', '#FFF8EC'],
        scalar: 0.92,
        ticks: 165,
        gravity: 0.66,
      });
    }

    schedule(() => {
      onUnlock();
    }, prefersReducedMotion ? 420 : 1120);
  }, [onUnlock, prefersReducedMotion, schedule]);

  const checkPin = useCallback(
    async (code: string) => {
      if (unlocked || checkingRef.current || code.length !== data.pinLength) return;
      checkingRef.current = true;

      let matched = false;
      let serverError = '';
      if (isCloudGuest && !guestPinVerified) {
        const res = await unlockCloudGuestPin(code);
        matched = res.ok;
        serverError = res.error ?? '';
      } else {
        matched = code === targetPin;
      }

      if (matched) {
        triggerUnlock();
      } else {
        diaryAudio.playRattle();
        setAttempts((prev) => {
          const next = prev + 1;
          setWrongMsg(serverError || WRONG_LINES[(next - 1) % WRONG_LINES.length]);
          return next;
        });
        emitCompanion({
          expression: 'confused',
          eventKey: 'wrongPin',
        });
        setRattling(true);
        schedule(() => {
          setRattling(false);
          setDigits('');
          checkingRef.current = false;
        }, 440);
      }
    },
    [data.pinLength, guestPinVerified, isCloudGuest, schedule, targetPin, triggerUnlock, unlockCloudGuestPin, unlocked],
  );

  const pushDigit = useCallback(
    (d: string) => {
      if (unlocked || rattling || checkingRef.current) return;
      setDigits((prev) => {
        if (prev.length >= data.pinLength) return prev;
        diaryAudio.playLatchClick();
        const next = prev + d;
        if (next.length === data.pinLength) {
          schedule(() => { void checkPin(next); }, 130);
        }
        return next;
      });
    },
    [checkPin, data.pinLength, rattling, schedule, unlocked],
  );

  const popDigit = useCallback(() => {
    if (unlocked || rattling) return;
    diaryAudio.playTick();
    setDigits((prev) => prev.slice(0, -1));
  }, [rattling, unlocked]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key >= '0' && e.key <= '9') {
        pushDigit(e.key);
      } else if (e.key === 'Backspace') {
        popDigit();
      } else if (e.key === 'Enter' && digits.length === data.pinLength) {
        void checkPin(digits);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [checkPin, data.pinLength, digits, popDigit, pushDigit]);

  const keypadKeys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div
      className="min-h-screen w-full flex flex-col items-center justify-center px-4 sm:px-6 py-20"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <div className="w-full max-w-[880px] mx-auto flex flex-col items-center">
        <p className="font-label text-ink-muted mb-7 text-center">
          private birthday keepsake
        </p>

        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left: Minimal Handbound Linen Diary Cover */}
          <div className="lg:col-span-7 flex justify-center" style={{ perspective: '1200px' }}>
            <motion.section
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              style={prefersReducedMotion ? undefined : { rotateX, rotateY, transformStyle: 'preserve-3d' }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="relative w-full max-w-[460px] rounded-[22px] px-7 py-10 sm:px-11 sm:py-12 flex flex-col items-center text-center linen-weave"
              data-cover="diary"
            >
              {/* Single crisp deckled page stack peeking cleanly at right edge */}
              <div
                className="pointer-events-none absolute -right-1.5 top-3.5 bottom-3.5 w-3 rounded-r-[14px] border border-[#3a2a24]/14"
                style={{
                  background:
                    'repeating-linear-gradient(90deg, #FBF6ED 0px, #FBF6ED 2px, #E9DCC8 2px, #E9DCC8 3px)',
                }}
                aria-hidden="true"
              />

              {/* Aged warm linen book board */}
              <div
                className="absolute inset-0 rounded-[22px] pointer-events-none"
                style={{
                  backgroundColor: '#F3E7D4',
                  backgroundImage:
                    'radial-gradient(ellipse at 24% 18%, rgba(255,252,246,0.55), transparent 58%), linear-gradient(90deg, rgba(110,80,58,0.1) 0%, rgba(110,80,58,0.02) 7%, transparent 13%)',
                  boxShadow:
                    'inset 0 1px 0 rgba(255,252,246,0.82), 0 1px 2px rgba(58,42,36,0.08), 0 18px 36px -14px rgba(58,42,36,0.22)',
                  border: '1px solid rgba(90,66,48,0.2)',
                }}
                aria-hidden="true"
              />

              {/* Subtle hand-bound spine crease */}
              <div
                className="pointer-events-none absolute inset-y-4 left-5 sm:left-6 w-px bg-[#7a563e]/15"
                aria-hidden="true"
              />

              {/* Fine cream perimeter stitch */}
              <div
                className="absolute inset-3 rounded-[16px] pointer-events-none border border-dashed border-[#7a563e]/34"
                aria-hidden="true"
              />

              {/* One quiet pressed corner bloom */}
              <div
                className="pointer-events-none absolute bottom-5 right-5 z-10 opacity-55 rotate-12"
                aria-hidden="true"
              >
                <PressedFlowerBloom type="lavender" size={32} bloomed />
              </div>

              {/* Minimal linen twine clasp + small hand-stamped wax seal */}
              <div className="relative z-10 w-full flex items-center justify-center mb-6">
                <motion.div
                  animate={
                    unlocked
                      ? { scaleX: 0.35, opacity: 0 }
                      : { scaleX: 1, opacity: 0.65 }
                  }
                  transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-none w-36 h-px border-t border-dashed border-[#7a563e]/45"
                  aria-hidden="true"
                />
                <motion.div
                  animate={
                    rattling
                      ? { x: [0, -8, 8, -5, 5, 0] }
                      : unlocked
                      ? { scale: 1.08, rotate: 10 }
                      : { scale: 1, x: 0, rotate: 0 }
                  }
                  transition={{
                    duration: rattling ? 0.42 : 0.48,
                    ease: rattling ? 'easeInOut' : [0.22, 1, 0.36, 1],
                  }}
                  className="absolute w-13 h-13 rounded-full flex items-center justify-center border border-[#421A22]/28"
                  style={{
                    background: unlocked
                      ? 'radial-gradient(circle at 34% 30%, #A9BE9F 0%, #5E7459 74%, #455741 100%)'
                      : 'radial-gradient(circle at 34% 30%, #B25D6A 0%, #7A3E48 68%, #54242C 100%)',
                    boxShadow:
                      '0 5px 12px -4px rgba(58,42,36,0.34), inset 0 1px 2px rgba(255,244,238,0.28)',
                  }}
                >
                  <span
                    className="absolute inset-1 rounded-full border border-dashed border-[#FFF6EB]/35 pointer-events-none"
                    aria-hidden="true"
                  />
                  {unlocked ? (
                    <LockOpen className="w-5 h-5 text-[#FFF8EE]" />
                  ) : (
                    <Lock className="w-4 h-4 text-[#FFF8EE]" />
                  )}
                </motion.div>
              </div>

              {/* Clean unadorned typographic cover title */}
              <div className="relative z-10 mt-2 max-w-[340px]">
                <h1
                  className="font-display-tight text-ink"
                  style={{ fontSize: 'clamp(2rem, 4.2vw, 2.85rem)' }}
                >
                  For <PencilCircleWord>{data.herName || 'you'}</PencilCircleWord>
                </h1>
                <p className="mt-2.5 font-hand text-[1.45rem] text-ink-soft leading-snug">
                  Kept by {data.yourName || 'me'} · {data.pinLength}-digit clasp
                </p>
              </div>

              {/* Quiet hand-stitched passcode slots */}
              <div
                className="relative z-10 mt-8 flex items-center justify-center gap-3"
                aria-label={`Enter ${data.pinLength}-digit passcode`}
              >
                {Array.from({ length: data.pinLength }).map((_, idx) => {
                  const filled = idx < digits.length;
                  const active = idx === digits.length && !unlocked;
                  return (
                    <motion.div
                      key={idx}
                      animate={filled ? { scale: [1, 1.14, 1] } : { scale: 1 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                      className={`w-11 h-12 sm:w-12 sm:h-13 rounded-[12px] flex items-center justify-center border transition-all ${
                        unlocked
                          ? 'bg-[#8FA68A]/22 border-sage-deep/45'
                          : active
                          ? 'bg-[#FFFDF9] border-terracotta shadow-[0_0_0_3px_rgba(196,105,74,0.14)]'
                          : filled
                          ? 'bg-[#FBF5EA] border-[#3a2a24]/24'
                          : 'bg-[#EADBC5]/55 border-[#3a2a24]/14'
                      }`}
                    >
                      {filled ? (
                        <motion.span
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          className={`w-2.5 h-2.5 rounded-full ${
                            unlocked ? 'bg-sage-deep' : 'bg-terracotta'
                          }`}
                        />
                      ) : (
                        <span className="w-1 h-1 rounded-full bg-[#3a2a24]/22" />
                      )}
                    </motion.div>
                  );
                })}
              </div>

              {/* Single quiet feedback line */}
              <div className="relative z-10 mt-5 min-h-[28px] flex items-center justify-center">
                <AnimatePresence mode="wait">
                  {unlocked ? (
                    <motion.p
                      key="ok"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="font-hand text-2xl text-sage-deep"
                    >
                      Clasp khul gaya — welcome inside.
                    </motion.p>
                  ) : wrongMsg ? (
                    <motion.p
                      key={wrongMsg}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="font-hand text-xl text-terracotta"
                    >
                      {wrongMsg}
                    </motion.p>
                  ) : (
                    <p className="font-mono text-[11px] text-ink-muted">
                      tap the numbers or type on your keyboard
                    </p>
                  )}
                </AnimatePresence>
              </div>
            </motion.section>
          </div>

          {/* Right: Quiet Pinned Clue Slip + Minimal Paper Keypad */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-5 flex flex-col items-center gap-4"
          >
            {/* Clue 1 on calm cream paper slip */}
            <div className="relative w-full max-w-[300px] rounded-[14px] bg-[#FAF3E6] px-5 pt-5 pb-4 border border-[#3a2a24]/12 shadow-[0_8px_18px_-10px_rgba(58,42,36,0.18)] -rotate-[0.6deg]">
              <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 opacity-85">
                <WashiTapeStrip color="honey" rotate={-3} />
              </div>
              <p className="font-label text-ink-muted mb-1">clue 01</p>
              <p className="font-hand text-[1.42rem] leading-snug text-ink">
                {data.hint1 || 'A special date only we remember.'}
              </p>
            </div>

            {/* Clue 2 unfolds gently after 3 wrong tries */}
            <AnimatePresence>
              {attempts >= 3 && (
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                  className="relative w-full max-w-[300px] rounded-[14px] bg-[#F7E8EA] px-5 py-4 border border-[#7a3e48]/18 shadow-[0_8px_18px_-10px_rgba(58,42,36,0.16)] rotate-[0.8deg]"
                >
                  <p className="font-label text-[#7a3e48] mb-1">rescue clue</p>
                  <p className="font-hand text-[1.36rem] leading-snug text-ink">
                    {data.hint2 || (isCloudGuest ? 'Ask the sender for a tiny extra clue.' : `Try typing ${targetPin}.`)}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Minimal Stitched Paper Keypad */}
            <div className="relative w-full max-w-[300px] rounded-[20px] bg-[#FBF6ED] p-4 sm:p-5 border border-[#3a2a24]/12 shadow-[0_12px_28px_-14px_rgba(58,42,36,0.2)]">
              <div
                className="pointer-events-none absolute inset-2 rounded-[14px] border border-dashed border-[#7a563e]/26"
                aria-hidden="true"
              />
              <div className="relative z-10 grid grid-cols-3 gap-2">
                {keypadKeys.map((k) => (
                  <motion.button
                    key={k}
                    type="button"
                    whileTap={{ scale: 0.95, y: 1 }}
                    onClick={() => pushDigit(k)}
                    className="h-12 w-full rounded-[11px] bg-[#F4EBD9]/85 hover:bg-[#FFFDF8] border border-[#3a2a24]/12 shadow-[0_1px_0_rgba(58,42,36,0.1)] font-mono text-[17px] font-medium text-ink tabular-nums flex items-center justify-center transition-colors cursor-pointer"
                  >
                    {k}
                  </motion.button>
                ))}
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95, y: 1 }}
                  onClick={popDigit}
                  aria-label="Backspace"
                  className="h-12 w-full rounded-[11px] bg-[#EFE4D1]/70 hover:bg-[#F8EFE0] border border-[#3a2a24]/10 text-ink-soft hover:text-ink flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Delete className="w-4 h-4" />
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95, y: 1 }}
                  onClick={() => pushDigit('0')}
                  className="h-12 w-full rounded-[11px] bg-[#F4EBD9]/85 hover:bg-[#FFFDF8] border border-[#3a2a24]/12 shadow-[0_1px_0_rgba(58,42,36,0.1)] font-mono text-[17px] font-medium text-ink tabular-nums flex items-center justify-center transition-colors cursor-pointer"
                >
                  0
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95, y: 1 }}
                  onClick={() => { void checkPin(digits); }}
                  aria-label="Unlock diary"
                  className="h-12 w-full rounded-[11px] bg-[#C4694A] hover:bg-[#CA6E4F] text-[#FDF8F0] border border-[#95482E]/35 shadow-[0_1px_0_#95482E] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <CornerDownLeft className="w-4 h-4" />
                </motion.button>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
};
