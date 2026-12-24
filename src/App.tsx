/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { DiaryProvider, useDiary } from './context/DiaryContext';
import { LiveProvider, useLive } from './context/LiveContext';
import { PaperShell } from './components/PaperShell';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { PressedFlowerBloom } from './components/illustrations/HandDrawnSVGs';
import { ShinchanIntermissionOverlay } from './components/companion/ShinchanIntermissionOverlay';
import { diaryAudio } from './utils/audio';
import { shouldShowMoment } from './utils/intermission';
import type { SceneId, ShinchanMomentConfig, ShinchanMomentId } from './types/diary';

const SetupWizard = lazy(() =>
  import('./components/wizard/SetupWizard').then((m) => ({ default: m.SetupWizard }))
);
const CountdownScreen = lazy(() =>
  import('./components/scenes/CountdownScreen').then((m) => ({ default: m.CountdownScreen }))
);
const Scene0Lock = lazy(() =>
  import('./components/scenes/Scene0Lock').then((m) => ({ default: m.Scene0Lock }))
);
const Scene1Ticket = lazy(() =>
  import('./components/scenes/Scene1Ticket').then((m) => ({ default: m.Scene1Ticket }))
);
const Scene2Story = lazy(() =>
  import('./components/scenes/Scene2Story').then((m) => ({ default: m.Scene2Story }))
);
const Room3Window = lazy(() =>
  import('./components/scenes/rooms/Room3Window').then((m) => ({ default: m.Room3Window }))
);
const Room4Garden = lazy(() =>
  import('./components/scenes/rooms/Room4Garden').then((m) => ({ default: m.Room4Garden }))
);
const Room5Ribbons = lazy(() =>
  import('./components/scenes/rooms/Room5Ribbons').then((m) => ({ default: m.Room5Ribbons }))
);
const Room6Quiz = lazy(() =>
  import('./components/scenes/rooms/Room6Quiz').then((m) => ({ default: m.Room6Quiz }))
);
const Room7RecordPlayer = lazy(() =>
  import('./components/scenes/rooms/Room7RecordPlayer').then((m) => ({
    default: m.Room7RecordPlayer,
  }))
);
const Room8Letter = lazy(() =>
  import('./components/scenes/rooms/Room8Letter').then((m) => ({ default: m.Room8Letter }))
);
const Room9Promises = lazy(() =>
  import('./components/scenes/rooms/Room9Promises').then((m) => ({ default: m.Room9Promises }))
);
const Scene10Finale = lazy(() =>
  import('./components/scenes/Scene10Finale').then((m) => ({ default: m.Scene10Finale }))
);

const PageLoadingFallback: React.FC = () => (
  <div className="min-h-screen w-full flex items-center justify-center px-6">
    <p className="font-hand text-2xl text-ink-soft animate-pulse">turning the page…</p>
  </div>
);

const PAGE_TURN = {
  initial: { opacity: 0, x: 36, scale: 0.985 },
  animate: { opacity: 1, x: 0, scale: 1 },
  exit: { opacity: 0, x: -36, scale: 0.985 },
  transition: { duration: 0.44, ease: [0.22, 1, 0.36, 1] as const },
};

