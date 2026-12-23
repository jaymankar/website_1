import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  MessageSquareHeart,
  Send,
  Sparkles,
  Zap,
  AlertCircle,
} from 'lucide-react';
import {
  EMOJI_REACTION_LIST,
  type EmojiReactionIntensity,
  type EmojiReactionMode,
  type EmojiReactionSettings,
} from '../../types/live';
import { emitEmojiReaction } from '../../utils/emojiReactionEvents';
import { EmojiReactionOverlay } from '../reactions/EmojiReactionOverlay';

interface EmojiReactionPanelProps {
  diaryId: string;
  settings: EmojiReactionSettings;
  guestOnlineCount: number;
  realtimeConnected: boolean;
  onUpdateSettings: (partial: Partial<EmojiReactionSettings>) => Promise<void>;
  onSendLive: (params: {
    emoji: string;
    mode: EmojiReactionMode;
    intensity: EmojiReactionIntensity;
    message?: string;
  }) => Promise<{ ok: boolean; deliveredSessions: number; error?: string }>;
}

const MODE_OPTIONS: { id: EmojiReactionMode; label: string; icon: React.ReactNode }[] = [
  { id: 'quick', label: 'Quick', icon: <Sparkles className="w-3 h-3" /> },
  { id: 'storm', label: 'Emoji Storm', icon: <Zap className="w-3 h-3" /> },
  { id: 'message', label: 'Emoji + Message', icon: <MessageSquareHeart className="w-3 h-3" /> },
];

const INTENSITY_OPTIONS: { id: EmojiReactionIntensity; label: string }[] = [
  { id: 'subtle', label: 'Subtle' },
  { id: 'normal', label: 'Normal' },
  { id: 'crazy', label: 'Crazy' },
];

