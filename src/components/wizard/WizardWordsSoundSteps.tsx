import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Upload, Play, Pause, Trash2, Check, Music, Volume2, Repeat, RefreshCw } from 'lucide-react';
import { useDiary } from '../../context/DiaryContext';
import { useLive } from '../../context/LiveContext';
import { DEFAULT_SOUNDTRACK_CONFIG } from '../../data/sampleDiary';
import { MUSIC_TRACKS, type MusicTrackId, type SoundtrackConfig } from '../../types/diary';
import { diaryAudio } from '../../utils/audio';
import { removeCreatorAudioFile, saveCreatorAudioFile, validateAudioFile } from '../../utils/audioUpload';
import { CassetteIllustration } from '../illustrations/HandDrawnSVGs';
import { WizardChaptersCard } from './WizardChaptersCard';
import { CakeCuttingSongCard } from './CakeCuttingSongCard';

type WordsTab = 'notes' | 'promises' | 'quiz' | 'letter' | 'chapters';

export const WizardWordsStep: React.FC = () => {
  const { data, updateData } = useDiary();
  const [tab, setTab] = useState<WordsTab>('notes');

  const tabs: { id: WordsTab; label: string }[] = [
    { id: 'notes', label: '8 Notes' },
    { id: 'promises', label: '4 Promises' },
    { id: 'quiz', label: '6 Quiz Qs' },
    { id: 'letter', label: 'Letter & P.S.' },
    { id: 'chapters', label: 'Chapters & Notes' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#ede2cf] rounded-xl w-fit">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              diaryAudio.playTick();
              setTab(t.id);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-mono transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              tab === t.id
                ? 'bg-[#fffcf6] text-ink shadow-sm font-medium'
                : 'text-ink-soft hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'notes' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.notes.map((note, idx) => (
            <label key={idx} className="block space-y-1.5">
              <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                reason {String(idx + 1).padStart(2, '0')}
              </span>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => {
                  const next = [...data.notes];
                  next[idx] = e.target.value;
                  updateData('notes', next);
                }}
                className="diary-input resize-none text-sm leading-relaxed"
                placeholder={`Little note #${idx + 1}…`}
              />
            </label>
          ))}
        </div>
      )}

      {tab === 'promises' && (
        <div className="space-y-4">
          {data.promises.map((promise, idx) => (
            <label key={promise.id} className="flex items-start gap-3">
              <span className="mt-2.5 font-hand text-2xl text-terracotta w-7 shrink-0 text-right tabular-nums">
                {idx + 1}.
              </span>
              <input
                type="text"
                value={promise.text}
                onChange={(e) => {
                  const next = data.promises.map((p) =>
                    p.id === promise.id ? { ...p, text: e.target.value } : p
                  );
                  updateData('promises', next);
                }}
                className="diary-input"
                placeholder="Write a promise you want to keep…"
              />
            </label>
          ))}
        </div>
      )}

      {tab === 'quiz' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-[18px] bg-[#f8f1e4] px-4 py-3 border border-[#3a2a24]/10">
            <div>
              <p className="font-label text-ink-muted">optional quiz room</p>
              <p className="font-mono text-[11px] text-ink-soft mt-0.5">
                {data.quizEnabled !== false
                  ? 'Quiz room is shown after Ribbons.'
                  : 'Quiz room is hidden — your questions stay saved.'}
              </p>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer font-mono text-xs text-ink shrink-0">
              <input
                type="checkbox"
                checked={data.quizEnabled !== false}
                onChange={(e) => {
                  diaryAudio.playTick();
                  updateData('quizEnabled', e.target.checked);
                }}
                className="accent-[#c4694a] w-4 h-4"
              />
              <span>{data.quizEnabled !== false ? 'Included' : 'Hidden'}</span>
            </label>
          </div>

          {data.quizEnabled !== false && (
            <div className="space-y-5 max-h-[520px] overflow-y-auto pr-1">
              {data.quiz.map((q, qIdx) => (
            <div key={q.id} className="rounded-[18px] bg-[#f8f1e4] p-4 sm:p-5 border border-[#3a2a24]/10 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-terracotta">question {qIdx + 1} of 6</span>
                <span className="font-mono text-[11px] text-ink-muted">tap circle to mark right answer</span>
              </div>
              <input
                type="text"
                value={q.question}
                onChange={(e) => {
                  const next = data.quiz.map((item) =>
                    item.id === q.id ? { ...item, question: e.target.value } : item
                  );
                  updateData('quiz', next);
                }}
                className="diary-input font-medium"
                placeholder="Ask something sweet or funny…"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {q.options.map((opt, optIdx) => {
                  const isCorrect = q.correctIndex === optIdx;
                  return (
                    <div key={optIdx} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          diaryAudio.playTick();
                          const next = data.quiz.map((item) =>
                            item.id === q.id
                              ? { ...item, correctIndex: optIdx as 0 | 1 | 2 | 3 }
                              : item
                          );
                          updateData('quiz', next);
                        }}
                        aria-label={`Mark option ${optIdx + 1} as correct`}
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer border ${
                          isCorrect
                            ? 'bg-sage-deep border-sage-deep text-[#fffcf6]'
                            : 'bg-[#fffcf6] border-[#3a2a24]/25 text-transparent hover:border-sage-deep'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          const nextOpts = [...q.options] as [string, string, string, string];
                          nextOpts[optIdx] = e.target.value;
                          const next = data.quiz.map((item) =>
                            item.id === q.id ? { ...item, options: nextOpts } : item
                          );
                          updateData('quiz', next);
                        }}
                        className="diary-input text-sm py-2"
                        placeholder={`Option ${optIdx + 1}`}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <input
                  type="text"
                  value={q.rightLine}
                  onChange={(e) => {
                    const next = data.quiz.map((item) =>
                      item.id === q.id ? { ...item, rightLine: e.target.value } : item
                    );
                    updateData('quiz', next);
                  }}
                  className="diary-input text-xs py-2"
                  placeholder="Funny line when right…"
                />
                <input
                  type="text"
                  value={q.wrongLine}
                  onChange={(e) => {
                    const next = data.quiz.map((item) =>
                      item.id === q.id ? { ...item, wrongLine: e.target.value } : item
                    );
                    updateData('quiz', next);
                  }}
                  className="diary-input text-xs py-2"
                  placeholder="Funny line when wrong…"
                />
              </div>
              </div>
            ))}
          </div>
          )}
        </div>
      )}

      {tab === 'letter' && (
        <div className="space-y-5">
          <label className="block space-y-1.5">
            <span className="font-label text-ink-muted">the letter (typed onto stationery inside the wax envelope)</span>
            <textarea
              rows={9}
              value={data.letter}
              onChange={(e) => updateData('letter', e.target.value)}
              className="diary-input lined-paper leading-[32px] font-hand text-2xl text-ink pt-2"
              placeholder="Write your heart out…"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="font-label text-ink-muted">the p.s. (hidden on the back of the letter)</span>
            <input
              type="text"
              value={data.ps}
              onChange={(e) => updateData('ps', e.target.value)}
              className="diary-input font-hand text-xl"
              placeholder="P.S. Save me the corner piece of cake…"
            />
          </label>
        </div>
      )}

      {tab === 'chapters' && <WizardChaptersCard />}
    </div>
  );
};

