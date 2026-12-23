import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { MessageCircle } from 'lucide-react';
import { useDiary } from '../../context/DiaryContext';
import { useLive } from '../../context/LiveContext';
import type { CountdownTheme, MascotExpression } from '../../types/diary';
import { diaryAudio } from '../../utils/audio';
import {
  evaluateOpeningState,
  formatOpeningDateTime,
  getRemainingParts,
} from '../../utils/countdownTime';
import { subscribeCompanion } from '../../utils/companionEvents';
import { SafeImage } from '../ui/SafeImage';
import { PressedFlowerBloom } from '../illustrations/HandDrawnSVGs';
import { MascotAvatar } from '../companion/MascotAvatar';
import { MascotChatDrawer } from '../companion/MascotChatDrawer';

const THEME_STYLES: Record<
  CountdownTheme,
  {
    bg: string;
    slipBg: string;
    slipEdge: string;
    ink: string;
    soft: string;
    muted: string;
    rule: string;
    accent: string;
    tapeA: string;
    tapeB: string;
    clip: string;
    bubbleBg: string;
    veil: string;
    isDark: boolean;
  }
> = {
  paper: {
    bg: '#FAF4EB',
    slipBg: '#FFFDF9',
    slipEdge: 'rgba(62, 47, 41, 0.16)',
    ink: '#3E2F29',
    soft: '#6A564E',
    muted: '#947E75',
    rule: 'rgba(62, 47, 41, 0.2)',
    accent: '#B87A84',
    tapeA: 'rgba(214, 173, 180, 0.56)',
    tapeB: 'rgba(232, 219, 198, 0.68)',
    clip: '#9B8477',
    bubbleBg: '#FFFDF9',
    veil: 'rgba(250, 244, 235, 0.85)',
    isDark: false,
  },
  parchment: {
    bg: '#F0E4D2',
    slipBg: '#FCF7EE',
    slipEdge: 'rgba(62, 47, 41, 0.18)',
    ink: '#3B2C26',
    soft: '#614D44',
    muted: '#8A7368',
    rule: 'rgba(62, 47, 41, 0.22)',
    accent: '#B37364',
    tapeA: 'rgba(216, 186, 162, 0.58)',
    tapeB: 'rgba(214, 173, 180, 0.5)',
    clip: '#8E7565',
    bubbleBg: '#FCF7EE',
    veil: 'rgba(240, 228, 210, 0.86)',
    isDark: false,
  },
  rose: {
    bg: '#F6E8EA',
    slipBg: '#FFFBF9',
    slipEdge: 'rgba(92, 66, 68, 0.16)',
    ink: '#422F30',
    soft: '#725558',
    muted: '#9B7C80',
    rule: 'rgba(92, 66, 68, 0.2)',
    accent: '#B67782',
    tapeA: 'rgba(229, 206, 198, 0.65)',
    tapeB: 'rgba(209, 157, 167, 0.52)',
    clip: '#967477',
    bubbleBg: '#FFFBF9',
    veil: 'rgba(246, 232, 234, 0.86)',
    isDark: false,
  },
  linen: {
    bg: '#F0F0E8',
    slipBg: '#FDFDF9',
    slipEdge: 'rgba(54, 62, 52, 0.16)',
    ink: '#343C32',
    soft: '#566253',
    muted: '#7B8778',
    rule: 'rgba(54, 62, 52, 0.2)',
    accent: '#7D8E78',
    tapeA: 'rgba(191, 204, 184, 0.58)',
    tapeB: 'rgba(232, 221, 206, 0.65)',
    clip: '#7C8275',
    bubbleBg: '#FDFDF9',
    veil: 'rgba(240, 240, 232, 0.86)',
    isDark: false,
  },
  twilight: {
    bg: '#362B27',
    slipBg: '#463833',
    slipEdge: 'rgba(247, 236, 222, 0.18)',
    ink: '#F8EFE3',
    soft: '#E1D0BE',
    muted: '#BEA897',
    rule: 'rgba(247, 236, 222, 0.2)',
    accent: '#D8A89E',
    tapeA: 'rgba(209, 157, 167, 0.42)',
    tapeB: 'rgba(224, 206, 182, 0.34)',
    clip: '#C9B19F',
    bubbleBg: '#463833',
    veil: 'rgba(54, 43, 39, 0.84)',
    isDark: true,
  },
};

