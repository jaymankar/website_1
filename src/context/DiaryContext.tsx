import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_COUNTDOWN_CONFIG, DEFAULT_FINALE_CONFIG, DEFAULT_MASCOT_CONFIG, SAMPLE_DIARY_DATA, SAMPLE_PHOTOS, SAMPLE_POSTERS } from '../data/sampleDiary';
import {
  clearSavedDiaryData,
  loadDiaryData,
  loadSessionNav,
  normalizeDiaryData,
  saveDiaryData,
  saveSessionNav,
} from '../services/diaryStorage';
import type { AppMode, DiaryData, MusicTrackId, SceneId } from '../types/diary';
import { diaryAudio } from '../utils/audio';

interface DiaryContextValue {
  data: DiaryData;
  updateData: <K extends keyof DiaryData>(key: K, value: DiaryData[K]) => void;
  patchData: (partial: Partial<DiaryData>) => void;
  applyStepSample: (stepIndex: number) => void;
  resetAllData: () => void;
  saveStatus: 'saved' | 'saving' | 'warning';
  saveWarning: string;
  mode: AppMode;
  setMode: (mode: AppMode) => void;
  scene: SceneId;
  setScene: (scene: SceneId) => void;
  wizardStep: number;
  setWizardStep: (step: number) => void;
  openGiftPreview: () => void;
  backToEdit: () => void;
  muted: boolean;
  toggleMute: () => void;
  volume: number;
  setVolume: (vol: number) => void;
  musicStarted: boolean;
  startDiaryMusic: (trackOverride?: MusicTrackId) => void;
  pauseDiaryMusic: () => void;
  resumeDiaryMusic: () => void;
  stopDiaryMusic: () => void;
  prefersReducedMotion: boolean;
}

const DiaryContext = createContext<DiaryContextValue | null>(null);

interface PreviewOverride {
  data: DiaryData;
  scene: SceneId;
  onSceneChange: (scene: SceneId) => void;
}

