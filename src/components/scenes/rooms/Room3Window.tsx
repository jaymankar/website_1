import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useDiary } from '../../../context/DiaryContext';
import { useLive } from '../../../context/LiveContext';
import { useTimeoutRegistry } from '../../../hooks/useTimeoutRegistry';
import { diaryAudio } from '../../../utils/audio';
import { emitCompanion } from '../../../utils/companionEvents';
import { SafeImage } from '../../ui/SafeImage';
import { PencilCircleWord, WashiTapeStrip } from '../../illustrations/HandDrawnSVGs';
import { SparkleBurst } from '../../illustrations/MagicalDetails';
import { RoomFrame, fireRoomSparkle } from './RoomFrame';

interface Room3WindowProps {
  onBack: () => void;
  onNext: () => void;
}

export const Room3Window: React.FC<Room3WindowProps> = ({ onBack, onNext }) => {
  const { data, prefersReducedMotion } = useDiary();
  const { reportGuestActivity } = useLive();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const drawingRef = useRef(false);
  const lastSampleRef = useRef(0);

  const [percent, setPercent] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const { schedule } = useTimeoutRegistry();

  const photosToShow = data.photos.slice(0, 4);
  const hasPhotos = photosToShow.length > 0;

  const paintFog = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const rect = wrap.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';

    // Warm misty monsoon glass fog
    const grad = ctx.createLinearGradient(0, 0, rect.width, rect.height);
    grad.addColorStop(0, 'rgba(235, 229, 217, 0.96)');
    grad.addColorStop(0.5, 'rgba(222, 226, 218, 0.94)');
    grad.addColorStop(1, 'rgba(238, 228, 218, 0.96)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, rect.width, rect.height);

    // Subtle condensed droplets
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    for (let i = 0; i < 65; i += 1) {
      const rx = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const ry = (Math.sin(i * 78.233) * 43758.5453) % 1;
      const x = Math.abs(rx) * rect.width;
      const y = Math.abs(ry) * rect.height;
      const r = 1.5 + (i % 4) * 1.1;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft prompt written on fog
    ctx.fillStyle = 'rgba(58, 42, 36, 0.42)';
    ctx.font = '500 26px Caveat, cursive';
    ctx.textAlign = 'center';
    ctx.fillText('wipe the mist away…', rect.width / 2, rect.height / 2);
  }, []);

  useEffect(() => {
    paintFog();
    const onResize = () => {
      if (!revealed) paintFog();
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [paintFog, revealed]);

  const measureCleared = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || revealed) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const sampleStep = 18;
    const { width, height } = canvas;
    try {
      const img = ctx.getImageData(0, 0, width, height).data;
      let total = 0;
      let cleared = 0;
      for (let y = 0; y < height; y += sampleStep) {
        for (let x = 0; x < width; x += sampleStep) {
          total += 1;
          const alpha = img[(y * width + x) * 4 + 3];
          if (alpha < 60) cleared += 1;
        }
      }
      const pct = total > 0 ? Math.min(100, Math.round((cleared / total) * 100)) : 0;
      setPercent(pct);
      if (pct >= 50) {
        setRevealed(true);
        fireRoomSparkle(prefersReducedMotion);
        emitCompanion({ expression: 'celebrating', eventKey: 'gameComplete' });
        reportGuestActivity('game_completed', 3, 'Cleared the foggy window');
      }
    } catch {
      setPercent(100);
      setRevealed(true);
      emitCompanion({ expression: 'celebrating', eventKey: 'gameComplete' });
      reportGuestActivity('game_completed', 3, 'Cleared the foggy window');
    }
  }, [prefersReducedMotion, reportGuestActivity, revealed]);

  const eraseAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas || revealed) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = canvas.width / Math.max(1, rect.width);
    const x = (clientX - rect.left) * dpr;
    const y = (clientY - rect.top) * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'destination-out';
    const radius = 38 * dpr;
    const brush = ctx.createRadialGradient(x, y, radius * 0.25, x, y, radius);
    brush.addColorStop(0, 'rgba(0,0,0,1)');
    brush.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = brush;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const now = performance.now();
    if (now - lastSampleRef.current > 110) {
      lastSampleRef.current = now;
      measureCleared();
    }
  };

  return (
    <RoomFrame
      sceneNumber={3}
      chapterLabel="the foggy window"
      heading={
        <>
          Wipe the monsoon <PencilCircleWord>mist</PencilCircleWord>
        </>
      }
      instruction="Drag your finger or cursor across the glass to uncover our memories."
      bgColor="#EBDDC6"
      completed={revealed || !hasPhotos}
      completionLine="Saaf ho gaya — har yaad bilkul waise hi chamak rahi hai."
      onBack={onBack}
      onNext={onNext}
      nextDisabled={!revealed && hasPhotos}
    >
      <div className="w-full max-w-[680px]">
        <div className="relative diary-card p-3.5 sm:p-5 bg-[#8E7056]">
          <div className="hidden sm:block absolute -top-3.5 left-10 z-20">
            <WashiTapeStrip color="sage" rotate={-7} />
          </div>
          <div className="hidden sm:block absolute -top-3.5 right-10 z-20">
            <WashiTapeStrip color="rose" rotate={6} />
          </div>

          {/* Window pane frame */}
          <div
            ref={wrapRef}
            className="relative aspect-[4/3] w-full rounded-[14px] overflow-hidden bg-[#efe6d6] select-none touch-none"
          >
            <SparkleBurst active={revealed} reducedMotion={prefersReducedMotion} />
            {/* Underneath photo collage */}
            {hasPhotos ? (
              <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-1.5 p-1.5 bg-[#f7efe2]">
                {photosToShow.map((ph, idx) => (
                  <div key={ph.id} className="relative overflow-hidden rounded-[8px] bg-[#eadbc3]">
                    <SafeImage
                      src={ph.url}
                      alt={ph.caption || `Memory ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#3a2a24]/75 to-transparent px-2.5 pb-1.5 pt-4">
                      <p className="font-hand text-base text-[#fffaf2] leading-tight truncate">
                        {ph.caption}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-[#f7efe2] p-6 text-center">
                <p className="font-hand text-2xl text-ink-soft">
                  No photos added yet — you can move right along to the next room.
                </p>
              </div>
            )}

            {/* Fog canvas layer */}
            <canvas
              ref={canvasRef}
              onPointerDown={(e) => {
                drawingRef.current = true;
                (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
                diaryAudio.playPaperRustle();
                eraseAt(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (drawingRef.current) eraseAt(e.clientX, e.clientY);
              }}
              onPointerUp={() => {
                drawingRef.current = false;
                measureCleared();
              }}
              onPointerCancel={() => {
                drawingRef.current = false;
              }}
              className={`absolute inset-0 w-full h-full cursor-crosshair transition-opacity duration-700 ${
                revealed ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
              aria-label="Foggy glass canvas"
            />

            {/* Wooden window mullions */}
            <div
              className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-2.5 bg-[#8E7056]/85 shadow-sm"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-2.5 bg-[#8E7056]/85 shadow-sm"
              aria-hidden="true"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-1">
          <span className="font-mono text-xs text-ink-soft tabular-nums">
            {revealed ? '100% cleared' : `${percent}% cleared · reveal unlocks at 50%`}
          </span>
          {!revealed ? (
            <button
              type="button"
              onClick={() => {
                setPercent(100);
                setRevealed(true);
                diaryAudio.playPetalShimmer();
                fireRoomSparkle(prefersReducedMotion);
                emitCompanion({ expression: 'celebrating', eventKey: 'gameComplete' });
                reportGuestActivity('game_completed', 3, 'Cleared the foggy window');
              }}
              className="font-mono text-xs text-terracotta underline underline-offset-4 hover:text-ink cursor-pointer"
            >
              clear the rest
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                diaryAudio.playTick();
                setRevealed(false);
                setPercent(0);
                schedule(paintFog, 20);
              }}
              className="inline-flex items-center gap-1 font-mono text-xs text-terracotta underline underline-offset-4 hover:text-ink cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>mist window again</span>
            </button>
          )}
        </div>
      </div>
    </RoomFrame>
  );
};
