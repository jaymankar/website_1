import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform, AnimatePresence } from 'framer-motion';
import type { CakeFlavor, CakeTopping } from '../../../types/diary';
import { diaryAudio } from '../../../utils/audio';

interface FlavorPalette {
  spongeLight: string;
  spongeMid: string;
  spongeDark: string;
  crumbDot: string;
  filling: string;
  fillingAccent: string;
  frostingTop: string;
  frostingSide: string;
  frostingShade: string;
  dripHighlight: string;
  rosette: string;
  rosetteShade: string;
}

export const CAKE_FLAVORS: Record<CakeFlavor, FlavorPalette> = {
  strawberry: {
    spongeLight: '#FCE8EC',
    spongeMid: '#F4CDD7',
    spongeDark: '#E3AEBC',
    crumbDot: '#CE8FA0',
    filling: '#FFF9F4',
    fillingAccent: '#D95D74',
    frostingTop: '#FFFBF7',
    frostingSide: '#F8DDE3',
    frostingShade: '#DFB0BC',
    dripHighlight: '#FFFFFF',
    rosette: '#FAD8E0',
    rosetteShade: '#E0A8B7',
  },
  vanilla: {
    spongeLight: '#FCF1D9',
    spongeMid: '#EED6A7',
    spongeDark: '#DCBA7E',
    crumbDot: '#C59E5E',
    filling: '#FFFDF8',
    fillingAccent: '#DC8696',
    frostingTop: '#FFFDF8',
    frostingSide: '#F5E8D0',
    frostingShade: '#D9C39E',
    dripHighlight: '#FFFFFF',
    rosette: '#FDEFC9',
    rosetteShade: '#DEC58B',
  },
  chocolate: {
    spongeLight: '#8E614C',
    spongeMid: '#6E4635',
    spongeDark: '#4D2E21',
    crumbDot: '#351D13',
    filling: '#F8EBDC',
    fillingAccent: '#C96F55',
    frostingTop: '#6A4130',
    frostingSide: '#4E2E20',
    frostingShade: '#341D13',
    dripHighlight: '#A47560',
    rosette: '#855540',
    rosetteShade: '#4B2B1E',
  },
  matcha: {
    spongeLight: '#DFE8D3',
    spongeMid: '#C0D0AE',
    spongeDark: '#9EB289',
    crumbDot: '#7D9268',
    filling: '#FFF9F0',
    fillingAccent: '#D97C8D',
    frostingTop: '#FAF8F0',
    frostingSide: '#DCE5D1',
    frostingShade: '#B2C3A1',
    dripHighlight: '#FFFFFF',
    rosette: '#B3C6A2',
    rosetteShade: '#899E76',
  },
};

const CANDLE_COLORS = ['#D98E9B', '#E3B04B', '#8FA68A', '#C4694A', '#D6B89C', '#D98E9B', '#E3B04B'];

interface LayeredBirthdayCakeProps {
  flavor: CakeFlavor;
  topping: CakeTopping;
  candleCount: 3 | 5 | 7;
  candleLevels: number[];
  breathStrength: number;
  mode: 'candles' | 'cutting' | 'cut';
  prefersReducedMotion: boolean;
  onTapCandle?: (index: number) => void;
  onCutProgress?: (progress: number) => void;
  onCutComplete: () => void;
}

function getCandlePositions(count: 3 | 5 | 7): { x: number; y: number }[] {
  if (count === 3) {
    return [
      { x: 196, y: 122 },
      { x: 250, y: 112 },
      { x: 304, y: 122 },
    ];
  }
  if (count === 7) {
    return [
      { x: 158, y: 126 },
      { x: 188, y: 117 },
      { x: 219, y: 112 },
      { x: 250, y: 109 },
      { x: 281, y: 112 },
      { x: 312, y: 117 },
      { x: 342, y: 126 },
    ];
  }
  return [
    { x: 174, y: 125 },
    { x: 212, y: 116 },
    { x: 250, y: 110 },
    { x: 288, y: 116 },
    { x: 326, y: 125 },
  ];
}

