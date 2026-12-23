import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import {
  broadcastBatch,
  broadcastToChannel,
  describeSupabaseKeyRole,
  getGeminiClient,
  getSupabaseAdmin,
  isGeminiConfigured,
  isSupabaseServerConfigured,
} from './server/clients.ts';
import {
  buildMascotSystemPrompt,
  normalizeModelExpression,
} from './server/promptBuilder.ts';
import {
  ALLOWED_CHAT_MODES,
  ALLOWED_EMOJI_REACTIONS,
  ALLOWED_EXPRESSIONS,
  ALLOWED_REACTION_INTENSITIES,
  ALLOWED_REACTION_MODES,
  clearGuestSessionCookie,
  createSimpleRateLimiter,
  deriveCreatorChannelKey,
  deriveGuestChannelKey,
  generateOpaqueToken,
  generateResumeCode,
  hashLookupToken,
  hashPin,
  parseCookies,
  sanitizeSlug,
  setGuestSessionCookie,
  verifyMutationOrigin,
  verifyPin,
} from './server/security.ts';
import {
  evaluateGuestAccessGate,
  extractGuestSessionEnabled,
} from './server/guestAccess.ts';
import type { CountdownConfig, DiaryData, MascotExpression } from './src/types/diary.ts';
import { evaluateOpeningState } from './src/utils/countdownTime.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);

const GUEST_COOKIE_NAME = 'pf_diary_guest_session';
const MAX_CHAT_MESSAGE_LEN = 1200;
const MAX_CONVERSATION_TURNS = 10;

const aiRateLimiter = createSimpleRateLimiter(20, 60_000);
const pinRateLimiter = createSimpleRateLimiter(12, 60_000);
const guestMsgRateLimiter = createSimpleRateLimiter(30, 60_000);
const emojiReactionRateLimiter = createSimpleRateLimiter(45, 60_000);
const audioUploadRateLimiter = createSimpleRateLimiter(20, 60_000);
const MAX_EMOJI_MESSAGE_LEN = 120;
const SUPABASE_AUDIO_BUCKET = (process.env.SUPABASE_AUDIO_BUCKET || 'diary-audio').trim();
const MAX_AUDIO_UPLOAD_BYTES = 12 * 1024 * 1024;
const ALLOWED_AUDIO_KINDS = new Set(['voice', 'soundtrack', 'birthday_song']);
const ALLOWED_AUDIO_EXT_BY_MIME: Record<string, string> = {
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/wave': 'wav',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
};
const ALLOWED_AUDIO_EXTENSIONS = new Set(['mp3', 'wav', 'm4a', 'aac', 'ogg', 'webm']);

interface ReactionSettingsRecord {
  enabled: boolean;
  intensity: 'subtle' | 'normal' | 'crazy';
}

function extractReactionSettings(configObj: Record<string, unknown> | null): ReactionSettingsRecord {
  const raw =
    configObj && typeof configObj.reactionSettings === 'object' && configObj.reactionSettings !== null
      ? (configObj.reactionSettings as Record<string, unknown>)
      : null;
  const enabled = typeof raw?.enabled === 'boolean' ? raw.enabled : true;
  const intensity =
    typeof raw?.intensity === 'string' && ALLOWED_REACTION_INTENSITIES.has(raw.intensity)
      ? (raw.intensity as 'subtle' | 'normal' | 'crazy')
      : 'normal';
  return { enabled, intensity };
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '6mb' }));

interface AuthenticatedCreator {
  id: string;
  email: string | null;
}

function getBearerToken(req: Request): string | null {
  const header = req.get('authorization');
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null;
  return token.trim();
}

async function requireCreator(
  req: Request,
  res: Response
): Promise<AuthenticatedCreator | null> {
  const admin = getSupabaseAdmin();
  if (!admin) {
    res.status(503).json({
      error: 'Supabase server credentials are not configured yet.',
      code: 'SUPABASE_NOT_CONFIGURED',
    });
    return null;
  }

  const jwt = getBearerToken(req);
  if (!jwt) {
    res.status(401).json({ error: 'Creator sign-in required.' });
    return null;
  }

  const { data, error } = await admin.auth.getUser(jwt);
  if (error || !data.user?.id) {
    console.warn('[API] Creator auth failed:', {
      message: error?.message ?? 'Missing user ID',
      status: error?.status,
    });
    res.status(401).json({
      error: !isProduction && error?.message
        ? `Invalid or expired creator session (${error.message})`
        : 'Invalid or expired creator session.',
    });
    return null;
  }

  return { id: data.user.id, email: data.user.email ?? null };
}

interface PostgrestLikeError {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
}

function sendDbError(
  res: Response,
  operation: string,
  error: PostgrestLikeError | null | undefined,
  fallbackMessage: string
): void {
  const keyRole = describeSupabaseKeyRole();
  const code = error?.code ?? '';
  const message = error?.message ?? '';
  const details = error?.details ?? null;
  const hint = error?.hint ?? null;

  console.error(`[API] ${operation} failed:`, {
    code,
    message,
    details,
    hint,
    keyRole,
  });

  let status = 500;
  let userMessage = fallbackMessage;

  if (code === '42P01' || code === 'PGRST205') {
    status = 503;
    userMessage =
      'Database table is missing or schema cache is stale. Run supabase.schema.sql in your Supabase SQL Editor and retry.';
  } else if (code === '42703' || code === 'PGRST204') {
    status = 500;
    userMessage =
      'Database column mismatch. Re-run the latest supabase.schema.sql in your Supabase SQL Editor.';
  } else if (code === '42501') {
    status = 500;
    if (keyRole === 'anon' || keyRole === 'publishable') {
      userMessage =
        'SUPABASE_SERVICE_ROLE_KEY is set to an anon/publishable key instead of the secret service_role key. Update it in Settings → Secrets and restart.';
    } else {
      userMessage =
        'The service_role key is missing table GRANT privileges. Re-run the updated supabase.schema.sql (with the service_role GRANT statements) in your Supabase SQL Editor.';
    }
  } else if (code === '23505') {
    status = 409;
    userMessage = 'A diary with that URL slug already exists.';
  } else if (code === '23514') {
    status = 400;
    userMessage =
      'URL slug or diary field failed a database check constraint (slug must be 3–62 lowercase letters, numbers, or hyphens).';
  } else if (code === '23503') {
    status = 400;
    userMessage =
      'Account ownership reference failed (owner_id not found in auth.users). Ensure SUPABASE_URL and VITE_SUPABASE_URL point to the same Supabase project.';
  } else if (
    keyRole === 'anon' ||
    keyRole === 'publishable'
  ) {
    status = 500;
    userMessage =
      'SUPABASE_SERVICE_ROLE_KEY is set to an anon/publishable key instead of the secret service_role key. Update it in Settings → Secrets and restart.';
  }

  const body: Record<string, unknown> = {
    error:
      !isProduction && (code || message)
        ? `${userMessage} [${code || 'ERR'}: ${message || 'unknown error'}]`
        : userMessage,
    code: code || undefined,
  };

  if (!isProduction) {
    body.debug = {
      operation,
      code: code || null,
      message: message || null,
      details,
      hint,
      keyRole,
    };
  }

  res.status(status).json(body);
}

function sanitizePublishedDiary(raw: Partial<DiaryData>): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...(raw as Record<string, unknown>) };
  // Never leak plaintext PIN or creator-only private notes in guest snapshots
  delete copy.pin;
  delete copy.creatorNotes;
  delete copy.privateNotes;
  delete copy.internalNotes;
  return copy;
}

function computeOpeningState(raw: Record<string, unknown> | null, nowMs = Date.now()) {
  const cd =
    raw && raw.countdown && typeof raw.countdown === 'object'
      ? (raw.countdown as Partial<CountdownConfig>)
      : null;
  const evalResult = evaluateOpeningState(
    cd
      ? {
          enabled: Boolean(cd.enabled),
          openDate: typeof cd.openDate === 'string' ? cd.openDate : '',
          openTime: typeof cd.openTime === 'string' ? cd.openTime : '00:00',
          timezone: typeof cd.timezone === 'string' ? cd.timezone : 'Asia/Kolkata',
          manualOverride:
            cd.manualOverride === 'open' || cd.manualOverride === 'closed'
              ? cd.manualOverride
              : 'auto',
        }
      : null,
    nowMs
  );
  return {
    ...evalResult,
    countdownChatEnabled:
      typeof cd?.countdownChatEnabled === 'boolean' ? cd.countdownChatEnabled : true,
  };
}

function buildLockOnlySnapshot(raw: Record<string, unknown> | null): Record<string, unknown> {
  if (!raw) return {};
  return {
    herName: typeof raw.herName === 'string' ? raw.herName : '',
    yourName: typeof raw.yourName === 'string' ? raw.yourName : '',
    herBirthday: typeof raw.herBirthday === 'string' ? raw.herBirthday : '',
    pinLength: raw.pinLength === 6 ? 6 : 4,
    hint1: typeof raw.hint1 === 'string' ? raw.hint1 : '',
    hint2: typeof raw.hint2 === 'string' ? raw.hint2 : '',
    mascot:
      raw.mascot && typeof raw.mascot === 'object'
        ? raw.mascot
        : undefined,
    countdown:
      raw.countdown && typeof raw.countdown === 'object'
        ? raw.countdown
        : undefined,
  };
}

function getGuestRawToken(req: Request): string | null {
  const bearer = getBearerToken(req);
  if (bearer) return bearer;
  const cookies = parseCookies(req.headers.cookie);
  return cookies[GUEST_COOKIE_NAME] ?? null;
}

interface VerifiedGuestSession {
  id: string;
  diary_id: string;
  pin_verified: boolean;
  failed_pin_attempts: number;
  locked_until: string | null;
  current_scene: number;
  expires_at: string;
  revoked_at: string | null;
}

async function resolveGuestSession(
  req: Request,
  slugFilter?: string
): Promise<{
  session: VerifiedGuestSession;
  diary: {
    id: string;
    slug: string;
    status: string;
    pin_length: 4 | 6;
    pin_hash: string | null;
  };
} | null> {
  const admin = getSupabaseAdmin();
  if (!admin) return null;
  const rawToken = getGuestRawToken(req);
  if (!rawToken) return null;

  const tokenHash = hashLookupToken(rawToken);
  const { data: sessionRow } = await admin
    .from('diary_guest_sessions')
    .select(
      'id, diary_id, pin_verified, failed_pin_attempts, locked_until, current_scene, expires_at, revoked_at'
    )
    .eq('session_token_hash', tokenHash)
    .maybeSingle();

  if (!sessionRow) return null;
  if (sessionRow.revoked_at) return null;
  if (new Date(sessionRow.expires_at).getTime() <= Date.now()) return null;

  const { data: diaryRow } = await admin
    .from('diaries')
    .select('id, slug, status, pin_length, pin_hash')
    .eq('id', sessionRow.diary_id)
    .maybeSingle();

  if (!diaryRow || diaryRow.status !== 'published') return null;
  if (slugFilter && diaryRow.slug !== slugFilter) return null;

  return {
    session: sessionRow as VerifiedGuestSession,
    diary: {
      id: diaryRow.id,
      slug: diaryRow.slug,
      status: diaryRow.status,
      pin_length: diaryRow.pin_length === 6 ? 6 : 4,
      pin_hash: diaryRow.pin_hash,
    },
  };
}

