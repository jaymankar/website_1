import React from 'react';
import { PressedFlowerBloom, type FlowerType } from '../illustrations/HandDrawnSVGs';

interface ChapterIntroBandProps {
  number: string;
  title: string;
  intro: string;
  flower?: FlowerType;
  className?: string;
}

/**
 * Subtle handmade diary chapter heading — editorial paper divider without
 * stealing focus from photos, memories, or interactive keepsakes.
 */
export const ChapterIntroBand: React.FC<ChapterIntroBandProps> = ({
  number,
  title,
  intro,
  flower = 'daisy',
  className = '',
}) => {
  return (
    <div className={`w-full max-w-[680px] mx-auto text-center px-4 ${className}`}>
      <div className="inline-flex items-center gap-3 mb-2">
        <span className="h-px w-8 sm:w-12 bg-[#7a3e48]/28" aria-hidden="true" />
        <span className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-[#7a3e48]">
          kept inside
        </span>
        <span className="h-px w-8 sm:w-12 bg-[#7a3e48]/28" aria-hidden="true" />
      </div>
      <h2
        className="font-display-tight text-ink leading-tight"
        style={{ fontSize: 'clamp(1.65rem, 3.6vw, 2.55rem)' }}
      >
        {title}
      </h2>
      {intro.trim() && (
        <p className="mt-2 font-hand text-[1.4rem] sm:text-[1.6rem] text-ink-soft leading-snug">
          {intro}
        </p>
      )}
      <div className="mt-3 flex items-center justify-center gap-2 opacity-75" aria-hidden="true">
        <span className="h-px w-10 bg-[#3a2a24]/15" />
        <PressedFlowerBloom type={flower} size={20} bloomed />
        <span className="h-px w-10 bg-[#3a2a24]/15" />
      </div>
    </div>
  );
};
