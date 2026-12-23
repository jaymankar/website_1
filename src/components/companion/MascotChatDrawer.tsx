import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, Send, X } from 'lucide-react';
import { useDiary } from '../../context/DiaryContext';
import { useLive } from '../../context/LiveContext';
import type { MascotExpression } from '../../types/diary';
import type { DiaryMessage } from '../../types/live';
import { diaryAudio } from '../../utils/audio';
import { emitCompanion } from '../../utils/companionEvents';
import { DEFAULT_CHAT_STICKERS } from '../../assets/mascot/defaultMascotAssets';
import { MascotAvatar } from './MascotAvatar';

export interface MascotChatDrawerProps {
  open: boolean;
  onClose: () => void;
  /** Preview-only isolated sandbox (never writes to live guest chat) */
  sandboxMode?: boolean;
  /** Portal into parent preview container instead of document.body */
  inPreview?: boolean;
  /** Independent gating when opened from the opening countdown screen */
  context?: 'diary' | 'countdown';
  /** Optional expression to display on the header mascot avatar */
  headerExpression?: MascotExpression;
}

interface SandboxMessage {
  id: string;
  sender_role: 'guest' | 'creator' | 'ai';
  content: string;
  expression?: MascotExpression;
  created_at: string;
  pending?: boolean;
  failed?: boolean;
}

/** Soft, flat pastel blossom paper pattern inspired by handcrafted Korean stationery */
const BLOSSOM_WALLPAPER_SVG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'%3E%3Cg fill='%23FFF7F8' fill-opacity='0.78'%3E%3Ccircle cx='22' cy='20' r='4.2'/%3E%3Ccircle cx='27' cy='24' r='4.2'/%3E%3Ccircle cx='25' cy='30' r='4.2'/%3E%3Ccircle cx='19' cy='30' r='4.2'/%3E%3Ccircle cx='17' cy='24' r='4.2'/%3E%3Ccircle cx='70' cy='60' r='3.8'/%3E%3Ccircle cx='74.5' cy='63.5' r='3.8'/%3E%3Ccircle cx='73' cy='69' r='3.8'/%3E%3Ccircle cx='67' cy='69' r='3.8'/%3E%3Ccircle cx='65.5' cy='63.5' r='3.8'/%3E%3Ccircle cx='68' cy='16' r='2.4'/%3E%3Ccircle cx='24' cy='74' r='2.6'/%3E%3Ccircle cx='48' cy='48' r='2'/%3E%3C/g%3E%3C/svg%3E")`;

function formatMessageTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

function cleanStickerSrc(val?: string | null): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return trimmed.length > 0 && !trimmed.startsWith('blob:') ? trimmed : undefined;
}

const MiniSticker: React.FC<{
  src?: string;
  fallbackSrc?: string;
  expression: MascotExpression;
  expressions: Partial<Record<MascotExpression, string>>;
  alt: string;
  className?: string;
}> = ({ src, fallbackSrc, expression, expressions, alt, className = 'w-12 h-12' }) => {
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});
  const activeSrc =
    src && !failedSrcs[src]
      ? src
      : fallbackSrc && !failedSrcs[fallbackSrc]
      ? fallbackSrc
      : undefined;

  if (activeSrc) {
    return (
      <img
        src={activeSrc}
        alt={alt}
        draggable={false}
        onError={() =>
          setFailedSrcs((prev) => (prev[activeSrc] ? prev : { ...prev, [activeSrc]: true }))
        }
        className={`${className} object-contain object-bottom select-none pointer-events-none`}
      />
    );
  }
  return (
    <div className={`${className} pointer-events-none select-none`}>
      <MascotAvatar
        expression={expression}
        expressions={expressions}
        reducedMotion
        alt={alt}
      />
    </div>
  );
};

