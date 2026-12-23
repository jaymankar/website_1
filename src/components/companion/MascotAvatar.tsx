import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { DEFAULT_MASCOT_EXPRESSIONS } from '../../assets/mascot/defaultMascotAssets';
import type { MascotExpression } from '../../types/diary';

export type MascotPropMode =
  | 'none'
  | 'party'
  | 'lock'
  | 'wizard'
  | 'ticket'
  | 'garden'
  | 'ribbon'
  | 'letter'
  | 'music'
  | 'quiz'
  | 'window';

interface MascotAvatarProps {
  expression: MascotExpression;
  expressions: Partial<Record<MascotExpression, string>>;
  className?: string;
  blinking?: boolean;
  isDragging?: boolean;
  popping?: boolean;
  facing?: 1 | -1;
  propMode?: MascotPropMode;
  reducedMotion?: boolean;
  alt?: string;
}

/**
 * Small paper-ink expression glyph overlay used when a custom uploaded PNG
 * falls back to the creator's idle PNG for a missing expression.
 */
const ExpressionOverlayGlyph: React.FC<{ expression: MascotExpression; reducedMotion?: boolean }> = ({
  expression,
  reducedMotion,
}) => {
  if (expression === 'sleeping') {
    return (
      <motion.span
        animate={reducedMotion ? undefined : { y: [0, -6, 0], opacity: [0.65, 1, 0.65] }}
        transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
        className="pointer-events-none absolute -top-2 right-1 font-hand text-xl font-bold text-[#634f47] select-none drop-shadow-sm"
        aria-hidden="true"
      >
        Zzz
      </motion.span>
    );
  }
  if (expression === 'confused') {
    return (
      <motion.span
        animate={reducedMotion ? undefined : { rotate: [-10, 10, -10] }}
        transition={{ repeat: Infinity, duration: 1.8, ease: 'easeInOut' }}
        className="pointer-events-none absolute -top-2 right-1 font-display text-2xl font-bold text-terracotta select-none"
        aria-hidden="true"
      >
        ?
      </motion.span>
    );
  }
  if (expression === 'thinking') {
    return (
      <motion.span
        animate={reducedMotion ? undefined : { scale: [0.95, 1.08, 0.95] }}
        transition={{ repeat: Infinity, duration: 1.8, ease: 'easeInOut' }}
        className="pointer-events-none absolute -top-1.5 right-0 font-mono text-sm font-bold text-[#634f47] bg-[#fffaf0]/95 rounded-full px-1.5 border border-[#3a2a24]/15 shadow-sm select-none"
        aria-hidden="true"
      >
        …
      </motion.span>
    );
  }
  if (expression === 'surprised') {
    return (
      <motion.span
        initial={{ scale: 0.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="pointer-events-none absolute -top-2 right-1 font-display text-2xl font-bold text-[#e3b04b] drop-shadow-sm select-none"
        aria-hidden="true"
      >
        !
      </motion.span>
    );
  }
  if (expression === 'crying') {
    return (
      <motion.svg
        viewBox="0 0 18 22"
        className="pointer-events-none absolute top-4 left-2 w-4 h-5 select-none"
        animate={reducedMotion ? undefined : { y: [0, 3, 0], opacity: [0.85, 1, 0.85] }}
        transition={{ repeat: Infinity, duration: 1.9, ease: 'easeInOut' }}
        aria-hidden="true"
      >
        <path
          d="M9 1 C5 7 3 11 3 14.5 C3 18 5.7 20.5 9 20.5 C12.3 20.5 15 18 15 14.5 C15 11 13 7 9 1 Z"
          fill="#8EC5D9"
          stroke="#3A2A24"
          strokeWidth="1.4"
        />
      </motion.svg>
    );
  }
  if (expression === 'celebrating') {
    return (
      <motion.span
        animate={reducedMotion ? undefined : { scale: [0.9, 1.15, 0.9], rotate: [-8, 8, -8] }}
        transition={{ repeat: Infinity, duration: 1.2, ease: 'easeInOut' }}
        className="pointer-events-none absolute -top-2 right-0 text-base select-none"
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-[#E3B04B]">
          <path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z" />
        </svg>
      </motion.span>
    );
  }
  return null;
};

/**
 * Reusable mascot renderer used identically by both the persistent corner companion
 * and the dashboard live preview. Guarantees consistent dimensions & PNG transparency.
 */
export const MascotAvatar: React.FC<MascotAvatarProps> = ({
  expression,
  expressions,
  className = '',
  blinking = false,
  isDragging = false,
  popping = false,
  facing = 1,
  propMode = 'none',
  reducedMotion = false,
  alt = 'Companion mascot',
}) => {
  const effectiveExpr: MascotExpression = isDragging ? 'surprised' : expression;
  const cleanSrc = (s?: string) => {
    const trimmed = typeof s === 'string' ? s.trim() : '';
    return trimmed.length > 0 && !trimmed.startsWith('blob:') ? trimmed : undefined;
  };
  const exactPng = cleanSrc(expressions[effectiveExpr]);
  const fallbackIdlePng = cleanSrc(expressions.idle);
  const defaultPng = DEFAULT_MASCOT_EXPRESSIONS[effectiveExpr] || DEFAULT_MASCOT_EXPRESSIONS.idle;
  const [failedSrcs, setFailedSrcs] = React.useState<Record<string, boolean>>({});
  const candidatePng = exactPng || fallbackIdlePng || defaultPng;
  const activePng = failedSrcs[candidatePng] ? defaultPng : candidatePng;
  const usingFallbackPng =
    (!exactPng || Boolean(failedSrcs[exactPng])) &&
    Boolean(fallbackIdlePng && !failedSrcs[fallbackIdlePng]) &&
    effectiveExpr !== 'idle';

  const isPartyMode = propMode === 'party';
  const isMusicMode = propMode === 'music';
  const isQuizMode = propMode === 'quiz';
  const isWindowMode = propMode === 'window';

  return (
    <div className={`relative w-full h-full flex items-end justify-center ${className}`}>
      <AnimatePresence mode="wait" initial={false}>
        {activePng ? (
          <motion.div
            key={`png-${activePng === exactPng ? effectiveExpr : activePng === fallbackIdlePng ? 'idle-fallback' : 'default'}-${effectiveExpr}`}
            initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: reducedMotion ? 1 : 0.92 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full h-full flex items-end justify-center"
            style={{ transform: `scaleX(${facing})`, transition: 'transform 240ms ease' }}
          >
            <img
              src={activePng}
              alt={alt}
              draggable={false}
              onError={() => {
                if (activePng !== defaultPng) {
                  setFailedSrcs((prev) => (prev[activePng] ? prev : { ...prev, [activePng]: true }));
                }
              }}
              className="w-full h-full object-contain object-bottom select-none pointer-events-none drop-shadow-[0_6px_14px_rgba(58,42,36,0.22)]"
            />
            {usingFallbackPng && (
              <div style={{ transform: `scaleX(${facing})` }}>
                <ExpressionOverlayGlyph expression={effectiveExpr} reducedMotion={reducedMotion} />
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div
            key={`svg-${effectiveExpr}`}
            initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: reducedMotion ? 1 : 0.94 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full h-full flex items-end justify-center"
          >
            <svg
              viewBox="0 0 120 140"
              className="w-full h-full drop-shadow-[0_6px_12px_rgba(58,42,36,0.22)]"
              style={{ transform: `scaleX(${facing})`, transition: 'transform 240ms ease' }}
              role="img"
              aria-label={alt}
            >
              {/* Soft warm shadow underneath */}
              <ellipse cx="60" cy="128" rx="26" ry="5.5" fill="rgba(58,42,36,0.16)" />

              {/* Tiny sneakers + legs */}
              <g>
                <motion.rect
                  x="45"
                  y="107"
                  width="10"
                  height="16"
                  rx="4"
                  fill="#F5C9A8"
                  stroke="#3A2A24"
                  strokeWidth="2.4"
                  animate={isDragging && !reducedMotion ? { rotate: [0, -18, 12, 0] } : { rotate: 0 }}
                  style={{ originX: '50px', originY: '108px' }}
                  transition={{ repeat: isDragging ? Infinity : 0, duration: 0.35 }}
                />
                <motion.rect
                  x="65"
                  y="107"
                  width="10"
                  height="16"
                  rx="4"
                  fill="#F5C9A8"
                  stroke="#3A2A24"
                  strokeWidth="2.4"
                  animate={isDragging && !reducedMotion ? { rotate: [0, 18, -12, 0] } : { rotate: 0 }}
                  style={{ originX: '70px', originY: '108px' }}
                  transition={{ repeat: isDragging ? Infinity : 0, duration: 0.35 }}
                />
                <ellipse cx="48" cy="123" rx="9" ry="5" fill="#FBF6ED" stroke="#3A2A24" strokeWidth="2.4" />
                <ellipse cx="72" cy="123" rx="9" ry="5" fill="#FBF6ED" stroke="#3A2A24" strokeWidth="2.4" />
              </g>

              {/* Sunny mustard-yellow shorts */}
              <path
                d="M40 94 L80 94 L83 111 Q70 113 62 111 L60 104 L58 111 Q48 113 37 111 Z"
                fill="#E3B04B"
                stroke="#3A2A24"
                strokeWidth="2.6"
                strokeLinejoin="round"
              />

              {/* Cozy terracotta-red tee */}
              <path
                d="M36 74 Q60 68 84 74 L86 98 Q60 103 34 98 Z"
                fill="#D05746"
                stroke="#3A2A24"
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
              <path d="M51 72 Q60 79 69 72" fill="none" stroke="#3A2A24" strokeWidth="2.2" strokeLinecap="round" />

              {/* Left arm */}
              <motion.g
                animate={
                  reducedMotion
                    ? undefined
                    : effectiveExpr === 'celebrating' || effectiveExpr === 'happy'
                    ? { rotate: [0, -32, -8, -32, 0] }
                    : effectiveExpr === 'sleeping'
                    ? { rotate: 10 }
                    : { rotate: [0, -6, 0] }
                }
                transition={{
                  repeat: effectiveExpr === 'sleeping' ? 0 : Infinity,
                  duration: effectiveExpr === 'celebrating' ? 0.72 : 2.8,
                }}
                style={{ originX: '37px', originY: '79px' }}
              >
                <path d="M36 77 Q22 76 19 88" fill="none" stroke="#3A2A24" strokeWidth="9" strokeLinecap="round" />
                <path d="M36 77 Q22 76 19 88" fill="none" stroke="#D05746" strokeWidth="4.6" strokeLinecap="round" />
                <circle cx="19" cy="89" r="5.5" fill="#F5C9A8" stroke="#3A2A24" strokeWidth="2.3" />
              </motion.g>

              {/* Right arm + scene-aware prop */}
              <motion.g
                animate={
                  reducedMotion
                    ? undefined
                    : popping
                    ? { rotate: [-28, -48, -14] }
                    : effectiveExpr === 'celebrating'
                    ? { rotate: [0, 26, 4, 24, 0] }
                    : effectiveExpr === 'thinking'
                    ? { rotate: -34 }
                    : { rotate: [0, 6, 0] }
                }
                transition={{
                  duration: popping ? 0.32 : 2.5,
                  repeat: popping || effectiveExpr === 'thinking' ? 0 : Infinity,
                }}
                style={{ originX: '83px', originY: '79px' }}
              >
                <path d="M84 77 Q97 75 100 86" fill="none" stroke="#3A2A24" strokeWidth="9" strokeLinecap="round" />
                <path d="M84 77 Q97 75 100 86" fill="none" stroke="#D05746" strokeWidth="4.6" strokeLinecap="round" />
                <circle cx="100" cy="87" r="5.5" fill="#F5C9A8" stroke="#3A2A24" strokeWidth="2.3" />

                {/* Prop: Birthday Party Popper Cracker */}
                {(isPartyMode || effectiveExpr === 'celebrating') && (
                  <g transform="translate(98, 80) rotate(-32)">
                    <polygon points="0,8 22,-4 18,14" fill="#E3B04B" stroke="#3A2A24" strokeWidth="2" strokeLinejoin="round" />
                    <line x1="6" y1="6" x2="10" y2="11" stroke="#D98E9B" strokeWidth="2.2" />
                    <line x1="12" y1="2" x2="15" y2="9" stroke="#8FA68A" strokeWidth="2.2" />
                    {popping && (
                      <g>
                        <circle cx="28" cy="-4" r="3" fill="#D98E9B" />
                        <circle cx="32" cy="6" r="2.6" fill="#8FA68A" />
                        <circle cx="26" cy="14" r="2.8" fill="#C4694A" />
                        <line x1="22" y1="-2" x2="36" y2="-10" stroke="#E3B04B" strokeWidth="2.2" strokeLinecap="round" />
                        <line x1="24" y1="4" x2="39" y2="5" stroke="#D98E9B" strokeWidth="2" strokeLinecap="round" />
                      </g>
                    )}
                  </g>
                )}

                {propMode === 'lock' && effectiveExpr !== 'celebrating' && (
                  <g transform="translate(101, 82) rotate(-20)">
                    <circle cx="0" cy="0" r="5.5" fill="#E3B04B" stroke="#3A2A24" strokeWidth="2" />
                    <rect x="5" y="-2" width="12" height="4" fill="#E3B04B" stroke="#3A2A24" strokeWidth="1.6" />
                    <line x1="13" y1="2" x2="13" y2="6" stroke="#3A2A24" strokeWidth="2" />
                  </g>
                )}

                {propMode === 'wizard' && effectiveExpr !== 'celebrating' && (
                  <g transform="translate(99, 82) rotate(-38)">
                    <rect x="0" y="-3" width="18" height="6" rx="1" fill="#E3B04B" stroke="#3A2A24" strokeWidth="1.8" />
                    <polygon points="18,-3 24,0 18,3" fill="#F5C9A8" stroke="#3A2A24" strokeWidth="1.5" />
                  </g>
                )}

                {propMode === 'ticket' && effectiveExpr !== 'celebrating' && (
                  <g transform="translate(100, 84) rotate(-18)">
                    <line x1="0" y1="4" x2="6" y2="-14" stroke="#5E7459" strokeWidth="2.4" strokeLinecap="round" />
                    <circle cx="7" cy="-16" r="5.5" fill="#D98E9B" stroke="#3A2A24" strokeWidth="1.8" />
                  </g>
                )}

                {propMode === 'garden' && effectiveExpr !== 'celebrating' && (
                  <g transform="translate(96, 84)">
                    <rect x="0" y="0" width="14" height="10" rx="2" fill="#8FA68A" stroke="#3A2A24" strokeWidth="1.8" />
                    <line x1="14" y1="6" x2="21" y2="0" stroke="#8FA68A" strokeWidth="3.5" strokeLinecap="round" />
                    <line x1="14" y1="6" x2="21" y2="0" stroke="#3A2A24" strokeWidth="1.5" strokeLinecap="round" />
                  </g>
                )}

                {propMode === 'ribbon' && effectiveExpr !== 'celebrating' && (
                  <g transform="translate(100, 84) rotate(-25)">
                    <circle cx="0" cy="-3" r="3.2" fill="none" stroke="#3A2A24" strokeWidth="1.8" />
                    <circle cx="0" cy="4" r="3.2" fill="none" stroke="#3A2A24" strokeWidth="1.8" />
                    <line x1="3" y1="-2" x2="15" y2="4" stroke="#634F47" strokeWidth="2" />
                    <line x1="3" y1="3" x2="15" y2="-3" stroke="#634F47" strokeWidth="2" />
                  </g>
                )}

                {propMode === 'letter' && effectiveExpr !== 'celebrating' && (
                  <g transform="translate(90, 82) rotate(-10)">
                    <rect x="0" y="0" width="20" height="14" rx="2" fill="#FBF6ED" stroke="#3A2A24" strokeWidth="1.9" />
                    <path d="M0 0 L10 8 L20 0" fill="none" stroke="#3A2A24" strokeWidth="1.6" />
                    <circle cx="10" cy="8" r="2.8" fill="#D98E9B" />
                  </g>
                )}
              </motion.g>

              {/* Cute round chibi head */}
              <path
                d="M31 48 C28 32, 39 18, 60 18 C82 18, 92 31, 89 48 C93 53, 92 65, 84 68 C78 73, 44 74, 34 68 C26 64, 26 53, 31 48 Z"
                fill="#F5C9A8"
                stroke="#3A2A24"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />

              {/* Hair cap */}
              <path
                d="M31 44 C30 25, 44 16, 61 16 C79 16, 90 26, 89 44 C82 32, 72 29, 60 31 C49 29, 39 33, 31 44 Z"
                fill="#3A2A24"
                stroke="#3A2A24"
                strokeWidth="2"
                strokeLinejoin="round"
              />

              {/* Cozy Headphones in Record Player Room */}
              {isMusicMode && (
                <g>
                  <path d="M30 46 C30 14, 90 14, 90 46" fill="none" stroke="#C4694A" strokeWidth="5" />
                  <rect x="23" y="42" width="11" height="19" rx="5" fill="#FBF6ED" stroke="#3A2A24" strokeWidth="2.3" />
                  <rect x="86" y="42" width="11" height="19" rx="5" fill="#FBF6ED" stroke="#3A2A24" strokeWidth="2.3" />
                </g>
              )}

              {/* Striped Birthday Party Cap on Finale / Celebrating */}
              {(isPartyMode || effectiveExpr === 'celebrating') && (
                <g transform="translate(60, 18) rotate(-8)">
                  <polygon points="-18,6 0,-30 18,6" fill="#D98E9B" stroke="#3A2A24" strokeWidth="2.4" strokeLinejoin="round" />
                  <line x1="-11" y1="-6" x2="11" y2="-6" stroke="#FBF6ED" strokeWidth="3.5" />
                  <line x1="-6" y1="-16" x2="6" y2="-16" stroke="#E3B04B" strokeWidth="3.5" />
                  <circle cx="0" cy="-31" r="5" fill="#E3B04B" stroke="#3A2A24" strokeWidth="2" />
                </g>
              )}

              {/* Thick cheeky eyebrows tuned per expression */}
              <path
                d={
                  effectiveExpr === 'confused'
                    ? 'M38 35 Q45 31 52 38'
                    : effectiveExpr === 'crying'
                    ? 'M39 40 Q46 37 52 34'
                    : effectiveExpr === 'surprised'
                    ? 'M38 34 Q46 28 53 34'
                    : effectiveExpr === 'sleeping'
                    ? 'M39 40 Q46 38 52 40'
                    : 'M38 38 Q46 32 53 38'
                }
                fill="none"
                stroke="#3A2A24"
                strokeWidth="4.3"
                strokeLinecap="round"
              />
              <path
                d={
                  effectiveExpr === 'confused'
                    ? 'M68 38 Q75 39 82 35'
                    : effectiveExpr === 'crying'
                    ? 'M68 34 Q74 37 81 40'
                    : effectiveExpr === 'surprised'
                    ? 'M67 34 Q74 28 82 34'
                    : effectiveExpr === 'sleeping'
                    ? 'M68 40 Q74 38 81 40'
                    : 'M67 38 Q74 32 82 38'
                }
                fill="none"
                stroke="#3A2A24"
                strokeWidth="4.3"
                strokeLinecap="round"
              />

              {/* Expressive eyes across all 8 expressions */}
              {effectiveExpr === 'happy' || effectiveExpr === 'celebrating' ? (
                <g fill="none" stroke="#3A2A24" strokeWidth="2.9" strokeLinecap="round">
                  <path d="M40 48 Q46 42 52 48" />
                  <path d="M68 48 Q74 42 80 48" />
                </g>
              ) : effectiveExpr === 'sleeping' ? (
                <g fill="none" stroke="#3A2A24" strokeWidth="2.6" strokeLinecap="round">
                  <path d="M40 48 Q46 53 52 48" />
                  <path d="M68 48 Q74 53 80 48" />
                </g>
              ) : effectiveExpr === 'crying' ? (
                <g>
                  <path d="M40 48 Q46 52 52 48" fill="none" stroke="#3A2A24" strokeWidth="2.6" strokeLinecap="round" />
                  <path d="M68 48 Q74 52 80 48" fill="none" stroke="#3A2A24" strokeWidth="2.6" strokeLinecap="round" />
                  {/* Gentle glistening tear drops */}
                  <ellipse cx="42" cy="54" rx="2.2" ry="3.2" fill="#8EC5D9" opacity="0.9" />
                  <ellipse cx="78" cy="55" rx="2.2" ry="3.4" fill="#8EC5D9" opacity="0.9" />
                </g>
              ) : blinking ? (
                <g stroke="#3A2A24" strokeWidth="2.6" strokeLinecap="round">
                  <line x1="40" y1="48" x2="52" y2="48" />
                  <line x1="68" y1="48" x2="80" y2="48" />
                </g>
              ) : (
                <g>
                  <ellipse
                    cx={effectiveExpr === 'thinking' ? 48 : 46}
                    cy={effectiveExpr === 'thinking' ? 46 : 48}
                    rx={effectiveExpr === 'surprised' ? 5.6 : 4.6}
                    ry={effectiveExpr === 'surprised' ? 6.4 : 5.2}
                    fill="#3A2A24"
                  />
                  <ellipse
                    cx={effectiveExpr === 'thinking' ? 76 : 74}
                    cy={effectiveExpr === 'thinking' ? 46 : 48}
                    rx={effectiveExpr === 'surprised' ? 5.6 : 4.6}
                    ry={effectiveExpr === 'surprised' ? 6.4 : 5.2}
                    fill="#3A2A24"
                  />
                  <circle cx={effectiveExpr === 'thinking' ? 49.5 : 47.5} cy={effectiveExpr === 'thinking' ? 44 : 46} r="1.7" fill="#FFFDF8" />
                  <circle cx={effectiveExpr === 'thinking' ? 77.5 : 75.5} cy={effectiveExpr === 'thinking' ? 44 : 46} r="1.7" fill="#FFFDF8" />
                </g>
              )}

              {/* Glasses / shades for Quiz & Window rooms */}
              {isQuizMode && (
                <g fill="none" stroke="#634F47" strokeWidth="2">
                  <circle cx="46" cy="48" r="8.5" />
                  <circle cx="74" cy="48" r="8.5" />
                  <line x1="54.5" y1="48" x2="65.5" y2="48" />
                </g>
              )}
              {isWindowMode && (
                <g fill="rgba(217,142,155,0.42)" stroke="#A65236" strokeWidth="1.8">
                  <circle cx="46" cy="48" r="8.2" />
                  <circle cx="74" cy="48" r="8.2" />
                  <line x1="54.2" y1="48" x2="65.8" y2="48" />
                </g>
              )}

              {/* Rosy cheeks */}
              <ellipse
                cx="37"
                cy="57"
                rx="5.5"
                ry="3.2"
                fill="#E99AA7"
                opacity={effectiveExpr === 'happy' || effectiveExpr === 'celebrating' || effectiveExpr === 'crying' ? 0.85 : 0.55}
              />
              <ellipse
                cx="83"
                cy="57"
                rx="5.5"
                ry="3.2"
                fill="#E99AA7"
                opacity={effectiveExpr === 'happy' || effectiveExpr === 'celebrating' || effectiveExpr === 'crying' ? 0.85 : 0.55}
              />

              {/* Mouth per expression */}
              {effectiveExpr === 'surprised' ? (
                <ellipse cx="60" cy="61" rx="4.2" ry="5" fill="#C4694A" stroke="#3A2A24" strokeWidth="2" />
              ) : effectiveExpr === 'confused' ? (
                <path d="M53 61 Q58 58 62 62 Q65 64 68 60" fill="none" stroke="#3A2A24" strokeWidth="2.3" strokeLinecap="round" />
              ) : effectiveExpr === 'thinking' ? (
                <circle cx="62" cy="61" r="2.6" fill="#C4694A" stroke="#3A2A24" strokeWidth="1.8" />
              ) : effectiveExpr === 'sleeping' ? (
                <ellipse cx="60" cy="61" rx="3" ry="2.2" fill="#C4694A" stroke="#3A2A24" strokeWidth="1.7" />
              ) : effectiveExpr === 'crying' ? (
                <path d="M54 62 Q60 58 66 62" fill="none" stroke="#3A2A24" strokeWidth="2.3" strokeLinecap="round" />
              ) : effectiveExpr === 'happy' || effectiveExpr === 'celebrating' ? (
                <path d="M51 57 Q60 69 69 57 Z" fill="#C4694A" stroke="#3A2A24" strokeWidth="2.1" strokeLinejoin="round" />
              ) : (
                <path d="M53 59 Q60 65 67 59" fill="none" stroke="#3A2A24" strokeWidth="2.4" strokeLinecap="round" />
              )}

              {/* Subtle floating SVG expression mark */}
              {effectiveExpr === 'sleeping' && (
                <text x="92" y="24" fontFamily="Caveat, cursive" fontSize="18" fontWeight="700" fill="#634F47">
                  Zzz
                </text>
              )}
              {effectiveExpr === 'confused' && (
                <text x="93" y="26" fontFamily="Fraunces, serif" fontSize="22" fontWeight="700" fill="#C4694A">
                  ?
                </text>
              )}
              {effectiveExpr === 'surprised' && (
                <text x="95" y="26" fontFamily="Fraunces, serif" fontSize="22" fontWeight="700" fill="#E3B04B">
                  !
                </text>
              )}
              {effectiveExpr === 'thinking' && (
                <g fill="#7F6B62">
                  <circle cx="94" cy="28" r="2.2" />
                  <circle cx="100" cy="21" r="3" />
                  <circle cx="107" cy="14" r="3.8" />
                </g>
              )}
            </svg>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