// Reusable topping icon positioned accurately on top of cake or slice
const ToppingItem: React.FC<{
  topping: CakeTopping;
  x: number;
  y: number;
  idx: number;
}> = ({ topping, x, y, idx }) => {
  if (topping === 'strawberries') {
    const rot = idx % 2 === 0 ? -14 : 14;
    return (
      <g transform={`translate(${x} ${y}) rotate(${rot})`}>
        <ellipse cx="0" cy="9" rx="11" ry="4" fill="#3A2A24" opacity="0.16" />
        <path
          d="M0 -13 C12 -13 13 1 0 13 C-13 1 -12 -13 0 -13 Z"
          fill="#C93E4B"
          stroke="#5A2028"
          strokeWidth="1.2"
        />
        <ellipse cx="-3.5" cy="-5" rx="3.4" ry="5.5" fill="#F0808A" opacity="0.7" />
        <circle cx="-3.5" cy="1" r="0.95" fill="#FAE2A6" />
        <circle cx="3.2" cy="-1.2" r="0.95" fill="#FAE2A6" />
        <circle cx="0.6" cy="5.2" r="0.95" fill="#FAE2A6" />
        <circle cx="-4.2" cy="6.2" r="0.85" fill="#FAE2A6" />
        <path d="M-9 -11 L0 -6.5 L9 -11 L3.5 -14 L0 -18 L-3.5 -14 Z" fill="#56704F" stroke="#33482E" strokeWidth="0.7" />
      </g>
    );
  }
  if (topping === 'flowers') {
    const colors = ['#E298A6', '#EAC15E', '#F8DADF', '#99B292', '#E298A6'];
    return (
      <g transform={`translate(${x} ${y})`}>
        <ellipse cx="0" cy="6" rx="10" ry="3.5" fill="#3A2A24" opacity="0.12" />
        {[0, 72, 144, 216, 288].map((ang) => (
          <ellipse
            key={ang}
            cx="0"
            cy="-8"
            rx="5"
            ry="7.8"
            transform={`rotate(${ang})`}
            fill={colors[idx % colors.length]}
            stroke="#3A2A24"
            strokeOpacity="0.2"
            strokeWidth="0.9"
          />
        ))}
        <circle r="4.2" fill="#F6D57E" stroke="#9B7228" strokeOpacity="0.35" strokeWidth="0.8" />
      </g>
    );
  }
  if (topping === 'berries') {
    const isBlue = idx % 2 === 0;
    return (
      <g transform={`translate(${x} ${y})`}>
        <ellipse cx="0" cy="6" rx="8" ry="3" fill="#3A2A24" opacity="0.16" />
        <circle r="8.2" fill={isBlue ? '#48547E' : '#B53B56'} stroke="#251C2B" strokeOpacity="0.3" strokeWidth="1" />
        <circle cx="-2.6" cy="-2.8" r="2.6" fill="#FFFFFF" opacity="0.38" />
        {isBlue && <circle cx="2" cy="-2" r="1.4" fill="#2A324D" opacity="0.55" />}
      </g>
    );
  }
  const sprColors = ['#D98E9B', '#E3B04B', '#8FA68A', '#C4694A'];
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        x="-7"
        y="-2.4"
        width="14"
        height="4.8"
        rx="2.4"
        fill={sprColors[idx % sprColors.length]}
        transform={`rotate(${idx * 37 - 30})`}
      />
    </g>
  );
};

// Textured sponge cross-section block reused on both the main cake cavity and pulled-out wedge!
const SpongeLayersCrossSection: React.FC<{
  palette: FlavorPalette;
  clipId: string;
  pathD: string;
  startX: number;
  endX: number;
  topY: number;
  height: number;
}> = ({ palette, clipId, pathD, startX, endX, topY, height }) => {
  const bandH = height / 3;
  const w = endX - startX;
  return (
    <g>
      <defs>
        <clipPath id={clipId}>
          <path d={pathD} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {/* Sponge tier 1 (top) */}
        <rect x={startX} y={topY} width={w} height={bandH} fill={palette.spongeLight} />
        {/* Cream + jam filling 1 */}
        <rect x={startX} y={topY + bandH - 5} width={w} height={11} fill={palette.filling} />
        <rect x={startX} y={topY + bandH + 2} width={w} height={4.5} fill={palette.fillingAccent} opacity="0.9" />
        {/* Sponge tier 2 (middle) */}
        <rect x={startX} y={topY + bandH + 6} width={w} height={bandH - 4} fill={palette.spongeMid} />
        {/* Cream + jam filling 2 */}
        <rect x={startX} y={topY + bandH * 2 + 1} width={w} height={11} fill={palette.filling} />
        <rect x={startX} y={topY + bandH * 2 + 8} width={w} height={4.5} fill={palette.fillingAccent} opacity="0.9" />
        {/* Sponge tier 3 (bottom) */}
        <rect x={startX} y={topY + bandH * 2 + 12} width={w} height={bandH} fill={palette.spongeDark} />
        {/* Organic air-pocket sponge crumb speckles */}
        {Array.from({ length: 28 }).map((_, i) => {
          const cx = startX + ((i * 29 + 7) % Math.max(20, Math.round(w - 10))) + 5;
          const cy = topY + ((i * 41 + 9) % Math.max(20, Math.round(height - 10))) + 5;
          return (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={i % 3 === 0 ? 1.8 : 1.1}
              fill={palette.crumbDot}
              opacity={0.42}
            />
          );
        })}
        {/* Frosting outer rim line at top */}
        <rect x={startX} y={topY} width={w} height={7} fill={palette.frostingTop} opacity="0.96" />
      </g>
      <path d={pathD} fill="none" stroke="#4B342B" strokeWidth="1.2" strokeOpacity="0.32" />
    </g>
  );
};

