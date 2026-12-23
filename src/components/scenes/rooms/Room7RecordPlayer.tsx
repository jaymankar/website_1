import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Play, Pause } from 'lucide-react';
import { useDiary } from '../../../context/DiaryContext';
import { diaryAudio } from '../../../utils/audio';
import { emitCompanion } from '../../../utils/companionEvents';
import { PencilCircleWord, PressedFlowerBloom } from '../../illustrations/HandDrawnSVGs';
import { RoomFrame, fireRoomSparkle } from './RoomFrame';

interface Room7RecordPlayerProps {
  onBack: () => void;
  onNext: () => void;
}

export const Room7RecordPlayer: React.FC<Room7RecordPlayerProps> = ({ onBack, onNext }) => {
  const { data, prefersReducedMotion, startDiaryMusic, stopDiaryMusic } = useDiary();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [hasPlayed, setHasPlayed] = useState(false);
  const [progress, setProgress] = useState(0);
  const [audioError, setAudioError] = useState('');

  const hasVoice = Boolean(data.voiceNote.url);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      diaryAudio.releaseFocus('voice-note', 480);
    };
  }, []);

  const togglePlay = () => {
    diaryAudio.playSnap();
    setAudioError('');
    if (!playing) {
      setPlaying(true);
      if (!hasPlayed) {
        setHasPlayed(true);
        fireRoomSparkle(prefersReducedMotion);
      }
      emitCompanion({ expression: 'happy', eventKey: 'musicPlay' });

      if (hasVoice && audioRef.current) {
        diaryAudio.acquireFocus('voice-note', 320);
        void audioRef.current.play().catch(() => {
          diaryAudio.releaseFocus('voice-note', 400);
          setAudioError('Voice note could not play — spinning our warm melody instead.');
          startDiaryMusic(data.music === 'none' ? 'musicbox' : data.music);
        });
      } else {
        startDiaryMusic(data.music === 'none' ? 'musicbox' : data.music);
      }
    } else {
      setPlaying(false);
      if (hasVoice && audioRef.current) {
        audioRef.current.pause();
        diaryAudio.releaseFocus('voice-note', 620);
      } else {
        stopDiaryMusic();
      }
    }
  };

  const bars = [18, 34, 24, 42, 30, 48, 22, 38, 28, 44, 20, 36, 26, 40, 22, 30];

  return (
    <RoomFrame
      sceneNumber={7}
      chapterLabel="the record player"
      heading={
        <>
          Drop the needle &amp; <PencilCircleWord>listen</PencilCircleWord>
        </>
      }
      instruction={
        hasVoice
          ? 'Tap play to spin the vinyl and hear the voice note left just for you.'
          : 'No voice clip uploaded — tap play to spin our cozy warm lullaby instead.'
      }
      bgColor="#EBDDC6"
      completed={hasPlayed}
      completionLine="Kuch baatein text se zyada awaaz mein achhi lagti hain."
      onBack={onBack}
      onNext={onNext}
    >
      <div className="w-full max-w-[680px]">
        <div className="diary-card bg-[#D8C1A2] p-6 sm:p-9 stitched-inset flex flex-col items-center gap-6">
          {/* Turntable platter + tonearm */}
          <div className="relative flex items-center justify-center w-full max-w-[360px] aspect-square">
            {/* Vinyl record */}
            <motion.div
              animate={playing && !prefersReducedMotion ? { rotate: 360 } : { rotate: 0 }}
              transition={
                playing && !prefersReducedMotion
                  ? { repeat: Infinity, duration: 5.5, ease: 'linear' }
                  : { duration: 0.4 }
              }
              className="relative w-[84%] aspect-square rounded-full flex items-center justify-center shadow-2xl"
              style={{
                background:
                  'radial-gradient(circle, #3A2A24 0%, #261C18 46%, #3A2A24 47%, #221814 58%, #342620 59%, #1E1512 72%, #32241F 73%, #1F1613 100%)',
              }}
            >
              {/* Subtle sheen arc */}
              <div
                className="absolute inset-4 rounded-full border border-[#fdf8f0]/10 pointer-events-none"
                aria-hidden="true"
              />
              <div
                className="absolute inset-10 rounded-full border border-[#fdf8f0]/8 pointer-events-none"
                aria-hidden="true"
              />

              {/* Center record paper label */}
              <div className="w-[38%] aspect-square rounded-full bg-[#F7EFE2] border-2 border-terracotta/50 flex flex-col items-center justify-center p-2 text-center shadow-inner">
                <PressedFlowerBloom type="lavender" size={30} bloomed />
                <span className="font-hand text-sm leading-none text-ink mt-0.5 truncate max-w-full">
                  {data.herName}
                </span>
                <div className="w-2.5 h-2.5 rounded-full bg-[#3a2a24] mt-1" />
              </div>
            </motion.div>

            {/* Pivoting tonearm */}
            <motion.div
              animate={{ rotate: playing ? 24 : 2 }}
              transition={{ type: 'spring', stiffness: 180, damping: 20 }}
              style={{ transformOrigin: 'top center' }}
              className="pointer-events-none absolute top-4 right-5 sm:right-7 z-20 flex flex-col items-center"
              aria-hidden="true"
            >
              <div className="w-8 h-8 rounded-full bg-[#B98D57] border-2 border-[#3A2A24]/40 shadow-md" />
              <div className="w-1.5 h-32 sm:h-36 bg-[#6E5643] -mt-1 rounded-full shadow" />
              <div className="w-5 h-7 rounded-sm bg-[#C4694A] -mt-1 border border-[#3A2A24]/40" />
            </motion.div>
          </div>

          {/* Animated waveform */}
          <div className="flex items-center justify-center gap-1.5 h-12" aria-hidden="true">
            {bars.map((h, i) => (
              <motion.span
                key={i}
                className="w-1.5 rounded-full bg-terracotta/80"
                animate={
                  playing && !prefersReducedMotion
                    ? { height: [h * 0.35, h, h * 0.5] }
                    : { height: 6 }
                }
                transition={
                  playing && !prefersReducedMotion
                    ? {
                        repeat: Infinity,
                        repeatType: 'reverse',
                        duration: 0.45 + (i % 4) * 0.14,
                        ease: 'easeInOut',
                      }
                    : { duration: 0.3 }
                }
              />
            ))}
          </div>

          {/* Play/pause control */}
          <div className="flex flex-col items-center gap-2.5 w-full max-w-xs">
            <button type="button" onClick={togglePlay} className="cloth-btn px-7 py-3">
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{playing ? 'Lift the needle' : hasVoice ? 'Play voice note' : 'Spin record'}</span>
            </button>

            {hasVoice && (
              <div className="w-full h-1.5 rounded-full bg-[#3a2a24]/15 overflow-hidden">
                <div
                  className="h-full bg-terracotta transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}

            <span className="font-mono text-[11px] text-ink-soft text-center">
              {audioError || (hasVoice ? data.voiceNote.name || 'recorded voice note' : 'side a · warm melody loop')}
            </span>
          </div>

          {hasVoice && (
            <audio
              ref={audioRef}
              src={data.voiceNote.url ?? undefined}
              onTimeUpdate={(e) => {
                const el = e.currentTarget;
                if (el.duration > 0) setProgress((el.currentTime / el.duration) * 100);
              }}
              onError={() => {
                diaryAudio.releaseFocus('voice-note', 380);
                setAudioError('Voice note unavailable — playing our lullaby instead.');
                startDiaryMusic(data.music === 'none' ? 'musicbox' : data.music);
              }}
              onEnded={() => {
                setPlaying(false);
                setProgress(100);
                diaryAudio.releaseFocus('voice-note', 680);
              }}
              className="hidden"
            />
          )}
        </div>
      </div>
    </RoomFrame>
  );
};