const DiaryStage: React.FC = () => {
  const { data, mode, setMode, scene, setScene, stopDiaryMusic, prefersReducedMotion } = useDiary();
  const { isCloudGuest, guestSessionEnabled, guestLoading, guestError, openingState, guestPinVerified } = useLive();
  const showQuizRoom = data.quizEnabled !== false;
  const showVoiceRoom = data.voiceNote.enabled !== false;

  useEffect(() => {
    if (isCloudGuest && !guestSessionEnabled) {
      stopDiaryMusic();
      diaryAudio.stopBirthdaySong(false);
    }
  }, [guestSessionEnabled, isCloudGuest, stopDiaryMusic]);

  // Keep CountdownScreen mounted across the opening transition so Shin-chan's wake-up celebration finishes smoothly
  const [holdingCountdown, setHoldingCountdown] = useState(false);
  const [seenMoments, setSeenMoments] = useState<ShinchanMomentId[]>([]);
  const [activeIntermission, setActiveIntermission] = useState<{
    moment: ShinchanMomentConfig;
    nextScene: SceneId;
  } | null>(null);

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
    if (!isCloudGuest || !openingState) return;
    if (!openingState.isOpened) {
      setHoldingCountdown(true);
    }
  }, [isCloudGuest, openingState]);

  const showCountdown = Boolean(
    isCloudGuest && openingState && (!openingState.isOpened || holdingCountdown)
  );

  // If the creator turned off optional rooms, move cleanly to the next available room
  useEffect(() => {
    if (mode !== 'gift') return;
    if (scene === 6 && !showQuizRoom) {
      setScene(showVoiceRoom ? 7 : 9);
    } else if (scene === 7 && !showVoiceRoom) {
      setScene(9);
    }
  }, [mode, scene, setScene, showQuizRoom, showVoiceRoom]);

  const handleCountdownOpened = useCallback(() => {
    setHoldingCountdown(false);
    setScene((guestPinVerified ? Math.max(1, scene) : 0) as SceneId);
  }, [guestPinVerified, scene, setScene]);

  // Always start each newly turned page cleanly at the top
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [mode, scene, showCountdown]);

  const shellTint =
    mode === 'wizard'
      ? 'paper'
      : scene === 0 || scene === 3 || scene === 7
      ? 'parchment'
      : scene === 1 || scene === 4 || scene === 9
      ? 'linen'
      : scene === 5 || scene === 8
      ? 'rose'
      : 'paper';

  const handleReplay = useCallback(() => {
    stopDiaryMusic();
    setSeenMoments([]);
    setActiveIntermission(null);
    setMode('gift');
    setScene(0);
  }, [setMode, setScene, stopDiaryMusic]);

  if (isCloudGuest && guestLoading) {
    return (
      <PaperShell tint="parchment">
        <div className="min-h-screen w-full flex items-center justify-center px-6">
          <p className="font-hand text-3xl text-ink-soft animate-pulse">
            opening your birthday diary…
          </p>
        </div>
      </PaperShell>
    );
  }

  if (isCloudGuest && !guestSessionEnabled) {
    return (
      <PaperShell tint="parchment" hideCompanion hideAudioControls>
        <div className="min-h-screen w-full flex items-center justify-center px-6 py-12">
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="diary-card stitched-inset max-w-md w-full px-8 py-10 text-center space-y-5 bg-[#fbf6ed]/96"
          >
            <div className="flex justify-center opacity-85" aria-hidden="true">
              <PressedFlowerBloom type="rose" size={62} />
            </div>
            <div className="space-y-2.5">
              <p className="font-hand text-3xl sm:text-[34px] text-ink leading-snug">
                This little diary is taking a quiet break.
              </p>
              <p className="font-mono text-xs text-ink-muted tracking-wide">
                Please come back later.
              </p>
            </div>
          </motion.div>
        </div>
      </PaperShell>
    );
  }

  if (isCloudGuest && guestError) {
    return (
      <PaperShell tint="parchment">
        <div className="min-h-screen w-full flex items-center justify-center px-6">
          <div className="diary-card stitched-inset max-w-md w-full p-8 text-center space-y-3">
            <p className="font-label text-terracotta">diary link unavailable</p>
            <h1 className="font-display-tight text-2xl text-ink">
              We couldn&apos;t open this gift link
            </h1>
            <p className="font-hand text-2xl text-ink-soft leading-snug">{guestError}</p>
          </div>
        </div>
      </PaperShell>
    );
  }

  if (showCountdown) {
    return (
      <PaperShell tint="paper" hideCompanion>
        <Suspense fallback={<PageLoadingFallback />}>
          <AnimatePresence mode="wait">
            <motion.div
              key="countdown-screen"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="w-full"
            >
              <CountdownScreen onOpenGift={handleCountdownOpened} />
            </motion.div>
          </AnimatePresence>
        </Suspense>
      </PaperShell>
    );
  }

  return (
    <PaperShell tint={shellTint} hideCompanion={Boolean(activeIntermission)}>
      <Suspense fallback={<PageLoadingFallback />}>
        <AnimatePresence mode="wait">
          {mode === 'wizard' ? (
            <motion.div
              key="wizard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="w-full"
            >
              <SetupWizard />
            </motion.div>
          ) : scene === 0 ? (
            <motion.div
              key="scene-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
              className="w-full"
            >
              <Scene0Lock onUnlock={() => setScene(1)} />
            </motion.div>
          ) : scene === 1 ? (
            <motion.div
              key="scene-1"
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="w-full"
            >
              <Scene1Ticket onEnterStory={() => navigateWithMoment('welcomePermission', 2)} />
            </motion.div>
          ) : scene === 2 ? (
            <motion.div
              key="scene-2"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="w-full"
            >
              <Scene2Story
                onBackToTicket={() => setScene(1)}
                onContinueToRooms={() => navigateWithMoment('beforeGames', 3)}
              />
            </motion.div>
          ) : scene === 3 ? (
            <motion.div key="scene-3" {...PAGE_TURN} className="w-full">
              <Room3Window onBack={() => setScene(2)} onNext={() => setScene(4)} />
            </motion.div>
          ) : scene === 4 ? (
            <motion.div key="scene-4" {...PAGE_TURN} className="w-full">
              <Room4Garden onBack={() => setScene(3)} onNext={() => setScene(5)} />
            </motion.div>
          ) : scene === 5 ? (
            <motion.div key="scene-5" {...PAGE_TURN} className="w-full">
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
            </motion.div>
          ) : scene === 6 && showQuizRoom ? (
            <motion.div key="scene-6" {...PAGE_TURN} className="w-full">
              <Room6Quiz
                onBack={() => setScene(5)}
                onNext={() =>
                  showVoiceRoom ? setScene(7) : navigateWithMoment('beforePromises', 9)
                }
              />
            </motion.div>
          ) : scene === 7 && showVoiceRoom ? (
            <motion.div key="scene-7" {...PAGE_TURN} className="w-full">
              <Room7RecordPlayer
                onBack={() => setScene(showQuizRoom ? 6 : 5)}
                onNext={() => navigateWithMoment('beforePromises', 9)}
              />
            </motion.div>
          ) : scene === 9 ? (
            <motion.div key="scene-9" {...PAGE_TURN} className="w-full">
              <Room9Promises
                onBack={() => setScene(showVoiceRoom ? 7 : showQuizRoom ? 6 : 5)}
                onNext={() => navigateWithMoment('beforeLetter', 8)}
              />
            </motion.div>
          ) : scene === 8 ? (
            <motion.div key="scene-8" {...PAGE_TURN} className="w-full">
              <Room8Letter
                onBack={() => setScene(9)}
                onNext={() => navigateWithMoment('beforeFinale', 10)}
              />
            </motion.div>
          ) : (
            <motion.div
              key="scene-10"
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="w-full"
            >
              <Scene10Finale onReplay={handleReplay} />
            </motion.div>
          )}
        </AnimatePresence>
      </Suspense>

      <AnimatePresence>
        {activeIntermission && mode === 'gift' && (
          <ShinchanIntermissionOverlay
            key={activeIntermission.moment.id}
            moment={activeIntermission.moment}
            customExpressions={data.mascot.expressions}
            prefersReducedMotion={prefersReducedMotion}
            onContinue={finishIntermission}
          />
        )}
      </AnimatePresence>
    </PaperShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <DiaryProvider>
        <LiveProvider>
          <DiaryStage />
        </LiveProvider>
      </DiaryProvider>
    </ErrorBoundary>
  );
}
