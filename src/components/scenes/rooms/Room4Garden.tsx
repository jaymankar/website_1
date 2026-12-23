import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useDiary } from '../../../context/DiaryContext';
import { useLive } from '../../../context/LiveContext';
import { useTimeoutRegistry } from '../../../hooks/useTimeoutRegistry';
import { diaryAudio } from '../../../utils/audio';
import { emitCompanion } from '../../../utils/companionEvents';
import { SafeImage } from '../../ui/SafeImage';
import {
  PencilCircleWord,
  PressedFlowerBloom,
  StickerIcon,
  type FlowerType,
  type StickerName,
} from '../../illustrations/HandDrawnSVGs';
import { FloatingPetalAccent, SparkleBurst } from '../../illustrations/MagicalDetails';
import { RoomFrame, fireRoomSparkle } from './RoomFrame';

interface MemoryCard {
  uid: string;
  pairKey: string;
  url?: string;
  sticker?: StickerName;
  caption: string;
  flower: FlowerType;
}

const FLOWERS: FlowerType[] = ['rose', 'daisy', 'cosmos', 'buttercup', 'lavender', 'rose', 'daisy', 'cosmos'];
const ILLUSTRATED_KEEPSAKES: {
  id: string;
  sticker: StickerName;
  caption: string;
}[] = [
  { id: 'keepsake-chai', sticker: 'chai', caption: 'Warm evening chai' },
  { id: 'keepsake-heart', sticker: 'heart', caption: 'Pocket heart' },
  { id: 'keepsake-camera', sticker: 'camera', caption: 'Pressed snapshot' },
  { id: 'keepsake-star', sticker: 'star', caption: 'Quiet wish' },
];

interface Room4GardenProps {
  onBack: () => void;
  onNext: () => void;
}

