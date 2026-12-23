import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Leaf } from 'lucide-react';
import { useDiary } from '../../../context/DiaryContext';
import { diaryAudio } from '../../../utils/audio';
import { emitCompanion } from '../../../utils/companionEvents';
import { PencilCircleWord, WashiTapeStrip } from '../../illustrations/HandDrawnSVGs';
import { RoomFrame, fireRoomSparkle } from './RoomFrame';

interface Room9PromisesProps {
  onBack: () => void;
  onNext: () => void;
}

export const Room9Promises: React.FC<Room9PromisesProps> = ({ onBack, onNext }) => {
  const { data, prefersReducedMotion } = useDiary();
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [stamped, setStamped] = useState(false);

  const toggleItem = (id: string) => {
    diaryAudio.playTick();
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleStamp = () => {
    if (stamped) return;
    // Automatically tick all promises so it feels officially sealed
    const allChecked: Record<string, boolean> = {};
    data.promises.forEach((p) => {
      allChecked[p.id] = true;
    });
    setChecked(allChecked);
    setStamped(true);
    diaryAudio.playSnap();
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([40, 30, 80]);
    }
    fireRoomSparkle(prefersReducedMotion);
    emitCompanion({
      expression: 'celebrating',
      eventKey: 'gameComplete',
      popCracker: true,
    });
  };

  const validPromises = data.promises.filter((p) => p && p.text.trim().length > 0);
  const allComplete = stamped || validPromises.length === 0;
  const promisesChapter = data.chapters?.find((c) => c.key === 'promises');

  return (
    <RoomFrame
      sceneNumber={9}
      chapterLabel={promisesChapter?.title || 'quiet promises'}
      heading={
        <>
          {validPromises.length === 4 ? 'Four quiet' : 'Quiet'}{' '}
          <PencilCircleWord color="#5E7459">promises</PencilCircleWord>
        </>
      }
      instruction={
        promisesChapter?.intro ||
        'Tick them one by one, then stamp our leaf-green seal to make it official.'
      }
      bgColor="#ECEEE6"
      completed={allComplete}
      completionLine="Seal lag gaya — ab toh officially bound contract hai ji!"
      nextLabel="To the letter"
      onBack={onBack}
      onNext={onNext}
      nextDisabled={!allComplete}
    >
      <div className="w-full max-w-[660px]">
        <div className="relative diary-card stitched-inset p-7 sm:p-11 overflow-hidden">
          <div className="hidden sm:block absolute -top-3.5 left-12">
            <WashiTapeStrip color="sage" rotate={-6} />
          </div>
          <div className="hidden sm:block absolute -top-3.5 right-12">
            <WashiTapeStrip color="honey" rotate={5} />
          </div>

          <ul className="space-y-4">
            {data.promises.map((promise, idx) => {
              const isTicked = Boolean(checked[promise.id]);
              return (
                <li key={promise.id}>
                  <button
                    type="button"
                    onClick={() => toggleItem(promise.id)}
                    className="w-full text-left flex items-start gap-4 p-3 rounded-[14px] hover:bg-[#f6efe2] transition-colors cursor-pointer"
                  >
                    <span className="mt-1 w-7 h-7 rounded-[8px] border-2 border-sage-deep/55 bg-[#fffdf8] flex items-center justify-center shrink-0">
                      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
                        <motion.path
                          d="M4 12.5 L9.5 18 L20 6"
                          stroke="#5E7459"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          initial={false}
                          animate={{ pathLength: isTicked ? 1 : 0, opacity: isTicked ? 1 : 0 }}
                          transition={{ duration: 0.32, ease: 'easeOut' }}
                        />
                      </svg>
                    </span>
                    <div>
                      <span className="font-mono text-[10px] text-ink-muted block mb-0.5">
                        promise 0{idx + 1}
                      </span>
                      <span
                        className={`font-hand text-2xl leading-snug transition-colors ${
                          isTicked ? 'text-ink' : 'text-ink-soft'
                        }`}
                      >
                        {promise.text}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="mt-8 pt-6 border-t border-dashed border-[#3a2a24]/18 flex flex-wrap items-center justify-between gap-4">
            <span className="font-signature text-4xl text-ink">
              {data.herName} &amp; {data.yourName}
            </span>

            {!stamped ? (
              <button type="button" onClick={handleStamp} className="cloth-btn">
                <Leaf className="w-4 h-4" />
                <span>Make it official</span>
              </button>
            ) : (
              <motion.div
                initial={{ scale: 2.4, opacity: 0, rotate: -26 }}
                animate={{ scale: 1, opacity: 1, rotate: -10 }}
                transition={{ type: 'spring', stiffness: 320, damping: 16 }}
                className="w-24 h-24 rounded-full flex flex-col items-center justify-center text-center shadow-lg select-none"
                style={{
                  background:
                    'radial-gradient(circle at 35% 32%, #8FA68A 0%, #5E7459 72%, #42553E 100%)',
                  border: '2px dashed rgba(247,239,226,0.7)',
                }}
              >
                <Leaf className="w-5 h-5 text-[#F7EFE2]" />
                <span className="font-mono text-[9px] text-[#F7EFE2] tracking-wider uppercase mt-0.5">
                  official
                </span>
                <span className="font-hand text-sm text-[#F7EFE2] leading-none">
                  sealed
                </span>
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </RoomFrame>
  );
};