function pad2(n: number): string {
  return String(Math.max(0, n)).padStart(2, '0');
}

/** Tiny hand-drawn four-point pencil star */
const PencilStar: React.FC<{ color: string; size?: number; className?: string }> = ({
  color,
  size = 13,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 18 18"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M9 1.5 C9.4 5.8, 12.2 8.6, 16.5 9 C12.2 9.4, 9.4 12.2, 9 16.5 C8.6 12.2, 5.8 9.4, 1.5 9 C5.8 8.6, 8.6 5.8, 9 1.5 Z"
      stroke={color}
      strokeWidth="1.15"
      strokeLinejoin="round"
    />
  </svg>
);

/** Delicate wire paper clip SVG */
const PaperClip: React.FC<{ color: string; className?: string }> = ({
  color,
  className = '',
}) => (
  <svg
    viewBox="0 0 22 44"
    className={`w-[16px] h-[32px] pointer-events-none select-none ${className}`}
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M15.5 11.5 V31.5 C15.5 36.2 12 39.5 7.5 39.5 C3.5 39.5 1 36.4 1 31.8 V10.5 C1 5.2 4.6 1.5 10.2 1.5 C15.8 1.5 19.5 5.2 19.5 10.8 V29.2"
      stroke={color}
      strokeWidth="1.45"
      strokeLinecap="round"
    />
    <path
      d="M15.5 11.5 C15.5 8 13.3 5.8 10.2 5.8 C7.1 5.8 5 8 5 11.4 V30.5 C5 33 6.3 34.8 8.4 34.8 C10.4 34.8 11.8 33.1 11.8 30.6 V13"
      stroke={color}
      strokeWidth="1.15"
      strokeLinecap="round"
      opacity="0.72"
    />
  </svg>
);

/** Small translucent torn-edge masking tape strip */
const PaperTape: React.FC<{ color: string; rotate?: number; className?: string }> = ({
  color,
  rotate = -2,
  className = '',
}) => (
  <span
    aria-hidden="true"
    className={`pointer-events-none select-none block w-9 h-3 ${className}`}
    style={{
      backgroundColor: color,
      transform: `rotate(${rotate}deg)`,
      clipPath:
        'polygon(2% 6%, 98% 0%, 100% 32%, 97% 65%, 99% 96%, 4% 100%, 0% 68%, 3% 34%)',
      boxShadow: '0 1px 2px rgba(62, 47, 41, 0.08)',
    }}
  />
);

/** Delicate single-stroke botanical rule */
const JournalRule: React.FC<{ color: string; accent: string }> = ({ color, accent }) => (
  <div className="w-full max-w-[340px] flex items-center gap-3 mx-auto" aria-hidden="true">
    <span className="flex-1 h-px" style={{ backgroundColor: color }} />
    <PencilStar color={accent} size={11} className="opacity-70 shrink-0" />
    <span className="flex-1 h-px" style={{ backgroundColor: color }} />
  </div>
);

const FALLING_PETALS = [
  { left: '9%', delay: 0, dur: 11.5, driftX: 28, size: 12, color: '#D98E9B' },
  { left: '24%', delay: 3.4, dur: 13.0, driftX: -22, size: 10, color: '#E3B04B' },
  { left: '46%', delay: 1.8, dur: 12.2, driftX: 18, size: 11, color: '#E8B8C0' },
  { left: '68%', delay: 4.9, dur: 10.8, driftX: -26, size: 12, color: '#D98E9B' },
  { left: '84%', delay: 2.3, dur: 13.6, driftX: -16, size: 9, color: '#8FA68A' },
  { left: '92%', delay: 6.1, dur: 12.4, driftX: 20, size: 10, color: '#E8C5B0' },
];

const FallingPetalsLayer: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  if (reducedMotion) return null;
  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden z-[2] select-none"
      aria-hidden="true"
    >
      {FALLING_PETALS.map((p, idx) => (
        <motion.svg
          key={idx}
          viewBox="0 0 20 20"
          width={p.size}
          height={p.size}
          style={{ position: 'absolute', left: p.left, top: '-24px' }}
          initial={{ y: -24, x: 0, rotate: 0, opacity: 0 }}
          animate={{
            y: ['0vh', '106vh'],
            x: [0, p.driftX, -p.driftX * 0.5, p.driftX * 0.3],
            rotate: [0, 120, 240, 360],
            opacity: [0, 0.55, 0.5, 0],
          }}
          transition={{
            duration: p.dur,
            delay: p.delay,
            repeat: Infinity,
            ease: 'linear',
          }}
        >
          <path
            d="M10 2 C15 5 17 12 10 18 C3 12 5 5 10 2 Z"
            fill={p.color}
            fillOpacity={0.72}
          />
        </motion.svg>
      ))}
    </div>
  );
};

