import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  Check,
  ImagePlus,
  Lock,
  LockOpen,
  MessageCircleHeart,
  Trash2,
} from 'lucide-react';
import { useDiary } from '../../context/DiaryContext';
import { useLive } from '../../context/LiveContext';
import type { CountdownManualOverride, CountdownTheme, PhotoItem } from '../../types/diary';
import { diaryAudio } from '../../utils/audio';
import {
  COMMON_TIMEZONES,
  evaluateOpeningState,
  formatOpeningDateTime,
  getRemainingParts,
} from '../../utils/countdownTime';
import { compressImageToDataUrl } from '../../utils/imageCompress';
import { SafeImage } from '../ui/SafeImage';

const THEME_OPTIONS: { id: CountdownTheme; label: string; swatch: string; note: string }[] = [
  { id: 'paper', label: 'Warm Paper', swatch: '#F7EFE2', note: 'cream scrapbook' },
  { id: 'parchment', label: 'Parchment', swatch: '#EBDDC6', note: 'aged diary' },
  { id: 'rose', label: 'Pressed Rose', swatch: '#F4E4E6', note: 'soft blush' },
  { id: 'linen', label: 'Garden Linen', swatch: '#ECEEE6', note: 'sage tint' },
  { id: 'twilight', label: 'Midnight Ink', swatch: '#3B2F2B', note: 'cozy evening' },
];

const OVERRIDE_OPTIONS: { id: CountdownManualOverride; label: string; desc: string }[] = [
  { id: 'auto', label: 'Auto (scheduled)', desc: 'Opens at date & time' },
  { id: 'open', label: 'Open now', desc: 'Skips countdown' },
  { id: 'closed', label: 'Temporarily closed', desc: 'Holds guests waiting' },
];

const MAX_GALLERY_PHOTOS = 6;

