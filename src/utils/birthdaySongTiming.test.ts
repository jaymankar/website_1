import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { shouldStartBirthdayCelebrationAudio } from './birthdaySongTiming.ts';

describe('birthdaySongTiming helpers', () => {
  it('starts the birthday song immediately after the countdown finishes once', () => {
    assert.equal(
      shouldStartBirthdayCelebrationAudio(
        { hasStartedForRun: false, isCurrentlyPlaying: false },
        'countdown_complete'
      ),
      true
    );
  });

  it('prevents duplicate playback if the section is revisited or re-triggered in the same run', () => {
    assert.equal(
      shouldStartBirthdayCelebrationAudio(
        { hasStartedForRun: true, isCurrentlyPlaying: false },
        'countdown_complete'
      ),
      false
    );
    assert.equal(
      shouldStartBirthdayCelebrationAudio(
        { hasStartedForRun: false, isCurrentlyPlaying: true },
        'countdown_complete'
      ),
      false
    );
  });

  it('allows manual playback only when the birthday song is not already playing', () => {
    assert.equal(
      shouldStartBirthdayCelebrationAudio(
        { hasStartedForRun: true, isCurrentlyPlaying: false },
        'manual_button'
      ),
      true
    );
    assert.equal(
      shouldStartBirthdayCelebrationAudio(
        { hasStartedForRun: true, isCurrentlyPlaying: true },
        'manual_button'
      ),
      false
    );
  });
});
