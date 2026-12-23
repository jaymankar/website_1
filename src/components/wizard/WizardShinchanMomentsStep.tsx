import React, { useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Eye, RotateCcw } from 'lucide-react';
import { useDiary } from '../../context/DiaryContext';
import { DEFAULT_SHINCHAN_MOMENTS } from '../../data/sampleDiary';
import {
  MASCOT_EXPRESSIONS,
  type MascotExpression,
  type ShinchanMomentAnimation,
  type ShinchanMomentConfig,
  type ShinchanMomentId,
} from '../../types/diary';
import { DEFAULT_MASCOT_EXPRESSIONS } from '../../assets/mascot/defaultMascotAssets';
import { diaryAudio } from '../../utils/audio';
import { ShinchanIntermissionOverlay } from '../companion/ShinchanIntermissionOverlay';

const ANIMATION_OPTIONS: { id: ShinchanMomentAnimation; label: string }[] = [
  { id: 'bounce', label: 'Bounce in' },
  { id: 'hop', label: 'Playful hop' },
  { id: 'pop', label: 'Pop scale' },
  { id: 'slide', label: 'Gentle slide' },
];

export const WizardShinchanMomentsStep: React.FC = () => {
  const { data, updateData, prefersReducedMotion } = useDiary();
  const moments =
    data.shinchanMoments && data.shinchanMoments.length > 0
      ? data.shinchanMoments
      : DEFAULT_SHINCHAN_MOMENTS;

  const [selectedId, setSelectedId] = useState<ShinchanMomentId>(moments[0].id);
  const [previewMoment, setPreviewMoment] = useState<ShinchanMomentConfig | null>(null);

  const selected = moments.find((m) => m.id === selectedId) ?? moments[0];

  const patchMoment = (id: ShinchanMomentId, partial: Partial<ShinchanMomentConfig>) => {
    const next = moments.map((m) => (m.id === id ? { ...m, ...partial } : m));
    updateData('shinchanMoments', next);
  };

  const patchYesNo = (
    id: ShinchanMomentId,
    partial: Partial<ShinchanMomentConfig['yesNo']>
  ) => {
    const target = moments.find((m) => m.id === id);
    if (!target) return;
    patchMoment(id, { yesNo: { ...target.yesNo, ...partial } });
  };

  const handleResetDefaults = () => {
    diaryAudio.playTick();
    updateData(
      'shinchanMoments',
      DEFAULT_SHINCHAN_MOMENTS.map((m) => ({
        ...m,
        lines: [...m.lines],
        yesNo: { ...m.yesNo },
      }))
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-semibold text-ink">
            Shin-chan Moments
          </h3>
          <p className="text-sm text-ink-soft mt-0.5">
            Direct playful storyteller intermissions at key diary transitions — never interrupting photo viewing, letter reading, or the birthday song.
          </p>
        </div>
        <button
          type="button"
          onClick={handleResetDefaults}
          className="linen-btn text-xs py-2 px-3.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset moments</span>
        </button>
      </div>

      {/* Selector strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {moments.map((m) => {
          const active = m.id === selected.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                diaryAudio.playTick();
                setSelectedId(m.id);
              }}
              className={`text-left rounded-[14px] px-3.5 py-3 border transition-all cursor-pointer ${
                active
                  ? 'bg-[#fffcf6] border-terracotta shadow-sm'
                  : 'bg-[#f8f1e4] border-[#3a2a24]/10 hover:bg-[#fffcf6]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-medium text-ink leading-tight">
                  {m.label}
                </span>
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    m.enabled ? 'bg-sage-deep' : 'bg-[#3a2a24]/20'
                  }`}
                  aria-label={m.enabled ? 'Enabled' : 'Disabled'}
                />
              </div>
              <p className="mt-1 font-mono text-[10px] text-ink-muted line-clamp-1">
                {m.enabled ? m.placement : 'Off'}
              </p>
            </button>
          );
        })}
      </div>

      {/* Editor card for selected moment */}
      <div className="rounded-[20px] bg-[#f8f1e4] border border-[#3a2a24]/12 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-dashed border-[#3a2a24]/16 pb-4">
          <div>
            <p className="font-label text-terracotta">{selected.placement}</p>
            <h4 className="font-display text-xl text-ink mt-1">{selected.label}</h4>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 cursor-pointer font-mono text-xs text-ink">
              <input
                type="checkbox"
                checked={selected.enabled}
                onChange={(e) => patchMoment(selected.id, { enabled: e.target.checked })}
                className="accent-[#c4694a] w-4 h-4"
              />
              <span>{selected.enabled ? 'Enabled' : 'Disabled'}</span>
            </label>

            <button
              type="button"
              onClick={() => {
                diaryAudio.playPaperRustle();
                setPreviewMoment(selected);
              }}
              className="cloth-btn text-xs py-2 px-4"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview scene</span>
            </button>
          </div>
        </div>

        {/* Pose selector */}
        <div className="space-y-2">
          <span className="font-label text-ink-muted">character expression</span>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {MASCOT_EXPRESSIONS.map((expr) => {
              const chosen = selected.pose === expr.id;
              const thumb =
                data.mascot.expressions[expr.id] || DEFAULT_MASCOT_EXPRESSIONS[expr.id];
              return (
                <button
                  key={expr.id}
                  type="button"
                  onClick={() => {
                    diaryAudio.playTick();
                    patchMoment(selected.id, { pose: expr.id as MascotExpression });
                  }}
                  className={`flex flex-col items-center gap-1 rounded-xl p-2 border transition-all cursor-pointer ${
                    chosen
                      ? 'bg-[#fffcf6] border-terracotta shadow-sm'
                      : 'bg-[#fbf6ed] border-[#3a2a24]/10 hover:border-[#3a2a24]/30'
                  }`}
                >
                  <img
                    src={thumb}
                    alt={expr.label}
                    onError={(e) => {
                      const fallback = DEFAULT_MASCOT_EXPRESSIONS[expr.id];
                      if (e.currentTarget.src !== fallback) e.currentTarget.src = fallback;
                    }}
                    className="w-12 h-12 sm:w-14 sm:h-14 object-contain"
                  />
                  <span className="font-mono text-[9px] text-ink-muted truncate w-full text-center">
                    {expr.id}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Dialogue lines */}
        <label className="block space-y-1.5">
          <span className="font-label text-ink-muted">
            dialogue lines (one line per speech bubble · typewriter revealed)
          </span>
          <textarea
            rows={3}
            value={selected.lines.join('\n')}
            onChange={(e) =>
              patchMoment(selected.id, {
                lines: e.target.value.split('\n'),
              })
            }
            className="diary-input font-hand text-xl leading-snug resize-y"
            placeholder="Write Shin-chan's lines here…"
          />
        </label>

        {/* Timing, animation, continue button */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="block space-y-1.5">
            <span className="font-mono text-[11px] text-ink-muted flex justify-between">
              <span>typing speed</span>
              <span className="tabular-nums text-ink">{selected.typingSpeedMs}ms/char</span>
            </span>
            <input
              type="range"
              min={14}
              max={60}
              step={2}
              value={selected.typingSpeedMs}
              onChange={(e) =>
                patchMoment(selected.id, { typingSpeedMs: Number(e.target.value) })
              }
              className="w-full accent-[#c4694a] cursor-pointer mt-2"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="font-mono text-[11px] text-ink-muted">entrance animation</span>
            <select
              value={selected.animation}
              onChange={(e) =>
                patchMoment(selected.id, {
                  animation: e.target.value as ShinchanMomentAnimation,
                })
              }
              className="diary-input text-sm py-2"
            >
              {ANIMATION_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="font-mono text-[11px] text-ink-muted">continue button label</span>
            <input
              type="text"
              value={selected.continueLabel}
              onChange={(e) =>
                patchMoment(selected.id, { continueLabel: e.target.value })
              }
              className="diary-input text-sm py-2"
            />
          </label>
        </div>

        {/* Auto-continue toggle */}
        <label className="inline-flex items-center gap-2 cursor-pointer font-mono text-xs text-ink">
          <input
            type="checkbox"
            checked={selected.autoContinue}
            onChange={(e) => patchMoment(selected.id, { autoContinue: e.target.checked })}
            className="accent-[#c4694a] w-4 h-4"
          />
          <span>Auto-continue after typing (only when YES/NO game is off)</span>
        </label>

        {/* Interactive YES/NO game section */}
        <div className="pt-4 border-t border-dashed border-[#3a2a24]/16 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 cursor-pointer font-display text-base text-ink">
              <input
                type="checkbox"
                checked={selected.yesNo.enabled}
                onChange={(e) =>
                  patchYesNo(selected.id, { enabled: e.target.checked })
                }
                className="accent-[#c4694a] w-4 h-4"
              />
              <span>Include playful YES / NO dialogue game</span>
            </label>

            {selected.yesNo.enabled && (
              <label className="inline-flex items-center gap-2 cursor-pointer font-mono text-xs text-ink">
                <input
                  type="checkbox"
                  checked={selected.yesNo.dodgeNoButton}
                  onChange={(e) =>
                    patchYesNo(selected.id, { dodgeNoButton: e.target.checked })
                  }
                  className="accent-[#c4694a] w-4 h-4"
                />
                <span>NO button playfully dodges</span>
              </label>
            )}
          </div>

          {selected.yesNo.enabled && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="sm:col-span-2 block space-y-1">
                <span className="font-mono text-[11px] text-ink-muted">question</span>
                <input
                  type="text"
                  value={selected.yesNo.question}
                  onChange={(e) => patchYesNo(selected.id, { question: e.target.value })}
                  className="diary-input text-sm py-2"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-mono text-[11px] text-ink-muted">YES button text</span>
                <input
                  type="text"
                  value={selected.yesNo.yesLabel}
                  onChange={(e) => patchYesNo(selected.id, { yesLabel: e.target.value })}
                  className="diary-input text-sm py-2"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-mono text-[11px] text-ink-muted">NO button text</span>
                <input
                  type="text"
                  value={selected.yesNo.noLabel}
                  onChange={(e) => patchYesNo(selected.id, { noLabel: e.target.value })}
                  className="diary-input text-sm py-2"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-mono text-[11px] text-ink-muted">YES response line</span>
                <input
                  type="text"
                  value={selected.yesNo.yesResponse}
                  onChange={(e) => patchYesNo(selected.id, { yesResponse: e.target.value })}
                  className="diary-input font-hand text-lg py-1.5"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-mono text-[11px] text-ink-muted">NO response line</span>
                <input
                  type="text"
                  value={selected.yesNo.noResponse}
                  onChange={(e) => patchYesNo(selected.id, { noResponse: e.target.value })}
                  className="diary-input font-hand text-lg py-1.5"
                />
              </label>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {previewMoment && (
          <ShinchanIntermissionOverlay
            moment={previewMoment}
            customExpressions={data.mascot.expressions}
            prefersReducedMotion={prefersReducedMotion}
            onContinue={() => setPreviewMoment(null)}
            onClose={() => setPreviewMoment(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
