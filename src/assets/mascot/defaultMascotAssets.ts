import type { MascotExpression } from '../../types/diary';
import defaultIdle from './default_idle.png';
import defaultHappy from './default_happy.png';
import defaultThinking from './default_thinking.png';
import defaultConfused from './default_confused.png';
import defaultSurprised from './default_surprised.png';
import defaultSleeping from './default_sleeping.png';
import defaultCrying from './default_crying.png';
import defaultCelebrating from './default_celebrating.png';
import chatLove from './chat_love.png';
import chatThumbs from './chat_thumbs.png';

/**
 * Default transparent Shin-chan PNGs cropped from the user-provided sticker sheet.
 * Automatically overridden whenever the creator uploads a custom PNG in the dashboard.
 */
export const DEFAULT_MASCOT_EXPRESSIONS: Record<MascotExpression, string> = {
  idle: defaultIdle,
  happy: defaultHappy,
  thinking: defaultThinking,
  confused: defaultConfused,
  surprised: defaultSurprised,
  sleeping: defaultSleeping,
  crying: defaultCrying,
  celebrating: defaultCelebrating,
};

export const DEFAULT_CHAT_STICKERS = {
  header: defaultSurprised,
  avatar: defaultIdle,
  incoming: chatThumbs,
  outgoing: chatLove,
} as const;
