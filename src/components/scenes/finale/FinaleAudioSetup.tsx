import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  ArrowRight,
  Check,
  ShieldCheck,
  Music2,
  Hand,
} from 'lucide-react';
import { diaryAudio } from '../../../utils/audio';
import {
  PencilCircleWord,
  PressedFlowerBloom,
  WashiTapeStrip,
} from '../../illustrations/HandDrawnSVGs';

export interface MicReadyPayload {
  useMic: boolean;
  ambientLevel: number;
  stream: MediaStream | null;
}

interface FinaleAudioSetupProps {
  micAllowedByCreator: boolean;
  volume: number;
  muted: boolean;
  onVolumeChange: (v: number) => void;
  onToggleMute: () => void;
  onProceed: (payload: MicReadyPayload) => void;
}

type MicStatus = 'idle' | 'requesting' | 'active' | 'denied' | 'missing' | 'unsupported';

export const FinaleAudioSetup: React.FC<FinaleAudioSetupProps> = ({
  micAllowedByCreator,
  volume,
  muted,
  onVolumeChange,
  onToggleMute,
  onProceed,
}) => {
  const [micStatus, setMicStatus] = useState<MicStatus>('idle');
  const [micError, setMicError] = useState('');
  const [level, setLevel] = useState(0);
  const [peakDetected, setPeakDetected] = useState(false);
  const [ambientAvg, setAmbientAvg] = useState(0.06);
  const [soundTested, setSoundTested] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);
  const handedOffRef = useRef(false);
  const samplesRef = useRef<number[]>([]);

  const stopAudioAnalyser = useCallback((alsoStopStream: boolean) => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (ctxRef.current) {
      if (ctxRef.current.state !== 'closed') {
        void ctxRef.current.close().catch(() => {});
      }
      ctxRef.current = null;
    }
    if (alsoStopStream && streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicStatus('unsupported');
    }
    return () => {
      stopAudioAnalyser(!handedOffRef.current);
    };
  }, [stopAudioAnalyser]);

  const handleEnableMic = async () => {
    setMicError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicStatus('unsupported');
      setMicError('This browser does not support microphone access. You can tap the candles instead!');
      return;
    }

    setMicStatus('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      streamRef.current = stream;

      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      ctxRef.current = ctx;
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.65;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      samplesRef.current = [];
      let frames = 0;
      setMicStatus('active');

      const tick = () => {
        if (!ctxRef.current || ctxRef.current.state === 'closed') return;
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) sum += data[i];
        const norm = Math.min(1, sum / (data.length * 160));
        setLevel(norm);

        frames += 1;
        // Collect first ~45 frames as quiet ambient baseline
        if (frames <= 45) {
          samplesRef.current.push(norm);
          if (frames === 45) {
            const sorted = [...samplesRef.current].sort((a, b) => a - b);
            const median = sorted[Math.floor(sorted.length / 2)] ?? 0.05;
            setAmbientAvg(Math.max(0.03, Math.min(0.28, median)));
          }
        } else if (norm > Math.max(0.18, ambientAvg + 0.14)) {
          setPeakDetected(true);
        }

        rafRef.current = window.requestAnimationFrame(tick);
      };
      rafRef.current = window.requestAnimationFrame(tick);
    } catch (err) {
      stopAudioAnalyser(true);
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setMicStatus('missing');
        setMicError('No microphone was found on this device. Tap-to-blow works wonderfully!');
      } else {
        setMicStatus('denied');
        setMicError('Microphone permission was declined. No worries — you can tap to blow out the candles.');
      }
    }
  };

  const handleTestSound = () => {
    setSoundTested(true);
    if (muted) onToggleMute();
    diaryAudio.playTestMelody();
  };

  const handleContinueWithMic = () => {
    handedOffRef.current = true;
    const stream = streamRef.current;
    stopAudioAnalyser(false);
    onProceed({
      useMic: Boolean(stream && micStatus === 'active'),
      ambientLevel: ambientAvg,
      stream,
    });
  };

  const handleContinueManual = () => {
    handedOffRef.current = false;
    stopAudioAnalyser(true);
    onProceed({
      useMic: false,
      ambientLevel: 0.06,
      stream: null,
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="relative w-full max-w-[820px] mx-auto px-4 sm:px-6 pt-20 pb-14 flex flex-col items-center"
    >
      <p className="font-label text-terracotta mb-2 text-center">
        before we light the candles
      </p>
      <h1
        className="font-display-tight text-ink text-center"
        style={{ fontSize: 'clamp(1.85rem, 4.2vw, 2.9rem)' }}
      >
        Set up sound &amp; <PencilCircleWord>breath</PencilCircleWord>
      </h1>
      <p className="mt-3 font-hand text-2xl text-ink-soft text-center max-w-lg leading-snug">
        You can blow out the candles using your microphone — or simply tap them anytime.
      </p>

      <div className="relative w-full grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
        {/* Decorative pressed flowers */}
        <div className="pointer-events-none hidden sm:block absolute -top-5 -left-5 z-20 -rotate-12">
          <PressedFlowerBloom type="lavender" size={48} bloomed />
        </div>
        <div className="pointer-events-none hidden sm:block absolute -bottom-5 -right-4 z-20 rotate-12">
          <PressedFlowerBloom type="buttercup" size={42} bloomed />
        </div>

        {/* Section 1: Microphone */}
        <section className="relative diary-card stitched-inset p-6 sm:p-7 flex flex-col gap-4 bg-[#fbf6ed]">
          <div className="hidden sm:block absolute -top-3 left-8 z-10">
            <WashiTapeStrip color="rose" rotate={-6} />
          </div>

          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-label text-ink-muted">01 / microphone</p>
              <h2 className="font-display text-xl font-semibold text-ink mt-1">
                Blow out the candles
              </h2>
            </div>
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center border shrink-0 ${
                micStatus === 'active'
                  ? 'bg-[#8fa68a]/25 border-sage-deep/40 text-sage-deep'
                  : 'bg-[#f1e5d2] border-[#3a2a24]/14 text-ink-soft'
              }`}
            >
              {micStatus === 'active' ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            </div>
          </div>

          {!micAllowedByCreator ? (
            <p className="font-hand text-xl text-ink-soft leading-snug">
              Tap-to-blow is turned on for this birthday cake. No microphone needed!
            </p>
          ) : (
            <>
              <p className="text-sm text-ink-soft leading-relaxed">
                Gently blow toward your device to extinguish the flames. Your mic is optional and never required.
              </p>

              {/* Privacy note */}
              <div className="flex items-start gap-2 rounded-xl bg-[#f3eadb]/75 px-3.5 py-2.5 text-xs text-ink-soft leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-sage-deep shrink-0 mt-0.5" />
                <span>
                  Processed 100% locally in your browser. Nothing is recorded, saved, uploaded, or transmitted.
                </span>
              </div>

              {micStatus === 'active' ? (
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between text-xs font-mono text-ink-muted">
                    <span>live breath level</span>
                    <span className={peakDetected ? 'text-sage-deep font-medium' : ''}>
                      {peakDetected ? 'breath heard!' : 'blow or speak to test'}
                    </span>
                  </div>
                  <div className="relative h-4 w-full rounded-full bg-[#e6d9c4] overflow-hidden border border-[#3a2a24]/10">
                    {/* Ambient threshold marker */}
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-terracotta/70 z-10"
                      style={{ left: `${Math.min(85, Math.max(18, (ambientAvg + 0.14) * 100))}%` }}
                      title="Gentle blow threshold"
                    />
                    <motion.div
                      className="h-full rounded-full"
                      style={{
                        background:
                          peakDetected
                            ? 'linear-gradient(90deg, #8fa68a 0%, #5e7459 100%)'
                            : 'linear-gradient(90deg, #e3b04b 0%, #c4694a 100%)',
                        width: `${Math.min(100, Math.round(level * 125))}%`,
                        transition: 'width 65ms ease-out',
                      }}
                    />
                  </div>
                  <p className="font-hand text-xl text-sage-deep">
                    {peakDetected
                      ? 'Perfect — your breath is loud and clear!'
                      : 'Try a soft puff of air toward the screen.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3 pt-1 mt-auto">
                  <button
                    type="button"
                    disabled={micStatus === 'requesting' || micStatus === 'unsupported'}
                    onClick={() => void handleEnableMic()}
                    className="linen-btn w-full justify-center"
                  >
                    <Mic className="w-4 h-4 text-terracotta" />
                    <span>
                      {micStatus === 'requesting' ? 'Waiting for permission…' : 'Enable microphone'}
                    </span>
                  </button>
                  {micError && (
                    <p className="font-mono text-[11px] text-terracotta leading-relaxed">
                      {micError}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </section>

        {/* Section 2: Sound & Music */}
        <section className="relative diary-card stitched-inset p-6 sm:p-7 flex flex-col gap-4 bg-[#fbf6ed]">
          <div className="hidden sm:block absolute -top-3 right-8 z-10">
            <WashiTapeStrip color="sage" rotate={6} />
          </div>

          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-label text-ink-muted">02 / sound</p>
              <h2 className="font-display text-xl font-semibold text-ink mt-1">
                Check birthday music
              </h2>
            </div>
            <div className="w-10 h-10 rounded-full bg-[#f1e5d2] border border-[#3a2a24]/14 flex items-center justify-center text-ink-soft shrink-0">
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </div>
          </div>

          <p className="text-sm text-ink-soft leading-relaxed">
            Uses your device&apos;s default speakers or headphones — no extra browser permission needed.
          </p>

          <button
            type="button"
            onClick={handleTestSound}
            className="linen-btn w-full justify-center"
          >
            {soundTested ? (
              <Check className="w-4 h-4 text-sage-deep" />
            ) : (
              <Music2 className="w-4 h-4 text-terracotta" />
            )}
            <span>{soundTested ? 'Sound tested — play again' : 'Test sound'}</span>
          </button>

          {/* Simple volume control & mute */}
          <div className="rounded-xl bg-[#f3eadb]/75 px-4 py-3 space-y-2 mt-auto">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="finale-volume-range" className="font-mono text-[11px] text-ink-muted">
                music &amp; effects volume
              </label>
              <span className="font-mono text-[11px] text-ink tabular-nums">
                {muted ? 'muted' : `${Math.round(volume * 100)}%`}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="p-1.5 rounded-lg bg-[#fffcf6] border border-[#3a2a24]/14 text-ink-soft hover:text-ink cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                id="finale-volume-range"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                className="flex-1 accent-[#c4694a] cursor-pointer"
              />
            </div>
          </div>
        </section>
      </div>

      {/* Primary actions */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        {micStatus === 'active' && micAllowedByCreator ? (
          <>
            <button type="button" onClick={handleContinueWithMic} className="cloth-btn">
              <Mic className="w-4 h-4" />
              <span>Bring out the cake</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button type="button" onClick={handleContinueManual} className="linen-btn">
              <Hand className="w-4 h-4" />
              <span>Use tap instead</span>
            </button>
          </>
        ) : (
          <button type="button" onClick={handleContinueManual} className="cloth-btn">
            <span>Bring out the cake (tap to blow)</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </motion.div>
  );
};
