import React from 'react';
import {
  BookOpen,
  Cake,
  Check,
  Clock,
  Heart,
  KeyRound,
  MailOpen,
  MessageCircle,
  Radio,
  Sparkles,
} from 'lucide-react';
import type {
  DiaryGuestSessionSummary,
  DiaryMessage,
  GuestActivityEvent,
  GuestActivityKind,
  PresenceEntry,
  RealtimeConnectionStatus,
} from '../../types/live';
import {
  SCENE_SHORT_LABELS,
  formatRelativeTime,
  getSceneLabel,
} from '../../utils/liveActivity';

interface LiveGuestActivityProps {
  realtimeStatus: RealtimeConnectionStatus;
  presence: PresenceEntry[];
  sessions: DiaryGuestSessionSummary[];
  messages: DiaryMessage[];
  activity: GuestActivityEvent[];
  visitedScenes: number[];
}

function getActivityIcon(kind: GuestActivityKind) {
  switch (kind) {
    case 'joined':
    case 'recovered':
      return Sparkles;
    case 'unlocked':
      return KeyRound;
    case 'scene_viewed':
      return BookOpen;
    case 'game_completed':
      return Check;
    case 'letter_opened':
      return MailOpen;
    case 'cake_cut':
      return Cake;
    case 'message_sent':
      return MessageCircle;
    case 'reaction_sent':
      return Heart;
    default:
      return Clock;
  }
}