export const EmojiReactionPanel: React.FC<EmojiReactionPanelProps> = ({
  diaryId,
  settings,
  guestOnlineCount,
  realtimeConnected,
  onUpdateSettings,
  onSendLive,
}) => {
  const [mode, setMode] = useState<EmojiReactionMode>('quick');
  const [selectedEmoji, setSelectedEmoji] = useState<string>('❤️');
  const [messageText, setMessageText] = useState('');
  const [previewOnly, setPreviewOnly] = useState(false);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'preview' | 'error';
    text: string;
  } | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  const showFeedback = (kind: 'success' | 'preview' | 'error', text: string) => {
    if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    setFeedback({ kind, text });
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback(null);
    }, 3400);
  };

  const triggerPreview = (emoji: string, targetMode: EmojiReactionMode, msg?: string) => {
    emitEmojiReaction(
      {
        id: `preview-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        diaryId,
        emoji,
        mode: targetMode,
        intensity: settings.intensity,
        message: targetMode === 'message' && msg?.trim() ? msg.trim().slice(0, 120) : null,
        createdAt: new Date().toISOString(),
      },
      'preview'
    );
  };

  const dispatchReaction = async (
    emoji: string,
    targetMode: EmojiReactionMode,
    msg?: string
  ) => {
    setSelectedEmoji(emoji);

    // Strictly isolated sandbox preview — NEVER sends anything to the guest
    if (previewOnly) {
      triggerPreview(emoji, targetMode, msg);
      showFeedback('preview', `Previewed ${emoji} (${targetMode}) — not sent to guest`);
      return;
    }

    if (!settings.enabled) {
      showFeedback('error', 'Reactions are turned off for guests. Toggle them on to send.');
      return;
    }

    if (sending) return;
    setSending(true);
    try {
      const res = await onSendLive({
        emoji,
        mode: targetMode,
        intensity: settings.intensity,
        message: targetMode === 'message' ? msg?.trim() : undefined,
      });
      if (!res.ok) {
        showFeedback('error', res.error || 'Could not deliver reaction.');
        return;
      }
      if (targetMode === 'message') setMessageText('');
      if (res.deliveredSessions > 0) {
        showFeedback(
          'success',
          `${emoji} sent live (${res.deliveredSessions} active session${res.deliveredSessions === 1 ? '' : 's'})`
        );
      } else {
        showFeedback('success', `${emoji} sent — waiting for guest to open the link`);
      }
    } catch (err) {
      showFeedback('error', err instanceof Error ? err.message : 'Connection failed.');
    } finally {
      setSending(false);
    }
  };

  const handleEmojiTap = (emoji: string) => {
    setSelectedEmoji(emoji);
    // In Emoji + Message mode, tapping selects the emoji so the creator can finish typing their note first
    if (mode === 'message') {
      if (previewOnly) triggerPreview(emoji, 'quick');
      return;
    }
    void dispatchReaction(emoji, mode);
  };

  const handleSendMessageReaction = (e: React.FormEvent) => {
    e.preventDefault();
    void dispatchReaction(selectedEmoji, 'message', messageText);
  };

  return (
    <div className="rounded-[20px] bg-[#fdfaf4] border border-[#d98e9b]/40 p-4 sm:p-5 space-y-4">
      {/* Header + Guest Enable Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <p className="font-label text-terracotta">live emoji reactions</p>
          <p className="font-mono text-[10px] text-ink-muted mt-0.5">
            {previewOnly
              ? 'Preview sandbox active — safe to test freely'
              : realtimeConnected
              ? guestOnlineCount > 0
                ? `${guestOnlineCount} guest watching live`
                : 'Ready — send as soon as guest joins'
              : 'Reconnecting to live channel…'}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPreviewOnly((p) => !p)}
            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 border font-mono text-[11px] cursor-pointer transition-colors ${
              previewOnly
                ? 'bg-[#f2dfe2] border-terracotta/50 text-terracotta font-medium'
                : 'bg-[#f8f1e4] border-[#3a2a24]/14 text-ink-soft hover:text-ink'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{previewOnly ? 'Testing' : 'Test preview'}</span>
          </button>

          <button
            type="button"
            onClick={() => void onUpdateSettings({ enabled: !settings.enabled })}
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 border font-mono text-[11px] cursor-pointer transition-colors ${
              settings.enabled
                ? 'bg-[#e3ece0] border-sage-deep/35 text-ink'
                : 'bg-[#f3eadb] border-[#3a2a24]/15 text-ink-muted'
            }`}
            aria-label="Toggle guest emoji reactions"
          >
            <span>{settings.enabled ? 'On' : 'Off'}</span>
          </button>
        </div>
      </div>

      {/* Mode Selector */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f1e4d6]">
        {MODE_OPTIONS.map((opt) => {
          const active = mode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setMode(opt.id)}
              className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg font-mono text-[10px] sm:text-[11px] cursor-pointer transition-all whitespace-nowrap ${
                active
                  ? 'bg-[#fffcf6] text-terracotta shadow-sm font-medium'
                  : 'text-ink-soft hover:text-ink'
              }`}
            >
              {opt.icon}
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      {/* 12 Quick Emoji Buttons */}
      <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
        {EMOJI_REACTION_LIST.map((item) => {
          const isSelected = selectedEmoji === item.emoji;
          return (
            <button
              key={item.emoji}
              type="button"
              disabled={sending && !previewOnly}
              onClick={() => handleEmojiTap(item.emoji)}
              title={
                mode === 'message'
                  ? `Select ${item.label}`
                  : previewOnly
                  ? `Preview ${item.label}`
                  : `Send ${item.label} (${mode})`
              }
              aria-label={`${mode === 'message' ? 'Select' : 'Send'} ${item.label} emoji`}
              className={`group relative aspect-square rounded-2xl flex flex-col items-center justify-center border text-2xl sm:text-[1.65rem] transition-all cursor-pointer active:scale-90 ${
                isSelected && mode === 'message'
                  ? 'bg-[#f8e6ea] border-terracotta/60 shadow-sm scale-[1.03]'
                  : 'bg-[#fffdf8] border-[#3a2a24]/12 hover:bg-[#fcf0f2] hover:border-[#d98e9b]/60 hover:-translate-y-0.5'
              } disabled:opacity-55`}
            >
              <span className="leading-none transition-transform group-hover:scale-110">
                {item.emoji}
              </span>
            </button>
          );
        })}
      </div>

      {/* Emoji + Message composer (only when Emoji + Message mode is active) */}
      {mode === 'message' && (
        <form onSubmit={handleSendMessageReaction} className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-[#f8e6ea] border border-[#d98e9b]/45 flex items-center justify-center text-2xl shrink-0">
              {selectedEmoji}
            </span>
            <input
              type="text"
              maxLength={120}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Write a sweet short note to float with it…"
              className="diary-input font-hand text-xl py-2"
            />
            <button
              type="submit"
              disabled={sending && !previewOnly}
              className="cloth-btn text-xs py-2.5 px-3.5 shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{previewOnly ? 'Test' : 'Send'}</span>
            </button>
          </div>
          <p className="font-mono text-[10px] text-ink-muted text-right pr-1">
            {messageText.length}/120 characters
          </p>
        </form>
      )}

      {/* Intensity selector + quick Emoji Storm shortcut */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-dashed border-[#3a2a24]/14">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] text-ink-muted">intensity:</span>
          <div className="inline-flex p-0.5 rounded-lg bg-[#ede2cf] gap-0.5">
            {INTENSITY_OPTIONS.map((opt) => {
              const active = settings.intensity === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => void onUpdateSettings({ intensity: opt.id })}
                  className={`px-2.5 py-1 rounded-md font-mono text-[10px] cursor-pointer transition-all ${
                    active
                      ? 'bg-[#fffcf6] text-ink shadow-sm font-medium'
                      : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          disabled={sending && !previewOnly}
          onClick={() => void dispatchReaction(selectedEmoji, 'storm', messageText)}
          className="linen-btn text-[11px] py-1.5 px-3"
        >
          <Zap className="w-3 h-3 text-honey" />
          <span>{previewOnly ? 'Test storm' : 'Emoji Storm'}</span>
        </button>
      </div>

      {/* Embedded isolated animation preview window (shown while Testing is active) */}
      {previewOnly && (
        <div className="relative h-40 w-full rounded-[16px] overflow-hidden border border-dashed border-[#d98e9b]/60 bg-gradient-to-b from-[#fffaf3] to-[#f8e7ea] flex items-center justify-center">
          <p className="font-hand text-xl text-ink-muted/80 select-none px-4 text-center">
            Tap any emoji above to preview its animation right here
          </p>
          <EmojiReactionOverlay scope="preview" contained disableConfetti />
        </div>
      )}

      {/* Delivery feedback line */}
      {feedback && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl px-3 py-2 font-mono text-[11px] border ${
            feedback.kind === 'error'
              ? 'bg-[#f2dfe2] border-terracotta/30 text-terracotta'
              : feedback.kind === 'preview'
              ? 'bg-[#f8eedb] border-[#b5893a]/30 text-ink-soft'
              : 'bg-[#e3ece0] border-sage-deep/35 text-sage-deep'
          }`}
        >
          {feedback.kind === 'error' ? (
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          ) : feedback.kind === 'preview' ? (
            <Eye className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="truncate">{feedback.text}</span>
        </div>
      )}
    </div>
  );
};
