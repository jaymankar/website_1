import type { DiaryMessage, GuestActivityEvent, GuestActivityKind } from '../types/live';

export const SCENE_ACTIVITY_NAMES: Record<number, string> = {
  0: 'Lock & clasp',
  1: 'Birthday ticket',
  2: 'Our story & photos',
  3: 'Foggy window',
  4: 'Memory garden',
  5: 'Ribbon drawer',
  6: 'Pop quiz',
  7: 'Record player',
  8: 'The letter',
  9: 'Promises',
  10: 'Birthday cake',
};

export const SCENE_SHORT_LABELS = [
  'Lock',
  'Ticket',
  'Story',
  'Window',
  'Garden',
  'Ribbons',
  'Quiz',
  'Record',
  'Letter',
  'Promises',
  'Cake',
];

export function getSceneLabel(sceneIndex: number | null | undefined): string {
  if (typeof sceneIndex !== 'number' || !Number.isFinite(sceneIndex)) return 'Diary';
  return SCENE_ACTIVITY_NAMES[sceneIndex] ?? `Page ${sceneIndex}`;
}

export function getShortSceneLabel(sceneIndex: number | null | undefined): string {
  if (typeof sceneIndex !== 'number' || !Number.isFinite(sceneIndex)) return 'Diary';
  return SCENE_SHORT_LABELS[sceneIndex] ?? String(sceneIndex);
}

/**
 * Idempotently merges an incoming message (server confirmed or broadcast) into
 * the local timeline. Replaces any matching optimistic message by
 * `client_message_id` or `id`, clears `pending`, and keeps chronological order.
 */
export function mergeMessageIdempotent(
  list: DiaryMessage[],
  incoming: DiaryMessage
): DiaryMessage[] {
  const existingIdx = list.findIndex(
    (m) =>
      m.id === incoming.id ||
      (Boolean(incoming.client_message_id) && m.client_message_id === incoming.client_message_id)
  );
  if (existingIdx >= 0) {
    const existing = list[existingIdx];
    // Never overwrite a confirmed row with a stale optimistic placeholder
    if (incoming.pending && !existing.pending) {
      return list;
    }
    const next = [...list];
    next[existingIdx] = {
      ...existing,
      ...incoming,
      pending: Boolean(incoming.pending),
      failed: Boolean(incoming.failed),
    };
    return next.sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
  }
  return [...list, incoming].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );
}

/**
 * Marks a pending optimistic message as failed without removing the user's text.
 */
export function markOptimisticMessageFailed(
  list: DiaryMessage[],
  clientMessageId: string
): DiaryMessage[] {
  return list.map((m) =>
    m.client_message_id === clientMessageId ? { ...m, pending: false, failed: true } : m
  );
}

/**
 * Produces a human-friendly activity summary for strictly real tracked events.
 */
export function formatActivitySummary(
  kind: GuestActivityKind,
  sceneIndex?: number | null,
  customLabel?: string
): string {
  const cleanLabel = customLabel?.trim();
  if (cleanLabel) return cleanLabel;

  switch (kind) {
    case 'joined':
      return 'Guest opened the birthday diary link';
    case 'recovered':
      return 'Guest reconnected from another device';
    case 'unlocked':
      return 'Unlocked the brass clasp';
    case 'scene_viewed':
      return `Opened ${getSceneLabel(sceneIndex)}`;
    case 'game_completed':
      return sceneIndex != null
        ? `Finished ${getSceneLabel(sceneIndex)}`
        : 'Finished a mini-game';
    case 'letter_opened':
      return 'Broke the wax seal and opened the letter';
    case 'cake_cut':
      return 'Cut the birthday cake';
    case 'message_sent':
      return sceneIndex != null
        ? `Sent a note from ${getSceneLabel(sceneIndex)}`
        : 'Sent a note in chat';
    case 'reaction_sent':
      return 'Sent a live reaction';
    default:
      return 'Updated diary activity';
  }
}

/**
 * Deduplicates and prepends a live activity event, keeping the timeline newest-first
 * and bounded so the Creator UI stays calm and lightweight.
 */
export function appendActivityEvent(
  list: GuestActivityEvent[],
  incoming: GuestActivityEvent,
  maxItems = 40
): GuestActivityEvent[] {
  const existingIdx = list.findIndex((item) => item.id === incoming.id);
  const next = existingIdx >= 0 ? [...list] : [incoming, ...list];
  if (existingIdx >= 0) {
    next[existingIdx] = incoming;
  }
  return next
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, maxItems);
}

/**
 * Tracks unique visited scene indices in sorted ascending chapter order.
 */
export function mergeVisitedScenes(
  current: number[],
  sceneIndex: number | null | undefined
): number[] {
  if (typeof sceneIndex !== 'number' || !Number.isFinite(sceneIndex)) return current;
  const clamped = Math.max(0, Math.min(10, Math.floor(sceneIndex)));
  if (current.includes(clamped)) return current;
  return [...current, clamped].sort((a, b) => a - b);
}

/**
 * Formats relative timestamps for the quiet activity timeline (no live 1s tickers).
 */
export function formatRelativeTime(iso: string, nowMs = Date.now()): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 10) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric' });
}
