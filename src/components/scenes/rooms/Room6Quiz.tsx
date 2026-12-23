import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, X, RotateCcw } from 'lucide-react';
import { useDiary } from '../../../context/DiaryContext';
import { useLive } from '../../../context/LiveContext';
import { diaryAudio } from '../../../utils/audio';
import { emitCompanion } from '../../../utils/companionEvents';
import {
  PencilCircleWord,
  PressedFlowerBloom,
  WashiTapeStrip,
} from '../../illustrations/HandDrawnSVGs';
import { FloatingPetalAccent, SparkleBurst } from '../../illustrations/MagicalDetails';
import { RoomFrame, fireRoomSparkle } from './RoomFrame';

interface Room6QuizProps {
  onBack: () => void;
  onNext: () => void;
}

export const Room6Quiz: React.FC<Room6QuizProps> = ({ onBack, onNext }) => {
  const { data, prefersReducedMotion } = useDiary();
  const { reportGuestActivity } = useLive();
  const questions = data.quiz.filter((q) => q && q.question.trim().length > 0);

  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const isEmpty = questions.length === 0;
  const current = questions[Math.min(index, Math.max(0, questions.length - 1))];

  const handleChoose = (optIdx: number) => {
    if (selected !== null || !current) return;
    setSelected(optIdx);
    const isCorrect = optIdx === current.correctIndex;
    if (isCorrect) {
      diaryAudio.playChime();
      setScore((s) => s + 1);
      emitCompanion({
        expression: 'happy',
        eventKey: 'quizCorrect',
      });
    } else {
      diaryAudio.playRattle();
      emitCompanion({
        expression: 'confused',
        eventKey: 'quizWrong',
      });
    }
  };

  const handleAdvance = () => {
    diaryAudio.playPaperRustle();
    if (index < questions.length - 1) {
      setIndex((i) => i + 1);
      setSelected(null);
      emitCompanion({
        expression: 'thinking',
        eventKey: 'quizStart',
        silent: true,
      });
    } else {
      setFinished(true);
      fireRoomSparkle(prefersReducedMotion);
      emitCompanion({
        expression: 'celebrating',
        eventKey: 'gameComplete',
        popCracker: true,
      });
      reportGuestActivity(
        'game_completed',
        6,
        `Finished the quiz (${score}/${questions.length})`
      );
    }
  };

  const handleRestart = () => {
    diaryAudio.playTick();
    setIndex(0);
    setSelected(null);
    setScore(0);
    setFinished(false);
  };

  const finalTitle =
    score === questions.length
      ? 'Full Marks · Certified Soulmate'
      : score >= Math.ceil(questions.length * 0.65)
      ? 'Chai-Time Mind Reader'
      : 'Cute Attempt · Extra Hugs Owed';

  return (
    <RoomFrame
      sceneNumber={6}
      chapterLabel="the pop quiz"
      heading={
        <>
          How well do you know <PencilCircleWord>us?</PencilCircleWord>
        </>
      }
      instruction="No negative marking, sirf hasi aur honest guesses."
      bgColor="#F7EFE2"
      completed={finished || isEmpty}
      completionLine={
        isEmpty
          ? 'Quiz skip kar diya — aage aur bhi pyaare pages hain!'
          : `Score: ${score}/${questions.length} — par dil ke test mein hamesha 100%!`
      }
      onBack={onBack}
      onNext={onNext}
      nextDisabled={!finished && !isEmpty}
    >
      <div className="w-full max-w-[600px]">
        <AnimatePresence mode="wait">
          {isEmpty ? (
            <motion.div
              key="quiz-empty"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="diary-card stitched-inset p-8 text-center space-y-3"
            >
              <PressedFlowerBloom type="cosmos" size={62} bloomed />
              <p className="font-hand text-2xl text-ink-soft">
                No quiz questions were added yet — tap &ldquo;Next room&rdquo; below to keep reading!
              </p>
            </motion.div>
          ) : finished ? (
            <motion.div
              key="quiz-result"
              initial={{ opacity: 0, rotateY: -20, scale: 0.96 }}
              animate={{ opacity: 1, rotateY: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 240, damping: 22 }}
              className="relative diary-card stitched-inset p-8 sm:p-11 text-center flex flex-col items-center gap-4 overflow-hidden"
            >
              <FloatingPetalAccent reducedMotion={prefersReducedMotion} count={4} />
              <SparkleBurst active reducedMotion={prefersReducedMotion} />
              <PressedFlowerBloom type="cosmos" size={76} bloomed />
              <span className="font-label text-terracotta">
                official score · {score} / {questions.length}
              </span>
              <h2 className="font-display-tight text-3xl sm:text-4xl text-ink">
                {finalTitle}
              </h2>
              <p className="font-hand text-2xl text-ink-soft max-w-md leading-snug">
                Waise score kuch bhi ho, trophy tumhare hi naam pe hai — plus aaj ek extra chai date!
              </p>
              <button type="button" onClick={handleRestart} className="linen-btn text-sm mt-2 min-h-[44px]">
                <RotateCcw className="w-4 h-4" />
                <span>Play again</span>
              </button>
            </motion.div>
          ) : (
            <motion.div
              key={current?.id ?? index}
              initial={{ opacity: 0, x: 48, rotate: 2.5 }}
              animate={{ opacity: 1, x: 0, rotate: -0.6 }}
              exit={{ opacity: 0, x: -48, rotate: -3 }}
              transition={{ type: 'spring', stiffness: 260, damping: 24 }}
              className="relative diary-card stitched-inset p-6 sm:p-9"
            >
              <SparkleBurst
                active={selected !== null && selected === current.correctIndex}
                reducedMotion={prefersReducedMotion}
              />
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                <WashiTapeStrip color="honey" rotate={-4} />
              </div>

              <div className="flex items-center justify-between font-mono text-xs text-ink-muted mb-4 tabular-nums">
                <span>card {index + 1} of {questions.length}</span>
                <span>score {score}</span>
              </div>

              <h2 className="font-display text-xl sm:text-2xl font-semibold text-ink leading-snug mb-6">
                {current.question}
              </h2>

              <div className="space-y-2.5">
                {current.options.map((opt, optIdx) => {
                  const isChosen = selected === optIdx;
                  const isRight = optIdx === current.correctIndex;
                  const showState = selected !== null;
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => handleChoose(optIdx)}
                      disabled={showState}
                      className={`w-full min-h-[48px] text-left rounded-[14px] px-4 py-3.5 flex items-center justify-between gap-3 border transition-all cursor-pointer ${
                        showState && isRight
                          ? 'bg-[#e3ece0] border-sage-deep text-ink font-medium'
                          : showState && isChosen && !isRight
                          ? 'bg-[#f4dadd] border-terracotta text-ink'
                          : 'bg-[#fdfaf4] border-[#3a2a24]/15 text-ink hover:bg-[#f7efe2]'
                      }`}
                    >
                      <span className="font-hand text-xl sm:text-2xl leading-tight">{opt}</span>
                      {showState && isRight && <Check className="w-4 h-4 text-sage-deep shrink-0" />}
                      {showState && isChosen && !isRight && <X className="w-4 h-4 text-terracotta shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <AnimatePresence>
                {selected !== null && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-5 pt-4 border-t border-dashed border-[#3a2a24]/18 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <p className="font-hand text-xl text-ink-soft leading-snug">
                      {selected === current.correctIndex ? current.rightLine : current.wrongLine}
                    </p>
                    <button
                      type="button"
                      onClick={handleAdvance}
                      className="cloth-btn text-xs py-2.5 px-4 min-h-[44px] self-end sm:self-center"
                    >
                      <span>{index < questions.length - 1 ? 'Next card' : 'See result'}</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </RoomFrame>
  );
};
