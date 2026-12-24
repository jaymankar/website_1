import type {
  BirthdaySongConfig,
  CountdownConfig,
  CreatorNotesConfig,
  DiaryChapterConfig,
  DiaryData,
  FinaleConfig,
  MascotConfig,
  MascotExpression,
  ShinchanMomentConfig,
  SoundtrackConfig,
} from '../types/diary';
import {
  DEFAULT_BIRTHDAY_SONG_CONFIG,
  DEFAULT_CHAPTERS,
  DEFAULT_COUNTDOWN_CONFIG,
  DEFAULT_CREATOR_NOTES,
  DEFAULT_FINALE_CONFIG,
  DEFAULT_MASCOT_CONFIG,
  DEFAULT_SHINCHAN_MOMENTS,
  DEFAULT_SOUNDTRACK_CONFIG,
  SAMPLE_DIARY_DATA,
} from '../data/sampleDiary';

const DIARY_STORAGE_KEY = 'pressed_diary_config_v1';
const MASCOT_STORAGE_KEY = 'pressed_diary_mascot_v1';
const SESSION_NAV_KEY = 'pressed_diary_nav_v1';

export interface SessionNavState {
  mode: 'wizard' | 'gift';
  scene: number;
  wizardStep: number;
}

export interface LoadDiaryResult {
  data: DiaryData;
  restored: boolean;
  warning?: string;
}

export interface SaveResult {
  ok: boolean;
  savedAt: number;
  warning?: string;
}

function sanitizeStickerUrl(val?: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return trimmed.length > 0 && !trimmed.startsWith('blob:') ? trimmed : undefined;
}

function sanitizeExpressions(
  raw?: Partial<Record<MascotExpression, string>>
): Partial<Record<MascotExpression, string>> {
  if (!raw || typeof raw !== 'object') return {};
  const cleaned: Partial<Record<MascotExpression, string>> = {};
  for (const [key, val] of Object.entries(raw)) {
    const safeUrl = sanitizeStickerUrl(val);
    if (safeUrl) {
      cleaned[key as MascotExpression] = safeUrl;
    }
  }
  return cleaned;
}

function mergeMascot(saved?: Partial<MascotConfig>): MascotConfig {
  if (!saved) return DEFAULT_MASCOT_CONFIG;
  const rawStickers = saved.chatStickers;
  return {
    ...DEFAULT_MASCOT_CONFIG,
    ...saved,
    expressions: {
      ...sanitizeExpressions(DEFAULT_MASCOT_CONFIG.expressions),
      ...sanitizeExpressions(saved.expressions),
    },
    chatStickers: rawStickers
      ? {
          header: sanitizeStickerUrl(rawStickers.header),
          avatar: sanitizeStickerUrl(rawStickers.avatar),
          incoming: sanitizeStickerUrl(rawStickers.incoming),
          outgoing: sanitizeStickerUrl(rawStickers.outgoing),
        }
      : {},
    messages: {
      ...DEFAULT_MASCOT_CONFIG.messages,
      ...(saved.messages ?? {}),
    },
  };
}

