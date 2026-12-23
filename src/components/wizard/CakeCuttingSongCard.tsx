import React, { useEffect, useRef, useState } from 'react';
import { CakeSlice, Music, Pause, Play, RefreshCw, Trash2, Upload, Volume2 } from 'lucide-react';
import { useDiary } from '../../context/DiaryContext';
import { useLive } from '../../context/LiveContext';
import { DEFAULT_BIRTHDAY_SONG_CONFIG } from '../../data/sampleDiary';
import type { BirthdaySongConfig } from '../../types/diary';
import { diaryAudio } from '../../utils/audio';
import {
  removeCreatorAudioFile,
  saveCreatorAudioFile,
  validateAudioFile,
} from '../../utils/audioUpload';

interface CakeCuttingSongCardProps {
  label?: string;
  heading?: string;
  focusKey?: string;
}

/**
 * Shared upload/preview/volume control for the specific song that plays when
 * candles are blown out and the cake is cut. Used in both the Sound Dashboard
 * and the Finale Dashboard so both stay perfectly synced to data.finale.birthdaySong.
 */
export const CakeCuttingSongCard: React.FC<CakeCuttingSongCardProps> = ({
  label = 'side c / cake-cutting song',
  heading = 'Specific song for cake cutting',
  focusKey = 'wizard-birthday-song',
}) => {
  const { data, updateData } = useDiary();
  const { creatorAccessToken, activeDiary } = useLive();
  const finale = data.finale;
  const birthdaySong: BirthdaySongConfig = {
    ...DEFAULT_BIRTHDAY_SONG_CONFIG,
    ...(finale.birthdaySong ?? {}),
  };

  const songFileRef = useRef<HTMLInputElement | null>(null);
  const songPreviewRef = useRef<HTMLAudioElement | null>(null);

  const [songUploading, setSongUploading] = useState(false);
  const [songError, setSongError] = useState('');
  const [songNotice, setSongNotice] = useState('');
  const [songPlaying, setSongPlaying] = useState(false);

  const patchBirthdaySong = (partial: Partial<BirthdaySongConfig>) => {
    updateData('finale', {
      ...finale,
      birthdaySong: { ...birthdaySong, ...partial },
    });
  };

  useEffect(() => {
    return () => {
      if (songPreviewRef.current) {
        songPreviewRef.current.pause();
      }
      diaryAudio.releaseFocus(focusKey, 240);
    };
  }, [focusKey]);

  useEffect(() => {
    if (songPreviewRef.current) {
      songPreviewRef.current.volume = Math.max(0, Math.min(1, birthdaySong.volume));
    }
  }, [birthdaySong.volume]);

  const handleSongUpload = async (file: File | undefined) => {
    if (!file) return;
    setSongError('');
    setSongNotice('');
    const validationErr = validateAudioFile(file);
    if (validationErr) {
      setSongError(validationErr);
      if (songFileRef.current) songFileRef.current.value = '';
      return;
    }
    setSongUploading(true);
    try {
      setSongPlaying(false);
      if (songPreviewRef.current) songPreviewRef.current.pause();
      diaryAudio.releaseFocus(focusKey, 200);
      const saved = await saveCreatorAudioFile({
        file,
        fileName: file.name,
        kind: 'birthday_song',
        creatorAccessToken,
        diaryId: activeDiary?.id ?? null,
        previousUrl: birthdaySong.url,
      });
      patchBirthdaySong({
        enabled: true,
        url: saved.url,
        name: saved.name,
      });
      if (saved.notice) setSongNotice(saved.notice);
      diaryAudio.playPop();
    } catch (err) {
      setSongError(err instanceof Error ? err.message : 'Could not upload the cake-cutting song.');
    } finally {
      setSongUploading(false);
      if (songFileRef.current) songFileRef.current.value = '';
    }
  };

  const handleRemoveSong = async () => {
    setSongPlaying(false);
    setSongError('');
    setSongNotice('');
    if (songPreviewRef.current) songPreviewRef.current.pause();
    diaryAudio.releaseFocus(focusKey, 200);
    const oldUrl = birthdaySong.url;
    patchBirthdaySong({ enabled: false, url: null, name: '' });
    await removeCreatorAudioFile({
      previousUrl: oldUrl,
      creatorAccessToken,
      diaryId: activeDiary?.id ?? null,
    });
  };

  const toggleSongPreview = () => {
    const el = songPreviewRef.current;
    if (!el || !birthdaySong.url) return;
    setSongError('');
    if (songPlaying) {
      el.pause();
      setSongPlaying(false);
      diaryAudio.releaseFocus(focusKey, 360);
    } else {
      diaryAudio.acquireFocus(focusKey, 220);
      el.volume = Math.max(0, Math.min(1, birthdaySong.volume));
      void el.play().then(
        () => setSongPlaying(true),
        () => {
          setSongPlaying(false);
          diaryAudio.releaseFocus(focusKey, 260);
          setSongError('Could not preview that audio clip in this browser.');
        }
      );
    }
  };

  return (
    <section className="rounded-[20px] bg-[#f8f1e4] border border-[#3a2a24]/10 p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-label text-ink-muted flex items-center gap-1.5">
            <CakeSlice className="w-3.5 h-3.5 text-terracotta" />
            <span>{label}</span>
          </p>
          <h3 className="font-display text-xl font-semibold text-ink mt-1 flex items-center gap-2">
            <Music className="w-4 h-4 text-terracotta" />
            <span>{heading}</span>
          </h3>
          <p className="text-sm text-ink-soft mt-1">
            Plays automatically right after the finale countdown finishes — softly fading out the overall background song for the cake &amp; wish moment.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 cursor-pointer font-mono text-xs text-ink shrink-0 pt-0.5">
          <input
            type="checkbox"
            checked={birthdaySong.enabled}
            onChange={(e) => {
              const next = e.target.checked;
              diaryAudio.playTick();
              if (!next && songPlaying && songPreviewRef.current) {
                songPreviewRef.current.pause();
                setSongPlaying(false);
                diaryAudio.releaseFocus(focusKey, 240);
              }
              patchBirthdaySong({ enabled: next });
            }}
            className="accent-[#c4694a] w-4 h-4"
          />
          <span>{birthdaySong.enabled ? 'Enabled' : 'Use default chimes'}</span>
        </label>
      </div>

      {birthdaySong.enabled ? (
        <div className="space-y-4">
          {birthdaySong.url ? (
            <div className="rounded-[16px] bg-[#fffcf6] border border-terracotta/30 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={toggleSongPreview}
                  className="inline-flex items-center gap-2.5 text-ink cursor-pointer min-w-0"
                >
                  <span className="w-9 h-9 rounded-full bg-[#efe4d0] flex items-center justify-center shrink-0">
                    {songPlaying ? (
                      <Pause className="w-4 h-4 text-terracotta" />
                    ) : (
                      <Play className="w-4 h-4 text-terracotta ml-0.5" />
                    )}
                  </span>
                  <span className="font-hand text-xl truncate max-w-[260px]">
                    {birthdaySong.name || 'Cake-cutting song'}
                  </span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={songUploading}
                    onClick={() => songFileRef.current?.click()}
                    className="linen-btn text-xs py-1.5 px-3"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{songUploading ? 'Uploading…' : 'Replace'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRemoveSong()}
                    aria-label="Remove cake-cutting song"
                    className="p-2 rounded-lg text-ink-muted hover:text-terracotta hover:bg-[#f2dfe2] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-1 max-w-sm">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-ink-muted flex items-center gap-1.5">
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>cake song volume</span>
                  </span>
                  <span className="font-mono text-[11px] text-ink tabular-nums">
                    {Math.round(birthdaySong.volume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={birthdaySong.volume}
                  onChange={(e) => patchBirthdaySong({ volume: Number(e.target.value) })}
                  className="w-full accent-[#c4694a] cursor-pointer"
                />
              </div>

              <audio
                ref={songPreviewRef}
                src={birthdaySong.url}
                onEnded={() => {
                  setSongPlaying(false);
                  diaryAudio.releaseFocus(focusKey, 360);
                }}
                onError={() => {
                  setSongPlaying(false);
                  diaryAudio.releaseFocus(focusKey, 240);
                  setSongError('Could not play that song preview.');
                }}
                className="hidden"
              />
            </div>
          ) : (
            <button
              type="button"
              disabled={songUploading}
              onClick={() => songFileRef.current?.click()}
              className="linen-btn w-full justify-center py-5 border-dashed"
            >
              <Upload className="w-4 h-4 text-terracotta" />
              <span>
                {songUploading
                  ? 'Uploading song…'
                  : 'Upload cake-cutting song (MP3, WAV, M4A, OGG · max 12 MB)'}
              </span>
            </button>
          )}

          <input
            ref={songFileRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => void handleSongUpload(e.target.files?.[0])}
          />
          {songError && <p className="font-mono text-[11px] text-terracotta">{songError}</p>}
          {songNotice && <p className="font-mono text-[11px] text-ink-soft">{songNotice}</p>}
          <p className="font-mono text-[11px] text-ink-muted leading-relaxed">
            Falls back to warm celebratory chimes if no cake-cutting song is uploaded yet. Syncs automatically with the Finale step.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="font-mono text-[11px] text-ink-muted leading-relaxed">
            Currently off — uploading a song below turns it on automatically for the cake-cutting moment.
          </p>
          <button
            type="button"
            disabled={songUploading}
            onClick={() => songFileRef.current?.click()}
            className="linen-btn justify-center py-3 px-4 border-dashed text-xs"
          >
            <Upload className="w-3.5 h-3.5 text-terracotta" />
            <span>
              {songUploading
                ? 'Uploading song…'
                : birthdaySong.url
                ? 'Upload a different cake-cutting song'
                : 'Upload cake-cutting song (MP3, WAV, M4A)'}
            </span>
          </button>
          <input
            ref={songFileRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => void handleSongUpload(e.target.files?.[0])}
          />
          {songError && <p className="font-mono text-[11px] text-terracotta">{songError}</p>}
        </div>
      )}
    </section>
  );
};
