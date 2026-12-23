import type { EmojiReactionPayload } from '../types/live';

export type EmojiReactionScope = 'live' | 'preview';

type Listener = (reaction: EmojiReactionPayload) => void;

const listenersByScope: Record<EmojiReactionScope, Set<Listener>> = {
  live: new Set(),
  preview: new Set(),
};

/**
 * Dispatches an emoji reaction strictly within the given scope so creator
 * preview tests never accidentally trigger live guest overlays or vice versa.
 */
export function emitEmojiReaction(
  reaction: EmojiReactionPayload,
  scope: EmojiReactionScope = 'live'
): void {
  listenersByScope[scope].forEach((fn) => fn(reaction));
}

export function subscribeEmojiReaction(
  listener: Listener,
  scope: EmojiReactionScope = 'live'
): () => void {
  listenersByScope[scope].add(listener);
  return () => {
    listenersByScope[scope].delete(listener);
  };
}
