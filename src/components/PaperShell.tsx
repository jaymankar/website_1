import React, { useCallback, useEffect, useRef, useState } from 'react';
import Particles, { ParticlesProvider } from '@tsparticles/react';
import type { Engine } from '@tsparticles/engine';
import { loadSlim } from '@tsparticles/slim';
import { Volume2, VolumeX, PenLine } from 'lucide-react';
import { useDiary } from '../context/DiaryContext';
import { useLive } from '../context/LiveContext';
import { GENERATED_ASSETS } from '../types/diary';
import { GlobalPaperFilters, PressedFlowerBloom } from './illustrations/HandDrawnSVGs';
import { GiftCompanion } from './companion/GiftCompanion';
import { EmojiReactionOverlay } from './reactions/EmojiReactionOverlay';

interface PaperShellProps {
  children: React.ReactNode;
  tint?: 'paper' | 'parchment' | 'linen' | 'rose';
  hideCompanion?: boolean;
  hideAudioControls?: boolean;
}

const BG_MAP = {
  paper: '#F7EFE2',
  parchment: '#EBDDC6',
  linen: '#ECEEE6',
  rose: '#F4E4E6',
};

export const PaperShell: React.FC<PaperShellProps> = ({
  children,
  tint = 'paper',
  hideCompanion = false,
  hideAudioControls = false,
}) => {
  const { mode, muted, toggleMute, volume, setVolume, backToEdit, prefersReducedMotion } = useDiary();
  const { isCloudGuest } = useLive();
  const [tabVisible, setTabVisible] = useState(true);
  const [showVolumePop, setShowVolumePop] = useState(false);

  const volumeBoxRef = useRef<HTMLDivElement | null>(null);

  // Drive parallax directly on DOM layers via RAF so mouse moves cause ZERO React re-renders
  const farLayerRef = useRef<HTMLDivElement | null>(null);
  const midLayerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showVolumePop) return;
    const onPointerDown = (e: PointerEvent) => {
      if (volumeBoxRef.current && !volumeBoxRef.current.contains(e.target as Node)) {
        setShowVolumePop(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowVolumePop(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showVolumePop]);

  const initPetals = useCallback(async (engine: Engine) => {
    await loadSlim(engine);
  }, []);

  useEffect(() => {
    const onVis = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) {
      if (farLayerRef.current) farLayerRef.current.style.transform = 'none';
      if (midLayerRef.current) midLayerRef.current.style.transform = 'none';
      return;
    }

    // Skip mouse parallax listener on coarse touch-only devices to save battery & CPU
    const isFinePointer = window.matchMedia('(pointer: fine)').matches;
    if (!isFinePointer) return;

    let rafId = 0;
    let targetX = 0;
    let targetY = 0;

    const applyTransform = () => {
      rafId = 0;
      if (farLayerRef.current) {
        farLayerRef.current.style.transform = `translate3d(${targetX * -10}px, ${targetY * -8}px, 0)`;
      }
      if (midLayerRef.current) {
        midLayerRef.current.style.transform = `translate3d(${targetX * -18}px, ${targetY * -14}px, 0)`;
      }
    };

    const onMove = (e: MouseEvent) => {
      targetX = (e.clientX / window.innerWidth - 0.5) * 2;
      targetY = (e.clientY / window.innerHeight - 0.5) * 2;
      if (!rafId) rafId = window.requestAnimationFrame(applyTransform);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [prefersReducedMotion]);

  return (
    <div
      className="relative min-h-screen w-full transition-colors duration-700"
      style={{ backgroundColor: BG_MAP[tint] }}
    >
      <GlobalPaperFilters />

      {/* Layer 1 (Far): Soft watercolor radial washes (zero blur filter cost) */}
      <div
        ref={farLayerRef}
        className="fixed inset-0 pointer-events-none overflow-hidden z-0 will-change-transform"
        style={{ transition: 'transform 600ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        aria-hidden="true"
      >
        <div
          className="absolute -top-28 -left-24 w-[560px] h-[560px] rounded-full opacity-35"
          style={{
            background: 'radial-gradient(circle, rgba(217,142,155,0.68) 0%, rgba(217,142,155,0) 70%)',
          }}
        />
        <div
          className="absolute top-1/4 -right-32 w-[620px] h-[620px] rounded-full opacity-30"
          style={{
            background: 'radial-gradient(circle, rgba(143,166,138,0.62) 0%, rgba(143,166,138,0) 70%)',
          }}
        />
        <div
          className="absolute -bottom-36 left-1/5 w-[640px] h-[540px] rounded-full opacity-25"
          style={{
            background: 'radial-gradient(circle, rgba(227,176,75,0.58) 0%, rgba(227,176,75,0) 70%)',
          }}
        />
      </div>

      {/* Layer 2 (Mid): Pressed dried flower corners & gentle blooms */}
      <div
        ref={midLayerRef}
        className="fixed inset-0 pointer-events-none overflow-hidden z-[1] mix-blend-multiply will-change-transform"
        style={{ transition: 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        aria-hidden="true"
      >
        <img
          src={GENERATED_ASSETS.driedFlowerCorner}
          alt=""
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute -top-6 -left-6 w-48 sm:w-64 md:w-72 opacity-65 brightness-[1.08] contrast-[1.05] select-none"
        />
        <img
          src={GENERATED_ASSETS.driedFlowerCorner}
          alt=""
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute -bottom-8 -right-8 w-44 sm:w-60 md:w-68 opacity-60 brightness-[1.08] contrast-[1.05] rotate-180 select-none"
        />
        <div className="hidden lg:block absolute top-32 right-12 opacity-40 rotate-12">
          <PressedFlowerBloom type="cosmos" size={56} />
        </div>
        <div className="hidden lg:block absolute bottom-28 left-14 opacity-40 -rotate-12">
          <PressedFlowerBloom type="lavender" size={74} />
        </div>
      </div>

      {/* Layer 3 (Near): Gentle drifting petals via tsparticles (paused when tab hidden) */}
      {tabVisible && !prefersReducedMotion && (
        <div className="fixed inset-0 pointer-events-none z-[2]" aria-hidden="true">
          <ParticlesProvider init={initPetals}>
            <Particles
              id="pressed-petals"
              className="w-full h-full"
              options={{
                fullScreen: { enable: false },
                fpsLimit: 60,
                detectRetina: true,
                particles: {
                  number: { value: 16, density: { enable: true } },
                  color: { value: ['#D98E9B', '#E8B8C0', '#E3B04B', '#C4694A', '#A8BA9F'] },
                  shape: { type: 'circle' },
                  opacity: { value: { min: 0.16, max: 0.42 } },
                  size: { value: { min: 3, max: 7 } },
                  move: {
                    enable: true,
                    speed: { min: 0.35, max: 0.85 },
                    direction: 'bottom-right',
                    random: true,
                    straight: false,
                    outModes: { default: 'out' },
                  },
                  wobble: { enable: true, distance: 12, speed: 4 },
                },
                interactivity: { events: { onHover: { enable: false }, onClick: { enable: false } } },
              }}
            />
          </ParticlesProvider>
        </div>
      )}

      {/* Subtle fixed chrome: edit tab (inside gift) & sound mute toggle */}
      <div className="fixed top-4 left-4 right-4 z-50 flex items-center justify-between pointer-events-none">
        <div>
          {mode === 'gift' && !isCloudGuest && (
            <button
              type="button"
              onClick={backToEdit}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg bg-[#fbf6ed]/92 backdrop-blur-sm border border-[#3a2a24]/15 px-3 py-1.5 text-xs font-mono text-ink-soft hover:text-ink hover:bg-[#fffdf8] shadow-sm transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>back to edit</span>
            </button>
          )}
        </div>
        {!hideAudioControls && (
          <div ref={volumeBoxRef} className="relative pointer-events-auto flex items-center gap-1.5">
            {showVolumePop && (
              <div className="absolute top-full right-0 mt-2 flex items-center gap-2 rounded-xl bg-[#fbf6ed]/98 backdrop-blur-sm border border-[#3a2a24]/16 px-3 py-2 shadow-md">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  aria-label="Master sound volume"
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="w-24 sm:w-28 accent-[#c4694a] cursor-pointer"
                />
                <span className="font-mono text-[10px] text-ink-muted tabular-nums w-7 text-right">
                  {muted ? '0%' : `${Math.round(volume * 100)}%`}
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowVolumePop((prev) => !prev)}
              aria-label="Adjust volume"
              aria-expanded={showVolumePop}
              className="inline-flex items-center justify-center rounded-lg bg-[#fbf6ed]/92 border border-[#3a2a24]/15 px-2.5 py-1.5 text-[11px] font-mono text-ink-soft hover:text-ink hover:bg-[#fffdf8] shadow-sm transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{muted ? '0%' : `${Math.round(volume * 100)}%`}</span>
            </button>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#fbf6ed]/92 border border-[#3a2a24]/15 px-3 py-1.5 text-xs font-mono text-ink-soft hover:text-ink hover:bg-[#fffdf8] shadow-sm transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{muted ? 'muted' : 'sound on'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Main content stage */}
      <main className="relative z-10 min-h-screen w-full flex flex-col">
        {children}
      </main>

      {/* Roaming interactive gift-sender companion */}
      <GiftCompanion hidden={hideCompanion} />

      {/* Live non-blocking emoji reactions pushed by creator */}
      {!hideCompanion && <EmojiReactionOverlay scope="live" />}

      {/* Fixed lightweight tiled paper grain overlay */}
      <div className="paper-grain-overlay" aria-hidden="true" />

      {/* Soft edge vignette */}
      <div className="paper-vignette" aria-hidden="true" />
    </div>
  );
};