export const LiveGuestActivity: React.FC<LiveGuestActivityProps> = ({
  realtimeStatus,
  presence,
  sessions,
  messages,
  activity,
  visitedScenes,
}) => {
  const activeGuestPresence = presence.find((p) => p.role === 'guest');
  const activeSessions = sessions.filter((s) => !s.revoked_at);
  const latestSession = activeSessions[0] ?? sessions[0] ?? null;

  const isGuestOnline = Boolean(activeGuestPresence);
  const currentSceneIndex =
    typeof activeGuestPresence?.currentScene === 'number'
      ? activeGuestPresence.currentScene
      : latestSession
      ? latestSession.current_scene
      : null;

  const currentSceneLabel =
    currentSceneIndex !== null ? getSceneLabel(currentSceneIndex) : null;

  const latestEvent = activity[0] ?? null;
  const lastGuestMessage = [...messages]
    .reverse()
    .find((m) => m.sender_role === 'guest');
  const guestMessageCount = messages.filter((m) => m.sender_role === 'guest').length;
  const creatorMessageCount = messages.filter((m) => m.sender_role === 'creator').length;

  const statusLabel =
    realtimeStatus === 'reconnecting'
      ? 'Reconnecting…'
      : realtimeStatus === 'connecting'
      ? 'Connecting…'
      : realtimeStatus === 'disconnected'
      ? 'Offline'
      : isGuestOnline
      ? 'Online now'
      : latestSession
      ? 'Offline'
      : 'Waiting';

  const statusSubtext =
    realtimeStatus === 'reconnecting'
      ? 'Restoring live link — new activity will catch up automatically.'
      : isGuestOnline
      ? 'Guest connection is active right now.'
      : latestSession
      ? `Last active ${formatRelativeTime(latestSession.last_seen_at)}.`
      : 'No guest has opened the birthday link yet.';

  return (
    <section
      aria-label="Live guest activity"
      className="rounded-[20px] bg-[#fdfaf4] border border-[#3a2a24]/14 p-5 space-y-5"
    >
      {/* Header row */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-dashed border-[#3a2a24]/15 pb-3.5">
        <div>
          <p className="font-label text-[#7a3e48]">live guest activity</p>
          <h3 className="font-display text-xl font-semibold text-ink mt-0.5 leading-snug">
            {isGuestOnline && currentSceneLabel
              ? `Currently reading: ${currentSceneLabel}`
              : currentSceneLabel
              ? `Last page reached: ${currentSceneLabel}`
              : 'Quiet diary — waiting for your guest'}
          </h3>
          <p className="font-mono text-[11px] text-ink-muted mt-0.5">
            {statusSubtext}
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#3a2a24]/14 bg-[#f8f1e4] font-mono text-[11px] text-ink shrink-0">
          <Radio
            className={`w-3.5 h-3.5 ${
              realtimeStatus === 'reconnecting' || realtimeStatus === 'connecting'
                ? 'text-[#b5893a]'
                : isGuestOnline && realtimeStatus === 'connected'
                ? 'text-sage-deep'
                : 'text-ink-muted'
            }`}
          />
          <span>{statusLabel}</span>
        </div>
      </div>

      {/* Calm factual summary row — unboxed typographic hairline columns */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-dashed border-[#3a2a24]/14 pb-4">
        <div className="space-y-0.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
            Latest activity
          </p>
          <p className="font-display text-[0.98rem] text-ink leading-snug">
            {latestEvent ? latestEvent.summary : 'No events recorded yet'}
          </p>
          {latestEvent && (
            <p className="font-mono text-[10px] text-ink-muted">
              {formatRelativeTime(latestEvent.createdAt)}
            </p>
          )}
        </div>

        <div className="space-y-0.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
            Pages visited
          </p>
          <p className="font-display text-[0.98rem] text-ink leading-snug tabular-nums">
            {visitedScenes.length > 0
              ? `${visitedScenes.length} of ${SCENE_SHORT_LABELS.length} chapters`
              : 'Not opened yet'}
          </p>
          {latestSession && (
            <p className="font-mono text-[10px] text-ink-muted">
              {latestSession.pin_verified ? 'Clasp unlocked' : 'At lock screen'}
            </p>
          )}
        </div>

        <div className="space-y-0.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
            Notes exchanged
          </p>
          <p className="font-display text-[0.98rem] text-ink leading-snug tabular-nums">
            {guestMessageCount + creatorMessageCount > 0
              ? `${guestMessageCount} from guest · ${creatorMessageCount} from you`
              : 'No notes yet'}
          </p>
          {lastGuestMessage && (
            <p className="font-mono text-[10px] text-ink-muted truncate">
              “{lastGuestMessage.content.slice(0, 46)}
              {lastGuestMessage.content.length > 46 ? '…' : ''}”
            </p>
          )}
        </div>
      </div>

      {/* Chapter trail */}
      <div className="space-y-2">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
          Diary journey
        </p>
        <div className="flex flex-wrap gap-x-3 gap-y-1.5 items-center">
          {[0, 1, 2, 3, 4, 5, 6, 7, 9, 8, 10].map((sceneIdx) => {
            const label = SCENE_SHORT_LABELS[sceneIdx] ?? String(sceneIdx);
            const isCurrent =
              currentSceneIndex === sceneIdx && (isGuestOnline || Boolean(latestSession));
            const isVisited = visitedScenes.includes(sceneIdx);
            return (
              <span
                key={sceneIdx}
                className={`inline-flex items-center gap-1 font-mono text-[11px] transition-colors ${
                  isCurrent
                    ? 'text-[#7a3e48] font-semibold underline decoration-[#7a3e48]/50 underline-offset-4'
                    : isVisited
                    ? 'text-ink'
                    : 'text-ink-muted/60'
                }`}
              >
                {isVisited && !isCurrent && (
                  <Check className="w-3 h-3 text-sage-deep shrink-0" />
                )}
                <span>{label}</span>
              </span>
            );
          })}
        </div>
      </div>

      {/* Chronological activity timeline */}
      <div className="space-y-2.5">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
          Recent moments
        </p>
        {activity.length === 0 ? (
          <p className="font-hand text-xl text-ink-muted py-2">
            Moments appear here in real time once your guest opens the diary.
          </p>
        ) : (
          <ol className="max-h-[210px] overflow-y-auto space-y-2 pr-1">
            {activity.slice(0, 20).map((item) => {
              const Icon = getActivityIcon(item.kind);
              return (
                <li
                  key={item.id}
                  className="flex items-start gap-2.5 text-sm border-b border-[#3a2a24]/7 pb-2 last:border-b-0 last:pb-0"
                >
                  <span className="mt-0.5 w-5 h-5 rounded-full bg-[#f4e8e9] text-[#7a3e48] flex items-center justify-center shrink-0">
                    <Icon className="w-3 h-3" strokeWidth={1.8} />
                  </span>
                  <div className="min-w-0 flex-1 flex flex-wrap items-baseline justify-between gap-x-2">
                    <span className="font-display text-[0.92rem] text-ink leading-snug">
                      {item.summary}
                    </span>
                    <span className="font-mono text-[10px] text-ink-muted tabular-nums shrink-0">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
};