export const DiaryProvider: React.FC<{
  children: React.ReactNode;
  previewOverride?: PreviewOverride;
}> = ({ children, previewOverride }) => {
  const isPreview = Boolean(previewOverride);
  const initialLoad = useMemo(() => (isPreview ? { data: previewOverride!.data, restored: false, warning: undefined } : loadDiaryData()), []); // eslint-disable-line react-hooks/exhaustive-deps
  const initialNav = useMemo(() => (isPreview ? null : loadSessionNav()), []); // eslint-disable-line react-hooks/exhaustive-deps

  const [internalData, setData] = useState<DiaryData>(initialLoad.data);
  const [mode, setMode] = useState<AppMode>(isPreview ? 'gift' : (initialNav?.mode ?? 'wizard'));
  const [internalScene, setInternalScene] = useState<SceneId>(
    (previewOverride?.scene ?? initialNav?.scene ?? 0) as SceneId
  );
  const [wizardStep, setWizardStep] = useState<number>(initialNav?.wizardStep ?? 0);

  const data = previewOverride?.data ?? internalData;
  const scene = previewOverride?.scene ?? internalScene;
  const setScene = useCallback(
    (next: SceneId) => {
      if (previewOverride) {
        previewOverride.onSceneChange(next);
      } else {
        setInternalScene(next);
      }
    },
    [previewOverride]
  );
  const [muted, setMuted] = useState<boolean>(false);
  const [volume, setVolumeState] = useState<number>(initialLoad.data.finale?.defaultVolume ?? 0.85);
  const [musicStarted, setMusicStarted] = useState<boolean>(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'warning'>(
    initialLoad.warning ? 'warning' : 'saved'
  );
  const [saveWarning, setSaveWarning] = useState<string>(initialLoad.warning ?? '');

  const saveTimerRef = useRef<number | null>(null);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    diaryAudio.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    const sc = data.soundtrack;
    if (sc && typeof sc.volume === 'number') {
      diaryAudio.setSoundtrackVolume(sc.volume);
    }
  }, [data.soundtrack?.volume]); // eslint-disable-line react-hooks/exhaustive-deps

  // Use focus lock cleanly when tab is hidden so playback resumes from the exact position
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        diaryAudio.acquireFocus('tab-hidden', 180);
      } else {
        diaryAudio.releaseFocus('tab-hidden', 520);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      diaryAudio.releaseFocus('tab-hidden', 120);
    };
  }, []);

  // Debounced persistence of full diary configuration (skipped in isolated preview)
  useEffect(() => {
    if (isPreview) return;
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    setSaveStatus('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      const res = saveDiaryData(internalData);
      if (res.warning) {
        setSaveStatus('warning');
        setSaveWarning(res.warning);
      } else if (res.ok) {
        setSaveStatus('saved');
        setSaveWarning('');
      } else {
        setSaveStatus('warning');
        setSaveWarning('Could not save locally. Keep this tab open.');
      }
    }, 320);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [internalData, isPreview]);

  // Keep current guest/creator navigation alive across refreshes (skipped in isolated preview)
  useEffect(() => {
    if (isPreview) return;
    saveSessionNav({ mode, scene, wizardStep });
  }, [isPreview, mode, scene, wizardStep]);

  const updateData = useCallback(<K extends keyof DiaryData>(key: K, value: DiaryData[K]) => {
    setData((prev) => ({ ...prev, [key]: value }));
  }, []);

  const patchData = useCallback((partial: Partial<DiaryData>) => {
    setData((prev) => ({ ...prev, ...partial }));
  }, []);

  const applyStepSample = useCallback((stepIndex: number) => {
    diaryAudio.playPop();
    setData((prev) => {
      switch (stepIndex) {
        case 0:
          return {
            ...prev,
            herName: SAMPLE_DIARY_DATA.herName,
            yourName: SAMPLE_DIARY_DATA.yourName,
            herBirthday: SAMPLE_DIARY_DATA.herBirthday,
            togetherDate: SAMPLE_DIARY_DATA.togetherDate,
          };
        case 1:
          return {
            ...prev,
            pinLength: SAMPLE_DIARY_DATA.pinLength,
            pin: SAMPLE_DIARY_DATA.pin,
            hint1: SAMPLE_DIARY_DATA.hint1,
            hint2: SAMPLE_DIARY_DATA.hint2,
          };
        case 2:
          return { ...prev, photos: SAMPLE_PHOTOS.map((p) => ({ ...p })) };
        case 3:
          return { ...prev, posters: SAMPLE_POSTERS.map((p) => ({ ...p })) };
        case 4:
          return {
            ...prev,
            notes: [...SAMPLE_DIARY_DATA.notes],
            promises: SAMPLE_DIARY_DATA.promises.map((p) => ({ ...p })),
            quiz: SAMPLE_DIARY_DATA.quiz.map((q) => ({
              ...q,
              options: [...q.options] as [string, string, string, string],
            })),
            letter: SAMPLE_DIARY_DATA.letter,
            ps: SAMPLE_DIARY_DATA.ps,
          };
        case 5:
          return {
            ...prev,
            music: SAMPLE_DIARY_DATA.music,
          };
        case 6:
          return {
            ...prev,
            mascot: {
              ...DEFAULT_MASCOT_CONFIG,
              expressions: {},
              messages: { ...DEFAULT_MASCOT_CONFIG.messages },
            },
          };
        case 7:
          return {
            ...prev,
            countdown: {
              ...DEFAULT_COUNTDOWN_CONFIG,
              gallery: [],
            },
          };
        case 8:
          return {
            ...prev,
            finale: { ...DEFAULT_FINALE_CONFIG },
          };
        default:
          return prev;
      }
    });
  }, []);

  const resetAllData = useCallback(() => {
    diaryAudio.playPaperRustle();
    clearSavedDiaryData();
    setData(normalizeDiaryData(null));
    setSaveStatus('saved');
    setSaveWarning('');
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      diaryAudio.setMuted(next);
      return next;
    });
  }, []);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 0.85));
    setVolumeState(clamped);
    diaryAudio.setVolume(clamped);
    if (clamped > 0 && muted) {
      setMuted(false);
      diaryAudio.setMuted(false);
    }
  }, [muted]);

  const startDiaryMusic = useCallback(
    (trackOverride?: MusicTrackId) => {
      const sc = data.soundtrack;
      // If creator explicitly disabled soundtrack and no override track requested, stay silent
      if (!trackOverride && sc && sc.enabled === false) {
        diaryAudio.stopMusic();
        setMusicStarted(false);
        return;
      }

      if (!trackOverride && sc && sc.source === 'custom' && sc.customUrl) {
        diaryAudio.startSoundtrack({
          track: data.music,
          customUrl: sc.customUrl,
          volume: sc.volume ?? 0.65,
          loop: sc.loop !== false,
          fadeMs: 650,
        });
        setMusicStarted(true);
        return;
      }

      const track = trackOverride ?? data.music;
      if (track === 'none') {
        diaryAudio.stopMusic();
        setMusicStarted(false);
        return;
      }
      diaryAudio.startSoundtrack({
        track,
        customUrl: null,
        volume: sc?.volume ?? 0.65,
        loop: sc?.loop !== false,
        fadeMs: 420,
      });
      setMusicStarted(true);
    },
    [data.music, data.soundtrack]
  );

  const pauseDiaryMusic = useCallback(() => {
    diaryAudio.pauseMusic(320);
  }, []);

  const resumeDiaryMusic = useCallback(() => {
    diaryAudio.resumeMusicIfAllowed(650);
  }, []);

  const stopDiaryMusic = useCallback(() => {
    diaryAudio.stopBirthdaySong(false);
    diaryAudio.stopMusic();
    setMusicStarted(false);
  }, []);

  const openGiftPreview = useCallback(() => {
    diaryAudio.playPaperRustle();
    stopDiaryMusic();
    // Flush save synchronously before entering guest view so preview matches saved state 1:1
    const res = saveDiaryData(data);
    if (res.warning) {
      setSaveStatus('warning');
      setSaveWarning(res.warning);
    } else if (res.ok) {
      setSaveStatus('saved');
      setSaveWarning('');
    }
    setScene(0);
    setMode('gift');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [data, setScene, stopDiaryMusic]);

  const backToEdit = useCallback(() => {
    diaryAudio.playPaperRustle();
    stopDiaryMusic();
    setMode('wizard');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [stopDiaryMusic]);

  const value = useMemo<DiaryContextValue>(
    () => ({
      data,
      updateData,
      patchData,
      applyStepSample,
      resetAllData,
      saveStatus,
      saveWarning,
      mode,
      setMode,
      scene,
      setScene,
      wizardStep,
      setWizardStep,
      openGiftPreview,
      backToEdit,
      muted,
      toggleMute,
      volume,
      setVolume,
      musicStarted,
      startDiaryMusic,
      pauseDiaryMusic,
      resumeDiaryMusic,
      stopDiaryMusic,
      prefersReducedMotion,
    }),
    [
      data,
      updateData,
      patchData,
      applyStepSample,
      resetAllData,
      saveStatus,
      saveWarning,
      mode,
      scene,
      wizardStep,
      openGiftPreview,
      backToEdit,
      muted,
      toggleMute,
      volume,
      setVolume,
      musicStarted,
      startDiaryMusic,
      pauseDiaryMusic,
      resumeDiaryMusic,
      stopDiaryMusic,
      prefersReducedMotion,
    ]
  );

  return <DiaryContext.Provider value={value}>{children}</DiaryContext.Provider>;
};

export function useDiary(): DiaryContextValue {
  const ctx = useContext(DiaryContext);
  if (!ctx) throw new Error('useDiary must be used inside DiaryProvider');
  return ctx;
}
