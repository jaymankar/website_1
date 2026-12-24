import heroCoupleImg from '../assets/images/hero_couple_1797835093339.jpg';
import driedFlowerCornerImg from '../assets/images/dried_flower_corner_1797835092127.jpg';
import waxEnvelopeImg from '../assets/images/wax_envelope_1797835093652.jpg';
import polaroidChaiImg from '../assets/images/polaroid_chai_1797835092769.jpg';
import polaroidRooftopImg from '../assets/images/polaroid_rooftop_1797835093941.jpg';

export type MusicTrackId = 'none' | 'musicbox' | 'rainpiano' | 'kalimba' | 'acoustic';

export type AppMode = 'wizard' | 'gift';

export type SceneId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export type PinLength = 4 | 6;

export interface PhotoItem {
  id: string;
  url: string;
  caption: string;
}

export interface PosterItem {
  id: string;
  url: string;
  caption: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  rightLine: string;
  wrongLine: string;
}

export interface PromiseItem {
  id: string;
  text: string;
}

export interface VoiceNoteData {
  enabled?: boolean;
  url: string | null;
  name: string;
  durationSec: number;
}

export interface SoundtrackConfig {
  enabled: boolean;
  source: 'builtin' | 'custom';
  customUrl: string | null;
  customName: string;
  volume: number;
  loop: boolean;
}

export interface BirthdaySongConfig {
  enabled: boolean;
  url: string | null;
  name: string;
  volume: number;
}

export type MascotExpression =
  | 'idle'
  | 'happy'
  | 'thinking'
  | 'confused'
  | 'surprised'
  | 'sleeping'
  | 'crying'
  | 'celebrating';

export type MascotSize = 'small' | 'medium' | 'large';

export type MascotPosition = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';

export type MascotEventKey =
  | 'countdown'
  | 'countdownDone'
  | 'envelopeOpen'
  | 'wrongPin'
  | 'correctPin'
  | 'memorySection'
  | 'quizStart'
  | 'quizCorrect'
  | 'quizWrong'
  | 'gameComplete'
  | 'musicPlay'
  | 'personalLetter'
  | 'cakeCutting';

export interface MascotConfig {
  enabled: boolean;
  name: string;
  size: MascotSize;
  position: MascotPosition;
  showBubbles: boolean;
  allowSilence: boolean;
  /** Separate transparent PNG URL (data URL or object URL) per expression */
  expressions: Partial<Record<MascotExpression, string>>;
  /** Optional transparent PNG stickers for the cute chat popup (header peek, avatar, incoming/outgoing bubble peek) */
  chatStickers?: {
    header?: string;
    avatar?: string;
    incoming?: string;
    outgoing?: string;
  };
  /** Custom speech bubble message per event (supports Hindi, English & Roman Hindi) */
  messages: Record<MascotEventKey, string>;
  /** General idle/tap thoughts separated by newlines */
  idleMessages: string;
}

export type CountdownTheme = 'paper' | 'parchment' | 'rose' | 'linen' | 'twilight';

export type CountdownManualOverride = 'auto' | 'open' | 'closed';

export interface CountdownConfig {
  enabled: boolean;
  /** YYYY-MM-DD in selected timezone */
  openDate: string;
  /** HH:mm (24h) in selected timezone */
  openTime: string;
  /** IANA timezone string, defaults to Asia/Kolkata */
  timezone: string;
  /** Creator manual override independent from publishing */
  manualOverride: CountdownManualOverride;
  /** Independent toggle for chat on the countdown screen */
  countdownChatEnabled: boolean;
  heading: string;
  topQuote: string;
  bottomQuote: string;
  showTopQuote: boolean;
  showBottomQuote: boolean;
  theme: CountdownTheme;
  backgroundPhotoUrl: string | null;
  showBackgroundPhoto: boolean;
  gallery: PhotoItem[];
  showGallery: boolean;
}

export type FinaleVideoSource = 'builtin' | 'youtube';

export type CakeFlavor = 'strawberry' | 'vanilla' | 'chocolate' | 'matcha';

export type CakeTopping = 'strawberries' | 'flowers' | 'sprinkles' | 'berries';

