import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { MessageSquare, Minus, MessageCircleHeart, PartyPopper } from 'lucide-react';
import { useDiary } from '../../context/DiaryContext';
import { useTimeoutRegistry } from '../../hooks/useTimeoutRegistry';
import type { MascotEventKey, MascotExpression, MascotPosition, MascotSize } from '../../types/diary';
import { diaryAudio } from '../../utils/audio';
import {
  getCompanionStageHidden,
  resolveMascotExpression,
  subscribeCompanion,
  subscribeCompanionHidden,
} from '../../utils/companionEvents';
import { MascotAvatar, type MascotPropMode } from './MascotAvatar';
import { MascotChatDrawer } from './MascotChatDrawer';

const SIZE_CLASSES: Record<MascotSize, string> = {
  small: 'w-[74px] h-[84px] sm:w-[88px] sm:h-[100px]',
  medium: 'w-[98px] h-[112px] sm:w-[124px] sm:h-[140px]',
  large: 'w-[114px] h-[130px] sm:w-[148px] sm:h-[168px]',
};

const POSITION_CLASSES: Record<MascotPosition, string> = {
  'bottom-right': 'bottom-3 right-3 sm:bottom-5 sm:right-5 items-end',
  'bottom-left': 'bottom-3 left-3 sm:bottom-5 sm:left-5 items-start',
  'top-right': 'top-16 right-3 sm:right-5 items-end',
  'top-left': 'top-16 left-3 sm:left-5 items-start',
};

function isFutureBirthday(dateIso: string): boolean {
  if (!dateIso) return false;
  const target = new Date(`${dateIso}T00:00:00`);
  if (Number.isNaN(target.getTime())) return false;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return target.getTime() > today.getTime();
}

function getSceneDefaultExpression(
  mode: string,
  scene: number,
  herBirthday: string
): { expression: MascotExpression; propMode: MascotPropMode; eventKey?: MascotEventKey } {
  if (mode === 'wizard') return { expression: 'idle', propMode: 'wizard' };
  switch (scene) {
    case 0:
      if (isFutureBirthday(herBirthday)) {
        return { expression: 'sleeping', propMode: 'lock', eventKey: 'countdown' };
      }
      return { expression: 'idle', propMode: 'lock' };
    case 1:
      return { expression: 'idle', propMode: 'ticket' };
    case 2:
      return { expression: 'idle', propMode: 'none', eventKey: 'memorySection' };
    case 3:
      return { expression: 'idle', propMode: 'window' };
    case 4:
      return { expression: 'idle', propMode: 'garden' };
    case 5:
      return { expression: 'idle', propMode: 'ribbon' };
    case 6:
      return { expression: 'thinking', propMode: 'quiz', eventKey: 'quizStart' };
    case 7:
      return { expression: 'happy', propMode: 'music' };
    case 8:
      return { expression: 'idle', propMode: 'letter' };
    case 9:
      return { expression: 'idle', propMode: 'none' };
    case 10:
      return { expression: 'celebrating', propMode: 'party' };
    default:
      return { expression: 'idle', propMode: 'none' };
  }
}