interface PaperSlipUnitProps {
  value: number;
  label: string;
  slipBg: string;
  slipEdge: string;
  ink: string;
  muted: string;
  tiltDeg: number;
  radius: string;
  tapeColor?: string;
  tapeRotate?: number;
  clipColor?: string;
  reducedMotion: boolean;
}

/** Small handmade stationery slip holding a single countdown number */
const PaperSlipUnit: React.FC<PaperSlipUnitProps> = ({
  value,
  label,
  slipBg,
  slipEdge,
  ink,
  muted,
  tiltDeg,
  radius,
  tapeColor,
  tapeRotate = -3,
  clipColor,
  reducedMotion,
}) => {
  const formatted = label === 'days' && value >= 100 ? String(value) : pad2(value);
  return (
    <div
      className="relative flex flex-col items-center justify-center px-3 py-4 sm:px-5 sm:py-5 min-w-[68px] sm:min-w-[96px] select-none"
      style={{
        backgroundColor: slipBg,
        border: `1px solid ${slipEdge}`,
        borderRadius: radius,
        transform: `rotate(${tiltDeg}deg)`,
        boxShadow: '0 3px 10px -6px rgba(62, 47, 41, 0.22), 0 1px 2px rgba(62, 47, 41, 0.06)',
      }}
    >
      {/* Occasional tiny masking tape holding the slip */}
      {tapeColor && (
        <PaperTape
          color={tapeColor}
          rotate={tapeRotate}
          className="absolute -top-[6px] left-1/2 -translate-x-1/2"
        />
      )}

      {/* Optional delicate wire paper clip on one slip */}
      {clipColor && (
        <PaperClip color={clipColor} className="absolute -top-[14px] right-2.5 rotate-[8deg]" />
      )}

      {/* Subtle handwritten corner pencil underline ticks */}
      <div className="relative h-[2.9rem] sm:h-[3.9rem] w-full flex items-center justify-center overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={formatted}
            initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="font-display font-medium tabular-nums leading-none tracking-[-0.02em]"
            style={{ color: ink, fontSize: 'clamp(2.1rem, 5.2vw, 3.35rem)' }}
          >
            {formatted}
          </motion.span>
        </AnimatePresence>
      </div>

      {/* Delicate thin pencil rule between numeral and handwritten label */}
      <span
        className="w-7 h-px my-1.5 opacity-60"
        style={{ backgroundColor: slipEdge }}
        aria-hidden="true"
      />

      <span
        className="font-hand text-[1.08rem] sm:text-[1.18rem] leading-none"
        style={{ color: muted }}
      >
        {label}
      </span>
    </div>
  );
};

interface CountdownScreenProps {
  /** Called once the authoritative opening time is reached (or preview unlocks) */
  onOpenGift?: () => void;
  /** Preview mode inside LivePreviewModal — never triggers server unlock or writes */
  inPreview?: boolean;
  /** Preview-only simulated mode */
  previewLocked?: boolean;
}

