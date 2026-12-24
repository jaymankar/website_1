import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Monitor, Smartphone, X } from 'lucide-react';
import { DiaryProvider, useDiary } from '../../context/DiaryContext';
import type { SceneId, ShinchanMomentConfig, ShinchanMomentId } from '../../types/diary';
import { shouldShowMoment } from '../../utils/intermission';
import { GiftCompanion } from '../companion/GiftCompanion';
import { ShinchanIntermissionOverlay } from '../companion/ShinchanIntermissionOverlay';
import { EmojiReactionOverlay } from '../reactions/EmojiReactionOverlay';

const CountdownScreen = lazy(() =>
  import('../scenes/CountdownScreen').then((m) => ({ default: m.CountdownScreen }))
);
const Scene0Lock = lazy(() =>
  import('../scenes/Scene0Lock').then((m) => ({ default: m.Scene0Lock }))
);
const Scene1Ticket = lazy(() =>
  import('../scenes/Scene1Ticket').then((m) => ({ default: m.Scene1Ticket }))
);
const Scene2Story = lazy(() =>
  import('../scenes/Scene2Story').then((m) => ({ default: m.Scene2Story }))
);
const Room3Window = lazy(() =>
  import('../scenes/rooms/Room3Window').then((m) => ({ default: m.Room3Window }))
);
const Room4Garden = lazy(() =>
  import('../scenes/rooms/Room4Garden').then((m) => ({ default: m.Room4Garden }))
);
const Room5Ribbons = lazy(() =>
  import('../scenes/rooms/Room5Ribbons').then((m) => ({ default: m.Room5Ribbons }))
);
const Room6Quiz = lazy(() =>
  import('../scenes/rooms/Room6Quiz').then((m) => ({ default: m.Room6Quiz }))
);
const Room7RecordPlayer = lazy(() =>
  import('../scenes/rooms/Room7RecordPlayer').then((m) => ({ default: m.Room7RecordPlayer }))
);
const Room8Letter = lazy(() =>
  import('../scenes/rooms/Room8Letter').then((m) => ({ default: m.Room8Letter }))
);
const Room9Promises = lazy(() =>
  import('../scenes/rooms/Room9Promises').then((m) => ({ default: m.Room9Promises }))
);
const Scene10Finale = lazy(() =>
  import('../scenes/Scene10Finale').then((m) => ({ default: m.Scene10Finale }))
);

const PREVIEW_SCENES: { id: SceneId; label: string }[] = [
  { id: 0, label: 'Lock' },
  { id: 1, label: 'Ticket' },
  { id: 2, label: 'Story' },
  { id: 3, label: 'Window' },
  { id: 4, label: 'Garden' },
  { id: 5, label: 'Ribbons' },
  { id: 6, label: 'Quiz' },
  { id: 7, label: 'Record' },
  { id: 9, label: 'Promises' },
  { id: 8, label: 'Letter' },
  { id: 10, label: 'Finale' },
];

interface LivePreviewModalProps {
  open: boolean;
  initialScene?: SceneId;
  onClose: () => void;
}