export const GiftCompanion: React.FC<{ inPreview?: boolean; hidden?: boolean }> = ({
  inPreview = false,
  hidden = false,
}) => {
  const { mode, scene, data, prefersReducedMotion } = useDiary();
  const mascot = data.mascot;
  const sceneDefaults = useMemo(
    () => getSceneDefaultExpression(mode, scene, data.herBirthday),
    [data.herBirthday, mode, scene]
  );

  const labelName = mascot.name.trim() || `mini ${(data.yourName || 'Me').split(' ')[0]}`;

  const idleLines = useMemo(() => {
    const parsed = (mascot.idleMessages || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    return parsed.length > 0 ? parsed : ['Tap me whenever you want a smile.'];
  }, [mascot.idleMessages]);

  const [expression, setExpression] = useState<MascotExpression>(sceneDefaults.expression);
  const [bubbleText, setBubbleText] = useState<string>('');
  const [minimized, setMinimized] = useState<boolean>(false);
  const [chatOpen, setChatOpen] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [facing, setFacing] = useState<1 | -1>(1);
  const [blinking, setBlinking] = useState<boolean>(false);
  const [popping, setPopping] = useState<boolean>(false);
  const [peeking, setPeeking] = useState<boolean>(false);
  const [walking, setWalking] = useState<boolean>(false);
  const [waving, setWaving] = useState<boolean>(false);
  const [jumping, setJumping] = useState<boolean>(false);
  const [bounceKey, setBounceKey] = useState<number>(0);
  const [heartKey, setHeartKey] = useState<number>(0);
  const [stageHidden, setStageHidden] = useState<boolean>(() => getCompanionStageHidden());

  const lineIdxRef = useRef(0);
  const tapMoodIdxRef = useRef(0);
  const bubbleTimerRef = useRef<number | null>(null);
  const exprTimerRef = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const { schedule } = useTimeoutRegistry();

  const isTopCorner = mascot.position.startsWith('top');
  const isLeftCorner = mascot.position.endsWith('left');

  // Hide speech bubbles if toggled off in dashboard
  useEffect(() => {
    if (!mascot.showBubbles) setBubbleText('');
  }, [mascot.showBubbles]);

  const showBubble = useCallback(
    (text: string, durationMs = 4000) => {
      if (!mascot.showBubbles || !text.trim()) return;
      setBubbleText(text.trim());
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = window.setTimeout(() => setBubbleText(''), durationMs);
    },
    [mascot.showBubbles]
  );

  const setTempExpression = useCallback(
    (nextExpr: MascotExpression, durationMs = 3000) => {
      setExpression(nextExpr);
      if (exprTimerRef.current) window.clearTimeout(exprTimerRef.current);
      if (durationMs > 0) {
        exprTimerRef.current = window.setTimeout(() => {
          setExpression(sceneDefaults.expression);
        }, durationMs);
      }
    },
    [sceneDefaults.expression]
  );

  const firePartyCracker = useCallback(() => {
    diaryAudio.playCrackerPop();
    setPopping(true);
    setHeartKey((k) => k + 1);
    schedule(() => setPopping(false), 560);

    if (!prefersReducedMotion) {
      const rect = rootRef.current?.getBoundingClientRect();
      const ox = rect ? (rect.left + rect.width * 0.5) / window.innerWidth : isLeftCorner ? 0.14 : 0.86;
      const oy = rect ? (rect.top + rect.height * 0.35) / window.innerHeight : isTopCorner ? 0.2 : 0.78;
      void confetti({
        particleCount: 34,
        spread: 68,
        startVelocity: 28,
        origin: { x: Math.max(0.08, Math.min(0.92, ox)), y: Math.max(0.12, Math.min(0.88, oy)) },
        colors: ['#D98E9B', '#E3B04B', '#C4694A', '#8FA68A', '#FFF8EC', '#F2A7B8'],
        scalar: 0.88,
        gravity: 0.68,
        ticks: 150,
      });
    }
  }, [isLeftCorner, isTopCorner, prefersReducedMotion]);

  // Listen to real website events (PIN wrong/right, envelope open, quiz, game complete, letter, cake!)
  useEffect(() => {
    return subscribeCompanion((ev) => {
      if (!mascot.enabled) return;
      const nextExpr = ev.expression ?? resolveMascotExpression(ev.mood);
      const persistLong = nextExpr === 'crying' || nextExpr === 'sleeping' || nextExpr === 'thinking';
      setTempExpression(nextExpr, persistLong ? 0 : 3200);
      setBounceKey((b) => b + 1);

      const configuredMsg = ev.eventKey ? mascot.messages[ev.eventKey] : undefined;
      const finalMsg = ev.silent ? '' : ev.message ?? configuredMsg ?? '';
      if (finalMsg) {
        setMinimized(false);
        showBubble(finalMsg, 4400);
      }

      if (ev.popCracker) {
        setMinimized(false);
        setJumping(true);
        diaryAudio.playBoing();
        schedule(() => setJumping(false), 750);
        firePartyCracker();
      }
      if (ev.hopToCenter) {
        setFacing(isLeftCorner ? 1 : -1);
        setWalking(true);
        diaryAudio.playFootsteps();
        schedule(() => {
          setWalking(false);
          setFacing(1);
        }, 900);
      } else if (nextExpr === 'surprised') {
        diaryAudio.playSurprisePop();
      } else if (nextExpr === 'happy') {
        setWaving(true);
        diaryAudio.playWaveGreeting();
        schedule(() => setWaving(false), 680);
      }
    });
  }, [firePartyCracker, isLeftCorner, mascot.enabled, mascot.messages, schedule, setTempExpression, showBubble]);

  // Sync baseline expression when navigating between chapters (with occasional silence!)
  useEffect(() => {
    if (!mascot.enabled) return;
    if (exprTimerRef.current) window.clearTimeout(exprTimerRef.current);
    setExpression(sceneDefaults.expression);
    setBubbleText('');

    if (minimized || !mascot.showBubbles || mode === 'wizard') return;

    // Occasionally stay quiet so the mascot feels like a gentle companion, not a noisy chatbot
    const shouldStayQuiet =
      mascot.allowSilence &&
      sceneDefaults.eventKey !== 'countdown' &&
      sceneDefaults.eventKey !== 'quizStart' &&
      scene !== 10 &&
      Math.random() < 0.35;

    if (shouldStayQuiet) return;

    const sceneMsg = sceneDefaults.eventKey ? mascot.messages[sceneDefaults.eventKey] : '';
    if (sceneMsg) {
      const t = window.setTimeout(() => showBubble(sceneMsg, 3900), 650);
      return () => window.clearTimeout(t);
    }
  }, [mascot.allowSilence, mascot.enabled, mascot.messages, mascot.showBubbles, minimized, mode, scene, sceneDefaults.eventKey, sceneDefaults.expression, showBubble]);

  // Natural blinking loop (paused when tab is hidden)
  useEffect(() => {
    if (prefersReducedMotion || !mascot.enabled) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setBlinking(true);
      schedule(() => setBlinking(false), 140);
    }, 3600);
    return () => window.clearInterval(id);
  }, [mascot.enabled, prefersReducedMotion, schedule]);

  // Occasional subtle peek-from-corner animation when idle (paused when tab is hidden)
  useEffect(() => {
    if (prefersReducedMotion || !mascot.enabled || minimized || isDragging) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      if (Math.random() > 0.45) {
        setPeeking(true);
        schedule(() => setPeeking(false), 1500);
      }
    }, 24000);
    return () => window.clearInterval(id);
  }, [isDragging, mascot.enabled, minimized, prefersReducedMotion, schedule]);

  useEffect(() => {
    return subscribeCompanionHidden(setStageHidden);
  }, []);

  useEffect(() => {
    return () => {
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
      if (exprTimerRef.current) window.clearTimeout(exprTimerRef.current);
    };
  }, []);

  if (!mascot.enabled || hidden || stageHidden) return null;

  const handleTap = () => {
    if (isDragging) return;
    const nextLine = idleLines[lineIdxRef.current % idleLines.length];
    lineIdxRef.current += 1;
    setHeartKey((k) => k + 1);
    setBounceKey((b) => b + 1);

    if (mode === 'gift' && scene === 10) {
      setTempExpression('celebrating', 2600);
      setJumping(true);
      diaryAudio.playBoing();
      schedule(() => setJumping(false), 750);
      firePartyCracker();
      showBubble(mascot.messages.cakeCutting || nextLine, 4200);
    } else if (expression === 'sleeping') {
      diaryAudio.playSoftSnore();
      schedule(() => diaryAudio.playSurprisePop(), 160);
      setTempExpression('surprised', 2400);
      showBubble(mascot.messages.countdownDone || 'Arre uth gaya!', 3800);
    } else {
      const action = tapMoodIdxRef.current % 3;
      tapMoodIdxRef.current += 1;
      if (action === 0) {
        setWaving(true);
        diaryAudio.playWaveGreeting();
        schedule(() => setWaving(false), 680);
      } else if (action === 1) {
        setJumping(true);
        diaryAudio.playBoing();
        schedule(() => setJumping(false), 680);
      } else {
        diaryAudio.playGiggle();
      }
      setTempExpression('happy', 2000);
      showBubble(nextLine, 3800);
    }
  };

  if (minimized) {
    return (
      <div className={`${inPreview ? 'absolute' : 'fixed'} z-40 flex ${POSITION_CLASSES[mascot.position]}`}>
        <motion.button
          type="button"
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          whileHover={prefersReducedMotion ? undefined : { scale: 1.05 }}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
          onClick={() => {
            diaryAudio.playSurprisePop();
            setMinimized(false);
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#fbf5ea]/95 border border-[#3a2a24]/18 px-3 py-1.5 shadow-md font-hand text-lg text-ink cursor-pointer"
          aria-label={`Show ${labelName}`}
        >
          <MessageCircleHeart className="w-4 h-4 text-terracotta" />
          <span>{labelName}</span>
        </motion.button>
      </div>
    );
  }

  const peekShiftX = peeking ? (isLeftCorner ? -18 : 18) : 0;

  return (
    <motion.div
      ref={rootRef}
      drag={!prefersReducedMotion}
      dragMomentum={false}
      dragElastic={0.12}
      onDragStart={() => {
        setIsDragging(true);
        diaryAudio.playChirp();
      }}
      onDragEnd={() => {
        window.setTimeout(() => setIsDragging(false), 80);
      }}
      animate={{ x: peekShiftX }}
      transition={{ type: 'spring', stiffness: 160, damping: 20 }}
      className={`${inPreview ? 'absolute' : 'fixed'} z-40 flex flex-col ${POSITION_CLASSES[mascot.position]} select-none touch-none pointer-events-none`}
    >
      {/* Centered Diary-Style Shin-chan Chat Modal */}
      <MascotChatDrawer
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        sandboxMode={inPreview}
        inPreview={inPreview}
        headerExpression={expression}
      />

      {/* Speech Bubble placed cleanly above (or below for top corners) */}
      <div className={`pointer-events-auto ${isTopCorner ? 'order-2 mt-2' : 'order-1 mb-2'}`}>
        <AnimatePresence>
          {bubbleText && mascot.showBubbles && !chatOpen && (
            <motion.div
              key={bubbleText}
              initial={{ opacity: 0, y: isTopCorner ? -6 : 8, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: isTopCorner ? -4 : 6, scale: 0.94 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="relative max-w-[190px] sm:max-w-[230px] rounded-[15px] bg-[#fffaf0]/96 border border-[#3a2a24]/16 px-3.5 py-2 shadow-md text-left backdrop-blur-[2px]"
            >
              <p className="font-hand text-[1.08rem] sm:text-[1.16rem] leading-[1.28] text-ink m-0 break-words">
                {bubbleText}
              </p>
              <span
                className={`absolute w-2.5 h-2.5 bg-[#fffaf0] rotate-45 ${
                  isTopCorner
                    ? '-top-[6px] border-l border-t border-[#3a2a24]/16'
                    : '-bottom-[6px] border-r border-b border-[#3a2a24]/16'
                } ${isLeftCorner ? 'left-6' : 'right-6'}`}
                aria-hidden="true"
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Persistent Mascot Container */}
      <div className={`relative flex flex-col items-center group pointer-events-auto ${isTopCorner ? 'order-1' : 'order-2'}`}>
        {/* Tiny hover controls (chat + party pop + tuck away) */}
        <div
          className={`absolute -top-2 z-20 flex items-center gap-1 opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity ${
            isLeftCorner ? '-right-1' : '-left-1'
          }`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              diaryAudio.playTick();
              setChatOpen((v) => !v);
            }}
            aria-label={`Chat with ${labelName}`}
            className={`w-6 h-6 rounded-full shadow-sm flex items-center justify-center border border-[#3a2a24]/20 cursor-pointer ${
              chatOpen
                ? 'bg-terracotta text-[#fffaf2]'
                : 'bg-[#fbf5ea] text-ink-soft hover:text-ink'
            }`}
          >
            <MessageSquare className="w-3 h-3" />
          </button>
          {mode === 'gift' && scene === 10 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setTempExpression('celebrating', 2600);
                firePartyCracker();
                showBubble(mascot.messages.cakeCutting || 'Happy Birthday!', 3200);
              }}
              aria-label="Pop party cracker"
              className="w-6 h-6 rounded-full bg-[#e3b04b] text-[#3a2a24] shadow-sm flex items-center justify-center border border-[#3a2a24]/20 cursor-pointer"
            >
              <PartyPopper className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              diaryAudio.playSoftPop();
              setMinimized(true);
            }}
            aria-label={`Hide ${labelName}`}
            className="w-6 h-6 rounded-full bg-[#fbf5ea] text-ink-soft hover:text-ink shadow-sm flex items-center justify-center border border-[#3a2a24]/20 cursor-pointer"
          >
            <Minus className="w-3 h-3" />
          </button>
        </div>

        {/* Floating mini paper hearts when tapped */}
        <AnimatePresence>
          {heartKey > 0 && !prefersReducedMotion && (
            <motion.div
              key={heartKey}
              initial={{ opacity: 0.95, y: 0, scale: 0.6 }}
              animate={{ opacity: 0, y: -38, scale: 1.15 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 flex gap-1.5 z-10"
              aria-hidden="true"
            >
              <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 fill-[#D98E9B]">
                <path d="M8 14s-6-3.7-6-8a3.4 3.4 0 0 1 6-2.2A3.4 3.4 0 0 1 14 6c0 4.3-6 8-6 8z" />
              </svg>
              <svg viewBox="0 0 16 16" className="w-2.5 h-2.5 fill-[#E3B04B] mt-1">
                <path d="M8 14s-6-3.7-6-8a3.4 3.4 0 0 1 6-2.2A3.4 3.4 0 0 1 14 6c0 4.3-6 8-6 8z" />
              </svg>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Character button with subtle idle float, bounce, and celebratory motion */}
        <motion.button
          key={bounceKey}
          type="button"
          onClick={handleTap}
          animate={
            prefersReducedMotion
              ? undefined
              : isDragging
              ? { rotate: [-6, 6, -4, 4], y: -4 }
              : jumping
              ? { y: [0, -15, 0, -7, 0], scaleY: [1, 1.06, 0.96, 1.02, 1] }
              : walking
              ? { x: [0, isLeftCorner ? 14 : -14, isLeftCorner ? 22 : -22, 0], y: [0, -4, 0, -4, 0], rotate: [0, -3, 3, -2, 0] }
              : waving
              ? { y: [0, -5, 0], rotate: [0, -9, 9, -7, 4, 0] }
              : expression === 'celebrating'
              ? { y: [0, -9, 0, -5, 0], rotate: [0, -4, 4, 0] }
              : expression === 'happy'
              ? { y: [0, -6, 0], rotate: [0, -3, 3, 0] }
              : expression === 'confused'
              ? { x: [0, -4, 4, -3, 3, 0] }
              : expression === 'surprised'
              ? { y: [0, -7, 0], scale: [1, 1.05, 1] }
              : expression === 'sleeping'
              ? { y: [0, -2, 0], scaleY: [1, 0.985, 1] }
              : expression === 'crying'
              ? { y: [0, -2, 0] }
              : { y: [0, -4, 0] }
          }
          transition={
            prefersReducedMotion
              ? undefined
              : isDragging
              ? { repeat: Infinity, duration: 0.36, ease: 'easeInOut' }
              : jumping || waving || walking
              ? { duration: 0.68, ease: [0.22, 1, 0.36, 1] }
              : expression === 'celebrating'
              ? { duration: 0.72, ease: [0.22, 1, 0.36, 1] }
              : expression === 'confused' || expression === 'surprised' || expression === 'happy'
              ? { duration: 0.48, ease: [0.22, 1, 0.36, 1] }
              : { repeat: Infinity, duration: 3.6, ease: 'easeInOut' }
          }
          style={{ cursor: isDragging ? 'grabbing' : 'pointer' }}
          className={`relative bg-transparent border-none p-0 focus-visible:outline-terracotta ${SIZE_CLASSES[mascot.size]}`}
          aria-label={`Interact with ${labelName}`}
        >
          <MascotAvatar
            expression={expression}
            expressions={mascot.expressions}
            blinking={blinking && !prefersReducedMotion}
            isDragging={isDragging}
            popping={popping}
            facing={facing}
            propMode={sceneDefaults.propMode}
            reducedMotion={prefersReducedMotion}
            alt={`${labelName} (${expression})`}
          />
        </motion.button>

        {/* Quiet handwritten label */}
        <span className="font-hand text-xs sm:text-sm leading-none text-ink-soft -mt-0.5 pointer-events-none">
          {labelName}
        </span>
      </div>
    </motion.div>
  );
};
