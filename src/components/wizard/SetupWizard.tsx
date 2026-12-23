import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Eye, Sparkles } from 'lucide-react';
import { useDiary } from '../../context/DiaryContext';
import { validateDiaryConfig } from '../../services/configValidation';
import { WIZARD_STEPS, type PinLength } from '../../types/diary';
import { diaryAudio } from '../../utils/audio';
import { formatDaysTogether } from '../../utils/imageCompress';
import { PencilCircleWord, WashiTapeStrip } from '../illustrations/HandDrawnSVGs';
import { VineProgress } from './VineProgress';
import { WizardPhotosStep, WizardPostersStep } from './WizardMediaSteps';
import { WizardWordsStep, WizardSoundStep } from './WizardWordsSoundSteps';
import { WizardMascotStep } from './WizardMascotStep';
import { WizardCountdownStep } from './WizardCountdownStep';
import { WizardFinaleStep } from './WizardFinaleStep';
import { WizardLiveStep } from './WizardLiveStep';
import { LivePreviewModal } from './LivePreviewModal';

export const SetupWizard: React.FC = () => {
  const {
    data,
    updateData,
    applyStepSample,
    resetAllData,
    saveStatus,
    saveWarning,
    wizardStep,
    setWizardStep,
    openGiftPreview,
  } = useDiary();
  const [maxReached, setMaxReached] = useState(wizardStep);
  const [previewError, setPreviewError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [livePreviewOpen, setLivePreviewOpen] = useState(false);
  const [previewInitialScene, setPreviewInitialScene] = useState<0 | 10>(0);

  const issues = useMemo(() => validateDiaryConfig(data), [data]);
  const errorIssues = useMemo(
    () => issues.filter((issue) => issue.severity === 'error'),
    [issues]
  );

  const handlePreviewGift = () => {
    if (errorIssues.length > 0) {
      const firstError = errorIssues[0];
      setPreviewError(firstError.message);
      goTo(firstError.step);
      return;
    }
    setPreviewError('');
    openGiftPreview();
  };

  const goTo = (next: number) => {
    const clamped = Math.max(0, Math.min(WIZARD_STEPS.length - 1, next));
    diaryAudio.playPaperRustle();
    setWizardStep(clamped);
    setMaxReached((prev) => Math.max(prev, clamped));
  };

  const days = formatDaysTogether(data.togetherDate);
  const currentMeta = WIZARD_STEPS[wizardStep];

  const handlePinLength = (len: PinLength) => {
    diaryAudio.playTick();
    updateData('pinLength', len);
    const digitsOnly = data.pin.replace(/\D/g, '').slice(0, len);
    updateData('pin', digitsOnly.padEnd(len, len === 6 ? '0' : '8').slice(0, len));
  };

  return (
    <div className="w-full max-w-[1040px] mx-auto px-4 sm:px-8 pt-16 pb-16">
      {/* Header introduction */}
      <header className="text-center max-w-2xl mx-auto mb-8">
        <p className="font-label text-ink-muted mb-3">
          pressed-flower diary · fill in your pages
        </p>
        <h1
          className="font-display-tight text-ink"
          style={{ fontSize: 'clamp(2.25rem, 5vw, 3.6rem)' }}
        >
          Make a birthday <PencilCircleWord>diary</PencilCircleWord> by hand
        </h1>
        <p className="mt-4 font-hand text-2xl sm:text-[1.7rem] text-ink-soft leading-snug">
          Everything is pre-filled with a cozy Hinglish draft so you can tweak a word or jump straight in.
        </p>
      </header>

      {/* Growing vine step indicator */}
      <VineProgress
        activeStep={wizardStep}
        maxReached={maxReached}
        onSelectStep={goTo}
      />

      {/* Main diary page card */}
      <section className="diary-card stitched-inset p-6 sm:p-10 md:p-12">
        <div className="hidden sm:block absolute -top-3.5 left-12 z-20">
          <WashiTapeStrip color="sage" rotate={-7} />
        </div>
        <div className="hidden sm:block absolute -top-3 right-12 z-20">
          <WashiTapeStrip color="rose" rotate={5} />
        </div>

        {/* Step header row */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 mb-7 border-b border-dashed border-[#3a2a24]/18">
          <div>
            <p className="font-label text-terracotta mb-1.5">
              page {wizardStep + 1} of {WIZARD_STEPS.length} / {currentMeta.label}
            </p>
            <h2 className="font-display-tight text-2xl sm:text-3xl text-ink">
              {currentMeta.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                diaryAudio.playPaperRustle();
                setPreviewInitialScene(0);
                setLivePreviewOpen(true);
              }}
              className="linen-btn text-xs font-mono py-2 px-3.5"
            >
              <Eye className="w-3.5 h-3.5 text-sage-deep" />
              <span>Live preview</span>
            </button>
            {confirmReset ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    resetAllData();
                    setConfirmReset(false);
                    setPreviewError('');
                  }}
                  className="linen-btn text-xs font-mono py-2 px-3 text-terracotta border-terracotta/40"
                >
                  Confirm reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="linen-btn text-xs font-mono py-2 px-2.5"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="linen-btn text-xs font-mono py-2 px-3 text-ink-muted hover:text-terracotta"
              >
                Reset draft
              </button>
            )}
            <button
              type="button"
              onClick={() => applyStepSample(wizardStep)}
              className="linen-btn text-xs font-mono py-2 px-3.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-terracotta" />
              <span>Use sample</span>
            </button>
          </div>
        </div>

        {(previewError || saveWarning || issues.length > 0) && (
          <div className="mb-6 space-y-2">
            {previewError && (
              <p
                role="alert"
                className="rounded-xl bg-[#f2dfe2]/80 border border-terracotta/30 px-4 py-2.5 font-mono text-xs text-terracotta"
              >
                {previewError}
              </p>
            )}
            {saveWarning && (
              <p className="rounded-xl bg-[#f8eedb] border border-[#b5893a]/25 px-4 py-2 font-mono text-[11px] text-ink-soft">
                {saveWarning}
              </p>
            )}
            {issues.length > 0 && !previewError && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl bg-[#f8f1e4] border border-[#3a2a24]/10 px-4 py-2">
                <span className="font-mono text-[11px] text-ink-muted">
                  to check ({issues.length}):
                </span>
                {issues.slice(0, 3).map((issue, i) => (
                  <button
                    key={`${issue.field}-${i}`}
                    type="button"
                    onClick={() => goTo(issue.step)}
                    className={`font-mono text-[11px] underline underline-offset-2 cursor-pointer text-left ${
                      issue.severity === 'error' ? 'text-terracotta' : 'text-ink-soft hover:text-ink'
                    }`}
                  >
                    {issue.message}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Animated step body */}
        <AnimatePresence mode="wait">
          <motion.div
            key={wizardStep}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
          >
            {wizardStep === 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <label className="block space-y-2">
                  <span className="font-label text-ink-muted">her name</span>
                  <input
                    type="text"
                    value={data.herName}
                    onChange={(e) => updateData('herName', e.target.value)}
                    className="diary-input font-hand text-2xl py-2.5"
                    placeholder="Ananya"
                  />
                </label>

                <label className="block space-y-2">
                  <span className="font-label text-ink-muted">your name</span>
                  <input
                    type="text"
                    value={data.yourName}
                    onChange={(e) => updateData('yourName', e.target.value)}
                    className="diary-input font-hand text-2xl py-2.5"
                    placeholder="Kabir"
                  />
                </label>

                <label className="block space-y-2">
                  <span className="font-label text-ink-muted">her birthday</span>
                  <input
                    type="date"
                    value={data.herBirthday}
                    onChange={(e) => updateData('herBirthday', e.target.value)}
                    className="diary-input font-mono text-sm"
                  />
                </label>

                <label className="block space-y-2">
                  <span className="font-label text-ink-muted">the date we got together</span>
                  <input
                    type="date"
                    value={data.togetherDate}
                    onChange={(e) => updateData('togetherDate', e.target.value)}
                    className="diary-input font-mono text-sm"
                  />
                </label>

                <div className="md:col-span-2 pt-2">
                  <div className="rounded-[14px] bg-[#f8f1e4] border border-[#3a2a24]/12 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                    <span className="font-hand text-2xl text-ink-soft">
                      &ldquo;for {data.herName || 'her'}, kept by {data.yourName || 'you'}&rdquo;
                    </span>
                    <span className="font-mono text-xs text-sage-deep tabular-nums">
                      {days.toLocaleString()} days of us
                    </span>
                  </div>
                </div>
              </div>
            )}

            {wizardStep === 1 && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="font-label text-ink-muted">clasp pin length</span>
                  <div className="inline-flex p-1 rounded-xl bg-[#ede2cf] gap-1">
                    {([4, 6] as PinLength[]).map((len) => (
                      <button
                        key={len}
                        type="button"
                        onClick={() => handlePinLength(len)}
                        className={`px-4 py-1.5 rounded-lg font-mono text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                          data.pinLength === len
                            ? 'bg-[#fffcf6] text-ink shadow-sm font-medium'
                            : 'text-ink-soft hover:text-ink'
                        }`}
                      >
                        {len} digits
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block max-w-xs space-y-2">
                  <span className="font-label text-ink-muted">secret pin</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={data.pinLength}
                    value={data.pin}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/\D/g, '').slice(0, data.pinLength);
                      updateData('pin', clean);
                    }}
                    className="diary-input font-mono text-2xl tracking-[0.42em] text-center tabular-nums"
                    placeholder={data.pinLength === 4 ? '1408' : '140823'}
                  />
                </label>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <label className="block space-y-2">
                    <span className="font-label text-ink-muted">hint 1 (always shown on sticky note)</span>
                    <textarea
                      rows={3}
                      value={data.hint1}
                      onChange={(e) => updateData('hint1', e.target.value)}
                      className="diary-input font-hand text-xl leading-snug resize-none"
                      placeholder="A playful clue only she would know…"
                    />
                  </label>
                  <label className="block space-y-2">
                    <span className="font-label text-ink-muted">hint 2 (unfolds after 3 wrong tries)</span>
                    <textarea
                      rows={3}
                      value={data.hint2}
                      onChange={(e) => updateData('hint2', e.target.value)}
                      className="diary-input font-hand text-xl leading-snug resize-none"
                      placeholder="A warmer rescue clue…"
                    />
                  </label>
                </div>
              </div>
            )}

            {wizardStep === 2 && <WizardPhotosStep />}
            {wizardStep === 3 && <WizardPostersStep />}
            {wizardStep === 4 && <WizardWordsStep />}
            {wizardStep === 5 && <WizardSoundStep />}
            {wizardStep === 6 && <WizardMascotStep />}
            {wizardStep === 7 && <WizardCountdownStep />}
            {wizardStep === 8 && (
              <WizardFinaleStep
                onPreviewFinale={() => {
                  setPreviewInitialScene(10);
                  setLivePreviewOpen(true);
                }}
              />
            )}
            {wizardStep === 9 && <WizardLiveStep />}
          </motion.div>
        </AnimatePresence>

        {/* Bottom navigation */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-8 mt-9 border-t border-dashed border-[#3a2a24]/18">
          <button
            type="button"
            onClick={() => goTo(wizardStep - 1)}
            disabled={wizardStep === 0}
            className="linen-btn"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <span className="hidden sm:inline font-mono text-xs text-ink-muted tabular-nums">
            step {wizardStep + 1} / {WIZARD_STEPS.length} ·{' '}
            {saveStatus === 'saving'
              ? 'saving…'
              : saveStatus === 'warning'
              ? 'save warning'
              : 'saved'}
          </span>

          {wizardStep < WIZARD_STEPS.length - 1 ? (
            <button type="button" onClick={() => goTo(wizardStep + 1)} className="cloth-btn">
              <span>Next page</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button type="button" onClick={handlePreviewGift} className="cloth-btn">
              <span>Preview the gift</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </section>

      <LivePreviewModal
        open={livePreviewOpen}
        initialScene={previewInitialScene}
        onClose={() => setLivePreviewOpen(false)}
      />
    </div>
  );
};
