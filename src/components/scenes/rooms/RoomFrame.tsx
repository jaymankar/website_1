import React from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useDiary } from '../../../context/DiaryContext';
import { PressedFlowerBloom, type FlowerType } from '../../illustrations/HandDrawnSVGs';
import { diaryAudio } from '../../../utils/audio';

export const ROOM_META: {
  scene: number;
  label: string;
  flower: FlowerType;
  tint: string;
}[] = [
  { scene: 3, label: 'window', flower: 'daisy', tint: '#EBDDC6' },
  { scene: 4, label: 'garden', flower: 'rose', tint: '#ECEEE6' },
  { scene: 5, label: 'ribbons', flower: 'buttercup', tint: '#F4E4E6' },
  { scene: 6, label: 'quiz', flower: 'cosmos', tint: '#F7EFE2' },
  { scene: 7, label: 'record', flower: 'lavender', tint: '#EBDDC6' },
  { scene: 9, label: 'promises', flower: 'daisy', tint: '#ECEEE6' },
  { scene: 8, label: 'letter', flower: 'rose', tint: '#F4E4E6' },
];

export function fireRoomSparkle(reducedMotion: boolean) {
  diaryAudio.playChime();
  if (reducedMotion) return;
  void confetti({
    particleCount: 28,
    spread: 68,
    startVelocity: 24,
    origin: { x: 0.5, y: 0.55 },
    colors: ['#D98E9B', '#E3B04B', '#8FA68A', '#C4694A', '#FFF8EC'],
    scalar: 0.9,
    ticks: 130,
    gravity: 0.65,
  });
}

interface RoomFrameProps {
  sceneNumber: number;
  chapterLabel: string;
  heading: React.ReactNode;
  instruction: string;
  bgColor: string;
  completed?: boolean;
  completionLine?: string;
  nextLabel?: string;
  onBack: () => void;
  onNext: () => void;
  nextDisabled?: boolean;
  children: React.ReactNode;
}

export const RoomFrame: React.FC<RoomFrameProps> = ({
  sceneNumber,
  chapterLabel,
  heading,
  instruction,
  bgColor,
  completed = false,
  completionLine,
  nextLabel = 'Next room',
  onBack,
  onNext,
  nextDisabled = false,
  children,
}) => {
  const { data } = useDiary();
  const visibleRooms = ROOM_META.filter((r) => {
    if (r.scene === 6 && data.quizEnabled === false) return false;
    if (r.scene === 7 && data.voiceNote.enabled === false) return false;
    return true;
  });
  const currentIdx = Math.max(
    0,
    visibleRooms.findIndex((r) => r.scene === sceneNumber)
  );
  const displayChapterLabel = chapterLabel.replace(/^(chapter|scene)\s+\w+\s*\/\s*/i, '');

  return (
    <section
      className="relative min-h-screen w-full flex flex-col justify-between px-4 sm:px-8 pt-20 pb-12 transition-colors duration-700 linen-weave"
      style={{ backgroundColor: bgColor }}
    >
      <div className="w-full max-w-[960px] mx-auto flex-1 flex flex-col items-center justify-center">
        {/* Room header */}
        <header className="text-center max-w-2xl mx-auto mb-7">
          <div className="inline-flex items-center gap-2.5 mb-2.5">
            <span className="h-px w-6 bg-[#7a3e48]/30" aria-hidden="true" />
            <p className="font-label text-[#7a3e48]">{displayChapterLabel}</p>
            <span className="h-px w-6 bg-[#7a3e48]/30" aria-hidden="true" />
          </div>
          <h1
            className="font-display-tight text-ink"
            style={{ fontSize: 'clamp(1.9rem, 4.2vw, 3.1rem)' }}
          >
            {heading}
          </h1>
          <p className="mt-2.5 font-hand text-2xl text-ink-soft leading-snug">
            {instruction}
          </p>
        </header>

        {/* Interactive room stage */}
        <div className="w-full flex flex-col items-center justify-center">
          {children}
        </div>

        {/* One-line completion caption */}
        <div className="h-9 mt-5 flex items-center justify-center">
          {completed && completionLine && (
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 24 }}
              className="font-hand text-2xl text-sage-deep text-center"
            >
              {completionLine}
            </motion.p>
          )}
        </div>
      </div>

      {/* Bottom bar: Back · Flower-trail progress · Next */}
      <footer className="w-full max-w-[960px] mx-auto pt-6 mt-4 border-t border-dashed border-[#3a2a24]/16 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            diaryAudio.playPaperRustle();
            onBack();
          }}
          className="linen-btn text-sm py-2.5 px-4 min-h-[44px]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        {/* Compact mobile progress readout */}
        <span className="sm:hidden font-mono text-[11px] text-ink-muted tabular-nums">
          {String(currentIdx + 1).padStart(2, '0')} / {String(visibleRooms.length).padStart(2, '0')}
        </span>

        {/* Flower-trail progress indicator */}
        <div
          className="hidden sm:flex items-center gap-2.5"
          aria-label={`Room ${currentIdx + 1} of ${visibleRooms.length}`}
        >
          {visibleRooms.map((room, idx) => {
            const bloomed = idx < currentIdx || (idx === currentIdx && completed);
            const active = idx === currentIdx;
            return (
              <div
                key={room.scene}
                title={room.label}
                className={`relative flex items-center justify-center rounded-full transition-all duration-300 ${
                  active
                    ? 'w-9 h-9 bg-[#fffcf6] ring-[1.5px] ring-[#7a3e48]/45 shadow-sm scale-110'
                    : bloomed
                    ? 'w-7 h-7 bg-[#fbf6ed] ring-1 ring-sage-deep/30'
                    : 'w-6 h-6 bg-[#3a2a24]/8'
                }`}
              >
                {bloomed || active ? (
                  <PressedFlowerBloom
                    type={room.flower}
                    size={active ? 28 : 22}
                    bloomed={bloomed || active}
                  />
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#3a2a24]/25" />
                )}
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            diaryAudio.playPaperRustle();
            onNext();
          }}
          disabled={nextDisabled}
          className="cloth-btn text-sm py-2.5 px-5 min-h-[44px]"
        >
          <span>{nextLabel}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </footer>
    </section>
  );
};