export const MascotChatDrawer: React.FC<MascotChatDrawerProps> = ({
  open,
  onClose,
  sandboxMode = false,
  inPreview = false,
  context = 'diary',
  headerExpression = 'happy',
}) => {
  const { data, scene, prefersReducedMotion } = useDiary();
  const {
    isCloudGuest,
    guestPinVerified,
    controls,
    openingState,
    realtimeStatus,
    messages,
    creatorUser,
    capabilities,
    sendGuestChat,
    sendSandboxPreviewChat,
  } = useLive();

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sandboxRole, setSandboxRole] = useState<'guest' | 'creator'>('guest');
  const [sandboxMessages, setSandboxMessages] = useState<SandboxMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const labelName = data.mascot.name.trim() || 'Shin-chan';
  const senderName = (data.yourName || 'sender').trim();
  const useSandbox = sandboxMode || !isCloudGuest;
  const isCountdown = context === 'countdown';

  const stickers = data.mascot.chatStickers;
  const expressions = data.mascot.expressions;

  // Dashboard-configurable sticker PNGs with automatic fallback to uploaded expression PNGs or default Shin-chan stickers
  const idleExpr = cleanStickerSrc(expressions.idle);
  const happyExpr = cleanStickerSrc(expressions.happy);
  const surprisedExpr = cleanStickerSrc(expressions.surprised);

  const headerPeekSrc =
    cleanStickerSrc(stickers?.header) || idleExpr || DEFAULT_CHAT_STICKERS.header;
  const incomingAvatarSrc =
    cleanStickerSrc(stickers?.avatar) || happyExpr || idleExpr || DEFAULT_CHAT_STICKERS.avatar;
  const incomingPeekSrc =
    cleanStickerSrc(stickers?.incoming) || happyExpr || idleExpr || DEFAULT_CHAT_STICKERS.incoming;
  const outgoingPeekSrc =
    cleanStickerSrc(stickers?.outgoing) || surprisedExpr || idleExpr || DEFAULT_CHAT_STICKERS.outgoing;

  const chatEnabled = useSandbox
    ? !isCountdown || data.countdown.countdownChatEnabled
    : isCountdown
    ? openingState?.countdownChatEnabled ?? data.countdown.countdownChatEnabled
    : controls?.chat_enabled ?? true;

  const chatMode = controls?.chat_mode ?? 'hybrid';
  const needsPinUnlock = !useSandbox && !isCountdown && !guestPinVerified;

  const displayedMessages: (DiaryMessage | SandboxMessage)[] = useSandbox
    ? sandboxMessages
    : messages;

  // Escape key closes modal smoothly
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open]);

  const aiAutoReplyActive = useSandbox
    ? sandboxRole === 'guest' && Boolean(creatorUser) && capabilities.geminiConfigured
    : capabilities.geminiConfigured && (controls?.ai_enabled ?? true) && chatMode !== 'creator';

  // Auto-scroll on new messages, typing state, or opening
  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [displayedMessages.length, sending, open]);

  // Gentle focus when opening
  useEffect(() => {
    if (open && !prefersReducedMotion) {
      const t = window.setTimeout(() => inputRef.current?.focus(), 180);
      return () => window.clearTimeout(t);
    }
  }, [open, prefersReducedMotion]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setError('');

    if (useSandbox) {
      const entry: SandboxMessage = {
        id: `sb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender_role: sandboxRole,
        content: text,
        created_at: new Date().toISOString(),
      };
      const nextHistory = [...sandboxMessages, entry];
      setSandboxMessages(nextHistory);
      setInput('');
      diaryAudio.playTick();

      if (sandboxRole === 'guest' && creatorUser && capabilities.geminiConfigured) {
        setSending(true);
        try {
          const res = await sendSandboxPreviewChat(
            text,
            scene,
            data,
            nextHistory.map((m) => ({ sender_role: m.sender_role, content: m.content }))
          );
          const aiMsg: SandboxMessage = {
            id: `sb-a-${Date.now()}`,
            sender_role: 'ai',
            content: res.reply,
            expression: res.expression,
            created_at: new Date().toISOString(),
          };
          setSandboxMessages((prev) => [...prev, aiMsg]);
          emitCompanion({
            expression: res.expression,
            message: res.reply.slice(0, 140),
            popCracker: res.expression === 'celebrating',
          });
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Optional AI reply unavailable.');
        } finally {
          setSending(false);
        }
      }
      return;
    }

    if (needsPinUnlock) {
      setError('Unlock the diary clasp first to start chatting.');
      return;
    }
    if (!chatEnabled) {
      setError(
        isCountdown
          ? 'Countdown chat is paused right now.'
          : 'Chat is paused by the sender right now.'
      );
      return;
    }

    setInput('');
    diaryAudio.playTick();
    setSending(true);
    try {
      const res = await sendGuestChat(text, isCountdown ? 0 : scene);
      if (res.aiError) setError(res.aiError);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Message could not be sent.');
    } finally {
      setSending(false);
    }
  };

  const subtitleText = useSandbox
    ? 'preview chat'
    : realtimeStatus === 'connected'
    ? chatMode === 'creator'
      ? senderName
      : chatMode === 'ai'
      ? 'live reply'
      : `${labelName} & ${senderName}`
    : realtimeStatus === 'connecting'
    ? 'connecting…'
    : realtimeStatus === 'reconnecting'
    ? 'reconnecting…'
    : 'offline';

  const modalContent = (
    <AnimatePresence>
      {open && (
        <div
          className={`${
            inPreview ? 'absolute' : 'fixed'
          } inset-0 z-[90] flex items-center justify-center p-3 sm:p-6 pt-12 sm:pt-14 pointer-events-auto`}
          role="dialog"
          aria-modal="true"
          aria-label={`Chat with ${labelName}`}
        >
          {/* Soft dimmed backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#4A3533]/38 backdrop-blur-[2px]"
          />

          {/* Outer wrapper allows the peeking Shin-chan PNG to rest naturally on top of the frame */}
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 24, scale: 0.96 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, y: 0, scale: 1 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 14, scale: 0.96 }
            }
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-[400px] h-[78vh] max-h-[600px] min-h-[420px] flex flex-col"
          >
            {/* Peeking Shin-chan sticker resting on the top-right edge of the chat card */}
            <div className="pointer-events-none absolute -top-[46px] sm:-top-[54px] right-7 z-20 flex items-end">
              <MiniSticker
                src={headerPeekSrc}
                fallbackSrc={DEFAULT_CHAT_STICKERS.header}
                expression={sending ? 'thinking' : headerExpression}
                expressions={expressions}
                alt={labelName}
                className="w-[64px] h-[64px] sm:w-[74px] sm:h-[74px] drop-shadow-[0_4px_6px_rgba(91,70,61,0.16)]"
              />
            </div>

            {/* Inner crisp flat stationery chat window */}
            <div className="relative flex-1 flex flex-col rounded-[20px] overflow-hidden border-[1.5px] border-[#5B463D]/30 shadow-[0_20px_50px_-18px_rgba(74,53,51,0.34)] bg-[#FFFBF5]">
              {/* Minimal creamy-ivory top bar */}
              <div className="flex items-center justify-between gap-2 px-3 py-3 bg-[#FFFBF5] border-b border-[#EEDCE0]">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back"
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[#5B463D] hover:bg-[#F7E8EA] cursor-pointer transition-colors shrink-0"
                >
                  <ChevronLeft className="w-5 h-5" strokeWidth={1.9} />
                </button>

                <div className="min-w-0 text-center">
                  <h3 className="font-display text-[1.05rem] font-semibold text-[#3A2A24] leading-tight truncate">
                    {labelName}
                  </h3>
                  <p className="font-mono text-[10px] text-[#9A7E78] leading-tight truncate">
                    {subtitleText}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close chat"
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[#5B463D] hover:bg-[#F7E8EA] cursor-pointer transition-colors shrink-0"
                >
                  <X className="w-4 h-4" strokeWidth={1.9} />
                </button>
              </div>

              {/* Preview role toggle (only visible inside creator preview sandbox) */}
              {useSandbox && (
                <div className="px-3.5 py-1.5 bg-[#FFF6EC] border-b border-[#EEDCE0] flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-[#8E736A]">
                    sandbox
                  </span>
                  <div className="inline-flex p-0.5 rounded-lg bg-[#F0E1DF] gap-0.5">
                    <button
                      type="button"
                      onClick={() => setSandboxRole('guest')}
                      className={`px-2 py-0.5 rounded-md font-mono text-[10px] cursor-pointer transition-colors ${
                        sandboxRole === 'guest'
                          ? 'bg-[#FFFDF9] text-[#3A2A24] font-medium'
                          : 'text-[#8E736A]'
                      }`}
                    >
                      as guest
                    </button>
                    <button
                      type="button"
                      onClick={() => setSandboxRole('creator')}
                      className={`px-2 py-0.5 rounded-md font-mono text-[10px] cursor-pointer transition-colors ${
                        sandboxRole === 'creator'
                          ? 'bg-[#FFFDF9] text-[#3A2A24] font-medium'
                          : 'text-[#8E736A]'
                      }`}
                    >
                      as creator
                    </button>
                  </div>
                </div>
              )}

              {/* Soft pastel blossom wallpaper stream */}
              <div
                ref={scrollRef}
                className="flex-1 overflow-y-auto px-3.5 py-5 space-y-5"
                style={{
                  backgroundColor: '#FBE5E9',
                  backgroundImage: BLOSSOM_WALLPAPER_SVG,
                  backgroundSize: '96px 96px',
                }}
              >
                {displayedMessages.length === 0 ? (
                  <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center px-5 gap-2">
                    <div className="w-24 h-24 mb-1">
                      <MiniSticker
                        src={incomingPeekSrc}
                        fallbackSrc={DEFAULT_CHAT_STICKERS.incoming}
                        expression="happy"
                        expressions={expressions}
                        alt={labelName}
                        className="w-24 h-24"
                      />
                    </div>
                    <p className="font-hand text-[1.45rem] text-[#4E3932] leading-snug">
                      {isCountdown
                        ? `Say hi to ${labelName} while waiting.`
                        : `Leave a cute note here.`}
                    </p>
                    <p className="font-mono text-[11px] text-[#8E736A] leading-relaxed">
                      {chatEnabled
                        ? 'English, Hinglish, or हिंदी — saved safely.'
                        : 'Chat is paused right now.'}
                    </p>
                  </div>
                ) : (
                  displayedMessages.map((msg) => {
                    const isGuest = msg.sender_role === 'guest';
                    const isCreator = msg.sender_role === 'creator';
                    const timeLabel = formatMessageTime(msg.created_at);

                    if (isGuest) {
                      return (
                        <motion.div
                          key={msg.id}
                          initial={prefersReducedMotion ? undefined : { opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                          className="flex items-end justify-end gap-1.5"
                        >
                          {/* Timestamp / delivery state outside bottom-left of outgoing bubble */}
                          <span className="font-mono text-[10px] text-[#8E736A] leading-tight text-right tabular-nums shrink-0 pb-0.5">
                            {msg.failed ? 'failed' : msg.pending ? 'sending…' : timeLabel}
                          </span>

                          <div className="flex flex-col items-start max-w-[74%]">
                            {/* Mini peeking Shin-chan PNG right on top of the bubble */}
                            <div className="relative z-10 -mb-[8px] ml-1.5 pointer-events-none">
                              <MiniSticker
                                src={outgoingPeekSrc}
                                fallbackSrc={DEFAULT_CHAT_STICKERS.outgoing}
                                expression="surprised"
                                expressions={expressions}
                                alt=""
                                className="w-11 h-11"
                              />
                            </div>
                            <div
                              className={`relative w-full border-[1.5px] rounded-[6px] px-3 py-2 text-[#3A2A24] break-words transition-opacity ${
                                msg.failed
                                  ? 'bg-[#FCECEF] border-[#7A3E48]'
                                  : 'bg-[#F5D8DF] border-[#5B463D]'
                              } ${msg.pending ? 'opacity-80' : 'opacity-100'}`}
                            >
                              <p className="m-0 font-normal text-[0.9rem] leading-[1.45] whitespace-pre-wrap">
                                {msg.content}
                              </p>
                            </div>
                          </div>
                        </motion.div>
                      );
                    }

                    // Incoming message (Shin-chan or creator)
                    const authorLabel = isCreator ? senderName : labelName;
                    return (
                      <motion.div
                        key={msg.id}
                        initial={prefersReducedMotion ? undefined : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="flex items-start gap-2"
                      >
                        {/* Small circular avatar on left */}
                        <div className="w-9 h-9 rounded-full bg-[#FFFDF8] border border-[#5B463D]/35 overflow-hidden shrink-0 flex items-end justify-center p-0.5 mt-0.5">
                          <MiniSticker
                            src={incomingAvatarSrc}
                            fallbackSrc={DEFAULT_CHAT_STICKERS.avatar}
                            expression={isCreator ? 'idle' : 'happy'}
                            expressions={expressions}
                            alt={authorLabel}
                            className="w-8 h-8"
                          />
                        </div>

                        <div className="flex flex-col min-w-0 max-w-[76%]">
                          <span className="font-normal text-[11px] text-[#6B544B] leading-tight mb-0.5 px-0.5 truncate">
                            {authorLabel}
                          </span>

                          <div className="flex items-end gap-1.5">
                            <div className="flex flex-col items-start min-w-0">
                              {/* Cute peeking Shin-chan PNG right on top of the left edge of the bubble */}
                              <div className="relative z-10 -mb-[8px] ml-1.5 pointer-events-none">
                                <MiniSticker
                                  src={incomingPeekSrc}
                                  fallbackSrc={DEFAULT_CHAT_STICKERS.incoming}
                                  expression={isCreator ? 'idle' : 'happy'}
                                  expressions={expressions}
                                  alt=""
                                  className="w-11 h-11"
                                />
                              </div>
                              <div
                                className={`relative w-full border-[1.5px] border-[#5B463D] rounded-[6px] px-3 py-2 text-[#3A2A24] break-words ${
                                  isCreator ? 'bg-[#F3F8F1]' : 'bg-[#FFFDF8]'
                                }`}
                              >
                                <p className="m-0 font-normal text-[0.9rem] leading-[1.45] whitespace-pre-wrap">
                                  {msg.content}
                                </p>
                              </div>
                            </div>

                            {/* Timestamp outside bottom-right of incoming bubble */}
                            <span className="font-mono text-[10px] text-[#8E736A] leading-tight tabular-nums shrink-0 pb-0.5">
                              {timeLabel}
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })
                )}

                {sending && aiAutoReplyActive && (
                  <div className="flex items-center gap-2 pl-11 text-[11px] font-mono text-[#8E736A]">
                    <span>{labelName} is typing…</span>
                  </div>
                )}
              </div>

              {error && (
                <p className="px-3.5 py-2 bg-[#FCECEF] border-t border-[#D98E9B]/50 font-mono text-[10px] text-[#9A4754] leading-snug">
                  {error}
                </p>
              )}

              {/* Minimal white rounded composer bar */}
              <form
                onSubmit={(e) => void handleSend(e)}
                className="px-3 py-2.5 bg-[#FFFBF5] border-t border-[#EEDCE0] flex items-center gap-2"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={!chatEnabled || needsPinUnlock}
                  maxLength={1200}
                  placeholder={
                    needsPinUnlock
                      ? 'Unlock the diary first…'
                      : !chatEnabled
                      ? isCountdown
                        ? 'Countdown chat is paused'
                        : 'Chat is paused'
                      : useSandbox && sandboxRole === 'creator'
                      ? `Write as ${senderName}…`
                      : 'Write a message…'
                  }
                  className="flex-1 min-w-0 rounded-full bg-[#F6EFEA] border border-[#E5D5CE] px-4 py-2 font-normal text-[0.9rem] text-[#3A2A24] placeholder:text-[#A48B83] focus:outline-none focus:border-[#7A3E48]"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || !chatEnabled || needsPinUnlock}
                  aria-label="Send message"
                  className="w-9 h-9 rounded-full bg-[#7A3E48] text-[#FFFDF8] flex items-center justify-center shrink-0 disabled:opacity-35 cursor-pointer hover:bg-[#5F2F37] transition-colors"
                >
                  <Send className="w-4 h-4" strokeWidth={1.8} />
                </button>
              </form>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  if (inPreview || typeof document === 'undefined') {
    return modalContent;
  }
  return createPortal(modalContent, document.body);
};