const LivePreviewStage: React.FC<{
  previewPhase: 'before' | 'after';
  resetKey: number;
  onOpenFromCountdown: () => void;
}> = ({ previewPhase, resetKey, onOpenFromCountdown }) => {
  const { data, scene, setScene, prefersReducedMotion } = useDiary();
  const showQuizRoom = data.quizEnabled !== false;
  const showVoiceRoom = data.voiceNote.enabled !== false;

  const [seenMoments, setSeenMoments] = useState<ShinchanMomentId[]>([]);
  const [activeIntermission, setActiveIntermission] = useState<{
    moment: ShinchanMomentConfig;
    nextScene: SceneId;
  } | null>(null);

  useEffect(() => {
    setSeenMoments([]);
    setActiveIntermission(null);
  }, [resetKey]);

  const navigateWithMoment = useCallback(
    (momentId: ShinchanMomentId, targetScene: SceneId) => {
      const match = shouldShowMoment(data.shinchanMoments, momentId, seenMoments);
      if (match) {
        setSeenMoments((prev) => (prev.includes(momentId) ? prev : [...prev, momentId]));
        setActiveIntermission({ moment: match, nextScene: targetScene });
        return;
      }
      setScene(targetScene);
    },
    [data.shinchanMoments, seenMoments, setScene]
  );

  const finishIntermission = useCallback(() => {
    if (!activeIntermission) return;
    const target = activeIntermission.nextScene;
    setActiveIntermission(null);
    setScene(target);
  }, [activeIntermission, setScene]);

  useEffect(() => {
    if (scene === 6 && !showQuizRoom) {
      setScene(showVoiceRoom ? 7 : 9);
    } else if (scene === 7 && !showVoiceRoom) {
      setScene(9);
    }
  }, [scene, setScene, showQuizRoom, showVoiceRoom]);

  return (
    <div className="relative w-full min-h-full bg-[#f7efe2] overflow-y-auto overflow-x-hidden">
      <Suspense
        fallback={
          <div className="min-h-[420px] flex items-center justify-center font-hand text-2xl text-ink-soft">
            opening preview…
          </div>
        }
      >
        {previewPhase === 'before' ? (
          <CountdownScreen
            inPreview
            previewLocked
            onOpenGift={onOpenFromCountdown}
          />
        ) : scene === 0 ? (
          <Scene0Lock onUnlock={() => setScene(1)} />
        ) : scene === 1 ? (
          <Scene1Ticket onEnterStory={() => navigateWithMoment('welcomePermission', 2)} />
        ) : scene === 2 ? (
          <Scene2Story
            onBackToTicket={() => setScene(1)}
            onContinueToRooms={() => navigateWithMoment('beforeGames', 3)}
          />
        ) : scene === 3 ? (
          <Room3Window onBack={() => setScene(2)} onNext={() => setScene(4)} />
        ) : scene === 4 ? (
          <Room4Garden onBack={() => setScene(3)} onNext={() => setScene(5)} />
        ) : scene === 5 ? (
          <Room5Ribbons
            onBack={() => setScene(4)}
            onNext={() =>
              showQuizRoom
                ? setScene(6)
                : showVoiceRoom
                ? setScene(7)
                : navigateWithMoment('beforePromises', 9)
            }
          />
        ) : scene === 6 && showQuizRoom ? (
          <Room6Quiz
            onBack={() => setScene(5)}
            onNext={() =>
              showVoiceRoom ? setScene(7) : navigateWithMoment('beforePromises', 9)
            }
          />
        ) : scene === 7 && showVoiceRoom ? (
          <Room7RecordPlayer
            onBack={() => setScene(showQuizRoom ? 6 : 5)}
            onNext={() => navigateWithMoment('beforePromises', 9)}
          />
        ) : scene === 9 ? (
          <Room9Promises
            onBack={() => setScene(showVoiceRoom ? 7 : showQuizRoom ? 6 : 5)}
            onNext={() => navigateWithMoment('beforeLetter', 8)}
          />
        ) : scene === 8 ? (
          <Room8Letter
            onBack={() => setScene(9)}
            onNext={() => navigateWithMoment('beforeFinale', 10)}
          />
        ) : (
          <Scene10Finale
            onReplay={() => {
              setSeenMoments([]);
              setActiveIntermission(null);
              setScene(0);
            }}
          />
        )}
      </Suspense>

      <AnimatePresence>
        {activeIntermission && previewPhase === 'after' && (
          <ShinchanIntermissionOverlay
            key={activeIntermission.moment.id}
            moment={activeIntermission.moment}
            customExpressions={data.mascot.expressions}
            prefersReducedMotion={prefersReducedMotion}
            contained
            onContinue={finishIntermission}
          />
        )}
      </AnimatePresence>

      <GiftCompanion inPreview hidden={previewPhase === 'before' || Boolean(activeIntermission)} />
      <EmojiReactionOverlay scope="preview" contained />
    </div>
  );
};