async function generateShinchanReply(params: {
  diaryData: Partial<DiaryData>;
  sceneIndex: number;
  history: { sender_role: string; content: string }[];
  latestUserMessage: string;
}): Promise<{ reply: string; expression: MascotExpression }> {
  const ai = getGeminiClient();
  if (!ai) {
    const err = new Error('GEMINI_API_KEY is not configured on the server.');
    (err as Error & { status?: number; code?: string }).status = 503;
    (err as Error & { status?: number; code?: string }).code = 'GEMINI_NOT_CONFIGURED';
    throw err;
  }

  const trimmedHistory = params.history
    .slice(-MAX_CONVERSATION_TURNS)
    .map((m) => `${m.sender_role === 'guest' ? 'Guest' : m.sender_role === 'creator' ? 'Creator' : 'Shin-chan'}: ${m.content.slice(0, 600)}`)
    .join('\n');

  const inputPrompt = trimmedHistory
    ? `Recent conversation:\n${trimmedHistory}\n\nLatest guest message:\n${params.latestUserMessage.slice(0, MAX_CHAT_MESSAGE_LEN)}`
    : params.latestUserMessage.slice(0, MAX_CHAT_MESSAGE_LEN);

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: buildMascotSystemPrompt({
      diaryData: params.diaryData,
      sceneIndex: params.sceneIndex,
    }),
    input: inputPrompt,
    generation_config: {
      thinking_level: 'minimal',
    },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          reply: {
            type: 'string',
            description: 'Short, warm Shin-chan reply in the guest language (1 to 3 sentences).',
          },
          expression: {
            type: 'string',
            enum: [
              'idle',
              'happy',
              'thinking',
              'confused',
              'surprised',
              'sleeping',
              'crying',
              'celebrating',
            ],
            description: 'Best matching mascot expression for this reply.',
          },
        },
        required: ['reply', 'expression'],
      },
    },
    store: false,
  });

  const rawText = (interaction.output_text ?? '').trim();
  if (!rawText) {
    throw new Error('The AI service returned an empty reply.');
  }

  try {
    const parsed = JSON.parse(rawText) as { reply?: unknown; expression?: unknown };
    const reply =
      typeof parsed.reply === 'string' && parsed.reply.trim().length > 0
        ? parsed.reply.trim().slice(0, MAX_CHAT_MESSAGE_LEN)
        : rawText.slice(0, MAX_CHAT_MESSAGE_LEN);
    return {
      reply,
      expression: normalizeModelExpression(parsed.expression),
    };
  } catch {
    return {
      reply: rawText.slice(0, MAX_CHAT_MESSAGE_LEN),
      expression: 'happy',
    };
  }
}

// Lightweight, invalidated-on-write caches so hot realtime routes (emoji reactions,
// controls, live chat) avoid re-reading multi-MB draft_data/published_data blobs.
const META_CACHE_TTL_MS = 60_000;
const SESSION_CACHE_TTL_MS = 25_000;

const diaryOwnerCache = new Map<string, { ownerId: string; expiresAt: number }>();
const reactionSettingsCache = new Map<string, { settings: ReactionSettingsRecord; expiresAt: number }>();
const activeSessionsCache = new Map<string, { sessionIds: string[]; expiresAt: number }>();
const openingConfigCache = new Map<string, { countdown: Record<string, unknown> | null; expiresAt: number }>();
const guestSessionEnabledCache = new Map<string, { enabled: boolean; expiresAt: number }>();

function invalidateDiaryCache(diaryId: string, clearOwner = false): void {
  reactionSettingsCache.delete(diaryId);
  activeSessionsCache.delete(diaryId);
  openingConfigCache.delete(diaryId);
  guestSessionEnabledCache.delete(diaryId);
  if (clearOwner) diaryOwnerCache.delete(diaryId);
}

function setCachedReactionSettings(diaryId: string, settings: ReactionSettingsRecord): void {
  reactionSettingsCache.set(diaryId, { settings, expiresAt: Date.now() + META_CACHE_TTL_MS });
}

function setCachedGuestSessionEnabled(diaryId: string, enabled: boolean): void {
  guestSessionEnabledCache.set(diaryId, { enabled, expiresAt: Date.now() + META_CACHE_TTL_MS });
}

async function getCachedGuestSessionEnabled(diaryId: string): Promise<boolean> {
  const cached = guestSessionEnabledCache.get(diaryId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.enabled;
  }
  const admin = getSupabaseAdmin();
  if (!admin) return true;
  const { data: cfgRow } = await admin
    .from('diary_configs')
    .select('draft_data, published_data')
    .eq('diary_id', diaryId)
    .maybeSingle();
  const enabled = extractGuestSessionEnabled(
    (cfgRow?.published_data ?? cfgRow?.draft_data ?? null) as Record<string, unknown> | null
  );
  setCachedGuestSessionEnabled(diaryId, enabled);
  return enabled;
}

function setCachedOpeningCountdown(diaryId: string, rawData: Record<string, unknown> | null): void {
  const cd =
    rawData && rawData.countdown && typeof rawData.countdown === 'object'
      ? ({ ...(rawData.countdown as Record<string, unknown>) } as Record<string, unknown>)
      : null;
  openingConfigCache.set(diaryId, { countdown: cd, expiresAt: Date.now() + META_CACHE_TTL_MS });
}

async function getCachedOpeningState(diaryId: string, nowMs = Date.now()) {
  const cached = openingConfigCache.get(diaryId);
  if (cached && cached.expiresAt > nowMs) {
    return computeOpeningState(cached.countdown ? { countdown: cached.countdown } : null, nowMs);
  }
  const admin = getSupabaseAdmin();
  if (!admin) return computeOpeningState(null, nowMs);
  const { data: cfg } = await admin
    .from('diary_configs')
    .select('published_data')
    .eq('diary_id', diaryId)
    .maybeSingle();
  const raw = (cfg?.published_data ?? null) as Record<string, unknown> | null;
  setCachedOpeningCountdown(diaryId, raw);
  return computeOpeningState(raw, nowMs);
}

async function getDiaryOwnerId(diaryId: string): Promise<string | null> {
  const cached = diaryOwnerCache.get(diaryId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.ownerId;
  }
  const admin = getSupabaseAdmin();
  if (!admin) return null;
  const { data } = await admin
    .from('diaries')
    .select('owner_id')
    .eq('id', diaryId)
    .maybeSingle();
  if (!data?.owner_id) return null;
  diaryOwnerCache.set(diaryId, { ownerId: data.owner_id, expiresAt: Date.now() + META_CACHE_TTL_MS });
  return data.owner_id;
}

async function getCachedReactionSettings(diaryId: string): Promise<ReactionSettingsRecord> {
  const cached = reactionSettingsCache.get(diaryId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.settings;
  }
  const admin = getSupabaseAdmin();
  if (!admin) return { enabled: true, intensity: 'normal' };
  const { data: cfgRow } = await admin
    .from('diary_configs')
    .select('draft_data, published_data')
    .eq('diary_id', diaryId)
    .maybeSingle();
  const settings = extractReactionSettings(
    (cfgRow?.draft_data ?? cfgRow?.published_data ?? null) as Record<string, unknown> | null
  );
  setCachedReactionSettings(diaryId, settings);
  return settings;
}

async function getActiveSessionIds(diaryId: string): Promise<string[]> {
  const cached = activeSessionsCache.get(diaryId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.sessionIds;
  }
  const admin = getSupabaseAdmin();
  if (!admin) return [];
  const { data: sessions } = await admin
    .from('diary_guest_sessions')
    .select('id')
    .eq('diary_id', diaryId)
    .is('revoked_at', null)
    .order('last_seen_at', { ascending: false })
    .limit(12);
  const ids = (sessions ?? []).map((s) => s.id);
  activeSessionsCache.set(diaryId, { sessionIds: ids, expiresAt: Date.now() + SESSION_CACHE_TTL_MS });
  return ids;
}

function getCreatorTopic(diaryId: string, ownerId: string): string {
  return `diary:${diaryId}:creator:${deriveCreatorChannelKey(diaryId, ownerId)}`;
}

async function broadcastToCreator(
  diaryId: string,
  event: string,
  payload: Record<string, unknown>,
  knownOwnerId?: string
): Promise<boolean> {
  const ownerId = knownOwnerId ?? (await getDiaryOwnerId(diaryId));
  if (!ownerId) return false;
  return broadcastToChannel(getCreatorTopic(diaryId, ownerId), event, payload);
}