function mergeCountdown(saved?: Partial<CountdownConfig>): CountdownConfig {
  if (!saved || typeof saved !== 'object') {
    return { ...DEFAULT_COUNTDOWN_CONFIG, gallery: [] };
  }
  const theme =
    saved.theme === 'parchment' ||
    saved.theme === 'rose' ||
    saved.theme === 'linen' ||
    saved.theme === 'twilight' ||
    saved.theme === 'paper'
      ? saved.theme
      : DEFAULT_COUNTDOWN_CONFIG.theme;
  const manualOverride =
    saved.manualOverride === 'open' || saved.manualOverride === 'closed'
      ? saved.manualOverride
      : 'auto';

  return {
    ...DEFAULT_COUNTDOWN_CONFIG,
    ...saved,
    enabled: Boolean(saved.enabled),
    openDate:
      typeof saved.openDate === 'string' && saved.openDate
        ? saved.openDate
        : DEFAULT_COUNTDOWN_CONFIG.openDate,
    openTime:
      typeof saved.openTime === 'string' && saved.openTime
        ? saved.openTime
        : DEFAULT_COUNTDOWN_CONFIG.openTime,
    timezone:
      typeof saved.timezone === 'string' && saved.timezone.trim()
        ? saved.timezone.trim()
        : DEFAULT_COUNTDOWN_CONFIG.timezone,
    manualOverride,
    countdownChatEnabled:
      typeof saved.countdownChatEnabled === 'boolean'
        ? saved.countdownChatEnabled
        : DEFAULT_COUNTDOWN_CONFIG.countdownChatEnabled,
    heading:
      typeof saved.heading === 'string'
        ? saved.heading
        : DEFAULT_COUNTDOWN_CONFIG.heading,
    topQuote:
      typeof saved.topQuote === 'string'
        ? saved.topQuote
        : DEFAULT_COUNTDOWN_CONFIG.topQuote,
    bottomQuote:
      typeof saved.bottomQuote === 'string'
        ? saved.bottomQuote
        : DEFAULT_COUNTDOWN_CONFIG.bottomQuote,
    showTopQuote:
      typeof saved.showTopQuote === 'boolean'
        ? saved.showTopQuote
        : DEFAULT_COUNTDOWN_CONFIG.showTopQuote,
    showBottomQuote:
      typeof saved.showBottomQuote === 'boolean'
        ? saved.showBottomQuote
        : DEFAULT_COUNTDOWN_CONFIG.showBottomQuote,
    theme,
    backgroundPhotoUrl:
      typeof saved.backgroundPhotoUrl === 'string' &&
      saved.backgroundPhotoUrl.length > 0 &&
      !saved.backgroundPhotoUrl.startsWith('blob:')
        ? saved.backgroundPhotoUrl
        : null,
    showBackgroundPhoto:
      typeof saved.showBackgroundPhoto === 'boolean'
        ? saved.showBackgroundPhoto
        : DEFAULT_COUNTDOWN_CONFIG.showBackgroundPhoto,
    gallery: Array.isArray(saved.gallery)
      ? saved.gallery.filter(
          (p) => p && typeof p.url === 'string' && p.url.length > 0 && !p.url.startsWith('blob:')
        )
      : [],
    showGallery:
      typeof saved.showGallery === 'boolean'
        ? saved.showGallery
        : DEFAULT_COUNTDOWN_CONFIG.showGallery,
  };
}

function mergeFinale(saved?: Partial<FinaleConfig>): FinaleConfig {
  if (!saved || typeof saved !== 'object') {
    return { ...DEFAULT_FINALE_CONFIG };
  }
  const videoSource = saved.videoSource === 'youtube' ? 'youtube' : 'builtin';
  const cakeFlavor =
    saved.cakeFlavor === 'vanilla' ||
    saved.cakeFlavor === 'chocolate' ||
    saved.cakeFlavor === 'matcha' ||
    saved.cakeFlavor === 'strawberry'
      ? saved.cakeFlavor
      : DEFAULT_FINALE_CONFIG.cakeFlavor;
  const cakeTopping =
    saved.cakeTopping === 'flowers' ||
    saved.cakeTopping === 'sprinkles' ||
    saved.cakeTopping === 'berries' ||
    saved.cakeTopping === 'strawberries'
      ? saved.cakeTopping
      : DEFAULT_FINALE_CONFIG.cakeTopping;
  const candleCount =
    saved.candleCount === 3 || saved.candleCount === 7 || saved.candleCount === 5
      ? saved.candleCount
      : DEFAULT_FINALE_CONFIG.candleCount;
  const defaultVolume =
    typeof saved.defaultVolume === 'number' && Number.isFinite(saved.defaultVolume)
      ? Math.max(0, Math.min(1, saved.defaultVolume))
      : DEFAULT_FINALE_CONFIG.defaultVolume;

  return {
    ...DEFAULT_FINALE_CONFIG,
    ...saved,
    videoEnabled:
      typeof saved.videoEnabled === 'boolean'
        ? saved.videoEnabled
        : DEFAULT_FINALE_CONFIG.videoEnabled,
    videoSource,
    youtubeUrl: typeof saved.youtubeUrl === 'string' ? saved.youtubeUrl : '',
    videoTitle:
      typeof saved.videoTitle === 'string'
        ? saved.videoTitle
        : DEFAULT_FINALE_CONFIG.videoTitle,
    videoCaption:
      typeof saved.videoCaption === 'string'
        ? saved.videoCaption
        : DEFAULT_FINALE_CONFIG.videoCaption,
    micEnabled:
      typeof saved.micEnabled === 'boolean'
        ? saved.micEnabled
        : DEFAULT_FINALE_CONFIG.micEnabled,
    defaultVolume,
    cakeFlavor,
    cakeTopping,
    candleCount,
    cakeBannerText:
      typeof saved.cakeBannerText === 'string'
        ? saved.cakeBannerText
        : DEFAULT_FINALE_CONFIG.cakeBannerText,
    finaleHeading:
      typeof saved.finaleHeading === 'string'
        ? saved.finaleHeading
        : DEFAULT_FINALE_CONFIG.finaleHeading,
    finaleMessage:
      typeof saved.finaleMessage === 'string'
        ? saved.finaleMessage
        : DEFAULT_FINALE_CONFIG.finaleMessage,
    surprisePhotoUrl:
      typeof saved.surprisePhotoUrl === 'string' &&
      saved.surprisePhotoUrl.length > 0 &&
      !saved.surprisePhotoUrl.startsWith('blob:')
        ? saved.surprisePhotoUrl
        : null,
    surprisePhotoCaption:
      typeof saved.surprisePhotoCaption === 'string'
        ? saved.surprisePhotoCaption
        : DEFAULT_FINALE_CONFIG.surprisePhotoCaption,
    surpriseLetter:
      typeof saved.surpriseLetter === 'string'
        ? saved.surpriseLetter
        : DEFAULT_FINALE_CONFIG.surpriseLetter,
    birthdaySong: mergeBirthdaySong(saved.birthdaySong),
  };
}

