import React, { useRef, useState } from 'react';
import { Eye, EyeOff, MessageSquare, RotateCcw, Sparkles, Trash2, Upload } from 'lucide-react';
import { useDiary } from '../../context/DiaryContext';
import { DEFAULT_MASCOT_CONFIG } from '../../data/sampleDiary';
import {
  MASCOT_EVENTS,
  MASCOT_EXPRESSIONS,
  type MascotConfig,
  type MascotEventKey,
  type MascotExpression,
  type MascotPosition,
  type MascotSize,
} from '../../types/diary';
import { diaryAudio } from '../../utils/audio';
import { emitCompanion } from '../../utils/companionEvents';
import { processTransparentPngDataUrl } from '../../utils/imageCompress';
import { DEFAULT_CHAT_STICKERS } from '../../assets/mascot/defaultMascotAssets';
import { MascotAvatar } from '../companion/MascotAvatar';
import { WizardShinchanMomentsStep } from './WizardShinchanMomentsStep';

const SIZE_OPTIONS: { id: MascotSize; label: string; px: string }[] = [
  { id: 'small', label: 'Small', px: 'w-[88px] h-[100px]' },
  { id: 'medium', label: 'Medium', px: 'w-[116px] h-[132px]' },
  { id: 'large', label: 'Large', px: 'w-[144px] h-[164px]' },
];

const POSITION_OPTIONS: { id: MascotPosition; label: string }[] = [
  { id: 'bottom-right', label: 'Bottom right' },
  { id: 'bottom-left', label: 'Bottom left' },
  { id: 'top-right', label: 'Top right' },
  { id: 'top-left', label: 'Top left' },
];

const CHAT_STICKER_SLOTS: {
  key: 'header' | 'avatar' | 'incoming' | 'outgoing';
  label: string;
  hint: string;
  fallback: string;
}[] = [
  { key: 'header', label: 'Top peeking PNG', hint: 'Sits on top edge of chat box', fallback: 'Uses Idle PNG' },
  { key: 'avatar', label: 'Chat avatar PNG', hint: 'Round profile beside replies', fallback: 'Uses Happy / Idle' },
  { key: 'incoming', label: 'Reply bubble peek', hint: 'Peeks on Shin-chan bubbles', fallback: 'Uses Happy / Idle' },
  { key: 'outgoing', label: 'Your bubble peek', hint: 'Peeks on your sent bubbles', fallback: 'Uses Surprised / Idle' },
];

