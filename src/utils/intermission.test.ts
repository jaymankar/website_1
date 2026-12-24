import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  clampDodgeOffset,
  getAdjacentGuestScene,
  getChapterForKey,
  getOrderedGuestScenes,
  getTypingCharDelay,
  shouldShowMoment,
  stripCreatorOnlyFields,
} from './intermission.ts';
import type { ShinchanMomentConfig } from '../types/diary';

const SAMPLE_MOMENT: ShinchanMomentConfig = {
  id: 'beforeGames',
  enabled: true,
  label: 'Before mini-games',
  placement: 'After memories',
  pose: 'happy',
  lines: ['Oii! Enough memories!', 'Let us play!'],
  typingSpeedMs: 26,
  animation: 'bounce',
  continueLabel: 'Let us go!',
  autoContinue: false,
  autoContinueDelayMs: 1400,
  yesNo: {
    enabled: true,
    question: 'Ready?',
    yesLabel: 'YES',
    noLabel: 'NO',
    yesResponse: 'Yay!',
    noResponse: 'Haha nice try!',
    dodgeNoButton: true,
  },
};

describe('intermission pure helpers', () => {
  it('adds longer typewriter pauses after sentence and clause punctuation', () => {
    assert.equal(getTypingCharDelay('a', 25), 25);
    assert.ok(getTypingCharDelay(',', 25) > getTypingCharDelay('a', 25));
    assert.ok(getTypingCharDelay('!', 25) > getTypingCharDelay(',', 25));
    assert.ok(getTypingCharDelay('\n', 25) >= getTypingCharDelay('.', 25));
    // Clamps extreme speeds safely
    assert.equal(getTypingCharDelay('x', 1), 10);
    assert.equal(getTypingCharDelay('x', 500), 90);
  });

  it('keeps dodging NO button strictly inside visible bounds', () => {
    const cw = 300;
    const ch = 120;
    const bw = 96;
    const bh = 44;
    const maxX = Math.floor((cw - bw) / 2 - 10);
    const maxY = Math.floor((ch - bh) / 2 - 10);

    let pos = { x: 0, y: 0 };
    for (let seed = 1; seed <= 20; seed += 1) {
      const next = clampDodgeOffset(pos, cw, ch, bw, bh, seed);
      assert.ok(Math.abs(next.x) <= maxX, `x=${next.x} exceeded maxX=${maxX}`);
      assert.ok(Math.abs(next.y) <= maxY, `y=${next.y} exceeded maxY=${maxY}`);
      assert.notDeepEqual(next, pos);
      pos = next;
    }

    // Tiny container clamps cleanly to origin instead of throwing or overflowing
    assert.deepEqual(clampDodgeOffset({ x: 0, y: 0 }, 80, 40, 96, 44, 3), { x: 0, y: 0 });
  });

  it('shows enabled unseen moments with lines and skips seen/disabled ones', () => {
    assert.equal(shouldShowMoment([SAMPLE_MOMENT], 'beforeGames', []), SAMPLE_MOMENT);
    assert.equal(shouldShowMoment([SAMPLE_MOMENT], 'beforeGames', ['beforeGames']), null);
    assert.equal(shouldShowMoment([SAMPLE_MOMENT], 'beforePromises', []), null);
    assert.equal(
      shouldShowMoment([{ ...SAMPLE_MOMENT, enabled: false }], 'beforeGames', []),
      null
    );
    assert.equal(
      shouldShowMoment([{ ...SAMPLE_MOMENT, lines: ['   '] }], 'beforeGames', []),
      null
    );
  });

  it('strips plaintext pin and all creator-only private note fields', () => {
    const raw = {
      herName: 'Ananya',
      pin: '1408',
      creatorNotes: { internalSummary: 'secret', privateNotes: 'do not leak', chapterNotes: {} },
      privateNotes: 'hidden',
      internalNotes: 'hidden2',
      letter: 'Happy Birthday',
    };
    const cleaned = stripCreatorOnlyFields(raw);
    assert.equal('pin' in cleaned, false);
    assert.equal('creatorNotes' in cleaned, false);
    assert.equal('privateNotes' in cleaned, false);
    assert.equal('internalNotes' in cleaned, false);
    assert.equal(cleaned.herName, 'Ananya');
    assert.equal(cleaned.letter, 'Happy Birthday');
    // Original object is not mutated
    assert.equal(raw.pin, '1408');
  });

  it('orders story scenes with Promises before Personal Letter and handles optional Record room', () => {
    const withVoice = getOrderedGuestScenes(true);
    assert.deepEqual(withVoice, [0, 1, 2, 3, 4, 5, 6, 7, 9, 8, 10]);
    assert.equal(getAdjacentGuestScene(7, 'next', true), 9);
    assert.equal(getAdjacentGuestScene(9, 'prev', true), 7);
    assert.equal(getAdjacentGuestScene(9, 'next', true), 8);
    assert.equal(getAdjacentGuestScene(8, 'next', true), 10);

    const noVoice = getOrderedGuestScenes(false);
    assert.deepEqual(noVoice, [0, 1, 2, 3, 4, 5, 6, 9, 8, 10]);
    assert.equal(getAdjacentGuestScene(6, 'next', false), 9);
    assert.equal(getAdjacentGuestScene(9, 'prev', false), 6);
    assert.equal(getAdjacentGuestScene(0, 'prev', false), null);
    assert.equal(getAdjacentGuestScene(10, 'next', false), null);

    const noQuiz = getOrderedGuestScenes(true, false);
    assert.deepEqual(noQuiz, [0, 1, 2, 3, 4, 5, 7, 9, 8, 10]);
    assert.equal(getAdjacentGuestScene(5, 'next', true, false), 7);
    assert.equal(getAdjacentGuestScene(7, 'prev', true, false), 5);

    const neitherOptional = getOrderedGuestScenes(false, false);
    assert.deepEqual(neitherOptional, [0, 1, 2, 3, 4, 5, 9, 8, 10]);
    assert.equal(getAdjacentGuestScene(5, 'next', false, false), 9);
    assert.equal(getAdjacentGuestScene(9, 'prev', false, false), 5);
  });

  it('looks up customizable chapter metadata safely', () => {
    const chapters = [{ key: 'memories' as const, number: '02', title: 'Little Things', intro: 'Warm days.' }];
    assert.equal(getChapterForKey(chapters, 'memories')?.title, 'Little Things');
    assert.equal(getChapterForKey(chapters, 'letter'), null);
    assert.equal(getChapterForKey(undefined, 'memories'), null);
  });
});
