import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { useDiary } from './DiaryContext';
import { normalizeDiaryData } from '../services/diaryStorage';
import { getSupabaseClient } from '../services/supabaseClient';
import {
  createSessionResumeCode,
  fetchCreatorWorkspace,
  fetchGuestBootstrap,
  fetchServerCapabilities,
  patchCreatorEmojiSettings,
  patchCreatorGuestSession,
  postCreatorEmojiReaction,
  postCreatorMessage,
  postCreatorReaction,
  postGuestActivity,
  postGuestMessage,
  postGuestProgress,
  publishCreatorDiary,
  requestSandboxAiChat,
  revokeGuestSession,
  saveCreatorDraft,
  startOrRecoverGuestSession,
  submitGuestPinUnlock,
  triggerCreatorAiReply,
  updateCreatorControls,
  updateCreatorOpening,
} from '../services/liveApi';
import { diaryAudio } from '../utils/audio';
import type { DiaryData, MascotExpression, SceneId } from '../types/diary';
import {
  DEFAULT_EMOJI_REACTION_SETTINGS,
  type CreatorDiarySummary,
  type DiaryGuestSessionSummary,
  type DiaryMascotEvent,
  type DiaryMessage,
  type DiaryRuntimeControls,
  type EmojiReactionIntensity,
  type EmojiReactionMode,
  type EmojiReactionPayload,
  type EmojiReactionSettings,
  type GuestActivityEvent,
  type OpeningStatePayload,
  type PresenceEntry,
  type RealtimeConnectionStatus,
  type ServerCapabilities,
} from '../types/live';
import { emitCompanion } from '../utils/companionEvents';
import { emitEmojiReaction } from '../utils/emojiReactionEvents';
import {
  appendActivityEvent,
  formatActivitySummary,
  markOptimisticMessageFailed,
  mergeMessageIdempotent,
  mergeVisitedScenes,
} from '../utils/liveActivity';

function getGuestUrlParams(): { slug: string; inviteToken: string } | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const slug = params.get('gift')?.trim() ?? '';
  const inviteToken = params.get('invite')?.trim() ?? '';
  if (!slug) return null;
  return { slug, inviteToken };
}

function isGuestDisabledError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { payload?: { code?: unknown } };
  return e.payload?.code === 'GUEST_SESSION_DISABLED';
}

interface LiveContextValue {
  capabilities: ServerCapabilities;
  supabaseReady: boolean;
  realtimeStatus: RealtimeConnectionStatus;

  // Creator Auth
  creatorUser: User | null;
  creatorAccessToken: string | null;
  authLoading: boolean;
  signInCreator: (email: string, password: string) => Promise<void>;
  signUpCreator: (email: string, password: string) => Promise<string | null>;
  signOutCreator: () => Promise<void>;

  // Creator Live Workspace
  activeDiary: CreatorDiarySummary | null;
  controls: DiaryRuntimeControls | null;
  sessions: DiaryGuestSessionSummary[];
  messages: DiaryMessage[];
  presence: PresenceEntry[];
  guestOnlineCount: number;
  guestActivity: GuestActivityEvent[];
  visitedScenes: number[];
  lastShareUrl: string | null;
  liveBusy: boolean;
  liveError: string;
  clearLiveError: () => void;
  refreshCreatorWorkspace: () => Promise<void>;
  saveDraftToCloud: (slug?: string) => Promise<CreatorDiarySummary | null>;
  publishToCloud: (rotateInvite?: boolean, slug?: string) => Promise<string | null>;
  patchControls: (
    partial: Partial<Pick<DiaryRuntimeControls, 'chat_enabled' | 'ai_enabled' | 'chat_mode' | 'auto_react_enabled'>>
  ) => Promise<void>;
  updateOpeningControls: (partial: {
    enabled?: boolean;
    openDate?: string;
    openTime?: string;
    timezone?: string;
    manualOverride?: 'auto' | 'open' | 'closed';
    countdownChatEnabled?: boolean;
  }) => Promise<OpeningStatePayload | null>;
  sendCreatorChat: (content: string, replyToId?: string | null, expression?: MascotExpression) => Promise<void>;
  runCreatorAiReply: (replyToId: string) => Promise<void>;
  sendMascotReaction: (params: {
    expression: MascotExpression;
    message?: string;
    popCracker?: boolean;
  }) => Promise<void>;
  reactionSettings: EmojiReactionSettings;
  updateEmojiSettings: (partial: Partial<EmojiReactionSettings>) => Promise<void>;
  sendEmojiReaction: (params: {
    emoji: string;
    mode: EmojiReactionMode;
    intensity: EmojiReactionIntensity;
    message?: string;
  }) => Promise<{ ok: boolean; deliveredSessions: number; error?: string }>;
  generateResumeCodeForSession: (sessionId: string) => Promise<{ resumeCode: string; expiresAt: string } | null>;
  revokeSession: (sessionId: string) => Promise<void>;
  guestSessionEnabled: boolean;
  guestSessionSaving: boolean;
  toggleGuestSession: (enabled: boolean) => Promise<void>;

  // Guest Cloud Session & Authoritative Opening State
  isCloudGuest: boolean;
  guestSlug: string | null;
  guestSessionId: string | null;
  guestPinVerified: boolean;
  guestLoading: boolean;
  guestError: string;
  openingState: OpeningStatePayload | null;
  getAuthoritativeNowMs: () => number;
  refreshGuestOpeningState: () => Promise<OpeningStatePayload | null>;
  recoverGuestWithCode: (slug: string, code: string) => Promise<boolean>;
  unlockCloudGuestPin: (pin: string) => Promise<{ ok: boolean; error?: string }>;
  sendGuestChat: (content: string, sceneIndex: number) => Promise<{ aiError?: string }>;
  reportGuestActivity: (
    kind: 'game_completed' | 'letter_opened' | 'cake_cut' | 'scene_viewed',
    sceneIndex?: number,
    label?: string
  ) => void;

  // Sandbox AI (Live Preview inside creator dashboard)
  sendSandboxPreviewChat: (
    message: string,
    sceneIndex: number,
    previewData: DiaryData,
    history: { sender_role: string; content: string }[]
  ) => Promise<{ reply: string; expression: MascotExpression }>;
}

const LiveContext = createContext<LiveContextValue | null>(null);

