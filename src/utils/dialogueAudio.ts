export const DIALOGUE_BLIP_MIN_GAP_MS = 44;

const DIALOGUE_BLIP_CONTOUR_HZ = [470, 510, 490, 545, 520, 480] as const;

/**
 * Returns true only for spoken letter or digit characters so spaces, newlines,
 * and punctuation pauses remain silent while typing text.
 */
export function shouldPlayDialogueBlip(char: string): boolean {
  if (!char) return false;
  if (/\s/.test(char)) return false;
  return /[\p{L}\p{N}]/u.test(char);
}

/**
 * Computes a gentle, cartoon-like pitch contour in Hz based on character
 * and typing position so dialogue sounds expressive without harsh swings.
 */
export function getDialogueBlipFreqHz(char: string, index: number): number {
  const safeIndex = Math.max(0, Math.floor(Number.isFinite(index) ? index : 0));
  const contour = DIALOGUE_BLIP_CONTOUR_HZ[safeIndex % DIALOGUE_BLIP_CONTOUR_HZ.length];
  const code = char ? char.charCodeAt(0) : 0;
  const nudge = (code % 5) * 7 - 14; // -14 Hz .. +14 Hz subtle variation
  return contour + nudge;
}