export interface FinaleConfig {
  videoEnabled: boolean;
  videoSource: FinaleVideoSource;
  youtubeUrl: string;
  videoTitle: string;
  videoCaption: string;
  micEnabled: boolean;
  defaultVolume: number;
  cakeFlavor: CakeFlavor;
  cakeTopping: CakeTopping;
  candleCount: 3 | 5 | 7;
  cakeBannerText: string;
  finaleHeading: string;
  finaleMessage: string;
  surprisePhotoUrl: string | null;
  surprisePhotoCaption: string;
  surpriseLetter: string;
  birthdaySong?: BirthdaySongConfig;
}

export const BUILTIN_BIRTHDAY_VIDEO_URL =
  '/assets/aistudio/vidssave.com_Shinchan_Wishing_your_Happy_Birthday____Birthday_Song_ft._Shinchan___Happy_birthday_to_you_Song_720P_08f1e84d.mp4';

export const BUILTIN_BIRTHDAY_VIDEO_POSTER_URL =
  '/assets/aistudio/birthday_video_poster.jpg';

export type DiaryChapterKey =
  | 'opening'
  | 'memories'
  | 'games'
  | 'promises'
  | 'letter'
  | 'celebration';

export interface DiaryChapterConfig {
  key: DiaryChapterKey;
  number: string;
  title: string;
  intro: string;
}

/**
 * Creator-only internal notes. Strictly stripped from published guest payloads
 * and lock-only snapshots — never shown in Guest mode.
 */
export interface CreatorNotesConfig {
  internalSummary: string;
  privateNotes: string;
  chapterNotes: Record<string, string>;
}

export type ShinchanMomentId =
  | 'welcomePermission'
  | 'beforeGames'
  | 'beforePromises'
  | 'beforeLetter'
  | 'beforeFinale';

export type ShinchanMomentAnimation = 'bounce' | 'hop' | 'pop' | 'slide';

export interface ShinchanYesNoConfig {
  enabled: boolean;
  question: string;
  yesLabel: string;
  noLabel: string;
  yesResponse: string;
  noResponse: string;
  dodgeNoButton: boolean;
}

export interface ShinchanMomentConfig {
  id: ShinchanMomentId;
  enabled: boolean;
  label: string;
  placement: string;
  pose: MascotExpression;
  lines: string[];
  typingSpeedMs: number;
  animation: ShinchanMomentAnimation;
  continueLabel: string;
  autoContinue: boolean;
  autoContinueDelayMs: number;
  yesNo: ShinchanYesNoConfig;
}

export interface DiaryData {
  herName: string;
  yourName: string;
  herBirthday: string;
  togetherDate: string;
  pinLength: PinLength;
  pin: string;
  hint1: string;
  hint2: string;
  photos: PhotoItem[];
  posters: PosterItem[];
  notes: string[];
  promises: PromiseItem[];
  quiz: QuizQuestion[];
  quizEnabled?: boolean;
  letter: string;
  ps: string;
  voiceNote: VoiceNoteData;
  music: MusicTrackId;
  soundtrack?: SoundtrackConfig;
  mascot: MascotConfig;
  countdown: CountdownConfig;
  finale: FinaleConfig;
  chapters?: DiaryChapterConfig[];
  creatorNotes?: CreatorNotesConfig;
  shinchanMoments?: ShinchanMomentConfig[];
}

export const GENERATED_ASSETS = {
  heroCouple: heroCoupleImg,
  driedFlowerCorner: driedFlowerCornerImg,
  waxEnvelope: waxEnvelopeImg,
  polaroidChai: polaroidChaiImg,
  polaroidRooftop: polaroidRooftopImg,
} as const;

export const MUSIC_TRACKS: {
  id: MusicTrackId;
  title: string;
  subtitle: string;
  mood: string;
}[] = [
  {
    id: 'musicbox',
    title: 'Paper Music Box',
    subtitle: 'warm celesta lullaby',
    mood: 'soft & nostalgic',
  },
  {
    id: 'rainpiano',
    title: 'Windowpane Rain',
    subtitle: 'slow felt piano chords',
    mood: 'quiet monsoon',
  },
  {
    id: 'kalimba',
    title: 'Balcony Kalimba',
    subtitle: 'gentle wooden plucks',
    mood: 'golden afternoon',
  },
  {
    id: 'acoustic',
    title: 'Stringlight Hum',
    subtitle: 'fingerpicked warmth',
    mood: 'late rooftop',
  },
  {
    id: 'none',
    title: 'Just Paper Sounds',
    subtitle: 'no background music',
    mood: 'silent reading',
  },
];

