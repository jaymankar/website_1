import crypto from 'crypto';
import type { Request, Response } from 'express';

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

export function getSessionSecret(): string {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  return fromEnv && fromEnv.length >= 16 ? fromEnv : EPHEMERAL_FALLBACK_SECRET;
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function generateResumeCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const buf = crypto.randomBytes(8);
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += chars[buf[i] % chars.length];
    if (i === 3) out += '-';
  }
  return out;
}

/**
 * Deterministic HMAC-SHA256 digest used for high-entropy lookup tokens
 * (session tokens, invite tokens, resume codes). Never stores plaintext tokens.
 */
export function hashLookupToken(rawToken: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(rawToken.trim())
    .digest('hex');
}

/**
 * Salted scrypt hash for short diary PINs.
 */
export function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPin(pin: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !storedHash.startsWith('scrypt:')) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(pin, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

export function setGuestSessionCookie(res: Response, name: string, token: string): void {
  res.cookie(name, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    maxAge: 30 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearGuestSessionCookie(res: Response, name: string): void {
  res.clearCookie(name, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
  });
}

/**
 * Simple same-origin / custom-header check for cookie-authenticated mutations.
 */
export function verifyMutationOrigin(req: Request): boolean {
  const requestedWith = req.get('x-requested-with');
  if (requestedWith === 'pressed-diary') return true;
  const origin = req.get('origin');
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const expectedHost = req.get('x-forwarded-host') || req.get('host') || '';
    return originHost === expectedHost;
  } catch {
    return false;
  }
}

export function createSimpleRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return (key: string): boolean => {
    const now = Date.now();
    const existing = buckets.get(key);
    if (!existing || now > existing.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      if (buckets.size > 1000) {
        for (const [k, v] of buckets.entries()) {
          if (now > v.resetAt) buckets.delete(k);
        }
      }
      return true;
    }
    if (existing.count >= maxRequests) return false;
    existing.count += 1;
    return true;
  };
}

export const ALLOWED_EXPRESSIONS = new Set([
  'idle',
  'happy',
  'thinking',
  'confused',
  'surprised',
  'sleeping',
  'crying',
  'celebrating',
]);

export const ALLOWED_CHAT_MODES = new Set(['ai', 'creator', 'hybrid']);

export const ALLOWED_EMOJI_REACTIONS = new Set([
  '❤️',
  '😂',
  '🥰',
  '😘',
  '🎉',
  '✨',
  '🥺',
  '🌹',
  '💖',
  '🫶',
  '🔥',
  '😍',
]);

export const ALLOWED_REACTION_MODES = new Set(['quick', 'storm', 'message']);
export const ALLOWED_REACTION_INTENSITIES = new Set(['subtle', 'normal', 'crazy']);

export function sanitizeSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .slice(0, 62)
    .replace(/^-+|-+$/g, '');
}

/**
 * Derives a deterministic, non-reversible Realtime broadcast channel key for
 * a verified guest session without exposing raw database secrets.
 */
export function deriveGuestChannelKey(diaryId: string, sessionId: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(`${diaryId}:${sessionId}:rt`)
    .digest('hex')
    .slice(0, 24);
}

/**
 * Derives a deterministic, non-reversible Realtime broadcast channel key for
 * the authenticated creator owner so guest events arrive over Broadcast in milliseconds.
 */
export function deriveCreatorChannelKey(diaryId: string, ownerId: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(`${diaryId}:${ownerId}:creator-rt`)
    .digest('hex')
    .slice(0, 24);
}

