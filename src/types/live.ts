import type { DiaryData, MascotExpression } from './diary';

export type ChatMode = 'ai' | 'creator' | 'hybrid';
export type MessageSenderRole = 'guest' | 'creator' | 'ai';
export type MascotTriggerSource = 'creator' | 'ai' | 'guest_event';

export interface DiaryRuntimeControls {
  diary_id: string;
  chat_enabled: boolean;
  ai_enabled: boolean;
  chat_mode: ChatMode;
  auto_react_enabled: boolean;
  updated_at?: string;
}

export interface DiaryMessage {
  id: string;
  diary_id: string;
  session_id: string | null;
  client_message_id: string | null;
  reply_to_id: string | null;
  sender_role: MessageSenderRole;
  content: string;
  expression: MascotExpression | null;
  scene_index: number | null;
  ai_handled_at: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  /** Client-only optimistic delivery state */
  pending?: boolean;
  failed?: boolean;
}

export type RealtimeConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'reconnecting'
  | 'connected';

export type GuestActivityKind =
  | 'joined'
  | 'recovered'
  | 'unlocked'
  | 'scene_viewed'
  | 'game_completed'
  | 'letter_opened'
  | 'cake_cut'
  | 'message_sent'
  | 'reaction_sent';

export interface GuestActivityEvent {
  id: string;
  diaryId: string;
  sessionId?: string | null;
  kind: GuestActivityKind;
  sceneIndex?: number | null;
  summary: string;
  createdAt: string;
}

export interface DiaryMascotEvent {
  id: string;
  diary_id: string;
  session_id: string | null;
  triggered_by: MascotTriggerSource;
  expression: MascotExpression;
  message: string | null;
  pop_cracker: boolean;
  created_at: string;
}

export interface DiaryGuestSessionSummary {
  id: string;
  diary_id: string;
  device_label: string | null;
  pin_verified: boolean;
  current_scene: number;
  last_seen_at: string;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
}

export interface CreatorDiarySummary {
  id: string;
  slug: string;
  status: 'draft' | 'published';
  pin_length: 4 | 6;
  published_at: string | null;
  updated_at: string;
}

export interface PublishedDiarySnapshot extends Omit<DiaryData, 'pin'> {
  /** PIN is intentionally stripped from guest-facing published snapshots */
  pin?: '';
}

export interface OpeningStatePayload {
  enabled: boolean;
  opensAtMs: number | null;
  opensAtIso: string | null;
  timezone: string;
  manualOverride: 'auto' | 'open' | 'closed';
  isOpened: boolean;
  reason: 'disabled' | 'manual_open' | 'manual_closed' | 'scheduled_future' | 'scheduled_reached';
  countdownChatEnabled: boolean;
}

export type EmojiReactionMode = 'quick' | 'storm' | 'message';
export type EmojiReactionIntensity = 'subtle' | 'normal' | 'crazy';
export type EmojiAnimationStyle =
  | 'hearts'
  | 'laugh'
  | 'sparkles_hearts'
  | 'kiss'
  | 'confetti'
  | 'teary'
  | 'sparkles'
  | 'petals'
  | 'fire'
  | 'heart_eyes';

export interface EmojiReactionSettings {
  enabled: boolean;
  intensity: EmojiReactionIntensity;
}

export const DEFAULT_EMOJI_REACTION_SETTINGS: EmojiReactionSettings = {
  enabled: true,
  intensity: 'normal',
};

export interface EmojiReactionPayload {
  id: string;
  diaryId: string;
  emoji: string;
  mode: EmojiReactionMode;
  intensity: EmojiReactionIntensity;
  message: string | null;
  createdAt: string;
}

export interface EmojiReactionOption {
  emoji: string;
  label: string;
  style: EmojiAnimationStyle;
}

export const EMOJI_REACTION_LIST: EmojiReactionOption[] = [
  { emoji: '❤️', label: 'Heart', style: 'hearts' },
  { emoji: '😂', label: 'Laugh', style: 'laugh' },
  { emoji: '🥰', label: 'Adore', style: 'sparkles_hearts' },
  { emoji: '😘', label: 'Kiss', style: 'kiss' },
  { emoji: '🎉', label: 'Celebrate', style: 'confetti' },
  { emoji: '✨', label: 'Sparkle', style: 'sparkles' },
  { emoji: '🥺', label: 'Aww', style: 'teary' },
  { emoji: '🌹', label: 'Rose', style: 'petals' },
  { emoji: '💖', label: 'Love', style: 'hearts' },
  { emoji: '🫶', label: 'Hug', style: 'sparkles_hearts' },
  { emoji: '🔥', label: 'Fire', style: 'fire' },
  { emoji: '😍', label: 'Smitten', style: 'heart_eyes' },
];

export interface GuestBootstrapResponse {
  diaryId: string;
  slug: string;
  pinLength: 4 | 6;
  sessionId: string;
  pinVerified: boolean;
  currentScene: number;
  realtimeChannel: string;
  publishedData: PublishedDiarySnapshot | null;
  controls: DiaryRuntimeControls;
  messages: DiaryMessage[];
  resumeCode?: string | null;
  serverNow?: string;
  openingState?: OpeningStatePayload;
  reactionSettings?: EmojiReactionSettings;
  guestSessionEnabled?: boolean;
}

export interface PresenceEntry {
  role: 'creator' | 'guest';
  sessionId?: string;
  currentScene: number;
  onlineAt: string;
  label?: string;
  visitedScenes?: number[];
}

export interface ServerCapabilities {
  supabaseConfigured: boolean;
  geminiConfigured: boolean;
}

