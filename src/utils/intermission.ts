import type {
  DiaryChapterConfig,
  DiaryChapterKey,
  SceneId,
  ShinchanMomentConfig,
  ShinchanMomentId,
} from '../types/diary';

/**
 * Computes per-character typewriter delay in milliseconds with slightly longer,
 * natural pauses after punctuation so Shin-chan's voice feels expressive.
 */
export function getTypingCharDelay(char: string, baseMs = 28): number {
  const safeBase = Math.max(10, Math.min(90, Number.isFinite(baseMs) ? baseMs : 28));
  if (char === '\n') return Math.round(safeBase * 6.5);
  if (char === '.' || char === '!' || char === '?') return Math.round(safeBase * 6);
  if (char === ',' || char === ';' || char === ':' || char === '—') return Math.round(safeBase * 3.5);
  return safeBase;
}

export interface Point2D {
  x: number;
  y: number;
}

/**
 * Computes a playful new offset for the "NO" button that always stays inside
 * the visible interaction container on both desktop and mobile viewports.
 * Returns `{ x, y }` relative to the button's rest center (0, 0).
 */
export function clampDodgeOffset(
  current: Point2D,
  containerWidth: number,
  containerHeight: number,
  buttonWidth: number,
  buttonHeight: number,
  seed: number
): Point2D {
  const pad = 10;
  const maxX = Math.max(0, Math.floor((containerWidth - buttonWidth) / 2 - pad));
  const maxY = Math.max(0, Math.floor((containerHeight - buttonHeight) / 2 - pad));

  if (maxX === 0 && maxY === 0) {
    return { x: 0, y: 0 };
  }

  // Deterministic pseudo-random direction from seed so tests and UI behave cleanly
  const s1 = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  const s2 = Math.sin(seed * 39.3468 + 11.135) * 24634.6345;
  const rx = (s1 - Math.floor(s1)) * 2 - 1;
  const ry = (s2 - Math.floor(s2)) * 2 - 1;

  let nextX = Math.round(rx * maxX);
  let nextY = Math.round(ry * maxY);

  // Ensure the button noticeably hops away from its previous position when space permits
  const dx = nextX - current.x;
  const dy = nextY - current.y;
  const minHop = Math.min(42, Math.max(maxX, maxY));
  if (Math.hypot(dx, dy) < minHop && maxX > 12) {
    nextX = current.x >= 0 ? -maxX : maxX;
  }
  if (Math.hypot(nextX - current.x, nextY - current.y) < minHop * 0.6 && maxY > 12) {
    nextY = current.y >= 0 ? -maxY : maxY;
  }

  return {
    x: Math.max(-maxX, Math.min(maxX, nextX)),
    y: Math.max(-maxY, Math.min(maxY, nextY)),
  };
}

/**
 * Checks whether a Shin-chan intermission should trigger now.
 * Never shows disabled moments or repeats an already-seen moment in the same visit.
 */
export function shouldShowMoment(
  moments: ShinchanMomentConfig[] | undefined,
  momentId: ShinchanMomentId,
  seenIds: ReadonlySet<ShinchanMomentId> | readonly ShinchanMomentId[]
): ShinchanMomentConfig | null {
  if (!Array.isArray(moments)) return null;
  const seen = seenIds instanceof Set ? seenIds : new Set(seenIds);
  if (seen.has(momentId)) return null;
  const found = moments.find((m) => m.id === momentId);
  if (!found || !found.enabled) return null;
  const validLines = found.lines.map((l) => l.trim()).filter(Boolean);
  if (validLines.length === 0) return null;
  return found;
}

/**
 * Removes all private / creator-only keys before publishing or sending snapshots
 * to Guest clients so internal notes and plaintext PINs can never leak.
 */
export function stripCreatorOnlyFields<T extends Record<string, unknown>>(
  raw: T
): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...raw };
  delete copy.pin;
  delete copy.creatorNotes;
  delete copy.privateNotes;
  delete copy.internalNotes;
  return copy;
}

/**
 * Returns the exact handcrafted Guest story flow order:
 * Lock -> Ticket -> Memories -> Games (Window, Garden, Ribbons, Quiz, [Record])
 * -> Promises -> Personal Letter -> Birthday Finale.
 */
export function getOrderedGuestScenes(
  voiceNoteEnabled: boolean,
  quizEnabled = true
): SceneId[] {
  const base: SceneId[] = [0, 1, 2, 3, 4, 5];
  if (quizEnabled) base.push(6);
  if (voiceNoteEnabled) base.push(7);
  base.push(9, 8, 10);
  return base;
}

/**
 * Finds the previous/next scene ID in the story order (returns null at bounds).
 */
export function getAdjacentGuestScene(
  current: SceneId,
  direction: 'prev' | 'next',
  voiceNoteEnabled: boolean,
  quizEnabled = true
): SceneId | null {
  const order = getOrderedGuestScenes(voiceNoteEnabled, quizEnabled);
  const idx = order.indexOf(current);
  if (idx < 0) return null;
  const nextIdx = direction === 'next' ? idx + 1 : idx - 1;
  return nextIdx >= 0 && nextIdx < order.length ? order[nextIdx] : null;
}

/**
 * Returns a matching customizable chapter entry or null if not configured.
 */
export function getChapterForKey(
  chapters: DiaryChapterConfig[] | undefined,
  key: DiaryChapterKey
): DiaryChapterConfig | null {
  if (!Array.isArray(chapters)) return null;
  return chapters.find((c) => c.key === key) ?? null;
}