export const WizardSoundStep: React.FC = () => {
  const { data, updateData } = useDiary();
  const { creatorAccessToken, activeDiary } = useLive();

  const soundtrack: SoundtrackConfig = {
    ...DEFAULT_SOUNDTRACK_CONFIG,
    ...(data.soundtrack ?? {}),
    enabled: data.soundtrack?.enabled ?? data.music !== 'none',
  };
  const voiceEnabled = data.voiceNote.enabled !== false;

  const fileRef = useRef<HTMLInputElement | null>(null);
  const bgFileRef = useRef<HTMLInputElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const elapsedRef = useRef<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [recError, setRecError] = useState('');
  const [voiceNotice, setVoiceNotice] = useState('');
  const [voiceUploading, setVoiceUploading] = useState(false);
  const [playingVoice, setPlayingVoice] = useState(false);

  const [previewTrack, setPreviewTrack] = useState<MusicTrackId | 'custom' | null>(null);
  const [bgUploading, setBgUploading] = useState(false);
  const [bgError, setBgError] = useState('');
  const [bgNotice, setBgNotice] = useState('');

  const patchSoundtrack = (partial: Partial<SoundtrackConfig>) => {
    updateData('soundtrack', { ...soundtrack, ...partial });
  };

  const stopStreamTracks = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.onstop = null;
        recorderRef.current.stop();
      }
      stopStreamTracks();
      diaryAudio.releaseFocus('wizard-voice', 120);
      diaryAudio.stopMusic();
    };
  }, []);

  const persistVoiceBlob = async (blob: Blob, fileName: string, durationSec: number) => {
    setVoiceUploading(true);
    setRecError('');
    setVoiceNotice('');
    try {
      const saved = await saveCreatorAudioFile({
        file: blob,
        fileName,
        kind: 'voice',
        creatorAccessToken,
        diaryId: activeDiary?.id ?? null,
        previousUrl: data.voiceNote.url,
      });
      updateData('voiceNote', {
        ...data.voiceNote,
        enabled: true,
        url: saved.url,
        name: saved.name,
        durationSec,
      });
      if (saved.notice) setVoiceNotice(saved.notice);
      diaryAudio.playChime();
    } catch (err) {
      setRecError(err instanceof Error ? err.message : 'Could not save voice note.');
    } finally {
      setVoiceUploading(false);
    }
  };

  const startRecording = async () => {
    setRecError('');
    setVoiceNotice('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setRecError('Audio recording is not supported in this browser. You can upload an audio clip instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      elapsedRef.current = 0;

      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      mr.onstop = () => {
        stopStreamTracks();
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
        const ext = (mr.mimeType || '').includes('mp4') ? 'm4a' : (mr.mimeType || '').includes('ogg') ? 'ogg' : 'webm';
        void persistVoiceBlob(blob, `voice-note.${ext}`, Math.max(1, elapsedRef.current));
      };

      recorderRef.current = mr;
      mr.start();
      setRecording(true);
      setElapsed(0);

      timerRef.current = window.setInterval(() => {
        setElapsed((prev) => {
          const next = Math.min(60, prev + 1);
          elapsedRef.current = next;
          if (next >= 60) {
            if (mr.state !== 'inactive') mr.stop();
            setRecording(false);
            if (timerRef.current) {
              window.clearInterval(timerRef.current);
              timerRef.current = null;
            }
          }
          return next;
        });
      }, 1000);
    } catch {
      stopStreamTracks();
      setRecError('Microphone permission unavailable. You can upload an audio clip instead.');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    } else {
      stopStreamTracks();
    }
    setRecording(false);
  };

  const handleVoiceUpload = async (file: File | undefined) => {
    if (!file) return;
    setRecError('');
    setVoiceNotice('');
    const err = validateAudioFile(file);
    if (err) {
      setRecError(err);
      if (fileRef.current) fileRef.current.value = '';
      return;
    }
    await persistVoiceBlob(file, file.name, 0);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleRemoveVoice = async () => {
    setPlayingVoice(false);
    setRecError('');
    setVoiceNotice('');
    if (audioRef.current) audioRef.current.pause();
    diaryAudio.releaseFocus('wizard-voice', 220);
    const oldUrl = data.voiceNote.url;
    updateData('voiceNote', { ...data.voiceNote, url: null, name: '', durationSec: 0 });
    await removeCreatorAudioFile({
      previousUrl: oldUrl,
      creatorAccessToken,
      diaryId: activeDiary?.id ?? null,
    });
  };

  const toggleVoicePreview = () => {
    if (!audioRef.current) return;
    if (playingVoice) {
      audioRef.current.pause();
      setPlayingVoice(false);
      diaryAudio.releaseFocus('wizard-voice', 340);
    } else {
      diaryAudio.acquireFocus('wizard-voice', 220);
      setPreviewTrack(null);
      setRecError('');
      void audioRef.current.play().then(
        () => setPlayingVoice(true),
        () => {
          setPlayingVoice(false);
          diaryAudio.releaseFocus('wizard-voice', 240);
          setRecError('Could not play that audio clip in this browser.');
        }
      );
    }
  };

  const handleSelectBuiltinTrack = (id: MusicTrackId) => {
    updateData('music', id);
    if (id === 'none') {
      patchSoundtrack({ enabled: false, source: 'builtin' });
      diaryAudio.stopMusic();
      setPreviewTrack(null);
      diaryAudio.playTick();
      return;
    }
    patchSoundtrack({ enabled: true, source: 'builtin' });
    if (previewTrack === id) {
      diaryAudio.stopMusic();
      setPreviewTrack(null);
    } else {
      diaryAudio.startSoundtrack({
        track: id,
        customUrl: null,
        volume: soundtrack.volume,
        loop: soundtrack.loop,
        fadeMs: 280,
      });
      setPreviewTrack(id);
    }
  };

  const handleCustomBgUpload = async (file: File | undefined) => {
    if (!file) return;
    setBgError('');
    setBgNotice('');
    const err = validateAudioFile(file);
    if (err) {
      setBgError(err);
      if (bgFileRef.current) bgFileRef.current.value = '';
      return;
    }
    setBgUploading(true);
    try {
      diaryAudio.stopMusic();
      setPreviewTrack(null);
      const saved = await saveCreatorAudioFile({
        file,
        fileName: file.name,
        kind: 'soundtrack',
        creatorAccessToken,
        diaryId: activeDiary?.id ?? null,
        previousUrl: soundtrack.customUrl,
      });
      patchSoundtrack({
        enabled: true,
        source: 'custom',
        customUrl: saved.url,
        customName: saved.name,
      });
      if (saved.notice) setBgNotice(saved.notice);
      diaryAudio.playPop();
    } catch (err2) {
      setBgError(err2 instanceof Error ? err2.message : 'Could not upload soundtrack.');
    } finally {
      setBgUploading(false);
      if (bgFileRef.current) bgFileRef.current.value = '';
    }
  };

  const handleRemoveCustomBg = async () => {
    diaryAudio.stopMusic();
    setPreviewTrack(null);
    setBgError('');
    setBgNotice('');
    const oldUrl = soundtrack.customUrl;
    patchSoundtrack({
      source: 'builtin',
      customUrl: null,
      customName: '',
    });
    await removeCreatorAudioFile({
      previousUrl: oldUrl,
      creatorAccessToken,
      diaryId: activeDiary?.id ?? null,
    });
  };

  const toggleCustomBgPreview = () => {
    if (!soundtrack.customUrl) return;
    if (previewTrack === 'custom') {
      diaryAudio.pauseMusic(260);
      setPreviewTrack(null);
    } else {
      setPlayingVoice(false);
      if (audioRef.current) audioRef.current.pause();
      diaryAudio.releaseFocus('wizard-voice', 120);
      diaryAudio.startSoundtrack({
        track: data.music,
        customUrl: soundtrack.customUrl,
        volume: soundtrack.volume,
        loop: soundtrack.loop,
        fadeMs: 360,
      });
      setPreviewTrack('custom');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
      {/* Side A: Optional Voice Note */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-[20px] bg-[#f8f1e4] p-5 border border-[#3a2a24]/10 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-label text-ink-muted">side a / optional voice note</p>
              <h3 className="font-display text-xl font-semibold text-ink mt-1">
                Record player room
              </h3>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer font-mono text-xs text-ink shrink-0 pt-0.5">
              <input
                type="checkbox"
                checked={voiceEnabled}
                onChange={(e) => {
                  const next = e.target.checked;
                  diaryAudio.playTick();
                  if (!next && playingVoice && audioRef.current) {
                    audioRef.current.pause();
                    setPlayingVoice(false);
                    diaryAudio.releaseFocus('wizard-voice', 220);
                  }
                  updateData('voiceNote', { ...data.voiceNote, enabled: next });
                }}
                className="accent-[#c4694a] w-4 h-4"
              />
              <span>{voiceEnabled ? 'Included' : 'Hidden'}</span>
            </label>
          </div>

          {!voiceEnabled ? (
            <div className="rounded-xl bg-[#fffcf6] border border-dashed border-[#3a2a24]/18 p-4 space-y-1.5">
              <p className="font-hand text-xl text-ink leading-snug">
                Voice note room is turned off.
              </p>
              <p className="font-mono text-[11px] text-ink-muted leading-relaxed">
                Guests and Live Preview skip smoothly from the Quiz straight to the Letter with zero empty gaps.
              </p>
            </div>
          ) : (
            <>
              <p className="text-sm text-ink-soft leading-relaxed">
                Leave a personal voice message (max 60s), or leave it blank to spin a cozy lullaby on the vinyl player.
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                {!recording ? (
                  <button
                    type="button"
                    disabled={voiceUploading}
                    onClick={() => void startRecording()}
                    className="cloth-btn text-sm py-2.5 px-4"
                  >
                    <Mic className="w-4 h-4" />
                    <span>{voiceUploading ? 'Saving…' : 'Record note'}</span>
                  </button>
                ) : (
                  <button type="button" onClick={stopRecording} className="cloth-btn text-sm py-2.5 px-4">
                    <Square className="w-4 h-4 fill-current" />
                    <span>Stop ({elapsed}s / 60s)</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={voiceUploading}
                  onClick={() => fileRef.current?.click()}
                  className="linen-btn text-sm py-2.5"
                >
                  <Upload className="w-4 h-4" />
                  <span>{data.voiceNote.url ? 'Replace' : 'Upload audio'}</span>
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => void handleVoiceUpload(e.target.files?.[0])}
                />
              </div>

              {recording && (
                <div className="flex items-center gap-2 py-2 px-3 rounded-xl bg-[#f2dfe2]/65">
                  <div className="flex items-end gap-1 h-5">
                    {[8, 16, 12, 20, 10, 18, 14].map((h, i) => (
                      <span
                        key={i}
                        className="w-1 rounded-full bg-terracotta animate-pulse"
                        style={{ height: `${h}px`, animationDelay: `${i * 90}ms` }}
                      />
                    ))}
                  </div>
                  <span className="font-mono text-xs text-ink tabular-nums">
                    recording · 00:{String(elapsed).padStart(2, '0')}
                  </span>
                </div>
              )}

              {recError && <p className="text-xs text-terracotta leading-relaxed">{recError}</p>}
              {voiceNotice && <p className="font-mono text-[11px] text-ink-soft leading-relaxed">{voiceNotice}</p>}

              {data.voiceNote.url ? (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#fffcf6] p-3 border border-[#3a2a24]/12">
                  <button
                    type="button"
                    onClick={toggleVoicePreview}
                    className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer min-w-0"
                  >
                    {playingVoice ? (
                      <Pause className="w-4 h-4 text-terracotta shrink-0" />
                    ) : (
                      <Play className="w-4 h-4 text-terracotta shrink-0" />
                    )}
                    <span className="truncate max-w-[175px] font-hand text-lg">
                      {data.voiceNote.name || 'your voice note'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRemoveVoice()}
                    aria-label="Remove voice note"
                    className="p-1.5 rounded-lg text-ink-muted hover:text-terracotta hover:bg-[#f2dfe2] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <audio
                    ref={audioRef}
                    src={data.voiceNote.url}
                    onEnded={() => {
                      setPlayingVoice(false);
                      diaryAudio.releaseFocus('wizard-voice', 340);
                    }}
                    onError={() => {
                      setPlayingVoice(false);
                      diaryAudio.releaseFocus('wizard-voice', 240);
                      setRecError('Audio preview unavailable — try recording or uploading again.');
                    }}
                    className="hidden"
                  />
                </div>
              ) : (
                <p className="font-mono text-[11px] text-ink-muted leading-relaxed">
                  no voice clip yet — the record player will play a gentle warm melody instead.
                </p>
              )}

              <p className="font-mono text-[10px] text-ink-muted/85 leading-relaxed">
                {creatorAccessToken && activeDiary
                  ? 'Uploaded audio is saved securely in cloud storage for published guest links.'
                  : 'Sign in and save your diary to store audio permanently for guest links.'}
              </p>
            </>
          )}
        </div>

        <div className="flex justify-center pt-1">
          <CassetteIllustration
            label={`for ${data.herName || 'you'}`}
            spinning={previewTrack !== null}
          />
        </div>
      </div>

      {/* Side B: Overall Background Song (Custom Upload + Built-in Melodies) */}
      <div className="lg:col-span-7 space-y-4">
        <div className="rounded-[20px] bg-[#f8f1e4] p-5 border border-[#3a2a24]/10 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-label text-ink-muted">side b / overall background song</p>
              <h3 className="font-display text-xl font-semibold text-ink mt-1">
                Overall song playing through the diary
              </h3>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer font-mono text-xs text-ink shrink-0 pt-0.5">
              <input
                type="checkbox"
                checked={soundtrack.enabled}
                onChange={(e) => {
                  const next = e.target.checked;
                  diaryAudio.playTick();
                  if (!next) {
                    diaryAudio.stopMusic();
                    setPreviewTrack(null);
                  }
                  patchSoundtrack({ enabled: next });
                }}
                className="accent-[#c4694a] w-4 h-4"
              />
              <span>{soundtrack.enabled ? 'On' : 'Off'}</span>
            </label>
          </div>

          {soundtrack.enabled && (
            <>
              {/* Source selector */}
              <div className="inline-flex p-1 rounded-xl bg-[#ede2cf] gap-1">
                <button
                  type="button"
                  onClick={() => {
                    diaryAudio.playTick();
                    diaryAudio.stopMusic();
                    setPreviewTrack(null);
                    patchSoundtrack({ source: 'builtin' });
                  }}
                  className={`px-3.5 py-1.5 rounded-lg font-mono text-xs cursor-pointer transition-all ${
                    soundtrack.source === 'builtin'
                      ? 'bg-[#fffcf6] text-ink shadow-sm font-medium'
                      : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  Built-in melodies
                </button>
                <button
                  type="button"
                  onClick={() => {
                    diaryAudio.playTick();
                    diaryAudio.stopMusic();
                    setPreviewTrack(null);
                    patchSoundtrack({ source: 'custom' });
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-mono text-xs cursor-pointer transition-all ${
                    soundtrack.source === 'custom'
                      ? 'bg-[#fffcf6] text-ink shadow-sm font-medium'
                      : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  <Music className="w-3.5 h-3.5 text-terracotta" />
                  <span>Custom track</span>
                </button>
              </div>

              {/* Volume & Loop controls */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center rounded-xl bg-[#fffcf6] p-3.5 border border-[#3a2a24]/10">
                <div className="sm:col-span-8 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-ink-muted flex items-center gap-1.5">
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>soundtrack volume</span>
                    </span>
                    <span className="font-mono text-[11px] text-ink tabular-nums">
                      {Math.round(soundtrack.volume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={soundtrack.volume}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      patchSoundtrack({ volume: next });
                      diaryAudio.setSoundtrackVolume(next);
                    }}
                    className="w-full accent-[#c4694a] cursor-pointer"
                  />
                </div>
                <label className="sm:col-span-4 inline-flex items-center justify-start sm:justify-end gap-2 cursor-pointer font-mono text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={soundtrack.loop}
                    onChange={(e) => patchSoundtrack({ loop: e.target.checked })}
                    className="accent-[#c4694a] w-4 h-4"
                  />
                  <Repeat className="w-3.5 h-3.5 text-ink-muted" />
                  <span>Loop</span>
                </label>
              </div>

              {/* Custom audio uploader */}
              {soundtrack.source === 'custom' ? (
                <div className="space-y-3">
                  {soundtrack.customUrl ? (
                    <div className="rounded-xl bg-[#fffcf6] p-3.5 border border-terracotta/35 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={toggleCustomBgPreview}
                          className="inline-flex items-center gap-2.5 text-sm text-ink cursor-pointer min-w-0"
                        >
                          <span className="w-8 h-8 rounded-full bg-[#efe4d0] flex items-center justify-center shrink-0">
                            {previewTrack === 'custom' ? (
                              <Pause className="w-4 h-4 text-terracotta" />
                            ) : (
                              <Play className="w-4 h-4 text-terracotta ml-0.5" />
                            )}
                          </span>
                          <span className="truncate max-w-[230px] font-hand text-xl">
                            {soundtrack.customName || 'Custom soundtrack'}
                          </span>
                        </button>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={bgUploading}
                            onClick={() => bgFileRef.current?.click()}
                            className="linen-btn text-xs py-1.5 px-3"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>{bgUploading ? 'Uploading…' : 'Replace'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRemoveCustomBg()}
                            aria-label="Remove custom soundtrack"
                            className="p-2 rounded-lg text-ink-muted hover:text-terracotta hover:bg-[#f2dfe2] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <p className="font-mono text-[10px] text-ink-muted leading-relaxed">
                        Smoothly fades out &amp; pauses whenever a voice note, birthday video, or cake song plays — then resumes from where it paused.
                      </p>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={bgUploading}
                      onClick={() => bgFileRef.current?.click()}
                      className="linen-btn w-full justify-center py-6 border-dashed"
                    >
                      <Upload className="w-4 h-4 text-terracotta" />
                      <span>{bgUploading ? 'Uploading soundtrack…' : 'Upload background music (MP3, WAV, M4A, OGG · max 12 MB)'}</span>
                    </button>
                  )}

                  <input
                    ref={bgFileRef}
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => void handleCustomBgUpload(e.target.files?.[0])}
                  />
                  {bgError && <p className="text-xs text-terracotta leading-relaxed">{bgError}</p>}
                  {bgNotice && <p className="font-mono text-[11px] text-ink-soft leading-relaxed">{bgNotice}</p>}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {MUSIC_TRACKS.map((track) => {
                    const active = data.music === track.id;
                    const listening = previewTrack === track.id;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => handleSelectBuiltinTrack(track.id)}
                        className={`w-full text-left rounded-[16px] p-4 flex items-center justify-between gap-4 transition-all cursor-pointer border ${
                          active
                            ? 'bg-[#fffcf6] border-terracotta shadow-sm'
                            : 'bg-[#fdfaf4]/85 border-[#3a2a24]/10 hover:bg-[#fffcf6]'
                        }`}
                      >
                        <div>
                          <div className="font-display font-medium text-ink">{track.title}</div>
                          <div className="font-mono text-[11px] text-ink-muted mt-0.5">
                            {track.subtitle} · {track.mood}
                          </div>
                        </div>
                        <span className="font-mono text-xs text-terracotta whitespace-nowrap shrink-0">
                          {listening ? 'pause preview' : active ? 'selected' : 'choose'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
      </div>

      {/* Side C: Dedicated Cake-Cutting Birthday Song */}
      <CakeCuttingSongCard
        label="side c / cake-cutting song"
        heading="Specific song for cake cutting"
        focusKey="wizard-sound-cake-song"
      />
    </div>
  );
};
