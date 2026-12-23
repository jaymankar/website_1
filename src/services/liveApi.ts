import type { DiaryData, MascotExpression } from '../types/diary';
import type {
  CreatorDiarySummary,
  DiaryGuestSessionSummary,
  DiaryMascotEvent,
  DiaryMessage,
  DiaryRuntimeControls,
  EmojiReactionIntensity,
  EmojiReactionMode,
  EmojiReactionPayload,
  EmojiReactionSettings,
  GuestBootstrapResponse,
  OpeningStatePayload,
  ServerCapabilities,
} from '../types/live';

const DEFAULT_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'pressed-diary',
};

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  bearerToken?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    ...DEFAULT_HEADERS,
    ...(options.headers as Record<string, string> | undefined),
  };
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }

  if (!res.ok) {
    let errMsg =
      body && typeof body === 'object' && 'error' in body && typeof body.error === 'string'
        ? body.error
        : `Request failed (${res.status})`;
    if (
      import.meta.env.DEV &&
      body &&
      typeof body === 'object' &&
      'debug' in body &&
      body.debug &&
      typeof body.debug === 'object'
    ) {
      const dbg = body.debug as {
        details?: string | null;
        hint?: string | null;
        keyRole?: string | null;
      };
      const extras: string[] = [];
      if (dbg.details) extras.push(`details: ${dbg.details}`);
      if (dbg.hint) extras.push(`hint: ${dbg.hint}`);
      if (dbg.keyRole && dbg.keyRole !== 'service_role' && dbg.keyRole !== 'secret') {
        extras.push(`keyRole: ${dbg.keyRole}`);
      }
      if (extras.length > 0) {
        errMsg = `${errMsg} — ${extras.join(' | ')}`;
      }
    }
    const err = new Error(errMsg) as Error & { status?: number; payload?: unknown };
    err.status = res.status;
    err.payload = body;
    throw err;
  }

  return body as T;
}

export function fetchServerCapabilities(): Promise<ServerCapabilities> {
  return apiFetch<ServerCapabilities>('/api/health', { method: 'GET' });
}

export interface CreatorWorkspacePayload {
  diaries: CreatorDiarySummary[];
  activeDiary: CreatorDiarySummary | null;
  controls: DiaryRuntimeControls | null;
  sessions: DiaryGuestSessionSummary[];
  messages: DiaryMessage[];
  draftData?: Partial<DiaryData> | null;
  version?: number;
  openingState?: OpeningStatePayload;
  reactionSettings?: EmojiReactionSettings;
  guestSessionEnabled?: boolean;
  creatorRealtimeChannel?: string | null;
}

export function fetchCreatorWorkspace(accessToken: string): Promise<CreatorWorkspacePayload> {
  return apiFetch<CreatorWorkspacePayload>('/api/creator/diaries', { method: 'GET' }, accessToken);
}

export function saveCreatorDraft(
  accessToken: string,
  params: { diaryId?: string | null; slug?: string; draftData: DiaryData }
): Promise<{ diary: CreatorDiarySummary }> {
  return apiFetch<{ diary: CreatorDiarySummary }>(
    '/api/creator/diaries',
    { method: 'POST', body: JSON.stringify(params) },
    accessToken
  );
}

export function publishCreatorDiary(
  accessToken: string,
  diaryId: string,
  draftData: DiaryData,
  rotateInvite = false
): Promise<{
  diary: CreatorDiarySummary;
  inviteToken: string | null;
  shareUrl: string | null;
}> {
  return apiFetch(
    `/api/creator/diaries/${encodeURIComponent(diaryId)}/publish`,
    { method: 'POST', body: JSON.stringify({ draftData, rotateInvite }) },
    accessToken
  );
}

export function updateCreatorControls(
  accessToken: string,
  diaryId: string,
  partial: Partial<Pick<DiaryRuntimeControls, 'chat_enabled' | 'ai_enabled' | 'chat_mode' | 'auto_react_enabled'>>
): Promise<{ controls: DiaryRuntimeControls }> {
  return apiFetch(
    `/api/creator/diaries/${encodeURIComponent(diaryId)}/controls`,
    { method: 'PATCH', body: JSON.stringify(partial) },
    accessToken
  );
}