function mergeBirthdaySong(saved?: Partial<BirthdaySongConfig> | null): BirthdaySongConfig {
  if (!saved || typeof saved !== 'object') {
    return { ...DEFAULT_BIRTHDAY_SONG_CONFIG };
  }
  const url =
    typeof saved.url === 'string' && saved.url.length > 0 && !saved.url.startsWith('blob:')
      ? saved.url
      : null;
  return {
    enabled: typeof saved.enabled === 'boolean' ? saved.enabled : Boolean(url),
    url,
    name: typeof saved.name === 'string' ? saved.name : '',
    volume:
      typeof saved.volume === 'number' && Number.isFinite(saved.volume)
        ? Math.max(0, Math.min(1, saved.volume))
        : DEFAULT_BIRTHDAY_SONG_CONFIG.volume,
  };
}

function mergeSoundtrack(
  saved?: Partial<SoundtrackConfig> | null,
  legacyMusic?: DiaryData['music']
): SoundtrackConfig {
  if (!saved || typeof saved !== 'object') {
    return {
      ...DEFAULT_SOUNDTRACK_CONFIG,
      enabled: legacyMusic !== 'none',
    };
  }
  const customUrl =
    typeof saved.customUrl === 'string' &&
    saved.customUrl.length > 0 &&
    !saved.customUrl.startsWith('blob:')
      ? saved.customUrl
      : null;
  return {
    enabled:
      typeof saved.enabled === 'boolean'
        ? saved.enabled
        : legacyMusic !== 'none',
    source: saved.source === 'custom' && customUrl ? 'custom' : 'builtin',
    customUrl,
    customName: typeof saved.customName === 'string' ? saved.customName : '',
    volume:
      typeof saved.volume === 'number' && Number.isFinite(saved.volume)
        ? Math.max(0, Math.min(1, saved.volume))
        : DEFAULT_SOUNDTRACK_CONFIG.volume,
    loop: typeof saved.loop === 'boolean' ? saved.loop : true,
  };
}

/**
 * Safely merges a persisted config with defaults so older saved configs
 * continue to work seamlessly without crashing on newly added fields.
 */