const SCENE_NAMES_SERVER: Record<number, string> = {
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

function emitActivityToCreator(
  diaryId: string,
  activity: {
    kind:
      | 'joined'
      | 'recovered'
      | 'unlocked'
      | 'scene_viewed'
      | 'game_completed'
      | 'letter_opened'
      | 'cake_cut'
      | 'message_sent'
      | 'reaction_sent';
    sessionId?: string | null;
    sceneIndex?: number | null;
    summary: string;
    sessionPatch?: Record<string, unknown>;
  },
  knownOwnerId?: string
): void {
  const eventPayload = {
    activity: {
      id: `act-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      diaryId,
      sessionId: activity.sessionId ?? null,
      kind: activity.kind,
      sceneIndex: activity.sceneIndex ?? null,
      summary: activity.summary.slice(0, 140),
      createdAt: new Date().toISOString(),
    },
    sessionPatch: activity.sessionPatch ?? null,
  };
  void broadcastToCreator(diaryId, 'guest_activity', eventPayload, knownOwnerId).catch(() => {});
}

async function broadcastToActiveGuestSessions(
  diaryId: string,
  event: string,
  payload: Record<string, unknown>,
  targetSessionId?: string | null,
  alsoCreatorOwnerId?: string | null
): Promise<number> {
  const messages: Array<{ topic: string; event: string; payload: Record<string, unknown> }> = [];
  let guestCount = 0;

  if (targetSessionId) {
    const key = deriveGuestChannelKey(diaryId, targetSessionId);
    messages.push({ topic: `diary:${diaryId}:guest:${key}`, event, payload });
    guestCount = 1;
  } else {
    const sessionIds = await getActiveSessionIds(diaryId);
    sessionIds.forEach((sid) => {
      const key = deriveGuestChannelKey(diaryId, sid);
      messages.push({ topic: `diary:${diaryId}:guest:${key}`, event, payload });
    });
    guestCount = sessionIds.length;
  }

  if (alsoCreatorOwnerId) {
    messages.push({ topic: getCreatorTopic(diaryId, alsoCreatorOwnerId), event, payload });
  }

  if (messages.length === 0) return 0;
  const ok = await broadcastBatch(messages);
  return ok ? guestCount : 0;
}

// ----------------------------------------------------------------------------
// Health / capabilities check (never exposes keys or internal URLs)
// ----------------------------------------------------------------------------
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    supabaseConfigured: isSupabaseServerConfigured(),
    geminiConfigured: isGeminiConfigured(),
  });
});

// ----------------------------------------------------------------------------
// Sandbox AI endpoint for creator Live Preview (never modifies guest threads)
// ----------------------------------------------------------------------------
app.post('/api/ai/chat', async (req: Request, res: Response) => {
  const creator = await requireCreator(req, res);
  if (!creator) return;

  if (!aiRateLimiter(`ai:${creator.id}`)) {
    res.status(429).json({ error: 'Too many AI messages right now. Please pause a moment.' });
    return;
  }

  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!message || message.length > MAX_CHAT_MESSAGE_LEN) {
    res.status(400).json({ error: 'Message must be between 1 and 1200 characters.' });
    return;
  }

  const sceneIndexRaw = Number(req.body?.sceneIndex ?? 0);
  const sceneIndex = Number.isFinite(sceneIndexRaw)
    ? Math.max(0, Math.min(10, Math.floor(sceneIndexRaw)))
    : 0;

  const diaryData =
    req.body?.diaryData && typeof req.body.diaryData === 'object'
      ? (req.body.diaryData as Partial<DiaryData>)
      : {};

  const history = Array.isArray(req.body?.history)
    ? req.body.history
        .filter(
          (item: unknown): item is { sender_role: string; content: string } =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as { sender_role?: unknown }).sender_role === 'string' &&
            typeof (item as { content?: unknown }).content === 'string'
        )
        .slice(-MAX_CONVERSATION_TURNS)
    : [];

  try {
    const result = await generateShinchanReply({
      diaryData,
      sceneIndex,
      history,
      latestUserMessage: message,
    });
    res.json(result);
  } catch (err) {
    const status = (err as { status?: number })?.status ?? 502;
    const msg =
      err instanceof Error ? err.message : 'Unable to reach Gemini right now.';
    res.status(status).json({ error: msg });
  }
});

// ----------------------------------------------------------------------------
// Creator API routes (verified Supabase Auth JWT + owner_id enforcement)
// ----------------------------------------------------------------------------
app.get('/api/creator/diaries', async (req: Request, res: Response) => {
  const creator = await requireCreator(req, res);
  if (!creator) return;
  const admin = getSupabaseAdmin()!;

  const { data: diaries, error } = await admin
    .from('diaries')
    .select('id, slug, status, pin_length, published_at, updated_at')
    .eq('owner_id', creator.id)
    .order('updated_at', { ascending: false });

  if (error) {
    sendDbError(res, 'GET /api/creator/diaries', error, 'Could not load your diaries.');
    return;
  }

  const activeDiary = diaries?.[0] ?? null;
  if (!activeDiary) {
    res.json({ diaries: [], activeDiary: null, controls: null, sessions: [], messages: [] });
    return;
  }

  const [
    { data: controls, error: ctrlErr },
    { data: sessions, error: sessErr },
    { data: messages, error: msgErr },
    { data: configRow, error: cfgErr },
  ] = await Promise.all([
    admin
      .from('diary_runtime_controls')
      .select('diary_id, chat_enabled, ai_enabled, chat_mode, auto_react_enabled, updated_at')
      .eq('diary_id', activeDiary.id)
      .maybeSingle(),
    admin
      .from('diary_guest_sessions')
      .select(
        'id, diary_id, device_label, pin_verified, current_scene, last_seen_at, expires_at, revoked_at, created_at'
      )
      .eq('diary_id', activeDiary.id)
      .order('last_seen_at', { ascending: false })
      .limit(20),
    admin
      .from('diary_messages')
      .select(
        'id, diary_id, session_id, client_message_id, reply_to_id, sender_role, content, expression, scene_index, ai_handled_at, metadata, created_at'
      )
      .eq('diary_id', activeDiary.id)
      .order('created_at', { ascending: true })
      .limit(120),
    admin
      .from('diary_configs')
      .select('draft_data, published_data, version')
      .eq('diary_id', activeDiary.id)
      .maybeSingle(),
  ]);

  const workspaceErr = ctrlErr || sessErr || msgErr || cfgErr;
  if (workspaceErr) {
    sendDbError(
      res,
      'GET /api/creator/diaries (workspace details)',
      workspaceErr,
      'Could not load diary details (missing table permissions or schema).'
    );
    return;
  }

  const publishedObj = (configRow?.published_data ?? configRow?.draft_data ?? null) as Record<
    string,
    unknown
  > | null;

  const reactionSettings = extractReactionSettings(
    (configRow?.draft_data ?? configRow?.published_data ?? null) as Record<string, unknown> | null
  );
  const guestSessionEnabled = extractGuestSessionEnabled(
    (configRow?.draft_data ?? configRow?.published_data ?? null) as Record<string, unknown> | null
  );
  diaryOwnerCache.set(activeDiary.id, { ownerId: creator.id, expiresAt: Date.now() + META_CACHE_TTL_MS });
  setCachedReactionSettings(activeDiary.id, reactionSettings);
  setCachedGuestSessionEnabled(activeDiary.id, guestSessionEnabled);

  res.json({
    diaries,
    activeDiary,
    controls: controls ?? {
      diary_id: activeDiary.id,
      chat_enabled: true,
      ai_enabled: true,
      chat_mode: 'hybrid',
      auto_react_enabled: true,
    },
    sessions: sessions ?? [],
    messages: messages ?? [],
    draftData: configRow?.draft_data ?? null,
    version: configRow?.version ?? 1,
    openingState: computeOpeningState(publishedObj),
    reactionSettings,
    guestSessionEnabled,
    creatorRealtimeChannel: getCreatorTopic(activeDiary.id, creator.id),
  });
});

app.post('/api/creator/diaries', async (req: Request, res: Response) => {
  const creator = await requireCreator(req, res);
  if (!creator) return;
  const admin = getSupabaseAdmin()!;

  const draftData = req.body?.draftData as Partial<DiaryData> | undefined;
  if (!draftData || typeof draftData !== 'object') {
    res.status(400).json({ error: 'draftData object is required.' });
    return;
  }

  const rawSlug =
    typeof req.body?.slug === 'string' && req.body.slug.trim()
      ? req.body.slug
      : `${draftData.herName || 'birthday'}-diary-${creator.id.slice(0, 6)}`;
  const slug = sanitizeSlug(rawSlug);
  if (slug.length < 3) {
    res.status(400).json({ error: 'Slug must be at least 3 letters or numbers.' });
    return;
  }

  const pinLength = draftData.pinLength === 6 ? 6 : 4;
  const existingDiaryId = typeof req.body?.diaryId === 'string' ? req.body.diaryId : null;

  let diaryId = existingDiaryId;
  if (diaryId) {
    const { data: owned, error: ownedErr } = await admin
      .from('diaries')
      .select('id, owner_id')
      .eq('id', diaryId)
      .maybeSingle();
    if (ownedErr) {
      sendDbError(res, 'POST /api/creator/diaries (ownership lookup)', ownedErr, 'Could not verify diary ownership.');
      return;
    }
    if (!owned || owned.owner_id !== creator.id) {
      res.status(403).json({ error: 'Diary not found or not owned by you.' });
      return;
    }
    const { error: updErr } = await admin
      .from('diaries')
      .update({ slug, pin_length: pinLength })
      .eq('id', diaryId);
    if (updErr) {
      sendDbError(res, 'POST /api/creator/diaries (update slug)', updErr, 'Could not update diary slug (it may already be taken).');
      return;
    }
  } else {
    const { data: created, error: insErr } = await admin
      .from('diaries')
      .insert({
        owner_id: creator.id,
        slug,
        status: 'draft',
        pin_length: pinLength,
      })
      .select('id, slug, status, pin_length, published_at, updated_at')
      .single();

    if (insErr?.code === '23505') {
      // If the slug already belongs to this same authenticated creator (e.g. double-click
      // or stale UI state before GET /api/creator/diaries finished), reuse it instead of failing.
      const { data: existingBySlug, error: lookupErr } = await admin
        .from('diaries')
        .select('id, owner_id')
        .eq('slug', slug)
        .maybeSingle();
      if (lookupErr) {
        sendDbError(res, 'POST /api/creator/diaries (slug lookup)', lookupErr, 'Could not check existing diary slug.');
        return;
      }
      if (existingBySlug && existingBySlug.owner_id === creator.id) {
        const { error: reuseErr } = await admin
          .from('diaries')
          .update({ pin_length: pinLength })
          .eq('id', existingBySlug.id);
        if (reuseErr) {
          sendDbError(res, 'POST /api/creator/diaries (reuse update)', reuseErr, 'Could not update your existing diary.');
          return;
        }
        diaryId = existingBySlug.id;
      } else {
        sendDbError(res, 'POST /api/creator/diaries (duplicate slug)', insErr, 'This URL slug is already taken by another diary.');
        return;
      }
    } else if (insErr || !created) {
      sendDbError(res, 'POST /api/creator/diaries (insert)', insErr, 'Could not create diary.');
      return;
    } else {
      diaryId = created.id;
    }
  }

  const { data: existingCfg, error: cfgLookupErr } = await admin
    .from('diary_configs')
    .select('version, draft_data, published_data')
    .eq('diary_id', diaryId)
    .maybeSingle();
  if (cfgLookupErr) {
    sendDbError(res, 'POST /api/creator/diaries (config lookup)', cfgLookupErr, 'Diary row exists, but could not load diary_configs.');
    return;
  }

  const preservedReactionSettings = extractReactionSettings(
    (existingCfg?.draft_data ?? existingCfg?.published_data ?? null) as Record<string, unknown> | null
  );
  const preservedGuestSessionEnabled = extractGuestSessionEnabled(
    (existingCfg?.draft_data ?? existingCfg?.published_data ?? null) as Record<string, unknown> | null
  );
  const draftPayloadToSave = {
    ...(draftData as Record<string, unknown>),
    reactionSettings: preservedReactionSettings,
    guestSessionEnabled: preservedGuestSessionEnabled,
  };

  const { error: cfgUpsertErr } = await admin.from('diary_configs').upsert(
    {
      diary_id: diaryId,
      draft_data: draftPayloadToSave,
      version: (existingCfg?.version ?? 0) + 1,
    },
    { onConflict: 'diary_id' }
  );
  if (cfgUpsertErr) {
    sendDbError(res, 'POST /api/creator/diaries (config upsert)', cfgUpsertErr, 'Diary created, but could not save draft configuration.');
    return;
  }

  const { error: ctrlUpsertErr } = await admin.from('diary_runtime_controls').upsert(
    {
      diary_id: diaryId,
      chat_enabled: true,
      ai_enabled: true,
      chat_mode: 'hybrid',
      auto_react_enabled: true,
    },
    { onConflict: 'diary_id', ignoreDuplicates: true }
  );
  if (ctrlUpsertErr) {
    sendDbError(res, 'POST /api/creator/diaries (controls upsert)', ctrlUpsertErr, 'Diary saved, but could not initialize live controls.');
    return;
  }

  const { data: summary, error: summaryErr } = await admin
    .from('diaries')
    .select('id, slug, status, pin_length, published_at, updated_at')
    .eq('id', diaryId)
    .single();
  if (summaryErr || !summary) {
    sendDbError(res, 'POST /api/creator/diaries (summary)', summaryErr, 'Diary saved, but could not reload diary summary.');
    return;
  }

  res.json({ diary: summary });
});

app.post('/api/creator/diaries/:id/publish', async (req: Request, res: Response) => {
  const creator = await requireCreator(req, res);
  if (!creator) return;
  const admin = getSupabaseAdmin()!;
  const diaryId = req.params.id;

  const { data: diary } = await admin
    .from('diaries')
    .select('id, owner_id, slug, share_token_hash, pin_hash')
    .eq('id', diaryId)
    .maybeSingle();

  if (!diary || diary.owner_id !== creator.id) {
    res.status(404).json({ error: 'Diary not found.' });
    return;
  }

  const draftData = req.body?.draftData as Partial<DiaryData> | undefined;
  if (!draftData || typeof draftData !== 'object') {
    res.status(400).json({ error: 'draftData is required to publish.' });
    return;
  }

  const pinLength = draftData.pinLength === 6 ? 6 : 4;
  const cleanPin = String(draftData.pin ?? '').replace(/\D/g, '');
  if (cleanPin.length !== pinLength) {
    res.status(400).json({ error: `PIN must be exactly ${pinLength} digits before publishing.` });
    return;
  }

  const rotateInvite = Boolean(req.body?.rotateInvite);
  const rawInvite =
    rotateInvite || !diary.share_token_hash ? generateOpaqueToken(24) : null;

  const nextUpdate: Record<string, unknown> = {
    status: 'published',
    pin_length: pinLength,
    pin_hash: hashPin(cleanPin),
    published_at: new Date().toISOString(),
  };
  if (rawInvite) {
    nextUpdate.share_token_hash = hashLookupToken(rawInvite);
  }

  const { data: updatedDiary, error: diaryErr } = await admin
    .from('diaries')
    .update(nextUpdate)
    .eq('id', diaryId)
    .select('id, slug, status, pin_length, published_at, updated_at')
    .single();

  if (diaryErr || !updatedDiary) {
    sendDbError(res, 'POST /api/creator/diaries/:id/publish (update)', diaryErr, 'Failed to publish diary.');
    return;
  }

  const sanitizedSnapshot = sanitizePublishedDiary(draftData);
  const { data: cfgRow, error: cfgReadErr } = await admin
    .from('diary_configs')
    .select('version, draft_data, published_data')
    .eq('diary_id', diaryId)
    .maybeSingle();
  if (cfgReadErr) {
    sendDbError(res, 'POST /api/creator/diaries/:id/publish (config lookup)', cfgReadErr, 'Failed to read diary config version.');
    return;
  }

  const preservedReactionSettings = extractReactionSettings(
    (cfgRow?.draft_data ?? cfgRow?.published_data ?? null) as Record<string, unknown> | null
  );
  const preservedGuestSessionEnabled = extractGuestSessionEnabled(
    (cfgRow?.draft_data ?? cfgRow?.published_data ?? null) as Record<string, unknown> | null
  );
  const draftPayloadToSave = {
    ...(draftData as Record<string, unknown>),
    reactionSettings: preservedReactionSettings,
    guestSessionEnabled: preservedGuestSessionEnabled,
  };
  const publishedPayloadToSave = {
    ...(sanitizedSnapshot as Record<string, unknown>),
    reactionSettings: preservedReactionSettings,
    guestSessionEnabled: preservedGuestSessionEnabled,
  };

  const { error: cfgWriteErr } = await admin.from('diary_configs').upsert(
    {
      diary_id: diaryId,
      draft_data: draftPayloadToSave,
      published_data: publishedPayloadToSave,
      version: (cfgRow?.version ?? 0) + 1,
    },
    { onConflict: 'diary_id' }
  );
  if (cfgWriteErr) {
    sendDbError(res, 'POST /api/creator/diaries/:id/publish (config upsert)', cfgWriteErr, 'Published status updated, but failed to save published snapshot.');
    return;
  }

  invalidateDiaryCache(diaryId);
  diaryOwnerCache.set(diaryId, { ownerId: creator.id, expiresAt: Date.now() + META_CACHE_TTL_MS });
  setCachedReactionSettings(diaryId, preservedReactionSettings);
  setCachedGuestSessionEnabled(diaryId, preservedGuestSessionEnabled);

  void broadcastToActiveGuestSessions(diaryId, 'diary_updated', {
    version: (cfgRow?.version ?? 0) + 1,
    publishedAt: updatedDiary.published_at,
  });

  const baseUrl =
    process.env.APP_URL?.trim().replace(/\/$/, '') ||
    `${req.protocol}://${req.get('x-forwarded-host') || req.get('host')}`;

  res.json({
    diary: updatedDiary,
    inviteToken: rawInvite,
    shareUrl: rawInvite
      ? `${baseUrl}/?gift=${encodeURIComponent(updatedDiary.slug)}&invite=${encodeURIComponent(rawInvite)}`
      : null,
  });
});

app.patch('/api/creator/diaries/:id/controls', async (req: Request, res: Response) => {
  const creator = await requireCreator(req, res);
  if (!creator) return;
  const admin = getSupabaseAdmin()!;
  const diaryId = req.params.id;

  const ownerId = await getDiaryOwnerId(diaryId);
  if (ownerId !== creator.id) {
    res.status(404).json({ error: 'Diary not found.' });
    return;
  }

  const updates: Record<string, unknown> = { diary_id: diaryId };
  if (typeof req.body?.chat_enabled === 'boolean') updates.chat_enabled = req.body.chat_enabled;
  if (typeof req.body?.ai_enabled === 'boolean') updates.ai_enabled = req.body.ai_enabled;
  if (typeof req.body?.auto_react_enabled === 'boolean') {
    updates.auto_react_enabled = req.body.auto_react_enabled;
  }
  if (typeof req.body?.chat_mode === 'string') {
    if (!ALLOWED_CHAT_MODES.has(req.body.chat_mode)) {
      res.status(400).json({ error: 'Invalid chat_mode.' });
      return;
    }
    updates.chat_mode = req.body.chat_mode;
  }

  const { data: saved, error } = await admin
    .from('diary_runtime_controls')
    .upsert(updates, { onConflict: 'diary_id' })
    .select('diary_id, chat_enabled, ai_enabled, chat_mode, auto_react_enabled, updated_at')
    .single();

  if (error || !saved) {
    res.status(500).json({ error: 'Could not update live controls.' });
    return;
  }

  void broadcastToActiveGuestSessions(diaryId, 'runtime_controls', saved, null, creator.id);
  res.json({ controls: saved });
});

app.patch('/api/creator/diaries/:id/guest-session', async (req: Request, res: Response) => {
  const creator = await requireCreator(req, res);
  if (!creator) return;
  const admin = getSupabaseAdmin()!;
  const diaryId = req.params.id;

  const { data: diary, error: diaryErr } = await admin
    .from('diaries')
    .select('id, owner_id')
    .eq('id', diaryId)
    .maybeSingle();
  if (diaryErr) {
    sendDbError(res, 'PATCH /api/creator/diaries/:id/guest-session (lookup)', diaryErr, 'Could not verify diary ownership.');
    return;
  }
  if (!diary || diary.owner_id !== creator.id) {
    res.status(404).json({ error: 'Diary not found.' });
    return;
  }

  if (typeof req.body?.enabled !== 'boolean') {
    res.status(400).json({ error: 'enabled boolean is required.' });
    return;
  }
  const enabled = req.body.enabled;

  const { data: cfgRow, error: readErr } = await admin
    .from('diary_configs')
    .select('draft_data, published_data, version')
    .eq('diary_id', diaryId)
    .maybeSingle();
  if (readErr) {
    sendDbError(res, 'PATCH /api/creator/diaries/:id/guest-session (read)', readErr, 'Could not read guest session setting.');
    return;
  }

  const currentDraft = (cfgRow?.draft_data ?? {}) as Record<string, unknown>;
  const currentPublished = (cfgRow?.published_data ?? null) as Record<string, unknown> | null;

  const nextDraft = { ...currentDraft, guestSessionEnabled: enabled };
  const nextPublished = currentPublished
    ? { ...currentPublished, guestSessionEnabled: enabled }
    : null;

  const { error: saveErr } = await admin.from('diary_configs').upsert(
    {
      diary_id: diaryId,
      draft_data: nextDraft,
      ...(nextPublished ? { published_data: nextPublished } : {}),
      version: (cfgRow?.version ?? 0) + 1,
    },
    { onConflict: 'diary_id' }
  );
  if (saveErr) {
    sendDbError(res, 'PATCH /api/creator/diaries/:id/guest-session (save)', saveErr, 'Could not update guest session state.');
    return;
  }

  setCachedGuestSessionEnabled(diaryId, enabled);
  void broadcastToActiveGuestSessions(
    diaryId,
    'guest_session_state',
    { enabled },
    null,
    creator.id
  );

  res.json({ ok: true, guestSessionEnabled: enabled });
});

app.post('/api/creator/diaries/:id/messages', async (req: Request, res: Response) => {
  const creator = await requireCreator(req, res);
  if (!creator) return;
  const admin = getSupabaseAdmin()!;
  const diaryId = req.params.id;

  const ownerId = await getDiaryOwnerId(diaryId);
  if (ownerId !== creator.id) {
    res.status(404).json({ error: 'Diary not found.' });
    return;
  }

  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
  if (!content || content.length > MAX_CHAT_MESSAGE_LEN) {
    res.status(400).json({ error: 'Message must be between 1 and 1200 characters.' });
    return;
  }

  const expression =
    typeof req.body?.expression === 'string' && ALLOWED_EXPRESSIONS.has(req.body.expression)
      ? req.body.expression
      : 'happy';
  const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId : null;
  const replyToId = typeof req.body?.replyToId === 'string' ? req.body.replyToId : null;
  const clientMessageId =
    typeof req.body?.clientMessageId === 'string'
      ? req.body.clientMessageId.slice(0, 128)
      : null;

  const { data: inserted, error } = await admin
    .from('diary_messages')
    .insert({
      diary_id: diaryId,
      session_id: sessionId,
      reply_to_id: replyToId,
      client_message_id: clientMessageId,
      sender_role: 'creator',
      content,
      expression,
    })
    .select(
      'id, diary_id, session_id, client_message_id, reply_to_id, sender_role, content, expression, scene_index, ai_handled_at, metadata, created_at'
    )
    .single();

  if (error || !inserted) {
    res.status(500).json({ error: 'Could not send message.' });
    return;
  }

  // Broadcast immediately in parallel with marking the guest turn handled
  const broadcastPromise = broadcastToActiveGuestSessions(
    diaryId,
    'chat_message',
    { message: inserted },
    sessionId,
    creator.id
  );
  if (replyToId) {
    await Promise.all([
      broadcastPromise,
      admin
        .from('diary_messages')
        .update({ ai_handled_at: new Date().toISOString() })
        .eq('id', replyToId)
        .eq('diary_id', diaryId)
        .is('ai_handled_at', null),
    ]);
  } else {
    await broadcastPromise;
  }
  res.json({ message: inserted });
});

app.post('/api/creator/diaries/:id/ai-reply', async (req: Request, res: Response) => {
  const creator = await requireCreator(req, res);
  if (!creator) return;
  const admin = getSupabaseAdmin()!;
  const diaryId = req.params.id;

  const { data: diary } = await admin
    .from('diaries')
    .select('id, owner_id')
    .eq('id', diaryId)
    .maybeSingle();
  if (!diary || diary.owner_id !== creator.id) {
    res.status(404).json({ error: 'Diary not found.' });
    return;
  }

  const replyToId = typeof req.body?.replyToId === 'string' ? req.body.replyToId : '';
  if (!replyToId) {
    res.status(400).json({ error: 'replyToId is required.' });
    return;
  }

  // Atomically claim the guest turn so AI replies cannot duplicate
  const { data: targetMsg } = await admin
    .from('diary_messages')
    .update({ ai_handled_at: new Date().toISOString() })
    .eq('id', replyToId)
    .eq('diary_id', diaryId)
    .eq('sender_role', 'guest')
    .is('ai_handled_at', null)
    .select('id, content, session_id, scene_index')
    .maybeSingle();

  if (!targetMsg) {
    res.status(409).json({ error: 'This guest message was already replied to.' });
    return;
  }

  const [{ data: cfgRow }, { data: recentRows }] = await Promise.all([
    admin.from('diary_configs').select('published_data, draft_data').eq('diary_id', diaryId).maybeSingle(),
    admin
      .from('diary_messages')
      .select('sender_role, content')
      .eq('diary_id', diaryId)
      .order('created_at', { ascending: false })
      .limit(MAX_CONVERSATION_TURNS),
  ]);

  try {
    const aiResult = await generateShinchanReply({
      diaryData: (cfgRow?.published_data ?? cfgRow?.draft_data ?? {}) as Partial<DiaryData>,
      sceneIndex: targetMsg.scene_index ?? 0,
      history: (recentRows ?? []).reverse(),
      latestUserMessage: targetMsg.content,
    });

    const { data: savedAi } = await admin
      .from('diary_messages')
      .insert({
        diary_id: diaryId,
        session_id: targetMsg.session_id,
        reply_to_id: targetMsg.id,
        sender_role: 'ai',
        content: aiResult.reply,
        expression: aiResult.expression,
        scene_index: targetMsg.scene_index,
      })
      .select(
        'id, diary_id, session_id, client_message_id, reply_to_id, sender_role, content, expression, scene_index, ai_handled_at, metadata, created_at'
      )
      .single();

    if (savedAi) {
      await broadcastToActiveGuestSessions(
        diaryId,
        'chat_message',
        { message: savedAi },
        targetMsg.session_id,
        creator.id
      );
    }

    res.json({ message: savedAi });
  } catch (err) {
    // Release claim if AI call failed so creator can retry or reply manually
    await admin
      .from('diary_messages')
      .update({ ai_handled_at: null })
      .eq('id', targetMsg.id)
      .eq('diary_id', diaryId);

    const status = (err as { status?: number })?.status ?? 502;
    res.status(status).json({
      error: err instanceof Error ? err.message : 'Unable to generate AI reply.',
    });
  }
});

app.post('/api/creator/diaries/:id/reactions', async (req: Request, res: Response) => {
  const creator = await requireCreator(req, res);
  if (!creator) return;
  const admin = getSupabaseAdmin()!;
  const diaryId = req.params.id;

  const { data: diary } = await admin
    .from('diaries')
    .select('id, owner_id')
    .eq('id', diaryId)
    .maybeSingle();
  if (!diary || diary.owner_id !== creator.id) {
    res.status(404).json({ error: 'Diary not found.' });
    return;
  }

  const expression = typeof req.body?.expression === 'string' ? req.body.expression : '';
  if (!ALLOWED_EXPRESSIONS.has(expression)) {
    res.status(400).json({ error: 'Invalid mascot expression.' });
    return;
  }
  const message =
    typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 300) : null;
  const popCracker = Boolean(req.body?.popCracker);
  const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId : null;

  const { data: eventRow, error } = await admin
    .from('diary_mascot_events')
    .insert({
      diary_id: diaryId,
      session_id: sessionId,
      triggered_by: 'creator',
      expression,
      message: message || null,
      pop_cracker: popCracker,
    })
    .select('id, diary_id, session_id, triggered_by, expression, message, pop_cracker, created_at')
    .single();

  if (error || !eventRow) {
    res.status(500).json({ error: 'Could not trigger mascot reaction.' });
    return;
  }

  void broadcastToActiveGuestSessions(diaryId, 'mascot_event', { event: eventRow }, sessionId);
  res.json({ event: eventRow });
});

app.post('/api/creator/diaries/:id/emoji-reaction', async (req: Request, res: Response) => {
  const creator = await requireCreator(req, res);
  if (!creator) return;
  const admin = getSupabaseAdmin()!;
  const diaryId = req.params.id;

  if (!emojiReactionRateLimiter(`${creator.id}:${diaryId}`)) {
    res.status(429).json({ error: 'Whoa, slow down a tiny bit — wait a moment before sending more reactions.' });
    return;
  }

  const ownerId = await getDiaryOwnerId(diaryId);
  if (ownerId !== creator.id) {
    res.status(404).json({ error: 'Diary not found.' });
    return;
  }

  const emoji = typeof req.body?.emoji === 'string' ? req.body.emoji.trim() : '';
  if (!ALLOWED_EMOJI_REACTIONS.has(emoji)) {
    res.status(400).json({ error: 'Unsupported emoji reaction.' });
    return;
  }

  const mode =
    typeof req.body?.mode === 'string' && ALLOWED_REACTION_MODES.has(req.body.mode)
      ? (req.body.mode as 'quick' | 'storm' | 'message')
      : 'quick';

  const settings = await getCachedReactionSettings(diaryId);

  if (!settings.enabled) {
    res.status(409).json({ error: 'Guest emoji reactions are currently turned off. Enable them to send.' });
    return;
  }

  const intensity =
    typeof req.body?.intensity === 'string' && ALLOWED_REACTION_INTENSITIES.has(req.body.intensity)
      ? (req.body.intensity as 'subtle' | 'normal' | 'crazy')
      : settings.intensity;

  const rawMessage =
    typeof req.body?.message === 'string'
      ? req.body.message.replace(/[\r\n\t]+/g, ' ').trim().slice(0, MAX_EMOJI_MESSAGE_LEN)
      : '';
  const message = mode === 'message' && rawMessage.length > 0 ? rawMessage : null;
  const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId : null;
  const clientEventId =
    typeof req.body?.clientEventId === 'string' && /^[a-zA-Z0-9_-]{4,80}$/.test(req.body.clientEventId)
      ? req.body.clientEventId
      : crypto.randomUUID();

  const reaction = {
    id: clientEventId,
    diaryId,
    emoji,
    mode,
    intensity,
    message,
    createdAt: new Date().toISOString(),
  };

  const deliveredSessions = await broadcastToActiveGuestSessions(
    diaryId,
    'emoji_reaction',
    { reaction },
    sessionId
  );

  emitActivityToCreator(
    diaryId,
    {
      kind: 'reaction_sent',
      sessionId,
      summary: message ? `Sent ${emoji} "${message}"` : `Sent ${emoji} (${mode})`,
    },
    creator.id
  );

  res.json({ ok: true, reaction, deliveredSessions });
});

app.patch('/api/creator/diaries/:id/emoji-settings', async (req: Request, res: Response) => {
  const creator = await requireCreator(req, res);
  if (!creator) return;
  const admin = getSupabaseAdmin()!;
  const diaryId = req.params.id;

  const { data: diary } = await admin
    .from('diaries')
    .select('id, owner_id')
    .eq('id', diaryId)
    .maybeSingle();
  if (!diary || diary.owner_id !== creator.id) {
    res.status(404).json({ error: 'Diary not found.' });
    return;
  }

  const { data: cfgRow, error: readErr } = await admin
    .from('diary_configs')
    .select('draft_data, published_data, version')
    .eq('diary_id', diaryId)
    .maybeSingle();
  if (readErr) {
    sendDbError(res, 'PATCH /api/creator/diaries/:id/emoji-settings (read)', readErr, 'Could not read reaction settings.');
    return;
  }

  const currentDraft = (cfgRow?.draft_data ?? {}) as Record<string, unknown>;
  const currentPublished = (cfgRow?.published_data ?? null) as Record<string, unknown> | null;
  const current = extractReactionSettings(currentDraft);

  const nextSettings: ReactionSettingsRecord = {
    enabled: typeof req.body?.enabled === 'boolean' ? req.body.enabled : current.enabled,
    intensity:
      typeof req.body?.intensity === 'string' && ALLOWED_REACTION_INTENSITIES.has(req.body.intensity)
        ? (req.body.intensity as 'subtle' | 'normal' | 'crazy')
        : current.intensity,
  };

  const nextDraft = { ...currentDraft, reactionSettings: nextSettings };
  const nextPublished = currentPublished
    ? { ...currentPublished, reactionSettings: nextSettings }
    : null;

  const { error: saveErr } = await admin.from('diary_configs').upsert(
    {
      diary_id: diaryId,
      draft_data: nextDraft,
      ...(nextPublished ? { published_data: nextPublished } : {}),
      version: (cfgRow?.version ?? 0) + 1,
    },
    { onConflict: 'diary_id' }
  );
  if (saveErr) {
    sendDbError(res, 'PATCH /api/creator/diaries/:id/emoji-settings (save)', saveErr, 'Could not save reaction settings.');
    return;
  }

  setCachedReactionSettings(diaryId, nextSettings);
  void broadcastToActiveGuestSessions(diaryId, 'reaction_settings', {
    reactionSettings: nextSettings,
  }, null, creator.id);

  res.json({ ok: true, reactionSettings: nextSettings });
});

app.post(
  '/api/creator/diaries/:id/sessions/:sessionId/resume-code',
  async (req: Request, res: Response) => {
    const creator = await requireCreator(req, res);
    if (!creator) return;
    const admin = getSupabaseAdmin()!;
    const { id: diaryId, sessionId } = req.params;

    const { data: diary } = await admin
      .from('diaries')
      .select('id, owner_id')
      .eq('id', diaryId)
      .maybeSingle();
    if (!diary || diary.owner_id !== creator.id) {
      res.status(404).json({ error: 'Diary not found.' });
      return;
    }

    const code = generateResumeCode();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const { error } = await admin
      .from('diary_guest_sessions')
      .update({
        resume_code_hash: hashLookupToken(code),
        resume_code_expires_at: expiresAt,
      })
      .eq('id', sessionId)
      .eq('diary_id', diaryId)
      .is('revoked_at', null);

    if (error) {
      res.status(500).json({ error: 'Could not create recovery code.' });
      return;
    }

    res.json({ resumeCode: code, expiresAt });
  }
);

app.post(
  '/api/creator/diaries/:id/sessions/:sessionId/revoke',
  async (req: Request, res: Response) => {
    const creator = await requireCreator(req, res);
    if (!creator) return;
    const admin = getSupabaseAdmin()!;
    const { id: diaryId, sessionId } = req.params;

    const { data: diary } = await admin
      .from('diaries')
      .select('id, owner_id')
      .eq('id', diaryId)
      .maybeSingle();
    if (!diary || diary.owner_id !== creator.id) {
      res.status(404).json({ error: 'Diary not found.' });
      return;
    }

    await admin
      .from('diary_guest_sessions')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', sessionId)
      .eq('diary_id', diaryId);

    activeSessionsCache.delete(diaryId);
    void broadcastToActiveGuestSessions(diaryId, 'session_revoked', { sessionId }, sessionId);
    res.json({ ok: true });
  }
);

let audioBucketEnsured = false;

async function ensureAudioBucket(): Promise<{ ok: boolean; error?: string }> {
  const admin = getSupabaseAdmin();
  if (!admin) return { ok: false, error: 'Supabase is not configured.' };
  if (audioBucketEnsured) return { ok: true };

  const { data: buckets, error: listErr } = await admin.storage.listBuckets();
  if (listErr) {
    return { ok: false, error: listErr.message };
  }
  const exists = (buckets ?? []).some((b) => b.name === SUPABASE_AUDIO_BUCKET);
  if (exists) {
    audioBucketEnsured = true;
    return { ok: true };
  }

  const { error: createErr } = await admin.storage.createBucket(SUPABASE_AUDIO_BUCKET, {
    public: true,
    fileSizeLimit: MAX_AUDIO_UPLOAD_BYTES,
    allowedMimeTypes: Object.keys(ALLOWED_AUDIO_EXT_BY_MIME),
  });
  if (createErr && !/already exists/i.test(createErr.message)) {
    return { ok: false, error: createErr.message };
  }
  audioBucketEnsured = true;
  return { ok: true };
}

app.post(
  '/api/creator/diaries/:id/audio-upload',
  express.raw({ type: ['audio/*', 'application/octet-stream'], limit: '12mb' }),
  async (req: Request, res: Response) => {
    const creator = await requireCreator(req, res);
    if (!creator) return;
    const admin = getSupabaseAdmin()!;
    const diaryId = String(req.params.id || '').trim();

    if (!/^[a-zA-Z0-9_-]{8,80}$/.test(diaryId)) {
      res.status(400).json({ error: 'Invalid diary identifier.' });
      return;
    }

    if (!audioUploadRateLimiter(`${creator.id}:audio`)) {
      res.status(429).json({ error: 'Too many audio uploads. Please wait a moment and retry.' });
      return;
    }

    const { data: diary } = await admin
      .from('diaries')
      .select('id, owner_id')
      .eq('id', diaryId)
      .maybeSingle();
    if (!diary || diary.owner_id !== creator.id) {
      res.status(404).json({ error: 'Diary not found.' });
      return;
    }

    const kind = String(req.get('x-audio-kind') || '').trim();
    if (!ALLOWED_AUDIO_KINDS.has(kind)) {
      res.status(400).json({ error: 'Invalid audio type. Use voice, soundtrack, or birthday_song.' });
      return;
    }

    const rawHeaderName = req.get('x-file-name') || 'audio-clip';
    let decodedName = rawHeaderName;
    try {
      decodedName = decodeURIComponent(rawHeaderName);
    } catch {
      decodedName = rawHeaderName;
    }
    const cleanName = decodedName.replace(/[\r\n\t\\/:*?"<>|]+/g, ' ').trim().slice(0, 120) || 'audio-clip';
    const rawContentType = (req.get('content-type') || '').split(';')[0].trim().toLowerCase();

    const extFromName = path.extname(cleanName).replace(/^\./, '').toLowerCase();
    const ext =
      ALLOWED_AUDIO_EXT_BY_MIME[rawContentType] ||
      (ALLOWED_AUDIO_EXTENSIONS.has(extFromName) ? extFromName : '');

    if (!ext) {
      res.status(400).json({ error: 'Unsupported audio format. Please upload MP3, WAV, M4A, AAC, OGG, or WebM.' });
      return;
    }

    const bodyBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (bodyBuf.length === 0) {
      res.status(400).json({ error: 'Uploaded audio file is empty.' });
      return;
    }
    if (bodyBuf.length > MAX_AUDIO_UPLOAD_BYTES) {
      res.status(413).json({ error: 'Audio file must be 12 MB or smaller.' });
      return;
    }

    const bucketStatus = await ensureAudioBucket();
    if (!bucketStatus.ok) {
      console.error('[API] Supabase audio bucket error:', bucketStatus.error);
      res.status(500).json({ error: `Could not prepare audio storage bucket (${bucketStatus.error}).` });
      return;
    }

    const storageMime = ALLOWED_AUDIO_EXT_BY_MIME[rawContentType]
      ? rawContentType
      : ext === 'mp3'
      ? 'audio/mpeg'
      : ext === 'm4a'
      ? 'audio/mp4'
      : `audio/${ext}`;

    const objectPath = `${diaryId}/${kind}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const { error: uploadErr } = await admin.storage
      .from(SUPABASE_AUDIO_BUCKET)
      .upload(objectPath, bodyBuf, {
        contentType: storageMime,
        upsert: false,
        cacheControl: '31536000',
      });

    if (uploadErr) {
      console.error('[API] Audio upload failed:', uploadErr.message);
      res.status(500).json({ error: `Could not save audio file (${uploadErr.message}).` });
      return;
    }

    const { data: pubData } = admin.storage
      .from(SUPABASE_AUDIO_BUCKET)
      .getPublicUrl(objectPath);

    res.json({
      ok: true,
      url: pubData.publicUrl,
      path: objectPath,
      name: cleanName,
    });
  }
);

app.delete('/api/creator/diaries/:id/audio', async (req: Request, res: Response) => {
  const creator = await requireCreator(req, res);
  if (!creator) return;
  const admin = getSupabaseAdmin()!;
  const diaryId = String(req.params.id || '').trim();

  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(diaryId)) {
    res.status(400).json({ error: 'Invalid diary identifier.' });
    return;
  }

  const { data: diary } = await admin
    .from('diaries')
    .select('id, owner_id')
    .eq('id', diaryId)
    .maybeSingle();
  if (!diary || diary.owner_id !== creator.id) {
    res.status(404).json({ error: 'Diary not found.' });
    return;
  }

  const objectPath = typeof req.body?.path === 'string' ? req.body.path.trim() : '';
  if (
    !objectPath ||
    objectPath.includes('..') ||
    !objectPath.startsWith(`${diaryId}/`)
  ) {
    res.status(400).json({ error: 'Invalid audio file path.' });
    return;
  }

  const { error: rmErr } = await admin.storage
    .from(SUPABASE_AUDIO_BUCKET)
    .remove([objectPath]);
  if (rmErr) {
    console.warn('[API] Audio delete warning:', rmErr.message);
  }
  res.json({ ok: true });
});

// ----------------------------------------------------------------------------
// Guest API routes (invite token + scrypt PIN + opaque hashed session token)
// ----------------------------------------------------------------------------
app.post('/api/guest/session', async (req: Request, res: Response) => {
  const admin = getSupabaseAdmin();
  if (!admin) {
    res.status(503).json({
      error: 'Live cloud sessions are not configured yet.',
      code: 'SUPABASE_NOT_CONFIGURED',
    });
    return;
  }

  const slug = typeof req.body?.slug === 'string' ? sanitizeSlug(req.body.slug) : '';
  const inviteToken = typeof req.body?.inviteToken === 'string' ? req.body.inviteToken.trim() : '';
  const resumeCode = typeof req.body?.resumeCode === 'string' ? req.body.resumeCode.trim().toUpperCase() : '';
  const deviceLabel = typeof req.body?.deviceLabel === 'string' ? req.body.deviceLabel.trim().slice(0, 120) : null;

  if (!slug) {
    res.status(400).json({ error: 'Diary link is missing a valid slug.' });
    return;
  }

  // 1. Try existing valid session cookie/bearer
  let resolved = await resolveGuestSession(req, slug);
  let issuedToken: string | null = null;

  if (resolved) {
    const gate = evaluateGuestAccessGate(await getCachedGuestSessionEnabled(resolved.diary.id));
    if (!gate.allowed) {
      res.status(gate.status).json(gate.body);
      return;
    }
  }

  // 2. Try cross-device recovery code
  if (!resolved && resumeCode) {
    const { data: diary } = await admin
      .from('diaries')
      .select('id, slug, status, pin_length, pin_hash')
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle();

    if (diary) {
      const gate = evaluateGuestAccessGate(await getCachedGuestSessionEnabled(diary.id));
      if (!gate.allowed) {
        res.status(gate.status).json(gate.body);
        return;
      }

      const codeHash = hashLookupToken(resumeCode);
      const { data: matched } = await admin
        .from('diary_guest_sessions')
        .select(
          'id, diary_id, pin_verified, failed_pin_attempts, locked_until, current_scene, expires_at, revoked_at, resume_code_expires_at'
        )
        .eq('diary_id', diary.id)
        .eq('resume_code_hash', codeHash)
        .is('revoked_at', null)
        .maybeSingle();

      if (
        matched &&
        (!matched.resume_code_expires_at ||
          new Date(matched.resume_code_expires_at).getTime() > Date.now())
      ) {
        issuedToken = generateOpaqueToken(32);
        await admin
          .from('diary_guest_sessions')
          .update({
            session_token_hash: hashLookupToken(issuedToken),
            resume_code_hash: null,
            resume_code_expires_at: null,
            last_seen_at: new Date().toISOString(),
            device_label: deviceLabel,
          })
          .eq('id', matched.id);

        setGuestSessionCookie(res, GUEST_COOKIE_NAME, issuedToken);
        activeSessionsCache.delete(diary.id);
        emitActivityToCreator(diary.id, {
          kind: 'recovered',
          sessionId: matched.id,
          sceneIndex: matched.current_scene,
          summary: 'Guest reconnected from another device',
          sessionPatch: {
            id: matched.id,
            diary_id: diary.id,
            device_label: deviceLabel,
            pin_verified: matched.pin_verified,
            current_scene: matched.current_scene,
            last_seen_at: new Date().toISOString(),
            expires_at: matched.expires_at,
            revoked_at: null,
          },
        });
        resolved = {
          session: matched as VerifiedGuestSession,
          diary: {
            id: diary.id,
            slug: diary.slug,
            status: diary.status,
            pin_length: diary.pin_length === 6 ? 6 : 4,
            pin_hash: diary.pin_hash,
          },
        };
      } else {
        res.status(401).json({ error: 'Recovery code is invalid or expired.' });
        return;
      }
    }
  }

  // 3. Create new session from valid invite token
  if (!resolved && inviteToken) {
    const { data: diary } = await admin
      .from('diaries')
      .select('id, slug, status, pin_length, pin_hash, share_token_hash')
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle();

    if (!diary || !diary.share_token_hash) {
      res.status(404).json({ error: 'This birthday diary link is unavailable.' });
      return;
    }

    if (hashLookupToken(inviteToken) !== diary.share_token_hash) {
      res.status(403).json({ error: 'This invite link is invalid or has been rotated.' });
      return;
    }

    const gate = evaluateGuestAccessGate(await getCachedGuestSessionEnabled(diary.id));
    if (!gate.allowed) {
      res.status(gate.status).json(gate.body);
      return;
    }

    issuedToken = generateOpaqueToken(32);
    const { data: created, error } = await admin
      .from('diary_guest_sessions')
      .insert({
        diary_id: diary.id,
        session_token_hash: hashLookupToken(issuedToken),
        device_label: deviceLabel,
        pin_verified: false,
        current_scene: 0,
      })
      .select(
        'id, diary_id, pin_verified, failed_pin_attempts, locked_until, current_scene, expires_at, revoked_at'
      )
      .single();

    if (error || !created) {
      res.status(500).json({ error: 'Could not start guest session.' });
      return;
    }

    setGuestSessionCookie(res, GUEST_COOKIE_NAME, issuedToken);
    activeSessionsCache.delete(diary.id);
    emitActivityToCreator(diary.id, {
      kind: 'joined',
      sessionId: created.id,
      sceneIndex: 0,
      summary: 'Guest opened the birthday diary link',
      sessionPatch: {
        id: created.id,
        diary_id: diary.id,
        device_label: deviceLabel,
        pin_verified: false,
        current_scene: 0,
        last_seen_at: new Date().toISOString(),
        expires_at: created.expires_at,
        revoked_at: null,
        created_at: new Date().toISOString(),
      },
    });
    resolved = {
      session: created as VerifiedGuestSession,
      diary: {
        id: diary.id,
        slug: diary.slug,
        status: diary.status,
        pin_length: diary.pin_length === 6 ? 6 : 4,
        pin_hash: diary.pin_hash,
      },
    };
  }

  if (!resolved) {
    // Also block direct URL visits cleanly when the published diary is paused
    const { data: publishedDiary } = await admin
      .from('diaries')
      .select('id')
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle();
    if (publishedDiary) {
      const gate = evaluateGuestAccessGate(await getCachedGuestSessionEnabled(publishedDiary.id));
      if (!gate.allowed) {
        res.status(gate.status).json(gate.body);
        return;
      }
    }
    res.status(401).json({ error: 'A valid invite link or recovery code is required.' });
    return;
  }

  const [{ data: cfg }, { data: controls }] = await Promise.all([
    admin
      .from('diary_configs')
      .select('published_data')
      .eq('diary_id', resolved.diary.id)
      .maybeSingle(),
    admin
      .from('diary_runtime_controls')
      .select('diary_id, chat_enabled, ai_enabled, chat_mode, auto_react_enabled, updated_at')
      .eq('diary_id', resolved.diary.id)
      .maybeSingle(),
  ]);

  const rawPublished = (cfg?.published_data ?? null) as Record<string, unknown> | null;
  const nowMs = Date.now();
  const openingState = computeOpeningState(rawPublished, nowMs);
  const canReadMessages = resolved.session.pin_verified || !openingState.isOpened;

  const { data: messages } = canReadMessages
    ? await admin
        .from('diary_messages')
        .select(
          'id, diary_id, session_id, client_message_id, reply_to_id, sender_role, content, expression, scene_index, ai_handled_at, metadata, created_at'
        )
        .eq('diary_id', resolved.diary.id)
        .order('created_at', { ascending: true })
        .limit(100)
    : { data: [] };

  const channelKey = deriveGuestChannelKey(resolved.diary.id, resolved.session.id);

  res.json({
    diaryId: resolved.diary.id,
    slug: resolved.diary.slug,
    pinLength: resolved.diary.pin_length,
    sessionId: resolved.session.id,
    sessionToken: issuedToken ?? undefined,
    pinVerified: resolved.session.pin_verified,
    currentScene: resolved.session.current_scene,
    realtimeChannel: `diary:${resolved.diary.id}:guest:${channelKey}`,
    publishedData:
      resolved.session.pin_verified && openingState.isOpened
        ? rawPublished
        : buildLockOnlySnapshot(rawPublished),
    controls: controls ?? {
      diary_id: resolved.diary.id,
      chat_enabled: true,
      ai_enabled: true,
      chat_mode: 'hybrid',
      auto_react_enabled: true,
    },
    messages: messages ?? [],
    serverNow: new Date(nowMs).toISOString(),
    openingState,
    reactionSettings: extractReactionSettings(rawPublished),
    guestSessionEnabled: true,
  });
});

app.post('/api/creator/diaries/:id/opening', async (req: Request, res: Response) => {
  const creator = await requireCreator(req, res);
  if (!creator) return;
  const admin = getSupabaseAdmin()!;
  const diaryId = req.params.id;

  const { data: diary, error: diaryErr } = await admin
    .from('diaries')
    .select('id, owner_id')
    .eq('id', diaryId)
    .maybeSingle();
  if (diaryErr) {
    sendDbError(res, 'POST /api/creator/diaries/:id/opening (lookup)', diaryErr, 'Could not verify diary ownership.');
    return;
  }
  if (!diary || diary.owner_id !== creator.id) {
    res.status(404).json({ error: 'Diary not found.' });
    return;
  }

  const { data: cfgRow, error: cfgErr } = await admin
    .from('diary_configs')
    .select('draft_data, published_data, version')
    .eq('diary_id', diaryId)
    .maybeSingle();
  if (cfgErr) {
    sendDbError(res, 'POST /api/creator/diaries/:id/opening (config read)', cfgErr, 'Could not read diary config.');
    return;
  }

  const currentDraft = (cfgRow?.draft_data ?? {}) as Record<string, unknown>;
  const currentPublished = (cfgRow?.published_data ?? null) as Record<string, unknown> | null;
  const patchCountdown: Record<string, unknown> = {};

  if (typeof req.body?.enabled === 'boolean') patchCountdown.enabled = req.body.enabled;
  if (typeof req.body?.openDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.openDate)) {
    patchCountdown.openDate = req.body.openDate;
  }
  if (typeof req.body?.openTime === 'string' && /^\d{2}:\d{2}/.test(req.body.openTime)) {
    patchCountdown.openTime = req.body.openTime.slice(0, 5);
  }
  if (typeof req.body?.timezone === 'string' && req.body.timezone.trim()) {
    patchCountdown.timezone = req.body.timezone.trim();
  }
  if (
    req.body?.manualOverride === 'auto' ||
    req.body?.manualOverride === 'open' ||
    req.body?.manualOverride === 'closed'
  ) {
    patchCountdown.manualOverride = req.body.manualOverride;
  }
  if (typeof req.body?.countdownChatEnabled === 'boolean') {
    patchCountdown.countdownChatEnabled = req.body.countdownChatEnabled;
  }

  const nextDraft = {
    ...currentDraft,
    countdown: {
      ...((currentDraft.countdown && typeof currentDraft.countdown === 'object'
        ? currentDraft.countdown
        : {}) as Record<string, unknown>),
      ...patchCountdown,
    },
  };

  const nextPublished = currentPublished
    ? {
        ...currentPublished,
        countdown: {
          ...((currentPublished.countdown && typeof currentPublished.countdown === 'object'
            ? currentPublished.countdown
            : {}) as Record<string, unknown>),
          ...patchCountdown,
        },
      }
    : null;

  const { error: saveErr } = await admin.from('diary_configs').upsert(
    {
      diary_id: diaryId,
      draft_data: nextDraft,
      ...(nextPublished ? { published_data: nextPublished } : {}),
      version: (cfgRow?.version ?? 0) + 1,
    },
    { onConflict: 'diary_id' }
  );
  if (saveErr) {
    sendDbError(res, 'POST /api/creator/diaries/:id/opening (save)', saveErr, 'Could not update opening controls.');
    return;
  }

  const nowMs = Date.now();
  invalidateDiaryCache(diaryId);
  setCachedOpeningCountdown(diaryId, nextPublished ?? nextDraft);
  const openingState = computeOpeningState(nextPublished ?? nextDraft, nowMs);
  void broadcastToActiveGuestSessions(diaryId, 'opening_state', {
    serverNow: new Date(nowMs).toISOString(),
    openingState,
  });

  res.json({
    ok: true,
    serverNow: new Date(nowMs).toISOString(),
    openingState,
  });
});

app.post('/api/guest/unlock', async (req: Request, res: Response) => {
  if (!verifyMutationOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    res.status(503).json({ error: 'Live sessions are not configured.' });
    return;
  }

  const resolved = await resolveGuestSession(req);
  if (!resolved) {
    res.status(401).json({ error: 'Guest session expired or missing.' });
    return;
  }

  const unlockGate = evaluateGuestAccessGate(await getCachedGuestSessionEnabled(resolved.diary.id));
  if (!unlockGate.allowed) {
    res.status(unlockGate.status).json(unlockGate.body);
    return;
  }

  const { data: openCfg } = await admin
    .from('diary_configs')
    .select('published_data')
    .eq('diary_id', resolved.diary.id)
    .maybeSingle();
  const openingState = computeOpeningState(
    (openCfg?.published_data ?? null) as Record<string, unknown> | null
  );
  if (!openingState.isOpened) {
    res.status(403).json({
      error: "This birthday diary hasn't opened yet. Wait for the countdown!",
      code: 'DIARY_NOT_OPEN',
      openingState,
    });
    return;
  }

  if (!pinRateLimiter(`pin:${resolved.session.id}`)) {
    res.status(429).json({ error: 'Too many PIN tries. Please pause for a minute.' });
    return;
  }

  if (
    resolved.session.locked_until &&
    new Date(resolved.session.locked_until).getTime() > Date.now()
  ) {
    res.status(429).json({ error: 'Too many wrong tries. Wait a few minutes and try again.' });
    return;
  }

  const submittedPin = typeof req.body?.pin === 'string' ? req.body.pin.replace(/\D/g, '') : '';
  if (submittedPin.length !== resolved.diary.pin_length) {
    res.status(400).json({ error: `Enter all ${resolved.diary.pin_length} digits.` });
    return;
  }

  const valid = verifyPin(submittedPin, resolved.diary.pin_hash);
  if (!valid) {
    const nextAttempts = (resolved.session.failed_pin_attempts ?? 0) + 1;
    const lockedUntil =
      nextAttempts >= 8 ? new Date(Date.now() + 5 * 60_000).toISOString() : null;
    await admin
      .from('diary_guest_sessions')
      .update({
        failed_pin_attempts: nextAttempts,
        locked_until: lockedUntil,
        last_seen_at: new Date().toISOString(),
      })
      .eq('id', resolved.session.id);

    res.status(401).json({ error: 'Incorrect PIN.', failedAttempts: nextAttempts });
    return;
  }

  await admin
    .from('diary_guest_sessions')
    .update({
      pin_verified: true,
      failed_pin_attempts: 0,
      locked_until: null,
      last_seen_at: new Date().toISOString(),
    })
    .eq('id', resolved.session.id);

  emitActivityToCreator(resolved.diary.id, {
    kind: 'unlocked',
    sessionId: resolved.session.id,
    sceneIndex: 1,
    summary: 'Unlocked the brass clasp',
    sessionPatch: {
      id: resolved.session.id,
      pin_verified: true,
      current_scene: Math.max(1, resolved.session.current_scene),
      last_seen_at: new Date().toISOString(),
    },
  });

  const [{ data: cfg }, { data: messages }, { data: controls }] = await Promise.all([
    admin.from('diary_configs').select('published_data').eq('diary_id', resolved.diary.id).maybeSingle(),
    admin
      .from('diary_messages')
      .select(
        'id, diary_id, session_id, client_message_id, reply_to_id, sender_role, content, expression, scene_index, ai_handled_at, metadata, created_at'
      )
      .eq('diary_id', resolved.diary.id)
      .order('created_at', { ascending: true })
      .limit(100),
    admin
      .from('diary_runtime_controls')
      .select('diary_id, chat_enabled, ai_enabled, chat_mode, auto_react_enabled, updated_at')
      .eq('diary_id', resolved.diary.id)
      .maybeSingle(),
  ]);

  res.json({
    ok: true,
    publishedData: cfg?.published_data ?? null,
    messages: messages ?? [],
    controls: controls ?? null,
  });
});

app.get('/api/guest/bootstrap', async (req: Request, res: Response) => {
  const admin = getSupabaseAdmin();
  if (!admin) {
    res.status(503).json({ error: 'Live sessions are not configured.' });
    return;
  }

  const resolved = await resolveGuestSession(req);
  if (!resolved) {
    clearGuestSessionCookie(res, GUEST_COOKIE_NAME);
    res.status(401).json({ error: 'Guest session expired or revoked.' });
    return;
  }

  const bootstrapGate = evaluateGuestAccessGate(await getCachedGuestSessionEnabled(resolved.diary.id));
  if (!bootstrapGate.allowed) {
    res.status(bootstrapGate.status).json(bootstrapGate.body);
    return;
  }

  const since = typeof req.query.since === 'string' ? req.query.since : null;
  let msgQuery = admin
    .from('diary_messages')
    .select(
      'id, diary_id, session_id, client_message_id, reply_to_id, sender_role, content, expression, scene_index, ai_handled_at, metadata, created_at'
    )
    .eq('diary_id', resolved.diary.id)
    .order('created_at', { ascending: true })
    .limit(100);
  if (since) msgQuery = msgQuery.gt('created_at', since);

  const [{ data: controls }, { data: cfg }] = await Promise.all([
    admin
      .from('diary_runtime_controls')
      .select('diary_id, chat_enabled, ai_enabled, chat_mode, auto_react_enabled, updated_at')
      .eq('diary_id', resolved.diary.id)
      .maybeSingle(),
    admin.from('diary_configs').select('published_data').eq('diary_id', resolved.diary.id).maybeSingle(),
  ]);

  const rawPublished = (cfg?.published_data ?? null) as Record<string, unknown> | null;
  const nowMs = Date.now();
  const openingState = computeOpeningState(rawPublished, nowMs);
  const canReadMessages = resolved.session.pin_verified || !openingState.isOpened;
  const { data: messages } = canReadMessages ? await msgQuery : { data: [] };
  const channelKey = deriveGuestChannelKey(resolved.diary.id, resolved.session.id);

  res.json({
    diaryId: resolved.diary.id,
    slug: resolved.diary.slug,
    pinLength: resolved.diary.pin_length,
    sessionId: resolved.session.id,
    pinVerified: resolved.session.pin_verified,
    currentScene: resolved.session.current_scene,
    realtimeChannel: `diary:${resolved.diary.id}:guest:${channelKey}`,
    publishedData:
      resolved.session.pin_verified && openingState.isOpened
        ? rawPublished
        : buildLockOnlySnapshot(rawPublished),
    controls: controls ?? {
      diary_id: resolved.diary.id,
      chat_enabled: true,
      ai_enabled: true,
      chat_mode: 'hybrid',
      auto_react_enabled: true,
    },
    messages: messages ?? [],
    serverNow: new Date(nowMs).toISOString(),
    openingState,
    reactionSettings: extractReactionSettings(rawPublished),
    guestSessionEnabled: true,
  });
});

app.post('/api/guest/progress', async (req: Request, res: Response) => {
  if (!verifyMutationOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    res.status(503).json({ error: 'Live sessions are not configured.' });
    return;
  }
  const resolved = await resolveGuestSession(req);
  if (!resolved) {
    res.status(401).json({ error: 'Guest session expired or revoked.' });
    return;
  }

  const progressGate = evaluateGuestAccessGate(await getCachedGuestSessionEnabled(resolved.diary.id));
  if (!progressGate.allowed) {
    res.status(progressGate.status).json(progressGate.body);
    return;
  }

  const scene = Math.max(0, Math.min(10, Math.floor(Number(req.body?.scene ?? 0) || 0)));
  const nowIso = new Date().toISOString();
  await admin
    .from('diary_guest_sessions')
    .update({
      current_scene: scene,
      last_seen_at: nowIso,
    })
    .eq('id', resolved.session.id);

  emitActivityToCreator(resolved.diary.id, {
    kind: 'scene_viewed',
    sessionId: resolved.session.id,
    sceneIndex: scene,
    summary: `Opened ${SCENE_NAMES_SERVER[scene] ?? `Page ${scene}`}`,
    sessionPatch: {
      id: resolved.session.id,
      current_scene: scene,
      last_seen_at: nowIso,
    },
  });

  res.json({ ok: true, currentScene: scene });
});

app.post('/api/guest/activity', async (req: Request, res: Response) => {
  if (!verifyMutationOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  const resolved = await resolveGuestSession(req);
  if (!resolved) {
    res.status(401).json({ error: 'Guest session expired or revoked.' });
    return;
  }

  const activityGate = evaluateGuestAccessGate(await getCachedGuestSessionEnabled(resolved.diary.id));
  if (!activityGate.allowed) {
    res.status(activityGate.status).json(activityGate.body);
    return;
  }

  const rawKind = typeof req.body?.kind === 'string' ? req.body.kind : '';
  const allowedKinds = new Set(['game_completed', 'letter_opened', 'cake_cut', 'scene_viewed']);
  if (!allowedKinds.has(rawKind)) {
    res.status(400).json({ error: 'Unsupported activity kind.' });
    return;
  }

  const sceneIndex =
    typeof req.body?.sceneIndex === 'number' && Number.isFinite(req.body.sceneIndex)
      ? Math.max(0, Math.min(10, Math.floor(req.body.sceneIndex)))
      : resolved.session.current_scene;
  const customLabel =
    typeof req.body?.label === 'string'
      ? req.body.label.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 120)
      : '';

  const fallbackSummary =
    rawKind === 'letter_opened'
      ? 'Broke the wax seal and opened the letter'
      : rawKind === 'cake_cut'
      ? 'Cut the birthday cake'
      : rawKind === 'game_completed'
      ? `Finished ${SCENE_NAMES_SERVER[sceneIndex] ?? 'a mini-game'}`
      : `Opened ${SCENE_NAMES_SERVER[sceneIndex] ?? `Page ${sceneIndex}`}`;

  emitActivityToCreator(resolved.diary.id, {
    kind: rawKind as 'game_completed' | 'letter_opened' | 'cake_cut' | 'scene_viewed',
    sessionId: resolved.session.id,
    sceneIndex,
    summary: customLabel || fallbackSummary,
  });

  res.json({ ok: true });
});

app.post('/api/guest/messages', async (req: Request, res: Response) => {
  if (!verifyMutationOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    res.status(503).json({ error: 'Live sessions are not configured.' });
    return;
  }

  const resolved = await resolveGuestSession(req);
  if (!resolved) {
    res.status(401).json({ error: 'Guest session expired or revoked.' });
    return;
  }

  const msgGate = evaluateGuestAccessGate(await getCachedGuestSessionEnabled(resolved.diary.id));
  if (!msgGate.allowed) {
    res.status(msgGate.status).json(msgGate.body);
    return;
  }

  const [{ data: controls }, msgOpeningState] = await Promise.all([
    admin
      .from('diary_runtime_controls')
      .select('diary_id, chat_enabled, ai_enabled, chat_mode, auto_react_enabled')
      .eq('diary_id', resolved.diary.id)
      .maybeSingle(),
    getCachedOpeningState(resolved.diary.id),
  ]);

  // Countdown chat is controlled independently from the main diary chat and works
  // before the gift opens (without requiring the PIN clasp yet).
  if (!msgOpeningState.isOpened) {
    if (!msgOpeningState.countdownChatEnabled) {
      res.status(403).json({ error: 'Countdown chat is paused right now.' });
      return;
    }
  } else {
    if (!resolved.session.pin_verified) {
      res.status(403).json({ error: 'Unlock the diary clasp before chatting.' });
      return;
    }
    const chatEnabled = controls?.chat_enabled ?? true;
    if (!chatEnabled) {
      res.status(403).json({ error: 'Chat is paused right now.' });
      return;
    }
  }

  if (!guestMsgRateLimiter(`gmsg:${resolved.session.id}`)) {
    res.status(429).json({ error: 'Sending messages too quickly. Pause a moment!' });
    return;
  }

  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
  if (!content || content.length > MAX_CHAT_MESSAGE_LEN) {
    res.status(400).json({ error: 'Message must be between 1 and 1200 characters.' });
    return;
  }

  const sceneIndex = Math.max(
    0,
    Math.min(10, Math.floor(Number(req.body?.sceneIndex ?? resolved.session.current_scene) || 0))
  );
  const clientMessageId =
    typeof req.body?.clientMessageId === 'string'
      ? req.body.clientMessageId.slice(0, 128)
      : null;

  // Idempotent lookup if client retried with same client_message_id
  let savedGuest = null;
  if (clientMessageId) {
    const { data: existing } = await admin
      .from('diary_messages')
      .select(
        'id, diary_id, session_id, client_message_id, reply_to_id, sender_role, content, expression, scene_index, ai_handled_at, metadata, created_at'
      )
      .eq('diary_id', resolved.diary.id)
      .eq('client_message_id', clientMessageId)
      .maybeSingle();
    if (existing) savedGuest = existing;
  }

  if (!savedGuest) {
    const { data: inserted, error } = await admin
      .from('diary_messages')
      .insert({
        diary_id: resolved.diary.id,
        session_id: resolved.session.id,
        client_message_id: clientMessageId,
        sender_role: 'guest',
        content,
        scene_index: sceneIndex,
      })
      .select(
        'id, diary_id, session_id, client_message_id, reply_to_id, sender_role, content, expression, scene_index, ai_handled_at, metadata, created_at'
      )
      .single();

    if (error || !inserted) {
      res.status(500).json({ error: 'Could not send your message.' });
      return;
    }
    savedGuest = inserted;
  }

  const nowIso = new Date().toISOString();
  const sessionUpdatePromise = admin
    .from('diary_guest_sessions')
    .update({ current_scene: sceneIndex, last_seen_at: nowIso })
    .eq('id', resolved.session.id)
    .then(() => undefined, () => undefined);

  const creatorOwnerId = await getDiaryOwnerId(resolved.diary.id);
  const broadcastGuestPromise = broadcastToActiveGuestSessions(
    resolved.diary.id,
    'chat_message',
    { message: savedGuest },
    resolved.session.id,
    creatorOwnerId
  );

  emitActivityToCreator(
    resolved.diary.id,
    {
      kind: 'message_sent',
      sessionId: resolved.session.id,
      sceneIndex,
      summary: `Sent a note from ${SCENE_NAMES_SERVER[sceneIndex] ?? 'chat'}`,
      sessionPatch: {
        id: resolved.session.id,
        current_scene: sceneIndex,
        last_seen_at: nowIso,
      },
    },
    creatorOwnerId ?? undefined
  );

  // Trigger AI reply only when Gemini is configured AND mode allows AI.
  // Creator-guest chat never depends on Gemini.
  const chatMode = controls?.chat_mode ?? 'hybrid';
  const aiEnabled = controls?.ai_enabled ?? true;
  const shouldAutoReply =
    isGeminiConfigured() && aiEnabled && (chatMode === 'ai' || chatMode === 'hybrid');

  if (!shouldAutoReply) {
    await Promise.all([broadcastGuestPromise, sessionUpdatePromise]);
    res.json({ guestMessage: savedGuest, aiMessage: null });
    return;
  }

  // Run guest broadcast, session timestamp update, atomic AI claim, and prompt context reads concurrently
  const [, , { data: claimed }, { data: cfgRow }, { data: recentRows }] = await Promise.all([
    broadcastGuestPromise,
    sessionUpdatePromise,
    admin
      .from('diary_messages')
      .update({ ai_handled_at: new Date().toISOString() })
      .eq('id', savedGuest.id)
      .eq('diary_id', resolved.diary.id)
      .is('ai_handled_at', null)
      .select('id')
      .maybeSingle(),
    admin
      .from('diary_configs')
      .select('published_data')
      .eq('diary_id', resolved.diary.id)
      .maybeSingle(),
    admin
      .from('diary_messages')
      .select('sender_role, content')
      .eq('diary_id', resolved.diary.id)
      .order('created_at', { ascending: false })
      .limit(MAX_CONVERSATION_TURNS),
  ]);

  if (!claimed) {
    res.json({ guestMessage: savedGuest, aiMessage: null });
    return;
  }

  try {
    const aiResult = await generateShinchanReply({
      diaryData: (cfgRow?.published_data ?? {}) as Partial<DiaryData>,
      sceneIndex,
      history: (recentRows ?? []).reverse(),
      latestUserMessage: content,
    });

    const { data: savedAi } = await admin
      .from('diary_messages')
      .insert({
        diary_id: resolved.diary.id,
        session_id: resolved.session.id,
        reply_to_id: savedGuest.id,
        sender_role: 'ai',
        content: aiResult.reply,
        expression: aiResult.expression,
        scene_index: sceneIndex,
      })
      .select(
        'id, diary_id, session_id, client_message_id, reply_to_id, sender_role, content, expression, scene_index, ai_handled_at, metadata, created_at'
      )
      .single();

    if (savedAi) {
      const aiBroadcastPromise = broadcastToActiveGuestSessions(
        resolved.diary.id,
        'chat_message',
        { message: savedAi },
        resolved.session.id,
        creatorOwnerId
      );

      if (controls?.auto_react_enabled ?? true) {
        const [, { data: reactionRow }] = await Promise.all([
          aiBroadcastPromise,
          admin
            .from('diary_mascot_events')
            .insert({
              diary_id: resolved.diary.id,
              session_id: resolved.session.id,
              triggered_by: 'ai',
              expression: aiResult.expression,
              message: aiResult.reply.slice(0, 140),
              pop_cracker: aiResult.expression === 'celebrating',
            })
            .select(
              'id, diary_id, session_id, triggered_by, expression, message, pop_cracker, created_at'
            )
            .single(),
        ]);

        if (reactionRow) {
          void broadcastToActiveGuestSessions(
            resolved.diary.id,
            'mascot_event',
            { event: reactionRow },
            resolved.session.id
          ).catch(() => {});
        }
      } else {
        await aiBroadcastPromise;
      }
    }

    res.json({ guestMessage: savedGuest, aiMessage: savedAi ?? null });
  } catch (err) {
    // Release claim so creator can retry or reply manually
    await admin
      .from('diary_messages')
      .update({ ai_handled_at: null })
      .eq('id', savedGuest.id)
      .eq('diary_id', resolved.diary.id);

    const status = (err as { status?: number })?.status ?? 502;
    res.status(status).json({
      guestMessage: savedGuest,
      aiMessage: null,
      aiError:
        err instanceof Error ? err.message : 'Shin-chan AI could not reply right now.',
    });
  }
});

// ----------------------------------------------------------------------------
// Vite middleware (dev) or built static assets (production)
// ----------------------------------------------------------------------------
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req: Request, res: Response, next) => {
        if (req.path.startsWith('/api/')) return next();
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Pressed-Flower Diary server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