export const LayeredBirthdayCake: React.FC<LayeredBirthdayCakeProps> = ({
  flavor,
  topping,
  candleCount,
  candleLevels,
  breathStrength,
  mode,
  prefersReducedMotion,
  onTapCandle,
  onCutProgress,
  onCutComplete,
}) => {
  const palette = CAKE_FLAVORS[flavor];
  const candlePositions = useMemo(() => getCandlePositions(candleCount), [candleCount]);

  // Subtle 3D tilt following cursor
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-4.5, 4.5]), { stiffness: 120, damping: 18 });
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [2.5, -2.5]), { stiffness: 120, damping: 18 });

  // Interactive cake knife drag state
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [draggingKnife, setDraggingKnife] = useState(false);
  const [cutProgress, setCutProgress] = useState(0);
  const [wobbleTick, setWobbleTick] = useState(0);
  const startYRef = useRef<number | null>(null);

  useEffect(() => {
    if (mode !== 'cutting' && mode !== 'cut') {
      setCutProgress(0);
    }
    if (mode === 'cut') {
      setCutProgress(1);
    }
  }, [mode]);

  const anyLit = candleLevels.some((v) => v > 0.04);
  const isCut = mode === 'cut';

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - rect.left) / rect.width - 0.5);
    my.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const triggerCutFinish = () => {
    setDraggingKnife(false);
    startYRef.current = null;
    setCutProgress(1);
    setWobbleTick((n) => n + 1);
    diaryAudio.playSliceCut();
    onCutProgress?.(1);
    onCutComplete();
  };

  const handleKnifePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'cutting') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingKnife(true);
    startYRef.current = e.clientY;
    diaryAudio.playTick();
  };

  const handleKnifePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingKnife || startYRef.current === null || !stageRef.current || mode !== 'cutting') return;
    const rect = stageRef.current.getBoundingClientRect();
    const travel = Math.max(105, rect.height * 0.36);
    const delta = e.clientY - startYRef.current;
    const next = Math.max(0, Math.min(1, delta / travel));
    setCutProgress(next);
    onCutProgress?.(next);
    if (next >= 0.8) {
      triggerCutFinish();
    }
  };

  const handleKnifePointerUp = () => {
    if (!draggingKnife) return;
    setDraggingKnife(false);
    startYRef.current = null;
    if (cutProgress >= 0.55) {
      triggerCutFinish();
    } else {
      setCutProgress(0);
      onCutProgress?.(0);
    }
  };

  // Wedge slice geometric anchor (cuts front-right pie wedge out of cake center (250, 162))
  // Left cut seam exits rim at (240, 206) -> base (240, 294)
  // Right cut seam exits rim at (318, 198) -> base (318, 286)
  const topLeftSeamX = 240;
  const topRightSeamX = 318;
  const seamGrooveHeight = Math.round(cutProgress * 92);

  return (
    <div
      ref={stageRef}
      className="relative w-full max-w-[520px] mx-auto pt-2 pb-4"
      style={{ perspective: '1200px' }}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => {
        mx.set(0);
        my.set(0);
      }}
    >
      {/* Warm golden aura glowing behind & beneath the cake */}
      <div
        className="pointer-events-none absolute inset-x-6 top-10 bottom-10 rounded-full blur-[54px] transition-opacity duration-700"
        style={{
          background: anyLit
            ? 'radial-gradient(circle, rgba(250,213,124,0.68) 0%, rgba(235,163,174,0.34) 48%, transparent 78%)'
            : 'radial-gradient(circle, rgba(248,210,132,0.52) 0%, rgba(235,163,174,0.28) 52%, transparent 78%)',
          opacity: anyLit ? 0.92 : 0.72,
        }}
        aria-hidden="true"
      />

      <motion.div
        key={wobbleTick}
        initial={{ opacity: 0, y: 24, scale: 0.95 }}
        animate={{
          opacity: 1,
          y: 0,
          scale: 1,
          rotate: wobbleTick > 0 ? [0, -1.2, 1, -0.4, 0] : 0,
        }}
        transition={{
          opacity: { duration: 0.65 },
          y: { duration: 0.7, ease: [0.22, 1, 0.36, 1] },
          rotate: { duration: 0.5 },
        }}
        style={
          prefersReducedMotion || isCut
            ? undefined
            : { rotateX, rotateY, transformStyle: 'preserve-3d' }
        }
        className="relative w-full"
      >
        <svg
          viewBox="0 0 520 400"
          className="w-full h-auto overflow-visible select-none"
          role="img"
          aria-label="Detailed multi-layer frosted birthday cake on porcelain pedestal stand"
        >
          <defs>
            <linearGradient id="cakeBodyGrad" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0%" stopColor={palette.frostingShade} />
              <stop offset="18%" stopColor={palette.frostingSide} />
              <stop offset="52%" stopColor={palette.frostingTop} />
              <stop offset="82%" stopColor={palette.frostingSide} />
              <stop offset="100%" stopColor={palette.frostingShade} />
            </linearGradient>
            <linearGradient id="cakeTopGrad" x1="0.15" x2="0.85" y1="0" y2="1">
              <stop offset="0%" stopColor={palette.frostingTop} />
              <stop offset="68%" stopColor={palette.frostingSide} />
              <stop offset="100%" stopColor={palette.frostingShade} />
            </linearGradient>
            <linearGradient id="standPorcelain" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0%" stopColor="#D8CDBE" />
              <stop offset="30%" stopColor="#FFFDF9" />
              <stop offset="68%" stopColor="#F2E7D6" />
              <stop offset="100%" stopColor="#C3B4A1" />
            </linearGradient>
            <radialGradient id="candleHaloGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFE89C" stopOpacity="0.92" />
              <stop offset="46%" stopColor="#EC994A" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#EC994A" stopOpacity="0" />
            </radialGradient>
            {/* Subtle buttercream crumb grain filter */}
            <filter id="icingTexture" x="-4%" y="-4%" width="108%" height="108%">
              <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="noise" />
              <feColorMatrix type="saturate" values="0" in="noise" result="gray" />
              <feComponentTransfer in="gray" result="soft">
                <feFuncA type="linear" slope="0.045" />
              </feComponentTransfer>
              <feBlend in="SourceGraphic" in2="soft" mode="multiply" />
            </filter>
          </defs>

          {/* Grounded Porcelain Pedestal Stand */}
          <g>
            {/* Soft tabletop contact shadow */}
            <ellipse cx="250" cy="364" rx="160" ry="14" fill="#462F24" opacity="0.16" />
            <ellipse cx="250" cy="360" rx="102" ry="9" fill="#462F24" opacity="0.14" />
            {/* Turned pedestal foot */}
            <path
              d="M210 310 L196 352 C196 364 304 364 304 352 L290 310 Z"
              fill="url(#standPorcelain)"
              stroke="#7A6558"
              strokeOpacity="0.22"
              strokeWidth="1.2"
            />
            <ellipse cx="250" cy="353" rx="54" ry="8" fill="#E9DECE" stroke="#7A6558" strokeOpacity="0.2" />
            {/* Pedestal neck highlight */}
            <ellipse cx="250" cy="316" rx="34" ry="6" fill="#CBBBA7" opacity="0.55" />
            {/* Ornate scalloped plate top */}
            <ellipse
              cx="250"
              cy="296"
              rx="184"
              ry="34"
              fill="url(#standPorcelain)"
              stroke="#7A6558"
              strokeOpacity="0.26"
              strokeWidth="1.4"
            />
            <ellipse cx="250" cy="290" rx="164" ry="25" fill="#FFFDF8" opacity="0.92" />
            {/* Gold-leaf plate rim line */}
            <ellipse
              cx="250"
              cy="291"
              rx="172"
              ry="28"
              fill="none"
              stroke="#D8B36A"
              strokeWidth="1.3"
              strokeOpacity="0.58"
            />
          </g>

          {/* MAIN CAKE BODY */}
          <g filter="url(#icingTexture)">
            {/* Cylindrical frosted cake body */}
            <path
              d="M110 168 L110 264 C110 293 172 310 250 310 C328 310 390 293 390 264 L390 168 Z"
              fill="url(#cakeBodyGrad)"
              stroke="#5C4136"
              strokeWidth="1.2"
              strokeOpacity="0.2"
            />

            {/* Subtle horizontal palette-knife frosting ridges */}
            {[204, 224, 246].map((ry, idx) => (
              <path
                key={idx}
                d={`M112 ${ry} C170 ${ry + 24} 330 ${ry + 24} 388 ${ry}`}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2.4"
                strokeOpacity={0.28}
              />
            ))}
            {[212, 234, 256].map((ry, idx) => (
              <path
                key={idx}
                d={`M112 ${ry} C170 ${ry + 24} 330 ${ry + 24} 388 ${ry}`}
                fill="none"
                stroke={palette.frostingShade}
                strokeWidth="1.4"
                strokeOpacity={0.36}
              />
            ))}

            {/* Soft cream-filled middle silhouette ribbon */}
            <path
              d="M112 222 C164 244 336 244 388 222 L388 232 C336 254 164 254 112 232 Z"
              fill={palette.fillingAccent}
              opacity="0.16"
            />

            {/* Top frosted oval surface */}
            <ellipse
              cx="250"
              cy="168"
              rx="140"
              ry="46"
              fill="url(#cakeTopGrad)"
              stroke="#5C4136"
              strokeWidth="1.2"
              strokeOpacity="0.18"
            />

            {/* Warm candle glow reflected on frosting top */}
            {anyLit && (
              <ellipse
                cx="250"
                cy="160"
                rx="116"
                ry="34"
                fill="url(#candleHaloGrad)"
                opacity={prefersReducedMotion ? 0.42 : 0.62}
              />
            )}

            {/* Lush glossy scalloped buttercream drip rim */}
            <path
              d="M110 168
                 C110 198 124 218 134 212 C143 206 144 188 156 196 C168 204 168 236 182 232
                 C195 228 197 199 212 204 C225 208 226 240 242 237
                 C257 234 259 202 273 205 C288 208 289 242 305 236
                 C320 230 321 198 335 198 C349 198 352 224 366 218
                 C378 213 386 194 390 168
                 C390 140 328 122 250 122 C172 122 110 140 110 168 Z"
              fill={palette.frostingTop}
              stroke="#5C4136"
              strokeWidth="1.15"
              strokeOpacity="0.16"
            />

            {/* Specular sheen streaks on frosting drips */}
            <path
              d="M148 152 C188 136 250 132 298 138"
              fill="none"
              stroke={palette.dripHighlight}
              strokeWidth="5"
              strokeLinecap="round"
              opacity="0.72"
            />
            {[
              { x: 179, y: 215, h: 11 },
              { x: 238, y: 221, h: 11 },
              { x: 300, y: 218, h: 12 },
              { x: 363, y: 204, h: 8 },
            ].map((gl, idx) => (
              <line
                key={idx}
                x1={gl.x}
                y1={gl.y}
                x2={gl.x + 1}
                y2={gl.y + gl.h}
                stroke={palette.dripHighlight}
                strokeWidth="2.8"
                strokeLinecap="round"
                opacity="0.72"
              />
            ))}

            {/* Hand-piped bottom pearl border */}
            {Array.from({ length: 17 }).map((_, idx) => {
              const t = idx / 16;
              const x = 116 + t * 268;
              const y = 266 + Math.sin(t * Math.PI) * 42;
              return (
                <ellipse
                  key={`pearl-${idx}`}
                  cx={x}
                  cy={y}
                  rx="10.5"
                  ry="6.8"
                  fill={palette.rosette}
                  stroke={palette.rosetteShade}
                  strokeWidth="1.1"
                />
              );
            })}

            {/* Top buttercream rosette crown */}
            {Array.from({ length: 12 }).map((_, idx) => {
              const angle = (idx / 12) * Math.PI * 2;
              const x = 250 + Math.cos(angle) * 116;
              const y = 166 + Math.sin(angle) * 34;
              // Hide single front-right rosette once that slice pulls out so there is zero clipping artifact
              if (isCut && angle > 0.72 && angle < 1.38) return null;
              return (
                <g key={`ros-${idx}`} transform={`translate(${x} ${y})`}>
                  <ellipse cx="0" cy="3" rx="14" ry="8.5" fill={palette.rosetteShade} opacity="0.3" />
                  <ellipse cx="0" cy="1" rx="13" ry="8" fill={palette.rosette} stroke={palette.rosetteShade} strokeWidth="0.9" />
                  <ellipse cx="-2" cy="-2.5" rx="7" ry="4.5" fill={palette.frostingTop} opacity="0.92" />
                </g>
              );
            })}

            {/* Cake toppings (front-right topping moves with slice once cut!) */}
            {[
              { x: 162, y: 158 },
              { x: 204, y: 176 },
              { x: 250, y: 148 },
              { x: 326, y: 156 },
              { x: 282, y: 176, onSlice: true },
            ].map((pos, idx) => {
              if (isCut && pos.onSlice) return null;
              return <ToppingItem key={idx} topping={topping} x={pos.x} y={pos.y} idx={idx} />;
            })}
          </g>

          {/* CUT-OUT WEDGE CAVITY inside main cake revealing gorgeous sponge & cream filling */}
          {isCut && (
            <g>
              {/* Left interior exposed wall (center 250,162 -> left rim 240,210 -> bottom) */}
              <SpongeLayersCrossSection
                palette={palette}
                clipId="cavity-left-wall"
                pathD="M250 162 L240 208 L240 309 L250 264 Z"
                startX={239}
                endX={251}
                topY={162}
                height={148}
              />
              {/* Right interior exposed wall (center 250,162 -> right rim 318,198 -> base 318,298) */}
              <SpongeLayersCrossSection
                palette={palette}
                clipId="cavity-right-wall"
                pathD="M250 162 L318 198 L318 298 L250 264 Z"
                startX={250}
                endX={320}
                topY={162}
                height={138}
              />
              {/* Soft inner cavity shadow for authentic 3D depth */}
              <path
                d="M250 162 L240 208 L240 309 L250 264 Z"
                fill="#2E1B12"
                opacity="0.12"
              />
              {/* Subtle crumb shadow inside plate cavity */}
              <path
                d="M240 309 L250 264 L318 298 C295 307 268 310 240 309 Z"
                fill="#4E3529"
                opacity="0.14"
              />
            </g>
          )}

          {/* LIVE CUTTING GROOVE & DOTTED GUIDE (visible in 'cutting' mode) */}
          {mode === 'cutting' && (
            <g className="pointer-events-none">
              {/* Top wedge slice dotted guide */}
              <path
                d={`M250 162 L${topLeftSeamX} 210 M250 162 L${topRightSeamX} 198`}
                stroke="#C4694A"
                strokeWidth="2.2"
                strokeDasharray="6 6"
                opacity="0.72"
              />
              {/* Front vertical cut dotted guide */}
              <line
                x1="280"
                y1="204"
                x2="280"
                y2="304"
                stroke="#C4694A"
                strokeWidth="2"
                strokeDasharray="5 5"
                opacity="0.58"
              />
              {/* Real-time deepening seam groove following the blade! */}
              {cutProgress > 0.02 && (
                <g>
                  <path
                    d={`M250 162 L280 204 L280 ${204 + seamGrooveHeight}`}
                    fill="none"
                    stroke="#482920"
                    strokeWidth={3.6 + cutProgress * 2.8}
                    strokeLinecap="round"
                    opacity="0.62"
                  />
                  <path
                    d={`M250 162 L280 204 L280 ${204 + seamGrooveHeight}`}
                    fill="none"
                    stroke={palette.fillingAccent}
                    strokeWidth={1.8 + cutProgress * 0.9}
                    strokeLinecap="round"
                    opacity="0.82"
                  />
                </g>
              )}
            </g>
          )}

          {/* CANDLES & NATURAL REACTIVE FLAMES */}
          {candlePositions.map((pos, i) => {
            const level = candleLevels[i] ?? 0;
            const color = CANDLE_COLORS[i % CANDLE_COLORS.length];
            const isLit = level > 0.04;
            const leanDeg = isLit ? Math.min(34, breathStrength * 40) * (i % 2 === 0 ? 1 : -1) : 0;
            const flameScale = 0.22 + level * 0.84;

            return (
              <g
                key={i}
                transform={`translate(${pos.x} ${pos.y})`}
                onClick={onTapCandle ? () => onTapCandle(i) : undefined}
                style={{ cursor: onTapCandle && isLit ? 'pointer' : 'default' }}
              >
                {/* Wax collar drip */}
                <ellipse cx="0" cy="36" rx="10" ry="4" fill="#FFF9EE" opacity="0.92" />
                <ellipse cx="0" cy="37" rx="7" ry="2.2" fill="#D5B16A" opacity="0.5" />
                {/* Candle cylinder */}
                <rect
                  x="-6.5"
                  y="-16"
                  width="13"
                  height="52"
                  rx="4"
                  fill={color}
                  stroke="#4B342B"
                  strokeOpacity="0.22"
                  strokeWidth="1"
                />
                {/* Shaded candle highlight */}
                <rect x="-3.5" y="-14" width="3.2" height="48" rx="1.5" fill="#FFFFFF" opacity="0.28" />
                {/* Delicate spiral stripe */}
                <path
                  d="M-6 2 L6 -6 M-6 15 L6 7 M-6 28 L6 20"
                  stroke="#FFFBF5"
                  strokeWidth="2.3"
                  strokeOpacity="0.62"
                />
                {/* Twisted wick */}
                <line x1="0" y1="-16" x2="0" y2="-24" stroke="#3A2A24" strokeWidth="1.9" strokeLinecap="round" />

                {isLit ? (
                  <g transform={`translate(0 -23.5) rotate(${leanDeg}) scale(${flameScale})`}>
                    <g
                      className={prefersReducedMotion ? undefined : 'candle-flame'}
                      style={{ animationDelay: `${i * -0.27}s`, transformOrigin: '0px 0px' }}
                    >
                      <circle cx="0" cy="-14" r="26" fill="url(#candleHaloGrad)" opacity={0.42 + level * 0.58} />
                      <path d="M0 -30 C-9.5 -14 -8.5 -2 0 2 C8.5 -2 9.5 -14 0 -30 Z" fill="#E9862E" />
                      <path d="M0 -22 C-5.2 -12 -4.6 -3 0 0 C4.6 -3 5.2 -12 0 -22 Z" fill="#FBE180" />
                      <ellipse cx="0" cy="-5.5" rx="2.4" ry="4.4" fill="#FFFDF6" />
                    </g>
                  </g>
                ) : (
                  /* Delicate rising curled smoke trail + fading wick ember */
                  <g transform="translate(0 -24)">
                    <circle cx="0" cy="0" r="1.7" fill="#C4694A" opacity="0.6" />
                    <path
                      d="M0 -2 C-8 -16 10 -28 1 -46"
                      fill="none"
                      stroke="#928078"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      opacity="0.48"
                      className={prefersReducedMotion ? undefined : 'candle-smoke'}
                      style={{ transformOrigin: '0px 0px' }}
                    />
                    <path
                      d="M2 -5 C10 -20 -6 -34 6 -52"
                      fill="none"
                      stroke="#B3A39B"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      opacity="0.34"
                      className={prefersReducedMotion ? undefined : 'candle-smoke'}
                      style={{ animationDelay: '0.2s', transformOrigin: '0px 0px' }}
                    />
                  </g>
                )}
              </g>
            );
          })}

          {/* PULLED-OUT 3D TRIANGULAR WEDGE SLICE ON ITS OWN MINI PORCELAIN PLATE! */}
          <AnimatePresence>
            {isCut && (
              <motion.g
                initial={{ x: 0, y: 0, opacity: 0.92, scale: 0.96 }}
                animate={{ x: 102, y: 42, opacity: 1, scale: 1 }}
                transition={{
                  type: 'spring',
                  stiffness: 140,
                  damping: 16,
                  delay: 0.08,
                }}
              >
                {/* Mini porcelain dessert plate beneath separated slice */}
                <ellipse cx="282" cy="310" rx="74" ry="16" fill="#462F24" opacity="0.18" />
                <ellipse
                  cx="282"
                  cy="304"
                  rx="68"
                  ry="15"
                  fill="url(#standPorcelain)"
                  stroke="#7A6558"
                  strokeOpacity="0.25"
                  strokeWidth="1.2"
                />
                <ellipse cx="282" cy="301" rx="58" ry="10.5" fill="#FFFDF9" opacity="0.94" />
                <ellipse cx="282" cy="302" rx="62" ry="12" fill="none" stroke="#D8B36A" strokeOpacity="0.52" strokeWidth="1" />

                {/* Left exposed cross-section of slice showing lush sponge & cream layers */}
                <SpongeLayersCrossSection
                  palette={palette}
                  clipId="slice-exposed-face"
                  pathD="M242 192 L242 292 L302 308 L302 208 Z"
                  startX={242}
                  endX={304}
                  topY={192}
                  height={116}
                />

                {/* Curved frosted outer back of the wedge slice */}
                <path
                  d="M302 208 L302 308 C318 302 328 294 334 286 L334 188 C328 196 318 202 302 208 Z"
                  fill={palette.frostingSide}
                  stroke="#5C4136"
                  strokeOpacity="0.24"
                  strokeWidth="1.1"
                />

                {/* Top triangular frosted surface of wedge */}
                <path
                  d="M242 192 L302 208 C318 202 328 196 334 188 L242 192 Z"
                  fill={palette.frostingTop}
                  stroke="#5C4136"
                  strokeOpacity="0.22"
                  strokeWidth="1.1"
                />
                {/* Cream rosette & topping riding faithfully on top of the slice! */}
                <g transform="translate(302 204)">
                  <ellipse cx="0" cy="1" rx="11" ry="6.5" fill={palette.rosette} stroke={palette.rosetteShade} strokeWidth="0.9" />
                  <ellipse cx="-1.5" cy="-2" rx="6" ry="3.6" fill={palette.frostingTop} />
                </g>
                <ToppingItem topping={topping} x={282} y={190} idx={0} />
              </motion.g>
            )}
          </AnimatePresence>
        </svg>

        {/* Falling sponge crumbs, cream drops & golden sparkles right on slice moment */}
        <AnimatePresence>
          {isCut && !prefersReducedMotion && (
            <div className="pointer-events-none absolute inset-0" aria-hidden="true">
              {[
                { left: '54%', top: '62%', x: -18, y: 24, c: palette.spongeDark, s: 6 },
                { left: '58%', top: '60%', x: 22, y: 30, c: palette.fillingAccent, s: 7 },
                { left: '56%', top: '58%', x: 46, y: 18, c: '#F5C967', s: 6 },
                { left: '61%', top: '66%', x: 34, y: 38, c: palette.spongeMid, s: 5 },
                { left: '50%', top: '64%', x: -28, y: 34, c: palette.rosette, s: 6 },
                { left: '65%', top: '62%', x: 52, y: 28, c: palette.spongeLight, s: 5 },
              ].map((p, i) => (
                <motion.span
                  key={i}
                  initial={{ opacity: 1, x: 0, y: 0, scale: 0.4 }}
                  animate={{ opacity: 0, x: p.x, y: p.y, scale: 1.25 }}
                  transition={{ duration: 0.95, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute rounded-full"
                  style={{ left: p.left, top: p.top, width: p.s, height: p.s, backgroundColor: p.c }}
                />
              ))}
            </div>
          )}
        </AnimatePresence>

        {/* INTERACTIVE DRAGGABLE CAKE KNIFE */}
        {mode === 'cutting' && (
          <motion.div
            onPointerDown={handleKnifePointerDown}
            onPointerMove={handleKnifePointerMove}
            onPointerUp={handleKnifePointerUp}
            onPointerCancel={handleKnifePointerUp}
            initial={{ opacity: 0, y: -22, rotate: -18 }}
            animate={{
              opacity: 1,
              y: cutProgress * 124,
              rotate: draggingKnife ? -3 + cutProgress * 8 : -16,
            }}
            transition={
              draggingKnife ? { duration: 0.001 } : { type: 'spring', stiffness: 210, damping: 20 }
            }
            className="absolute left-[54%] top-[24%] -translate-x-1/2 z-30 cursor-grab active:cursor-grabbing touch-none flex flex-col items-center"
            role="slider"
            aria-label="Drag cake knife down to slice the birthday cake"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(cutProgress * 100)}
          >
            <svg
              viewBox="0 0 210 56"
              className="w-44 sm:w-56 h-auto drop-shadow-[0_12px_18px_rgba(58,42,36,0.28)] pointer-events-none"
            >
              <defs>
                <linearGradient id="knifeSteel" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="48%" stopColor="#DFE2E4" />
                  <stop offset="100%" stopColor="#9DA1A5" />
                </linearGradient>
                <linearGradient id="knifeWood" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#A65E46" />
                  <stop offset="55%" stopColor="#7A3E2D" />
                  <stop offset="100%" stopColor="#52261B" />
                </linearGradient>
              </defs>
              {/* Polished brushed steel cake blade */}
              <path
                d="M12 31 C42 12 108 11 130 20 L130 33 L28 36 C16 36 8 34 12 31 Z"
                fill="url(#knifeSteel)"
                stroke="#5A5D60"
                strokeWidth="1.2"
              />
              {/* Blade edge glint */}
              <path
                d="M24 27 C58 17 104 17 124 22"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="round"
                opacity="0.82"
              />
              {/* Brass bolster */}
              <rect
                x="128"
                y="18"
                width="10"
                height="17"
                rx="2.5"
                fill="#E2BE74"
                stroke="#7E612E"
                strokeWidth="1.1"
              />
              {/* Ergonomic rosewood handle with brass rivets */}
              <path
                d="M138 18 C164 15 196 17 200 26.5 C196 36 164 38 138 35 Z"
                fill="url(#knifeWood)"
                stroke="#3C1B12"
                strokeWidth="1.2"
              />
              <circle cx="155" cy="26.5" r="2.6" fill="#F2D791" />
              <circle cx="176" cy="26.5" r="2.6" fill="#F2D791" />
            </svg>
            <span className="mt-1 px-3.5 py-1 rounded-full bg-[#fbf5e9]/95 border border-[#7a3e48]/35 font-mono text-[10px] text-[#7a3e48] shadow-sm whitespace-nowrap">
              {cutProgress > 0.04
                ? `slicing… ${Math.round(cutProgress * 100)}%`
                : 'drag knife down to slice'}
            </span>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
};