export const MASCOT_EXPRESSIONS: {
  id: MascotExpression;
  label: string;
  hint: string;
}[] = [
  { id: 'idle', label: 'Idle / Normal', hint: 'Default calm companion' },
  { id: 'happy', label: 'Happy / Laughing', hint: 'Correct PIN, right quiz, music' },
  { id: 'thinking', label: 'Thinking', hint: 'Quiz questions & pondering' },
  { id: 'confused', label: 'Confused', hint: 'Wrong PIN or wrong answer' },
  { id: 'surprised', label: 'Surprised', hint: 'Wake up & opening envelope' },
  { id: 'sleeping', label: 'Sleeping', hint: 'Waiting during countdown' },
  { id: 'crying', label: 'Crying / Emotional', hint: 'Touching personal letter' },
  { id: 'celebrating', label: 'Celebrating', hint: 'Games won & cake cutting' },
];

export const MASCOT_EVENTS: {
  key: MascotEventKey;
  label: string;
  defaultExpression: MascotExpression;
  placeholder: string;
}[] = [
  { key: 'countdown', label: 'Countdown waiting', defaultExpression: 'sleeping', placeholder: 'Zzz… birthday aane wala hai!' },
  { key: 'countdownDone', label: 'Countdown completed', defaultExpression: 'surprised', placeholder: 'Arre uth gaya!! Happy Birthday!' },
  { key: 'envelopeOpen', label: 'Envelope / cover opens', defaultExpression: 'surprised', placeholder: 'Ooh! Kya nikla iske andar?!' },
  { key: 'wrongPin', label: 'Incorrect PIN', defaultExpression: 'confused', placeholder: 'Huh? Ek digit idhar-udhar ho gaya!' },
  { key: 'correctPin', label: 'Correct PIN', defaultExpression: 'happy', placeholder: 'Yayy! Clasp khul gaya!' },
  { key: 'memorySection', label: 'Memory section', defaultExpression: 'idle', placeholder: 'Yeh wali yaad sabse pyaari hai.' },
  { key: 'quizStart', label: 'Quiz question', defaultExpression: 'thinking', placeholder: 'Hmm… socho socho!' },
  { key: 'quizCorrect', label: 'Quiz right answer', defaultExpression: 'happy', placeholder: 'BINGO!! Smarty pants!' },
  { key: 'quizWrong', label: 'Quiz wrong answer', defaultExpression: 'confused', placeholder: 'Hehe koi na — ek extra hug pending!' },
  { key: 'gameComplete', label: 'Game / room completed', defaultExpression: 'celebrating', placeholder: 'Waah!! Poora jeet liya!' },
  { key: 'musicPlay', label: 'Record player spinning', defaultExpression: 'happy', placeholder: 'Headphones on! Bas suno.' },
  { key: 'personalLetter', label: 'Personal letter', defaultExpression: 'crying', placeholder: 'Thoda emotional ho gaya main…' },
  { key: 'cakeCutting', label: 'Cake cutting / finale', defaultExpression: 'celebrating', placeholder: 'HAPPY BIRTHDAY!! Cake kaato!' },
];

export const WIZARD_STEPS = [
  { index: 0, label: 'names', title: 'Who this diary belongs to' },
  { index: 1, label: 'lock', title: 'The secret clasp & hints' },
  { index: 2, label: 'photos', title: 'Tuck in your polaroids' },
  { index: 3, label: 'posters', title: 'Big taped keepsakes' },
  { index: 4, label: 'words', title: 'Notes, promises, quiz & letter' },
  { index: 5, label: 'sound', title: 'Voice note & soundtrack' },
  { index: 6, label: 'mascot', title: 'Shin-chan companion & moments' },
  { index: 7, label: 'opening', title: 'Opening countdown & schedule' },
  { index: 8, label: 'finale', title: 'Birthday video, cake & finale' },
  { index: 9, label: 'live', title: 'Live dashboard, chat & publishing' },
] as const;
