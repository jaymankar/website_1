import React from 'react';
import { WIZARD_STEPS } from '../../types/diary';
import { PressedFlowerBloom, type FlowerType } from '../illustrations/HandDrawnSVGs';

const STEP_FLOWERS: FlowerType[] = [
  'daisy',
  'buttercup',
  'rose',
  'cosmos',
  'lavender',
  'rose',
  'buttercup',
  'daisy',
  'cosmos',
  'lavender',
];

interface VineProgressProps {
  activeStep: number;
  maxReached: number;
  onSelectStep: (idx: number) => void;
}

export const VineProgress: React.FC<VineProgressProps> = ({
  activeStep,
  maxReached,
  onSelectStep,
}) => {
  const stemPercent = ((activeStep + 0.15) / WIZARD_STEPS.length) * 100;

  return (
    <div className="w-full mb-7 overflow-x-auto pb-2 -mx-1 px-1" aria-label="Diary setup steps">
      <div className="relative flex items-center justify-between px-1 sm:px-3 min-w-[660px]">
        {/* Background vine track */}
        <div
          className="absolute left-6 right-6 top-6 h-[2.5px] rounded-full bg-[#3a2a24]/12"
          aria-hidden="true"
        />
        {/* Growing sage vine fill */}
        <div
          className="absolute left-6 top-6 h-[2.5px] rounded-full bg-[#5e7459] transition-all duration-700"
          style={{
            width: `calc((100% - 48px) * ${Math.min(1, Math.max(0, activeStep / (WIZARD_STEPS.length - 1)))})`,
            transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          aria-hidden="true"
        />
        {/* Tiny organic curve SVG along progress */}
        <svg
          viewBox="0 0 600 20"
          preserveAspectRatio="none"
          className="pointer-events-none absolute left-6 right-6 top-[14px] w-[calc(100%-48px)] h-5 opacity-40"
          aria-hidden="true"
        >
          <path
            d="M0 10 Q50 2, 100 10 T200 10 T300 10 T400 10 T500 10 T600 10"
            fill="none"
            stroke="#5e7459"
            strokeWidth="1.5"
            strokeDasharray="600"
            strokeDashoffset={600 - (600 * stemPercent) / 100}
            style={{ transition: 'stroke-dashoffset 700ms cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
        </svg>

        {WIZARD_STEPS.map((step, idx) => {
          const isCurrent = idx === activeStep;
          const isBloomed = idx <= Math.max(activeStep, maxReached);
          return (
            <button
              key={step.label}
              type="button"
              onClick={() => onSelectStep(idx)}
              className="relative z-10 flex flex-col items-center gap-1.5 group cursor-pointer focus-visible:outline-terracotta"
              aria-current={isCurrent ? 'step' : undefined}
            >
              <div
                className={`relative w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center transition-all duration-500 ${
                  isCurrent
                    ? 'bg-[#fffcf6] shadow-md ring-2 ring-[#7a3e48]/45 scale-110'
                    : isBloomed
                    ? 'bg-[#fbf6ed] shadow-sm ring-1 ring-[#5e7459]/30'
                    : 'bg-[#f1e7d7] ring-1 ring-[#3a2a24]/16'
                }`}
              >
                {isBloomed ? (
                  <PressedFlowerBloom
                    type={STEP_FLOWERS[idx] ?? 'daisy'}
                    size={isCurrent ? 34 : 28}
                    bloomed
                  />
                ) : (
                  <span className="font-mono text-[11px] font-medium text-ink-soft tabular-nums">
                    {idx + 1}
                  </span>
                )}
              </div>
              <span
                className={`font-label text-[10px] sm:text-[11px] whitespace-nowrap transition-colors ${
                  isCurrent ? 'text-terracotta font-medium' : isBloomed ? 'text-ink-soft' : 'text-ink-muted'
                }`}
              >
                {step.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