export function normalizeDiaryData(raw?: Partial<DiaryData> | null): DiaryData {
  if (!raw || typeof raw !== 'object') {
    return {
      ...SAMPLE_DIARY_DATA,
      mascot: mergeMascot(),
      countdown: mergeCountdown(),
      finale: mergeFinale(),
      soundtrack: mergeSoundtrack(),
    };
  }

  const pinLength = raw.pinLength === 6 ? 6 : 4;
  const cleanedPin = String(raw.pin ?? SAMPLE_DIARY_DATA.pin)
    .replace(/\D/g, '')
    .slice(0, pinLength);

  return {
    ...SAMPLE_DIARY_DATA,
    ...raw,
    herName: typeof raw.herName === 'string' ? raw.herName : SAMPLE_DIARY_DATA.herName,
    yourName: typeof raw.yourName === 'string' ? raw.yourName : SAMPLE_DIARY_DATA.yourName,
    herBirthday: typeof raw.herBirthday === 'string' ? raw.herBirthday : SAMPLE_DIARY_DATA.herBirthday,
    togetherDate: typeof raw.togetherDate === 'string' ? raw.togetherDate : SAMPLE_DIARY_DATA.togetherDate,
    pinLength,
    pin: cleanedPin,
    hint1: typeof raw.hint1 === 'string' ? raw.hint1 : SAMPLE_DIARY_DATA.hint1,
    hint2: typeof raw.hint2 === 'string' ? raw.hint2 : SAMPLE_DIARY_DATA.hint2,
    photos: Array.isArray(raw.photos) ? raw.photos.filter((p) => p && typeof p.url === 'string' && p.url.length > 0) : SAMPLE_DIARY_DATA.photos,
    posters: Array.isArray(raw.posters) ? raw.posters.filter((p) => p && typeof p.url === 'string' && p.url.length > 0) : SAMPLE_DIARY_DATA.posters,
    notes: Array.isArray(raw.notes) ? raw.notes.map((n) => (typeof n === 'string' ? n : '')) : SAMPLE_DIARY_DATA.notes,
    promises: Array.isArray(raw.promises) ? raw.promises.filter((p) => p && typeof p.id === 'string') : SAMPLE_DIARY_DATA.promises,
    quiz: Array.isArray(raw.quiz)
      ? raw.quiz.filter((q) => q && typeof q.id === 'string' && Array.isArray(q.options) && q.options.length === 4)
      : SAMPLE_DIARY_DATA.quiz,
    quizEnabled: typeof raw.quizEnabled === 'boolean' ? raw.quizEnabled : true,
    letter: typeof raw.letter === 'string' ? raw.letter : SAMPLE_DIARY_DATA.letter,
    ps: typeof raw.ps === 'string' ? raw.ps : SAMPLE_DIARY_DATA.ps,
    voiceNote:
      raw.voiceNote && typeof raw.voiceNote === 'object'
        ? {
            enabled:
              typeof raw.voiceNote.enabled === 'boolean'
                ? raw.voiceNote.enabled
                : true,
            // Blob object URLs expire across browser reloads; never keep dead blob URLs
            url:
              typeof raw.voiceNote.url === 'string' && !raw.voiceNote.url.startsWith('blob:')
                ? raw.voiceNote.url
                : null,
            name: typeof raw.voiceNote.name === 'string' ? raw.voiceNote.name : '',
            durationSec: typeof raw.voiceNote.durationSec === 'number' ? raw.voiceNote.durationSec : 0,
          }
        : { ...SAMPLE_DIARY_DATA.voiceNote, enabled: true },
    music: raw.music ?? SAMPLE_DIARY_DATA.music,
    soundtrack: mergeSoundtrack(raw.soundtrack, raw.music),
    mascot: mergeMascot(raw.mascot),
    countdown: mergeCountdown(raw.countdown),
    finale: mergeFinale(raw.finale),
    chapters: mergeChapters(raw.chapters),
    creatorNotes: mergeCreatorNotes(raw.creatorNotes),
    shinchanMoments: mergeShinchanMoments(raw.shinchanMoments),
  };
}

function mergeChapters(saved?: DiaryChapterConfig[]): DiaryChapterConfig[] {
  if (!Array.isArray(saved) || saved.length === 0) {
    return DEFAULT_CHAPTERS.map((c) => ({ ...c }));
  }
  return DEFAULT_CHAPTERS.map((def) => {
    const match = saved.find((s) => s && s.key === def.key);
    if (!match) return { ...def };
    return {
      key: def.key,
      number: typeof match.number === 'string' && match.number.trim() ? match.number : def.number,
      title: typeof match.title === 'string' ? match.title : def.title,
      intro: typeof match.intro === 'string' ? match.intro : def.intro,
    };
  });
}