export const LivePreviewModal: React.FC<LivePreviewModalProps> = ({
  open,
  initialScene = 0,
  onClose,
}) => {
  const { data } = useDiary();
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [previewPhase, setPreviewPhase] = useState<'before' | 'after'>('after');
  const [previewScene, setPreviewScene] = useState<SceneId>(initialScene);
  const [resetKey, setResetKey] = useState(0);
  const showQuizRoom = data.quizEnabled !== false;
  const showVoiceRoom = data.voiceNote.enabled !== false;
  const visibleScenes = PREVIEW_SCENES.filter((s) => {
    if (s.id === 6 && !showQuizRoom) return false;
    if (s.id === 7 && !showVoiceRoom) return false;
    return true;
  });

  useEffect(() => {
    if (open) {
      setPreviewPhase('after');
      const nextScene: SceneId =
        !showQuizRoom && initialScene === 6
          ? showVoiceRoom
            ? 7
            : 9
          : !showVoiceRoom && initialScene === 7
          ? 9
          : initialScene;
      setPreviewScene(nextScene);
      setResetKey((k) => k + 1);
    }
  }, [initialScene, open, showQuizRoom, showVoiceRoom]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] bg-[#3a2a24]/60 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Live gift preview"
    >
      <div className="w-full max-w-[1220px] h-[92vh] rounded-[24px] bg-[#f4ead9] border border-[#3a2a24]/20 shadow-2xl flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#efe3cf] border-b border-dashed border-[#3a2a24]/20">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-label text-terracotta">live preview</span>
            <span className="hidden sm:inline font-mono text-[11px] text-ink-muted truncate">
              instant sandbox · changes reflect immediately without affecting guests
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Preview-only switch — never modifies saved schedule or live diary */}
            <div className="inline-flex p-0.5 rounded-lg bg-[#e3d5be] border border-[#3a2a24]/12 mr-1">
              <button
                type="button"
                onClick={() => setPreviewPhase('before')}
                className={`px-2 py-1 rounded-md font-mono text-[10px] whitespace-nowrap cursor-pointer transition-all ${
                  previewPhase === 'before'
                    ? 'bg-[#fffdf8] text-ink shadow-sm font-medium'
                    : 'text-ink-soft hover:text-ink'
                }`}
              >
                Before opening
              </button>
              <button
                type="button"
                onClick={() => setPreviewPhase('after')}
                className={`px-2 py-1 rounded-md font-mono text-[10px] whitespace-nowrap cursor-pointer transition-all ${
                  previewPhase === 'after'
                    ? 'bg-[#fffdf8] text-ink shadow-sm font-medium'
                    : 'text-ink-soft hover:text-ink'
                }`}
              >
                After opening
              </button>
            </div>
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              className={`p-1.5 rounded-lg border cursor-pointer ${
                viewport === 'desktop'
                  ? 'bg-[#fffdf8] border-terracotta/50 text-ink'
                  : 'bg-transparent border-transparent text-ink-soft'
              }`}
              aria-label="Desktop preview"
            >
              <Monitor className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              className={`p-1.5 rounded-lg border cursor-pointer ${
                viewport === 'mobile'
                  ? 'bg-[#fffdf8] border-terracotta/50 text-ink'
                  : 'bg-transparent border-transparent text-ink-soft'
              }`}
              aria-label="Mobile preview"
            >
              <Smartphone className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="ml-1 inline-flex items-center gap-1 rounded-lg bg-[#fffdf8] border border-[#3a2a24]/18 px-2.5 py-1.5 font-mono text-xs text-ink cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* Scene jump bar */}
        <div className="flex items-center gap-1.5 px-4 py-2 bg-[#f8f1e4] border-b border-[#3a2a24]/10 overflow-x-auto">
          <button
            type="button"
            onClick={() => setPreviewPhase('before')}
            className={`px-2.5 py-1 rounded-lg font-mono text-[11px] whitespace-nowrap shrink-0 border cursor-pointer ${
              previewPhase === 'before'
                ? 'bg-terracotta text-[#fffaf2] border-terracotta'
                : 'bg-[#fffdf8] text-ink-soft border-[#3a2a24]/14 hover:text-ink'
            }`}
          >
            Countdown
          </button>
          {visibleScenes.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setPreviewPhase('after');
                setPreviewScene(s.id);
              }}
              className={`px-2.5 py-1 rounded-lg font-mono text-[11px] whitespace-nowrap shrink-0 border cursor-pointer ${
                previewPhase === 'after' && previewScene === s.id
                  ? 'bg-terracotta text-[#fffaf2] border-terracotta'
                  : 'bg-[#fffdf8] text-ink-soft border-[#3a2a24]/14 hover:text-ink'
              }`}
            >
              {s.id}. {s.label}
            </button>
          ))}
        </div>

        {/* Isolated preview frame */}
        <div className="flex-1 bg-[#e4d5be] overflow-hidden flex items-center justify-center p-2 sm:p-4">
          <div
            className={`relative h-full bg-[#f7efe2] rounded-[18px] shadow-xl overflow-y-auto overflow-x-hidden transition-all duration-300 border border-[#3a2a24]/15 ${
              viewport === 'mobile' ? 'w-full max-w-[390px]' : 'w-full'
            }`}
          >
            <DiaryProvider
              previewOverride={{
                data,
                scene: previewScene,
                onSceneChange: (next) => {
                  setPreviewPhase('after');
                  setPreviewScene(next);
                },
              }}
            >
              <LivePreviewStage
                previewPhase={previewPhase}
                resetKey={resetKey}
                onOpenFromCountdown={() => {
                  setPreviewPhase('after');
                  setPreviewScene(0);
                }}
              />
            </DiaryProvider>
          </div>
        </div>
      </div>
    </div>
  );
};