export const LiveProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { data: diaryData, patchData, setMode, setScene, scene, mode } = useDiary();

  const [capabilities, setCapabilities] = useState<ServerCapabilities>({
    supabaseConfigured: false,
    geminiConfigured: false,
  });
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeConnectionStatus>('disconnected');

  // Creator Auth
  const [creatorUser, setCreatorUser] = useState<User | null>(null);
  const [creatorAccessToken, setCreatorAccessToken] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Creator Workspace & Shared Live State
  const [activeDiary, setActiveDiary] = useState<CreatorDiarySummary | null>(null);
  const [creatorRealtimeChannel, setCreatorRealtimeChannel] = useState<string | null>(null);
  const [controls, setControls] = useState<DiaryRuntimeControls | null>(null);
  const [sessions, setSessions] = useState<DiaryGuestSessionSummary[]>([]);
  const [messages, setMessages] = useState<DiaryMessage[]>([]);
  const [presence, setPresence] = useState<PresenceEntry[]>([]);
  const [guestActivity, setGuestActivity] = useState<GuestActivityEvent[]>([]);
  const [visitedScenes, setVisitedScenes] = useState<number[]>([]);
  const [lastShareUrl, setLastShareUrl] = useState<string | null>(null);
  const [liveBusy, setLiveBusy] = useState(false);
  const [liveError, setLiveError] = useState('');
  const [guestSessionEnabled, setGuestSessionEnabled] = useState<boolean>(true);
  const [guestSessionSaving, setGuestSessionSaving] = useState<boolean>(false);
  const guestSessionEnabledRef = useRef<boolean>(true);
  guestSessionEnabledRef.current = guestSessionEnabled;

  // Guest Session (in-memory Bearer fallback paired with HttpOnly cookie)
  const guestUrlParams = useMemo(() => getGuestUrlParams(), []);
  const [isCloudGuest, setIsCloudGuest] = useState<boolean>(Boolean(guestUrlParams));
  const [guestSlug, setGuestSlug] = useState<string | null>(guestUrlParams?.slug ?? null);
  const [guestSessionId, setGuestSessionId] = useState<string | null>(null);
  const [guestRealtimeChannel, setGuestRealtimeChannel] = useState<string | null>(null);
  const [guestDiaryId, setGuestDiaryId] = useState<string | null>(null);
  const [guestPinVerified, setGuestPinVerified] = useState<boolean>(false);
  const [guestLoading, setGuestLoading] = useState<boolean>(Boolean(guestUrlParams));
  const [guestError, setGuestError] = useState<string>('');
  const [openingState, setOpeningState] = useState<OpeningStatePayload | null>(null);
  const [reactionSettings, setReactionSettings] = useState<EmojiReactionSettings>(
    DEFAULT_EMOJI_REACTION_SETTINGS
  );
  const reactionSettingsRef = useRef<EmojiReactionSettings>(DEFAULT_EMOJI_REACTION_SETTINGS);
  reactionSettingsRef.current = reactionSettings;
  const controlsRef = useRef<DiaryRuntimeControls | null>(null);
  controlsRef.current = controls;
  const openingStateRef = useRef<OpeningStatePayload | null>(null);
  openingStateRef.current = openingState;
  const serverOffsetMsRef = useRef<number>(0);
  const guestTokenRef = useRef<string | null>(null);
  const guestSessionIdRef = useRef<string | null>(null);
  guestSessionIdRef.current = guestSessionId;
  const lastProgressRef = useRef<number>(-1);
  const lastMessageAtRef = useRef<string | null>(null);
  const sceneRef = useRef<SceneId>(scene);
  sceneRef.current = scene;
  const visitedScenesRef = useRef<number[]>([]);
  visitedScenesRef.current = visitedScenes;
  const reportedActivityKeysRef = useRef<Set<string>>(new Set());
  const creatorHasConnectedRef = useRef<boolean>(false);
  const guestHasConnectedRef = useRef<boolean>(false);
  const creatorPresenceChannelRef = useRef<ReturnType<NonNullable<ReturnType<typeof getSupabaseClient>>['channel']> | null>(null);
  const guestPresenceChannelRef = useRef<ReturnType<NonNullable<ReturnType<typeof getSupabaseClient>>['channel']> | null>(null);

  const applyServerClock = useCallback((serverNow?: string) => {
    if (!serverNow) return;
    const ms = Date.parse(serverNow);
    if (!Number.isNaN(ms)) {
      serverOffsetMsRef.current = ms - Date.now();
    }
  }, []);

  const getAuthoritativeNowMs = useCallback(
    () => Date.now() + serverOffsetMsRef.current,
    []
  );

  const supabaseClient = useMemo(() => getSupabaseClient(), []);
  const supabaseReady = Boolean(supabaseClient && capabilities.supabaseConfigured);

  useEffect(() => {
    if (messages.length > 0) {
      lastMessageAtRef.current = messages[messages.length - 1].created_at;
    }
  }, [messages]);

  // 1. Check backend capabilities (never crashes if offline)
  useEffect(() => {
    let active = true;
    fetchServerCapabilities()
      .then((caps) => {
        if (active) setCapabilities(caps);
      })
      .catch(() => {
        // Keep conservative false defaults when server health endpoint is unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  // 2. Listen to Supabase Auth state for Creator
  useEffect(() => {
    if (!supabaseClient) {
      setAuthLoading(false);
      return;
    }

    supabaseClient.auth.getSession().then(({ data }) => {
      setCreatorUser(data.session?.user ?? null);
      setCreatorAccessToken(data.session?.access_token ?? null);
      setAuthLoading(false);
    });

    const { data: sub } = supabaseClient.auth.onAuthStateChange((_event, session) => {
      setCreatorUser(session?.user ?? null);
      setCreatorAccessToken(session?.access_token ?? null);
      if (!session) {
        setActiveDiary(null);
        setCreatorRealtimeChannel(null);
        setControls(null);
        setGuestSessionEnabled(true);
        setSessions([]);
        setMessages([]);
        setGuestActivity([]);
        setVisitedScenes([]);
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [supabaseClient]);

  const hydrateFromRealRecords = useCallback(
    (
      diaryId: string | null,
      loadedSessions: DiaryGuestSessionSummary[],
      loadedMessages: DiaryMessage[]
    ) => {
      if (!diaryId) return;
      // Build honest visited scenes strictly from real persisted session records
      setVisitedScenes((prev) => {
        let next = [...prev];
        for (const s of loadedSessions) {
          next = mergeVisitedScenes(next, 0);
          if (s.pin_verified) next = mergeVisitedScenes(next, 1);
          next = mergeVisitedScenes(next, s.current_scene);
        }
        return next;
      });
      // Seed initial timeline strictly from real persisted sessions/messages (no fake events)
      setGuestActivity((prev) => {
        if (prev.length > 0) return prev;
        let next: GuestActivityEvent[] = [];
        for (const s of loadedSessions.slice(0, 6)) {
          next = appendActivityEvent(next, {
            id: `db-join-${s.id}`,
            diaryId,
            sessionId: s.id,
            kind: 'joined',
            sceneIndex: 0,
            summary: formatActivitySummary('joined', 0),
            createdAt: s.created_at,
          });
          if (s.current_scene > 0 && s.last_seen_at) {
            next = appendActivityEvent(next, {
              id: `db-scene-${s.id}-${s.current_scene}`,
              diaryId,
              sessionId: s.id,
              kind: 'scene_viewed',
              sceneIndex: s.current_scene,
              summary: formatActivitySummary('scene_viewed', s.current_scene),
              createdAt: s.last_seen_at,
            });
          }
        }
        for (const m of loadedMessages.slice(-8)) {
          if (m.sender_role === 'guest') {
            next = appendActivityEvent(next, {
              id: `db-msg-${m.id}`,
              diaryId,
              sessionId: m.session_id,
              kind: 'message_sent',
              sceneIndex: m.scene_index,
              summary: formatActivitySummary('message_sent', m.scene_index),
              createdAt: m.created_at,
            });
          }
        }
        return next;
      });
    },
    []
  );

  const refreshCreatorWorkspace = useCallback(async () => {
    if (!creatorAccessToken) return;
    setLiveError('');
    try {
      const payload = await fetchCreatorWorkspace(creatorAccessToken);
      setActiveDiary(payload.activeDiary);
      setCreatorRealtimeChannel(payload.creatorRealtimeChannel ?? null);
      setControls(payload.controls);
      setGuestSessionEnabled(payload.guestSessionEnabled ?? true);
      const nextSessions = payload.sessions ?? [];
      const nextMessages = payload.messages ?? [];
      setSessions(nextSessions);
      setMessages((prev) => {
        // Preserve any in-flight optimistic messages while merging authoritative DB rows
        const pendingOptimistic = prev.filter((m) => m.pending);
        let merged = [...nextMessages];
        for (const opt of pendingOptimistic) {
          merged = mergeMessageIdempotent(merged, opt);
        }
        return merged;
      });
      if (payload.openingState) setOpeningState(payload.openingState);
      if (payload.reactionSettings) setReactionSettings(payload.reactionSettings);
      hydrateFromRealRecords(payload.activeDiary?.id ?? null, nextSessions, nextMessages);
    } catch (err) {
      setLiveError(err instanceof Error ? err.message : 'Unable to load live dashboard.');
    }
  }, [creatorAccessToken, hydrateFromRealRecords]);

  const refreshCreatorWorkspaceRef = useRef(refreshCreatorWorkspace);
  refreshCreatorWorkspaceRef.current = refreshCreatorWorkspace;

  // Auto-load creator workspace after sign-in
  useEffect(() => {
    if (creatorAccessToken && !isCloudGuest && capabilities.supabaseConfigured) {
      void refreshCreatorWorkspace();
    }
  }, [capabilities.supabaseConfigured, creatorAccessToken, isCloudGuest, refreshCreatorWorkspace]);

  // 3. Guest session bootstrap from invite URL
  useEffect(() => {
    if (!guestUrlParams) return;
    let active = true;
    setGuestLoading(true);
    setGuestError('');

    startOrRecoverGuestSession({
      slug: guestUrlParams.slug,
      inviteToken: guestUrlParams.inviteToken || undefined,
      deviceLabel: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 80) : undefined,
    })
      .then((res) => {
        if (!active) return;
        if (res.sessionToken) guestTokenRef.current = res.sessionToken;
        setIsCloudGuest(true);
        setGuestSessionEnabled(res.guestSessionEnabled ?? true);
        setGuestSlug(res.slug);
        setGuestDiaryId(res.diaryId);
        setGuestSessionId(res.sessionId);
        setGuestRealtimeChannel(res.realtimeChannel);
        setGuestPinVerified(res.pinVerified);
        setControls(res.controls);
        setMessages(res.messages ?? []);
        applyServerClock(res.serverNow);
        if (res.openingState) setOpeningState(res.openingState);
        if (res.reactionSettings) setReactionSettings(res.reactionSettings);
        if (res.publishedData) {
          patchData(normalizeDiaryData(res.publishedData as Partial<DiaryData>));
        }
        setMode('gift');
        const initialScene = (res.pinVerified ? Math.max(1, res.currentScene) : 0) as SceneId;
        setVisitedScenes((prev) => mergeVisitedScenes(prev, initialScene));
        setScene(initialScene);
      })
      .catch((err) => {
        if (!active) return;
        if (isGuestDisabledError(err)) {
          setIsCloudGuest(true);
          setGuestSessionEnabled(false);
          setGuestError('');
          diaryAudio.stopBirthdaySong(false);
          diaryAudio.stopMusic();
          return;
        }
        setGuestError(err instanceof Error ? err.message : 'Unable to open this birthday link.');
      })
      .finally(() => {
        if (active) setGuestLoading(false);
      });

    return () => {
      active = false;
    };
  }, [applyServerClock, guestUrlParams, patchData, setMode, setScene]);

  const refreshGuestOpeningState = useCallback(async (): Promise<OpeningStatePayload | null> => {
    if (!isCloudGuest || !guestSessionId) return null;
    try {
      const fresh = await fetchGuestBootstrap(guestTokenRef.current, lastMessageAtRef.current ?? undefined);
      setGuestSessionEnabled(fresh.guestSessionEnabled ?? true);
      applyServerClock(fresh.serverNow);
      if (fresh.openingState) setOpeningState(fresh.openingState);
      if (fresh.reactionSettings) setReactionSettings(fresh.reactionSettings);
      if (fresh.controls) setControls(fresh.controls);
      if (fresh.publishedData) {
        patchData(normalizeDiaryData(fresh.publishedData as Partial<DiaryData>));
      }
      if (fresh.messages?.length) {
        setMessages((prev) =>
          fresh.messages.reduce((acc, m) => mergeMessageIdempotent(acc, m), prev)
        );
      }
      return fresh.openingState ?? null;
    } catch (err) {
      if (isGuestDisabledError(err)) {
        setGuestSessionEnabled(false);
        diaryAudio.stopBirthdaySong(false);
        diaryAudio.stopMusic();
      }
      return null;
    }
  }, [applyServerClock, guestSessionId, isCloudGuest, patchData]);

  // Periodically re-sync authoritative opening clock while waiting (including tab wake)
  useEffect(() => {
    if (!isCloudGuest || !guestSessionId || !openingState || openingState.isOpened) return;
    const onVisible = () => {
      if (!document.hidden) void refreshGuestOpeningState();
    };
    const intervalId = window.setInterval(() => {
      if (!document.hidden) void refreshGuestOpeningState();
    }, 60_000);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [guestSessionId, isCloudGuest, openingState, refreshGuestOpeningState]);

  // 4. Report guest scene progress & update visited chapters (throttled on change)
  useEffect(() => {
    if (!isCloudGuest || !guestSessionId || mode !== 'gift' || !guestSessionEnabled) return;
    setVisitedScenes((prev) => mergeVisitedScenes(prev, scene));
    if (lastProgressRef.current === scene) return;
    lastProgressRef.current = scene;
    void postGuestProgress(guestTokenRef.current, scene).catch((err) => {
      if (isGuestDisabledError(err)) {
        setGuestSessionEnabled(false);
        diaryAudio.stopBirthdaySong(false);
        diaryAudio.stopMusic();
      }
    });
  }, [guestSessionEnabled, guestSessionId, isCloudGuest, mode, scene]);

  // Sync guest presence visitedScenes whenever guest navigates
  useEffect(() => {
    const ch = guestPresenceChannelRef.current;
    if (!ch || !isCloudGuest) return;
    void ch.track({
      role: 'guest',
      sessionId: guestSessionIdRef.current ?? undefined,
      currentScene: scene,
      visitedScenes,
      onlineAt: new Date().toISOString(),
    });
  }, [isCloudGuest, scene, visitedScenes]);

  // 5. Supabase Realtime for Creator (FAST Broadcast primary + lightweight DB safety net + Presence)
  useEffect(() => {
    if (!supabaseClient || !creatorAccessToken || !activeDiary?.id || isCloudGuest) return;
    const diaryId = activeDiary.id;
    creatorHasConnectedRef.current = false;
    setRealtimeStatus('connecting');

    // Fast server-pushed Broadcast channel (no WAL/RLS replication delay)
    const creatorBroadcastChannel = creatorRealtimeChannel
      ? supabaseClient
          .channel(creatorRealtimeChannel)
          .on('broadcast', { event: 'chat_message' }, ({ payload }) => {
            const incoming = (payload as { message?: DiaryMessage })?.message;
            if (incoming) {
              setMessages((prev) => mergeMessageIdempotent(prev, incoming));
            }
          })
          .on('broadcast', { event: 'runtime_controls' }, ({ payload }) => {
            if (payload && typeof payload === 'object') {
              setControls(payload as DiaryRuntimeControls);
            }
          })
          .on('broadcast', { event: 'reaction_settings' }, ({ payload }) => {
            const next = (payload as { reactionSettings?: EmojiReactionSettings })?.reactionSettings;
            if (next && typeof next.enabled === 'boolean') {
              setReactionSettings(next);
            }
          })
          .on('broadcast', { event: 'guest_session_state' }, ({ payload }) => {
            const enabled = (payload as { enabled?: unknown })?.enabled;
            if (typeof enabled === 'boolean') {
              setGuestSessionEnabled(enabled);
            }
          })
          .on('broadcast', { event: 'guest_activity' }, ({ payload }) => {
            const data = payload as {
              activity?: GuestActivityEvent;
              event?: GuestActivityEvent;
              sessionPatch?: Partial<DiaryGuestSessionSummary> & { id: string };
            };
            const activityEvent = data?.activity ?? data?.event;
            if (activityEvent?.id) {
              setGuestActivity((prev) => appendActivityEvent(prev, activityEvent));
              if (typeof activityEvent.sceneIndex === 'number') {
                setVisitedScenes((prev) => mergeVisitedScenes(prev, activityEvent.sceneIndex));
              }
            }
            if (data?.sessionPatch?.id) {
              const patch = data.sessionPatch;
              setSessions((prev) => {
                const idx = prev.findIndex((s) => s.id === patch.id);
                if (idx >= 0) {
                  const copy = [...prev];
                  copy[idx] = { ...copy[idx], ...patch };
                  return copy;
                }
                // Synthesize a minimal session entry only when backed by a real server event
                const fallback: DiaryGuestSessionSummary = {
                  id: patch.id,
                  diary_id: patch.diary_id ?? diaryId,
                  device_label: patch.device_label ?? null,
                  pin_verified: Boolean(patch.pin_verified),
                  current_scene: patch.current_scene ?? 0,
                  last_seen_at: patch.last_seen_at ?? new Date().toISOString(),
                  expires_at: patch.expires_at ?? new Date(Date.now() + 86400_000).toISOString(),
                  revoked_at: patch.revoked_at ?? null,
                  created_at: patch.created_at ?? new Date().toISOString(),
                };
                return [fallback, ...prev];
              });
              if (typeof patch.current_scene === 'number') {
                setVisitedScenes((prev) => mergeVisitedScenes(prev, patch.current_scene));
              }
            }
          })
          .subscribe((status) => {
            if (status === 'SUBSCRIBED') {
              const wasReconnect = creatorHasConnectedRef.current;
              creatorHasConnectedRef.current = true;
              setRealtimeStatus('connected');
              if (wasReconnect) {
                // Re-sync missed events only after an actual drop/reconnect
                void refreshCreatorWorkspaceRef.current();
              }
            } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
              setRealtimeStatus(creatorHasConnectedRef.current ? 'reconnecting' : 'disconnected');
            }
          })
      : null;

    // Quiet Postgres Changes safety net (idempotent merge prevents duplicates)
    const dbChannel = supabaseClient
      .channel(`creator:${diaryId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'diary_messages', filter: `diary_id=eq.${diaryId}` },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const row = payload.new as DiaryMessage;
            setMessages((prev) => mergeMessageIdempotent(prev, row));
          } else if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id?: string })?.id;
            if (oldId) setMessages((prev) => prev.filter((m) => m.id !== oldId));
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'diary_runtime_controls',
          filter: `diary_id=eq.${diaryId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            setControls(payload.new as DiaryRuntimeControls);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'diary_guest_sessions',
          filter: `diary_id=eq.${diaryId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const row = payload.new as DiaryGuestSessionSummary;
            setSessions((prev) => {
              const idx = prev.findIndex((s) => s.id === row.id);
              if (idx >= 0) {
                const copy = [...prev];
                copy[idx] = row;
                return copy;
              }
              return [row, ...prev];
            });
            setVisitedScenes((prev) => mergeVisitedScenes(prev, row.current_scene));
          } else if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id?: string })?.id;
            if (oldId) setSessions((prev) => prev.filter((s) => s.id !== oldId));
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED' && !creatorBroadcastChannel) {
          creatorHasConnectedRef.current = true;
          setRealtimeStatus('connected');
        } else if (
          !creatorBroadcastChannel &&
          (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT')
        ) {
          setRealtimeStatus(creatorHasConnectedRef.current ? 'reconnecting' : 'disconnected');
        }
      });

    const presenceChannel = supabaseClient
      .channel(`diary:${diaryId}:presence`, {
        config: { presence: { key: `creator-${creatorUser?.id ?? 'owner'}` } },
      })
      .on('presence', { event: 'sync' }, () => {
        const state = presenceChannel.presenceState<PresenceEntry>();
        const flat: PresenceEntry[] = [];
        const seenIndices: number[] = [];
        Object.values(state).forEach((entries) => {
          entries.forEach((e) => {
            flat.push(e);
            if (e.role === 'guest') {
              if (typeof e.currentScene === 'number') seenIndices.push(e.currentScene);
              if (Array.isArray(e.visitedScenes)) {
                for (const idx of e.visitedScenes) {
                  if (typeof idx === 'number') seenIndices.push(idx);
                }
              }
            }
          });
        });
        if (seenIndices.length > 0) {
          setVisitedScenes((prev) => {
            let next = prev;
            for (const idx of seenIndices) {
              next = mergeVisitedScenes(next, idx);
            }
            return next;
          });
        }
        setPresence(flat);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          creatorPresenceChannelRef.current = presenceChannel;
          await presenceChannel.track({
            role: 'creator',
            currentScene: sceneRef.current,
            onlineAt: new Date().toISOString(),
          });
        }
      });

    return () => {
      creatorPresenceChannelRef.current = null;
      if (creatorBroadcastChannel) void supabaseClient.removeChannel(creatorBroadcastChannel);
      void supabaseClient.removeChannel(dbChannel);
      void supabaseClient.removeChannel(presenceChannel);
      setRealtimeStatus('disconnected');
    };
  }, [activeDiary?.id, creatorAccessToken, creatorRealtimeChannel, creatorUser?.id, isCloudGuest, supabaseClient]);

  // Update creator presence scene without tearing down realtime channels
  useEffect(() => {
    const ch = creatorPresenceChannelRef.current;
    if (!ch) return;
    void ch.track({
      role: 'creator',
      currentScene: scene,
      onlineAt: new Date().toISOString(),
    });
  }, [scene]);

  // 6. Supabase Realtime for Guest (session-scoped broadcast + presence)
  useEffect(() => {
    if (!supabaseClient || !isCloudGuest || !guestRealtimeChannel || !guestDiaryId) return;
    guestHasConnectedRef.current = false;
    setRealtimeStatus('connecting');

    const broadcastChannel = supabaseClient
      .channel(guestRealtimeChannel)
      .on('broadcast', { event: 'chat_message' }, ({ payload }) => {
        const incoming = (payload as { message?: DiaryMessage })?.message;
        if (incoming) {
          setMessages((prev) => mergeMessageIdempotent(prev, incoming));
          if (incoming.sender_role !== 'guest') {
            emitCompanion({
              expression: incoming.expression ?? 'happy',
              message: incoming.content.slice(0, 140),
            });
          }
        }
      })
      .on('broadcast', { event: 'runtime_controls' }, ({ payload }) => {
        if (payload && typeof payload === 'object') {
          setControls(payload as DiaryRuntimeControls);
        }
      })
      .on('broadcast', { event: 'mascot_event' }, ({ payload }) => {
        const ev = (payload as { event?: DiaryMascotEvent })?.event;
        if (ev) {
          emitCompanion({
            expression: ev.expression,
            message: ev.message ?? undefined,
            popCracker: ev.pop_cracker,
          });
        }
      })
      .on('broadcast', { event: 'opening_state' }, ({ payload }) => {
        const data = payload as { serverNow?: string; openingState?: OpeningStatePayload } | undefined;
        if (data?.serverNow) applyServerClock(data.serverNow);
        if (data?.openingState) {
          setOpeningState(data.openingState);
          if (data.openingState.isOpened) {
            void refreshGuestOpeningState();
          }
        }
      })
      .on('broadcast', { event: 'emoji_reaction' }, ({ payload }) => {
        if (!reactionSettingsRef.current.enabled) return;
        const incoming = (payload as { reaction?: EmojiReactionPayload })?.reaction;
        if (incoming?.emoji && incoming?.id) {
          emitEmojiReaction(incoming, 'live');
        }
      })
      .on('broadcast', { event: 'reaction_settings' }, ({ payload }) => {
        const next = (payload as { reactionSettings?: EmojiReactionSettings })?.reactionSettings;
        if (next && typeof next.enabled === 'boolean') {
          setReactionSettings(next);
        }
      })
      .on('broadcast', { event: 'diary_updated' }, () => {
        void refreshGuestOpeningState();
      })
      .on('broadcast', { event: 'guest_session_state' }, ({ payload }) => {
        const enabled = (payload as { enabled?: unknown })?.enabled;
        if (typeof enabled !== 'boolean') return;
        setGuestSessionEnabled(enabled);
        if (!enabled) {
          diaryAudio.stopBirthdaySong(false);
          diaryAudio.stopMusic();
        } else {
          void refreshGuestOpeningState();
        }
      })
      .on('broadcast', { event: 'session_revoked' }, () => {
        setGuestError('This invite session was closed by the sender.');
        setGuestPinVerified(false);
        setGuestSessionId(null);
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          const wasReconnect = guestHasConnectedRef.current;
          guestHasConnectedRef.current = true;
          setRealtimeStatus('connected');
          // Fetch missed deltas after reconnect (or initial bootstrap safety check)
          if (wasReconnect) {
            void fetchGuestBootstrap(guestTokenRef.current, lastMessageAtRef.current ?? undefined)
              .then((fresh) => {
                setGuestSessionEnabled(fresh.guestSessionEnabled ?? true);
                applyServerClock(fresh.serverNow);
                if (fresh.openingState) setOpeningState(fresh.openingState);
                if (fresh.reactionSettings) setReactionSettings(fresh.reactionSettings);
                setControls(fresh.controls);
                if (fresh.messages?.length) {
                  setMessages((prev) =>
                    fresh.messages.reduce((acc, m) => mergeMessageIdempotent(acc, m), prev)
                  );
                }
              })
              .catch((err) => {
                if (isGuestDisabledError(err)) {
                  setGuestSessionEnabled(false);
                  diaryAudio.stopBirthdaySong(false);
                  diaryAudio.stopMusic();
                }
              });
          }
        } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setRealtimeStatus(guestHasConnectedRef.current ? 'reconnecting' : 'disconnected');
        }
      });

    const presenceChannel = supabaseClient
      .channel(`diary:${guestDiaryId}:presence`, {
        config: { presence: { key: `guest-${guestSessionIdRef.current ?? 'visitor'}` } },
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          guestPresenceChannelRef.current = presenceChannel;
          await presenceChannel.track({
            role: 'guest',
            sessionId: guestSessionIdRef.current ?? undefined,
            currentScene: sceneRef.current,
            visitedScenes: visitedScenesRef.current,
            onlineAt: new Date().toISOString(),
          });
        }
      });

    return () => {
      guestPresenceChannelRef.current = null;
      void supabaseClient.removeChannel(broadcastChannel);
      void supabaseClient.removeChannel(presenceChannel);
      setRealtimeStatus('disconnected');
    };
  }, [applyServerClock, guestDiaryId, guestRealtimeChannel, isCloudGuest, refreshGuestOpeningState, supabaseClient]);

  // Creator Auth actions
  const signInCreator = useCallback(
    async (email: string, password: string) => {
      if (!supabaseClient) throw new Error('Supabase client is not configured yet.');
      const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
    },
    [supabaseClient]
  );

  const signUpCreator = useCallback(
    async (email: string, password: string): Promise<string | null> => {
      if (!supabaseClient) throw new Error('Supabase client is not configured yet.');
      const { data, error } = await supabaseClient.auth.signUp({ email, password });
      if (error) throw new Error(error.message);
      if (!data.session) {
        return 'Account created! Check your email to confirm, then sign in.';
      }
      return null;
    },
    [supabaseClient]
  );

  const signOutCreator = useCallback(async () => {
    if (!supabaseClient) return;
    await supabaseClient.auth.signOut();
  }, [supabaseClient]);

  // Creator Live actions
  const saveDraftToCloud = useCallback(
    async (slug?: string): Promise<CreatorDiarySummary | null> => {
      if (!creatorAccessToken) {
        setLiveError('Sign in first to save your diary to Supabase.');
        return null;
      }
      setLiveBusy(true);
      setLiveError('');
      try {
        const res = await saveCreatorDraft(creatorAccessToken, {
          diaryId: activeDiary?.id ?? null,
          slug,
          draftData: diaryData,
        });
        setActiveDiary(res.diary);
        return res.diary;
      } catch (err) {
        setLiveError(err instanceof Error ? err.message : 'Could not save draft.');
        return null;
      } finally {
        setLiveBusy(false);
      }
    },
    [activeDiary?.id, creatorAccessToken, diaryData]
  );

  const publishToCloud = useCallback(
    async (rotateInvite = false, slug?: string): Promise<string | null> => {
      if (!creatorAccessToken) {
        setLiveError('Sign in first to publish your diary.');
        return null;
      }
      setLiveBusy(true);
      setLiveError('');
      try {
        let targetId = activeDiary?.id ?? null;
        if (!targetId) {
          const created = await saveCreatorDraft(creatorAccessToken, {
            slug,
            draftData: diaryData,
          });
          targetId = created.diary.id;
          setActiveDiary(created.diary);
        }
        const res = await publishCreatorDiary(creatorAccessToken, targetId, diaryData, rotateInvite);
        setActiveDiary(res.diary);
        if (res.shareUrl) setLastShareUrl(res.shareUrl);
        return res.shareUrl;
      } catch (err) {
        setLiveError(err instanceof Error ? err.message : 'Could not publish diary.');
        return null;
      } finally {
        setLiveBusy(false);
      }
    },
    [activeDiary?.id, creatorAccessToken, diaryData]
  );

  const patchControls = useCallback(
    async (
      partial: Partial<
        Pick<DiaryRuntimeControls, 'chat_enabled' | 'ai_enabled' | 'chat_mode' | 'auto_react_enabled'>
      >
    ) => {
      if (!creatorAccessToken || !activeDiary?.id) return;
      setLiveError('');
      const prev = controlsRef.current;
      const optimistic: DiaryRuntimeControls = {
        diary_id: prev?.diary_id ?? activeDiary.id,
        chat_enabled: prev?.chat_enabled ?? true,
        ai_enabled: prev?.ai_enabled ?? true,
        chat_mode: prev?.chat_mode ?? 'hybrid',
        auto_react_enabled: prev?.auto_react_enabled ?? true,
        ...partial,
      };
      setControls(optimistic);
      try {
        const res = await updateCreatorControls(creatorAccessToken, activeDiary.id, partial);
        setControls(res.controls);
      } catch (err) {
        setControls(prev);
        setLiveError(err instanceof Error ? err.message : 'Could not update live controls.');
      }
    },
    [activeDiary?.id, creatorAccessToken]
  );

  const updateOpeningControls = useCallback(
    async (partial: {
      enabled?: boolean;
      openDate?: string;
      openTime?: string;
      timezone?: string;
      manualOverride?: 'auto' | 'open' | 'closed';
      countdownChatEnabled?: boolean;
    }): Promise<OpeningStatePayload | null> => {
      if (!creatorAccessToken || !activeDiary?.id) return null;
      setLiveError('');
      const prev = openingStateRef.current;
      if (prev) {
        setOpeningState({
          ...prev,
          ...(partial.manualOverride ? { manualOverride: partial.manualOverride } : {}),
          ...(typeof partial.countdownChatEnabled === 'boolean'
            ? { countdownChatEnabled: partial.countdownChatEnabled }
            : {}),
          ...(typeof partial.enabled === 'boolean' ? { enabled: partial.enabled } : {}),
        });
      }
      try {
        const res = await updateCreatorOpening(creatorAccessToken, activeDiary.id, partial);
        applyServerClock(res.serverNow);
        setOpeningState(res.openingState);
        return res.openingState;
      } catch (err) {
        setOpeningState(prev);
        setLiveError(err instanceof Error ? err.message : 'Could not update opening controls.');
        return null;
      }
    },
    [activeDiary?.id, applyServerClock, creatorAccessToken]
  );

  const sendCreatorChat = useCallback(
    async (content: string, replyToId?: string | null, expression: MascotExpression = 'happy') => {
      if (!creatorAccessToken || !activeDiary?.id) return;
      setLiveError('');
      const clientMessageId = `cr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const optimistic: DiaryMessage = {
        id: `tmp-${clientMessageId}`,
        diary_id: activeDiary.id,
        session_id: null,
        client_message_id: clientMessageId,
        reply_to_id: replyToId ?? null,
        sender_role: 'creator',
        content,
        expression,
        scene_index: null,
        ai_handled_at: null,
        metadata: {},
        created_at: new Date().toISOString(),
        pending: true,
      };
      setMessages((prev) => mergeMessageIdempotent(prev, optimistic));
      try {
        const res = await postCreatorMessage(creatorAccessToken, activeDiary.id, {
          content,
          replyToId,
          expression,
          clientMessageId,
        });
        setMessages((prev) => mergeMessageIdempotent(prev, res.message));
      } catch (err) {
        setMessages((prev) => markOptimisticMessageFailed(prev, clientMessageId));
        setLiveError(err instanceof Error ? err.message : 'Could not send message.');
        throw err;
      }
    },
    [activeDiary?.id, creatorAccessToken]
  );

  const runCreatorAiReply = useCallback(
    async (replyToId: string) => {
      if (!creatorAccessToken || !activeDiary?.id) return;
      setLiveError('');
      setLiveBusy(true);
      try {
        const res = await triggerCreatorAiReply(creatorAccessToken, activeDiary.id, replyToId);
        if (res.message) {
          setMessages((prev) => mergeMessageIdempotent(prev, res.message!));
        }
      } catch (err) {
        setLiveError(err instanceof Error ? err.message : 'Could not trigger Shin-chan AI reply.');
      } finally {
        setLiveBusy(false);
      }
    },
    [activeDiary?.id, creatorAccessToken]
  );

  const sendMascotReaction = useCallback(
    async (params: { expression: MascotExpression; message?: string; popCracker?: boolean }) => {
      if (!creatorAccessToken || !activeDiary?.id) return;
      setLiveError('');
      await postCreatorReaction(creatorAccessToken, activeDiary.id, params);
      // Also mirror gently inside creator's own corner mascot for immediate feedback
      emitCompanion({
        expression: params.expression,
        message: params.message,
        popCracker: params.popCracker,
      });
    },
    [activeDiary?.id, creatorAccessToken]
  );

  const updateEmojiSettings = useCallback(
    async (partial: Partial<EmojiReactionSettings>) => {
      if (!creatorAccessToken || !activeDiary?.id) return;
      setLiveError('');
      const prev = reactionSettingsRef.current;
      const optimistic = { ...prev, ...partial };
      setReactionSettings(optimistic);
      try {
        const res = await patchCreatorEmojiSettings(creatorAccessToken, activeDiary.id, partial);
        setReactionSettings(res.reactionSettings);
      } catch (err) {
        setReactionSettings(prev);
        setLiveError(err instanceof Error ? err.message : 'Could not update emoji reaction settings.');
      }
    },
    [activeDiary?.id, creatorAccessToken]
  );

  const sendEmojiReaction = useCallback(
    async (params: {
      emoji: string;
      mode: EmojiReactionMode;
      intensity: EmojiReactionIntensity;
      message?: string;
    }): Promise<{ ok: boolean; deliveredSessions: number; error?: string }> => {
      if (!creatorAccessToken || !activeDiary?.id) {
        return { ok: false, deliveredSessions: 0, error: 'Sign in and save your diary first.' };
      }
      setLiveError('');
      try {
        const clientEventId = `er-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const res = await postCreatorEmojiReaction(creatorAccessToken, activeDiary.id, {
          ...params,
          clientEventId,
        });
        return { ok: res.ok, deliveredSessions: res.deliveredSessions };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Could not send live reaction.';
        return { ok: false, deliveredSessions: 0, error: message };
      }
    },
    [activeDiary?.id, creatorAccessToken]
  );

  const generateResumeCodeForSession = useCallback(
    async (sessionId: string) => {
      if (!creatorAccessToken || !activeDiary?.id) return null;
      return createSessionResumeCode(creatorAccessToken, activeDiary.id, sessionId);
    },
    [activeDiary?.id, creatorAccessToken]
  );

  const revokeSession = useCallback(
    async (sessionId: string) => {
      if (!creatorAccessToken || !activeDiary?.id) return;
      await revokeGuestSession(creatorAccessToken, activeDiary.id, sessionId);
      setSessions((prev) =>
        prev.map((s) => (s.id === sessionId ? { ...s, revoked_at: new Date().toISOString() } : s))
      );
    },
    [activeDiary?.id, creatorAccessToken]
  );

  const toggleGuestSession = useCallback(
    async (enabled: boolean) => {
      if (!creatorAccessToken || !activeDiary?.id) return;
      setLiveError('');
      const prev = guestSessionEnabledRef.current;
      setGuestSessionEnabled(enabled);
      setGuestSessionSaving(true);
      try {
        const res = await patchCreatorGuestSession(creatorAccessToken, activeDiary.id, enabled);
        setGuestSessionEnabled(res.guestSessionEnabled);
      } catch (err) {
        setGuestSessionEnabled(prev);
        setLiveError(err instanceof Error ? err.message : 'Could not update guest session state.');
      } finally {
        setGuestSessionSaving(false);
      }
    },
    [activeDiary?.id, creatorAccessToken]
  );

  // Guest actions
  const recoverGuestWithCode = useCallback(
    async (slug: string, code: string): Promise<boolean> => {
      setGuestLoading(true);
      setGuestError('');
      try {
        const res = await startOrRecoverGuestSession({ slug, resumeCode: code });
        if (res.sessionToken) guestTokenRef.current = res.sessionToken;
        setIsCloudGuest(true);
        setGuestSessionEnabled(res.guestSessionEnabled ?? true);
        setGuestSlug(res.slug);
        setGuestDiaryId(res.diaryId);
        setGuestSessionId(res.sessionId);
        setGuestRealtimeChannel(res.realtimeChannel);
        setGuestPinVerified(res.pinVerified);
        setControls(res.controls);
        setMessages(res.messages ?? []);
        applyServerClock(res.serverNow);
        if (res.openingState) setOpeningState(res.openingState);
        if (res.reactionSettings) setReactionSettings(res.reactionSettings);
        if (res.publishedData) {
          patchData(normalizeDiaryData(res.publishedData as Partial<DiaryData>));
        }
        setMode('gift');
        setScene((res.pinVerified ? Math.max(1, res.currentScene) : 0) as SceneId);
        return true;
      } catch (err) {
        if (isGuestDisabledError(err)) {
          setIsCloudGuest(true);
          setGuestSessionEnabled(false);
          setGuestError('');
          diaryAudio.stopBirthdaySong(false);
          diaryAudio.stopMusic();
          return false;
        }
        setGuestError(err instanceof Error ? err.message : 'Recovery code failed.');
        return false;
      } finally {
        setGuestLoading(false);
      }
    },
    [applyServerClock, patchData, setMode, setScene]
  );

  const unlockCloudGuestPin = useCallback(
    async (pin: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await submitGuestPinUnlock(guestTokenRef.current, pin);
        setGuestPinVerified(true);
        if (res.publishedData) {
          patchData(normalizeDiaryData(res.publishedData as Partial<DiaryData>));
        }
        if (res.messages) setMessages(res.messages);
        if (res.controls) setControls(res.controls);
        return { ok: true };
      } catch (err) {
        if (isGuestDisabledError(err)) {
          setGuestSessionEnabled(false);
          diaryAudio.stopBirthdaySong(false);
          diaryAudio.stopMusic();
        }
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Incorrect PIN.',
        };
      }
    },
    [patchData]
  );

  const sendGuestChat = useCallback(
    async (content: string, sceneIndex: number): Promise<{ aiError?: string }> => {
      const clientMessageId = `g-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const optimistic: DiaryMessage = {
        id: `tmp-${clientMessageId}`,
        diary_id: guestDiaryId ?? 'guest',
        session_id: guestSessionIdRef.current,
        client_message_id: clientMessageId,
        reply_to_id: null,
        sender_role: 'guest',
        content,
        expression: null,
        scene_index: sceneIndex,
        ai_handled_at: null,
        metadata: {},
        created_at: new Date().toISOString(),
        pending: true,
      };
      // Show guest message immediately before server/AI roundtrip finishes
      setMessages((prev) => mergeMessageIdempotent(prev, optimistic));
      try {
        const res = await postGuestMessage(guestTokenRef.current, {
          content,
          sceneIndex,
          clientMessageId,
        });
        setMessages((prev) => {
          let next = mergeMessageIdempotent(prev, res.guestMessage);
          if (res.aiMessage) next = mergeMessageIdempotent(next, res.aiMessage);
          return next;
        });
        if (res.aiMessage) {
          emitCompanion({
            expression: res.aiMessage.expression ?? 'happy',
            message: res.aiMessage.content.slice(0, 140),
            popCracker: res.aiMessage.expression === 'celebrating',
          });
        }
        return { aiError: res.aiError };
      } catch (err) {
        setMessages((prev) => markOptimisticMessageFailed(prev, clientMessageId));
        if (isGuestDisabledError(err)) {
          setGuestSessionEnabled(false);
          diaryAudio.stopBirthdaySong(false);
          diaryAudio.stopMusic();
        }
        throw err;
      }
    },
    [guestDiaryId]
  );

  const reportGuestActivity = useCallback(
    (
      kind: 'game_completed' | 'letter_opened' | 'cake_cut' | 'scene_viewed',
      sceneIndex?: number,
      label?: string
    ) => {
      if (!isCloudGuest || !guestSessionIdRef.current || !guestSessionEnabledRef.current) return;
      // Deduplicate one-shot milestone events per session so Creator timeline stays clean
      if (kind !== 'scene_viewed') {
        const key = `${guestSessionIdRef.current}:${kind}:${sceneIndex ?? ''}`;
        if (reportedActivityKeysRef.current.has(key)) return;
        reportedActivityKeysRef.current.add(key);
      }
      if (typeof sceneIndex === 'number') {
        setVisitedScenes((prev) => mergeVisitedScenes(prev, sceneIndex));
      }
      void postGuestActivity(guestTokenRef.current, { kind, sceneIndex, label }).catch((err) => {
        if (isGuestDisabledError(err)) {
          setGuestSessionEnabled(false);
          diaryAudio.stopBirthdaySong(false);
          diaryAudio.stopMusic();
        }
      });
    },
    [isCloudGuest]
  );

  const sendSandboxPreviewChat = useCallback(
    async (
      message: string,
      sceneIndex: number,
      previewData: DiaryData,
      history: { sender_role: string; content: string }[]
    ) => {
      if (!creatorAccessToken) {
        throw new Error('Sign in to your creator account in the Live tab to test AI replies.');
      }
      return requestSandboxAiChat(creatorAccessToken, {
        message,
        sceneIndex,
        diaryData: previewData,
        history,
      });
    },
    [creatorAccessToken]
  );

  const guestOnlineCount = useMemo(
    () => presence.filter((p) => p.role === 'guest').length,
    [presence]
  );

  const value = useMemo<LiveContextValue>(
    () => ({
      capabilities,
      supabaseReady,
      realtimeStatus,
      creatorUser,
      creatorAccessToken,
      authLoading,
      signInCreator,
      signUpCreator,
      signOutCreator,
      activeDiary,
      controls,
      sessions,
      messages,
      presence,
      guestOnlineCount,
      guestActivity,
      visitedScenes,
      lastShareUrl,
      liveBusy,
      liveError,
      clearLiveError: () => setLiveError(''),
      refreshCreatorWorkspace,
      saveDraftToCloud,
      publishToCloud,
      patchControls,
      updateOpeningControls,
      sendCreatorChat,
      runCreatorAiReply,
      sendMascotReaction,
      reactionSettings,
      updateEmojiSettings,
      sendEmojiReaction,
      generateResumeCodeForSession,
      revokeSession,
      guestSessionEnabled,
      guestSessionSaving,
      toggleGuestSession,
      isCloudGuest,
      guestSlug,
      guestSessionId,
      guestPinVerified,
      guestLoading,
      guestError,
      openingState,
      getAuthoritativeNowMs,
      refreshGuestOpeningState,
      recoverGuestWithCode,
      unlockCloudGuestPin,
      sendGuestChat,
      reportGuestActivity,
      sendSandboxPreviewChat,
    }),
    [
      activeDiary,
      authLoading,
      capabilities,
      controls,
      creatorAccessToken,
      creatorUser,
      generateResumeCodeForSession,
      getAuthoritativeNowMs,
      guestActivity,
      guestError,
      guestLoading,
      guestOnlineCount,
      guestPinVerified,
      guestSessionEnabled,
      guestSessionId,
      guestSessionSaving,
      guestSlug,
      isCloudGuest,
      lastShareUrl,
      liveBusy,
      liveError,
      messages,
      openingState,
      patchControls,
      presence,
      publishToCloud,
      reactionSettings,
      realtimeStatus,
      recoverGuestWithCode,
      refreshCreatorWorkspace,
      refreshGuestOpeningState,
      reportGuestActivity,
      revokeSession,
      runCreatorAiReply,
      saveDraftToCloud,
      sendCreatorChat,
      sendEmojiReaction,
      sendGuestChat,
      sendMascotReaction,
      sendSandboxPreviewChat,
      sessions,
      signInCreator,
      signOutCreator,
      signUpCreator,
      supabaseReady,
      toggleGuestSession,
      unlockCloudGuestPin,
      updateEmojiSettings,
      updateOpeningControls,
      visitedScenes,
    ]
  );

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
};

export function useLive(): LiveContextValue {
  const ctx = useContext(LiveContext);
  if (!ctx) throw new Error('useLive must be used inside LiveProvider');
  return ctx;
}