export const CountdownScreen: React.FC<CountdownScreenProps> = ({
  onOpenGift,
  inPreview = false,
  previewLocked = false,
}) => {
  const { data, prefersReducedMotion } = useDiary();
  const {
    isCloudGuest,
    openingState,
    getAuthoritativeNowMs,
    refreshGuestOpeningState,
  } = useLive();

  const cd = data.countdown;
  const mascot = data.mascot;
  const theme = THEME_STYLES[cd.theme] ?? THEME_STYLES.paper;
  const labelName = mascot.name.trim() || 'Shin-chan';
  const chatEnabled =
    isCloudGuest && !inPreview
      ? openingState?.countdownChatEnabled ?? cd.countdownChatEnabled
      : cd.countdownChatEnabled;

  // Authoritative target timestamp
  const evalInfo = useMemo(() => {
    if (!inPreview && isCloudGuest && openingState) {
      return openingState;
    }
    return evaluateOpeningState(
      {
        enabled: true,
        openDate: cd.openDate,
        openTime: cd.openTime,
        timezone: cd.timezone,
        manualOverride: previewLocked ? 'closed' : cd.manualOverride,
      },
      Date.now()
    );
  }, [
    cd.manualOverride,
    cd.openDate,
    cd.openTime,
    cd.timezone,
    inPreview,
    isCloudGuest,
    openingState,
    previewLocked,
  ]);

  const [nowMs, setNowMs] = useState<number>(() =>
    !inPreview && isCloudGuest ? getAuthoritativeNowMs() : Date.now()
  );
  const [chatOpen, setChatOpen] = useState(false);
  const [mascotExpr, setMascotExpr] = useState<MascotExpression>('sleeping');
  const [bubbleText, setBubbleText] = useState('');
  const [bounceKey, setBounceKey] = useState(0);
  const [openingTriggered, setOpeningTriggered] = useState(false);

  const lineIdxRef = useRef(0);
  const bubbleTimerRef = useRef<number | null>(null);
  const exprTimerRef = useRef<number | null>(null);
  const openTimerRef = useRef<number | null>(null);
  const verifyingZeroRef = useRef(false);

  useEffect(() => {
    return () => {
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
      if (exprTimerRef.current) window.clearTimeout(exprTimerRef.current);
      if (openTimerRef.current) window.clearTimeout(openTimerRef.current);
    };
  }, []);

  const waitingLines = useMemo(() => {
    const custom = (mascot.idleMessages || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    return [
      mascot.messages.countdown || 'Zzz… birthday aane mein bas thoda waqt hai.',
      'Chalo tab tak baatein karte hain.',
      'Gift ready hai, bas clock ka wait hai.',
      ...custom,
    ];
  }, [mascot.idleMessages, mascot.messages.countdown]);

  const showBubble = useCallback(
    (text: string, durationMs = 4200) => {
      if (!mascot.showBubbles || !text.trim()) return;
      setBubbleText(text.trim());
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = window.setTimeout(() => setBubbleText(''), durationMs);
    },
    [mascot.showBubbles]
  );

  // Gentle greeting bubble shortly after arriving
  useEffect(() => {
    if (!mascot.enabled || !mascot.showBubbles) return;
    const t = window.setTimeout(() => {
      showBubble(
        mascot.messages.countdown || 'Zzz… birthday aane mein bas thoda waqt hai.',
        4500
      );
    }, 850);
    return () => window.clearTimeout(t);
  }, [mascot.enabled, mascot.messages.countdown, mascot.showBubbles, showBubble]);

  // Occasional gentle companion chatter while waiting
  useEffect(() => {
    if (!mascot.enabled || !mascot.showBubbles || chatOpen) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      if (mascot.allowSilence && Math.random() < 0.45) return;
      const line = waitingLines[lineIdxRef.current % waitingLines.length];
      lineIdxRef.current += 1;
      showBubble(line, 4000);
    }, 18000);
    return () => window.clearInterval(id);
  }, [chatOpen, mascot.allowSilence, mascot.enabled, mascot.showBubbles, showBubble, waitingLines]);

  // React to creator remote mascot events & live chat messages even on countdown screen
  useEffect(() => {
    return subscribeCompanion((ev) => {
      if (ev.expression) setMascotExpr(ev.expression);
      setBounceKey((k) => k + 1);
      if (ev.message && !ev.silent) showBubble(ev.message, 4600);
      if (ev.popCracker && !prefersReducedMotion) {
        diaryAudio.playCrackerPop();
        void confetti({
          particleCount: 38,
          spread: 72,
          origin: { x: 0.5, y: 0.65 },
          colors: ['#D98E9B', '#E3B04B', '#C4694A', '#8FA68A', '#FFF8EC'],
        });
      }
      if (exprTimerRef.current) window.clearTimeout(exprTimerRef.current);
      if (ev.expression && ev.expression !== 'sleeping') {
        exprTimerRef.current = window.setTimeout(() => setMascotExpr('sleeping'), 4500);
      }
    });
  }, [prefersReducedMotion, showBubble]);

  // Live 1-second authoritative tick
  useEffect(() => {
    const tick = () => {
      const nextNow = !inPreview && isCloudGuest ? getAuthoritativeNowMs() : Date.now();
      setNowMs(nextNow);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [getAuthoritativeNowMs, inPreview, isCloudGuest]);

  const remaining = useMemo(
    () => getRemainingParts(evalInfo.opensAtMs, nowMs),
    [evalInfo.opensAtMs, nowMs]
  );

  // Confirm opening with server when timer reaches zero and celebrate smoothly
  useEffect(() => {
    if (inPreview || openingTriggered || !onOpenGift) return;
    if (!isCloudGuest) return;
    if (openingState?.isOpened) {
      setOpeningTriggered(true);
      setMascotExpr('celebrating');
      setBounceKey((k) => k + 1);
      showBubble(mascot.messages.countdownDone || 'Arre uth gaya!! Happy Birthday!', 2800);
      diaryAudio.playRoseBloom();
      diaryAudio.playChime();
      if (!prefersReducedMotion) {
        void confetti({
          particleCount: 52,
          spread: 86,
          startVelocity: 30,
          origin: { x: 0.5, y: 0.45 },
          colors: ['#D98E9B', '#E3B04B', '#8FA68A', '#C4694A', '#FFF8EC'],
          scalar: 0.94,
          gravity: 0.65,
        });
      }
      if (openTimerRef.current) window.clearTimeout(openTimerRef.current);
      openTimerRef.current = window.setTimeout(() => onOpenGift(), prefersReducedMotion ? 260 : 1350);
      return;
    }

    if (
      evalInfo.manualOverride !== 'closed' &&
      evalInfo.opensAtMs !== null &&
      remaining.completed &&
      !verifyingZeroRef.current
    ) {
      verifyingZeroRef.current = true;
      void refreshGuestOpeningState().finally(() => {
        verifyingZeroRef.current = false;
      });
    }
  }, [
    evalInfo.manualOverride,
    evalInfo.opensAtMs,
    inPreview,
    isCloudGuest,
    mascot.messages.countdownDone,
    onOpenGift,
    openingState?.isOpened,
    openingTriggered,
    prefersReducedMotion,
    refreshGuestOpeningState,
    remaining.completed,
    showBubble,
  ]);

  useEffect(() => {
    return () => {
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
      if (exprTimerRef.current) window.clearTimeout(exprTimerRef.current);
    };
  }, []);

  const handleMascotTap = () => {
    setBounceKey((k) => k + 1);
    setMascotExpr((prev) => {
      if (prev === 'sleeping') {
        diaryAudio.playSurprisePop();
        return 'surprised';
      }
      diaryAudio.playWaveGreeting();
      return 'happy';
    });
    const nextLine = waitingLines[lineIdxRef.current % waitingLines.length];
    lineIdxRef.current += 1;
    showBubble(nextLine, 3800);
    if (exprTimerRef.current) window.clearTimeout(exprTimerRef.current);
    exprTimerRef.current = window.setTimeout(() => {
      setMascotExpr('sleeping');
    }, 3500);
  };

  const openDateLabel = useMemo(
    () => formatOpeningDateTime(evalInfo.opensAtIso, evalInfo.timezone),
    [evalInfo.opensAtIso, evalInfo.timezone]
  );

  const visibleGallery = cd.showGallery ? cd.gallery.slice(0, 6) : [];
  const showBgPhoto = Boolean(cd.showBackgroundPhoto && cd.backgroundPhotoUrl);

  const polaroidRotations = [-2.1, 1.5, -1.2, 2.0, -1.6, 1.2];

  return (
    <div
      className="relative min-h-screen w-full overflow-x-hidden flex flex-col items-center justify-center px-5 sm:px-8 py-16 sm:py-24 transition-colors duration-700"
      style={{ backgroundColor: theme.bg, color: theme.ink }}
    >
      {/* Very subtle handmade cotton-paper grain overlay */}
      <svg
        className="pointer-events-none absolute inset-0 w-full h-full z-0"
        style={{
          opacity: theme.isDark ? 0.04 : 0.045,
          mixBlendMode: theme.isDark ? 'screen' : 'multiply',
        }}
        aria-hidden="true"
      >
        <filter id="countdown-paper-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.82"
            numOctaves="3"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#countdown-paper-grain)" />
      </svg>

      {/* Optional creator-uploaded background photo softly veiled in warm paper */}
      {showBgPhoto && cd.backgroundPhotoUrl && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
          <SafeImage
            src={cd.backgroundPhotoUrl}
            alt=""
            className="w-full h-full object-cover scale-105 blur-[1.5px] opacity-42"
          />
          <div
            className="absolute inset-0"
            style={{ backgroundColor: theme.veil }}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Restrained pressed flowers tucked quietly at diagonal corners */}
      <div className="pointer-events-none absolute top-12 left-8 opacity-40 -rotate-12 z-[1] hidden md:block">
        <PressedFlowerBloom type="daisy" size={44} bloomed />
      </div>
      <div className="pointer-events-none absolute bottom-12 right-10 opacity-40 rotate-[14deg] z-[1] hidden md:block">
        <PressedFlowerBloom type="lavender" size={50} bloomed />
      </div>

      {/* Occasional delicate drifting petals */}
      <FallingPetalsLayer reducedMotion={prefersReducedMotion} />

      {/* Main minimal handcrafted birthday diary layout */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={
          openingTriggered && !prefersReducedMotion
            ? { opacity: 0.94, y: -6, scale: 1.015 }
            : { opacity: 1, y: 0, scale: 1 }
        }
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-[740px] flex flex-col items-center text-center gap-10 sm:gap-12 rounded-[26px] px-4 sm:px-8 py-8 sm:py-10"
        style={{
          boxShadow: theme.isDark
            ? '0 20px 50px -24px rgba(0,0,0,0.45)'
            : '0 22px 48px -26px rgba(62,47,41,0.16)',
          border: `1px solid ${theme.rule}`,
        }}
      >
        {/* Heading & delicate handwritten top note */}
        <header className="relative space-y-3 max-w-lg px-2">
          {/* Tiny restrained pencil star doodle near heading */}
          <PencilStar
            color={theme.accent}
            size={12}
            className="pointer-events-none hidden sm:block absolute -top-1 -left-5 opacity-55"
          />
          <PencilStar
            color={theme.accent}
            size={9}
            className="pointer-events-none hidden sm:block absolute top-6 -right-4 opacity-45"
          />

          <p
            className="font-hand text-[1.2rem] tracking-[0.01em]"
            style={{ color: theme.muted }}
          >
            for {data.herName || 'you'}, kept by {data.yourName || 'me'}
          </p>

          <h1
            className="font-display-tight leading-[1.12] [text-wrap:balance]"
            style={{ color: theme.ink, fontSize: 'clamp(1.95rem, 4.4vw, 3.05rem)' }}
          >
            {cd.heading.trim() || `Counting down for ${data.herName || 'you'}`}
          </h1>

          {/* Gentle hand-drawn dusty-rose underline stroke */}
          <svg
            viewBox="0 0 120 10"
            className="w-24 h-2.5 mx-auto opacity-65"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M4 6 C32 2.5, 88 2.5, 116 6.5"
              stroke={theme.accent}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>

          {cd.showTopQuote && cd.topQuote.trim() && (
            <p
              className="font-hand text-[1.4rem] sm:text-[1.6rem] leading-snug max-w-md mx-auto pt-1"
              style={{ color: theme.soft }}
            >
              {cd.topQuote.trim()}
            </p>
          )}
        </header>

        {/* Small individual handmade paper slips for each countdown unit */}
        <section
          className="w-full flex flex-col items-center gap-6"
          aria-label="Opening countdown"
        >
          {evalInfo.manualOverride === 'closed' && !previewLocked ? (
            <div className="w-full flex flex-col items-center gap-4 py-2">
              <JournalRule color={theme.rule} accent={theme.accent} />
              <div className="py-3 space-y-1.5 max-w-sm">
                <p className="font-display text-2xl font-medium" style={{ color: theme.ink }}>
                  Paused for a quiet moment
                </p>
                <p className="font-hand text-[1.4rem]" style={{ color: theme.soft }}>
                  {data.yourName || 'The sender'} will open the diary clasp shortly.
                </p>
              </div>
              <JournalRule color={theme.rule} accent={theme.accent} />
            </div>
          ) : (
            <div className="w-full flex flex-wrap items-center justify-center gap-3 sm:gap-5 pt-2">
              <PaperSlipUnit
                value={remaining.days}
                label="days"
                slipBg={theme.slipBg}
                slipEdge={theme.slipEdge}
                ink={theme.ink}
                muted={theme.muted}
                tiltDeg={-1.6}
                radius="3px 2px 4px 2px"
                tapeColor={theme.tapeA}
                tapeRotate={-4}
                reducedMotion={prefersReducedMotion}
              />
              <PaperSlipUnit
                value={remaining.hours}
                label="hours"
                slipBg={theme.slipBg}
                slipEdge={theme.slipEdge}
                ink={theme.ink}
                muted={theme.muted}
                tiltDeg={0.9}
                radius="2px 4px 2px 3px"
                reducedMotion={prefersReducedMotion}
              />
              <PaperSlipUnit
                value={remaining.minutes}
                label="minutes"
                slipBg={theme.slipBg}
                slipEdge={theme.slipEdge}
                ink={theme.ink}
                muted={theme.muted}
                tiltDeg={-0.7}
                radius="4px 2px 3px 2px"
                tapeColor={theme.tapeB}
                tapeRotate={3}
                reducedMotion={prefersReducedMotion}
              />
              <PaperSlipUnit
                value={remaining.seconds}
                label="seconds"
                slipBg={theme.slipBg}
                slipEdge={theme.slipEdge}
                ink={theme.ink}
                muted={theme.muted}
                tiltDeg={1.4}
                radius="2px 3px 2px 4px"
                clipColor={theme.clip}
                reducedMotion={prefersReducedMotion}
              />
            </div>
          )}

          {openDateLabel && (
            <p
              className="font-hand text-[1.12rem] sm:text-[1.2rem]"
              style={{ color: theme.muted }}
            >
              opens {openDateLabel} · {evalInfo.timezone}
            </p>
          )}
        </section>

        {/* Optional Polaroid-style memory gallery (zero placeholders when empty) */}
        {visibleGallery.length > 0 && (
          <div className="w-full max-w-[600px] grid grid-cols-2 sm:grid-cols-3 gap-5 sm:gap-6 pt-2">
            {visibleGallery.map((photo, idx) => (
              <motion.figure
                key={photo.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.06 * idx, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  transform: `rotate(${polaroidRotations[idx % polaroidRotations.length]}deg)`,
                  backgroundColor: '#FFFDF9',
                  border: '1px solid rgba(62, 47, 41, 0.14)',
                  borderRadius: '2px',
                  boxShadow:
                    '0 6px 18px -10px rgba(62, 47, 41, 0.28), 0 1px 3px rgba(62, 47, 41, 0.06)',
                }}
                className="relative p-2 pb-5 flex flex-col gap-2"
              >
                {/* Alternate delicate paper tape and subtle wire clip across Polaroids */}
                {idx % 3 === 1 ? (
                  <PaperClip
                    color={theme.clip}
                    className="absolute -top-[14px] left-1/2 -translate-x-1/2 rotate-[-4deg] z-10"
                  />
                ) : (
                  <PaperTape
                    color={idx % 2 === 0 ? theme.tapeA : theme.tapeB}
                    rotate={idx % 2 === 0 ? -3 : 2.5}
                    className="absolute -top-[6px] left-1/2 -translate-x-1/2 z-10"
                  />
                )}

                <div className="aspect-[4/4] w-full overflow-hidden rounded-[1px] bg-[#EFE6DA]">
                  <SafeImage
                    src={photo.url}
                    alt={photo.caption || 'Memory photo'}
                    className="w-full h-full object-cover"
                  />
                </div>

                {photo.caption && (
                  <figcaption className="font-hand text-[1.05rem] text-[#4E3B34] leading-tight line-clamp-2 px-0.5 pt-0.5">
                    {photo.caption}
                  </figcaption>
                )}
              </motion.figure>
            ))}
          </div>
        )}

        {/* Small charming Shin-chan companion with soft paper-note speech bubble */}
        {mascot.enabled && (
          <div className="flex flex-col items-center gap-2.5 pt-1">
            <div className="min-h-[42px] flex items-end justify-center">
              <AnimatePresence mode="wait">
                {bubbleText && mascot.showBubbles && !chatOpen && (
                  <motion.div
                    key={bubbleText}
                    initial={{ opacity: 0, y: 5, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -3, scale: 0.97 }}
                    transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                    className="relative max-w-[290px] sm:max-w-[330px] px-4 py-2"
                    style={{
                      backgroundColor: theme.bubbleBg,
                      border: `1px solid ${theme.isDark ? 'rgba(247,236,222,0.42)' : 'rgba(62,47,41,0.34)'}`,
                      borderRadius: '4px 3px 5px 3px',
                      color: theme.ink,
                      boxShadow: '0 2px 6px -4px rgba(62,47,41,0.2)',
                    }}
                  >
                    <p className="font-hand text-[1.18rem] leading-snug m-0">{bubbleText}</p>
                    <span
                      className="absolute -bottom-[5px] left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 border-r border-b"
                      style={{
                        backgroundColor: theme.bubbleBg,
                        borderColor: theme.isDark
                          ? 'rgba(247,236,222,0.42)'
                          : 'rgba(62,47,41,0.34)',
                      }}
                      aria-hidden="true"
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <motion.button
              key={bounceKey}
              type="button"
              onClick={handleMascotTap}
              animate={
                prefersReducedMotion
                  ? undefined
                  : mascotExpr === 'surprised'
                  ? { y: [0, -7, 0], scale: [1, 1.04, 1] }
                  : mascotExpr === 'happy'
                  ? { y: [0, -5, 0], rotate: [0, -2.5, 2.5, 0] }
                  : { y: [0, -3.5, 0] }
              }
              transition={
                prefersReducedMotion
                  ? undefined
                  : mascotExpr === 'sleeping'
                  ? { repeat: Infinity, duration: 4.2, ease: 'easeInOut' }
                  : { duration: 0.45, ease: [0.22, 1, 0.36, 1] }
              }
              className="w-[96px] h-[112px] sm:w-[114px] sm:h-[132px] bg-transparent border-none p-0 cursor-pointer focus-visible:outline-terracotta"
              aria-label={`Interact with ${labelName}`}
            >
              <MascotAvatar
                expression={mascotExpr}
                expressions={mascot.expressions}
                reducedMotion={prefersReducedMotion}
                propMode="lock"
                alt={`${labelName} waiting with you`}
              />
            </motion.button>

            {chatEnabled && (
              <button
                type="button"
                onClick={() => {
                  diaryAudio.playPaperRustle();
                  setChatOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 font-hand text-[1.22rem] cursor-pointer transition-transform hover:-translate-y-0.5 active:translate-y-0"
                style={{
                  backgroundColor: theme.slipBg,
                  border: `1px solid ${theme.isDark ? 'rgba(247,236,222,0.42)' : 'rgba(62,47,41,0.34)'}`,
                  borderRadius: '3px 4px 3px 5px',
                  color: theme.ink,
                  boxShadow: '0 2px 6px -4px rgba(62,47,41,0.2)',
                }}
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0 opacity-80" strokeWidth={1.6} />
                <span>say hi to {labelName}</span>
              </button>
            )}
          </div>
        )}

        {/* Quiet handwritten closing note */}
        {cd.showBottomQuote && cd.bottomQuote.trim() && (
          <div className="space-y-4 max-w-md mx-auto">
            <JournalRule color={theme.rule} accent={theme.accent} />
            <p
              className="font-hand text-[1.35rem] sm:text-[1.48rem] leading-snug"
              style={{ color: theme.soft }}
            >
              {cd.bottomQuote.trim()}
            </p>
          </div>
        )}

        {/* Smooth opening celebration line */}
        <AnimatePresence>
          {openingTriggered && (
            <motion.p
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="font-hand text-xl"
              style={{ color: theme.accent }}
            >
              it&apos;s time — opening your diary…
            </motion.p>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Handcrafted pastel blossom chat popup (shared infrastructure) */}
      <MascotChatDrawer
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        sandboxMode={inPreview}
        inPreview={inPreview}
        context="countdown"
        headerExpression={mascotExpr}
      />
    </div>
  );
};
