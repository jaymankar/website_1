import React, { useMemo, useRef, useState } from 'react';
import { Film, Youtube, Upload, Trash2, Eye, Mic, Volume2, Sparkles } from 'lucide-react';
import { useDiary } from '../../context/DiaryContext';
import {
  BUILTIN_BIRTHDAY_VIDEO_POSTER_URL,
  BUILTIN_BIRTHDAY_VIDEO_URL,
  type CakeFlavor,
  type CakeTopping,
  type FinaleConfig,
} from '../../types/diary';
import { diaryAudio } from '../../utils/audio';
import { compressImageToDataUrl } from '../../utils/imageCompress';
import { extractYouTubeVideoId, getYouTubeThumbnailUrl } from '../../utils/youtube';
import { CAKE_FLAVORS } from '../scenes/finale/LayeredBirthdayCake';
import { SafeImage } from '../ui/SafeImage';
import { CakeCuttingSongCard } from './CakeCuttingSongCard';

interface WizardFinaleStepProps {
  onPreviewFinale?: () => void;
}

const FLAVOR_OPTIONS: { id: CakeFlavor; label: string }[] = [
  { id: 'strawberry', label: 'Strawberry blush' },
  { id: 'vanilla', label: 'Honey vanilla' },
  { id: 'chocolate', label: 'Dark cocoa' },
  { id: 'matcha', label: 'Sage matcha' },
];

const TOPPING_OPTIONS: { id: CakeTopping; label: string }[] = [
  { id: 'strawberries', label: 'Fresh strawberries' },
  { id: 'flowers', label: 'Pressed flowers' },
  { id: 'berries', label: 'Forest berries' },
  { id: 'sprinkles', label: 'Pastel sprinkles' },
];