function mergeCreatorNotes(saved?: Partial<CreatorNotesConfig>): CreatorNotesConfig {
  if (!saved || typeof saved !== 'object') {
    return {
      ...DEFAULT_CREATOR_NOTES,
      chapterNotes: {},
    };
  }
  return {
    internalSummary: typeof saved.internalSummary === 'string' ? saved.internalSummary : '',
    privateNotes: typeof saved.privateNotes === 'string' ? saved.privateNotes : '',
    chapterNotes:
      saved.chapterNotes && typeof saved.chapterNotes === 'object'
        ? { ...saved.chapterNotes }
        : {},
  };
}

function mergeShinchanMoments(saved?: ShinchanMomentConfig[]): ShinchanMomentConfig[] {
  if (!Array.isArray(saved) || saved.length === 0) {
    return DEFAULT_SHINCHAN_MOMENTS.map((m) => ({
      ...m,
      lines: [...m.lines],
      yesNo: { ...m.yesNo },
    }));
  }
  return DEFAULT_SHINCHAN_MOMENTS.map((def) => {
    const match = saved.find((s) => s && s.id === def.id);
    if (!match) {
      return { ...def, lines: [...def.lines], yesNo: { ...def.yesNo } };
    }
    const animation =
      match.animation === 'bounce' ||
      match.animation === 'hop' ||
      match.animation === 'pop' ||
      match.animation === 'slide'
        ? match.animation
        : def.animation;
    return {
      ...def,
      ...match,
      id: def.id,
      enabled: typeof match.enabled === 'boolean' ? match.enabled : def.enabled,
      lines:
        Array.isArray(match.lines) && match.lines.length > 0
          ? match.lines.filter((l) => typeof l === 'string')
          : [...def.lines],
      typingSpeedMs:
        typeof match.typingSpeedMs === 'number' && Number.isFinite(match.typingSpeedMs)
          ? Math.max(12, Math.min(80, Math.round(match.typingSpeedMs)))
          : def.typingSpeedMs,
      animation,
      continueLabel:
        typeof match.continueLabel === 'string' && match.continueLabel.trim()
          ? match.continueLabel
          : def.continueLabel,
      autoContinue:
        typeof match.autoContinue === 'boolean' ? match.autoContinue : def.autoContinue,
      autoContinueDelayMs:
        typeof match.autoContinueDelayMs === 'number' && Number.isFinite(match.autoContinueDelayMs)
          ? Math.max(500, Math.min(5000, Math.round(match.autoContinueDelayMs)))
          : def.autoContinueDelayMs,
      yesNo: {
        ...def.yesNo,
        ...(match.yesNo && typeof match.yesNo === 'object' ? match.yesNo : {}),
        enabled:
          typeof match.yesNo?.enabled === 'boolean' ? match.yesNo.enabled : def.yesNo.enabled,
        dodgeNoButton:
          typeof match.yesNo?.dodgeNoButton === 'boolean'
            ? match.yesNo.dodgeNoButton
            : def.yesNo.dodgeNoButton,
      },
    };
  });
}

function stripDeadBlobUrls(data: DiaryData): DiaryData {
  const rawStickers = data.mascot?.chatStickers;
  return {
    ...data,
    photos: data.photos.filter((p) => !p.url.startsWith('blob:')),
    posters: data.posters.filter((p) => !p.url.startsWith('blob:')),
    voiceNote: data.voiceNote.url?.startsWith('blob:')
      ? { ...data.voiceNote, url: null, name: '', durationSec: 0 }
      : data.voiceNote,
    soundtrack:
      data.soundtrack && data.soundtrack.customUrl?.startsWith('blob:')
        ? { ...data.soundtrack, customUrl: null, customName: '', source: 'builtin' }
        : data.soundtrack,
    mascot: data.mascot
      ? {
          ...data.mascot,
          expressions: sanitizeExpressions(data.mascot.expressions),
          chatStickers: rawStickers
            ? {
                header: sanitizeStickerUrl(rawStickers.header),
                avatar: sanitizeStickerUrl(rawStickers.avatar),
                incoming: sanitizeStickerUrl(rawStickers.incoming),
                outgoing: sanitizeStickerUrl(rawStickers.outgoing),
              }
            : {},
        }
      : DEFAULT_MASCOT_CONFIG,
    countdown: {
      ...data.countdown,
      backgroundPhotoUrl: data.countdown.backgroundPhotoUrl?.startsWith('blob:')
        ? null
        : data.countdown.backgroundPhotoUrl,
      gallery: data.countdown.gallery.filter((p) => !p.url.startsWith('blob:')),
    },
    finale: {
      ...data.finale,
      surprisePhotoUrl: data.finale.surprisePhotoUrl?.startsWith('blob:')
        ? null
        : data.finale.surprisePhotoUrl,
      birthdaySong:
        data.finale.birthdaySong && data.finale.birthdaySong.url?.startsWith('blob:')
          ? { ...data.finale.birthdaySong, url: null, name: '' }
          : data.finale.birthdaySong,
    },
  };
}