export const WizardCountdownStep: React.FC = () => {
  const { data, updateData } = useDiary();
  const { activeDiary, openingState, updateOpeningControls } = useLive();

  const cd = data.countdown;
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [uploadError, setUploadError] = useState('');
  const [pushingLive, setPushingLive] = useState(false);
  const [pushedMsg, setPushedMsg] = useState('');

  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const patchCountdown = (partial: Partial<typeof cd>) => {
    updateData('countdown', { ...cd, ...partial });
    setPushedMsg('');
  };

  const previewEval = useMemo(
    () =>
      evaluateOpeningState(
        {
          enabled: cd.enabled,
          openDate: cd.openDate,
          openTime: cd.openTime,
          timezone: cd.timezone,
          manualOverride: cd.manualOverride,
        },
        nowMs
      ),
    [cd.enabled, cd.manualOverride, cd.openDate, cd.openTime, cd.timezone, nowMs]
  );

  const remaining = useMemo(
    () => getRemainingParts(previewEval.opensAtMs, nowMs),
    [previewEval.opensAtMs, nowMs]
  );

  const formattedOpen = useMemo(
    () => formatOpeningDateTime(previewEval.opensAtIso, previewEval.timezone),
    [previewEval.opensAtIso, previewEval.timezone]
  );

  const handleApplyLiveSchedule = async () => {
    if (!activeDiary) return;
    setPushingLive(true);
    setPushedMsg('');
    try {
      const updated = await updateOpeningControls({
        enabled: cd.enabled,
        openDate: cd.openDate,
        openTime: cd.openTime,
        timezone: cd.timezone,
        manualOverride: cd.manualOverride,
        countdownChatEnabled: cd.countdownChatEnabled,
      });
      if (updated) {
        diaryAudio.playChime();
        setPushedMsg('Live opening schedule updated (draft content was not republished).');
      }
    } finally {
      setPushingLive(false);
    }
  };

  const handleBgUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');
    try {
      const dataUrl = await compressImageToDataUrl(file, 1100, 0.78);
      diaryAudio.playPop();
      patchCountdown({ backgroundPhotoUrl: dataUrl, showBackgroundPhoto: true });
    } catch {
      setUploadError('Could not read that background image. Try a JPG or PNG file.');
    }
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const roomLeft = MAX_GALLERY_PHOTOS - cd.gallery.length;
    if (roomLeft <= 0) {
      setUploadError(`You can add up to ${MAX_GALLERY_PHOTOS} countdown photos.`);
      return;
    }

    setUploadError('');
    const picked = files.slice(0, roomLeft);
    const added: PhotoItem[] = [];
    for (const file of picked) {
      try {
        const url = await compressImageToDataUrl(file, 720, 0.76);
        added.push({
          id: `cd-ph-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          url,
          caption: '',
        });
      } catch {
        setUploadError('One of the photos could not be processed.');
      }
    }
    if (added.length > 0) {
      diaryAudio.playPop();
      patchCountdown({ gallery: [...cd.gallery, ...added], showGallery: true });
    }
  };

  const updateGalleryCaption = (id: string, caption: string) => {
    patchCountdown({
      gallery: cd.gallery.map((item) => (item.id === id ? { ...item, caption } : item)),
    });
  };

  const removeGalleryPhoto = (id: string) => {
    diaryAudio.playTick();
    patchCountdown({
      gallery: cd.gallery.filter((item) => item.id !== id),
    });
  };

  const statusText = useMemo(() => {
    if (!cd.enabled) return 'Countdown disabled — guests go straight to the PIN lock.';
    if (previewEval.manualOverride === 'open') return 'Manually open now — guests skip the countdown.';
    if (previewEval.manualOverride === 'closed') return 'Temporarily closed — guests wait on the countdown screen.';
    if (remaining.completed) return 'Opening time has passed — guests can enter the PIN lock.';
    return `${remaining.days}d ${String(remaining.hours).padStart(2, '0')}h ${String(
      remaining.minutes
    ).padStart(2, '0')}m ${String(remaining.seconds).padStart(2, '0')}s remaining`;
  }, [cd.enabled, previewEval.manualOverride, remaining]);

  // Include user's current custom timezone if not in the preset list
  const timezoneChoices = useMemo(() => {
    if (COMMON_TIMEZONES.some((tz) => tz.value === cd.timezone)) return COMMON_TIMEZONES;
    return [{ value: cd.timezone, label: cd.timezone }, ...COMMON_TIMEZONES];
  }, [cd.timezone]);

  return (
    <div className="space-y-7">
      {/* Schedule & Live Opening Controls */}
      <div className="rounded-[20px] bg-[#fdfaf4] border border-[#3a2a24]/14 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-label text-terracotta">opening schedule</p>
            <h3 className="font-display text-xl font-semibold text-ink mt-0.5">
              When should the diary clasp unlock?
            </h3>
            <p className="font-mono text-[11px] text-ink-muted mt-1">
              Publishing the gift and opening/closing the countdown are separate controls.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              diaryAudio.playTick();
              patchCountdown({ enabled: !cd.enabled });
            }}
            className={`px-3.5 py-2 rounded-xl border font-mono text-xs cursor-pointer transition-all ${
              cd.enabled
                ? 'bg-[#e3ece0] border-sage-deep/40 text-ink'
                : 'bg-[#f3eadb] border-[#3a2a24]/18 text-ink-muted'
            }`}
          >
            {cd.enabled ? 'Countdown ON' : 'Countdown OFF'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="block space-y-1.5">
            <span className="font-label text-ink-muted">opening date</span>
            <input
              type="date"
              value={cd.openDate}
              onChange={(e) => patchCountdown({ openDate: e.target.value })}
              className="diary-input font-mono text-sm"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="font-label text-ink-muted">exact opening time</span>
            <input
              type="time"
              value={cd.openTime}
              onChange={(e) => patchCountdown({ openTime: e.target.value })}
              className="diary-input font-mono text-sm"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="font-label text-ink-muted">timezone</span>
            <select
              value={cd.timezone}
              onChange={(e) => patchCountdown({ timezone: e.target.value })}
              className="diary-input font-mono text-xs py-2.5"
            >
              {timezoneChoices.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Live remaining time readout */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f4ead9] border border-[#3a2a24]/12 px-4 py-3">
          <div className="flex items-center gap-2 text-ink">
            <CalendarClock className="w-4 h-4 text-terracotta shrink-0" />
            <span className="font-mono text-xs tabular-nums">{statusText}</span>
          </div>
          {formattedOpen && (
            <span className="font-mono text-[11px] text-ink-muted">
              {formattedOpen} ({previewEval.timezone})
            </span>
          )}
        </div>

        {/* Manual open / temporary close override */}
        <div className="space-y-2.5">
          <span className="font-label text-ink-muted block">manual opening override</span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {OVERRIDE_OPTIONS.map((opt) => {
              const active = cd.manualOverride === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    diaryAudio.playTick();
                    patchCountdown({ manualOverride: opt.id });
                  }}
                  className={`flex flex-col items-start rounded-xl px-3.5 py-2.5 border text-left cursor-pointer transition-all ${
                    active
                      ? 'bg-[#fffdf8] border-terracotta/55 shadow-sm'
                      : 'bg-[#f8f1e4] border-[#3a2a24]/12 hover:border-[#3a2a24]/25'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-ink">
                    {opt.id === 'open' ? (
                      <LockOpen className="w-3.5 h-3.5 text-sage-deep" />
                    ) : opt.id === 'closed' ? (
                      <Lock className="w-3.5 h-3.5 text-terracotta" />
                    ) : (
                      <CalendarClock className="w-3.5 h-3.5 text-ink-soft" />
                    )}
                    {opt.label}
                  </span>
                  <span className="font-mono text-[10px] text-ink-muted mt-0.5">{opt.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Independent countdown chat toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-dashed border-[#3a2a24]/14">
          <div className="flex items-start gap-2.5">
            <MessageCircleHeart className="w-4 h-4 text-terracotta mt-0.5 shrink-0" />
            <div>
              <p className="font-mono text-xs font-medium text-ink">
                Allow chatting with Shin-chan during countdown
              </p>
              <p className="font-mono text-[11px] text-ink-muted">
                When off, Shin-chan stays playful on the countdown screen with no chat button.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              diaryAudio.playTick();
              patchCountdown({ countdownChatEnabled: !cd.countdownChatEnabled });
            }}
            className={`px-3.5 py-1.5 rounded-xl border font-mono text-xs cursor-pointer ${
              cd.countdownChatEnabled
                ? 'bg-[#e3ece0] border-sage-deep/40 text-ink'
                : 'bg-[#f3eadb] border-[#3a2a24]/16 text-ink-muted'
            }`}
          >
            {cd.countdownChatEnabled ? 'Chat ON' : 'Chat OFF'}
          </button>
        </div>

        {/* Optional immediate live sync for already-published diary */}
        {activeDiary && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-dashed border-[#3a2a24]/14">
            <p className="font-mono text-[11px] text-ink-muted">
              Live status:{' '}
              <span className="text-ink">
                {openingState?.isOpened ? 'currently open to guests' : 'showing countdown to guests'}
              </span>
            </p>
            <button
              type="button"
              disabled={pushingLive}
              onClick={() => void handleApplyLiveSchedule()}
              className="linen-btn text-xs py-2 px-3.5"
            >
              {pushedMsg ? <Check className="w-3.5 h-3.5 text-sage-deep" /> : <CalendarClock className="w-3.5 h-3.5" />}
              <span>{pushingLive ? 'Updating…' : 'Apply schedule live now'}</span>
            </button>
          </div>
        )}
        {pushedMsg && (
          <p className="font-mono text-[11px] text-sage-deep">{pushedMsg}</p>
        )}
      </div>

      {/* Text & Quotes Customization */}
      <div className="rounded-[20px] bg-[#fdfaf4] border border-[#3a2a24]/14 p-5 sm:p-6 space-y-5">
        <div>
          <p className="font-label text-terracotta">words &amp; appearance</p>
          <h3 className="font-display text-xl font-semibold text-ink mt-0.5">
            Personalize the waiting page
          </h3>
          <p className="font-mono text-[11px] text-ink-muted mt-1">
            After customizing quotes, theme, or photos, publish / update the live gift to show them to guests.
          </p>
        </div>

        <label className="block space-y-1.5">
          <span className="font-label text-ink-muted">main heading / birthday title</span>
          <input
            type="text"
            value={cd.heading}
            onChange={(e) => patchCountdown({ heading: e.target.value })}
            placeholder={`Counting down for ${data.herName || 'you'}`}
            className="diary-input font-display text-lg py-2"
          />
        </label>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-ink-muted">quote above countdown</span>
              <label className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-soft cursor-pointer">
                <input
                  type="checkbox"
                  checked={cd.showTopQuote}
                  onChange={(e) => patchCountdown({ showTopQuote: e.target.checked })}
                />
                <span>Show</span>
              </label>
            </div>
            <textarea
              rows={2}
              value={cd.topQuote}
              onChange={(e) => patchCountdown({ topQuote: e.target.value })}
              placeholder="A gentle line while she waits…"
              className="diary-input font-hand text-xl leading-snug resize-none"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-ink-muted">message below countdown</span>
              <label className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-soft cursor-pointer">
                <input
                  type="checkbox"
                  checked={cd.showBottomQuote}
                  onChange={(e) => patchCountdown({ showBottomQuote: e.target.checked })}
                />
                <span>Show</span>
              </label>
            </div>
            <textarea
              rows={2}
              value={cd.bottomQuote}
              onChange={(e) => patchCountdown({ bottomQuote: e.target.value })}
              placeholder="Optional personal note or promise…"
              className="diary-input font-hand text-xl leading-snug resize-none"
            />
          </div>
        </div>

        {/* Scrapbook theme selector */}
        <div className="space-y-2.5">
          <span className="font-label text-ink-muted block">scrapbook theme</span>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {THEME_OPTIONS.map((t) => {
              const selected = cd.theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    diaryAudio.playTick();
                    patchCountdown({ theme: t.id });
                  }}
                  className={`flex flex-col items-center gap-1.5 rounded-xl p-2.5 border cursor-pointer transition-all ${
                    selected
                      ? 'bg-[#fffdf8] border-terracotta/60 shadow-sm'
                      : 'bg-[#f8f1e4] border-[#3a2a24]/12 hover:border-[#3a2a24]/25'
                  }`}
                >
                  <span
                    className="w-8 h-8 rounded-full border border-[#3a2a24]/20 shadow-inner"
                    style={{ backgroundColor: t.swatch }}
                  />
                  <span className="font-mono text-[11px] text-ink font-medium leading-tight">
                    {t.label}
                  </span>
                  <span className="font-mono text-[9px] text-ink-muted">{t.note}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Optional Background Photo & Small Gallery */}
      <div className="rounded-[20px] bg-[#fdfaf4] border border-[#3a2a24]/14 p-5 sm:p-6 space-y-6">
        {uploadError && (
          <p className="rounded-xl bg-[#f2dfe2] border border-terracotta/30 px-3.5 py-2 font-mono text-xs text-terracotta">
            {uploadError}
          </p>
        )}

        {/* Background photo */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-label text-ink-muted">optional background photograph</p>
              <p className="font-mono text-[11px] text-ink-muted mt-0.5">
                Shown softly veiled behind the countdown card. Leave empty for plain paper texture.
              </p>
            </div>
            <label className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-soft cursor-pointer">
              <input
                type="checkbox"
                checked={cd.showBackgroundPhoto}
                onChange={(e) => patchCountdown({ showBackgroundPhoto: e.target.checked })}
              />
              <span>Show background</span>
            </label>
          </div>

          <input
            ref={bgInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => void handleBgUpload(e)}
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-3">
            {cd.backgroundPhotoUrl ? (
              <div className="relative w-32 h-20 rounded-xl overflow-hidden border border-[#3a2a24]/20 bg-[#ede2cf]">
                <SafeImage
                  src={cd.backgroundPhotoUrl}
                  alt="Countdown background preview"
                  className="w-full h-full object-cover"
                />
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => bgInputRef.current?.click()}
              className="linen-btn text-xs py-2 px-3.5"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>{cd.backgroundPhotoUrl ? 'Replace photo' : 'Upload background photo'}</span>
            </button>

            {cd.backgroundPhotoUrl && (
              <button
                type="button"
                onClick={() => patchCountdown({ backgroundPhotoUrl: null, showBackgroundPhoto: false })}
                className="linen-btn text-xs py-2 px-3 text-terracotta"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            )}
          </div>
        </div>

        {/* Small scrapbook gallery */}
        <div className="pt-5 border-t border-dashed border-[#3a2a24]/16 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-label text-ink-muted">
                optional memory gallery ({cd.gallery.length} / {MAX_GALLERY_PHOTOS})
              </p>
              <p className="font-mono text-[11px] text-ink-muted mt-0.5">
                Hidden completely if empty or turned off — no empty boxes on the waiting page.
              </p>
            </div>
            <label className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-soft cursor-pointer">
              <input
                type="checkbox"
                checked={cd.showGallery}
                onChange={(e) => patchCountdown({ showGallery: e.target.checked })}
              />
              <span>Show gallery</span>
            </label>
          </div>

          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => void handleGalleryUpload(e)}
            className="hidden"
          />

          <button
            type="button"
            disabled={cd.gallery.length >= MAX_GALLERY_PHOTOS}
            onClick={() => galleryInputRef.current?.click()}
            className="linen-btn text-xs py-2 px-3.5"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span>Add photos</span>
          </button>

          {cd.gallery.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 pt-2">
              {cd.gallery.map((photo) => (
                <div
                  key={photo.id}
                  className="rounded-xl bg-[#fffbf3] border border-[#3a2a24]/14 p-2.5 space-y-2 shadow-sm"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#ede2cf]">
                    <SafeImage
                      src={photo.url}
                      alt={photo.caption || 'Countdown gallery photo'}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeGalleryPhoto(photo.id)}
                      aria-label="Remove photo"
                      className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-[#fffaf0]/92 border border-[#3a2a24]/20 flex items-center justify-center text-terracotta cursor-pointer shadow-sm"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={photo.caption}
                    onChange={(e) => updateGalleryCaption(photo.id, e.target.value)}
                    placeholder="Short caption (optional)…"
                    className="diary-input font-hand text-base py-1 px-2"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