export const WizardFinaleStep: React.FC<WizardFinaleStepProps> = ({ onPreviewFinale }) => {
  const { data, updateData } = useDiary();
  const finale = data.finale;

  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);

  const patchFinale = <K extends keyof FinaleConfig>(key: K, value: FinaleConfig[K]) => {
    updateData('finale', { ...finale, [key]: value });
  };

  const ytId = useMemo(() => extractYouTubeVideoId(finale.youtubeUrl), [finale.youtubeUrl]);

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadError('');
    if (!file.type.startsWith('image/')) {
      setUploadError('Please pick an image file (JPG, PNG, or WebP).');
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 960, 0.8);
      patchFinale('surprisePhotoUrl', dataUrl);
      diaryAudio.playPop();
    } catch {
      setUploadError('Could not process that photo. Try a smaller image.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-7">
      {/* Preview CTA banner */}
      <div className="rounded-[18px] bg-[#f8f1e4] border border-[#3a2a24]/12 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-label text-terracotta">sandbox preview</p>
          <p className="font-hand text-2xl text-ink leading-snug mt-0.5">
            Test the full video → countdown → candles → cake cutting → surprise sequence.
          </p>
        </div>
        {onPreviewFinale && (
          <button
            type="button"
            onClick={() => {
              diaryAudio.playPaperRustle();
              onPreviewFinale();
            }}
            className="cloth-btn text-sm py-2.5 px-5"
          >
            <Eye className="w-4 h-4" />
            <span>Preview finale</span>
          </button>
        )}
      </div>

      {/* 1. Birthday Video Setup */}
      <section className="rounded-[20px] bg-[#f8f1e4]/75 border border-[#3a2a24]/10 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-label text-ink-muted">01 / birthday song video</p>
            <h3 className="font-display text-xl font-semibold text-ink mt-1">
              Play a birthday video before the cake
            </h3>
          </div>
          <label className="inline-flex items-center gap-2 cursor-pointer font-mono text-xs text-ink">
            <input
              type="checkbox"
              checked={finale.videoEnabled}
              onChange={(e) => patchFinale('videoEnabled', e.target.checked)}
              className="accent-[#c4694a] w-4 h-4"
            />
            <span>{finale.videoEnabled ? 'Enabled' : 'Skip video'}</span>
          </label>
        </div>

        {finale.videoEnabled && (
          <div className="space-y-4">
            <div className="inline-flex p-1 rounded-xl bg-[#ede2cf] gap-1">
              <button
                type="button"
                onClick={() => patchFinale('videoSource', 'builtin')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-mono text-xs cursor-pointer transition-all whitespace-nowrap ${
                  finale.videoSource === 'builtin'
                    ? 'bg-[#fffcf6] text-ink shadow-sm font-medium'
                    : 'text-ink-soft hover:text-ink'
                }`}
              >
                <Film className="w-3.5 h-3.5 text-terracotta" />
                <span>Shin-chan song video</span>
              </button>
              <button
                type="button"
                onClick={() => patchFinale('videoSource', 'youtube')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-mono text-xs cursor-pointer transition-all whitespace-nowrap ${
                  finale.videoSource === 'youtube'
                    ? 'bg-[#fffcf6] text-ink shadow-sm font-medium'
                    : 'text-ink-soft hover:text-ink'
                }`}
              >
                <Youtube className="w-3.5 h-3.5 text-terracotta" />
                <span>YouTube URL</span>
              </button>
            </div>

            {finale.videoSource === 'builtin' ? (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center rounded-[16px] bg-[#fffcf6] p-4 border border-[#3a2a24]/10">
                <div className="md:col-span-5 aspect-video rounded-[10px] overflow-hidden bg-[#2b201c]">
                  <video
                    src={BUILTIN_BIRTHDAY_VIDEO_URL}
                    poster={BUILTIN_BIRTHDAY_VIDEO_POSTER_URL}
                    controls
                    playsInline
                    preload="auto"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="md:col-span-7 space-y-1.5">
                  <p className="font-display font-medium text-ink">
                    Uploaded Shin-chan Happy Birthday video
                  </p>
                  <p className="text-sm text-ink-soft leading-relaxed">
                    Plays with original song audio and transitions automatically into the Shin-chan countdown and birthday cake as soon as it finishes.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <label className="block space-y-1.5">
                  <span className="font-label text-ink-muted">youtube link or video id</span>
                  <input
                    type="url"
                    value={finale.youtubeUrl}
                    onChange={(e) => patchFinale('youtubeUrl', e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="diary-input font-mono text-sm"
                  />
                </label>
                {finale.youtubeUrl.trim() && !ytId && (
                  <p className="font-mono text-xs text-terracotta">
                    Please paste a valid YouTube link (youtube.com/watch?v=… or youtu.be/…).
                  </p>
                )}
                {ytId && (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center rounded-[16px] bg-[#fffcf6] p-3.5 border border-[#3a2a24]/10">
                    <div className="sm:col-span-5 aspect-video rounded-[10px] overflow-hidden bg-[#2b201c]">
                      <SafeImage
                        src={getYouTubeThumbnailUrl(ytId)}
                        alt="YouTube video preview thumbnail"
                        fallbackLabel="YouTube preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="sm:col-span-7 space-y-1">
                      <p className="font-mono text-xs text-sage-deep">Valid YouTube video detected</p>
                      <p className="text-sm text-ink-soft leading-relaxed">
                        Played via the official YouTube Player API with original audio. Transitions automatically to the cake when the video ends.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="font-label text-ink-muted">video heading</span>
                <input
                  type="text"
                  value={finale.videoTitle}
                  onChange={(e) => patchFinale('videoTitle', e.target.value)}
                  className="diary-input"
                  placeholder="A birthday song just for you"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="font-label text-ink-muted">short caption</span>
                <input
                  type="text"
                  value={finale.videoCaption}
                  onChange={(e) => patchFinale('videoCaption', e.target.value)}
                  className="diary-input font-hand text-xl"
                  placeholder="Turn up the sound and smile."
                />
              </label>
            </div>
          </div>
        )}
      </section>

      {/* 2. Cake & Candle Options */}
      <section className="rounded-[20px] bg-[#f8f1e4]/75 border border-[#3a2a24]/10 p-5 sm:p-6 space-y-5">
        <div>
          <p className="font-label text-ink-muted">02 / cake &amp; candles</p>
          <h3 className="font-display text-xl font-semibold text-ink mt-1">
            Customize the celebration cake
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-2">
            <span className="font-label text-ink-muted">cake flavor</span>
            <div className="grid grid-cols-2 gap-2">
              {FLAVOR_OPTIONS.map((f) => {
                const active = finale.cakeFlavor === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      diaryAudio.playTick();
                      patchFinale('cakeFlavor', f.id);
                    }}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                      active
                        ? 'bg-[#fffcf6] border-terracotta shadow-sm'
                        : 'bg-[#fdfaf4] border-[#3a2a24]/12 hover:bg-[#fffcf6]'
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-full border border-[#3a2a24]/20 shrink-0"
                      style={{ backgroundColor: CAKE_FLAVORS[f.id].frostingSide }}
                    />
                    <span className="text-sm text-ink truncate">{f.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="font-label text-ink-muted">toppings</span>
            <div className="grid grid-cols-2 gap-2">
              {TOPPING_OPTIONS.map((t) => {
                const active = finale.cakeTopping === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      diaryAudio.playTick();
                      patchFinale('cakeTopping', t.id);
                    }}
                    className={`px-3 py-2.5 rounded-xl border text-left text-sm cursor-pointer transition-all ${
                      active
                        ? 'bg-[#fffcf6] border-terracotta text-ink shadow-sm font-medium'
                        : 'bg-[#fdfaf4] border-[#3a2a24]/12 text-ink-soft hover:bg-[#fffcf6]'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center pt-1">
          <div className="space-y-2">
            <span className="font-label text-ink-muted">candles</span>
            <div className="inline-flex p-1 rounded-xl bg-[#ede2cf] gap-1">
              {([3, 5, 7] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => {
                    diaryAudio.playTick();
                    patchFinale('candleCount', cnt);
                  }}
                  className={`px-4 py-1.5 rounded-lg font-mono text-xs cursor-pointer transition-all ${
                    finale.candleCount === cnt
                      ? 'bg-[#fffcf6] text-ink shadow-sm font-medium'
                      : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  {cnt}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer pt-3 md:pt-5">
            <input
              type="checkbox"
              checked={finale.micEnabled}
              onChange={(e) => patchFinale('micEnabled', e.target.checked)}
              className="accent-[#c4694a] w-4 h-4"
            />
            <Mic className="w-4 h-4 text-terracotta shrink-0" />
            <span className="text-sm text-ink">Allow mic blowing</span>
          </label>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-label text-ink-muted flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5" />
                <span>default volume</span>
              </span>
              <span className="font-mono text-xs text-ink tabular-nums">
                {Math.round(finale.defaultVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={finale.defaultVolume}
              onChange={(e) => patchFinale('defaultVolume', Number(e.target.value))}
              className="w-full accent-[#c4694a] cursor-pointer"
            />
          </div>
        </div>
      </section>

      {/* 3. Birthday Cake-Cutting Song (synced with Sound Dashboard) */}
      <CakeCuttingSongCard
        label="03 / birthday cake-cutting song"
        heading="Optional song for the cake & wish moment"
        focusKey="wizard-finale-cake-song"
      />

      {/* 4. Final Surprise Message & Optional Keepsake */}
      <section className="rounded-[20px] bg-[#f8f1e4]/75 border border-[#3a2a24]/10 p-5 sm:p-6 space-y-4">
        <div>
          <p className="font-label text-ink-muted">04 / final surprise reveal</p>
          <h3 className="font-display text-xl font-semibold text-ink mt-1 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-honey" />
            <span>Message revealed after cutting the cake</span>
          </h3>
        </div>

        <label className="block space-y-1.5">
          <span className="font-label text-ink-muted">finale heading</span>
          <input
            type="text"
            value={finale.finaleHeading}
            onChange={(e) => patchFinale('finaleHeading', e.target.value)}
            className="diary-input"
            placeholder="Happy Birthday, my favourite person"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="font-label text-ink-muted">birthday message</span>
          <textarea
            rows={3}
            value={finale.finaleMessage}
            onChange={(e) => patchFinale('finaleMessage', e.target.value)}
            className="diary-input font-hand text-2xl leading-snug resize-none"
            placeholder="Write a heartfelt birthday wish…"
          />
        </label>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
          <div className="space-y-2.5">
            <span className="font-label text-ink-muted">optional surprise photo</span>
            {finale.surprisePhotoUrl ? (
              <div className="relative rounded-[14px] overflow-hidden border border-[#3a2a24]/14 bg-[#fffcf6] p-2 space-y-2">
                <div className="aspect-[4/3] rounded-[10px] overflow-hidden">
                  <SafeImage
                    src={finale.surprisePhotoUrl}
                    alt="Surprise finale photo"
                    fallbackLabel="Photo preview"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={finale.surprisePhotoCaption}
                    onChange={(e) => patchFinale('surprisePhotoCaption', e.target.value)}
                    className="diary-input text-xs py-1.5"
                    placeholder="Photo caption…"
                  />
                  <button
                    type="button"
                    onClick={() => patchFinale('surprisePhotoUrl', null)}
                    aria-label="Remove surprise photo"
                    className="p-2 rounded-lg text-ink-muted hover:text-terracotta hover:bg-[#f2dfe2] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="linen-btn w-full justify-center py-4 border-dashed"
              >
                <Upload className="w-4 h-4 text-terracotta" />
                <span>{uploading ? 'Uploading…' : 'Add optional photo'}</span>
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void handlePhotoUpload(e.target.files?.[0])}
            />
            {uploadError && <p className="font-mono text-[11px] text-terracotta">{uploadError}</p>}
          </div>

          <label className="block space-y-1.5">
            <span className="font-label text-ink-muted">optional sealed bonus note (final p.s.)</span>
            <textarea
              rows={5}
              value={finale.surpriseLetter}
              onChange={(e) => patchFinale('surpriseLetter', e.target.value)}
              className="diary-input font-hand text-xl leading-snug resize-none"
              placeholder="A tiny hidden letter opened after cutting the cake…"
            />
          </label>
        </div>
      </section>
    </div>
  );
};