export function loadDiaryData(): LoadDiaryResult {
  if (typeof window === 'undefined') {
    return { data: normalizeDiaryData(), restored: false };
  }
  try {
    const rawDiary = window.localStorage.getItem(DIARY_STORAGE_KEY);
    const rawMascot = window.localStorage.getItem(MASCOT_STORAGE_KEY);
    const parsedMascot = rawMascot ? (JSON.parse(rawMascot) as Partial<MascotConfig>) : undefined;

    if (!rawDiary) {
      return {
        data: normalizeDiaryData(parsedMascot ? { mascot: mergeMascot(parsedMascot) } : null),
        restored: Boolean(parsedMascot),
      };
    }

    const parsedDiary = JSON.parse(rawDiary) as Partial<DiaryData>;
    return {
      data: normalizeDiaryData({
        ...parsedDiary,
        mascot: mergeMascot(parsedDiary.mascot ?? parsedMascot),
      }),
      restored: true,
    };
  } catch {
    return {
      data: normalizeDiaryData(),
      restored: false,
      warning: 'Could not read saved diary draft; loaded default template.',
    };
  }
}

export function saveDiaryData(data: DiaryData): SaveResult {
  if (typeof window === 'undefined') {
    return { ok: true, savedAt: Date.now() };
  }
  const persistable = stripDeadBlobUrls(data);

  try {
    window.localStorage.setItem(DIARY_STORAGE_KEY, JSON.stringify(persistable));
    window.localStorage.setItem(MASCOT_STORAGE_KEY, JSON.stringify(persistable.mascot));
    return { ok: true, savedAt: Date.now() };
  } catch {
    // Graceful retry without heavy inline images when browser storage quota is exceeded
    try {
      const compact: DiaryData = {
        ...persistable,
        photos: persistable.photos.filter((p) => !p.url.startsWith('data:image/jpeg')),
        posters: persistable.posters.filter((p) => !p.url.startsWith('data:image/jpeg')),
      };
      window.localStorage.setItem(DIARY_STORAGE_KEY, JSON.stringify(compact));
      try {
        window.localStorage.setItem(MASCOT_STORAGE_KEY, JSON.stringify(compact.mascot));
      } catch {
        window.localStorage.removeItem(MASCOT_STORAGE_KEY);
      }
      return {
        ok: true,
        savedAt: Date.now(),
        warning: 'Storage nearly full: text & settings saved, large uploaded photos stay for this session only.',
      };
    } catch {
      return {
        ok: false,
        savedAt: Date.now(),
        warning: 'Browser storage full. Changes stay active in this session.',
      };
    }
  }
}

export function clearSavedDiaryData(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DIARY_STORAGE_KEY);
    window.localStorage.removeItem(MASCOT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function loadSessionNav(): SessionNavState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_NAV_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SessionNavState>;
    const mode = parsed.mode === 'gift' ? 'gift' : 'wizard';
    const scene =
      typeof parsed.scene === 'number' && parsed.scene >= 0 && parsed.scene <= 10
        ? Math.floor(parsed.scene)
        : 0;
    const wizardStep =
      typeof parsed.wizardStep === 'number' && parsed.wizardStep >= 0 && parsed.wizardStep <= 9
        ? Math.floor(parsed.wizardStep)
        : 0;
    return { mode, scene, wizardStep };
  } catch {
    return null;
  }
}

export function saveSessionNav(nav: SessionNavState): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SESSION_NAV_KEY, JSON.stringify(nav));
  } catch {
    // ignore
  }
}
