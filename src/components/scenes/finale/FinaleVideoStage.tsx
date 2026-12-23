import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Play, Pause, Volume2, VolumeX, ArrowRight, RotateCcw, Film, AlertCircle } from 'lucide-react';
import {
  BUILTIN_BIRTHDAY_VIDEO_POSTER_URL,
  BUILTIN_BIRTHDAY_VIDEO_URL,
  type FinaleConfig,
} from '../../../types/diary';
import { DEFAULT_MASCOT_EXPRESSIONS } from '../../../assets/mascot/defaultMascotAssets';
import { diaryAudio } from '../../../utils/audio';
import { emitCompanion } from '../../../utils/companionEvents';
import {
  extractYouTubeVideoId,
  loadYouTubeIframeApi,
  type YTPlayerInstance,
} from '../../../utils/youtube';
import {
  PencilCircleWord,
  PressedFlowerBloom,
  WashiTapeStrip,
} from '../../illustrations/HandDrawnSVGs';

interface FinaleVideoStageProps {
  config: FinaleConfig;
  herName: string;
  volume: number;
  muted: boolean;
  mascotImageUrl?: string;
  prefersReducedMotion: boolean;
  onComplete: () => void;
}

export const FinaleVideoStage: React.FC<FinaleVideoStageProps> = ({
  config,
  herName,
  volume,
  muted,
  mascotImageUrl,
  prefersReducedMotion,
  onComplete,
}) => {
  const youtubeId = useMemo(
    () => (config.videoSource === 'youtube' ? extractYouTubeVideoId(config.youtubeUrl) : null),
    [config.videoSource, config.youtubeUrl]
  );
  const usingYouTube = config.videoSource === 'youtube' && Boolean(youtubeId);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const ytContainerRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const completedRef = useRef(false);
  const finishTimerRef = useRef<number | null>(null);
  const volumeRef = useRef(volume);
  const mutedRef = useRef(muted);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const [isPlaying, setIsPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [localMuted, setLocalMuted] = useState(muted);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [ytReady, setYtReady] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [transitioning, setTransitioning] = useState(false);

  const pauseActiveVideo = useCallback(() => {
    if (videoRef.current && !videoRef.current.paused) {
      try {
        videoRef.current.pause();
      } catch {
        // ignore
      }
    }
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.pauseVideo();
      } catch {
        // ignore
      }
    }
  }, []);

  const triggerFinish = useCallback(
    (immediate = false) => {
      if (completedRef.current) return;
      completedRef.current = true;
      pauseActiveVideo();
      setIsPlaying(false);
      setTransitioning(true);
      diaryAudio.releaseFocus('birthday-video', 460);
      diaryAudio.playChime();
      emitCompanion({
        expression: 'celebrating',
        message: 'Yayy! Ab cake aur wishes ka time!',
        popCracker: true,
      });
      if (finishTimerRef.current) {
        window.clearTimeout(finishTimerRef.current);
      }
      const delayMs = prefersReducedMotion ? 160 : immediate ? 240 : 650;
      finishTimerRef.current = window.setTimeout(() => {
        finishTimerRef.current = null;
        onCompleteRef.current();
      }, delayMs);
    },
    [pauseActiveVideo, prefersReducedMotion]
  );

  const triggerFinishRef = useRef(triggerFinish);
  useEffect(() => {
    triggerFinishRef.current = triggerFinish;
  }, [triggerFinish]);

  useEffect(() => {
    return () => {
      if (finishTimerRef.current) {
        window.clearTimeout(finishTimerRef.current);
        finishTimerRef.current = null;
      }
      pauseActiveVideo();
      diaryAudio.releaseFocus('birthday-video', 460);
    };
  }, [pauseActiveVideo]);

  // Keep native video volume/mute synced
  useEffect(() => {
    setLocalMuted(muted);
    if (videoRef.current) {
      videoRef.current.volume = Math.max(0, Math.min(1, volume));
      videoRef.current.muted = muted;
    }
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.setVolume(Math.round(volume * 100));
        if (muted) ytPlayerRef.current.mute();
        else ytPlayerRef.current.unMute();
      } catch {
        // player might still be initializing
      }
    }
  }, [muted, volume]);

  // Initialize official YouTube IFrame Player API when configured
  useEffect(() => {
    if (!usingYouTube || !youtubeId) return;
    let cancelled = false;
    setErrorMsg('');
    setYtReady(false);

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !ytContainerRef.current) return;
        const mountNode = document.createElement('div');
        ytContainerRef.current.innerHTML = '';
        ytContainerRef.current.appendChild(mountNode);

        ytPlayerRef.current = new YT.Player(mountNode, {
          videoId: youtubeId,
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: 0,
            controls: 1,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (ev) => {
              if (cancelled) return;
              setYtReady(true);
              try {
                ev.target.setVolume(Math.round(volumeRef.current * 100));
                if (mutedRef.current) ev.target.mute();
                else ev.target.unMute();
              } catch {
                // ignore
              }
            },
            onStateChange: (ev) => {
              if (cancelled) return;
              if (ev.data === YT.PlayerState.PLAYING) {
                diaryAudio.acquireFocus('birthday-video', 300);
                setHasStarted(true);
                setIsPlaying(true);
                setErrorMsg('');
              } else if (ev.data === YT.PlayerState.PAUSED) {
                diaryAudio.releaseFocus('birthday-video', 580);
                setIsPlaying(false);
              } else if (ev.data === YT.PlayerState.ENDED) {
                triggerFinishRef.current(false);
              }
            },
            onError: () => {
              if (cancelled) return;
              diaryAudio.releaseFocus('birthday-video', 420);
              setErrorMsg('This YouTube video could not be embedded. You can continue right to the birthday cake.');
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMsg('Could not load the YouTube player right now. Tap Continue to go straight to the cake.');
        }
      });

    return () => {
      cancelled = true;
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }
    };
  }, [usingYouTube, youtubeId]);

  const handleInvalidYoutube = config.videoSource === 'youtube' && !youtubeId;

  const handlePlayPause = async () => {
    setErrorMsg('');
    if (usingYouTube && ytPlayerRef.current) {
      try {
        if (isPlaying) {
          ytPlayerRef.current.pauseVideo();
          diaryAudio.releaseFocus('birthday-video', 580);
        } else {
          diaryAudio.acquireFocus('birthday-video', 300);
          ytPlayerRef.current.unMute();
          ytPlayerRef.current.setVolume(Math.round(volume * 100));
          ytPlayerRef.current.playVideo();
          setHasStarted(true);
        }
      } catch {
        diaryAudio.releaseFocus('birthday-video', 360);
        setErrorMsg('Tap the video player directly to play, or continue to the cake.');
      }
      return;
    }

    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      diaryAudio.acquireFocus('birthday-video', 300);
      v.volume = Math.max(0, Math.min(1, volume));
      v.muted = localMuted;
      try {
        await v.play();
        setHasStarted(true);
        setIsPlaying(true);
      } catch {
        diaryAudio.releaseFocus('birthday-video', 360);
        setErrorMsg('Your browser paused playback. Tap Play again or continue to the cake.');
      }
    } else {
      v.pause();
      diaryAudio.releaseFocus('birthday-video', 580);
      setIsPlaying(false);
    }
  };

  const handleReplayVideo = () => {
    setErrorMsg('');
    if (finishTimerRef.current) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
    completedRef.current = false;
    setTransitioning(false);
    if (usingYouTube && ytPlayerRef.current) {
      try {
        ytPlayerRef.current.playVideo();
      } catch {
        // ignore
      }
      return;
    }
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = 0;
    void v.play().then(
      () => {
        setHasStarted(true);
        setIsPlaying(true);
      },
      () => {}
    );
  };

  const handleToggleLocalMute = () => {
    const next = !localMuted;
    setLocalMuted(next);
    if (videoRef.current) videoRef.current.muted = next;
    if (ytPlayerRef.current) {
      try {
        if (next) ytPlayerRef.current.mute();
        else ytPlayerRef.current.unMute();
      } catch {
        // ignore
      }
    }
  };

  const formatTime = (sec: number) => {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    return `${m}:${String(s % 60).padStart(2, '0')}`;
  };

  const peekMascot = mascotImageUrl || DEFAULT_MASCOT_EXPRESSIONS.happy;

  return (
    <div className="relative w-full max-w-[920px] mx-auto px-4 sm:px-6 pt-4 sm:pt-6 pb-14 flex flex-col items-center">
      <p className="font-label text-terracotta mb-2.5 text-center">
        a birthday wish
      </p>
      <h1
        className="font-display-tight text-ink text-center"
        style={{ fontSize: 'clamp(1.9rem, 4.4vw, 3.1rem)' }}
      >
        {config.videoTitle ? (
          <>
            {config.videoTitle.split(' ').slice(0, -1).join(' ')}{' '}
            <PencilCircleWord>{config.videoTitle.split(' ').slice(-1)[0]}</PencilCircleWord>
          </>
        ) : (
          <>
            A birthday song for <PencilCircleWord>{herName || 'you'}</PencilCircleWord>
          </>
        )}
      </h1>
      <p className="mt-3 font-hand text-2xl text-ink-soft text-center max-w-xl leading-snug">
        {config.videoCaption || 'Turn up the sound and let Shin-chan sing first.'}
      </p>

      {/* Scrapbook cinema mat */}
      <div className="relative w-full max-w-[780px] mt-8">
        {/* Corner pressed flowers & peeking Shin-chan */}
        <div className="pointer-events-none hidden sm:block absolute -top-7 -left-7 z-20 -rotate-12">
          <PressedFlowerBloom type="rose" size={62} bloomed />
        </div>
        <div className="pointer-events-none hidden sm:block absolute -bottom-7 -right-6 z-20 rotate-12">
          <PressedFlowerBloom type="daisy" size={56} bloomed />
        </div>
        <div className="hidden sm:block absolute -top-3.5 left-12 z-20">
          <WashiTapeStrip color="honey" rotate={-7} />
        </div>
        <div className="hidden sm:block absolute -top-3.5 right-12 z-20">
          <WashiTapeStrip color="rose" rotate={6} />
        </div>

        {/* Peeking Shin-chan cheering above the frame */}
        <motion.div
          animate={
            prefersReducedMotion
              ? undefined
              : isPlaying
              ? { y: [0, -5, 0], rotate: [-3, 3, -3] }
              : { y: [0, -3, 0] }
          }
          transition={{ repeat: Infinity, duration: isPlaying ? 1.1 : 3.2, ease: 'easeInOut' }}
          className="pointer-events-none hidden md:block absolute -top-[88px] right-20 z-10 w-24 h-24"
          aria-hidden="true"
        >
          <img
            src={peekMascot}
            alt=""
            onError={(e) => {
              const fallback = DEFAULT_MASCOT_EXPRESSIONS.happy;
              if (e.currentTarget.src !== fallback) e.currentTarget.src = fallback;
            }}
            className="w-full h-full object-contain object-bottom drop-shadow-[0_8px_14px_rgba(58,42,36,0.2)] select-none"
          />
        </motion.div>

        <div className="relative diary-card stitched-inset p-3.5 sm:p-5 bg-[#fbf5ea]">
          {/* Subtle top/bottom film strip border ticks */}
          <div className="film-strip-band mb-2.5" aria-hidden="true" />

          <div className="relative w-full aspect-video rounded-[14px] overflow-hidden bg-[#2b201c] shadow-inner">
            {handleInvalidYoutube ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-[#f7efe2] gap-3">
                <Film className="w-8 h-8 text-[#e3b04b]" />
                <p className="font-display text-lg">No valid YouTube link configured yet</p>
                <p className="font-hand text-xl text-[#f2dfe2] max-w-sm">
                  You can paste a YouTube link in the Finale step of the dashboard, or jump straight to the cake!
                </p>
              </div>
            ) : usingYouTube ? (
              <div className="relative w-full h-full">
                <div ref={ytContainerRef} className="w-full h-full" />
                {!hasStarted && ytReady && !errorMsg && (
                  <button
                    type="button"
                    onClick={() => void handlePlayPause()}
                    aria-label="Play birthday video"
                    className="absolute inset-0 bg-[#2b201c]/35 flex flex-col items-center justify-center gap-3 text-[#fdf8f0] cursor-pointer transition-opacity hover:bg-[#2b201c]/25"
                  >
                    <span className="w-18 h-18 rounded-full bg-[#c4694a] border-2 border-[#fdf8f0]/80 shadow-xl flex items-center justify-center transition-transform hover:scale-105">
                      <Play className="w-8 h-8 fill-current ml-1" />
                    </span>
                    <span className="font-hand text-2xl sm:text-3xl drop-shadow">
                      Tap to play the birthday song
                    </span>
                  </button>
                )}
              </div>
            ) : (
              <div className="relative w-full h-full">
                <video
                  ref={videoRef}
                  src={BUILTIN_BIRTHDAY_VIDEO_URL}
                  poster={BUILTIN_BIRTHDAY_VIDEO_POSTER_URL}
                  playsInline
                  preload="auto"
                  onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
                  onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime || 0)}
                  onPlay={() => {
                    diaryAudio.acquireFocus('birthday-video', 280);
                    setHasStarted(true);
                    setIsPlaying(true);
                    setErrorMsg('');
                  }}
                  onPause={() => {
                    setIsPlaying(false);
                    diaryAudio.releaseFocus('birthday-video', 560);
                  }}
                  onEnded={() => triggerFinish(false)}
                  onError={() => {
                    diaryAudio.releaseFocus('birthday-video', 380);
                    setErrorMsg('The birthday video could not load here. Tap Continue to move right into the cake!');
                  }}
                  onClick={() => void handlePlayPause()}
                  className="w-full h-full object-contain bg-[#1e1613] cursor-pointer"
                />

                {/* Light inviting scrim over poster frame before first tap */}
                <AnimatePresence>
                  {!hasStarted && !errorMsg && (
                    <motion.button
                      type="button"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      onClick={() => void handlePlayPause()}
                      aria-label="Play Shin-chan birthday song"
                      className="absolute inset-0 bg-gradient-to-t from-[#2b201c]/65 via-[#2b201c]/18 to-transparent flex flex-col items-center justify-center gap-3 text-[#fdf8f0] cursor-pointer"
                    >
                      <span className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#c4694a] border-2 border-[#fdf8f0]/85 shadow-xl flex items-center justify-center transition-transform hover:scale-105">
                        <Play className="w-7 h-7 sm:w-8 sm:h-8 fill-current ml-1" />
                      </span>
                      <span className="font-hand text-2xl sm:text-3xl px-4 text-center drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]">
                        Press play for Shin-chan&apos;s birthday wish
                      </span>
                      <span className="font-mono text-[11px] text-[#fdf8f0]/95 drop-shadow-[0_1px_4px_rgba(0,0,0,0.75)]">
                        with original song audio
                      </span>
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Smooth transition curtain when video ends */}
            <AnimatePresence>
              {transitioning && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="absolute inset-0 z-30 bg-[#f7efe2]/95 flex flex-col items-center justify-center text-center p-6 gap-3"
                >
                  <PressedFlowerBloom type="rose" size={48} bloomed />
                  <p className="font-display-tight text-2xl sm:text-3xl text-ink">
                    Now it&apos;s time for the cake
                  </p>
                  <p className="font-hand text-2xl text-terracotta">
                    bringing out the candles…
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="film-strip-band mt-2.5" aria-hidden="true" />

          {/* Clean handmade playback strip for built-in video */}
          {!usingYouTube && !handleInvalidYoutube && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void handlePlayPause()}
                  className="w-9 h-9 rounded-full bg-[#efe4d0] border border-[#3a2a24]/15 flex items-center justify-center text-ink hover:bg-[#e7d6ba] cursor-pointer transition-colors"
                  aria-label={isPlaying ? 'Pause video' : 'Play video'}
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                </button>
                <button
                  type="button"
                  onClick={handleToggleLocalMute}
                  className="w-9 h-9 rounded-full bg-[#efe4d0] border border-[#3a2a24]/15 flex items-center justify-center text-ink hover:bg-[#e7d6ba] cursor-pointer transition-colors"
                  aria-label={localMuted ? 'Unmute video' : 'Mute video'}
                >
                  {localMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                  {formatTime(progress)} / {formatTime(duration)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {hasStarted && (
                  <button
                    type="button"
                    onClick={handleReplayVideo}
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-ink-soft hover:text-ink hover:bg-[#efe4d0]/70 rounded-lg transition-colors cursor-pointer px-2.5 py-1.5 min-h-[36px]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>replay</span>
                  </button>
                )}
                <span className="font-hand text-lg text-ink-soft hidden sm:inline">
                  continues automatically when it ends
                </span>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="mt-3 rounded-xl bg-[#f2dfe2]/80 border border-terracotta/25 px-3.5 py-2.5 flex items-start gap-2 text-left">
              <AlertCircle className="w-4 h-4 text-terracotta shrink-0 mt-0.5" />
              <p className="font-mono text-[11px] text-ink-soft leading-relaxed">{errorMsg}</p>
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        {!hasStarted && !handleInvalidYoutube && (
          <button
            type="button"
            onClick={() => void handlePlayPause()}
            className="cloth-btn"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Play birthday song</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => triggerFinish(true)}
          className={hasStarted || handleInvalidYoutube ? 'cloth-btn' : 'linen-btn'}
        >
          <span>Continue to cake</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