export function patchCreatorGuestSession(
  accessToken: string,
  diaryId: string,
  enabled: boolean
): Promise<{ ok: boolean; guestSessionEnabled: boolean }> {
  return apiFetch(
    `/api/creator/diaries/${encodeURIComponent(diaryId)}/guest-session`,
    { method: 'PATCH', body: JSON.stringify({ enabled }) },
    accessToken
  );
}

export function updateCreatorOpening(
  accessToken: string,
  diaryId: string,
  partial: {
    enabled?: boolean;
    openDate?: string;
    openTime?: string;
    timezone?: string;
    manualOverride?: 'auto' | 'open' | 'closed';
    countdownChatEnabled?: boolean;
  }
): Promise<{ ok: boolean; serverNow: string; openingState: OpeningStatePayload }> {
  return apiFetch(
    `/api/creator/diaries/${encodeURIComponent(diaryId)}/opening`,
    { method: 'POST', body: JSON.stringify(partial) },
    accessToken
  );
}

export function postCreatorMessage(
  accessToken: string,
  diaryId: string,
  params: {
    content: string;
    expression?: MascotExpression;
    sessionId?: string | null;
    replyToId?: string | null;
    clientMessageId?: string;
  }
): Promise<{ message: DiaryMessage }> {
  return apiFetch(
    `/api/creator/diaries/${encodeURIComponent(diaryId)}/messages`,
    { method: 'POST', body: JSON.stringify(params) },
    accessToken
  );
}

export function triggerCreatorAiReply(
  accessToken: string,
  diaryId: string,
  replyToId: string
): Promise<{ message: DiaryMessage | null }> {
  return apiFetch(
    `/api/creator/diaries/${encodeURIComponent(diaryId)}/ai-reply`,
    { method: 'POST', body: JSON.stringify({ replyToId }) },
    accessToken
  );
}

export function postCreatorReaction(
  accessToken: string,
  diaryId: string,
  params: {
    expression: MascotExpression;
    message?: string;
    popCracker?: boolean;
    sessionId?: string | null;
  }
): Promise<{ event: DiaryMascotEvent }> {
  return apiFetch(
    `/api/creator/diaries/${encodeURIComponent(diaryId)}/reactions`,
    { method: 'POST', body: JSON.stringify(params) },
    accessToken
  );
}

export function postCreatorEmojiReaction(
  accessToken: string,
  diaryId: string,
  params: {
    emoji: string;
    mode: EmojiReactionMode;
    intensity: EmojiReactionIntensity;
    message?: string;
    sessionId?: string | null;
    clientEventId?: string;
  }
): Promise<{ ok: boolean; reaction: EmojiReactionPayload; deliveredSessions: number }> {
  return apiFetch(
    `/api/creator/diaries/${encodeURIComponent(diaryId)}/emoji-reaction`,
    { method: 'POST', body: JSON.stringify(params) },
    accessToken
  );
}

export function patchCreatorEmojiSettings(
  accessToken: string,
  diaryId: string,
  partial: Partial<EmojiReactionSettings>
): Promise<{ ok: boolean; reactionSettings: EmojiReactionSettings }> {
  return apiFetch(
    `/api/creator/diaries/${encodeURIComponent(diaryId)}/emoji-settings`,
    { method: 'PATCH', body: JSON.stringify(partial) },
    accessToken
  );
}

export function createSessionResumeCode(
  accessToken: string,
  diaryId: string,
  sessionId: string
): Promise<{ resumeCode: string; expiresAt: string }> {
  return apiFetch(
    `/api/creator/diaries/${encodeURIComponent(diaryId)}/sessions/${encodeURIComponent(sessionId)}/resume-code`,
    { method: 'POST' },
    accessToken
  );
}

export function revokeGuestSession(
  accessToken: string,
  diaryId: string,
  sessionId: string
): Promise<{ ok: boolean }> {
  return apiFetch(
    `/api/creator/diaries/${encodeURIComponent(diaryId)}/sessions/${encodeURIComponent(sessionId)}/revoke`,
    { method: 'POST' },
    accessToken
  );
}

