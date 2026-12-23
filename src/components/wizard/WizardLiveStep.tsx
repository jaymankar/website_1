import React, { useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  LogOut,
  PartyPopper,
  Radio,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { useDiary } from '../../context/DiaryContext';
import { useLive } from '../../context/LiveContext';
import { MASCOT_EXPRESSIONS, type MascotExpression } from '../../types/diary';
import type { ChatMode } from '../../types/live';
import { getShortSceneLabel } from '../../utils/liveActivity';
import { EmojiReactionPanel } from './EmojiReactionPanel';
import { LiveGuestActivity } from './LiveGuestActivity';

export const WizardLiveStep: React.FC = () => {
  const { data, updateData } = useDiary();
  const {
    capabilities,
    supabaseReady,
    realtimeStatus,
    creatorUser,
    authLoading,
    signInCreator,
    signUpCreator,
    signOutCreator,
    activeDiary,
    controls,
    openingState,
    sessions,
    messages,
    presence,
    guestOnlineCount,
    guestActivity,
    visitedScenes,
    lastShareUrl,
    liveBusy,
    liveError,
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
  } = useLive();

  // Auth form state
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authFeedback, setAuthFeedback] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Publishing state
  const [slugInput, setSlugInput] = useState(activeDiary?.slug ?? '');
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Live messaging & reaction state
  const [creatorMsg, setCreatorMsg] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [reactionExpr, setReactionExpr] = useState<MascotExpression>('celebrating');
  const [reactionText, setReactionText] = useState('');
  const [reactionCracker, setReactionCracker] = useState(true);
  const [resumeCodes, setResumeCodes] = useState<Record<string, string>>({});

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthFeedback('');
    setAuthBusy(true);
    try {
      if (authMode === 'signin') {
        await signInCreator(email.trim(), password);
      } else {
        const notice = await signUpCreator(email.trim(), password);
        if (notice) setAuthFeedback(notice);
      }
    } catch (err) {
      setAuthFeedback(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSendCreatorMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = creatorMsg.trim();
    if (!content) return;
    // Clear immediately so typing stays effortless; optimistic bubble renders instantly
    setCreatorMsg('');
    setSendingMsg(true);
    try {
      const latestUnhandledGuest = [...messages]
        .reverse()
        .find((m) => m.sender_role === 'guest' && !m.ai_handled_at);
      await sendCreatorChat(content, latestUnhandledGuest?.id ?? null, 'happy');
    } catch {
      // Restore draft if sending failed
      setCreatorMsg((curr) => curr || content);
    } finally {
      setSendingMsg(false);
    }
  };

  const handleCopyUrl = async () => {
    if (!lastShareUrl) return;
    try {
      await navigator.clipboard.writeText(lastShareUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  const handleGenerateResume = async (sessionId: string) => {
    const res = await generateResumeCodeForSession(sessionId);
    if (res?.resumeCode) {
      setResumeCodes((prev) => ({ ...prev, [sessionId]: res.resumeCode }));
    }
  };

  const missingSecrets: string[] = [];
  if (!capabilities.supabaseConfigured) {
    missingSecrets.push('SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY');
  }
  if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY) {
    missingSecrets.push('VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY');
  }
  if (!capabilities.geminiConfigured) {
    missingSecrets.push('GEMINI_API_KEY');
  }

  return (
    <div className="space-y-6">
      {/* Configuration notice (honest, never asks user to paste secrets into UI) */}
      {missingSecrets.length > 0 && (
        <div className="rounded-[18px] bg-[#f8eedb] border border-[#b5893a]/30 p-4 space-y-2">
          <div className="flex items-center gap-2 text-ink">
            <ShieldAlert className="w-4 h-4 text-terracotta shrink-0" />
            <p className="font-display text-base font-semibold">
              Connect Supabase &amp; Gemini secrets to activate live mode
            </p>
          </div>
          <p className="font-mono text-[11px] text-ink-soft leading-relaxed">
            Missing environment variables: <span className="text-ink">{missingSecrets.join(', ')}</span>.
            Configure these in <strong>Settings &rarr; Secrets</strong> and run{' '}
            <code>supabase.schema.sql</code> in your Supabase SQL Editor. Your local diary editor and
            Live Preview still work offline in the meantime.
          </p>
        </div>
      )}

      {/* Creator Auth gate */}
      {!supabaseReady ? (
        <div className="rounded-[20px] bg-[#f8f1e4] border border-[#3a2a24]/12 p-6 text-center space-y-2">
          <p className="font-hand text-2xl text-ink">
            Live sync, messaging, and guest presence are waiting for Supabase keys.
          </p>
          <p className="font-mono text-xs text-ink-muted">
            No simulated chat or fake online status is shown until real credentials are connected.
          </p>
        </div>
      ) : authLoading ? (
        <div className="rounded-[20px] bg-[#f8f1e4] border border-[#3a2a24]/12 p-8 text-center font-hand text-2xl text-ink-soft">
          checking creator session…
        </div>
      ) : !creatorUser ? (
        <form
          onSubmit={(e) => void handleAuthSubmit(e)}
          className="max-w-md mx-auto rounded-[20px] bg-[#f8f1e4] border border-[#3a2a24]/14 p-6 space-y-4"
        >
          <div>
            <p className="font-label text-terracotta">supabase auth</p>
            <h3 className="font-display text-2xl text-ink font-semibold mt-1">
              {authMode === 'signin' ? 'Sign in as creator' : 'Create creator account'}
            </h3>
            <p className="font-mono text-[11px] text-ink-muted mt-1">
              Only the authenticated diary owner can edit drafts, view chats, or trigger live reactions.
            </p>
          </div>

          <label className="block space-y-1">
            <span className="font-label text-ink-muted">email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="diary-input text-sm"
              placeholder="you@example.com"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-label text-ink-muted">password</span>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="diary-input text-sm"
              placeholder="••••••••"
            />
          </label>

          {authFeedback && (
            <p className="rounded-xl bg-[#f2dfe2] border border-terracotta/25 px-3 py-2 font-mono text-xs text-terracotta">
              {authFeedback}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button type="submit" disabled={authBusy} className="cloth-btn text-sm py-2.5 px-5">
              <span>{authBusy ? 'Please wait…' : authMode === 'signin' ? 'Sign in' : 'Sign up'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode((m) => (m === 'signin' ? 'signup' : 'signin'));
                setAuthFeedback('');
              }}
              className="font-mono text-xs text-ink-soft underline underline-offset-2 cursor-pointer"
            >
              {authMode === 'signin' ? 'Need an account?' : 'Have an account?'}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-6">
          {/* Creator status bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-[#f8f1e4] border border-[#3a2a24]/12 px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-ink">
                <Radio
                  className={`w-3.5 h-3.5 ${
                    realtimeStatus === 'connected'
                      ? 'text-sage-deep'
                      : realtimeStatus === 'reconnecting' || realtimeStatus === 'connecting'
                      ? 'text-[#b5893a]'
                      : 'text-ink-muted'
                  }`}
                />
                <span>
                  {realtimeStatus === 'connected'
                    ? 'realtime connected'
                    : realtimeStatus === 'reconnecting'
                    ? 'reconnecting…'
                    : realtimeStatus === 'connecting'
                    ? 'connecting…'
                    : 'offline'}
                </span>
              </span>
              <span className="font-mono text-xs text-ink-muted">
                {guestOnlineCount > 0
                  ? `${guestOnlineCount} guest online`
                  : 'no guest connected right now'}
              </span>
              <span className="font-mono text-[11px] text-ink-muted truncate max-w-[200px]">
                {creatorUser.email}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void refreshCreatorWorkspace()}
                className="linen-btn text-xs py-1.5 px-3"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={() => void signOutCreator()}
                className="linen-btn text-xs py-1.5 px-3"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </div>

          {liveError && (
            <p className="rounded-xl bg-[#f2dfe2] border border-terracotta/30 px-4 py-2.5 font-mono text-xs text-terracotta">
              {liveError}
            </p>
          )}

          {/* Publish & Share link */}
          <div className="rounded-[20px] bg-[#fdfaf4] border border-[#3a2a24]/14 p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-label text-terracotta">publish &amp; guest link</p>
                <h3 className="font-display text-xl font-semibold text-ink mt-0.5">
                  {activeDiary?.status === 'published'
                    ? `Live diary: /?gift=${activeDiary.slug}`
                    : 'Save & publish to create a private guest link'}
                </h3>
              </div>
              <span className="font-mono text-[11px] text-ink-muted">
                {activeDiary?.status === 'published' ? 'published' : 'draft'}
              </span>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <label className="flex-1 min-w-[180px] space-y-1">
                <span className="font-label text-ink-muted">diary link slug</span>
                <input
                  type="text"
                  value={slugInput}
                  onChange={(e) => setSlugInput(e.target.value)}
                  placeholder={activeDiary?.slug || `${data.herName || 'birthday'}-diary`}
                  className="diary-input font-mono text-sm py-2"
                />
              </label>

              <button
                type="button"
                disabled={liveBusy}
                onClick={() => void saveDraftToCloud(slugInput.trim() || undefined)}
                className="linen-btn text-xs py-2.5 px-4"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Save draft</span>
              </button>

              <button
                type="button"
                disabled={liveBusy}
                onClick={() => void publishToCloud(false, slugInput.trim() || undefined)}
                className="cloth-btn text-xs py-2.5 px-4"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{activeDiary?.status === 'published' ? 'Update live gift' : 'Publish gift'}</span>
              </button>

              {activeDiary?.status === 'published' && (
                <button
                  type="button"
                  disabled={liveBusy}
                  onClick={() => void publishToCloud(true, slugInput.trim() || undefined)}
                  className="linen-btn text-xs py-2.5 px-3"
                >
                  Rotate link
                </button>
              )}
            </div>

            {lastShareUrl && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[#f4ead9] border border-[#3a2a24]/14 px-3 py-2">
                <span className="flex-1 min-w-0 truncate font-mono text-[11px] text-ink">
                  {lastShareUrl}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyUrl()}
                  className="linen-btn text-[11px] py-1 px-2.5"
                >
                  {copiedUrl ? <Check className="w-3 h-3 text-sage-deep" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedUrl ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            )}

            {/* Guest Session ON / OFF switch */}
            <div className="pt-3 border-t border-dashed border-[#3a2a24]/16 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-[200px] flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-label text-ink">guest session</span>
                  <span
                    className={`inline-block rounded-md px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider border ${
                      guestSessionEnabled
                        ? 'bg-[#e3ece0] border-sage-deep/35 text-sage-deep'
                        : 'bg-[#f4e4e6] border-terracotta/30 text-terracotta'
                    }`}
                  >
                    {guestSessionEnabled ? 'on' : 'off'}
                  </span>
                </div>
                <p className="font-mono text-[11px] text-ink-muted leading-relaxed">
                  {!activeDiary
                    ? 'Save or publish your diary first to pause or resume guest link access.'
                    : guestSessionEnabled
                    ? 'Guests can open the diary link, enter their PIN, and continue live sessions.'
                    : 'Paused — new visits and open guest tabs show a quiet break note instead of the diary.'}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={guestSessionEnabled}
                aria-label={guestSessionEnabled ? 'Turn guest session off' : 'Turn guest session on'}
                disabled={!activeDiary || guestSessionSaving}
                onClick={() => void toggleGuestSession(!guestSessionEnabled)}
                className={`relative inline-flex h-8 w-[76px] shrink-0 items-center rounded-full border px-1.5 transition-colors duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  guestSessionEnabled
                    ? 'bg-[#8fa68a] border-[#5f785a]/50 justify-end'
                    : 'bg-[#e6d7c3] border-[#3a2a24]/20 justify-start'
                }`}
              >
                <span
                  className={`font-mono text-[10px] font-medium uppercase tracking-wider pointer-events-none select-none ${
                    guestSessionEnabled ? 'mr-auto ml-1.5 text-[#fffdf8]' : 'ml-auto mr-1.5 text-ink-soft'
                  }`}
                >
                  {guestSessionSaving ? '…' : guestSessionEnabled ? 'on' : 'off'}
                </span>
                <span
                  aria-hidden="true"
                  className="inline-block h-6 w-6 rounded-full bg-[#fffdf8] border border-[#3a2a24]/15 shadow-sm transition-transform duration-200"
                />
              </button>
            </div>
          </div>

          {/* Dedicated Live Guest Activity overview */}
          {activeDiary && (
            <LiveGuestActivity
              realtimeStatus={realtimeStatus}
              presence={presence}
              sessions={sessions}
              messages={messages}
              activity={guestActivity}
              visitedScenes={visitedScenes}
            />
          )}

          {/* Controls + Reactions grid */}
          {activeDiary && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Live controls */}
              <div className="lg:col-span-5 rounded-[20px] bg-[#fdfaf4] border border-[#3a2a24]/14 p-5 space-y-4">
                <p className="font-label text-ink-muted">live interaction controls</p>

                <div className="space-y-2">
                  <span className="font-mono text-[11px] text-ink-soft block">conversation mode</span>
                  <div className="inline-flex p-1 rounded-xl bg-[#ede2cf] gap-1">
                    {(['ai', 'hybrid', 'creator'] as ChatMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => void patchControls({ chat_mode: m })}
                        className={`px-3.5 py-1.5 rounded-lg font-mono text-xs cursor-pointer transition-all ${
                          (controls?.chat_mode ?? 'hybrid') === m
                            ? 'bg-[#fffcf6] text-ink shadow-sm font-medium'
                            : 'text-ink-soft hover:text-ink'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  {[
                    {
                      key: 'chat_enabled' as const,
                      label: 'Guest chat enabled',
                      val: controls?.chat_enabled ?? true,
                    },
                    {
                      key: 'ai_enabled' as const,
                      label: 'AI Shin-chan enabled',
                      val: controls?.ai_enabled ?? true,
                    },
                    {
                      key: 'auto_react_enabled' as const,
                      label: 'Auto mascot reactions',
                      val: controls?.auto_react_enabled ?? true,
                    },
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => void patchControls({ [item.key]: !item.val })}
                      className={`w-full flex items-center justify-between rounded-xl px-3.5 py-2 border font-mono text-xs cursor-pointer ${
                        item.val
                          ? 'bg-[#e3ece0] border-sage-deep/35 text-ink'
                          : 'bg-[#f3eadb] border-[#3a2a24]/15 text-ink-muted'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span>{item.val ? 'on' : 'off'}</span>
                    </button>
                  ))}
                </div>

                {/* Live opening schedule override (independent of publishing) */}
                <div className="pt-3 border-t border-dashed border-[#3a2a24]/16 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-label text-terracotta">opening door &amp; countdown</p>
                    <span className="font-mono text-[10px] text-ink-muted">
                      {openingState?.isOpened ? 'open' : 'waiting'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#ede2cf]">
                    {(['auto', 'open', 'closed'] as const).map((ov) => {
                      const active = (openingState?.manualOverride ?? data.countdown.manualOverride) === ov;
                      return (
                        <button
                          key={ov}
                          type="button"
                          onClick={() => {
                            updateData('countdown', { ...data.countdown, manualOverride: ov });
                            void updateOpeningControls({ manualOverride: ov });
                          }}
                          className={`px-2 py-1.5 rounded-lg font-mono text-[11px] cursor-pointer transition-all ${
                            active
                              ? 'bg-[#fffcf6] text-ink shadow-sm font-medium'
                              : 'text-ink-soft hover:text-ink'
                          }`}
                        >
                          {ov === 'auto' ? 'Auto' : ov === 'open' ? 'Open' : 'Closed'}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !(openingState?.countdownChatEnabled ?? data.countdown.countdownChatEnabled);
                      updateData('countdown', { ...data.countdown, countdownChatEnabled: next });
                      void updateOpeningControls({ countdownChatEnabled: next });
                    }}
                    className={`w-full flex items-center justify-between rounded-xl px-3.5 py-2 border font-mono text-xs cursor-pointer ${
                      (openingState?.countdownChatEnabled ?? data.countdown.countdownChatEnabled)
                        ? 'bg-[#e3ece0] border-sage-deep/35 text-ink'
                        : 'bg-[#f3eadb] border-[#3a2a24]/15 text-ink-muted'
                    }`}
                  >
                    <span>Countdown chat</span>
                    <span>
                      {(openingState?.countdownChatEnabled ?? data.countdown.countdownChatEnabled) ? 'on' : 'off'}
                    </span>
                  </button>
                </div>

                {/* Remote mascot trigger */}
                <div className="pt-3 border-t border-dashed border-[#3a2a24]/16 space-y-2.5">
                  <p className="font-label text-terracotta">trigger live mascot reaction</p>
                  <select
                    value={reactionExpr}
                    onChange={(e) => setReactionExpr(e.target.value as MascotExpression)}
                    className="diary-input font-mono text-xs py-2"
                  >
                    {MASCOT_EXPRESSIONS.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={reactionText}
                    onChange={(e) => setReactionText(e.target.value)}
                    placeholder="Optional bubble message…"
                    className="diary-input font-hand text-xl py-1.5"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 font-mono text-[11px] text-ink-soft cursor-pointer">
                      <input
                        type="checkbox"
                        checked={reactionCracker}
                        onChange={(e) => setReactionCracker(e.target.checked)}
                      />
                      <span>Pop cracker</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        void sendMascotReaction({
                          expression: reactionExpr,
                          message: reactionText.trim() || undefined,
                          popCracker: reactionCracker,
                        });
                        setReactionText('');
                      }}
                      className="linen-btn text-xs py-1.5 px-3"
                    >
                      <PartyPopper className="w-3.5 h-3.5 text-terracotta" />
                      <span>Trigger</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Live emoji reactions, chat & sessions */}
              <div className="lg:col-span-7 flex flex-col gap-5">
                <EmojiReactionPanel
                  diaryId={activeDiary.id}
                  settings={reactionSettings}
                  guestOnlineCount={guestOnlineCount}
                  realtimeConnected={realtimeStatus === 'connected'}
                  onUpdateSettings={updateEmojiSettings}
                  onSendLive={sendEmojiReaction}
                />

                <div className="rounded-[20px] bg-[#fdfaf4] border border-[#3a2a24]/14 p-5 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-label text-ink-muted">live creator-guest chat</p>
                    <span className="font-mono text-[10px] text-ink-muted">
                      {messages.length} messages
                    </span>
                  </div>

                  <div className="max-h-[260px] min-h-[160px] overflow-y-auto space-y-2.5 pr-1">
                    {messages.length === 0 ? (
                      <p className="font-hand text-xl text-ink-muted text-center py-8">
                        Waiting for the first message…
                      </p>
                    ) : (
                      messages.map((m) => (
                        <div
                          key={m.id}
                          className={`flex flex-col ${
                            m.sender_role === 'creator' ? 'items-end' : 'items-start'
                          }`}
                        >
                          <div className="flex items-center gap-2 px-1 mb-0.5">
                            <span className="font-mono text-[10px] text-ink-muted">
                              {m.sender_role}
                              {m.scene_index !== null ? ` · ${getShortSceneLabel(m.scene_index)}` : ''}
                              {m.pending ? ' · sending…' : m.failed ? ' · failed to send' : ''}
                            </span>
                            {m.sender_role === 'guest' && !m.ai_handled_at && !m.pending && (
                              <button
                                type="button"
                                disabled={liveBusy}
                                onClick={() => void runCreatorAiReply(m.id)}
                                className="font-mono text-[10px] text-terracotta underline underline-offset-2 cursor-pointer"
                              >
                                Let AI reply
                              </button>
                            )}
                          </div>
                          <div
                            className={`max-w-[85%] rounded-2xl px-3.5 py-2 border text-sm break-words ${
                              m.failed
                                ? 'bg-[#f8e6e8] border-[#9c5964]/45 text-ink'
                                : m.sender_role === 'creator'
                                ? 'bg-[#e3ece0] border-sage-deep/30 text-ink'
                                : m.sender_role === 'ai'
                                ? 'bg-[#f8f1e4] border-[#3a2a24]/15 text-ink'
                                : 'bg-[#fffdf8] border-terracotta/30 text-ink'
                            } ${m.pending ? 'opacity-75' : ''}`}
                          >
                            <p className="font-hand text-xl leading-snug m-0 whitespace-pre-wrap">
                              {m.content}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <form onSubmit={(e) => void handleSendCreatorMsg(e)} className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={creatorMsg}
                      onChange={(e) => setCreatorMsg(e.target.value)}
                      placeholder={`Reply directly as ${data.yourName || 'creator'}…`}
                      className="diary-input font-hand text-xl py-2"
                    />
                    <button
                      type="submit"
                      disabled={!creatorMsg.trim() || sendingMsg}
                      className="cloth-btn text-xs py-2.5 px-4 shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send</span>
                    </button>
                  </form>
                </div>

                {/* Guest sessions list */}
                <div className="rounded-[20px] bg-[#fdfaf4] border border-[#3a2a24]/14 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="font-label text-ink-muted">guest sessions &amp; recovery</p>
                    <span className="font-mono text-[10px] text-ink-muted">
                      {sessions.filter((s) => !s.revoked_at).length} active
                    </span>
                  </div>

                  {sessions.length === 0 ? (
                    <p className="font-mono text-xs text-ink-muted">
                      No guest has opened the invite link yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {sessions.slice(0, 6).map((s) => {
                        const isOnline = presence.some(
                          (p) => p.role === 'guest' && p.sessionId === s.id
                        );
                        return (
                          <div
                            key={s.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f8f1e4] border border-[#3a2a24]/10 px-3 py-2"
                          >
                            <div className="min-w-0">
                              <p className="font-mono text-[11px] text-ink truncate">
                                {isOnline ? 'online · ' : ''}
                                {s.pin_verified ? 'unlocked' : 'at lock'} · page:{' '}
                                {getShortSceneLabel(s.current_scene)}
                                {s.revoked_at ? ' · revoked' : ''}
                              </p>
                              {resumeCodes[s.id] && (
                                <p className="font-mono text-[11px] text-terracotta mt-0.5">
                                  Resume code (24h): <strong>{resumeCodes[s.id]}</strong>
                                </p>
                              )}
                            </div>

                            {!s.revoked_at && (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleGenerateResume(s.id)}
                                  className="linen-btn text-[10px] py-1 px-2.5"
                                >
                                  <KeyRound className="w-3 h-3" />
                                  <span>Resume code</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void revokeSession(s.id)}
                                  className="linen-btn text-[10px] py-1 px-2.5 text-terracotta"
                                >
                                  Revoke
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