export const Room4Garden: React.FC<Room4GardenProps> = ({ onBack, onNext }) => {
  const { data, prefersReducedMotion } = useDiary();
  const { reportGuestActivity } = useLive();

  const deck = useMemo<MemoryCard[]>(() => {
    const base = data.photos.slice(0, 4);
    const paired: MemoryCard[] = [];
    base.forEach((ph, i) => {
      paired.push({ uid: `${ph.id}-a`, pairKey: ph.id, url: ph.url, caption: ph.caption, flower: FLOWERS[i * 2] });
      paired.push({ uid: `${ph.id}-b`, pairKey: ph.id, url: ph.url, caption: ph.caption, flower: FLOWERS[i * 2 + 1] });
    });
    // Mix in illustrated keepsake pairs if fewer than 4 photos were uploaded
    for (let k = base.length; k < 4; k += 1) {
      const ks = ILLUSTRATED_KEEPSAKES[k % ILLUSTRATED_KEEPSAKES.length];
      paired.push({ uid: `${ks.id}-a`, pairKey: ks.id, sticker: ks.sticker, caption: ks.caption, flower: FLOWERS[k * 2] });
      paired.push({ uid: `${ks.id}-b`, pairKey: ks.id, sticker: ks.sticker, caption: ks.caption, flower: FLOWERS[k * 2 + 1] });
    }
    // Deterministic gentle shuffle so SSR/StrictMode stays consistent
    const order = [0, 5, 2, 7, 1, 6, 3, 4].filter((idx) => idx < paired.length);
    return order.map((idx) => paired[idx]);
  }, [data.photos]);

  const [flipped, setFlipped] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [justMatchedKey, setJustMatchedKey] = useState<string | null>(null);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);
  const { schedule, clearAll } = useTimeoutRegistry();

  const totalPairs = Math.floor(deck.length / 2);
  const allMatched = totalPairs === 0 || matched.length === totalPairs;

  const handleReset = () => {
    clearAll();
    diaryAudio.playTick();
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    setLocked(false);
  };

  const handleTap = (card: MemoryCard) => {
    if (locked || flipped.includes(card.uid) || matched.includes(card.pairKey)) return;
    diaryAudio.playPop();

    const nextFlipped = [...flipped, card.uid];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const first = deck.find((c) => c.uid === nextFlipped[0]);
      if (first && first.pairKey === card.pairKey) {
        const nextMatched = [...matched, card.pairKey];
        setLocked(true);
        schedule(() => {
          diaryAudio.playChime();
          setMatched(nextMatched);
          setJustMatchedKey(card.pairKey);
          setFlipped([]);
          setLocked(false);
          schedule(() => setJustMatchedKey(null), 850);
          if (nextMatched.length === totalPairs) {
            fireRoomSparkle(prefersReducedMotion);
            emitCompanion({
              expression: 'celebrating',
              eventKey: 'gameComplete',
              popCracker: true,
            });
            reportGuestActivity('game_completed', 4, 'Matched all memory garden pairs');
          } else {
            emitCompanion({ expression: 'happy', silent: true });
          }
        }, 320);
      } else {
        setLocked(true);
        schedule(() => {
          diaryAudio.playTick();
          setFlipped([]);
          setLocked(false);
        }, 760);
      }
    }
  };

  return (
    <RoomFrame
      sceneNumber={4}
      chapterLabel="memory match · little moments"
      heading={
        <>
          Match the hidden <PencilCircleWord color="#5E7459">pairs</PencilCircleWord>
        </>
      }
      instruction="Tap two pressed flowers to see if the memories tucked behind them match."
      bgColor="#ECEEE6"
      completed={allMatched}
      completionLine="Poora bagicha khil gaya — ek ek yaad sahi jagah mil gayi!"
      onBack={onBack}
      onNext={onNext}
      nextDisabled={!allMatched}
    >
      <div className="w-full max-w-[660px] space-y-4">
        <div className="flex items-center justify-between px-1 font-mono text-xs text-ink-muted tabular-nums">
          <span>
            {totalPairs === 0
              ? 'no photos tucked in yet'
              : `${matched.length} / ${totalPairs} pairs bloomed · ${moves} ${moves === 1 ? 'try' : 'tries'}`}
          </span>
          {(matched.length > 0 || moves > 0) && (
            <button
              type="button"
              onClick={handleReset}
              className="text-terracotta underline underline-offset-4 cursor-pointer"
            >
              {allMatched ? 'play again' : 'reset garden'}
            </button>
          )}
        </div>

        {totalPairs === 0 ? (
          <div className="diary-card stitched-inset p-8 text-center">
            <p className="font-hand text-2xl text-ink-soft">
              Add photos in the setup diary to play memory matching, or continue to the next room!
            </p>
          </div>
        ) : (
        <div className="relative grid grid-cols-2 sm:grid-cols-4 gap-3.5 sm:gap-4">
          {allMatched && <FloatingPetalAccent reducedMotion={prefersReducedMotion} count={4} />}
          {deck.map((card) => {
            const isOpen = flipped.includes(card.uid) || matched.includes(card.pairKey);
            const isMatched = matched.includes(card.pairKey);
            return (
              <div key={card.uid} className="[perspective:900px] aspect-[4/5]">
                <motion.button
                  type="button"
                  onClick={() => handleTap(card)}
                  animate={{ rotateY: isOpen ? 180 : 0 }}
                  whileHover={!isOpen && !prefersReducedMotion ? { y: -3, scale: 1.02 } : undefined}
                  transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                  className="relative w-full h-full cursor-pointer [transform-style:preserve-3d]"
                  aria-label={isOpen ? card.caption : 'Flip pressed flower card'}
                >
                  {/* Front: Pressed flower cover */}
                  <div className="absolute inset-0 rounded-[18px] bg-[#fbf6ed] shadow-md border border-[#3a2a24]/12 stitched-inset flex flex-col items-center justify-center gap-1.5 [backface-visibility:hidden] hover:bg-[#fffcf6] transition-colors">
                    <PressedFlowerBloom type={card.flower} size={56} bloomed />
                    <span className="font-mono text-[10px] text-ink-muted">tap to peek</span>
                  </div>

                  {/* Back: Photo or illustrated keepsake */}
                  <div
                    className={`relative absolute inset-0 rounded-[18px] p-2 bg-[#fffcf7] shadow-md [backface-visibility:hidden] [transform:rotateY(180deg)] flex flex-col ${
                      isMatched ? 'ring-2 ring-sage-deep' : 'ring-1 ring-[#3a2a24]/12'
                    }`}
                  >
                    <SparkleBurst
                      active={justMatchedKey === card.pairKey}
                      reducedMotion={prefersReducedMotion}
                    />
                    <div className="flex-1 w-full rounded-[12px] overflow-hidden bg-[#efe6d6] flex items-center justify-center">
                      {card.url ? (
                        <SafeImage
                          src={card.url}
                          alt={card.caption}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-1 p-2">
                          <PressedFlowerBloom type={card.flower} size={42} bloomed />
                          <StickerIcon name={card.sticker ?? 'heart'} size={24} />
                        </div>
                      )}
                    </div>
                    <p className="mt-1.5 font-hand text-sm leading-tight text-ink truncate px-0.5">
                      {card.caption}
                    </p>
                  </div>
                </motion.button>
              </div>
            );
          })}
        </div>
        )}
      </div>
    </RoomFrame>
  );
};