export type CreatorAudioKind = 'voice' | 'soundtrack' | 'birthday_song';

export interface UploadedAudioResult {
  ok: boolean;
  url: string;
  path: string;
  name: string;
}

export async function uploadCreatorAudio(
  accessToken: string,
  diaryId: string,
  file: Blob,
  options: { kind: CreatorAudioKind; fileName: string; contentType?: string }
): Promise<UploadedAudioResult> {
  const mime = (options.contentType || file.type || 'audio/mpeg').split(';')[0].trim().toLowerCase();
  const safeName = encodeURIComponent(options.fileName.slice(0, 120) || 'audio-clip');
  const res = await fetch(
    `/api/creator/diaries/${encodeURIComponent(diaryId)}/audio-upload`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': mime || 'application/octet-stream',
        'X-Requested-With': 'pressed-diary',
        'X-Audio-Kind': options.kind,
        'X-File-Name': safeName,
      },
      credentials: 'include',
      body: file,
    }
  );
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (!res.ok) {
    const msg =
      body && typeof body === 'object' && 'error' in body && typeof body.error === 'string'
        ? body.error
        : `Audio upload failed (${res.status})`;
    throw new Error(msg);
  }
  return body as UploadedAudioResult;
}

export function deleteCreatorAudio(
  accessToken: string,
  diaryId: string,
  storagePath: string
): Promise<{ ok: boolean }> {
  return apiFetch(
    `/api/creator/diaries/${encodeURIComponent(diaryId)}/audio`,
    {
      method: 'DELETE',
      body: JSON.stringify({ path: storagePath }),
    },
    accessToken
  );
}

export function requestSandboxAiChat(
  accessToken: string,
  params: {
    message: string;
    sceneIndex: number;
    diaryData: DiaryData;
    history: { sender_role: string; content: string }[];
  }
): Promise<{ reply: string; expression: MascotExpression }> {
  return apiFetch(
    '/api/ai/chat',
    { method: 'POST', body: JSON.stringify(params) },
    accessToken
  );
}

export function startOrRecoverGuestSession(params: {
  slug: string;
  inviteToken?: string;
  resumeCode?: string;
  deviceLabel?: string;
}): Promise<GuestBootstrapResponse & { sessionToken?: string }> {
  return apiFetch('/api/guest/session', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function fetchGuestBootstrap(
  guestToken: string | null,
  since?: string
): Promise<GuestBootstrapResponse> {
  const qs = since ? `?since=${encodeURIComponent(since)}` : '';
  return apiFetch<GuestBootstrapResponse>(`/api/guest/bootstrap${qs}`, { method: 'GET' }, guestToken);
}

export function submitGuestPinUnlock(
  guestToken: string | null,
  pin: string
): Promise<{
  ok: boolean;
  publishedData: Record<string, unknown> | null;
  messages: DiaryMessage[];
  controls: DiaryRuntimeControls | null;
}> {
  return apiFetch('/api/guest/unlock', { method: 'POST', body: JSON.stringify({ pin }) }, guestToken);
}

export function postGuestProgress(
  guestToken: string | null,
  scene: number
): Promise<{ ok: boolean; currentScene: number }> {
  return apiFetch('/api/guest/progress', { method: 'POST', body: JSON.stringify({ scene }) }, guestToken);
}

export function postGuestActivity(
  guestToken: string | null,
  params: {
    kind: 'game_completed' | 'letter_opened' | 'cake_cut' | 'scene_viewed';
    sceneIndex?: number;
    label?: string;
  }
): Promise<{ ok: boolean }> {
  return apiFetch('/api/guest/activity', { method: 'POST', body: JSON.stringify(params) }, guestToken);
}

export function postGuestMessage(
  guestToken: string | null,
  params: { content: string; sceneIndex: number; clientMessageId: string }
): Promise<{
  guestMessage: DiaryMessage;
  aiMessage: DiaryMessage | null;
  aiError?: string;
}> {
  return apiFetch('/api/guest/messages', { method: 'POST', body: JSON.stringify(params) }, guestToken);
}

