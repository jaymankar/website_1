import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowDown, RotateCcw } from 'lucide-react';
import { useDiary } from '../../../context/DiaryContext';
import { useLive } from '../../../context/LiveContext';
import { useTimeoutRegistry } from '../../../hooks/useTimeoutRegistry';
import { diaryAudio } from '../../../utils/audio';
import { emitCompanion } from '../../../utils/companionEvents';
import { PencilCircleWord, PressedFlowerBloom } from '../../illustrations/HandDrawnSVGs';
import { SparkleBurst } from '../../illustrations/MagicalDetails';
import { RoomFrame, fireRoomSparkle } from './RoomFrame';

const RIBBON_COLORS = [
  { bg: '#D98E9B', edge: '#B66A78', bow: '#C57584' },
  { bg: '#8FA68A', edge: '#657C60', bow: '#779072' },
  { bg: '#E3B04B', edge: '#BD8C2D', bow: '#CE9B35' },
  { bg: '#C4694A', edge: '#9D4C30', bow: '#B1583A' },
];

interface Room5RibbonsProps {
  onBack: () => void;
  onNext: () => void;
}

export const Room5Ribbons: React.FC<Room5RibbonsProps> = ({ onBack, onNext }) => {
  const { data, prefersReducedMotion } = useDiary();
  const { reportGuestActivity } = useLive();
  const notes = data.notes.map((n) => n.trim()).filter(Boolean).slice(0, 8);
  const [pulled, setPulled] = useState<number[]>([]);
  const [activeNote, setActiveNote] = useState<number | null>(null);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const slidePlayedRef = useRef<number | null>(null);
  const { schedule } = useTimeoutRegistry();

  const requiredPulls = Math.min(5, notes.length);
  const unlocked = requiredPulls === 0 || pulled.length >= requiredPulls;

  const pullRibbon = (idx: number) => {
    setActiveNote(idx);
    setDraggingIdx(null);
    diaryAudio.playRibbonSlide();
    schedule(() => diaryAudio.playRibbonSnip(), 90);
    const isNew = !pulled.includes(idx);
    if (!isNew) return;

    const next = [...pulled, idx];
    setPulled(next);
    if (next.length === requiredPulls) {
      fireRoomSparkle(prefersReducedMotion);
      emitCompanion({
        expression: 'celebrating',
        eventKey: 'gameComplete',
      });
      reportGuestActivity('game_completed', 5, 'Unrolled the ribbon notes');
    } else {
      diaryAudio.playPop();
      emitCompanion({
        expression: 'happy',
        silent: true,
      });
    }
  };

  const handleReset = () => {
    diaryAudio.playPaperRustle();
    setPulled([]);
    setActiveNote(null);
    setDraggingIdx(null);
  };

  return (
    <RoomFrame
      sceneNumber={5}
      chapterLabel="the ribbon drawer"
      heading={
        <>
          Pull a hanging <PencilCircleWord>ribbon</PencilCircleWord>
        </>
      }
      instruction={
        requiredPulls === 0
          ? 'No ribbon notes added yet — continue whenever you are ready.'
          : `Drag down or tap any silk ribbon to untie and unroll a little note. Pull ${requiredPulls} to unlock the next room.`
      }
      bgColor="#F4E4E6"
      completed={unlocked}
      completionLine={`${requiredPulls} chhote raaz khul gaye — baaki bonus mein padh lena!`}
      onBack={onBack}
      onNext={onNext}
      nextDisabled={!unlocked}
    >
      <div className="w-full max-w-[780px] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-xs text-ink-soft tabular-nums">
          <span>{requiredPulls === 0 ? 'no notes saved' : `${pulled.length} / ${requiredPulls} ribbons needed`}</span>
          <div className="flex items-center gap-3">
            <span>{pulled.length} of {notes.length} unrolled</span>
            {pulled.length > 0 && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 text-terracotta underline underline-offset-4 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>retie</span>
              </button>
            )}
          </div>
        </div>

        {/* Drawer rail + hanging ribbons */}
        <div className="relative diary-card bg-[#EFE4D3] p-5 sm:p-7 stitched-inset overflow-hidden">
          <SparkleBurst active={unlocked && pulled.length >= requiredPulls} reducedMotion={prefersReducedMotion} />

          {/* Wooden top rod */}
          <div
            className="w-full h-3 rounded-full bg-[#A28164] shadow-inner mb-3"
            aria-hidden="true"
          />

          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5 sm:gap-3 pt-1">
            {notes.map((_, idx) => {
              const color = RIBBON_COLORS[idx % RIBBON_COLORS.length];
              const isPulled = pulled.includes(idx);
              const isActive = activeNote === idx;
              const isDragging = draggingIdx === idx;
              return (
                <div key={idx} className="relative flex flex-col items-center">
                  {/* Small tied silk bow knot at top of rod (unravels when pulled) */}
                  <motion.svg
                    viewBox="0 0 40 20"
                    className="pointer-events-none w-9 h-4 -mb-1.5 z-10 overflow-visible"
                    animate={
                      isPulled
                        ? { scaleX: 1.4, scaleY: 0.45, opacity: 0 }
                        : isDragging
                        ? { scaleX: 1.18, scaleY: 0.85, opacity: 0.85 }
                        : { scaleX: 1, scaleY: 1, opacity: 0.96 }
                    }
                    transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                    aria-hidden="true"
                  >
                    <path
                      d="M18 10 C8 2, 2 8, 7 15 C11 19, 17 13, 18 10 Z"
                      fill={color.bow}
                      stroke={color.edge}
                      strokeWidth="1"
                    />
                    <path
                      d="M22 10 C32 2, 38 8, 33 15 C29 19, 23 13, 22 10 Z"
                      fill={color.bow}
                      stroke={color.edge}
                      strokeWidth="1"
                    />
                    <circle cx="20" cy="10" r="2.6" fill={color.edge} />
                  </motion.svg>

                  <motion.button
                    type="button"
                    drag="y"
                    dragConstraints={{ top: 0, bottom: 56 }}
                    dragElastic={0.28}
                    onDragStart={() => {
                      setDraggingIdx(idx);
                      slidePlayedRef.current = null;
                    }}
                    onDrag={(_, info) => {
                      if (info.offset.y > 12 && slidePlayedRef.current !== idx) {
                        slidePlayedRef.current = idx;
                        diaryAudio.playRibbonSlide();
                      }
                    }}
                    onDragEnd={(_, info) => {
                      setDraggingIdx(null);
                      if (info.offset.y > 20) pullRibbon(idx);
                    }}
                    onClick={() => pullRibbon(idx)}
                    animate={
                      isPulled
                        ? { y: 20, rotate: 0, scaleY: 0.95 }
                        : prefersReducedMotion
                        ? { y: 0 }
                        : { y: 0, rotate: [-1.4, 1.4, -1.4] }
                    }
                    whileHover={{ y: isPulled ? 24 : 9 }}
                    transition={
                      !isPulled && !prefersReducedMotion
                        ? { rotate: { repeat: Infinity, duration: 3.6 + (idx % 3) * 0.6, ease: 'easeInOut' } }
                        : { type: 'spring', stiffness: 250, damping: 18 }
                    }
                    className="relative w-12 sm:w-14 h-28 sm:h-32 cursor-grab active:cursor-grabbing flex flex-col items-center justify-between pt-3 pb-5 shadow-md touch-none"
                    style={{
                      backgroundColor: color.bg,
                      borderLeft: `1px dashed ${color.edge}`,
                      borderRight: `1px dashed ${color.edge}`,
                      clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 84%, 0 100%)',
                    }}
                    aria-label={`Pull ribbon ${idx + 1}`}
                  >
                    <span className="font-mono text-[11px] font-medium text-[#fffaf2] tabular-nums">
                      0{idx + 1}
                    </span>
                    <ArrowDown
                      className={`w-3.5 h-3.5 text-[#fffaf2]/90 transition-transform ${
                        isPulled ? 'rotate-180 opacity-60' : ''
                      }`}
                    />
                  </motion.button>
                  <span
                    className={`mt-7 font-mono text-[10px] ${
                      isActive ? 'text-terracotta font-medium' : isPulled ? 'text-sage-deep' : 'text-ink-muted'
                    }`}
                  >
                    {isPulled ? 'read' : 'pull'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Unrolled note parchment card */}
        <motion.div
          key={activeNote ?? 'empty'}
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 24 }}
          className="relative diary-card lined-paper p-6 sm:p-8 text-center min-h-[124px] flex flex-col items-center justify-center overflow-hidden"
        >
          {activeNote === null ? (
            <p className="font-hand text-2xl text-ink-muted">
              Pull your first ribbon above to unroll a handwritten reason…
            </p>
          ) : (
            <>
              <div className="pointer-events-none hidden sm:block absolute -bottom-3 -right-3 opacity-65 rotate-12">
                <PressedFlowerBloom type="rose" size={44} bloomed />
              </div>
              <span className="font-label text-terracotta mb-2">
                reason no. {String(activeNote + 1).padStart(2, '0')}
              </span>
              <p className="font-hand text-3xl text-ink leading-snug max-w-xl">
                &ldquo;{notes[activeNote]}&rdquo;
              </p>
            </>
          )}
        </motion.div>
      </div>
    </RoomFrame>
  );
};
