export const GUEST_SESSION_PAUSED_MESSAGE =
  'This little diary is taking a quiet break. Please come back later.';

export interface GuestAccessBlockedResult {
  allowed: false;
  status: 403;
  body: {
    error: string;
    code: 'GUEST_SESSION_DISABLED';
    guestSessionEnabled: false;
  };
}

export type GuestAccessGateResult = { allowed: true } | GuestAccessBlockedResult;

/**
 * Extracts persistent guest session enabled/disabled state from a diary_configs
 * draft_data or published_data JSON object. Defaults to `true` for backward
 * compatibility with existing diaries.
 */
export function extractGuestSessionEnabled(
  configObj: Record<string, unknown> | null | undefined
): boolean {
  if (!configObj || typeof configObj !== 'object') return true;
  return typeof configObj.guestSessionEnabled === 'boolean'
    ? configObj.guestSessionEnabled
    : true;
}

/**
 * Authoritative backend gate evaluated on every guest endpoint.
 */
export function evaluateGuestAccessGate(guestSessionEnabled: boolean): GuestAccessGateResult {
  if (guestSessionEnabled) {
    return { allowed: true };
  }
  return {
    allowed: false,
    status: 403,
    body: {
      error: GUEST_SESSION_PAUSED_MESSAGE,
      code: 'GUEST_SESSION_DISABLED',
      guestSessionEnabled: false,
    },
  };
}