export const WizardMascotStep: React.FC = () => {
  const { data, updateData, prefersReducedMotion } = useDiary();
  const mascot = data.mascot;

  const [mascotTab, setMascotTab] = useState<'companion' | 'moments'>('companion');
  const [previewExpr, setPreviewExpr] = useState<MascotExpression>('idle');
  const [uploadingExpr, setUploadingExpr] = useState<MascotExpression | null>(null);
  const [uploadingSticker, setUploadingSticker] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRefs = useRef<Partial<Record<MascotExpression, HTMLInputElement | null>>>({});
  const stickerInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const updateMascot = (partial: Partial<MascotConfig>) => {
    updateData('mascot', { ...mascot, ...partial });
  };

  const handleUploadExpression = async (expr: MascotExpression, file: File | undefined) => {
    if (!file) return;
    setErrorMsg('');
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please choose a transparent PNG or WebP image.');
      return;
    }
    setUploadingExpr(expr);
    try {
      const dataUrl = await processTransparentPngDataUrl(file, 380);
      diaryAudio.playPop();
      updateMascot({
        expressions: {
          ...mascot.expressions,
          [expr]: dataUrl,
        },
      });
      setPreviewExpr(expr);
    } catch {
      setErrorMsg('Could not read that image. Try another transparent PNG.');
    } finally {
      setUploadingExpr(null);
      const inp = fileInputRefs.current[expr];
      if (inp) inp.value = '';
    }
  };

  const handleRemoveExpression = (expr: MascotExpression) => {
    diaryAudio.playTick();
    const next = { ...mascot.expressions };
    delete next[expr];
    updateMascot({ expressions: next });
  };

  const handleUploadChatSticker = async (
    slot: 'header' | 'avatar' | 'incoming' | 'outgoing',
    file: File | undefined
  ) => {
    if (!file) return;
    setErrorMsg('');
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please choose a transparent PNG or WebP sticker image.');
      return;
    }
    setUploadingSticker(slot);
    try {
      const dataUrl = await processTransparentPngDataUrl(file, 300);
      diaryAudio.playPop();
      updateMascot({
        chatStickers: {
          ...(mascot.chatStickers ?? {}),
          [slot]: dataUrl,
        },
      });
    } catch {
      setErrorMsg('Could not read that sticker image. Try another PNG.');
    } finally {
      setUploadingSticker(null);
      const inp = stickerInputRefs.current[slot];
      if (inp) inp.value = '';
    }
  };

  const handleRemoveChatSticker = (slot: 'header' | 'avatar' | 'incoming' | 'outgoing') => {
    diaryAudio.playTick();
    const next = { ...(mascot.chatStickers ?? {}) };
    delete next[slot];
    updateMascot({ chatStickers: next });
  };

  const updateMessage = (key: MascotEventKey, value: string) => {
    updateMascot({
      messages: {
        ...mascot.messages,
        [key]: value,
      },
    });
  };

  const triggerLiveTest = (expr: MascotExpression, eventKey?: MascotEventKey) => {
    diaryAudio.playChirp();
    setPreviewExpr(expr);
    emitCompanion({
      expression: expr,
      eventKey,
      message: eventKey
        ? mascot.messages[eventKey] || undefined
        : `Previewing ${MASCOT_EXPRESSIONS.find((e) => e.id === expr)?.label ?? expr}`,
      popCracker: expr === 'celebrating',
    });
  };

  const activePreviewSize =
    SIZE_OPTIONS.find((s) => s.id === mascot.size)?.px ?? SIZE_OPTIONS[1].px;
  const uploadedCount = Object.values(mascot.expressions).filter(Boolean).length;

  return (
    <div className="space-y-8">
      {/* Sub-navigation between floating companion & directed storyteller moments */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#ede2cf] rounded-xl w-fit">
        <button
          type="button"
          onClick={() => {
            diaryAudio.playTick();
            setMascotTab('companion');
          }}
          className={`px-4 py-2 rounded-lg text-xs font-mono transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            mascotTab === 'companion'
              ? 'bg-[#fffcf6] text-ink shadow-sm font-medium'
              : 'text-ink-soft hover:text-ink'
          }`}
        >
          Floating Companion
        </button>
        <button
          type="button"
          onClick={() => {
            diaryAudio.playTick();
            setMascotTab('moments');
          }}
          className={`px-4 py-2 rounded-lg text-xs font-mono transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            mascotTab === 'moments'
              ? 'bg-[#fffcf6] text-ink shadow-sm font-medium'
              : 'text-ink-soft hover:text-ink'
          }`}
        >
          Shin-chan Moments
        </button>
      </div>

      {mascotTab === 'moments' ? (
        <WizardShinchanMomentsStep />
      ) : (
        <>
          {/* Top toggle & basic settings */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Enable / Disable + Speech Bubbles + Occasional Silence */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                diaryAudio.playTick();
                updateMascot({ enabled: !mascot.enabled });
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-mono text-xs border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                mascot.enabled
                  ? 'bg-[#e3ece0] border-sage-deep/40 text-sage-deep font-medium'
                  : 'bg-[#f3eadb] border-[#3a2a24]/18 text-ink-soft'
              }`}
            >
              {mascot.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{mascot.enabled ? 'Mascot enabled' : 'Mascot hidden'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                diaryAudio.playTick();
                updateMascot({ showBubbles: !mascot.showBubbles });
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-mono text-xs border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                mascot.showBubbles
                  ? 'bg-[#fbf0c9] border-honey/60 text-ink font-medium'
                  : 'bg-[#f3eadb] border-[#3a2a24]/18 text-ink-soft'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{mascot.showBubbles ? 'Speech bubbles on' : 'Speech bubbles off'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                diaryAudio.playTick();
                updateMascot({ allowSilence: !mascot.allowSilence });
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-mono text-xs border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                mascot.allowSilence
                  ? 'bg-[#f4e4e6] border-rose/50 text-ink font-medium'
                  : 'bg-[#f3eadb] border-[#3a2a24]/18 text-ink-soft'
              }`}
            >
              <span>{mascot.allowSilence ? 'Quiet moments on' : 'Always speak'}</span>
            </button>
          </div>

          {/* Name */}
          <label className="block max-w-sm space-y-1.5">
            <span className="font-label text-ink-muted">companion name</span>
            <input
              type="text"
              value={mascot.name}
              onChange={(e) => updateMascot({ name: e.target.value })}
              placeholder="Shin-chan"
              className="diary-input font-hand text-2xl py-2"
            />
          </label>

          {/* Size selector */}
          <div className="space-y-2">
            <span className="font-label text-ink-muted block">character size</span>
            <div className="inline-flex p-1 rounded-xl bg-[#ede2cf] gap-1">
              {SIZE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    diaryAudio.playTick();
                    updateMascot({ size: opt.id });
                  }}
                  className={`px-4 py-1.5 rounded-lg font-mono text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    mascot.size === opt.id
                      ? 'bg-[#fffcf6] text-ink shadow-sm font-medium'
                      : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Corner position selector */}
          <div className="space-y-2">
            <span className="font-label text-ink-muted block">screen position</span>
            <div className="flex flex-wrap gap-2">
              {POSITION_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    diaryAudio.playTick();
                    updateMascot({ position: opt.id });
                  }}
                  className={`px-3.5 py-1.5 rounded-xl font-mono text-xs border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    mascot.position === opt.id
                      ? 'bg-[#fffcf6] border-terracotta/55 text-ink shadow-sm font-medium'
                      : 'bg-[#f3eadb]/80 border-[#3a2a24]/15 text-ink-soft hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Expression Preview Card */}
        <div className="lg:col-span-5 diary-card png-checker p-5 border border-[#3a2a24]/14 flex flex-col items-center text-center gap-3">
          <div className="w-full flex items-center justify-between">
            <span className="font-label text-terracotta">live preview</span>
            <span className="font-mono text-[11px] text-ink-muted tabular-nums">
              {uploadedCount} / 8 PNGs
            </span>
          </div>

          <div className="h-[176px] w-full flex items-end justify-center">
            <div className={`${activePreviewSize} transition-all duration-200`}>
              <MascotAvatar
                expression={previewExpr}
                expressions={mascot.expressions}
                reducedMotion={prefersReducedMotion}
                propMode={previewExpr === 'celebrating' ? 'party' : 'none'}
                alt={`${mascot.name || 'Mascot'} ${previewExpr} preview`}
              />
            </div>
          </div>

          <p className="font-hand text-xl text-ink leading-none">
            {MASCOT_EXPRESSIONS.find((e) => e.id === previewExpr)?.label}
          </p>

          <div className="flex flex-wrap justify-center gap-1.5 pt-1">
            {MASCOT_EXPRESSIONS.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => {
                  diaryAudio.playTick();
                  setPreviewExpr(e.id);
                }}
                className={`px-2 py-1 rounded-md font-mono text-[10px] border transition-all cursor-pointer ${
                  previewExpr === e.id
                    ? 'bg-terracotta text-[#fdf8f0] border-terracotta'
                    : 'bg-[#fffcf6]/90 text-ink-soft border-[#3a2a24]/15 hover:text-ink'
                }`}
              >
                {e.id}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => triggerLiveTest(previewExpr)}
            disabled={!mascot.enabled}
            className="linen-btn text-xs py-1.5 px-3.5 mt-1"
          >
            <Sparkles className="w-3.5 h-3.5 text-terracotta" />
            <span>Test live on corner mascot</span>
          </button>
        </div>
      </div>

      {/* Expression PNG Upload Grid */}
      <div className="space-y-3 pt-4 border-t border-dashed border-[#3a2a24]/18">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-xl font-semibold text-ink">
              Expression PNGs (transparent background)
            </h3>
            <p className="font-mono text-[11px] text-ink-muted mt-0.5">
              Upload separate transparent PNGs for each mood. Missing moods automatically fall back to your Idle PNG or built-in character.
            </p>
          </div>
          {errorMsg && <p className="font-mono text-xs text-terracotta">{errorMsg}</p>}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {MASCOT_EXPRESSIONS.map((expr) => {
            const customUrl = mascot.expressions[expr.id];
            const isUploading = uploadingExpr === expr.id;
            return (
              <div
                key={expr.id}
                className={`rounded-[16px] border p-2.5 flex flex-col gap-2 transition-all bg-[#fdfaf4] ${
                  previewExpr === expr.id
                    ? 'border-terracotta/55 ring-1 ring-terracotta/25'
                    : 'border-[#3a2a24]/14'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setPreviewExpr(expr.id)}
                  className="png-checker relative aspect-square w-full rounded-[11px] overflow-hidden flex items-end justify-center p-2 cursor-pointer border border-[#3a2a24]/10"
                  aria-label={`Preview ${expr.label}`}
                >
                  <div className="w-full h-full">
                    <MascotAvatar
                      expression={expr.id}
                      expressions={mascot.expressions}
                      reducedMotion={prefersReducedMotion}
                      alt={expr.label}
                    />
                  </div>
                </button>

                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold text-ink leading-tight truncate">
                    {expr.label}
                  </p>
                  <p className="font-mono text-[10px] text-ink-muted truncate">
                    {customUrl ? 'custom PNG' : mascot.expressions.idle && expr.id !== 'idle' ? 'fallback: idle' : 'default PNG'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 mt-auto">
                  <button
                    type="button"
                    onClick={() => fileInputRefs.current[expr.id]?.click()}
                    disabled={isUploading}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#f3eadb] hover:bg-[#e9dcc7] border border-[#3a2a24]/16 py-1.5 px-2 font-mono text-[10px] text-ink cursor-pointer"
                  >
                    <Upload className="w-3 h-3 text-terracotta shrink-0" />
                    <span>{isUploading ? 'Saving…' : customUrl ? 'Replace' : 'Upload'}</span>
                  </button>
                  {customUrl && (
                    <button
                      type="button"
                      onClick={() => handleRemoveExpression(expr.id)}
                      aria-label={`Remove ${expr.label} PNG`}
                      className="p-1.5 rounded-lg bg-[#f8e7ea] hover:bg-[#f2cfd5] text-terracotta border border-rose/35 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <input
                  ref={(el) => {
                    fileInputRefs.current[expr.id] = el;
                  }}
                  type="file"
                  accept="image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handleUploadExpression(expr.id, e.target.files?.[0])}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Chat Sticker PNGs (optional overrides for the cute peeking chat popup) */}
      <div className="space-y-4 pt-4 border-t border-dashed border-[#3a2a24]/18">
        <div>
          <h3 className="font-display text-xl font-semibold text-ink">
            Chat peeking PNGs (optional)
          </h3>
          <p className="font-mono text-[11px] text-ink-muted mt-0.5">
            Swap the little Shin-chan stickers that peek over the chat header and message bubbles. Empty slots automatically reuse your Expression PNGs.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {CHAT_STICKER_SLOTS.map((slot) => {
            const customUrl = mascot.chatStickers?.[slot.key];
            const isUp = uploadingSticker === slot.key;
            const fallbackExpr: MascotExpression =
              slot.key === 'outgoing' ? 'surprised' : slot.key === 'header' ? 'idle' : 'happy';
            const fallbackUrl =
              mascot.expressions[fallbackExpr] ||
              mascot.expressions.idle ||
              DEFAULT_CHAT_STICKERS[slot.key];
            return (
              <div
                key={slot.key}
                className="rounded-[16px] border border-[#3a2a24]/14 bg-[#fdfaf4] p-2.5 flex flex-col gap-2"
              >
                <div className="png-checker relative aspect-square w-full rounded-[11px] overflow-hidden flex items-end justify-center p-2 border border-[#3a2a24]/10">
                  {customUrl ? (
                    <img
                      src={customUrl}
                      alt={slot.label}
                      onError={(e) => {
                        const fallback = DEFAULT_CHAT_STICKERS[slot.key];
                        if (e.currentTarget.src !== fallback) e.currentTarget.src = fallback;
                      }}
                      className="w-full h-full object-contain object-bottom"
                    />
                  ) : fallbackUrl ? (
                    <img
                      src={fallbackUrl}
                      alt={`${slot.label} fallback`}
                      onError={(e) => {
                        const fallback = DEFAULT_CHAT_STICKERS[slot.key];
                        if (e.currentTarget.src !== fallback) e.currentTarget.src = fallback;
                      }}
                      className="w-full h-full object-contain object-bottom opacity-90"
                    />
                  ) : (
                    <MascotAvatar
                      expression={fallbackExpr}
                      expressions={mascot.expressions}
                      reducedMotion={prefersReducedMotion}
                      alt={slot.label}
                    />
                  )}
                </div>

                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold text-ink leading-tight truncate">
                    {slot.label}
                  </p>
                  <p className="font-mono text-[10px] text-ink-muted truncate">
                    {customUrl ? 'custom PNG' : slot.fallback}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 mt-auto">
                  <button
                    type="button"
                    disabled={isUp}
                    onClick={() => stickerInputRefs.current[slot.key]?.click()}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#f3eadb] hover:bg-[#e9dcc7] border border-[#3a2a24]/16 py-1.5 px-2 font-mono text-[10px] text-ink cursor-pointer"
                  >
                    <Upload className="w-3 h-3 text-terracotta shrink-0" />
                    <span>{isUp ? 'Saving…' : customUrl ? 'Replace' : 'Upload'}</span>
                  </button>
                  {customUrl && (
                    <button
                      type="button"
                      onClick={() => handleRemoveChatSticker(slot.key)}
                      aria-label={`Remove ${slot.label}`}
                      className="p-1.5 rounded-lg bg-[#f8e7ea] hover:bg-[#f2cfd5] text-terracotta border border-rose/35 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <input
                  ref={(el) => {
                    stickerInputRefs.current[slot.key] = el;
                  }}
                  type="file"
                  accept="image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handleUploadChatSticker(slot.key, e.target.files?.[0])}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Speech Bubble Messages per Event */}
      <div className="space-y-4 pt-4 border-t border-dashed border-[#3a2a24]/18">
        <div>
          <h3 className="font-display text-xl font-semibold text-ink">
            Event speech bubbles
          </h3>
          <p className="font-mono text-[11px] text-ink-muted mt-0.5">
            Supports Hindi (देवनागरी), English, and Roman Hindi. Leave a line blank to keep the mascot silent for that event.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {MASCOT_EVENTS.map((ev) => (
            <div
              key={ev.key}
              className="rounded-[14px] bg-[#fdfaf4] border border-[#3a2a24]/14 p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-display text-sm font-medium text-ink">
                    {ev.label}
                  </span>
                  <span className="ml-2 font-mono text-[10px] text-ink-muted">
                    ({ev.defaultExpression})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => triggerLiveTest(ev.defaultExpression, ev.key)}
                  disabled={!mascot.enabled}
                  className="font-mono text-[10px] text-terracotta hover:text-ink underline underline-offset-2 cursor-pointer shrink-0"
                >
                  test
                </button>
              </div>
              <input
                type="text"
                value={mascot.messages[ev.key]}
                onChange={(e) => updateMessage(ev.key, e.target.value)}
                placeholder={ev.placeholder}
                className="diary-input font-hand text-xl py-1.5"
              />
            </div>
          ))}
        </div>

        {/* General idle/tap lines */}
        <label className="block space-y-1.5 pt-2">
          <span className="font-label text-ink-muted">
            idle / tap speech bubbles (one per line · Hindi, English or Roman Hindi)
          </span>
          <textarea
            rows={4}
            value={mascot.idleMessages}
            onChange={(e) => updateMascot({ idleMessages: e.target.value })}
            placeholder="आज सिर्फ तुम्हारा दिन है!"
            className="diary-input font-hand text-xl leading-snug resize-y"
          />
        </label>

        {/* Reset button */}
        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={() => {
              diaryAudio.playTick();
              updateData('mascot', {
                ...DEFAULT_MASCOT_CONFIG,
                expressions: {},
                messages: { ...DEFAULT_MASCOT_CONFIG.messages },
              });
            }}
            className="linen-btn text-xs py-2 px-3.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset mascot defaults</span>
          </button>
        </div>
      </div>
        </>
      )}
    </div>
  );
};
